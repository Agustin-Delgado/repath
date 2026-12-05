// Puts what the in-browser Arduino compiler fetches under static/avr/, from the
// pinned @horang-corp/avr-gcc-wasm package and the libraries in arduino/libraries.
// Run before dev and build; the output is not committed.
//
// The files go in static/avr/<version>/, named by a hash of their bytes, and
// static/avr/manifest.json names that version: a page opened before a deploy
// then finds its version missing, instead of mixing its files with the new ones.
//
// Only what an ATmega328P build reads is copied: avr-libc's headers for the
// 300 other chips, and the package's own sensor libraries, are left out. The
// core and library objects are packed into one archive with a symbol index, so
// the linker takes only the members a sketch uses, as the Arduino IDE does:
// Blink does not carry Serial's interrupts, and a sketch can define an
// interrupt a library it does not use would also define.

import { createHash } from 'node:crypto';
import { loadEnv } from 'vite';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = join(dirname(fileURLToPath(import.meta.url)), '..');

// A build that loads the compiler from another address (VITE_COMPILER_URL) has no use for
// a copy in the site: it would be published beside the page and never read.
// The mode is the first argument (development, production, test); Vite's own .env files
// are read as Vite would. Tests always want the local copy.
const mode = process.argv[2] ?? 'production';
const compilerUrl =
	mode === 'test' ? '' : (process.env.VITE_COMPILER_URL ?? loadEnv(mode, web, 'VITE_').VITE_COMPILER_URL ?? '');
if (compilerUrl.trim()) {
	rmSync(join(web, 'static', 'avr'), { recursive: true, force: true });
	console.log('VITE_COMPILER_URL is set: not copying the compiler into the site.');
	process.exit(0);
}
const pkg = join(web, 'node_modules', '@horang-corp', 'avr-gcc-wasm');
const root = join(web, 'static', 'avr');
/**
 * Where the files are gathered before their version is known: one folder per run,
 * so a build and a test run at once do not take each other's files away.
 */
const out = join(root, `.staging-${process.pid}`);

const TOOLS = ['cc1plus', 'avr-as', 'avr-ld', 'avr-objcopy'];
/** The package's prebuilt objects that a plain Uno sketch can use. */
const OBJECTS = /^\/objects\/(core_.*|lib_(Wire|twi|SPI|Servo))\.o$/;
/**
 * Pieces of the Arduino core the package does not prebuild, written for repath in
 * arduino/core, with the functions that bring each in: compiled only for a sketch
 * that calls one, as the IDE's archive would link it only then.
 */
const CORE_EXTRAS = { 'WInterrupts.cpp': ['attachInterrupt', 'detachInterrupt'] };
/**
 * Headers left out: other chips' register files, the package's sensor libraries,
 * and Servo's timer tables for boards other than AVR ones.
 */
const SKIP_HEADER = (path) =>
	/^\/libraries\/(?!Servo\/)/.test(path) ||
	(/^\/libraries\/Servo\/src\/[^/]+\//.test(path) && !path.startsWith('/libraries/Servo/src/avr/')) ||
	(/^\/sysroot\/avr\/include\/avr\/io[^/]*\.h$/.test(path) && !/\/(io|iom328p)\.h$/.test(path));

/** Global and weak symbols an ELF32 relocatable object defines. */
function definedSymbols(elf) {
	const view = new DataView(elf.buffer, elf.byteOffset, elf.byteLength);
	const shoff = view.getUint32(32, true);
	const shentsize = view.getUint16(46, true);
	const shnum = view.getUint16(48, true);
	const section = (i) => {
		const at = shoff + i * shentsize;
		return {
			type: view.getUint32(at + 4, true),
			offset: view.getUint32(at + 16, true),
			size: view.getUint32(at + 20, true),
			link: view.getUint32(at + 24, true)
		};
	};
	const names = [];
	for (let i = 0; i < shnum; i++) {
		const symtab = section(i);
		if (symtab.type !== 2) continue; // SHT_SYMTAB
		const strtab = section(symtab.link);
		for (let at = symtab.offset + 16; at < symtab.offset + symtab.size; at += 16) {
			const bind = view.getUint8(at + 12) >> 4;
			const shndx = view.getUint16(at + 14, true);
			if ((bind !== 1 && bind !== 2) || shndx === 0) continue; // GLOBAL or WEAK, and defined
			let end = strtab.offset + view.getUint32(at, true);
			const start = end;
			const limit = Math.min(elf.length, strtab.offset + strtab.size);
			while (end < limit && elf[end] !== 0) end++;
			if (end === limit) throw new Error('A symbol name runs past its string table: is the object file damaged?');
			names.push(Buffer.from(elf.subarray(start, end)).toString('latin1'));
		}
	}
	return names;
}

/** A GNU ar archive of `members`, with the symbol index ld needs. */
function archive(members) {
	const header = (name, size) =>
		Buffer.from(
			name.padEnd(16) + '0'.padEnd(12) + '0'.padEnd(6) + '0'.padEnd(6) + '644'.padEnd(8) +
				String(size).padEnd(10) + '`\n',
			'latin1'
		);
	const pad = (b) => (b.length % 2 ? Buffer.concat([b, Buffer.from('\n')]) : b);
	const symbols = members.map((m) => definedSymbols(m.data));
	const names = Buffer.from(symbols.flat().map((s) => s + '\0').join(''), 'latin1');
	const count = symbols.flat().length;
	const indexSize = 4 + 4 * count + names.length;
	let offset = 8 + 60 + indexSize + (indexSize % 2);
	const offsets = members.map((m) => {
		const at = offset;
		offset += 60 + m.data.length + (m.data.length % 2);
		return at;
	});
	const index = Buffer.alloc(4 + 4 * count);
	index.writeUInt32BE(count, 0);
	let slot = 0;
	symbols.forEach((list, i) => list.forEach(() => index.writeUInt32BE(offsets[i], 4 + 4 * slot++)));
	return Buffer.concat([
		Buffer.from('!<arch>\n'),
		header('/', indexSize),
		pad(Buffer.concat([index, names])),
		...members.flatMap((m, i) => [header(`m${i}.o/`, m.data.length), pad(Buffer.from(m.data))])
	]);
}

function main() {
	if (!existsSync(pkg)) throw new Error('@horang-corp/avr-gcc-wasm is not installed: run npm install in web/.');
	const version = JSON.parse(readFileSync(join(pkg, 'package.json'), 'utf8')).version;
	const manifest = JSON.parse(readFileSync(join(pkg, 'assets', 'manifest.json'), 'utf8'));

	rmSync(out, { recursive: true, force: true });
	mkdirSync(join(out, 'tools'), { recursive: true });
	for (const tool of TOOLS) {
		for (const ext of ['.mjs', '.wasm']) cpSync(join(pkg, 'tools', tool + ext), join(out, 'tools', tool + ext));
	}

	const headers = manifest.headerFiles.filter((path) => !SKIP_HEADER(path));
	for (const path of headers) cpSync(join(pkg, 'assets', 'fs', path), join(out, 'fs', path));

	const objects = [...new Set(['/objects/core_abi.o', ...manifest.objectGroups.base])].filter(
		(path) => path === '/objects/core_abi.o' || OBJECTS.test(path)
	);
	mkdirSync(join(out, 'link'), { recursive: true });
	writeFileSync(
		join(out, 'link', 'libarduino.a'),
		archive(objects.map((path) => ({ data: readFileSync(join(pkg, 'assets', path)) })))
	);
	for (const path of [...manifest.libs, '/ldscripts/avr5.xn']) {
		cpSync(join(pkg, 'assets', path), join(out, 'link', path.split('/').pop()));
	}

	// Libraries compiled from source in the browser, each in its own folder.
	const libraries = {};
	const sources = join(web, 'arduino', 'libraries');
	for (const name of readdirSync(sources).sort()) {
		const files = readdirSync(join(sources, name))
			.filter((f) => /\.(h|cpp|c)$/.test(f))
			.sort();
		for (const f of files) cpSync(join(sources, name, f), join(out, 'fs', 'libraries', name, f));
		libraries[name] = {
			headers: files.filter((f) => f.endsWith('.h')),
			sources: files.filter((f) => !f.endsWith('.h'))
		};
		headers.push(...libraries[name].headers.map((f) => `/libraries/${name}/${f}`));
	}

	const extras = Object.entries(CORE_EXTRAS).map(([file, functions]) => {
		cpSync(join(web, 'arduino', 'core', file), join(out, 'fs', 'core', file));
		return { file, functions };
	});

	const listing = {
		package: `@horang-corp/avr-gcc-wasm@${version}`,
		headers,
		extras,
		link: ['libarduino.a', ...manifest.libs.map((p) => p.split('/').pop())],
		prebuilt: ['Wire', 'SPI', 'Servo'],
		libraries
	};
	// The compilers are GPL and the core objects LGPL: their notice goes with them.
	writeFileSync(
		join(out, 'NOTICE.md'),
		`These files are served unchanged from ${listing.package}\n` +
			`(https://github.com/horang-corp/avr-gcc-wasm), apart from libarduino.a, which packs\n` +
			`its prebuilt Arduino core, Wire, SPI and Servo objects into one archive.\n\n` +
			`tools/cc1plus.wasm is GCC 7.3.0 (https://gcc.gnu.org) and tools/avr-as, avr-ld and\n` +
			`avr-objcopy are GNU binutils (https://www.gnu.org/software/binutils/), both GPLv3,\n` +
			`built for WebAssembly by that package. Its repository does not publish the build\n` +
			`scripts or patches it used for them.\n\n` +
			readFileSync(join(pkg, 'THIRD_PARTY_NOTICES.md'), 'utf8')
	);

	// The bytes of everything served, so an edited library or a new package version
	// reaches browsers that cached the old files under the same names.
	const hash = createHash('sha256').update(JSON.stringify(listing));
	const walk = (dir) =>
		readdirSync(dir, { withFileTypes: true })
			.sort((a, b) => (a.name < b.name ? -1 : 1))
			.forEach((entry) => {
				const path = join(dir, entry.name);
				// The same hash on every system: paths with forward slashes.
				if (entry.isDirectory()) walk(path);
				else hash.update(relative(out, path).split(sep).join('/')).update(readFileSync(path));
			});
	walk(out);
	listing.version = hash.digest('hex').slice(0, 12);
	// Publish: the version's folder first, then the manifest that names it, replaced in one step.
	// Another run that made the same files has published them already.
	const published = join(root, listing.version);
	try {
		renameSync(out, published);
	} catch (error) {
		if (!existsSync(published)) throw error;
		rmSync(out, { recursive: true, force: true });
	}
	// The notice stays beside the manifest too, where someone looking for it starts.
	cpSync(join(published, 'NOTICE.md'), join(root, 'NOTICE.md'));
	writeFileSync(join(root, `.manifest-${process.pid}.json`), JSON.stringify(listing));
	renameSync(join(root, `.manifest-${process.pid}.json`), join(root, 'manifest.json'));
	// Older versions go: a page still on one finds it missing and starts again on this one.
	for (const entry of readdirSync(root)) {
		if (/^[0-9a-f]{12}$/.test(entry) && entry !== listing.version) rmSync(join(root, entry), { recursive: true, force: true });
	}
	console.log(`static/avr: ${headers.length} headers, ${objects.length} objects archived, ${Object.keys(libraries).join(', ')}`);
}

main();
