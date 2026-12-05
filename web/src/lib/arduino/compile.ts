// The page's side of the in-browser Arduino compiler (compile.worker.ts).

import { assets } from '$app/paths';
import { prepareArduinoSketch, sketchIncludes } from './sketch';

export interface CompileRequest {
	id: number;
	/** Where static/avr is served, ending in a slash. */
	base: string;
	/** The sketch as C++, from `prepareArduinoSketch`. */
	source: string;
	/** The headers it includes, to know which source libraries to build with it. */
	includes: string[];
}

export type CompileReply =
	| { id: number; stage: 'download' | 'compile' }
	| { id: number; ok: true; hex: string; diagnostics: string }
	| { id: number; ok: false; error: string };

/** The libraries a sketch can include, for the message when it names another. */
export const LIBRARIES = ['EEPROM', 'LiquidCrystal_I2C', 'SPI', 'Servo', 'Wire'];

/**
 * Where the compiler's files are served: the site's own static/avr (made by
 * scripts/copy-avr.mjs), or the address in VITE_COMPILER_URL when a build sets it,
 * a CDN or a separate build of the toolchain say. The worker reads manifest.json
 * there and the files under it, so a host other than the site's must allow
 * cross-origin reads (Access-Control-Allow-Origin).
 */
const COMPILER_URL = () => {
	const own = import.meta.env.VITE_COMPILER_URL as string | undefined;
	const at = own?.trim() ? own.trim() : `${assets}/avr/`;
	return new URL(at.endsWith('/') ? at : `${at}/`, location.href).href;
};

/** A sketch that takes longer than this to build has the compiler stuck, not working. */
const COMPILE_TIMEOUT = 120_000;
/** The first Compile's download, about 7 MB: ten minutes is 12 KB/s. */
const DOWNLOAD_TIMEOUT = 600_000;

let worker: Worker | undefined;
let nextId = 1;
/** One at a time: the worker runs one tool at a time anyway. */
let queue: Promise<unknown> = Promise.resolve();
let loaded = false;

/** Whether the compiler has been downloaded on this page, so Compile starts at once. */
export function compilerLoaded(): boolean {
	return loaded;
}

export function compilerSupported(): boolean {
	return typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined';
}

function start(): Worker {
	worker ??= new Worker(new URL('./compile.worker.ts', import.meta.url), { type: 'module' });
	return worker;
}

function stop() {
	worker?.terminate();
	worker = undefined;
	loaded = false;
}

/**
 * Compiles `sketch` for the Uno and resolves with its Intel HEX, or rejects with
 * the compiler's messages. `onStage` hears 'download' when this Compile is the
 * one fetching the compiler, and 'compile' once it is building. A job still
 * waiting its turn when `signal` aborts is dropped, so a Compile left behind by
 * selecting another chip does not hold up the next one.
 */
export function compileSketch(
	sketch: string,
	onStage?: (stage: 'download' | 'compile') => void,
	signal?: AbortSignal
): Promise<{ hex: string; diagnostics: string }> {
	const includes = sketchIncludes(sketch);
	const source = prepareArduinoSketch(sketch);
	const job = queue.then(
		() =>
			new Promise<{ hex: string; diagnostics: string }>((resolve, reject) => {
				if (signal?.aborted) {
					reject(new Error('Compile cancelled.'));
					return;
				}
				const id = nextId++;
				const current = start();
				let timer: ReturnType<typeof setTimeout> | undefined;
				const limit = (ms: number, message: string) => {
					clearTimeout(timer);
					timer = setTimeout(() => {
						finish();
						stop();
						reject(new Error(message));
					}, ms);
				};
				limit(COMPILE_TIMEOUT, 'Compiling took longer than two minutes and was stopped.');
				const finish = () => {
					clearTimeout(timer);
					current.removeEventListener('message', listen);
					current.removeEventListener('error', fail);
				};
				const listen = ({ data }: MessageEvent<CompileReply>) => {
					if (data.id !== id) return;
					if ('stage' in data) {
						if (data.stage === 'download') {
							limit(DOWNLOAD_TIMEOUT, 'Downloading the compiler took longer than ten minutes and was stopped.');
						} else {
							loaded = true;
							limit(COMPILE_TIMEOUT, 'Compiling took longer than two minutes and was stopped.');
						}
						onStage?.(data.stage);
						return;
					}
					finish();
					// A failed download leaves `loaded` alone; one that finished said so with
					// the 'compile' stage, whatever the sketch then did.
					if (data.ok) {
						loaded = true;
						resolve({ hex: data.hex, diagnostics: data.diagnostics });
					} else {
						reject(new Error(explain(data.error, includes)));
					}
				};
				const fail = (event: ErrorEvent) => {
					finish();
					stop();
					reject(new Error(`The compiler could not start${event.message ? `: ${event.message}` : '.'}`));
				};
				current.addEventListener('message', listen);
				current.addEventListener('error', fail);
				current.postMessage({ id, base: COMPILER_URL(), source, includes } satisfies CompileRequest);
			})
	);
	queue = job.catch(() => {});
	return job;
}

/** The compiler's messages, with a missing library or function said plainly first. */
function explain(error: string, includes: string[]): string {
	if (/undefined reference to `eeprom_/.test(error)) {
		return (
			"avr-libc's eeprom_* functions are not available here. Use the EEPROM library instead: " +
			`#include <EEPROM.h>, then EEPROM.read, EEPROM.write, EEPROM.get and EEPROM.put.\n\n${error}`
		);
	}
	const missing = error.match(/fatal error: ([^:\n]+): No such file or directory/)?.[1];
	if (!missing || !includes.includes(missing)) return error;
	return (
		`Library not found: ${missing}. The libraries that can be used here are ${LIBRARIES.join(', ')}, ` +
		`and the Arduino core.\n\n${error}`
	);
}
