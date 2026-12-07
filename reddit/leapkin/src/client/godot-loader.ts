// Boots the Godot 3.5 web export that `npm run export:godot` writes to
// public/godot/.
//
// Downloads index.wasm and index.pck ourselves so we can (a) fetch the
// pre-gzipped copies (index.wasm.gz / index.pck.gz) and unpack them with
// DecompressionStream, and (b) report smooth progress for both files together.
// If the host already decoded the .gz (no 1f 8b magic), the bytes are used as
// is; on any error we fall back to the plain files.
//
// Handing the bytes to the engine:
// - pck: `engine.preloadFile(buffer, path)`, then `engine.start()` with
//   `--main-pack` (what `startGame()` does, minus its own download).
// - wasm: Godot 3.5 always fetches `<executable>.wasm` itself inside
//   `Engine.load()`, so for that one call we answer the fetch with our bytes.

const GODOT_DIR = 'godot';
const BASE = `${GODOT_DIR}/index`;

type GodotConfig = {
  executable: string;
  mainPack?: string;
  fileSizes: Record<string, number>;
  gzFileSizes?: Record<string, number>;
  canvasResizePolicy: number;
  focusCanvas: boolean;
  args: string[];
  experimentalVK: boolean;
  gdnativeLibs: string[];
};

type EngineOverride = { args?: string[]; onExit?: (code: number) => void };

type GodotEngine = {
  init(basePath?: string): Promise<void>;
  preloadFile(file: string | ArrayBuffer, path?: string): Promise<void>;
  start(override?: EngineOverride): Promise<void>;
};

type GodotEngineClass = {
  new (config: Record<string, unknown>): GodotEngine;
  isWebGLAvailable(majorVersion?: number): boolean;
};

declare global {
  interface Window {
    Engine?: GodotEngineClass;
  }
}

/** `fraction` 0..1 of the whole boot; `label` is a short status word. */
export type BootProgress = (fraction: number, label: string) => void;

type FileProgress = { loaded: number; total: number };

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.body.appendChild(script);
  });
}

type Bytes = Uint8Array<ArrayBuffer>;

async function fetchWithProgress(url: string, prog: FileProgress, rawSize: number): Promise<Bytes> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  if (!res.body) {
    const buf = new Uint8Array(await res.arrayBuffer());
    prog.loaded = buf.length;
    return buf;
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      size += value.length;
      prog.loaded = size;
      // The host decoded a .gz for us: the body is bigger than the .gz size.
      if (size > prog.total && rawSize > prog.total) prog.total = rawSize;
    }
  }
  const out = new Uint8Array(size);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.length;
  }
  return out;
}

async function gunzip(bytes: Bytes): Promise<Bytes> {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Downloads one file, preferring the .gz copy. */
async function download(name: string, cfg: GodotConfig, prog: FileProgress): Promise<Bytes> {
  const rawSize = cfg.fileSizes[name] ?? 0;
  const gzSize = cfg.gzFileSizes?.[`${name}.gz`] ?? 0;
  if (gzSize > 0 && typeof DecompressionStream === 'function') {
    try {
      prog.loaded = 0;
      prog.total = gzSize;
      const bytes = await fetchWithProgress(`${GODOT_DIR}/${name}.gz`, prog, rawSize);
      const isGzip = bytes.length > 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
      const out = isGzip ? await gunzip(bytes) : bytes;
      if (rawSize > 0 && out.length !== rawSize) throw new Error(`${name}: size ${out.length} != ${rawSize}`);
      return out;
    } catch (err) {
      console.warn(`[leapkin] ${name}.gz failed, using the plain file:`, err);
    }
  }
  prog.loaded = 0;
  prog.total = rawSize;
  return fetchWithProgress(`${GODOT_DIR}/${name}`, prog, rawSize);
}

/** Answers Godot's own fetch of `<base>.wasm` with bytes we already have. */
function withWasmFetch<T>(wasm: Bytes, run: () => Promise<T>): Promise<T> {
  const original = window.fetch;
  const target = new URL(`${BASE}.wasm`, document.baseURI).href;
  let used = false;
  window.fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (!used && new URL(url, document.baseURI).href === target) {
      used = true;
      return Promise.resolve(new Response(wasm, { status: 200, headers: { 'Content-Type': 'application/wasm' } }));
    }
    return original.call(window, input, init);
  };
  const restore = (): void => {
    if (window.fetch !== original) window.fetch = original;
  };
  return run().finally(restore);
}

/**
 * Loads and starts the engine. Resolves once Godot's main loop is running;
 * Godot then emits its own `ready` event through the bridge.
 */
export async function bootGodot(onProgress: BootProgress): Promise<void> {
  onProgress(0, 'LOADING');
  const res = await fetch(`${GODOT_DIR}/godot-config.json`);
  if (!res.ok) throw new Error(`godot-config.json HTTP ${res.status}`);
  const cfg: GodotConfig = await res.json();

  const scriptP = loadScript(`${GODOT_DIR}/${cfg.executable}.js`);
  const wasmProg: FileProgress = { loaded: 0, total: cfg.gzFileSizes?.['index.wasm.gz'] ?? cfg.fileSizes['index.wasm'] ?? 0 };
  const pckProg: FileProgress = { loaded: 0, total: cfg.gzFileSizes?.['index.pck.gz'] ?? cfg.fileSizes['index.pck'] ?? 0 };

  // Report download progress once per frame; downloads are 92% of the bar.
  let downloading = true;
  const tick = (): void => {
    const total = wasmProg.total + pckProg.total;
    const loaded = Math.min(wasmProg.loaded, wasmProg.total || wasmProg.loaded) + Math.min(pckProg.loaded, pckProg.total || pckProg.loaded);
    if (total > 0) onProgress(Math.min(0.92, (loaded / total) * 0.92), 'LOADING');
    if (downloading) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  let wasm: Bytes;
  let pck: Bytes;
  try {
    [wasm, pck] = await Promise.all([download('index.wasm', cfg, wasmProg), download('index.pck', cfg, pckProg)]);
  } finally {
    downloading = false;
  }
  onProgress(0.94, 'WAKING UP');

  await scriptP;
  const Engine = window.Engine;
  if (!Engine) throw new Error('Godot engine script did not load');
  if (!Engine.isWebGLAvailable()) throw new Error('WebGL is not available on this device.');

  const packPath = `${GODOT_DIR}/${cfg.executable}.pck`;
  const engine = new Engine({
    ...cfg,
    executable: BASE,
    mainPack: packPath,
    fileSizes: Object.fromEntries(Object.entries(cfg.fileSizes).map(([n, s]) => [`${GODOT_DIR}/${n}`, s])),
  });

  const startedAt = performance.now();
  await withWasmFetch(wasm, () => engine.init(BASE));
  onProgress(0.98, 'WAKING UP');
  await engine.preloadFile(pck.buffer, packPath);
  await engine.start({ args: ['--main-pack', packPath, ...cfg.args] });
  onProgress(1, 'READY');
  console.log(`[leapkin] Godot started in ${Math.round(performance.now() - startedAt)} ms`);
}
