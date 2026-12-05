// Turning an Arduino sketch into the C++ the compiler reads, as the Arduino IDE does.

// Match literals before comments so a comment marker inside a string stays a literal. A raw
// string or a comment left open runs to the end, in one match: not rescanned from each opener.
const commentsAndLiterals =
	/R"([^\s()\\]{0,16})\([\s\S]*?(?:\)\1"|$)|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\r\n]*/g;

/** Spaces in place of everything but line breaks, so offsets and line numbers stay put. */
const blank = (text: string) => text.replace(/[^\r\n]/g, ' ');

/** Words a function's name cannot be, and words that make up a type rather than name one. */
const NOT_A_FUNCTION = new Set(['main', 'if', 'for', 'while', 'switch', 'catch', 'return', 'sizeof', 'decltype']);
const TYPE_WORDS = new Set('void bool char short int long float double signed unsigned'.split(' '));
const QUALIFIERS = new Set('const volatile static inline extern constexpr struct class union enum'.split(' '));

/** Every header the sketch names in an `#include`, in order. */
export function sketchIncludes(sketch: string): string[] {
	// Undo the preprocessor's own rewrites (line splices, trigraphs, digraphs) first, or an
	// #include spelled that way would be missed, and the library it needs left out.
	const normalized = sketch
		.replace(/\r\n?/g, '\n')
		.replace(/\?\?=/g, '#')
		.replace(/\?\?\//g, '\\')
		.replace(/%:/g, '#')
		.replace(/\\[^\S\n]*\n/g, '')
		.replace(commentsAndLiterals, (token) => (token.startsWith('/') ? ' ' : token));
	const names: string[] = [];
	for (const match of normalized.matchAll(/^[^\S\n]*#[^\S\n]*include\b([^\n]*)/gm)) {
		const name = match[1]
			.trim()
			.match(/^(?:<([^<>\n]+)>|"([^"\n]+)")/)
			?.slice(1)
			.find(Boolean);
		if (name) names.push(name);
	}
	return names;
}

interface Signature {
	name: string;
	start: number;
	/** Just past the closing parenthesis (and any `const` or `noexcept` after it). */
	end: number;
	/** Each parameter's type, without its name or default: how two declarations are matched. */
	types: string[];
	/** Where each default argument's `= value` stands, to take it off the definition. */
	defaults: Array<[number, number]>;
	/** The names the signature mentions besides its own: the types and constants it needs. */
	needs: string[];
}

/** A top-level declaration or definition, from its first character to its last. */
interface Item {
	start: number;
	end: number;
	/** Set when the item is a function definition, with its body. */
	definition?: Signature;
	/** Set when the item is a function declaration, a prototype the sketch wrote itself. */
	declaration?: Signature;
}

/**
 * The sketch as a C++ file: Arduino.h first, and a prototype for each top-level
 * function the sketch uses above its definition, because the Arduino IDE adds
 * them and sketches rely on calling a function defined below the caller.
 *
 * A prototype goes where the IDE puts it, just above the first function
 * definition, unless it has to go elsewhere: higher when a global initialiser
 * calls the function, and lower when its signature names a type or constant the
 * sketch declares further down (`struct C` after `setup()`, then `void draw(C)`),
 * though still above the first use. A function used only below its definition
 * needs none and gets none. A default argument moves to the prototype, since C++
 * takes it only once. `#line` keeps the compiler's line numbers those of the sketch.
 */
export function prepareArduinoSketch(sketch: string): string {
	const masked = sketch.replace(commentsAndLiterals, blank);
	const { code, conditionals } = preprocess(masked);
	const items = topLevel(code, sketch);
	const macros = [...masked.matchAll(/^[^\S\n]*#[^\S\n]*define[^\S\n]+(\w+)((?:\\\r?\n|[^\n])*)/gm)];
	const inConditional = (at: number) => conditionals.find(([start, end]) => at >= start && at < end);
	/**
	 * The line an item starts on, or the start of the `#if` block around it; the item itself
	 * when its line starts with something else (the end of a comment, say), which may not be split.
	 */
	const above = (at: number) => {
		const target = inConditional(at)?.[0] ?? at;
		const start = lineStart(sketch, target);
		return /\S/.test(sketch.slice(start, target)) ? target : start;
	};
	/** The line after an item ends, or the end of the `#if` block around it. */
	const below = (at: number) => inConditional(at)?.[1] ?? nextLine(sketch, at);

	const definitions = items.filter((item) => item.definition && !inConditional(item.start));
	if (definitions.length === 0) return header(1) + sketch;
	const first = above(definitions[0].start);

	const insertions: Array<[number, string]> = [];
	const defaults: Array<[number, number]> = [];
	for (const item of definitions) {
		const fn = item.definition!;
		// Not above where the sketch declares anything the signature names, in code or as a macro.
		// Searching for uses only below that also tells overloads apart when one takes a type
		// declared later.
		let from = 0;
		for (const name of fn.needs) {
			const declares = new RegExp(`\\b(?:struct|class|union|enum)\\s+${name}\\b|\\b${name}\\s*[=;,[{}]|\\(\\s*\\*\\s*${name}\\s*\\)`);
			const declaration = items.find(
				(other) =>
					other.start < fn.start && !other.definition && declares.test(code.slice(other.start, other.end))
			);
			if (declaration) from = Math.max(from, below(declaration.end));
			const macro = macros.find((m) => m[1] === name && m.index < fn.start);
			if (macro) from = Math.max(from, below(macro.index + macro[0].length));
		}
		const use = firstUse(code, fn.name, from, fn.start);
		const user = items.find((other) => use >= other.start && use < other.end);
		let anchor = use === -1 ? Infinity : above(user?.start ?? use);
		let usedAt = use === -1 ? Infinity : use;
		// A macro that calls it may be used anywhere below: as early as the first function.
		const caller = macros.find((m) => m.index < fn.start && new RegExp(`\\b${fn.name}\\b`).test(m[2]));
		if (caller) {
			anchor = Math.min(anchor, first);
			usedAt = Math.min(usedAt, caller.index);
		}
		if (anchor === Infinity) continue;
		// The sketch's own declaration does instead, if the compiler sees it before the use.
		const declared = items.some(
			(other) =>
				other.declaration?.name === fn.name &&
				other.declaration.types.join() === fn.types.join() &&
				other.start < usedAt &&
				!inConditional(other.start)
		);
		if (declared) continue;
		insertions.push([Math.max(from, Math.min(first, anchor)), prototype(sketch, fn)]);
		defaults.push(...fn.defaults);
	}
	if (insertions.length === 0) return header(1) + sketch;

	let body = sketch;
	for (const [start, end] of defaults) body = body.slice(0, start) + blank(body.slice(start, end)) + body.slice(end);
	insertions.sort((a, b) => a[0] - b[0]);
	let out = '#include <Arduino.h>\n';
	let at = 0;
	for (const [position, text] of insertions) {
		if (position > at) out += header(lineOf(body, at), false) + body.slice(at, position);
		// Mid-line, after code that may not be split: the line goes on below, its number kept.
		if (!out.endsWith('\n')) out += '\n';
		out += text + '\n';
		at = position;
	}
	return out + header(lineOf(body, at), false) + body.slice(at);
}

function header(line: number, include = true): string {
	return (include ? '#include <Arduino.h>\n' : '') + `#line ${line} "sketch.ino"\n`;
}

const lineOf = (text: string, at: number) => text.slice(0, at).split('\n').length;
const lineStart = (text: string, at: number) => text.lastIndexOf('\n', at - 1) + 1;
const nextLine = (text: string, at: number) => {
	const end = text.indexOf('\n', at);
	return end === -1 ? text.length : end + 1;
};

/**
 * Blanks the preprocessor's lines (with their continuations) and the inside of
 * `#if 0` blocks, and lists the top-level `#if … #endif` blocks: a function
 * defined in one may not exist, and a prototype must not land in one.
 */
function preprocess(masked: string): { code: string; conditionals: Array<[number, number]> } {
	let code = '';
	const conditionals: Array<[number, number]> = [];
	/** For each open `#if`: whether its current branch is dead. */
	const open: boolean[] = [];
	let outer = 0;
	let continued = false;
	for (const line of masked.match(/[^\n]*\n?/g)!) {
		const at = code.length;
		const directive: RegExpExecArray | null = continued ? null : /^\s*#\s*(\w*)\s*(.*?)\s*$/.exec(line);
		const dead = open.includes(true);
		if (directive) {
			const [, word, rest] = directive;
			if (/^if(n?def)?$/.test(word)) {
				if (open.length === 0) outer = at;
				open.push(word === 'if' && rest === '0');
			} else if (word === 'endif' && open.length > 0) {
				open.pop();
				if (open.length === 0) conditionals.push([outer, at + line.length]);
			} else if ((word === 'else' || word === 'elif') && open.length > 0) {
				// The branch after an `#if 0` is the live one; any other is taken as it stands.
				open[open.length - 1] = false;
			}
		}
		code += directive || continued || dead ? blank(line) : line;
		continued = (directive !== null || continued) && /\\\s*$/.test(line);
	}
	if (open.length > 0) conditionals.push([outer, code.length]);
	return { code, conditionals };
}

/** The top-level items of `code`, the sketch with comments, literals and directives blanked. */
function topLevel(code: string, sketch: string): Item[] {
	const items: Item[] = [];
	let depth = 0;
	let parens = 0;
	let start = -1;
	let definition: Signature | undefined;
	/** Whether the item's braces close it without a `;`: a function, a namespace, an `extern "C"` block. */
	let closes = false;
	for (let i = 0; i < code.length; i++) {
		const char = code[i];
		if (depth === 0 && start === -1 && /\S/.test(char)) start = i;
		if (char === '(' && depth === 0) parens++;
		else if (char === ')' && depth === 0) parens = Math.max(0, parens - 1);
		else if (char === '{') {
			if (depth === 0 && parens === 0 && start !== -1 && !closes) {
				// Any body after a parameter list ends at its brace, whether or not it gets a prototype
				// (`Foo::bar`, an operator, `ISR(…)`); a struct's or an initialiser's ends at its `;`.
				const head = code.slice(start, i);
				definition = signature(code, sketch, start, i) ?? undefined;
				closes = /\)\s*(?:const\s*)?(?:noexcept\s*)?$/.test(head) || /^\s*(namespace|extern)\b/.test(head);
			}
			depth++;
		} else if (char === '}' && depth > 0) {
			depth--;
			if (depth === 0 && closes) {
				items.push({ start, end: i + 1, definition });
				start = -1;
				definition = undefined;
				closes = false;
			}
		} else if (char === ';' && depth === 0 && parens === 0 && start !== -1) {
			const declaration = signature(code, sketch, start, i) ?? undefined;
			items.push({ start, end: i + 1, declaration });
			start = -1;
		}
	}
	return items;
}

/**
 * The function signature in `code[from, to)`, or null if that is anything else:
 * a variable, a type, a lambda, a member defined outside its class (`Foo::bar`),
 * an operator, `ISR(…)`, or `main`.
 */
function signature(code: string, sketch: string, from: number, to: number): Signature | null {
	const text = code.slice(from, to);
	const close = text.search(/\)\s*(?:const\s*)?(?:noexcept\s*)?$/);
	if (close === -1) return null;
	let open = close;
	for (let depth = 0; open >= 0; open--) {
		if (text[open] === ')') depth++;
		else if (text[open] === '(' && --depth === 0) break;
	}
	const head = /^([\w\s*&:<>,]*?)\b([A-Za-z_]\w*)\s*$/.exec(text.slice(0, Math.max(open, 0)));
	if (open <= 0 || !head) return null;
	const [, returns, name] = head;
	if (
		!/\w/.test(returns) ||
		NOT_A_FUNCTION.has(name) ||
		/::\s*$/.test(returns) ||
		/^\s*(template|typedef|using|namespace|return)\b/.test(returns)
	) {
		return null;
	}

	const types: string[] = [];
	const defaults: Array<[number, number]> = [];
	const needs = new Set(words(returns));
	let depth = 0;
	let part = from + open + 1;
	let equals = -1;
	const last = from + close;
	for (let i = part; i <= last; i++) {
		const char = i === last ? ',' : code[i];
		if ('([{'.includes(char)) depth++;
		else if (')]}'.includes(char)) depth--;
		else if (char === '=' && depth === 0 && equals === -1 && code[i + 1] !== '=') equals = i;
		else if (char === ',' && depth === 0) {
			const declarator = code.slice(part, equals === -1 ? i : equals).trim();
			if (equals !== -1) {
				defaults.push([equals, i]);
				words(code.slice(equals + 1, i)).forEach((word) => needs.add(word));
			}
			const type = parameterType(declarator);
			if (type === null) return null;
			if (type) types.push(type.replace(/\s+/g, ''));
			words(type).forEach((word) => needs.add(word));
			part = i + 1;
			equals = -1;
		}
	}
	// `String s("text");` is a variable: its literal was blanked out of `code`, leaving `()`.
	const inside = sketch.slice(from + open + 1, last).replace(commentsAndLiterals, (t) => (t.startsWith('/') ? '' : t));
	if (types.length === 0 && /\S/.test(inside)) return null;
	needs.delete(name);
	return { name, start: from, end: last + 1, types, defaults, needs: [...needs] };
}

/**
 * A parameter's type with its name dropped (`const char *s` is `const char *`),
 * or null if this is not a parameter at all but an argument (`Servo s(9)`).
 * Empty for `void` or nothing.
 */
function parameterType(declarator: string): string | null {
	if (declarator === '' || declarator === 'void') return '';
	if (declarator === '...') return declarator;
	if (!/^[A-Za-z_]/.test(declarator)) return null;
	// A function pointer's name is inside its parentheses: `void (*callback)(int)`.
	const type = declarator.replace(/\(\s*\*\s*\w+\s*\)/, '(*)').replace(/\[[^\]]*\]/g, '*');
	const [, before, last] = /^(.*?)([A-Za-z_]\w*)$/s.exec(type) ?? [];
	// The last word is a name when a type comes before it: `int x`, `C c`, but not `unsigned long` or `const C`.
	const typed = before !== undefined && (before.match(/[A-Za-z_]\w*/g) ?? []).some((word) => !QUALIFIERS.has(word));
	return typed && !TYPE_WORDS.has(last) ? before.trim() : type;
}

/** The names in `text` that are not C++'s own words. */
function words(text: string): string[] {
	return (text.match(/[A-Za-z_]\w*/g) ?? []).filter((word) => !TYPE_WORDS.has(word) && !QUALIFIERS.has(word));
}

/**
 * Where `name` is first called or named as a value in `code[from, to)`: not as
 * a member (`lcd.draw()`), not where it is declared (`void draw()` inside a
 * struct), or -1.
 */
function firstUse(code: string, name: string, from: number, to: number): number {
	for (const match of code.slice(from, to).matchAll(new RegExp(`\\b${name}\\b`, 'g'))) {
		const at = from + match.index!;
		const before = code.slice(Math.max(0, at - 40), at).trimEnd();
		if (/(\.|->|::|~)$/.test(before)) continue;
		const word = /\w+$/.exec(before)?.[0];
		if (word && !/^(return|case|else|do)$/.test(word)) continue;
		return at;
	}
	return -1;
}

/** The definition's signature as a declaration: its own text, less comments, on one line. */
function prototype(sketch: string, fn: Signature): string {
	return (
		sketch
			.slice(fn.start, fn.end)
			.replace(commentsAndLiterals, (token) => (token.startsWith('/') ? ' ' : token))
			.replace(/R"([^\s()\\]{0,16})\([\s\S]*?\)\1"|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\s+/g, (token) =>
				/^\s/.test(token) ? ' ' : token
			)
			.trim() + ';'
	);
}
