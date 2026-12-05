// Compiles an Arduino sketch for the Uno in the browser: GCC's C++ compiler and
// GNU binutils built for WebAssembly, from @horang-corp/avr-gcc-wasm, served
// from static/avr by scripts/copy-avr.mjs. The page loads none of it: this
// worker starts on the first Compile and fetches what it needs then.
//
// The GCC driver is not there (it needs a process to fork), so the steps it
// would run are run here one by one: cc1plus for each translation unit, the
// assembler on its output, then the linker and objcopy.
//
// static/avr/manifest.json names the current build, whose files are under
// static/avr/<version>/: a tab opened before a deploy finds its version gone,
// rather than mixing old files with new ones, and starts again on the new one.

import type { CompileReply, CompileRequest } from './compile';

interface Manifest {
	version: string;
	headers: string[];
	link: string[];
	/** Core sources compiled only for a sketch that calls one of their functions. */
	extras: Array<{ file: string; functions: string[] }>;
	libraries: Record<string, { headers: string[]; sources: string[] }>;
}

interface EmscriptenModule {
	FS: { mkdir(path: string): void; writeFile(path: string, data: Uint8Array | string): void; readFile(path: string): Uint8Array };
	callMain(args: string[]): number | void;
}
type Factory = (options: object) => Promise<EmscriptenModule>;

const scope = self as unknown as {
	postMessage(message: CompileReply): void;
	onmessage: ((event: MessageEvent<CompileRequest>) => void) | null;
};

let base = '';
let manifest: Promise<Manifest> | undefined;
/** Whether everything the first Compile fetches has arrived, so later ones skip the 'download' stage. */
let downloaded = false;
/** Fetched once per worker: a version's files never change. */
const files = new Map<string, Promise<Uint8Array>>();
/** How many times each tool's module failed to import, for a fresh URL on the next try. */
const failedImports = new Map<string, number>();
/** Each tool compiled once and instantiated afresh for every run, since a run leaves it spent. */
const tools = new Map<string, Promise<{ factory: Factory; module: WebAssembly.Module }>>();

/** A file of the version this worker holds is no longer there: the site was deployed since. */
class StaleVersion extends Error {}

/**
 * The response, if it is the file asked for. A host that answers a missing file
 * with its app's page (a single-page fallback) says 200 and sends HTML, which
 * would otherwise reach the compiler as a header or a tool.
 */
function checked(response: Response, what: string, versioned: boolean): Response {
	const html = (response.headers.get('content-type') ?? '').includes('text/html');
	if (response.ok && !html) return response;
	if (versioned && (response.status === 404 || html)) throw new StaleVersion();
	throw new Error(
		`Could not load the compiler's ${what} (${html ? 'the site sent a page instead' : response.status}). ` +
			'Reload the page and compile again.'
	);
}

/**
 * `fetch`, with a failure of the network itself (offline, a host that does not allow
 * this page to read it) said in words: the browser's own is just "Failed to fetch".
 */
async function get(url: string, what: string, init?: RequestInit): Promise<Response> {
	try {
		return await fetch(url, init);
	} catch {
		throw new Error(`Could not download the compiler's ${what}. Check your connection, then compile again.`);
	}
}

/** Drops a failed entry, unless a newer one has taken its place meanwhile. */
function evict<T>(cache: Map<string, Promise<T>>, key: string, entry: Promise<T>) {
	entry.catch(() => cache.get(key) === entry && cache.delete(key));
}

function fetchBytes(path: string, version: string): Promise<Uint8Array> {
	const key = `${version}/${path}`;
	let file = files.get(key);
	if (!file) {
		file = get(`${base}${version}/${path}`, path).then(async (response) =>
			new Uint8Array(await checked(response, path, true).arrayBuffer())
		);
		evict(files, key, file);
		files.set(key, file);
	}
	return file;
}

function loadManifest(): Promise<Manifest> {
	manifest ??= get(`${base}manifest.json`, 'manifest', { cache: 'no-cache' }).then(async (response) => {
		const found = (await checked(response, 'manifest', false).json()) as Manifest;
		// The name of a folder in the build, not a path out of it.
		if (!/^[0-9a-f]{12}$/.test(String(found?.version))) {
			throw new Error("The compiler's manifest is not one this page understands. Reload the page and compile again.");
		}
		return found;
	});
	const loading = manifest;
	loading.catch(() => manifest === loading && (manifest = undefined));
	return loading;
}

function loadTool(name: string, version: string) {
	const key = `${version}/${name}`;
	let tool = tools.get(key);
	if (!tool) {
		const at = `${base}${version}/tools/${name}`;
		// A browser keeps a failed import for its URL: a retry asks for a new one.
		const attempt = failedImports.get(key) ?? 0;
		tool = Promise.all([
			import(/* @vite-ignore */ attempt ? `${at}.mjs?retry=${attempt}` : `${at}.mjs`).then(
				(m) => m.default as Factory,
				async () => {
					failedImports.set(key, attempt + 1);
					// An import that failed says little: ask the server what is there.
					checked(await get(`${at}.mjs`, `${name}.mjs`, { method: 'HEAD' }), `${name}.mjs`, true);
					throw new Error(`Could not load the compiler's ${name}.mjs. Reload the page and compile again.`);
				}
			),
			get(`${at}.wasm`, `${name}.wasm`).then(async (response) => {
				checked(response, `${name}.wasm`, true);
				// Streaming needs the server to say application/wasm; not every host does.
				return (response.headers.get('content-type') ?? '').startsWith('application/wasm')
					? WebAssembly.compileStreaming(response)
					: WebAssembly.compile(await response.arrayBuffer());
			})
		]).then(([factory, module]) => ({ factory, module }));
		evict(tools, key, tool);
		tools.set(key, tool);
	}
	return tool;
}

function write(fs: EmscriptenModule['FS'], path: string, data: Uint8Array | string) {
	let at = '';
	for (const part of path.split('/').slice(1, -1)) {
		at += '/' + part;
		try {
			fs.mkdir(at);
		} catch {
			// Already there.
		}
	}
	fs.writeFile(path, data);
}

/** Runs one tool on `inputs` and returns `output`, or throws with what it printed. */
async function run(
	name: string,
	version: string,
	args: string[],
	inputs: Array<[string, Uint8Array | string]>,
	output: string,
	log: string[]
): Promise<Uint8Array> {
	const { factory, module } = await loadTool(name, version);
	const printed: string[] = [];
	// Emscripten's own loader waits for instantiateWasm's callback and has no way to hear
	// it failed (out of memory on a phone, say): the failure ends the run from here.
	let failed: (cause: unknown) => void = () => {};
	const instantiation = new Promise<never>((_, reject) => (failed = reject));
	// The tools name themselves after their argv[0], which here is a placeholder.
	const tidy = (line: string) => line.replace(/^\.\/this\.program: /, '');
	const tool = await Promise.race([instantiation, factory({
		noInitialRun: true,
		print: () => {},
		printErr: (line: string) => line && printed.push(tidy(line)),
		instantiateWasm(imports: WebAssembly.Imports, done: (instance: WebAssembly.Instance, module: WebAssembly.Module) => void) {
			WebAssembly.instantiate(module, imports).then(
				(instance) => done(instance, module),
				(cause) => failed(new Error(`The compiler could not start (${name}): ${cause instanceof Error ? cause.message : String(cause)}`))
			);
			return {};
		}
	})]);
	for (const [path, data] of inputs) write(tool.FS, path, data);
	let status = 0;
	try {
		const result = tool.callMain(args);
		if (typeof result === 'number') status = result;
	} catch (cause) {
		const code = (cause as { status?: unknown })?.status;
		if (typeof code !== 'number') {
			throw new Error(`The compiler stopped unexpectedly (${name}): ${cause instanceof Error ? cause.message : String(cause)}`);
		}
		status = code;
	}
	log.push(...printed);
	if (status !== 0) throw new Error(printed.join('\n') || `${name} failed (exit ${status}).`);
	try {
		return tool.FS.readFile(output);
	} catch {
		throw new Error(printed.join('\n') || `${name} did not write ${output}.`);
	}
}

const DEFINES = [
	'-D__AVR_ATmega328P__',
	'-D__AVR_DEVICE_NAME__=atmega328p',
	'-DF_CPU=16000000L',
	'-DARDUINO=10819',
	'-DARDUINO_AVR_UNO',
	'-DARDUINO_ARCH_AVR'
];
/** The Arduino IDE's flags for the Uno, less -flto: the core here is prebuilt without it. */
const FLAGS = [
	'-mmcu=avr5',
	'-mn-flash=1',
	'-mno-skip-bug',
	'-Os',
	'-std=gnu++11',
	'-fpermissive',
	'-Wno-error=narrowing',
	'-fno-exceptions',
	'-fno-threadsafe-statics',
	'-fno-rtti',
	'-fno-enforce-eh-specs',
	'-ffunction-sections',
	'-fdata-sections'
];
const INCLUDES = [
	'-isystem', '/sysroot/gcc/include',
	'-isystem', '/sysroot/avr/include',
	'-I', '/arduino/core',
	'-I', '/arduino/variant',
	'-I', '/arduino/libraries/Wire/src',
	'-I', '/arduino/libraries/Wire/src/utility',
	'-I', '/arduino/libraries/SPI/src',
	'-I', '/libraries/Servo/src'
];

/** C and C++ comments and literals, blanked so that a name in one does not count as a use. */
const commentsAndLiterals = /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g;

async function compile({ source, includes }: CompileRequest, progress: (stage: 'download' | 'compile') => void) {
	const fresh = !downloaded;
	if (fresh) progress('download');
	const { version, headers, link, extras, libraries } = await loadManifest();

	const used = Object.entries(libraries).filter(([, library]) =>
		library.headers.some((header) => includes.includes(header))
	);
	const sources = used.flatMap(([name, library]) => library.sources.map((file) => `libraries/${name}/${file}`));
	// Everything in parallel; the first time this is the whole download.
	const [headerFiles, linkFiles, libraryFiles] = await Promise.all([
		Promise.all(headers.map(async (path) => [path, await fetchBytes('fs' + path, version)] as [string, Uint8Array])),
		Promise.all(
			[...link, 'avr5.xn'].map(async (file) => [file, await fetchBytes(`link/${file}`, version)] as [string, Uint8Array])
		),
		Promise.all(sources.map(async (path) => [`/${path}`, await fetchBytes(`fs/${path}`, version)] as [string, Uint8Array])),
		...['cc1plus', 'avr-as', 'avr-ld', 'avr-objcopy'].map((tool) => loadTool(tool, version))
	]);
	const units: Array<[string, Uint8Array | string]> = [['/build/sketch.cpp', source], ...libraryFiles];
	// The core's extra pieces, for a sketch (or library) whose code names one of their functions.
	const text = units
		.map(([, data]) => (typeof data === 'string' ? data : new TextDecoder().decode(data)))
		.join('\n')
		.replace(commentsAndLiterals, ' ');
	const extraFiles = await Promise.all(
		extras
			.filter(({ functions }) => functions.some((name) => new RegExp(`(?<!(?:\\.|->|\\w\\s*::)\\s*)\\b${name}\\b`).test(text)))
			.map(async ({ file }) => [`/core/${file}`, await fetchBytes(`fs/core/${file}`, version)] as [string, Uint8Array])
	);
	units.push(...extraFiles);
	downloaded = true;
	if (fresh) progress('compile');
	const libraryIncludes = Object.keys(libraries).flatMap((name) => ['-I', `/libraries/${name}`]);

	const log: string[] = [];
	const objects: Array<[string, Uint8Array]> = [];
	for (const [i, [path, text]] of units.entries()) {
		const assembly = await run(
			'cc1plus',
			version,
			['-quiet', '-imultilib', 'avr5', ...DEFINES, ...INCLUDES, ...libraryIncludes, path, ...FLAGS, '-dumpbase', path.split('/').pop()!, '-o', '/out.s'],
			[...headerFiles, [path, text]],
			'/out.s',
			log
		);
		objects.push([
			`/build/${i}.o`,
			await run('avr-as', version, ['-mmcu=atmega328p', '-o', '/out.o', '/in.s'], [['/in.s', assembly]], '/out.o', log)
		]);
	}

	const elf = await run(
		'avr-ld',
		version,
		[
			'-m', 'avr5',
			// ld's own default puts .data at 0x60, which on the ATmega328P is I/O; SRAM starts at 0x100.
			'-Tdata=0x800100',
			// The ATmega328P's own memories, which the generic avr5 script does not know: 2 KB of
			// SRAM from 0x100 and 32 KB of flash. Without them a sketch too big for either links,
			// and fails only when it runs.
			'--defsym=__DATA_REGION_ORIGIN__=0x800100',
			'--defsym=__DATA_REGION_LENGTH__=0x800',
			'--defsym=__TEXT_REGION_LENGTH__=0x8000',
			'--gc-sections',
			'-o', '/out.elf',
			'/link/crtatmega328p.o',
			...objects.map(([path]) => path),
			'-L/link',
			// One group, searched until nothing new is needed: the core calls libc (malloc, for
			// String), and libc and libm call libgcc and each other.
			'--start-group', '/link/libarduino.a', '-lm', '-lc', '-lgcc', '--end-group'
		],
		[
			...objects,
			...linkFiles.filter(([file]) => file !== 'avr5.xn').map(([file, data]) => [`/link/${file}`, data] as [string, Uint8Array]),
			['/ldscripts/avr5.xn', linkFiles.find(([file]) => file === 'avr5.xn')![1]]
		],
		'/out.elf',
		log
	).catch((cause: Error) => {
		throw new Error(tooBig(cause.message) ?? cause.message);
	});
	const hex = await run(
		'avr-objcopy',
		version,
		['-O', 'ihex', ...NOT_FLASH.flatMap((section) => ['-R', section]), '/out.elf', '/out.hex'],
		[['/out.elf', elf]],
		'/out.hex',
		log
	);
	return { hex: new TextDecoder().decode(hex), diagnostics: log.join('\n') };
}

/**
 * Sections that are not flash: EEPROM contents, fuses, lock bits and the signature
 * (avr/fuse.h, avr/signature.h), which a programmer writes apart from the program.
 */
const NOT_FLASH = ['.eeprom', '.fuse', '.lock', '.signature', '.user_signatures'];

/** The linker's complaint about a sketch too big for the chip, said the way the Arduino IDE says it. */
function tooBig(message: string): string | undefined {
	const data = /region [`']?data'? overflowed by (\d+) bytes|not within region [`']?data/.exec(message);
	const text = /region [`']?text'? overflowed by (\d+) bytes|not within region [`']?text/.exec(message);
	if (text) {
		return (
			`Sketch too big: it needs ${text[1] ? `${text[1]} bytes more than` : 'more than'} the Uno's 32,768 bytes of flash. ` +
			`Make it smaller, or use less text and fewer tables.\n\n${message}`
		);
	}
	if (data) {
		return (
			`Not enough memory: the sketch's global variables need ${data[1] ? `${data[1]} bytes more than` : 'more than'} ` +
			`the Uno's 2,048 bytes of RAM. Make arrays smaller, or keep constant text in flash with F("...").\n\n${message}`
		);
	}
	return undefined;
}

/** Forgets the version held, so the next Compile reads the manifest and fetches afresh. */
function forget() {
	manifest = undefined;
	downloaded = false;
	files.clear();
	tools.clear();
}

scope.onmessage = async ({ data }) => {
	base = data.base;
	const progress = (stage: 'download' | 'compile') => scope.postMessage({ id: data.id, stage });
	try {
		let result;
		try {
			result = await compile(data, progress);
		} catch (cause) {
			if (!(cause instanceof StaleVersion)) throw cause;
			// The site was deployed since this worker read the manifest: once more, on the new version.
			forget();
			result = await compile(data, progress).catch((again) => {
				throw again instanceof StaleVersion
					? new Error("Could not load the compiler's files. Reload the page and compile again.")
					: again;
			});
		}
		scope.postMessage({ id: data.id, ok: true, ...result });
	} catch (cause) {
		scope.postMessage({ id: data.id, ok: false, error: cause instanceof Error ? cause.message : String(cause) });
	}
};
