/* Açılış: Obskura iki küre uzatır. Cam olan gerçek, piksellerden yapılmış olan yalandır.
   Figürün başı bir mercek, gözü diyafram, gövdesi kamera körüğüdür; hepsi burada kodla modellenir. */
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const ARRIVE = 2.8, DIVE = 1.9; // açılış ve dalış süreleri (sn)
const COLORS = { real: 0x3bea77, fake: 0xf5b847 };
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const outCubic = (t) => 1 - (1 - t) ** 3;

function materials() {
  const M = THREE.MeshPhysicalMaterial;
  return {
    shell: new M({ color: 0x9aa59c, roughness: 0.38, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.25 }),
    dark: new M({ color: 0x141b18, roughness: 0.42, metalness: 0.85 }),
    leather: new M({ color: 0x0d1411, roughness: 0.72, metalness: 0.05, sheen: 0.5, sheenColor: new THREE.Color(0x2b5f45), side: THREE.DoubleSide }),
    brass: new M({ color: 0xb58e48, roughness: 0.27, metalness: 1 }),
  };
}
const v2 = (list) => list.map(([x, y]) => new THREE.Vector2(x, y));
function mesh(geometry, material, parent, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
/* +z boyunca uzanan, ortası hafif dolgun kabuk */
function shell(length, r0, r1, flat = 0.82) {
  const points = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18, cap = Math.sqrt(1 - Math.abs(2 * t - 1) ** 7);
    points.push([Math.max(0.0001, (r0 + (r1 - r0) * t + Math.sin(t * Math.PI) * r0 * 0.07) * cap), t * length]);
  }
  return new THREE.LatheGeometry(v2(points), 28).rotateX(Math.PI / 2).scale(1, flat, 1);
}

function finger(mat, lengths, radius, curls) {
  const root = new THREE.Group();
  let parent = root;
  lengths.forEach((length, i) => {
    const joint = new THREE.Group(), r = radius * (1 - i * 0.13);
    if (i) joint.position.z = lengths[i - 1];
    joint.userData.curl = curls[i];
    joint.rotation.x = -curls[i];
    parent.add(joint);
    mesh(new THREE.CylinderGeometry(r * 0.72, r * 0.72, r * 1.75, 20).rotateZ(Math.PI / 2), mat.dark, joint);
    mesh(new THREE.CylinderGeometry(r * 0.3, r * 0.3, r * 1.95, 14).rotateZ(Math.PI / 2), mat.brass, joint);
    mesh(shell(length - r * 0.7, r, r * 0.86), mat.shell, joint, 0, 0, r * 0.4);
    parent = joint;
  });
  return root;
}

function hand(mat, side) {
  const root = new THREE.Group(), fingers = [];
  // Avuç: dört tarak kemiği, aralarında koyu yatak
  mesh(new THREE.SphereGeometry(1, 36, 24).scale(0.25, 0.065, 0.31), mat.dark, root, 0, -0.012, 0.25);
  const specs = [[-0.171, 0.45, [0.24, 0.16, 0.13], 0.058, 0.1], [-0.057, 0.49, [0.27, 0.18, 0.14], 0.061, 0.03], [0.057, 0.475, [0.25, 0.17, 0.135], 0.059, -0.05], [0.167, 0.42, [0.19, 0.13, 0.115], 0.051, -0.15]];
  specs.forEach(([x, z, lengths, r, spread], i) => {
    const bone = mesh(shell(z - 0.02, r * 0.88, r * 1.04, 0.7), mat.shell, root, -side * x * 0.72, 0, 0.02);
    bone.rotation.y = -side * x * 0.62;
    const f = finger(mat, lengths, r, [0.3 + i * 0.05, 0.42 + i * 0.05, 0.34]);
    f.position.set(-side * x, 0.006, z);
    f.rotation.y = side * spread;
    root.add(f);
    fingers.push(f);
  });
  // Başparmak dış yanda
  const base = mesh(shell(0.3, 0.075, 0.062), mat.shell, root, side * 0.13, 0.0, 0.07);
  base.rotation.y = side * 0.85;
  const thumb = finger(mat, [0.2, 0.16], 0.06, [0.42, 0.35]);
  thumb.position.set(side * 0.345, 0.012, 0.255);
  thumb.rotation.set(0, side * 0.55, side * 0.35);
  root.add(thumb);
  fingers.push(thumb);
  // Bilek
  mesh(new THREE.TorusGeometry(0.115, 0.024, 14, 40), mat.brass, root, 0, -0.01, -0.01);
  mesh(new THREE.SphereGeometry(0.115, 28, 20), mat.dark, root, 0, -0.01, -0.05);
  return { root, fingers };
}

function limb(mat, from, to, r0, r1, parent) {
  const g = new THREE.Group(), length = from.distanceTo(to);
  g.position.copy(from);
  g.lookAt(to);
  mesh(shell(length, r0, r1, 0.94), mat.shell, g);
  for (const t of [0.2, 0.8]) mesh(new THREE.TorusGeometry((r0 + (r1 - r0) * t) * 1.05, 0.013, 10, 48), mat.brass, g, 0, 0, length * t);
  parent.add(g);
}

function eye() {
  return new THREE.ShaderMaterial({
    uniforms: { uOpen: { value: 0 }, uTime: { value: 0 }, uColor: { value: new THREE.Color(0xa8ffcc) } },
    vertexShader: "varying vec2 p; void main() { p = position.xy / 0.36; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: /* glsl */ `
      varying vec2 p;
      uniform float uOpen, uTime;
      uniform vec3 uColor;
      void main() {
        // Dokuz kanat: en dıştaki kenar deliğin sınırını, sırası kanadın tonunu verir.
        float best = -9.0, second = -9.0, blade = 0.0;
        for (int i = 0; i < 9; i++) {
          float a = float(i) * 0.6981317 + uOpen * 1.5;
          float d = dot(p, vec2(cos(a), sin(a))) + dot(p, vec2(-sin(a), cos(a))) * 0.33;
          if (d > best) { second = best; best = d; blade = float(i); } else if (d > second) second = d;
        }
        float hole = uOpen * 0.8, aa = fwidth(best);
        float seam = smoothstep(0.0, 0.035, best - second);
        float sheen = 0.5 + 0.5 * sin(blade * 2.4 + p.x * 2.0 - p.y * 1.4);
        vec3 metal = mix(vec3(0.012, 0.02, 0.016), vec3(0.09, 0.12, 0.1), sheen * seam);
        metal += vec3(0.42, 0.33, 0.16) * (1.0 - smoothstep(0.0, 0.03, best - hole)) * step(0.02, uOpen);
        float r = length(p);
        float rings = 0.55 + 0.45 * sin(r * 62.0 - uTime * 2.2);
        vec3 light = uColor * (0.13 + rings * 0.2 * smoothstep(0.75, 0.1, r)) + uColor * 2.4 * exp(-r * r * 60.0);
        gl_FragColor = vec4(mix(light, metal, smoothstep(-aa, aa, best - hole)), 1.0);
      }`,
  });
}

function build(mat) {
  const body = new THREE.Group();
  // Körük gövde
  const folds = [];
  for (let i = 0; i <= 30; i++) {
    const t = i / 30, base = 0.98 - 0.42 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5) + 0.22 * smooth(0.6, 1, t);
    folds.push([base + (i % 2 ? 0.075 : -0.035), -1.9 + t * 2.75]);
  }
  mesh(new THREE.LatheGeometry(v2(folds), 72).scale(1, 1, 0.7), mat.leather, body);
  for (let i = 5; i < 30; i += 6) {
    const [r, y] = folds[i];
    mesh(new THREE.TorusGeometry(r, 0.012, 8, 90).rotateX(Math.PI / 2).scale(1, 1, 0.7), mat.brass, body, 0, y, 0);
  }
  // Omuzluk
  mesh(new THREE.LatheGeometry(v2([[0.8, 0.78], [0.95, 0.84], [0.98, 0.92], [0.9, 1.02], [0.66, 1.13], [0.4, 1.2], [0.27, 1.29], [0.24, 1.42]]), 80).scale(1, 1, 0.66), mat.shell, body);
  mesh(new THREE.TorusGeometry(0.97, 0.017, 10, 100).rotateX(Math.PI / 2).scale(1, 1, 0.66), mat.brass, body, 0, 0.89, 0);
  for (let i = 0; i < 4; i++) mesh(new THREE.TorusGeometry(0.2 - i * 0.008, 0.03, 12, 48).rotateX(Math.PI / 2), i % 2 ? mat.brass : mat.dark, body, 0, 1.38 + i * 0.05, 0);

  // Başın arkasında açılan kanatlar
  const fins = [], leaf = new THREE.Shape();
  leaf.moveTo(-0.035, 0.46); leaf.quadraticCurveTo(-0.17, 0.82, -0.02, 1.16); leaf.quadraticCurveTo(0.1, 0.84, 0.05, 0.46);
  const leafGeometry = new THREE.ExtrudeGeometry(leaf, { depth: 0.014, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 3, curveSegments: 24 });
  const crown = new THREE.Group();
  crown.position.set(0, 1.86, -0.24);
  body.add(crown);
  for (let i = 0; i < 13; i++) {
    const pivot = new THREE.Group(), blade = mesh(leafGeometry, i % 2 ? mat.dark : mat.shell, pivot);
    blade.rotation.y = 0.35;
    blade.scale.setScalar(1 - Math.abs(i - 6) * 0.035);
    pivot.userData.angle = -(i - 6) * 0.29;
    crown.add(pivot);
    fins.push(pivot);
  }

  // Mercek baş
  const head = new THREE.Group();
  head.position.set(0, 1.86, 0.02);
  body.add(head);
  const barrel = [[0, -0.34], [0.2, -0.33], [0.34, -0.24], [0.41, -0.1], [0.42, 0.02], [0.45, 0.03], [0.45, 0.17], [0.42, 0.18], [0.42, 0.24], [0.48, 0.26], [0.49, 0.38], [0.465, 0.42], [0.4, 0.42], [0.37, 0.3], [0.36, 0.22]];
  mesh(new THREE.LatheGeometry(v2(barrel), 96).rotateX(Math.PI / 2), mat.dark, head);
  mesh(new THREE.TorusGeometry(0.478, 0.018, 14, 110), mat.brass, head, 0, 0, 0.405);
  mesh(new THREE.TorusGeometry(0.425, 0.012, 12, 100), mat.brass, head, 0, 0, 0.21);
  const knurl = new THREE.InstancedMesh(new THREE.BoxGeometry(0.014, 0.02, 0.115), mat.shell, 84), dummy = new THREE.Object3D();
  for (let i = 0; i < 84; i++) {
    const a = (i / 84) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 0.455, Math.sin(a) * 0.455, 0.1);
    dummy.rotation.z = a + Math.PI / 2;
    dummy.updateMatrix();
    knurl.setMatrixAt(i, dummy.matrix);
  }
  head.add(knurl);
  const iris = eye(), disc = new THREE.Mesh(new THREE.CircleGeometry(0.365, 96), iris);
  disc.position.z = 0.24;
  head.add(disc);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.62, 64, 32, 0, Math.PI * 2, 0, 0.7).rotateX(Math.PI / 2),
    new THREE.MeshPhysicalMaterial({ color: 0x06130c, roughness: 0.03, transparent: true, opacity: 0.16, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 5, depthWrite: false }));
  glass.position.z = -0.07;
  head.add(glass);
  return { body, head, iris, fins };
}

function realOrb() {
  const root = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.23, 64, 48), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, transmission: 1, thickness: 0.35, ior: 1.42, attenuationColor: new THREE.Color(0x7dffb0), attenuationDistance: 0.5, clearcoat: 1, envMapIntensity: 1.6 }));
  // Camın içinde canlı bir filiz: altın açıyla dizilen yapraklar
  const bud = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10).scale(0.3, 1, 0.12), new THREE.MeshStandardMaterial({ color: 0x1f9a4e, emissive: COLORS.real, emissiveIntensity: 0.3, roughness: 0.5 }), 26);
  const d = new THREE.Object3D();
  for (let i = 0; i < 26; i++) {
    const t = i / 25, a = i * 2.39996;
    d.position.set(Math.cos(a) * 0.075 * (1 - t), -0.07 + t * 0.15, Math.sin(a) * 0.075 * (1 - t));
    d.rotation.set(0, -a + Math.PI / 2, 0);
    d.rotateX(0.95 * (1 - t));
    d.scale.setScalar(0.03 + 0.032 * (1 - t));
    d.updateMatrix();
    bud.setMatrixAt(i, d.matrix);
  }
  root.add(glass, bud);
  return { root, step: (time) => { bud.rotation.y = time * 0.35; } };
}
function fakeOrb() {
  const root = new THREE.Group(), cells = [], n = 6, size = 0.066;
  for (let x = -n; x <= n; x++) for (let y = -n; y <= n; y++) for (let z = -n; z <= n; z++) {
    const r = Math.hypot(x, y, z) * size * 0.62;
    if (r < 0.235 && r > 0.18) cells.push([x, y, z]);
  }
  const step = size * 0.62, cubes = new THREE.InstancedMesh(new THREE.BoxGeometry(step * 0.9, step * 0.9, step * 0.9), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0.35, clearcoat: 0.6, emissive: COLORS.fake, emissiveIntensity: 0.12 }), cells.length);
  const d = new THREE.Object3D(), c = new THREE.Color();
  cells.forEach(([x, y], i) => cubes.setColorAt(i, c.setHSL(0.11 + (x + y) * 0.004, 0.8, 0.34 + ((i * 37) % 17) / 60)));
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(COLORS.fake).multiplyScalar(0.9) }));
  root.add(cubes, core);
  return { root, step: (time) => {
    // Taklit kusursuz değildir: bazı pikseller yerinden kayıp döner.
    cells.forEach(([x, y, z], i) => {
      const slip = Math.max(0, Math.sin(time * 1.3 + i * 12.9898) - 0.9) * 4.5;
      d.position.set(x, y, z).multiplyScalar(step * (1 + slip));
      d.scale.setScalar(1 - slip * 0.5);
      d.updateMatrix();
      cubes.setMatrixAt(i, d.matrix);
    });
    cubes.instanceMatrix.needsUpdate = true;
    root.rotation.y = -time * 0.3;
  } };
}

/* Seçim yapılınca onPick, sahne kapanınca onDone çağrılır. */
export function createIntro(section, { onPick, onDone }) {
  const canvas = section.querySelector("canvas"), buttons = { real: section.querySelector("[data-pick=real]"), fake: section.querySelector("[data-pick=fake]") };
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(33, 1, 0.05, 40);
  scene.background = new THREE.Color(0x020704);
  scene.fog = new THREE.Fog(0x020704, 6, 14);
  const pmrem = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, 0.04).texture;
  scene.environmentIntensity = 0;
  room.dispose();
  pmrem.dispose();

  const mat = materials(), figure = build(mat);
  scene.add(figure.body);
  const key = new THREE.SpotLight(0xf2fff6, 0, 14, 0.5, 0.75, 1.4);
  key.position.set(-2.1, 5, 4.2);
  key.target.position.set(0, 0.8, 0.3);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.015;
  key.shadow.radius = 5;
  const rims = [[-3.2, 2.4, -2.6, 0x46ff96], [3.2, 2.6, -2.6, 0xffd48a]].map(([x, y, z, color]) => {
    const light = new THREE.SpotLight(color, 0, 12, 0.7, 0.8, 1.3);
    light.position.set(x, y, z);
    light.target.position.set(0, 1.2, 0);
    scene.add(light, light.target);
    return light;
  });
  scene.add(key, key.target);

  const sides = {};
  for (const [name, side, orb] of [["real", -1, realOrb()], ["fake", 1, fakeOrb()]]) {
    const arm = new THREE.Group(), shoulder = new THREE.Vector3(side * 0.98, 0.86, 0.02), elbow = new THREE.Vector3(side * 1.36, 0.12, 0.3), wrist = new THREE.Vector3(side * 1.12, 0.32, 1.12);
    arm.position.copy(shoulder);
    figure.body.add(arm);
    const at = (v) => v.clone().sub(shoulder);
    mesh(new THREE.SphereGeometry(0.2, 40, 28), mat.dark, arm);
    mesh(new THREE.TorusGeometry(0.2, 0.018, 12, 60).rotateY(Math.PI / 2), mat.brass, arm);
    limb(mat, at(shoulder), at(elbow), 0.165, 0.125, arm);
    mesh(new THREE.SphereGeometry(0.135, 32, 24), mat.dark, arm, ...at(elbow));
    limb(mat, at(elbow), at(wrist), 0.135, 0.095, arm);
    const palm = hand(mat, side);
    palm.root.position.copy(at(wrist)).add(new THREE.Vector3(-side * 0.02, 0.02, 0.07));
    palm.root.rotation.set(0.5, -side * 0.5, -side * 0.16);
    palm.root.scale.setScalar(1.08);
    arm.add(palm.root);
    orb.root.position.set(0, 0.42, 0.36);
    palm.root.add(orb.root);
    const glow = new THREE.PointLight(COLORS[name], 0, 3, 1.7);
    orb.root.add(glow);
    sides[name] = { side, arm, palm, orb, glow, lift: 0, world: new THREE.Vector3(), screen: new THREE.Vector3() };
  }

  // Işıkta asılı toz
  const dust = new Float32Array(420 * 3);
  for (let i = 0; i < 420; i++) dust.set([(Math.random() - 0.5) * 9, Math.random() * 5 - 1.2, Math.random() * 7 - 3], i * 3);
  const motes = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(dust, 3)), new THREE.PointsMaterial({ color: 0x9fe8bb, size: 0.012, transparent: true, opacity: 0.5, depthWrite: false }));
  scene.add(motes);

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.2, 0.5, 1);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  let width = 0, height = 0, frame = 0, before = performance.now(), time = 0, hover = null, picked = null, dive = 0, closed = false;
  const home = new THREE.Vector3(), aim = new THREE.Vector3(), pointer = { x: 0, y: 0 }, drift = { x: 0, y: 0 }, ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
  const start = new THREE.Vector3(), startAim = new THREE.Vector3(), target = new THREE.Vector3();

  function resize() {
    width = innerWidth;
    height = innerHeight;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    renderer.setSize(width, height, false);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(width, height);
    const fit = Math.max(1, 0.74 / camera.aspect); // dar ekranda iki el de görünsün
    home.set(0, 2.35 + (fit - 1) * 0.5, 8 * fit);
    aim.set(0, camera.aspect < 0.8 ? 0.75 : 1.0, 0.2);
    scene.fog.near = 7.5 * fit;
    scene.fog.far = 14 * fit;
  }
  function locate(entry) {
    entry.orb.root.getWorldPosition(entry.world);
    entry.screen.copy(entry.world).project(camera);
    return { x: (entry.screen.x * 0.5 + 0.5) * width, y: (0.5 - entry.screen.y * 0.5) * height };
  }
  function pick(name) {
    if (picked || closed) return;
    picked = name;
    section.classList.add("picked");
    start.copy(camera.position);
    startAim.copy(aim);
  }
  function close() {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(frame);
    removeEventListener("resize", resize);
    removeEventListener("pointermove", move);
    scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); });
    scene.environment.dispose();
    composer.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    onDone();
  }
  function hit(event) {
    mouse.set((event.clientX / width) * 2 - 1, 1 - (event.clientY / height) * 2);
    ray.setFromCamera(mouse, camera);
    return Object.keys(sides).find((name) => ray.ray.distanceToPoint(sides[name].world) < 0.42) ?? null;
  }
  function move(event) {
    pointer.x = event.clientX / width - 0.5;
    pointer.y = event.clientY / height - 0.5;
    if (picked) return;
    hover = event.target.dataset?.pick ?? hit(event);
    canvas.style.cursor = hover ? "pointer" : "";
  }

  let announced = false;
  function tick(now) {
    const dt = Math.min(0.05, (now - before) / 1000), ease = 1 - Math.exp(-dt * 5);
    before = now;
    time += dt;
    const arrive = clamp(time / ARRIVE), light = smooth(0.1, 0.75, arrive);
    drift.x += (pointer.x - drift.x) * ease * 0.6;
    drift.y += (pointer.y - drift.y) * ease * 0.6;
    if (picked) dive += dt / DIVE;

    scene.environmentIntensity = light * 0.2;
    key.intensity = light * 17;
    rims.forEach((l) => { l.intensity = light * 16; });
    const focus = picked ?? hover, look = focus ? sides[focus].side * 0.42 : drift.x * 0.7;
    figure.head.rotation.y += (look - figure.head.rotation.y) * ease * 0.7;
    figure.head.rotation.x += ((focus ? 0.3 : 0.1 + drift.y * 0.35) - figure.head.rotation.x) * ease * 0.7;
    figure.body.position.y = Math.sin(time * 0.9) * 0.012;
    const blink = 1 - Math.exp(-(((time % 6.3) - 5.9) ** 2) * 160);
    const open = smooth(0.4, 0.8, arrive) * (focus ? 0.86 : 0.56) * blink;
    figure.iris.uniforms.uOpen.value += (open - figure.iris.uniforms.uOpen.value) * Math.min(1, ease * 2.4);
    figure.iris.uniforms.uTime.value = time;
    const fan = outCubic(smooth(0.25, 1, arrive));
    figure.fins.forEach((fin, i) => { fin.rotation.z = fin.userData.angle * fan * (1 + Math.sin(time * 0.6 + i) * 0.008); });

    for (const [name, entry] of Object.entries(sides)) {
      const want = picked ? (picked === name ? 1 : -1.6) : hover === name ? 0.6 : 0;
      entry.lift += (want - entry.lift) * ease * 0.6;
      const rise = outCubic(smooth(0.3, 1, arrive));
      entry.arm.rotation.x = (1 - rise) * 0.85 - entry.lift * 0.09 + Math.sin(time * 0.9 + entry.side) * 0.008;
      entry.palm.fingers.forEach((f, i) => f.traverse((o) => {
        if (o.userData.curl) o.rotation.x = -o.userData.curl * (1.55 - rise * 0.55 - Math.max(0, entry.lift) * 0.3 + Math.sin(time * 1.1 + i * 0.8) * 0.035);
      }));
      entry.orb.root.position.y = 0.4 + Math.sin(time * 1.4 + entry.side) * 0.018 + Math.max(0, entry.lift) * 0.06;
      entry.orb.root.scale.setScalar(Math.max(0.001, smooth(0.55, 0.95, arrive) * (1 + Math.max(0, entry.lift) * 0.12)));
      entry.orb.step(time);
      entry.glow.intensity = smooth(0.6, 1, arrive) * clamp(0.2 + entry.lift * 0.2, 0, 0.5);
    }
    motes.rotation.y = time * 0.012;

    figure.body.updateWorldMatrix(true, true);
    if (picked) {
      const entry = sides[picked], t = clamp(dive), k = t * t * (3 - 2 * t);
      entry.orb.root.getWorldPosition(target);
      camera.position.lerpVectors(start, target, k * 0.97);
      camera.lookAt(startAim.clone().lerp(target, smooth(0, 0.55, t)));
      const spot = locate(entry), hole = smooth(0.52, 1, t);
      if (hole > 0) {
        section.style.setProperty("--x", `${spot.x}px`);
        section.style.setProperty("--y", `${spot.y}px`);
        section.style.setProperty("--r", `${hole * hole * Math.hypot(width, height) * 1.15}px`);
        if (!announced) { announced = true; onPick(picked, spot); }
      }
    } else {
      camera.position.set(home.x + drift.x * 0.75, home.y - drift.y * 0.35, home.z + (1 - outCubic(arrive)) * 1.6);
      camera.lookAt(aim);
      camera.updateMatrixWorld();
      for (const [name, entry] of Object.entries(sides)) {
        const spot = locate(entry);
        // Geniş ekranda etiket kürenin dış yanında, darda elin altında durur.
        const unit = height / (2 * Math.tan((camera.fov * Math.PI) / 360) * (home.z - 1.4)), wide = width > 760;
        const x = spot.x + (wide ? entry.side * unit * 0.5 : 0), y = spot.y + (wide ? 0 : unit * 0.72);
        buttons[name].style.transform = `translate(${wide ? (entry.side < 0 ? -100 : 0) : -50}%, -50%) translate(${x}px, ${y}px)`;
      }
      section.classList.toggle("ready", arrive > 0.8);
    }
    composer.render(dt);
    if (dive >= 1.02) close();
    else frame = requestAnimationFrame(tick);
  }

  for (const [name, button] of Object.entries(buttons)) {
    button.addEventListener("click", () => pick(name));
    button.addEventListener("focus", () => { hover = name; });
    button.addEventListener("blur", () => { hover = null; });
  }
  canvas.addEventListener("click", (event) => { const name = hit(event); if (name) pick(name); });
  canvas.addEventListener("webglcontextlost", close);
  addEventListener("resize", resize);
  addEventListener("pointermove", move);
  resize();
  frame = requestAnimationFrame(tick);
  return { close };
}
