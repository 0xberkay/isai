/* Kod yağmuru ve görselin bitlere ayrılması.
   Görselin üstündeki 0 ve 1'ler süs değildir: incelenen dosyanın ortasından okunan gerçek bitlerdir. */
import * as THREE from "three";

const FOV = 45;
const FALL = 1.8, SPREAD = 1.3;       // bir hücrenin düşüş süresi, ilk ve son hücre arasındaki en büyük gecikme (sn)
const JOIN = 0.4, JOIN_SPREAD = 0.95; // yeniden birleşme
const MAX_CELLS = 15000;
const TONES = { idle: [0.16, 0.92, 0.42], ai: [1, 0.27, 0.36], real: [0.16, 0.92, 0.42], unsure: [1, 0.68, 0.2] };

/* 5×7 nokta matrisi: 0–F onaltılık rakamlar, ilk ikisi bitler. Yazı tipine bağlı olmasın diye elle çizildi. */
const GLYPHS = [
  "0e11131519110e", "040c040404040e", "0e11010204081f", "1f02040201110e", "02060a121f0202", "1f101e0101110e", "0608101e11110e", "1f010204080808",
  "0e11110e11110e", "0e11110f01020c", "0e11111f111111", "1e11111e11111e", "0e11101010110e", "1e11111111111e", "1f10101e10101f", "1f10101e101010",
];
const ATLAS_COLS = 4, ATLAS_ROWS = Math.ceil(GLYPHS.length / ATLAS_COLS);

function atlas() {
  const w = 64, h = 84, dot = 8.6;
  const canvas = Object.assign(document.createElement("canvas"), { width: w * ATLAS_COLS, height: h * ATLAS_ROWS });
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // Kırmızı kanal harfin kendisi, yeşil kanal çevresindeki ışıma.
  ctx.fillStyle = "#f00";
  ctx.shadowColor = "#0f0";
  ctx.shadowBlur = 9;
  GLYPHS.forEach((hex, i) => {
    const left = (i % ATLAS_COLS) * w + (w - dot * 5) / 2, top = Math.floor(i / ATLAS_COLS) * h + (h - dot * 7) / 2;
    for (let y = 0; y < 7; y++) {
      const row = parseInt(hex.slice(y * 2, y * 2 + 2), 16);
      for (let x = 0; x < 5; x++) if (row & (16 >> x)) ctx.fillRect(left + x * dot + 0.5, top + y * dot + 0.5, dot - 1, dot - 1);
    }
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 4;
  return texture;
}

const COMMON = /* glsl */ `
  const vec2 ATLAS = vec2(${ATLAS_COLS}.0, ${ATLAS_ROWS}.0);
  float hash(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
  vec2 glyphUv(vec2 corner, float index) {
    return vec2(mod(index, ATLAS.x) + corner.x, ATLAS.y - 1.0 - floor(index / ATLAS.x) + corner.y) / ATLAS;
  }
`;

const DEPTH = 6400; // koridorun uzunluğu; arkada kalan hücre en uca geri döner
const RAIN_VERT = /* glsl */ `
  attribute vec3 aPos;     // dünya konumu
  attribute vec4 aColumn;  // satır, satır sayısı, tohum, yatay mı (zemin ve tavan)
  uniform float uTime, uPull, uBits, uShade, uLevel, uTravel, uEye;
  uniform vec2 uSize, uPointer, uView;
  varying vec2 vUv;
  varying float vLight, vHead;
  ${COMMON}
  void main() {
    float seed = aColumn.z, row = aColumn.x, flat_ = aColumn.w;
    float speed = mix(5.0, 15.0, hash(seed)), trail = mix(5.0, 17.0, hash(seed + 3.1));
    float cycle = aColumn.y + trail * 2.0 + hash(seed + 7.7) * 14.0;
    float behind = mod(uTime * speed + hash(seed + 1.7) * cycle, cycle) - row;
    float light = behind < 0.0 ? 0.0 : exp(-behind / trail);
    vHead = behind >= 0.0 && behind < 1.0 ? 1.0 : 0.0;

    // Koridor izleyiciye doğru akar.
    vec3 pos = aPos;
    float front = uEye + 100.0;
    pos.z = mod(pos.z + uTravel, ${DEPTH}.0) - ${DEPTH}.0 + front;
    float far = uEye - pos.z;
    light *= smoothstep(${DEPTH}.0, ${DEPTH}.0 * 0.45, far) * smoothstep(260.0, 900.0, far);

    // Dosya pencerenin üstündeyken koridor imlece doğru bükülür.
    vec2 away = uPointer * far / uEye - pos.xy;
    float near = exp(-dot(away, away) / (uView.y * uView.y * 0.4));
    pos.xy += away * near * uPull * 0.55;
    light *= 1.0 + near * uPull * 1.6;

    // Metnin arkasında akış seyrelir.
    vec4 centre = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    float screen = centre.x / centre.w * 0.5 + 0.5;
    light *= mix(1.0, mix(0.1, 1.0, smoothstep(0.36, 0.78, screen)), uShade);
    vLight = light * uLevel * 1.25;
    if (vLight < 0.012 || centre.w < 60.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }

    float cell = seed * 13.0 + row * 1.37;
    float tick = floor(uTime * mix(0.4, 5.0, hash(cell)) + hash(cell + 2.0) * 9.0);
    float pick = hash(cell + tick * 0.713);
    float index = hash(cell + 5.0) < uBits ? step(0.5, pick) : floor(pick * ${GLYPHS.length}.0);
    vUv = glyphUv(position.xy + 0.5, index);
    vec3 corner = flat_ > 0.5 ? vec3(position.x * uSize.x * 1.9, 0.0, -position.y * uSize.y * 1.9) : vec3(position.xy * uSize, 0.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos + corner, 1.0);
  }
`;
const RAIN_FRAG = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform vec3 uTone;
  varying vec2 vUv;
  varying float vLight, vHead;
  void main() {
    vec2 ink = texture2D(uAtlas, vUv).rg;
    vec3 color = mix(uTone * vLight, mix(uTone, vec3(1.0), 0.72) * min(vLight * 1.5, 1.2), vHead);
    gl_FragColor = vec4(color * (ink.r + ink.g * mix(0.3, 0.75, vHead)), 1.0);
  }
`;

const BITS_VERT = /* glsl */ `
  attribute vec2 aUv;    // hücrenin görseldeki merkezi
  attribute vec3 aRand;  // sütun, hücre, bit
  uniform vec2 uGrid, uOrigin, uView;
  uniform vec4 uRect;    // merkez x, y, genişlik, yükseklik
  uniform float uBreak, uJoin, uTime;
  uniform sampler2D uImage;
  uniform vec2 uTilt;
  varying vec2 vUv, vCell, vTile;
  varying float vCode, vHold, vWave, vFlash, vJoinFlash;
  ${COMMON}
  void main() {
    vec2 size = uRect.zw / uGrid;
    float reach = length((aUv - uOrigin) * uRect.zw) / length(uRect.zw);
    float delay = reach * 0.5 + aRand.x * 0.62 + aRand.y * 0.18;
    float t = clamp((uBreak - delay) / ${FALL.toFixed(2)}, 0.0, 1.0);
    float join = clamp((uJoin - (1.0 - aUv.y) * 0.75 - aRand.y * 0.2) / ${JOIN.toFixed(2)}, 0.0, 1.0);

    // Tek yol: yerinden kop, koridorun derinliğine burularak dal, dönüp yerine otur.
    float eased = t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(2.0 - 2.0 * t, 3.0) * 0.5;
    float arc = sin(eased * 3.14159265);
    vCode = smoothstep(0.0, 0.1, t) * (1.0 - join);
    vHold = smoothstep(0.55, 1.0, t);
    vec2 offset = (aUv - 0.5) * uRect.zw;
    // Bekleme hâlinde görsel bir kabartmadır: aydınlık yerler öne çıkar, bütünü imleçle döner.
    float lum = dot(texture2D(uImage, aUv).rgb, vec3(0.2126, 0.7152, 0.0722));
    float hold = vHold * (1.0 - join);
    vec3 pos = vec3(offset, hold * (lum - 0.35) * uRect.w * 0.2);
    pos.z += hold * sin(uTime * 1.3 + aUv.x * 7.0 + aUv.y * 4.0) * 5.0;
    vec2 tilt = uTilt * hold;
    pos.xz = mat2(cos(tilt.x), -sin(tilt.x), sin(tilt.x), cos(tilt.x)) * pos.xz;
    pos.yz = mat2(cos(tilt.y), -sin(tilt.y), sin(tilt.y), cos(tilt.y)) * pos.yz;
    float turn = eased * 6.2831853 + arc * (aRand.y - 0.5) * 0.9;
    vec2 ring = normalize(offset + vec2(0.01)) * uView.y * (0.55 + aRand.x * 0.75);
    pos.xy = mix(pos.xy, ring, smoothstep(0.0, 0.8, arc));
    pos.xy = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * pos.xy;
    pos.xy += uRect.xy * (1.0 - arc * 0.75);
    pos.z -= arc * arc * uView.y * (0.7 + aRand.x * 3.2);

    float spin = arc * (aRand.y - 0.5) * 5.0;
    vec2 corner = position.xy * size;
    vec3 local = vec3(corner.x * cos(spin), corner.y, corner.x * sin(spin));

    vFlash = smoothstep(0.0, 0.04, t) * (1.0 - smoothstep(0.04, 0.24, t));
    vJoinFlash = sin(join * 3.14159265);
    float row = (1.0 - aUv.y) * uGrid.y;
    float cycle = uGrid.y + 14.0;
    float behind = mod(uTime * mix(12.0, 34.0, aRand.x) + aRand.x * 977.0, cycle) - row;
    vWave = behind < 0.0 ? 0.0 : exp(-behind / 9.0);
    vCell = aUv;
    vTile = aUv + position.xy / uGrid;
    vUv = glyphUv(position.xy * vec2(0.8, 0.86) + 0.5, aRand.z);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos + local, 1.0);
  }
`;
const BITS_FRAG = /* glsl */ `
  uniform sampler2D uAtlas, uImage;
  uniform vec3 uTone, uGreen;
  uniform vec2 uLevels;
  varying vec2 vUv, vCell, vTile;
  varying float vCode, vHold, vWave, vFlash, vJoinFlash;
  void main() {
    vec2 ink = texture2D(uAtlas, vUv).rg;
    vec3 tile = texture2D(uImage, vTile).rgb;
    vec3 own = texture2D(uImage, vCell).rgb;
    float lum = dot(own, vec3(0.2126, 0.7152, 0.0722));
    vec3 falling = own * 1.15 + 0.1;
    // Bekleme hâli: ışık görselin parlaklığından, renk koddan gelir.
    float value = clamp((lum - uLevels.x) / (uLevels.y - uLevels.x), 0.0, 1.0);
    float glow = (0.08 + value * 1.25) * (0.72 + vWave * 0.7);
    vec3 held = mix(uGreen * glow, own * glow * 1.5, 0.1);
    held = mix(held, vec3(0.72, 1.0, 0.82), pow(vWave, 7.0) * (0.2 + value * 0.7));
    vec3 code = mix(falling, held, vHold) + (mix(uGreen, vec3(1.0), 0.6)) * vFlash;
    // Harflerin ardındaki soluk zemin, görselin uzaktan da seçilmesini sağlar.
    float mask = max(clamp(ink.r + ink.g * 0.4, 0.0, 1.0), vHold * 0.24);
    vec3 color = mix(tile, code, vCode) + uTone * vJoinFlash * 0.55;
    gl_FragColor = vec4(color, mix(1.0, mask, vCode));
  }
`;

function quads(count) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.instanceCount = count;
  return geometry;
}
const instanced = (array, size) => new THREE.InstancedBufferAttribute(array, size);

export function createRain(canvas, view, figure) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: false, antialias: false, powerPreference: "low-power" });
  renderer.setClearColor(0x020704, 1); // style.css içindeki --work
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 10, 8000);
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const uAtlas = { value: atlas() }, uTime = { value: 40 }, uView = { value: new THREE.Vector2(1, 1) };
  const uTone = { value: new THREE.Vector3(...TONES.idle) };

  const rain = new THREE.Mesh(quads(0), new THREE.ShaderMaterial({
    vertexShader: RAIN_VERT, fragmentShader: RAIN_FRAG, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uAtlas, uTime, uView, uTone, uSize: { value: new THREE.Vector2(17, 22) }, uPointer: { value: new THREE.Vector2() },
      uPull: { value: 0 }, uBits: { value: 0 }, uShade: { value: 1 }, uLevel: { value: 1 }, uTravel: { value: 0 }, uEye: { value: 1000 } },
  }));
  const bits = new THREE.Mesh(quads(0), new THREE.ShaderMaterial({
    vertexShader: BITS_VERT, fragmentShader: BITS_FRAG, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uAtlas, uTime, uView, uTone, uGreen: { value: new THREE.Vector3(...TONES.idle) }, uImage: { value: null }, uLevels: { value: new THREE.Vector2(0, 1) }, uRect: { value: new THREE.Vector4() },
      uGrid: { value: new THREE.Vector2(1, 1) }, uOrigin: { value: new THREE.Vector2(0.5, 0.5) }, uTilt: { value: new THREE.Vector2() }, uBreak: { value: 0 }, uJoin: { value: -1 } },
  }));
  rain.frustumCulled = bits.frustumCulled = false;
  bits.visible = false;
  bits.renderOrder = 1;
  scene.add(rain, bits);
  const R = rain.material.uniforms, B = bits.material.uniforms;

  let width = 0, height = 0, frame = 0, before = 0, quiet = 0, token = 0;
  let phase = "whole";           // whole → loading → coded → joining → whole
  let verdict = null;            // sonuç geldi, birleşme sırasını bekliyor
  const goal = { pull: 0, bits: 0, shade: 1, level: 1, tone: TONES.idle };
  const cursor = { x: 0, y: 0 };
  let held = false, speed = 0;

  function resize() {
    if (innerWidth === width && innerHeight === height) return;
    width = innerWidth;
    height = innerHeight;
    const distance = height / 2 / Math.tan((FOV * Math.PI) / 360);
    camera.aspect = width / height;
    camera.position.z = distance; // z = 0 düzleminde bir birim bir CSS pikseli
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    uView.value.set(width, height);

    R.uEye.value = distance;
    const pos = [], column = [], { x: cw, y: ch } = R.uSize.value;
    // Duvarlar: ortası boş bir koridorun iki yanında, derinliğe dağılmış sütunlar
    const half = Math.max(width * 0.5, height * 0.55), rows = Math.ceil((height * 2.1) / ch);
    for (let c = 0; c < 640; c++) {
      const side = c % 2 ? 1 : -1, x = side * half * (0.62 + Math.random() ** 1.6 * 1.9), z = Math.random() * DEPTH, seed = Math.random() * 50;
      for (let r = 0; r < rows; r++) { pos.push(x, ((rows - 1) / 2 - r) * ch, z); column.push(r, rows, seed, 0); }
    }
    // Zemin ve tavan: ufka uzanan bit şeritleri
    const step = ch * 2, tiles = Math.floor(DEPTH / step), lanes = Math.ceil((half * 3.4) / (cw * 3.2));
    for (const y of [-height * 0.66, height * 0.78]) for (let c = 0; c < lanes; c++) {
      if (Math.random() < 0.35) continue;
      const seed = Math.random() * 50, x = (c - (lanes - 1) / 2) * cw * 3.2;
      for (let r = 0; r < tiles; r++) { pos.push(x, y, r * step); column.push(r, tiles, seed, 1); }
    }
    rain.geometry.dispose();
    rain.geometry = quads(pos.length / 3);
    rain.geometry.setAttribute("aPos", instanced(new Float32Array(pos), 3));
    rain.geometry.setAttribute("aColumn", instanced(new Float32Array(column), 4));
    wake();
  }

  function setImage() {
    const scale = Math.min(1, 1600 / Math.max(view.naturalWidth, view.naturalHeight));
    const copy = Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(view.naturalWidth * scale)), height: Math.max(1, Math.round(view.naturalHeight * scale)) });
    const ctx = copy.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, copy.width, copy.height);
    ctx.drawImage(view, 0, 0, copy.width, copy.height);
    // Karanlık ya da soluk görseller de kodda okunabilsin diye parlaklık aralığı ölçülür.
    const tiny = Object.assign(document.createElement("canvas"), { width: 48, height: 48 }).getContext("2d");
    tiny.drawImage(copy, 0, 0, 48, 48);
    const { data } = tiny.getImageData(0, 0, 48, 48), lums = [];
    for (let i = 0; i < data.length; i += 4) lums.push((data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722) / 255);
    lums.sort((a, b) => a - b);
    const low = lums[Math.floor(lums.length * 0.03)], high = lums[Math.floor(lums.length * 0.97)];
    B.uLevels.value.set(Math.min(low, 0.7), Math.max(high, Math.min(low, 0.7) + 0.25));
    B.uImage.value?.dispose();
    B.uImage.value = new THREE.CanvasTexture(copy);
    B.uImage.value.generateMipmaps = false;
    B.uImage.value.minFilter = THREE.LinearFilter;
  }
  function track() {
    const box = view.getBoundingClientRect();
    B.uRect.value.set(box.left + box.width / 2 - width / 2, height / 2 - box.top - box.height / 2, box.width, box.height);
    return box;
  }

  async function shatter(blob, point) {
    const mine = ++token;
    verdict = null;
    whole();
    Object.assign(goal, { bits: 1, shade: 0, level: 0.55, tone: TONES.idle });
    wake();
    if (still.matches) return;
    phase = "loading";
    try {
      const middle = Math.max(0, Math.floor(blob.size / 2) - MAX_CELLS / 16);
      const [data] = await Promise.all([blob.slice(middle, middle + MAX_CELLS / 8 + 1).arrayBuffer(), view.decode()]);
      if (mine !== token) return;
      const bytes = new Uint8Array(data), box = track();
      if (!box.width || !box.height || !bytes.length) throw new Error("görsel boş");
      const cell = Math.max(9, Math.sqrt((box.width * box.height) / (MAX_CELLS * 0.72)));
      const cols = Math.max(1, Math.floor(box.width / (cell * 0.72))), rows = Math.max(1, Math.floor(box.height / cell)), count = cols * rows;
      const uv = new Float32Array(count * 2), rand = new Float32Array(count * 3), lanes = Array.from({ length: cols }, Math.random);
      for (let i = 0; i < count; i++) {
        const c = i % cols, r = Math.floor(i / cols);
        uv.set([(c + 0.5) / cols, 1 - (r + 0.5) / rows], i * 2);
        rand.set([lanes[c], Math.random(), (bytes[(i >> 3) % bytes.length] >> (7 - (i & 7))) & 1], i * 3);
      }
      setImage();
      bits.geometry.dispose();
      bits.geometry = quads(count);
      bits.geometry.setAttribute("aUv", instanced(uv, 2));
      bits.geometry.setAttribute("aRand", instanced(rand, 3));
      B.uGrid.value.set(cols, rows);
      const clamp = (v) => Math.min(1, Math.max(0, v));
      B.uOrigin.value.set(point ? clamp((point.x - box.left) / box.width) : 0.5, point ? 1 - clamp((point.y - box.top) / box.height) : 0.5);
      B.uBreak.value = 0;
      B.uJoin.value = -1;
      bits.visible = true;
      phase = "coded";
      // Görsel ancak ilk kare çizilince gizlenir; arada boşluk görünmez.
      draw();
      figure.classList.add("coded");
      wake();
    } catch {
      // Tarayıcının açamadığı biçimler (ör. HEIC) efektsiz devam eder.
      if (mine === token) whole();
    }
  }

  async function join() {
    const mine = token;
    phase = "joining";
    try {
      await view.decode(); // alan seçiminde sonuç görseli değişmiş olabilir
      if (mine !== token) return;
      setImage();
      B.uJoin.value = 0;
    } catch {
      if (mine === token) whole();
    }
    goal.tone = TONES[verdict] ?? TONES.idle;
  }
  function whole() {
    phase = "whole";
    bits.visible = false;
    figure.classList.remove("coded");
    if (verdict !== null) goal.tone = TONES[verdict] ?? TONES.idle;
  }

  /* Sonuç geldiğinde ya da bitmiş bir görsel seçildiğinde. */
  function settle(tone, same) {
    Object.assign(goal, { bits: 1, shade: 0, level: 0.3 });
    verdict = tone;
    if (!same || phase === "whole") {
      token++;
      whole();
      goal.tone = TONES[tone] ?? TONES.idle;
    }
    wake();
  }
  function drag(on, x = width / 2, y = height / 2) {
    if (on) R.uPointer.value.set(x - width / 2, height / 2 - y);
    if (goal.pull === Number(on)) return;
    goal.pull = Number(on);
    wake();
  }

  function draw() {
    if (bits.visible) track();
    renderer.render(scene, camera);
  }
  function tick(now) {
    const dt = Math.min(0.1, (now - before) / 1000);
    before = now;
    uTime.value += dt;
    // Kırılma ve giriş anında koridor hızlanır, sonra süzülmeye döner.
    const rush = phase === "coded" && B.uBreak.value < FALL + SPREAD * 0.5 ? 1500 : 210;
    speed += (rush - speed) * (1 - Math.exp(-dt * 1.9));
    R.uTravel.value = (R.uTravel.value + speed * dt) % DEPTH;
    const sway = 1 - Math.exp(-dt * 3);
    B.uTilt.value.x += (cursor.x * 0.5 + Math.sin(uTime.value * 0.5) * 0.1 - B.uTilt.value.x) * sway;
    B.uTilt.value.y += (cursor.y * -0.35 - B.uTilt.value.y) * sway;
    rain.rotation.y += (cursor.x * -0.09 - rain.rotation.y) * sway;
    rain.rotation.x += (cursor.y * -0.06 - rain.rotation.x) * sway;
    rain.position.x = R.uShade.value * width * 0.14;
    const step = still.matches ? 1 : 1 - Math.exp(-dt * 4.5);
    const level = goal.pull ? 1.25 : goal.level, shade = goal.pull ? 0 : goal.shade;
    R.uPull.value += (goal.pull - R.uPull.value) * step;
    R.uBits.value += (goal.bits - R.uBits.value) * step * 0.6;
    R.uShade.value += (shade - R.uShade.value) * step;
    R.uLevel.value += (level - R.uLevel.value) * step;
    ["x", "y", "z"].forEach((axis, i) => { uTone.value[axis] += (goal.tone[i] - uTone.value[axis]) * step; });

    if (phase === "coded") {
      B.uBreak.value += dt;
      if (verdict !== null && B.uBreak.value > FALL + SPREAD) join();
    } else if (phase === "joining" && B.uJoin.value >= 0) {
      B.uJoin.value += dt;
      if (B.uJoin.value > JOIN + JOIN_SPREAD) whole();
    }
    draw();
    // Rapor okunurken yağmur durur: hem dikkat dağıtmaz hem ekran kartını modellere bırakır.
    quiet = phase === "whole" && verdict !== null && !goal.pull ? quiet + dt : 0;
    frame = still.matches || quiet > 2.5 ? 0 : requestAnimationFrame(tick);
  }
  function wake() {
    quiet = 0;
    if (frame || held) return;
    before = performance.now();
    frame = requestAnimationFrame(tick);
  }

  canvas.addEventListener("webglcontextlost", () => { token++; whole(); });
  canvas.addEventListener("webglcontextrestored", wake);
  addEventListener("resize", resize);
  still.addEventListener("change", () => { if (still.matches) { token++; whole(); } wake(); });
  resize();
  addEventListener("pointermove", (event) => { cursor.x = event.clientX / width - 0.5; cursor.y = event.clientY / height - 0.5; });
  /* Açılış sahnesi sürerken beklet; bırakınca koridora hızla girilir. */
  function hold(on) {
    if (held === on) return;
    held = on;
    if (on) { cancelAnimationFrame(frame); frame = 0; } else { speed = 5200; wake(); }
  }
  return { shatter, settle, drag, hold };
}
