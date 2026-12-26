// Python'dan gelen görselleri filigran/metadata dedektörlerinden geçiren yan süreç.
// Protokol (stdin): u32le başlık uzunluğu, JSON başlık, dosya baytları, RGBA pikseller.
// Protokol (stdout): istek başına bir JSON satırı.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import config from './vendor/synthid.json';
import { detectBytedanceWatermark } from './vendor/background/bytedance-watermark';
import { detectInvisibleWatermark } from './vendor/background/invisible-watermark';
import { detectAiMetadata } from './vendor/background/metadata';
import type { PixelImage } from './vendor/background/preprocess';
import {
  searchCroppedSynthId,
  synthIdScore,
  type CropSearchConfig,
  type SynthIdDetector,
} from './vendor/background/synthid';
import { detectVisibleWatermark } from './vendor/background/visible-watermark';

interface Header {
  op: 'scan' | 'crop';
  width: number;
  height: number;
  fileBytes: number;
}

const templates = join(dirname(fileURLToPath(import.meta.url)), 'templates');
const detectors = config.templates.map((entry) => {
  const bytes = new Uint8Array(readFileSync(join(templates, entry.file)));
  const half = bytes.length / 2;
  return { ...entry, weights: bytes.subarray(0, half), phases: bytes.subarray(half) } as unknown as SynthIdDetector;
});

function attempt<T>(errors: string[], name: string, run: () => T): T | null {
  try {
    return run();
  } catch (error) {
    errors.push(`${name}: ${error}`);
    return null;
  }
}

function handle(header: Header, file: Uint8Array, image: PixelImage) {
  const errors: string[] = [];
  if (header.op === 'crop') {
    const provider = attempt(errors, 'synthid-crop', () =>
      searchCroppedSynthId(image, detectors, config.cropSearch as unknown as CropSearchConfig, new Map()),
    );
    return { provider, errors };
  }
  return {
    metadata: attempt(errors, 'metadata', () => detectAiMetadata(file)),
    synthid: attempt(errors, 'synthid', () =>
      detectors.map((d) => ({ provider: d.provider, threshold: d.threshold, score: synthIdScore(image, d) })),
    ),
    invisible: attempt(errors, 'invisible', () => detectInvisibleWatermark(image)),
    bytedance: attempt(errors, 'bytedance', () => detectBytedanceWatermark(image)),
    visible: attempt(errors, 'visible', () => detectVisibleWatermark(image)),
    errors,
  };
}

let chunks: Buffer[] = [];
let size = 0;
let needed = 4;

function drain() {
  while (size >= needed) {
    const all = chunks.length === 1 ? chunks[0] : Buffer.concat(chunks);
    chunks = [all];
    const headerEnd = 4 + all.readUInt32LE(0);
    if (size < headerEnd) {
      needed = headerEnd;
      return;
    }
    const header = JSON.parse(all.toString('utf8', 4, headerEnd)) as Header;
    const fileEnd = headerEnd + header.fileBytes;
    const end = fileEnd + header.width * header.height * 4;
    if (size < end) {
      needed = end;
      return;
    }
    const file = new Uint8Array(all.subarray(headerEnd, fileEnd));
    const data = new Uint8ClampedArray(all.subarray(fileEnd, end));
    const image: PixelImage = { width: header.width, height: header.height, channels: 4, data };
    process.stdout.write(JSON.stringify(handle(header, file, image)) + '\n');
    chunks = [all.subarray(end)];
    size -= end;
    needed = 4;
  }
}

process.stdin.on('data', (chunk: Buffer) => {
  chunks.push(chunk);
  size += chunk.length;
  drain();
});
process.stdin.on('end', () => process.exit(0));
