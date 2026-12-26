// sidecar/worker.ts
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
// sidecar/vendor/synthid.json
var synthid_default = {
  templates: [
    {
      provider: "google",
      file: "google.bin",
      size: 512,
      cropSearch: true,
      weightScale: 0.003843954371339662,
      threshold: 8,
      source: {
        datasets: [
          {
            dataset: "aoxo/reverse-synthid",
            revision: "7a4fbc2ba0277b0a73a9d6e9a1ebcfa36deb15bf",
            folders: [
              "nano-banana-pro-preview/diverse",
              "gemini-3.1-flash-image-preview/diverse",
              "gemini_random"
            ],
            images: 288
          },
          {
            dataset: "bigdatamark/synthid-research",
            revision: "af707a1b8823b277f260a1ebfbae3c9877d3d897",
            folders: [
              "gemini-3.1-flash-image"
            ],
            images: 700
          }
        ],
        images: 988
      }
    },
    {
      provider: "google",
      file: "google-robust.bin",
      size: 512,
      cropSearch: true,
      weightScale: 0.002039670633062206,
      threshold: 8,
      source: {
        datasets: [
          {
            dataset: "aoxo/reverse-synthid",
            revision: "7a4fbc2ba0277b0a73a9d6e9a1ebcfa36deb15bf",
            folders: [
              "nano-banana-pro-preview/diverse",
              "gemini-3.1-flash-image-preview/diverse",
              "gemini_random"
            ],
            images: 288
          },
          {
            dataset: "bigdatamark/synthid-research",
            revision: "af707a1b8823b277f260a1ebfbae3c9877d3d897",
            folders: [
              "gemini-3.1-flash-image"
            ],
            images: 700
          }
        ],
        images: 988
      }
    },
    {
      provider: "openai",
      file: "openai-512.bin",
      size: 512,
      cropSearch: true,
      weightScale: 0.0014031475609396515,
      threshold: 8,
      source: {
        datasets: [
          {
            dataset: "winrisef/gpt-generated-image-collection",
            revision: "1bbee99d2a9f47c2c23bd692ee4ea10d41a9d566",
            images: 2034
          }
        ],
        images: 2034
      }
    },
    {
      provider: "openai",
      file: "openai-1024.bin",
      size: 1024,
      prescreen: true,
      weightScale: 0.0016245938237845422,
      threshold: 8,
      source: {
        datasets: [
          {
            dataset: "winrisef/gpt-generated-image-collection",
            revision: "1bbee99d2a9f47c2c23bd692ee4ea10d41a9d566",
            images: 2034
          }
        ],
        images: 2034
      }
    },
    {
      provider: "amazon",
      file: "amazon-nova-canvas.bin",
      size: 1024,
      minChannelStd: 0.5,
      weightScale: 0.00408272120727058,
      threshold: 8,
      source: {
        repositories: [
          {
            repository: "ExamProCo/aws-storage-genai-workshop",
            revision: "004e5a6dc999683857a18754b53eb4028932202a",
            images: 1
          },
          {
            repository: "asha1-alt/AITraining-1",
            revision: "09ba28ee8dd20df6a420bec74b294491ea1d122f",
            images: 2
          },
          {
            repository: "aws-samples/amazon-nova-samples",
            revision: "4fc3505d412e2ca88b01917d7d85c3f74a7de0c5",
            images: 1
          },
          {
            repository: "aws-samples/sample-amazon-nova-prompt-examples",
            revision: "3abcdd878999ab27acf81154eba77c998233b173",
            images: 1
          },
          {
            repository: "aws-samples/sample-devops-agent-demo",
            revision: "9408fe6b67223188647d7d45afaa59da1b18c1b8",
            images: 17
          },
          {
            repository: "baochen10luo/stagenthand",
            revision: "6879465c5b6393a636b6b84ac2dbf7cd363f66e5",
            images: 2
          },
          {
            repository: "camila-hinojosa-anez/practice-speaking-with-sonic",
            revision: "7a4d96604de93ab141c030e25d8dec0c2eb2bb83",
            images: 3
          },
          {
            repository: "leegilmorecode/llm-image-assertions",
            revision: "b691209206dff2a6dcdb239230af0ad93fa89f1f",
            images: 1
          },
          {
            repository: "niravdd/ArtSmoker",
            revision: "456c569de42f3eef27eea3b7713e6fbb518e79e9",
            images: 46
          },
          {
            repository: "stellarshenson/stellars-jupyterhub-ds",
            revision: "305e9f978fc42317218d4cf8d5e50797dd086423",
            images: 1
          }
        ],
        images: 75
      }
    }
  ],
  cropSearch: {
    threshold: 8,
    minAxis: 0.3,
    minBoth: 0.75,
    maxSkew: 0.02,
    sizes: {
      google: [
        [
          1024,
          1024
        ],
        [
          2048,
          2048
        ],
        [
          4096,
          4096
        ],
        [
          1248,
          832
        ],
        [
          832,
          1248
        ],
        [
          1184,
          864
        ],
        [
          864,
          1184
        ],
        [
          1152,
          896
        ],
        [
          896,
          1152
        ],
        [
          1344,
          768
        ],
        [
          768,
          1344
        ],
        [
          1536,
          672
        ],
        [
          672,
          1536
        ],
        [
          1264,
          848
        ],
        [
          848,
          1264
        ],
        [
          2528,
          1696
        ],
        [
          1696,
          2528
        ],
        [
          5056,
          3392
        ],
        [
          3392,
          5056
        ],
        [
          1200,
          896
        ],
        [
          896,
          1200
        ],
        [
          2400,
          1792
        ],
        [
          1792,
          2400
        ],
        [
          4800,
          3584
        ],
        [
          3584,
          4800
        ],
        [
          1152,
          928
        ],
        [
          928,
          1152
        ],
        [
          2304,
          1856
        ],
        [
          1856,
          2304
        ],
        [
          4608,
          3712
        ],
        [
          3712,
          4608
        ],
        [
          1376,
          768
        ],
        [
          768,
          1376
        ],
        [
          2752,
          1536
        ],
        [
          1536,
          2752
        ],
        [
          5504,
          3072
        ],
        [
          3072,
          5504
        ],
        [
          1584,
          672
        ],
        [
          672,
          1584
        ],
        [
          3168,
          1344
        ],
        [
          1344,
          3168
        ],
        [
          6336,
          2688
        ],
        [
          2688,
          6336
        ],
        [
          1408,
          768
        ],
        [
          768,
          1408
        ],
        [
          2816,
          1536
        ],
        [
          1536,
          2816
        ],
        [
          5632,
          3072
        ],
        [
          3072,
          5632
        ],
        [
          2528,
          1664
        ],
        [
          1664,
          2528
        ],
        [
          2048,
          1152
        ],
        [
          1152,
          2048
        ]
      ],
      openai: [
        [
          1024,
          1024
        ],
        [
          1536,
          1024
        ],
        [
          1024,
          1536
        ],
        [
          1254,
          1254
        ],
        [
          1374,
          1145
        ],
        [
          1145,
          1374
        ],
        [
          1402,
          1122
        ],
        [
          1122,
          1402
        ],
        [
          1448,
          1086
        ],
        [
          1086,
          1448
        ],
        [
          1672,
          941
        ],
        [
          941,
          1672
        ],
        [
          1774,
          887
        ],
        [
          887,
          1774
        ],
        [
          1916,
          821
        ],
        [
          821,
          1916
        ],
        [
          1983,
          793
        ],
        [
          793,
          1983
        ],
        [
          1312,
          1199
        ],
        [
          1199,
          1312
        ],
        [
          1491,
          1055
        ],
        [
          1055,
          1491
        ]
      ]
    }
  }
};
// sidecar/vendor/background/bytedance-tile.json
var bytedance_tile_default = {
  source: "doofzoff/pagedMark a9982d27aafe4dea39bfd18cc778b5375e8c5127 data/calibration/{doubao,jimeng}",
  width: 112,
  height: 96,
  tile: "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"
};

// sidecar/vendor/background/bytedance-watermark.ts
var TILE_WIDTH = bytedance_tile_default.width;
var TILE_HEIGHT = bytedance_tile_default.height;
var MIN_TILES = 24;
var CLIP = 8;
var BOX = 5;
var THRESHOLD = 0.5;
var template = (() => {
  const raw = Int8Array.from(atob(bytedance_tile_default.tile), (c) => c.charCodeAt(0) << 24 >> 24);
  return standardized(Float64Array.from(raw));
})();
function standardized(values) {
  let mean = 0;
  for (const v of values)
    mean += v;
  mean /= values.length;
  let variance = 0;
  for (const v of values)
    variance += (v - mean) ** 2;
  const std = Math.sqrt(variance / values.length) || 1;
  return values.map((v) => (v - mean) / std);
}
function foldedTile(image, columns, rows) {
  const { width, channels, data } = image;
  const sum = new Float64Array(TILE_WIDTH * TILE_HEIGHT);
  const cb = new Float64Array(TILE_WIDTH * TILE_HEIGHT);
  for (let ty = 0;ty < rows; ty++) {
    for (let tx = 0;tx < columns; tx++) {
      let mean = 0;
      for (let y = 0;y < TILE_HEIGHT; y++) {
        let p = ((ty * TILE_HEIGHT + y) * width + tx * TILE_WIDTH) * channels;
        for (let x = 0;x < TILE_WIDTH; x++, p += channels) {
          const v = -0.168736 * data[p] - 0.331264 * data[p + 1] + 0.5 * data[p + 2];
          cb[y * TILE_WIDTH + x] = v;
          mean += v;
        }
      }
      mean /= cb.length;
      for (let i = 0;i < cb.length; i++) {
        const v = cb[i] - mean;
        sum[i] += v < -CLIP ? -CLIP : v > CLIP ? CLIP : v;
      }
    }
  }
  return sum;
}
function circularBox(values, width, height, horizontal) {
  const out = new Float64Array(values.length);
  const r = (BOX - 1) / 2;
  for (let y = 0;y < height; y++) {
    for (let x = 0;x < width; x++) {
      let s = 0;
      for (let k = -r;k <= r; k++) {
        const xx = horizontal ? (x + k + width) % width : x;
        const yy = horizontal ? y : (y + k + height) % height;
        s += values[yy * width + xx];
      }
      out[y * width + x] = s / BOX;
    }
  }
  return out;
}
function bytedanceTileScore(image) {
  const columns = Math.floor(image.width / TILE_WIDTH);
  const rows = Math.floor(image.height / TILE_HEIGHT);
  if (columns < 3 || rows < 3 || columns * rows < MIN_TILES)
    return null;
  const folded = foldedTile(image, columns, rows);
  const blurred = circularBox(circularBox(folded, TILE_WIDTH, TILE_HEIGHT, true), TILE_WIDTH, TILE_HEIGHT, false);
  const residual = standardized(folded.map((v, i) => v - blurred[i]));
  let dot = 0;
  for (let i = 0;i < residual.length; i++)
    dot += residual[i] * template[i];
  return dot / residual.length;
}
function detectBytedanceWatermark(image) {
  return (bytedanceTileScore(image) ?? 0) >= THRESHOLD ? "bytedance" : null;
}

// sidecar/vendor/background/invisible-watermark.ts
var MIN_PIXELS = 256 * 256;
var BLOCK = 4;
var SCALE = 36;
var MIN_Z = 5;
function bitsOfBytes(text) {
  const bytes = new TextEncoder().encode(text);
  const bits = new Uint8Array(bytes.length * 8);
  bytes.forEach((byte, i) => {
    for (let b = 0;b < 8; b++)
      bits[i * 8 + b] = byte >> 7 - b & 1;
  });
  return bits;
}
function bitsOfNumber(value) {
  return Uint8Array.from(Array.from(value.toString(2), Number));
}
var PAYLOADS = [
  { scheme: "stable-diffusion", bits: bitsOfBytes("StableDiffusionV1") },
  { scheme: "stable-diffusion", bits: bitsOfBytes("SDV2") },
  { scheme: "sdxl", bits: bitsOfNumber(0b101100111110110010010000011110111011000110011110n) },
  { scheme: "flux", bits: bitsOfNumber(0b001010101111111010000111100111001111010100101110n) }
];
function chromaPlane(image, swapped) {
  const { width, channels, data } = image;
  const w = Math.floor(width / 4) * 4;
  const h = Math.floor(image.height / 4) * 4;
  const half = w / 2;
  const plane = new Float64Array(half * (h / 2));
  const u = new Float64Array(w * 2);
  for (let y = 0;y < h; y += 2) {
    for (let r = 0;r < 2; r++) {
      for (let x = 0;x < w; x++) {
        const p = ((y + r) * width + x) * channels;
        const red = data[swapped ? p + 2 : p];
        const blue = data[swapped ? p : p + 2];
        const luma = 0.299 * red + 0.587 * data[p + 1] + 0.114 * blue;
        const value = Math.round((blue - luma) * 0.492 + 128);
        u[r * w + x] = value < 0 ? 0 : value > 255 ? 255 : value;
      }
    }
    for (let x = 0;x < w; x += 2)
      plane[y / 2 * half + x / 2] = (u[x] + u[x + 1] + u[w + x] + u[w + x + 1]) / 2;
  }
  return { plane, width: half, height: h / 2 };
}
function blockBits(plane, width, height) {
  const columns = Math.floor(width / BLOCK);
  const rows = Math.floor(height / BLOCK);
  const bits = new Uint8Array(rows * columns);
  for (let i = 0;i < rows; i++) {
    for (let j = 0;j < columns; j++) {
      let best = -1;
      let value = 0;
      for (let k = 1;k < BLOCK * BLOCK; k++) {
        const v = Math.abs(plane[(i * BLOCK + Math.floor(k / BLOCK)) * width + j * BLOCK + k % BLOCK]);
        if (v > best) {
          best = v;
          value = v;
        }
      }
      bits[i * columns + j] = value % SCALE > SCALE / 2 ? 1 : 0;
    }
  }
  return bits;
}
function decodeBits(blocks, length) {
  const sums = new Float64Array(length);
  const counts = new Float64Array(length);
  for (let n = 0;n < blocks.length; n++) {
    sums[n % length] += blocks[n];
    counts[n % length]++;
  }
  return Uint8Array.from(sums, (sum, i) => counts[i] > 0 && sum / counts[i] * 255 > 127 ? 1 : 0);
}
function detectInvisibleWatermark(image) {
  if (image.width * image.height < MIN_PIXELS)
    return null;
  for (const swapped of [false, true]) {
    const { plane, width, height } = chromaPlane(image, swapped);
    const blocks = blockBits(plane, width, height);
    for (const { scheme, bits } of PAYLOADS) {
      if (blocks.length < bits.length * 4)
        continue;
      const decoded = decodeBits(blocks, bits.length);
      let agreeing = 0;
      for (let i = 0;i < bits.length; i++)
        if (decoded[i] === bits[i])
          agreeing++;
      if ((agreeing - bits.length / 2) / Math.sqrt(bits.length / 4) >= MIN_Z)
        return scheme;
    }
  }
  return null;
}

// sidecar/vendor/background/metadata.ts
var FULL_SCAN_LIMIT = 8 * 1024 * 1024;
var HEAD_BYTES = 4 * 1024 * 1024;
var TAIL_BYTES = 1024 * 1024;
var EXIF_REGION = 512 * 1024;
var QUOTE = '\\\\?(?:"|&quot;)';
var AIGC_LABEL = new RegExp(`AIGC[\\s\\S]{0,256}?${QUOTE}Label${QUOTE}\\s*:\\s*${QUOTE}?[123]\\b`);
var IPTC_AI_FIELD = /(?<!<\/)Iptc4xmpExt:AI(?:SystemUsed|SystemVersionUsed|PromptInformation|PromptWriterName)(?:\s*=\s*"|"?\s*:\s*"|>\s*(?:<rdf:(?:Alt|Bag|Seq)>\s*<rdf:li[^>]*>\s*)?|[\x61-\x77]|\x78[\s\S])[^\s"<]/;
var CREDIT = '(?:photoshop:Credit(?:="|>)|\\x1c\\x02n[\\s\\S]{2})';
var OTHER_SOURCE_TYPE = /digitalsourcetype\/(?!trainedAlgorithmicMedia|compositeWithTrainedAlgorithmicMedia)\w/;
var COMFYUI_NODE = /"class_type"\s*:\s*(?="([^"]*)")/g;
var COMFYUI_NODE_NAME = /Sampler|^(?:CLIPTextEncode|CheckpointLoader\w*|UNETLoader|VAEDecode)$/;
var COMFYUI = {
  test(text) {
    for (const [, name] of text.matchAll(COMFYUI_NODE)) {
      if (COMFYUI_NODE_NAME.test(name))
        return true;
    }
    return false;
  }
};
var COMFYUI_WORKFLOW = /"last_node_id"\s*:\s*\d+\s*,\s*"last_link_id"\s*:\s*\d+/;
function after(keyword, target, window) {
  return {
    test(text) {
      const keywords = text.matchAll(keyword);
      let next = keywords.next();
      if (next.done)
        return false;
      let end = -1;
      for (const { index } of text.matchAll(target)) {
        while (!next.done && next.value.index + next.value[0].length <= index) {
          end = next.value.index + next.value[0].length;
          next = keywords.next();
        }
        if (end >= 0 && index - end <= window)
          return true;
      }
      return false;
    }
  };
}
var SD_SETTINGS = /Steps: \d+,\s*Sampler: /;
var SD_PNG = after(/parameters\x00/g, new RegExp(SD_SETTINGS, "g"), 16384);
var SAMSUNG_GENAI = after(/PEg_Info|PhotoEditor_Re_Edit_Data/g, /"genAIType"\s*:\s*[1-9]/g, 16384);
var PATTERNS = [
  ["synthid", /c2pa\.\w+[\s\S]{0,80}?\bSynthID\b/],
  ["samsung", SAMSUNG_GENAI],
  ["ai-edited", /compositeWithTrainedAlgorithmicMedia/],
  ["ai-generated", /\btrainedAlgorithmicMedia/],
  ["ai-generated", new RegExp(`${CREDIT}(?:Made with Google AI|Apple Image Playground)`)],
  ["ai-edited", new RegExp(`${CREDIT}(?:Edited with Google AI|Apple Photos Clean Up)`)],
  ["stable-diffusion", SD_PNG],
  ["comfyui", COMFYUI],
  ["comfyui", COMFYUI_WORKFLOW],
  ["novelai", /Software\x00NovelAI/],
  ["invokeai", /(?:invokeai_metadata|invokeai_graph|sd-metadata)\x00/],
  ["stability-ai", /stability-diffusion\x00stability\.ai\x00|Stability_ContentCredentials_Service/],
  ["grok", /Signature: [A-Za-z0-9+/]{100,}={0,2}\x00/],
  ["ideogram", /Ideogram AI\x00/],
  ["aigc-label", AIGC_LABEL],
  ["civitai", /\x3b\x01\x02\x00\x03\x00\x00\x00ai\x00\x00/],
  ["reve", /Reve\.art\x00/],
  ["claude", /com\.anthropic\.claude\.provided/],
  ["microsoft", /descriptionrAI Generated Image/],
  ["recraft", /CRFT[\s\S]{4}\{"signed_by": "recraft"/]
];
function latin1(bytes) {
  return new TextDecoder("latin1").decode(bytes);
}
function scannedText(bytes) {
  if (bytes.length <= FULL_SCAN_LIMIT)
    return latin1(bytes);
  return latin1(bytes.subarray(0, HEAD_BYTES)) + latin1(bytes.subarray(bytes.length - TAIL_BYTES));
}
function detectAiMetadata(bytes) {
  const text = scannedText(bytes);
  for (const [reason, pattern] of PATTERNS) {
    if (pattern.test(text))
      return reason;
  }
  if (IPTC_AI_FIELD.test(text) && !OTHER_SOURCE_TYPE.test(text))
    return "ai-generated";
  if (text.includes("Dreamina/") && /c2pa/.test(text) && /Dreamina\/(?:\d+\.\d| c2pa-?tool\/)/.test(text))
    return "dreamina";
  const exifText = text.slice(0, EXIF_REGION).replaceAll("\x00", "");
  if (SD_SETTINGS.test(exifText))
    return "stable-diffusion";
  if (AIGC_LABEL.test(exifText))
    return "aigc-label";
  if (COMFYUI.test(exifText))
    return "comfyui";
  return null;
}

// sidecar/vendor/background/synthid.ts
var MIN_SIDE = 64;
var NYQUIST_MARGIN = 0.45;
var GRID_PERIODS = [8, 16];
var GRID_TOLERANCE = 1.5;
var LOCAL_CONTRAST_OFFSET = 0.5;
var YCBCR = [
  [0.299, 0.587, 0.114],
  [-0.168736, -0.331264, 0.5],
  [0.5, -0.418688, -0.081312]
];
function cubic(x) {
  const a = -0.5;
  x = Math.abs(x);
  if (x < 1)
    return ((a + 2) * x - (a + 3)) * x * x + 1;
  if (x < 2)
    return (((x - 5) * x + 8) * x - 4) * a;
  return 0;
}
function kernel(inSize, outSize) {
  const scale = inSize / outSize;
  const filterScale = Math.max(scale, 1);
  const support = 2 * filterScale;
  const taps = Math.ceil(2 * support) + 2;
  const start = new Int32Array(outSize);
  const length = new Int32Array(outSize);
  const weights = new Float64Array(outSize * taps);
  for (let o = 0;o < outSize; o++) {
    const center = (o + 0.5) * scale;
    const lo = Math.max(Math.floor(center - support), 0);
    const hi = Math.min(Math.ceil(center + support), inSize);
    let sum = 0;
    for (let i = lo;i < hi; i++) {
      const w = cubic((i + 0.5 - center) / filterScale);
      weights[o * taps + i - lo] = w;
      sum += w;
    }
    for (let i = 0;i < hi - lo; i++)
      weights[o * taps + i] /= sum;
    start[o] = lo;
    length[o] = hi - lo;
  }
  return { start, length, taps, weights };
}
function resampledPlanes(image, size, planes = [0, 1, 2]) {
  const { width, height, channels, data } = image;
  const horizontal = kernel(width, size);
  const vertical = kernel(height, size);
  const rows = YCBCR.map((_, c) => new Float64Array(planes.includes(c) ? height * size : 0));
  const line = YCBCR.map(() => new Float64Array(width));
  for (let y = 0;y < height; y++) {
    for (let x = 0;x < width; x++) {
      const p = (y * width + x) * channels;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      for (const c of planes)
        line[c][x] = YCBCR[c][0] * r + YCBCR[c][1] * g + YCBCR[c][2] * b;
    }
    for (let o = 0;o < size; o++) {
      const lo = horizontal.start[o];
      const offset = o * horizontal.taps;
      for (const c of planes) {
        let sum = 0;
        for (let i = 0;i < horizontal.length[o]; i++)
          sum += horizontal.weights[offset + i] * line[c][lo + i];
        rows[c][y * size + o] = sum;
      }
    }
  }
  return rows.map((row) => {
    if (row.length === 0)
      return row;
    const plane = new Float64Array(size * size);
    for (let o = 0;o < size; o++) {
      const lo = vertical.start[o];
      const offset = o * vertical.taps;
      for (let i = 0;i < vertical.length[o]; i++) {
        const w = vertical.weights[offset + i];
        const source = (lo + i) * size;
        for (let x = 0;x < size; x++)
          plane[o * size + x] += w * row[source + x];
      }
    }
    let mean = 0;
    for (const v of plane)
      mean += v;
    mean /= plane.length;
    for (let i = 0;i < plane.length; i++)
      plane[i] -= mean;
    return plane;
  });
}
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0;i < n; i++) {
    let bit = n >> 1;
    for (;j & bit; bit >>= 1)
      j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2;len <= n; len <<= 1) {
    const angle = -2 * Math.PI / len;
    for (let k = 0;k < len / 2; k++) {
      const wr = Math.cos(angle * k);
      const wi = Math.sin(angle * k);
      for (let i = k;i < n; i += len) {
        const j = i + len / 2;
        const tr = re[j] * wr - im[j] * wi;
        const ti = re[j] * wi + im[j] * wr;
        re[j] = re[i] - tr;
        im[j] = im[i] - ti;
        re[i] += tr;
        im[i] += ti;
      }
    }
  }
}
function rfft2(plane, size) {
  const half = size / 2 + 1;
  const re = new Float64Array(size * half);
  const im = new Float64Array(size * half);
  const bufRe = new Float64Array(size);
  const bufIm = new Float64Array(size);
  for (let y = 0;y < size; y++) {
    bufRe.set(plane.subarray(y * size, (y + 1) * size));
    bufIm.fill(0);
    fft(bufRe, bufIm);
    re.set(bufRe.subarray(0, half), y * half);
    im.set(bufIm.subarray(0, half), y * half);
  }
  for (let x = 0;x < half; x++) {
    for (let y = 0;y < size; y++) {
      bufRe[y] = re[y * half + x];
      bufIm[y] = im[y * half + x];
    }
    fft(bufRe, bufIm);
    for (let y = 0;y < size; y++) {
      re[y * half + x] = bufRe[y];
      im[y * half + x] = bufIm[y];
    }
  }
  return { re, im };
}
function reflect(i, n) {
  return i < 0 ? -i : i >= n ? 2 * n - 2 - i : i;
}
function localContrast(plane, size) {
  const out = new Float64Array(size * size);
  let total = 0;
  for (let y = 0;y < size; y++) {
    for (let x = 0;x < size; x++) {
      let sum = 0;
      let squares = 0;
      for (let dy = -1;dy <= 1; dy++) {
        const row = reflect(y + dy, size) * size;
        for (let dx = -1;dx <= 1; dx++) {
          const v = plane[row + reflect(x + dx, size)];
          sum += v;
          squares += v * v;
        }
      }
      const mean = sum / 9;
      const v = (plane[y * size + x] - mean) / (Math.sqrt(Math.max(squares / 9 - mean * mean, 0)) + LOCAL_CONTRAST_OFFSET);
      out[y * size + x] = v;
      total += v;
    }
  }
  const mean = total / out.length;
  for (let i = 0;i < out.length; i++)
    out[i] -= mean;
  return out;
}
function usableFrequencies(imageSize, count, size, signed) {
  const usable = new Uint8Array(count);
  for (let i = 0;i < count; i++) {
    const k = signed && i >= size / 2 ? size - i : i;
    usable[i] = k <= NYQUIST_MARGIN * imageSize ? 1 : 0;
    for (const period of GRID_PERIODS) {
      for (let j = 1;j * imageSize / period <= size / 2; j++) {
        if (Math.abs(k - j * imageSize / period) < GRID_TOLERANCE)
          usable[i] = 0;
      }
    }
  }
  return usable;
}
function unitSpectrum(image, size, wanted) {
  const planes = resampledPlanes(image, size, wanted);
  const std = planes.map((plane) => plane.length ? Math.sqrt(plane.reduce((sum, v) => sum + v * v, 0) / plane.length) : 0);
  const channels = planes.map((plane) => {
    if (!plane.length)
      return { re: new Float64Array(0), im: new Float64Array(0) };
    const { re, im } = rfft2(localContrast(plane, size), size);
    for (let i = 0;i < re.length; i++) {
      const norm = Math.hypot(re[i], im[i]) + 0.000001;
      re[i] /= norm;
      im[i] /= norm;
    }
    return { re, im };
  });
  return {
    size,
    rows: usableFrequencies(image.height, size, size, true),
    cols: usableFrequencies(image.width, size / 2 + 1, size, false),
    std,
    re: channels.map((c) => c.re),
    im: channels.map((c) => c.im)
  };
}
var usedChannels = new WeakMap;
function channelsOf(template) {
  let channels = usedChannels.get(template);
  if (!channels) {
    const count = template.weights.length / 3;
    channels = [0, 1, 2].filter((c) => template.weights.subarray(c * count, (c + 1) * count).some((w) => w > 0));
    usedChannels.set(template, channels);
  }
  return channels;
}
var COS = Float64Array.from({ length: 256 }, (_, p) => Math.cos(p * 2 * Math.PI / 256));
var SIN = Float64Array.from({ length: 256 }, (_, p) => Math.sin(p * 2 * Math.PI / 256));
function templateScore(spectrum, template) {
  const { size, rows, cols } = spectrum;
  const { weightScale, weights, phases } = template;
  const half = size / 2 + 1;
  let signal = 0;
  let energy = 0;
  for (let c = 0;c < 3; c++) {
    if (!spectrum.re[c].length || spectrum.std[c] < (template.minChannelStd ?? 0))
      continue;
    const re = spectrum.re[c];
    const im = spectrum.im[c];
    for (let y = 0;y < size; y++) {
      if (!rows[y])
        continue;
      for (let x = 0;x < half; x++) {
        const t = (c * size + y) * half + x;
        if (!cols[x] || !weights[t])
          continue;
        const i = y * half + x;
        const w = weights[t] * weightScale;
        signal += w * (re[i] * COS[phases[t]] + im[i] * SIN[phases[t]]);
        energy += w * w;
      }
    }
  }
  return energy > 0 ? signal / Math.sqrt(energy / 2) : 0;
}
function synthIdScore(image, template) {
  if (Math.min(image.width, image.height) < MIN_SIDE)
    return 0;
  return templateScore(unitSpectrum(image, template.size, channelsOf(template)), template);
}
function spectrumWith(image, size, channels, spectra) {
  const have = spectra.get(size);
  const missing = channels.filter((c) => !have?.re[c].length);
  if (!missing.length)
    return have;
  const fresh = unitSpectrum(image, size, missing);
  if (!have) {
    spectra.set(size, fresh);
    return fresh;
  }
  for (const c of missing) {
    have.re[c] = fresh.re[c];
    have.im[c] = fresh.im[c];
    have.std[c] = fresh.std[c];
  }
  return have;
}
var CROP_SIZE = 512;
var ASPECT_TOLERANCE = 0.002;
var PROFILE_LENGTH = 4 * CROP_SIZE;
var REFINE_SCORE = 4;
var REFINE_STEPS = 4;
var REFINE_DIVISIONS = 8;
function cropHypotheses(width, height, sizes, { minAxis, minBoth, maxSkew }) {
  const seen = [];
  const add = (sy, sx, mode) => {
    if (!seen.some((h) => Math.abs(sy - h.sy) < 0.0001 && Math.abs(sx - h.sx) < 0.0001))
      seen.push({ sy, sx, mode });
  };
  const ratios = [];
  for (const size of sizes)
    if (!ratios.some(([w, h]) => w * size[1] === h * size[0]))
      ratios.push(size);
  ratios.sort((a, b) => a[0] * b[1] - b[0] * a[1]);
  for (const [w, h] of ratios) {
    const r = width * h / (height * w);
    if (minAxis <= r && r < 1 - ASPECT_TOLERANCE)
      add(1, r, "x");
    else if (1 + ASPECT_TOLERANCE < r && r <= 1 / minAxis)
      add(1 / r, 1, "y");
  }
  for (const [w, h] of sizes) {
    const sy = height / h;
    const sx = width / w;
    if (minBoth <= Math.min(sy, sx) && Math.max(sy, sx) < 1 && Math.abs(sy - sx) <= maxSkew)
      add(sy, sx, "xy");
  }
  return seen;
}
var searchTemplates = new WeakMap;
function searchTemplate(template) {
  let prepared = searchTemplates.get(template);
  if (!prepared) {
    const channels = channelsOf(template);
    const count = template.size * (template.size / 2 + 1);
    const re = new Float64Array(channels.length * count);
    const im = new Float64Array(channels.length * count);
    const squares = new Float64Array(channels.length * count);
    channels.forEach((c, j) => {
      for (let i = 0;i < count; i++) {
        const w = template.weights[c * count + i] * template.weightScale;
        const p = template.phases[c * count + i];
        re[j * count + i] = w * COS[p];
        im[j * count + i] = -w * SIN[p];
        squares[j * count + i] = w * w;
      }
    });
    prepared = { channels, re, im, squares };
    searchTemplates.set(template, prepared);
  }
  return prepared;
}
function axisTaps(frequency, length, scale, usable, wrap) {
  const n = CROP_SIZE;
  const half = n / 2 + 1;
  const count = scale === 1 ? 1 : 2;
  const index = Array.from({ length: count }, () => new Int32Array(length));
  const re = Array.from({ length: count }, () => new Float64Array(length));
  const im = Array.from({ length: count }, () => new Float64Array(length));
  const valid = new Uint8Array(length);
  for (let i = 0;i < length; i++) {
    const k = frequency(i);
    const f = k * scale;
    const base = Math.floor(f);
    let norm = 0;
    for (let t = 0;t < count; t++) {
      const m = base + t;
      const j = wrap ? (m % n + n) % n : Math.min(m, half - 1);
      index[t][i] = j;
      if (!(wrap ? usable[j] : m <= half - 1 && usable[j]))
        continue;
      const d = f - m;
      const magnitude = Math.abs(d) < 0.000000001 ? 1 : Math.sin(Math.PI * d) / (n * Math.sin(Math.PI * d / n));
      const angle = Math.PI * d * (n - 1) / n;
      re[t][i] = Math.cos(angle) * magnitude;
      im[t][i] = -Math.sin(angle) * magnitude;
      norm += magnitude * magnitude;
    }
    if (norm <= 0)
      continue;
    valid[i] = 1;
    const angle = -Math.PI * (scale - 1) * k / n;
    const sr = Math.cos(angle) / Math.sqrt(norm);
    const si = Math.sin(angle) / Math.sqrt(norm);
    for (let t = 0;t < count; t++) {
      const a = re[t][i];
      const b = im[t][i];
      re[t][i] = a * sr - b * si;
      im[t][i] = a * si + b * sr;
    }
  }
  return { count, index, re, im, valid };
}
var signedFrequency = (i) => i < CROP_SIZE / 2 ? i : i - CROP_SIZE;
function fft2(re, im, n) {
  const lineRe = new Float64Array(n);
  const lineIm = new Float64Array(n);
  for (let y = 0;y < n; y++) {
    lineRe.set(re.subarray(y * n, (y + 1) * n));
    lineIm.set(im.subarray(y * n, (y + 1) * n));
    fft(lineRe, lineIm);
    re.set(lineRe, y * n);
    im.set(lineIm, y * n);
  }
  for (let x = 0;x < n; x++) {
    for (let y = 0;y < n; y++) {
      lineRe[y] = re[y * n + x];
      lineIm[y] = im[y * n + x];
    }
    fft(lineRe, lineIm);
    for (let y = 0;y < n; y++) {
      re[y * n + x] = lineRe[y];
      im[y * n + x] = lineIm[y];
    }
  }
}
function offsetScores(gRe, gIm, oy, ox) {
  const n = CROP_SIZE;
  const half = n / 2 + 1;
  const scores = [];
  const rowRe = new Float64Array(oy.length * half);
  const rowIm = new Float64Array(oy.length * half);
  oy.forEach((o, a) => {
    for (let y = 0;y < n; y++) {
      const angle = -2 * Math.PI * signedFrequency(y) * o;
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      for (let x = 0;x < half; x++) {
        const i = y * half + x;
        rowRe[a * half + x] += gRe[i] * c - gIm[i] * s;
        rowIm[a * half + x] += gRe[i] * s + gIm[i] * c;
      }
    }
  });
  for (let a = 0;a < oy.length; a++) {
    for (const o of ox) {
      let sum = 0;
      for (let x = 0;x < half; x++) {
        const angle = -2 * Math.PI * x * o;
        sum += rowRe[a * half + x] * Math.cos(angle) - rowIm[a * half + x] * Math.sin(angle);
      }
      scores.push(sum);
    }
  }
  return scores;
}
function profileScore(lineRe, lineIm, norm, free) {
  fft(lineRe, lineIm);
  let best = -Infinity;
  const last = Math.ceil((1 - free) * PROFILE_LENGTH) + 2;
  for (let j = -2;j <= last; j++)
    best = Math.max(best, lineRe[(j + PROFILE_LENGTH) % PROFILE_LENGTH] / norm);
  return best;
}
function mapScore(gRe, gIm, norm, sy, sx) {
  const n = CROP_SIZE;
  const half = n / 2 + 1;
  const mapRe = new Float64Array(n * n);
  const mapIm = new Float64Array(n * n);
  for (let y = 0;y < n; y++) {
    mapRe.set(gRe.subarray(y * half, (y + 1) * half), y * n);
    mapIm.set(gIm.subarray(y * half, (y + 1) * half), y * n);
  }
  fft2(mapRe, mapIm, n);
  let best = -Infinity;
  let bestY = 0;
  let bestX = 0;
  const lastY = Math.ceil((1 - sy) * n) + 1;
  const lastX = Math.ceil((1 - sx) * n) + 1;
  for (let oy = -1;oy <= lastY; oy++) {
    for (let ox = -1;ox <= lastX; ox++) {
      const v = mapRe[(oy + n) % n * n + (ox + n) % n] / norm;
      if (v > best) {
        best = v;
        bestY = oy;
        bestX = ox;
      }
    }
  }
  if (best < REFINE_SCORE)
    return best;
  const fine = (o) => Array.from({ length: 2 * REFINE_STEPS + 1 }, (_, i) => (o + (i - REFINE_STEPS) / REFINE_DIVISIONS) / n);
  return Math.max(...offsetScores(gRe, gIm, fine(bestY), fine(bestX))) / norm;
}
var maskedTemplates = new WeakMap;
function maskedTemplate(spectrum, template) {
  let byTemplate = maskedTemplates.get(spectrum);
  if (!byTemplate)
    maskedTemplates.set(spectrum, byTemplate = new Map);
  let masked = byTemplate.get(template);
  if (!masked) {
    const n = CROP_SIZE;
    const half = n / 2 + 1;
    const re = template.re.slice();
    const im = template.im.slice();
    const rowEnergy = new Float64Array(template.channels.length * n);
    const columnEnergy = new Float64Array(half);
    for (let slot = 0;slot < template.channels.length; slot++) {
      for (let y = 0;y < n; y++) {
        for (let x = 0;x < half; x++) {
          const i = (slot * n + y) * half + x;
          const w2 = template.squares[i];
          if (!spectrum.cols[x]) {
            re[i] = 0;
            im[i] = 0;
          } else
            rowEnergy[slot * n + y] += w2;
          if (spectrum.rows[y])
            columnEnergy[x] += w2;
        }
      }
    }
    masked = { re, im, rowEnergy, columnEnergy };
    byTemplate.set(template, masked);
  }
  return masked;
}
function rowProfiles(spectrum, templates, sy) {
  const n = CROP_SIZE;
  const half = n / 2 + 1;
  const rows = axisTaps(signedFrequency, n, sy, spectrum.rows, true);
  return templates.map((t) => {
    const { re: tRe, im: tIm, rowEnergy } = maskedTemplate(spectrum, t);
    const lineRe = new Float64Array(PROFILE_LENGTH);
    const lineIm = new Float64Array(PROFILE_LENGTH);
    let energy = 0;
    t.channels.forEach((c, slot) => {
      const uRe = spectrum.re[c];
      const uIm = spectrum.im[c];
      for (let y = 0;y < n; y++) {
        if (!rows.valid[y])
          continue;
        const ti = (slot * n + y) * half;
        let sumRe = 0;
        let sumIm = 0;
        for (let a = 0;a < rows.count; a++) {
          const source = rows.index[a][y] * half;
          let dotRe = 0;
          let dotIm = 0;
          for (let x = 0;x < half; x++) {
            const tr = tRe[ti + x];
            const tm = tIm[ti + x];
            const ur = uRe[source + x];
            const um = uIm[source + x];
            dotRe += tr * ur - tm * um;
            dotIm += tr * um + tm * ur;
          }
          const wr = rows.re[a][y];
          const wi = rows.im[a][y];
          sumRe += wr * dotRe - wi * dotIm;
          sumIm += wr * dotIm + wi * dotRe;
        }
        energy += rowEnergy[slot * n + y];
        const at = (signedFrequency(y) + PROFILE_LENGTH) % PROFILE_LENGTH;
        lineRe[at] += sumRe;
        lineIm[at] += sumIm;
      }
    });
    return energy > 0 ? profileScore(lineRe, lineIm, Math.sqrt(energy / 2), sy) : 0;
  });
}
function columnProfiles(spectrum, templates, sx) {
  const n = CROP_SIZE;
  const half = n / 2 + 1;
  const cols = axisTaps((i) => i, half, sx, spectrum.cols, false);
  const [i0, i1] = cols.index;
  const [r0, r1] = cols.re;
  const [m0, m1] = cols.im;
  const lines = templates.map((t) => {
    const { columnEnergy } = maskedTemplate(spectrum, t);
    let energy = 0;
    for (let x = 0;x < half; x++)
      if (cols.valid[x])
        energy += columnEnergy[x];
    return { re: new Float64Array(PROFILE_LENGTH), im: new Float64Array(PROFILE_LENGTH), energy };
  });
  const bRe = new Float64Array(half);
  const bIm = new Float64Array(half);
  for (const c of [0, 1, 2]) {
    const slots = templates.map((t) => t.channels.indexOf(c));
    if (slots.every((slot) => slot < 0))
      continue;
    const uRe = spectrum.re[c];
    const uIm = spectrum.im[c];
    for (let y = 0;y < n; y++) {
      if (!spectrum.rows[y])
        continue;
      const row = y * half;
      for (let x = 0;x < half; x++) {
        const j0 = row + i0[x];
        const j1 = row + i1[x];
        bRe[x] = r0[x] * uRe[j0] - m0[x] * uIm[j0] + r1[x] * uRe[j1] - m1[x] * uIm[j1];
        bIm[x] = r0[x] * uIm[j0] + m0[x] * uRe[j0] + r1[x] * uIm[j1] + m1[x] * uRe[j1];
      }
      for (let k = 0;k < templates.length; k++) {
        if (slots[k] < 0)
          continue;
        const { re: tRe, im: tIm } = templates[k];
        const lineRe = lines[k].re;
        const lineIm = lines[k].im;
        const ti = (slots[k] * n + y) * half;
        for (let x = 0;x < half; x++) {
          const tr = tRe[ti + x];
          const tm = tIm[ti + x];
          lineRe[x] += tr * bRe[x] - tm * bIm[x];
          lineIm[x] += tr * bIm[x] + tm * bRe[x];
        }
      }
    }
  }
  return lines.map((line) => line.energy > 0 ? profileScore(line.re, line.im, Math.sqrt(line.energy / 2), sx) : 0);
}
function mapProfiles(spectrum, templates, sy, sx) {
  const n = CROP_SIZE;
  const half = n / 2 + 1;
  const rows = axisTaps(signedFrequency, n, sy, spectrum.rows, true);
  const cols = axisTaps((i) => i, half, sx, spectrum.cols, false);
  const gRe = templates.map(() => new Float64Array(n * half));
  const gIm = templates.map(() => new Float64Array(n * half));
  const energy = templates.map(() => 0);
  for (const c of [0, 1, 2]) {
    const slots = templates.map((t) => t.channels.indexOf(c) * n * half);
    if (slots.every((slot) => slot < 0))
      continue;
    const uRe = spectrum.re[c];
    const uIm = spectrum.im[c];
    for (let y = 0;y < n; y++) {
      if (!rows.valid[y])
        continue;
      for (let x = 0;x < half; x++) {
        if (!cols.valid[x])
          continue;
        let bRe = 0;
        let bIm = 0;
        for (let a = 0;a < rows.count; a++) {
          const yr = rows.re[a][y];
          const yi = rows.im[a][y];
          const source = rows.index[a][y] * half;
          for (let b = 0;b < cols.count; b++) {
            const wr = yr * cols.re[b][x] - yi * cols.im[b][x];
            const wi = yr * cols.im[b][x] + yi * cols.re[b][x];
            const j = source + cols.index[b][x];
            bRe += wr * uRe[j] - wi * uIm[j];
            bIm += wr * uIm[j] + wi * uRe[j];
          }
        }
        const i = y * half + x;
        for (let k = 0;k < templates.length; k++) {
          if (slots[k] < 0)
            continue;
          const t = templates[k];
          const ti = slots[k] + i;
          gRe[k][i] += t.re[ti] * bRe - t.im[ti] * bIm;
          gIm[k][i] += t.re[ti] * bIm + t.im[ti] * bRe;
          energy[k] += t.squares[ti];
        }
      }
    }
  }
  return templates.map((_, k) => energy[k] > 0 ? mapScore(gRe[k], gIm[k], Math.sqrt(energy[k] / 2), sy, sx) : 0);
}
function hypothesisScores(spectrum, templates, { sy, sx, mode }) {
  if (mode === "x")
    return columnProfiles(spectrum, templates, sx);
  if (mode === "y")
    return rowProfiles(spectrum, templates, sy);
  return mapProfiles(spectrum, templates, sy, sx);
}
function searchGroups(image, detectors, config, spectra) {
  return Object.keys(config.sizes).flatMap((provider) => {
    const templates = detectors.filter((d) => d.cropSearch && d.provider === provider && d.size === CROP_SIZE).map(searchTemplate);
    if (!templates.length)
      return [];
    const channels = [...new Set(templates.flatMap((t) => t.channels))];
    return [
      {
        provider,
        templates,
        hypotheses: cropHypotheses(image.width, image.height, config.sizes[provider], config),
        spectrum: () => spectrumWith(image, CROP_SIZE, channels, spectra)
      }
    ];
  });
}
function searchCroppedSynthId(image, detectors, config, spectra = new Map) {
  if (Math.min(image.width, image.height) < MIN_SIDE)
    return null;
  for (const { provider, templates, hypotheses, spectrum } of searchGroups(image, detectors, config, spectra)) {
    for (const h of hypotheses)
      if (hypothesisScores(spectrum(), templates, h).some((z) => z >= config.threshold))
        return provider;
  }
  return null;
}
// sidecar/vendor/background/gemini-logo.json
var gemini_logo_default = {
  source: "https://raw.githubusercontent.com/allenk/GeminiWatermarkTool/7c6a99f2c3df97eb3c430ef87a0c962aea5cb80e/assets/embedded_assets.hpp",
  mask: "bg_96_png",
  size: 24,
  alpha: "AgMCAgEBAgIDAQFFRAECAwMCAwMDAwMEAgQCAQICAQICAgJubgIDAwMCBAMDBAQDAgICAgMBAgICASCAgB4DAwICAgIDAwMEAgIBAgICAgMBAluAgVkDAwIDAgMDBAQDAwMCAwMCAgIDIoGBgIAiAwICAgMDAwMDAgEBAgICAwIIboCAgYFuCQIDAwMDAwMDAQICAQICAgJXgIGBgICBVgQDAwQDAwMDAgMCAgMCA1CAgIGBgYGBgE8DAgMDAwQDAgICAwEIVoGAgICAgIGAgIBWCAMDAwQDAgIDAyJugICAgICBgYCBgYCAbSEDAwMCAwIfWYCAgYCAgICBgYCBgICAgYFcIQMDRW6AgYGBgYCAgYGBgIGAgICAgIGBgW5FRW2AgICAgICAgYCAgYCBgICBgYCBgW9FAwMgW4GBgYGBgYGAgICBgYCBgYFZHwQCAwMDAiFtgIGBgICAgYCBgICBbyMDAwQCAwMDAgIIV4GBgIGBgYGAgIBWCQMDAwQDBAMEAgMDBFCBgYGBgYCBgFAEAwMEAwMCAwMCAgMDAwRWgYGAgIGBVwQDAwMDAwMDAgMDAgMEAwMIboGAgYFtCQQDAwMDAwMDAwMDAwQDAwMDIYCBgYEiAwMDAwMDAgMDAwMDAgICAwIEBFmBgVwEAwMDAwMDAwMDAwMDAgIDAgIDAx+BgSEEBAICAwMDAwMDAwQDAgICAgIDAwNvbgMEAwICAgIDAgICAwMDAwICAgMDAwNERQMDAwMCAgICAgIC"
};
// sidecar/vendor/background/kling-logo.json
var kling_logo_default = {
  layouts: {
    "2024": {
      source: "https://huggingface.co/datasets/nyuuzyou/klingai/tree/4ae5e439e4e40b6f70c13bcd2f749d78f8416abe",
      images: 1005,
      width: 48,
      height: 12,
      contrast: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP5q4dSwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB9/7c4K1xoAAAAABYAABoAGAAAAA8QACInJycdAAAuTS4AAAAAAAAZFwAADRMAADL3shoAAABYAAAAFUMAPR0ASAAAACkvAHEZEyFvAEs0Ei5aAAAAAABWZQAAIjkAAABHHQAAAAAUAAAAFUYuKwAASAAAACkvAGUAAABmAGYAAAATAAAAABM3LxgAIjkAAAAAAAAAAAAAAAAAFVhhAAAASAAAACkvAGUAAABmAGUAF1RXAAAAADwbG0YAIjkAAAAdAAAAABucJAAAFUMYRAAASAAAACkuAGUAAABmAGQAAAB2AAAAAG5JOlgAIjkAAABeLQAAH6z5YwAAFEAAJi8ATkQ4FiYsAF4AAABgAChlQFwvAAAAHCcAACAjIDcAAAAaXUZa3+1kAAAAAAAAAA0AABQTAAAAAA4AAAAOAAAAHQ0AAAAAAAAAAAAAAAAAAAAAED5lUSIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
    },
    "2026": {
      source: "Kling CDN images linked from andreathar/Movies_Projects@35f84474377f86876fcf691dee16036b8601a495 and newmemomedo2018-afk/cgi-generator-mongo@09dcdddac5a93c5f2be7c23020be695dfcd12930",
      images: 68,
      width: 64,
      height: 18,
      contrast: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHkRMQ0JOSh8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQTC4AAAAAABZgZQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWSw8AAAAADyUeEBVEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOTwAAAAAAM1cwIgAAFxsAAAAAAEdXAAAAMpUeEqIOPUcAAAAAAAAAAAAAAAAAAAAAAAAAAC+GniIAAAA8UgAAQh8AAAAAMBoAAAAtABsYAAAAAABTewAAK8A6ABTgEg8VAAAAAAAAAAAAAAAAAAAAAAAAAACAU1dpAAAAQ3gAABJdAAAAJgAAAAAAACY3AAAAAAAAU3sAJ8FHAAAU4RNIWgCvZa3FwVMAAAAiksTDXYc0AAAUzxoc4A8AAEN4AAAAEVcUOQAAAAAAAABCMAAAAAAAAFN9JMJPAAAAFOETS2oAwKgqECGXUwAcvUkTGXz/PAAAQIsAAJg5AABDeAAAAAASlScAAAAAAAAZoxIAAAAAAABUko2xAAAAABThE0tqALswAAAAJcIAaloAAAAAzDsAAKE+AAA7lQAAQ3gAAAAAH0UOAAAAAAAAOiRbAAAAAAAAU3wZr1sAAAAV4RNLagC4HgAAABfVEJguAAAAAHU7ABzulnp6lfYaAEN4AAAAAD0bDwAAAAAAJRUAEFgOAAAAAFN8ABmwVAAAFeETS2oAuB4AAAAX1A50RQAAAACxOwBWgjU0NDSIUQBDeAAAAAAsACwAAAANLxQAAAAUXQAAAABSfAAAHL9JABXhFEtqALgeAAAAFtQAJ9MiAABS9TwAtisAAAAAJ8oAQ3gAAAARJwAOKihISA4AAAAAQR8AAAAARGcAAAAgnjMTmhI+WwB9GwAAABOXAAA7xbW8lrU8H5EAAAAAAACKIzdpAAAAAEQAABQpHgAAAAAAPzEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAhHQB7OQAAAAAAAAAAAAAAAAAAAAAVZmAaAAAAAAAdTiUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMogAAAAXxB8AAAAAAAAAAAAAAAAAAAAAAAAuT0QzMkJMNQ0AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB9mkdQr1wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFBQOAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADRoZC4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
    }
  }
};
// sidecar/vendor/background/visible-marks.json
var visible_marks_default = {
  marks: {
    doubao: {
      scheme: "doubao-visible",
      source: "https://raw.githubusercontent.com/wiltodelta/remove-ai-watermarks/5677c22a6b1ce7231a7dd0eb324cba6875f37864/src/remove_ai_watermarks/assets/doubao_alpha.png",
      short: [
        0.1627,
        0.0136,
        0.0169
      ],
      width: 48,
      height: 12,
      contrast: "AQAAAAAAAAAAAAAAAAAAAAIBAwMCAAEDAgUDAQEFAQAAAAAAAQAAAAAAAAAAAAABAKbJxsXFwMZYALryXE1LTSAAAgEvo5AABAEmqkQAKPwKlI0AAAAAAAAAAKxTnVEBAF9ub29ubW41B/Tt9fT09bgAAQB19vgiAQA091wASPBQwLpPTikAMIqJi8jFxYsAAhl5fn1+fWUAAQ8ODg8OndIAAQDHz/RWAAAz91sAafP/8/bx8HcATui6vMrxv6EAAE/0sJyiyvgAANbx+e8vlM0AABvwV8OYAAAz81sADBcXqJ0YFwwAWr0AACTyGwAAAk/yJQ4OdPgAAOmXTPU0mNMAAFDzHnnqCAAy9lsAABMYoZ0XEwAAa9udoCvZRAAAAEn18PP87/UAAOFsEfQ1kcwAAIjuN23wNwAw7lkAAObz8/Tr4AAActWS3TabdjQAAAk/Pz9APy0AAOTdxvo2lcYAAt/07vn3dQAy9VoAAGpwxsVwYgAAjH8AwThh484AAABztgAryS0AAOGfTk8PNjMAJPWVc3HL0gEx8FoAAAAAm48AAAAAnmgAwTfV6l0AAGas8meR8YFAANyqaGtpZ00AW/ETAABl+iY09lsASm9xysRxbkIAuFND3jue31MAAOrj6+fq5uqBAGne8erp8HIAeZwAAwElwkQpu0kAj/jz+PD184MAyzp/7zMAe6MBAAAAAAAAAAAAAAAAAAAAAAABAAACAwMAAwACAQIFAQAAAAAAAAAAAAAAAAAAAAAC"
    },
    jimeng: {
      scheme: "jimeng-visible",
      source: "https://raw.githubusercontent.com/wiltodelta/remove-ai-watermarks/5677c22a6b1ce7231a7dd0eb324cba6875f37864/src/remove_ai_watermarks/assets/jimeng_alpha.png",
      short: [
        0.2006,
        0.0293,
        0.0293
      ],
      width: 48,
      height: 14,
      contrast: "AQABAwAAAAAAAAABAQECAgEBAAAAAAAAAAAAAAAAAAEAAAAAAAABAQEBAQEBAAAAAAAQfQEAAAAAAAAAAgICAQEAAAAAAAAAAAAAAAAAAQABAAAAAAEBAAAAAQAAAAAAAAEBtkwAAAAAAAABAQIBAQIAAAEBAAAAAAAAAAAAAQEBAQAAAAEAAAEBAAAAAAAAAAEAdflIAQAAAQEAAAIAAQEBAAEBAAEBAQEAAAABAQICAQIBAQAAAAEBAAAAAAAAAAAAWv78ghcBAAEAAAEBAUNYNlhIFmg/ZC8II2BWIwklXlkiAQABBVwBAAAANn8PAAAAVv7+/vaofHqSJQAAAaxuAaB6P/0S5UIQe/27MQ53/b4tAAECUvcXAQAAd+4IAAABbP/+/v7+//2WCQAAAuZyL9xUV9YU/yoKcPmjUQhv9KVHAAAWd/tTAAEApMIAAAABtf///v/++WMFAAEADvYvB/g8d6gn/RMODmsRKg4PbBImAAFTC/CtAgEC4IcAAAAr+/7+/vuOJwIAAAAAIPxJP7IcoHU94AUABXR7KycnQkwBATUUAJP8FwAS+FoAAAu//v79nysuVgEBAAAAOPYGBBQCzlRXtwAAWF0XLgUk5GYACz8BAUn7TQAq/ToBCa382m8qMo36HQEAAAEAUcILZKYK+jlKRgEAAQECjb7ZVwQBUycmJTP6mwFK/B4ACFkuBgVGpfziAwEBAAEBSV01VEYYpRcAAQEMJDphaz8LAQAfGwAAAAB7oglTogYBAQAAAQEBATDAAQAAAQAAAQEBAAAAAAAAAAEBAAABAAEBAAABAQAAAAABAQEBAQEBAAEBAAEBAAAEAAEBAAAAAQAAAAAAAAABAQAAAQEAAAAAAQEBAQEAAAABAAEAAAAA"
    },
    qwen: {
      scheme: "qwen-visible",
      source: "qwen",
      images: 21,
      short: [
        0.2451,
        0.0306,
        0.0306
      ],
      width: 48,
      height: 10,
      contrast: "AAAAAAAAAAAAAAAAAAAAAB4WBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsMoAAAAAAAAAAAEIL0cJTRUfISgpFgAADBkAABYAAAAAEAsAAAAAAAAlJzQAAABE9fTs5qMAAACXsNnOkmIGWnl2pazfYAIAhuMAAJQuAJQuf24dHAAtUU6hn7wTG3dJy8fDwX8AAAAAAE9WAA0FYxMsLiV4YQQC1K8uAJgxAOCGvbGDZACCg1+HyW0ia/+GAAAAHFIAAAAlJnqGO1UWzjnbk7Z3Ygc1tFV7AJ45Kn0AbFUAAAB8k3EeynowANfoCgAAut8zAAVLSY2ZY3wjzjmdFrJxXQl5toLVAJ89AI+y29SvcwB6cs0jyrwAAHfonQBK39uWAAAAAEFMAAsG0j7aj7V1XAjTgnPhIJ87ABsgh3YgGQSMPLImqG0AAL/l4RzU1DcAAAAAAFZVAAQAzCpEPTF5VxrdCwV6ZaQ8BBYVgGsPEwWgU+lX18gHAAgmGz7gWQAAAAAAADtLAB8VrhwQGUXeXE11CgsxhX8vL7q9wL26uxejEBWhJp4oAAAAAAAoAAAAAAAAAAAAAAsOEh0aEw0GBwwTGykuHhMMAQUOEhAMDgoFAgIHCQsO"
    },
    "kling-cjk": {
      scheme: "kling-visible",
      source: "kling-cjk",
      images: 4,
      short: [
        0.1615,
        0.0303,
        0.0236
      ],
      width: 48,
      height: 11,
      contrast: "BAMHFSooEwUICAgHBgUBAAcICQYFAQAAAAECAgEAAAAAAAAAAAAAAAAAAAICAgIDARVGKRMWPlUPCQgIBwUCAgkHBgcEAAAAAAAAAQICAQAAAAAAAAAAAAAAAAMCAAAAFTcGBg00JBQ6CQoKIi8tKy0tExEpJycnJwoAABMYAgIPCgAAARscHRcEAgENJAoASQEBEzcdJB4xCQkJIy8uLC+hEhE2NTU1ZCAAAZClBQE+JwAAAjxAvjcCARqDOYkSKh8QGwEBAyY0BwgJFWpsZgqBBw81NTU1ZCAAGWBFKAA8KAEAAAA1WAEAAG4OARdWADFHAAAAAFsYBwgIIEsLhQqBBxAyME8vMgkAVB8RdQA7JwEBAQhjgR0AAI4AAQV6AC4hAAAAFCJJDAgIH5dslAV8AQliCbYCZQcG1oN8/w07JgABBg0AC3IAAIUEAAtqAickAQAaGgAITQYHBwMCBg57AAQbZmRVFwIsRgYGMj87JgABDIIPK08PFTdFClQqAycEJFAWAAAjIwYGBAAAGVorACFCEwAZRhcsDQAABjYdEwABASJgRAUUHQE3Yi8AACRXIgIABTIlAwUGAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAONjo6NBAFAgIDAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
    },
    "grok-2024": {
      scheme: "grok-visible",
      source: "grok-2024",
      images: 2,
      scan: [
        0.062,
        0.104
      ],
      width: 48,
      height: 14,
      contrast: "IR4LIRIAAAAPERAHAAEBIxEAAAAAAAAAAAASLwgSDw8iEwAAFwwOAAAJAAAAAAAAGSgAFhsZBAAJEAUTAAAAGhYKCgAAABUAAAAADAgECwUyOjAaMjw/KyQuOCYIAAAAAg8GAQAPGwsADAAABAYAABEABA0AAAQWAAAAAAYKACcnb5O52unq5dTBv9SwEQAADQEAAAA8NDAuHh8cCgACAgckGhYAAAEVAAARAwcCCSM8Yo/a8//05eTQwerhTgAAGRocNmZLd28rT9VrfIQfGoKOY5xXABxrAAN3GRQGDyhNfYfT3eHw7ds5S/TueggABg1Eox8LADcAGqUKAWFTK4EjFym8KiBiAJAIAAAPDiBRgpvdw7bL5GUpv+HxbgAACAAfnwAAAAAAAJQALYJGdz0TBgJ+SUejuD8AAAAAKS0/lpna7uzJhyyGytTlUgAAAAABdhAMVXlGDrlWsFgMc1IkDwBePS3RarERABANFTJDdJfW3Nq7HU/K5enXaAAAHwASig0SBUwyDqIJZpkZVWwGABuICy2WGGF6CQISLCFFeZTU4eAoEqi4ws/kbhQWEAAAVY1VaYpKBHgAFaFNHHlmMYxmABJYABOHKAAAITJPcZHQ3pgMhtDO0tG/TAAPDhkADCZWNhADAxkAABArFgk9HyUcEhkRAAAYIAAAJStHdJLTzbmh2O7hzcDRUQAAAicBABsACgABAAAAAAAAAAAEAAAAAwAAAAAAABIPAD4eZI/V1tLq6tPU1tbHJA4AJwgcBgQYGwIAAAAAAAAAAAwAAAAAAAAAAAAGCgEMGRYAEh81TlRGTVFYPToZBwAADRgkGw8LMTkBAAYAAAAAAAAAAAAHAAAAAAAeAAADDxcOBwANCwYNBwMJAAAAAAAA"
    },
    "grok-aurora": {
      scheme: "grok-visible",
      source: "grok-aurora",
      images: 247,
      scan: [
        0.167,
        0.167
      ],
      width: 48,
      height: 18,
      contrast: "BgMDBAIDBQYJDAgDAwMFBwQCBAQEAgAAAQEBAAAEBQIDBAUIBgcICAMFAgIFAAEABQIBBAQDBAUGCQYEBAYFAwIBBAUCAAAAAAAAAAABAgAAAQMEBQYHCAcJBy9+gFkQAwIAAQMBAgIDAwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwIFKdH30TcAAgMBAgEAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOmf74XwAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAJr7fieDDoXAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/c9LYiMLElAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAE8H04zkLptQlAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPOTovBQAJm/zuZgBo8tcmAAAKQEwxAwANNj4+HwAABB1GSRoAABEoAAASLgMAAAAjv/rYQwBT5/aRDACQ+9gpABCeeDuOXAQysHp2p1YAL6xRRp9HAkSSAACKWwAAAAADPd31xQ8oyLkmAACT/NwuA4NvAAAcdxA9ngwGIqwErDwAAC3CDEugDXtqAAAAAAAAAGry+Z0SRTkAAAGT/tstBqEaAgEBAQM9pxIITZ8ktAIAAACeOEiue7EPAQAAAAAAAAmc9+1kAwAAAACU/9wsA58OAl+Vqx08yJuyuyc6twEAAACdSULXrL4zAAAAAAAAAAAgufbdNgAAAACT/d4vAJQyAQEOjiQ9phJHpwkQsRsAAAmpEke2B0qoEAAAAAAAACIMPef2yRsAAACU/dwuADuoKgI+vyE7oAoIllMAgH8KBl2bAEafAAWJagAAAAAAEa1kCHXz9YwMBQKW/NotAABAmZVcUQsiXAAAHGMCA1KPkmQMACRcAAASbRIAAAAJifHWLxig9udrCQeV/dstAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA5sb2IEwIopb+lIAV2xKsoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAASHx4PAAAAHB0eBwIZJSIH"
    },
    grok: {
      scheme: "grok-visible",
      source: "grok",
      images: 5,
      scan: [
        0.146,
        0.167
      ],
      width: 48,
      height: 17,
      contrast: "Cw8PCwwLCQoMDg8PEBAODQ4MBwMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACg4MBQMEBQUHCgwNDxEQEykiDgwHAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAsIBAQCBgsUHQ0LCxQWNUMbDg0JBwADAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwUIAgkndLrS1caHLxJBkSQQEQsJCgcEAAEDAAEAAAABAQICAAAAAAAAAAAAAAAAAAAFBlS11rqdosypQDO1cREREAkJBxElJxgBAgYHCAcCBAoEAQQCAAAKAAAAAAAAAAAFRNG/VR4UGy0mPLLjTAwPDQsLUKaxtbpYEgcICA8ICAgJCQYCAk56DQAAAAAAAAEhpME+AAAHDxVBufXjSgkKCAxE1ZtUTHvRbxAGBBARDgsPCQYGBWytFwAAAgIAAAFb4XsGAAMGBy+2m6nwXhEQERuWuzISDBiYoB0QW39yHDR9jXQaEnSzIQsuZjEGAAeG4CsHCQUGQJpUFkz2hB0WFULPfxgbMzM8OiSG6LuoYdi4l8y4NoHBLk/EiB4YAhGW7xsMDRIwbUYfFUj2jiEaGErgfB4zpMnQxE2jyCsoptA5Ik/waIW/UbyiLRYWCRSS+TceHDRbMCAgGln+hiQeFz/ZlikucH6h/0qlyiwkzJskHxr9fX7InN1XFxcWERh2/IwmKDgnJygkLZ3+ah8eGyqpzUolKjSg3DSZwR4as6kjESblZXOxP6qnGg0LGBxY6thLIiglJCslW+bIQRoXHBxL58RtZJnnjCWPthAGYtVuOo24OGupHT7HbgUAGxpD1aUwISweITFn1ulUFRAOFBUTQJu0t6hnGhNheQQABU+Xp40qADhpDABHgSgBEQ9VgilKkqiPjLDlz2oSBgcJCw8OCxYjJhYLCggMDAMAAAALFQAAAAAAAAAEBwMAASJKCgAoj8bPyb6AMAQAAAACBQcHBgQCAwUHBgMDAQAAAAAAAAAAAAAAAAAAAAAAACQAAAAAAB0vLhkAAAAAAAEDBgYEAgAAAAIEBAIAAAAAAAAAAAAAAAAAAAAAAAAA"
    },
    bing: {
      scheme: "bing-visible",
      anchor: "bl",
      min: 12,
      source: "bing",
      images: 9,
      short: [
        0.0293,
        0.014,
        0.0036
      ],
      width: 24,
      height: 31,
      contrast: "FRQjKyUgGBgWGSAfHRobFhIPDw8PDQgDERxiaDUhGhYTFx4bFxUUEhAMCgsMCQQAESjS7qRBHxcVGR0cFhMSDwwLCwoJBgUBDibF8fCqVhERFRkWEhEPDQoJCgkHBQIADSjY69/ztC8PERYTDg0MCggHCQkIBgEADCfJ8e3i0VQODxQRDAoLCAYGBQYFBAAADivI4ubb0FoNDxANCAgIBgYGAwMEAgAADSXF1tPa0FoPEQ8MCQkICQcHBgUEAgAACByr1NPMyVQLERUKCw8LCAQGBgMDAgAAAhihz87Fyk0LVns6HBINBwcAAgMAAAAAAheey8rCx1EQWMK4hkgeAwkHBAcBAAAAAhWayMe/w0wINLi8ycN2KgkKCgUFAQAAABKVxMO6vksKFZXN1M/TjSgJCgUFAAAAABCSv761ukoJC1jS1d7I3XcdCgwGAAAAABGOurivtUcGCiev1t7l3707Cg8GAQAAABCGs6+oq0EGBQ1Bkb3e799aEg0IBAAAABGFr6ukpEAFAwYRK0eh3OF+GA4JBQAAAxSEp6GbmzwFCgUOMVSCo8SDGRALBgEBABN+nJqWmEEJCxtKiLibialeGBEMBwMAABJ2lJWSkkETMW+ts6yylIs0FhALBwQAAg9riYyLjlJbpbyyu7arm2cXFREMBwEBAApakn6ClNDc1su6tq68ZCIJDhIOCQIAAAAwsMK9+Ofl5NPEu5tQHQMEDBAOCAAAAAAKadvm6eng1tbBhUcWBQEFCw0MBgAAAAAGHVm13//s57xjLA0IBgQECAkIAgAAAAADDxEpVoSLYysKCw4KBQICBAgHAAAAAAAADAgAAAcCAQAABQICAAAAAwYFAAAAAAAACgMAAAEAAAAAAwMBAAAABAUDAAAAAAAACgEAAAAAAAAAAwMDAgACBQUBAAAAAAAADQIAAAAAAAAABQQEAgACBgcDAAAAAAAAEAUAAAAAAAABCQcAAAAAAwcGAAAA"
    },
    meta: {
      scheme: "meta-visible",
      source: "meta",
      images: 4,
      short: [
        0.0859,
        0.0341,
        0.0306
      ],
      width: 48,
      height: 12,
      contrast: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGw4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGwYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAVzf+oAAAAAAAAAAAAAAAAAAAAAAAABwIABQYHCwcOGBEEAAAAAAAAAAAAAAAAELUbSgAAdJIAAAAAAAIAAAAAAAAAAAAAAwADCAcAAgAIFyUvKyATBwA+GQAAAC4EohcAAAAAAF5tAAAAAJM+AAAAEmwAAAAAAAAAOk0AAAAAAgMcKzEtKVKnigAAAIIcsAAAAAAAAACmAAAAAG1oAAAAT0YAAAthSxIag5JJCQA2VTsAAAEOKZZUjSwAAHoceQAAAAAAAACIDgAAAGAAUAAwAEUAAJpATHYUa4AmABdHJnc1AAAAFJ4iWYUAAHQaUwAAAAAAAACFCgAAAFgAJUcjAFkAAJRsZqIORGMAAAY3UnhUAAAAOopEacAPAG4ZjgAAAAAAAACbAAAAAFoAAA0AAFkABoM8NDAAPmoAAFxRImVWAAAAfFdCTZtFAHUgJxQAAAAAAGdTAAAAAFcAAAAAACEAG51nbEgAHptZEFl0UIlSAAALjgAAADN5AGofAEKPPxxBjGwAAAAAAAAAAAAAAAAAHiNANRAGBSg0DA0tKQ8JAAABEgAAAAEaAA0A"
    }
  }
};

// sidecar/vendor/background/visible-watermark.ts
var PAD = 2;
var HEADROOM = 8;
var GEMINI_SIZE = 24;
var GEMINI_STEP = 1.05;
var GEMINI_MIN_LOGO = 16;
var GEMINI_MAX_LOGO = 96;
var GEMINI_MARGINS = [2 / 3, 2];
var GEMINI_THRESHOLD = 0.88;
var KLING_STEP = 1.02;
var KLING_SCALES = 2;
var KLING_OFFSETS = [0, 0.5];
var KLING_MIN_LOGO = 24;
var KLING_THRESHOLD = 0.6;
var MARK_MIN_LOGO = 20;
var MARK_SCAN_RANGE = [0.04, 0.1];
var MARK_SCAN_STEP = 1.04;
var MARK_THRESHOLDS = {
  doubao: 0.6,
  jimeng: 0.6,
  qwen: 0.6,
  "kling-cjk": 0.6,
  "grok-2024": 0.8,
  "grok-aurora": 0.65,
  grok: 0.65,
  bing: 0.7,
  meta: 0.6
};
var DALLE_PALETTE = [
  [255, 255, 102],
  [66, 255, 255],
  [81, 218, 76],
  [255, 110, 60],
  [60, 70, 255]
];
var DALLE_REFERENCE_WIDTH = 1024;
var DALLE_CELL = [21, 20];
var DALLE_INNER = 0.6;
var DALLE_FACTORS = [0.96, 1, 1.04];
var DALLE_SLACK = [0, 1, 2, 3];
var DALLE_MIN_CELL = 3;
var DALLE_TOLERANCE = 64;
var DALLE_THRESHOLD = 0.6;
var KLING_BOXES = {
  "2024": (width, height) => {
    const long = Math.max(width, height);
    return [0.0898 * long, 0.0205 * long, 0.0166 * long];
  },
  "2026": (width, height) => {
    const short = Math.min(width, height);
    const right = Math.min(0.0142 * Math.max(width, height), 0.0252 * short);
    return [0.2005 * short, right, 0.7 * right];
  }
};
var geminiTemplate = null;
var klingLayouts = null;
var markLayouts = null;
function decode(base64) {
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}
function centered(length) {
  return Float64Array.from({ length }, (_, i) => i - (length - 1) / 2);
}
function makeTemplate(values, columns, rows) {
  const x = centered(columns);
  const y = centered(rows);
  const xx = rows * x.reduce((sum, v) => sum + v * v, 0);
  const yy = columns * y.reduce((sum, v) => sum + v * v, 0);
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  let tx = 0;
  let ty = 0;
  for (let i = 0;i < rows; i++) {
    for (let j = 0;j < columns; j++) {
      values[i * columns + j] -= mean;
      tx += values[i * columns + j] * x[j];
      ty += values[i * columns + j] * y[i];
    }
  }
  let energy = 0;
  for (let i = 0;i < rows; i++) {
    for (let j = 0;j < columns; j++) {
      values[i * columns + j] -= tx * x[j] / xx + ty * y[i] / yy;
      energy += values[i * columns + j] ** 2;
    }
  }
  return { columns, rows, values, energy, x, y, xx, yy };
}
function loadGemini() {
  const values = Float64Array.from(decode(gemini_logo_default.alpha), (a) => -Math.log1p(-a / 255));
  return makeTemplate(values, GEMINI_SIZE, GEMINI_SIZE);
}
function loadKling() {
  return Object.entries(kling_logo_default.layouts).map(([name, { width, height, contrast }]) => {
    const box = KLING_BOXES[name];
    return {
      template: makeTemplate(Float64Array.from(decode(contrast)), width, height),
      anchor: "br",
      placements: (w, h) => [box(w, h)],
      scales: KLING_SCALES,
      minLogo: KLING_MIN_LOGO
    };
  });
}
function scanPlacements([right, bottom]) {
  return (width, height) => {
    const long = Math.max(width, height);
    const out = [];
    for (let logo = Math.max(MARK_MIN_LOGO, MARK_SCAN_RANGE[0] * long);logo <= MARK_SCAN_RANGE[1] * long; logo *= MARK_SCAN_STEP) {
      out.push([logo, right * logo, bottom * logo]);
    }
    return out;
  };
}
function shortSidePlacements([logo, right, bottom]) {
  return (width, height) => {
    const short = Math.min(width, height);
    return [[logo * short, right * short, bottom * short]];
  };
}
function loadMarks() {
  return Object.entries(visible_marks_default.marks).map(([name, mark]) => ({
    name,
    scheme: mark.scheme,
    layout: {
      template: makeTemplate(Float64Array.from(decode(mark.contrast)), mark.width, mark.height),
      anchor: "anchor" in mark ? mark.anchor : "br",
      placements: "short" in mark ? shortSidePlacements(mark.short) : scanPlacements(mark.scan),
      scales: "short" in mark ? KLING_SCALES : 0,
      minLogo: "min" in mark ? mark.min : MARK_MIN_LOGO
    }
  }));
}
function taps(start, scale, cells) {
  const first = new Int32Array(cells);
  const weights = [];
  for (let u = 0;u < cells; u++) {
    const lo = start + u * scale;
    const hi = lo + scale;
    first[u] = Math.floor(lo);
    const w = new Float64Array(Math.ceil(hi) - first[u]);
    for (let k = 0;k < w.length; k++)
      w[k] = (Math.min(hi, first[u] + k + 1) - Math.max(lo, first[u] + k)) / scale;
    weights.push(w);
  }
  return { first, weights };
}
function featureGrid(image, x0, y0, scale, template) {
  const { width, channels, data } = image;
  const columnCount = template.columns + 2 * PAD;
  const rowCount = template.rows + 2 * PAD;
  const xs = taps(x0, scale, columnCount);
  const ys = taps(y0, scale, rowCount);
  const top = ys.first[0];
  const rows = ys.first[rowCount - 1] + ys.weights[rowCount - 1].length - top;
  const columns = new Float64Array(rows * columnCount);
  for (let r = 0;r < rows; r++) {
    for (let u = 0;u < columnCount; u++) {
      const w = xs.weights[u];
      let sum = 0;
      for (let k = 0;k < w.length; k++) {
        const p = ((top + r) * width + xs.first[u] + k) * channels;
        sum += w[k] * Math.min(data[p], data[p + 1], data[p + 2]);
      }
      columns[r * columnCount + u] = sum;
    }
  }
  const grid = new Float64Array(rowCount * columnCount);
  for (let v = 0;v < rowCount; v++) {
    const w = ys.weights[v];
    for (let u = 0;u < columnCount; u++) {
      let sum = 0;
      for (let k = 0;k < w.length; k++)
        sum += w[k] * columns[(ys.first[v] - top + k) * columnCount + u];
      grid[v * columnCount + u] = -Math.log(255 + HEADROOM - sum);
    }
  }
  return grid;
}
function bestCorrelation(grid, { columns, rows, values, energy, x, y, xx, yy }) {
  const n = columns * rows;
  const stride = columns + 2 * PAD;
  let best = -1;
  for (let dy = 0;dy <= 2 * PAD; dy++) {
    for (let dx = 0;dx <= 2 * PAD; dx++) {
      let sum = 0;
      let squares = 0;
      let dot = 0;
      let sx = 0;
      let sy = 0;
      for (let i = 0;i < rows; i++) {
        for (let j = 0;j < columns; j++) {
          const f = grid[(dy + i) * stride + dx + j];
          sum += f;
          squares += f * f;
          dot += f * values[i * columns + j];
          sx += f * x[j];
          sy += f * y[i];
        }
      }
      const variance = squares - sum * sum / n - sx * sx / xx - sy * sy / yy;
      const norm = Math.sqrt(Math.max(variance, 0) * energy);
      if (norm > 0.000000001)
        best = Math.max(best, dot / norm);
    }
  }
  return best;
}
function geminiLogoScore(image) {
  geminiTemplate ??= loadGemini();
  let best = -1;
  for (const margin of GEMINI_MARGINS) {
    const largest = Math.min(GEMINI_MAX_LOGO, Math.min(image.width, image.height) / (1 + margin + PAD / GEMINI_SIZE));
    for (let logo = GEMINI_MIN_LOGO;logo <= largest; logo *= GEMINI_STEP) {
      const scale = logo / GEMINI_SIZE;
      const edge = (margin + 1) * logo + PAD * scale;
      best = Math.max(best, bestCorrelation(featureGrid(image, image.width - edge, image.height - edge, scale, geminiTemplate), geminiTemplate));
    }
  }
  return best;
}
function gridOrigin(extent, margin, cells, scale, shift, far) {
  const start = far ? extent - margin - (cells + PAD - shift) * scale : margin - (PAD - shift) * scale;
  const fits = far ? margin >= (PAD + shift) * scale : start >= 0;
  return start >= 0 && fits ? start : null;
}
function rounded(value) {
  return Math.floor(value + 0.5);
}
function dalleDeviation(image, right, bottom, cellWidth, cellHeight) {
  const { width, height, channels, data } = image;
  let worst = 0;
  for (let k = 0;k < 5; k++) {
    const left = right - (5 - k) * cellWidth;
    const x0 = rounded(left + cellWidth * (1 - DALLE_INNER) / 2);
    const x1 = Math.max(rounded(left + cellWidth * (1 + DALLE_INNER) / 2), x0 + 1);
    const y0 = rounded(bottom - cellHeight * (1 + DALLE_INNER) / 2);
    const y1 = Math.max(rounded(bottom - cellHeight * (1 - DALLE_INNER) / 2), y0 + 1);
    if (x0 < 0 || y0 < 0 || x1 > width || y1 > height)
      return null;
    const count = (x1 - x0) * (y1 - y0);
    for (let c = 0;c < 3; c++) {
      let sum = 0;
      let squares = 0;
      for (let y = y0;y < y1; y++) {
        for (let x = x0;x < x1; x++) {
          const v = data[(y * width + x) * channels + c];
          sum += v;
          squares += v * v;
        }
      }
      const mean = sum / count;
      worst = Math.max(worst, Math.abs(mean - DALLE_PALETTE[k][c]), Math.sqrt(Math.max(squares / count - mean * mean, 0)));
    }
  }
  return worst;
}
function dalleBarScore(image) {
  let best = -1;
  for (const factor of DALLE_FACTORS) {
    const scale = image.width / DALLE_REFERENCE_WIDTH * factor;
    const cellWidth = DALLE_CELL[0] * scale;
    if (cellWidth < DALLE_MIN_CELL)
      continue;
    for (const sx of DALLE_SLACK) {
      for (const sy of DALLE_SLACK) {
        const worst = dalleDeviation(image, image.width - sx * scale, image.height - sy * scale, cellWidth, DALLE_CELL[1] * scale);
        if (worst !== null)
          best = Math.max(best, 1 - worst / DALLE_TOLERANCE);
      }
    }
  }
  return best;
}
function layoutScore(image, { template, anchor, placements, scales, minLogo }) {
  const { width, height } = image;
  let best = -1;
  for (const [logo, horizontal, vertical] of placements(width, height)) {
    if (logo < minLogo)
      continue;
    for (let e = -scales;e <= scales; e++) {
      const factor = KLING_STEP ** e;
      const scale = logo * factor / template.columns;
      for (const dy of KLING_OFFSETS) {
        for (const dx of KLING_OFFSETS) {
          const x0 = gridOrigin(width, horizontal * factor, template.columns, scale, dx, anchor[1] === "r");
          const y0 = gridOrigin(height, vertical * factor, template.rows, scale, dy, anchor[0] === "b");
          if (x0 === null || y0 === null)
            continue;
          best = Math.max(best, bestCorrelation(featureGrid(image, x0, y0, scale, template), template));
        }
      }
    }
  }
  return best;
}
function klingLogoScore(image) {
  klingLayouts ??= loadKling();
  return Math.max(...klingLayouts.map((layout) => layoutScore(image, layout)));
}
function visibleMark(image) {
  markLayouts ??= loadMarks();
  let best = null;
  for (const { name, scheme, layout } of markLayouts) {
    const ratio = layoutScore(image, layout) / MARK_THRESHOLDS[name];
    if (ratio >= 1 && (!best || ratio > best.ratio))
      best = { ratio, scheme };
  }
  return best?.scheme ?? null;
}
function detectVisibleWatermark(image) {
  if (geminiLogoScore(image) >= GEMINI_THRESHOLD)
    return "gemini-visible";
  if (klingLogoScore(image) >= KLING_THRESHOLD)
    return "kling-visible";
  if (dalleBarScore(image) >= DALLE_THRESHOLD)
    return "dalle-visible";
  return visibleMark(image);
}

// sidecar/worker.ts
var templates = join(dirname(fileURLToPath(import.meta.url)), "templates");
var detectors = synthid_default.templates.map((entry) => {
  const bytes = new Uint8Array(readFileSync(join(templates, entry.file)));
  const half = bytes.length / 2;
  return { ...entry, weights: bytes.subarray(0, half), phases: bytes.subarray(half) };
});
function attempt(errors, name, run) {
  try {
    return run();
  } catch (error) {
    errors.push(`${name}: ${error}`);
    return null;
  }
}
function handle(header, file, image) {
  const errors = [];
  if (header.op === "crop") {
    const provider = attempt(errors, "synthid-crop", () => searchCroppedSynthId(image, detectors, synthid_default.cropSearch, new Map));
    return { provider, errors };
  }
  return {
    metadata: attempt(errors, "metadata", () => detectAiMetadata(file)),
    synthid: attempt(errors, "synthid", () => detectors.map((d) => ({ provider: d.provider, threshold: d.threshold, score: synthIdScore(image, d) }))),
    invisible: attempt(errors, "invisible", () => detectInvisibleWatermark(image)),
    bytedance: attempt(errors, "bytedance", () => detectBytedanceWatermark(image)),
    visible: attempt(errors, "visible", () => detectVisibleWatermark(image)),
    errors
  };
}
var chunks = [];
var size = 0;
var needed = 4;
function drain() {
  while (size >= needed) {
    const all = chunks.length === 1 ? chunks[0] : Buffer.concat(chunks);
    chunks = [all];
    const headerEnd = 4 + all.readUInt32LE(0);
    if (size < headerEnd) {
      needed = headerEnd;
      return;
    }
    const header = JSON.parse(all.toString("utf8", 4, headerEnd));
    const fileEnd = headerEnd + header.fileBytes;
    const end = fileEnd + header.width * header.height * 4;
    if (size < end) {
      needed = end;
      return;
    }
    const file = new Uint8Array(all.subarray(headerEnd, fileEnd));
    const data = new Uint8ClampedArray(all.subarray(fileEnd, end));
    const image = { width: header.width, height: header.height, channels: 4, data };
    process.stdout.write(JSON.stringify(handle(header, file, image)) + `
`);
    chunks = [all.subarray(end)];
    size -= end;
    needed = 4;
  }
}
process.stdin.on("data", (chunk) => {
  chunks.push(chunk);
  size += chunk.length;
  drain();
});
process.stdin.on("end", () => process.exit(0));
