// Password protection with qpdf compiled to WebAssembly (@neslinesli93/qpdf-wasm, qpdf is Apache-2.0).
// The 1.3 MB wasm module loads only when encrypt or decrypt runs. Browser: /pdf/wasm/qpdf.wasm
// (copied by scripts/copy-assets.ts). Node: Emscripten finds qpdf.wasm next to qpdf.js.

export interface EncryptOptions {
  readonly userPassword: string;
  readonly ownerPassword?: string;
  readonly allowPrint?: boolean;
  readonly allowModify?: boolean;
  readonly allowExtract?: boolean;
}

/** The parts of the Emscripten runtime we use. writeFile and unlink exist at runtime but not in the .d.ts. */
interface QpdfRuntime {
  callMain(args: string[]): number;
  FS: {
    writeFile(path: string, data: Uint8Array): void;
    readFile(path: string): Uint8Array;
    unlink(path: string): void;
  };
}

interface QpdfModuleOptions {
  locateFile?: () => string;
  noInitialRun: true;
  print: (message: string) => void;
  printErr: (message: string) => void;
}

type QpdfFactory = (options: QpdfModuleOptions) => Promise<QpdfRuntime>;

export const INCORRECT_PASSWORD_MESSAGE = 'Incorrect password. Check the password and try again.';

/** Collector for the current call. Only one qpdf call runs at a time (see queue). */
let activeStderr: string[] | null = null;
let runtimePromise: Promise<QpdfRuntime> | null = null;
let queue: Promise<unknown> = Promise.resolve();
let callCounter = 0;

function collect(message: string): void {
  activeStderr?.push(message);
}

async function loadRuntime(): Promise<QpdfRuntime> {
  if (runtimePromise) return runtimePromise;
  const mod = await import('@neslinesli93/qpdf-wasm');
  const createModule = mod.default as unknown as QpdfFactory;
  const options: QpdfModuleOptions = {
    noInitialRun: true,
    print: () => {},
    printErr: collect,
    ...(typeof window !== 'undefined' ? { locateFile: () => '/pdf/wasm/qpdf.wasm' } : {}),
  };
  // This qpdf build ignores print/printErr and binds console.log/console.error once while the factory
  // runs. Swap in forwarders for that synchronous moment so qpdf messages reach the collector, not the console.
  const original = { log: console.log, error: console.error };
  console.log = () => {};
  console.error = (...args: unknown[]) => {
    if (activeStderr) activeStderr.push(args.map(String).join(' '));
    else original.error(...args);
  };
  let pending: Promise<QpdfRuntime>;
  try {
    pending = createModule(options);
  } finally {
    console.log = original.log;
    console.error = original.error;
  }
  runtimePromise = pending.catch((error: unknown) => {
    runtimePromise = null;
    throw new Error(
      `Could not load the PDF security engine: ${error instanceof Error ? error.message : error}`,
    );
  });
  return runtimePromise;
}

interface QpdfResult {
  readonly code: number;
  readonly output: Uint8Array | null;
  readonly stderr: string;
}

function tryRead(runtime: QpdfRuntime, path: string): Uint8Array | null {
  try {
    return runtime.FS.readFile(path).slice();
  } catch {
    return null;
  }
}

function tryUnlink(runtime: QpdfRuntime, path: string): void {
  try {
    runtime.FS.unlink(path);
  } catch {
    // The file was never written.
  }
}

/** Runs qpdf on fresh temp paths. Calls are queued because the wasm runtime and stderr collector are shared. */
function runQpdf(
  bytes: Uint8Array,
  buildArgs: (inPath: string, outPath: string) => string[],
): Promise<QpdfResult> {
  const run = async (): Promise<QpdfResult> => {
    const runtime = await loadRuntime();
    callCounter += 1;
    const id = `${Date.now().toString(36)}-${callCounter}`;
    const inPath = `/in-${id}.pdf`;
    const outPath = `/out-${id}.pdf`;
    const stderr: string[] = [];
    const proc = (globalThis as { process?: { exitCode?: number | string | null } }).process;
    const previousExitCode = proc?.exitCode;
    activeStderr = stderr;
    try {
      runtime.FS.writeFile(inPath, bytes);
      const code = runtime.callMain(buildArgs(inPath, outPath));
      const output = code === 0 || code === 3 ? tryRead(runtime, outPath) : null;
      const cleaned = stderr
        .join('\n')
        .replaceAll(`${inPath}: `, '')
        .replaceAll(inPath, 'the PDF')
        .replaceAll(outPath, 'the output')
        .replace(/^[^\s:]+: /gm, '');
      return { code, output, stderr: cleaned.trim() };
    } finally {
      activeStderr = null;
      // Emscripten sets process.exitCode in Node when qpdf exits non-zero; restore it.
      if (proc) proc.exitCode = previousExitCode;
      tryUnlink(runtime, inPath);
      tryUnlink(runtime, outPath);
    }
  };
  const next = queue.then(run, run);
  queue = next.catch(() => undefined);
  return next;
}

function failure(result: QpdfResult, action: string): Error {
  const detail = result.stderr.length > 0 ? ` ${result.stderr}` : '';
  return new Error(`Could not ${action} this PDF.${detail}`);
}

/** Protects a PDF with AES-256. Needs a user password (to open), an owner password, or both. */
export async function encryptPdfBytes(bytes: Uint8Array, options: EncryptOptions): Promise<Uint8Array> {
  const user = options.userPassword;
  const owner = options.ownerPassword && options.ownerPassword.length > 0 ? options.ownerPassword : user;
  if (user.length === 0 && owner.length === 0) {
    throw new Error('Enter a password to protect the PDF.');
  }
  // Named password options keep passwords that start with "-" from being read as flags.
  const result = await runQpdf(bytes, (inPath, outPath) => [
    '--encrypt',
    `--user-password=${user}`,
    `--owner-password=${owner}`,
    '--bits=256',
    `--print=${options.allowPrint === false ? 'none' : 'full'}`,
    `--modify=${options.allowModify === false ? 'none' : 'all'}`,
    `--extract=${options.allowExtract === false ? 'n' : 'y'}`,
    '--',
    inPath,
    outPath,
  ]);
  if (!result.output) throw failure(result, 'protect');
  return result.output;
}

/** Removes the password from a PDF. Accepts the user or the owner password. */
export async function decryptPdfBytes(bytes: Uint8Array, password: string): Promise<Uint8Array> {
  const result = await runQpdf(bytes, (inPath, outPath) => [
    `--password=${password}`,
    '--decrypt',
    inPath,
    outPath,
  ]);
  if (result.output) return result.output;
  if (/invalid password/i.test(result.stderr)) throw new Error(INCORRECT_PASSWORD_MESSAGE);
  throw failure(result, 'unlock');
}
