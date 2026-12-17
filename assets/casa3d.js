// Casa 3D interativa do topo do site da REST.
// Maquete em corte: paredes internas cortadas a meia altura para ver dentro.
// Cada cômodo é um tipo de serviço. Passar o mouse/tocar destaca o cômodo
// e mostra o cartão com os serviços e o botão de WhatsApp.
import * as THREE from 'three';

const WA = 'https://wa.me/5515997148558?text=';

const ROOMS = [
  { id: 'banheiro', nome: 'Banheiro', cat: 'Hidráulica', servico: 'hidráulica',
    itens: ['Vazamentos e chuveiro', "Limpeza de caixa d'água", 'Vaso, descarga e torneiras'],
    center: [-2, -1.5], pin: [-1.5, 2.35, -1.9] },
  { id: 'quarto', nome: 'Quarto', cat: 'Pintura e drywall', servico: 'pintura e drywall',
    itens: ['Pintura de paredes e tetos', 'Drywall, sancas e forros', 'Paredes internas e externas'],
    center: [2, -1.5], pin: [2.2, 2.95, -2.6] },
  { id: 'sala', nome: 'Sala', cat: 'Elétrica', servico: 'elétrica',
    itens: ['Tomadas e interruptores', 'Luminárias e ventiladores', 'Disjuntores e quadro'],
    center: [2, 1.5], pin: [2.4, 1.5, 1.7] },
  { id: 'cozinha', nome: 'Cozinha', cat: 'Reparos e alvenaria', servico: 'reparos e alvenaria',
    itens: ['Alvenaria e reboco', 'Calhas e rufos', 'Portas, fechaduras e montagem'],
    center: [-2, 1.5], pin: [-2.6, 2.6, 1.6] },
];

const ICONS = {
  banheiro: '<path d="M12 22a7 7 0 0 0 7-7c0-4-7-13-7-13S5 11 5 15a7 7 0 0 0 7 7Z"/>',
  quarto: '<rect x="3" y="3" width="14" height="6" rx="2"/><path d="M17 6h3v6h-8v3"/><rect x="10" y="15" width="4" height="7" rx="1"/>',
  sala: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8Z"/>',
  cozinha: '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 9h18M3 15h18M9 4v5M15 9v6M9 15v5"/>',
};

const COR = {
  slab: 0x111a2c, slabTop: 0x18233a, wall: 0xeef1f5, cut: 0x0b1a33,
  orange: 0xff7a00, navy: 0x13254a, white: 0xf7f8fa, wood: 0xb5835a, woodDark: 0x8a5d3b,
  tileBath: 0xc9dbe9, tileKitchen: 0xe3d6c3, steel: 0xaab4c3, glass: 0x9fd4ff,
};

function init() {
  const wrap = document.querySelector('.casa3d');
  if (!wrap) return;
  const canvas = wrap.querySelector('canvas');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = matchMedia('(max-width: 767px)').matches;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) {
    wrap.classList.add('is-fallback');
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !mobile;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  const camDir = new THREE.Vector3(1, 1.05, 1.3).normalize();

  // Luzes: céu frio + sol + contraluz laranja
  scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x1a2238, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(6, 11, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
  sun.shadow.bias = -0.0002;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0xff8a2a, 0.6);
  rim.position.set(-7, 4, -6);
  scene.add(rim);

  const house = new THREE.Group();
  scene.add(house);

  // ---------- helpers ----------
  const mats = new Map();
  function mat(color, extra) {
    const key = color + JSON.stringify(extra || {});
    if (!extra && mats.has(key)) return mats.get(key);
    const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.75, metalness: 0.05 }, extra || {}));
    if (!extra) mats.set(key, m);
    return m;
  }
  const roomMeshes = {};
  function add(mesh, room) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (room) { mesh.userData.room = room; (roomMeshes[room] = roomMeshes[room] || []).push(mesh); }
    house.add(mesh);
    return mesh;
  }
  // caixa posicionada pela base (y = chão do objeto)
  function box(w, h, d, x, y, z, m, room) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof m === 'number' ? mat(m) : m);
    mesh.position.set(x, y + h / 2, z);
    return add(mesh, room);
  }
  function cyl(r, h, x, y, z, m, room, seg) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg || 16), typeof m === 'number' ? mat(m) : m);
    mesh.position.set(x, y + h / 2, z);
    return add(mesh, room);
  }
  function beam(a, b, t, m) {
    const p1 = new THREE.Vector3(...a), p2 = new THREE.Vector3(...b);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(t, t, p1.distanceTo(p2) + t), m);
    mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
    mesh.lookAt(p2);
    mesh.castShadow = true;
    return mesh;
  }

  // ---------- estrutura ----------
  const H = 2.6, HC = 1.15, T = 0.14; // pé-direito, altura do corte, espessura
  box(8.7, 0.32, 6.7, 0, -0.36, 0, mat(COR.slab, { roughness: 1, metalness: 0 }));
  box(8.5, 0.03, 6.5, 0, -0.035, 0, mat(COR.slabTop, { roughness: 1, metalness: 0 }));

  // pisos dos cômodos (são eles que acendem no destaque)
  const floorMats = {}, outlineMats = {};
  const floors = { banheiro: COR.tileBath, quarto: COR.wood, sala: COR.wood, cozinha: COR.tileKitchen };
  ROOMS.forEach((r) => {
    floorMats[r.id] = mat(floors[r.id], { emissive: new THREE.Color(COR.orange), emissiveIntensity: 0 });
    box(4 - T, 0.04, 3 - T, r.center[0], 0, r.center[1], floorMats[r.id], r.id);
    // contorno laranja do cômodo destacado (some quando não está ativo)
    const om = new THREE.MeshBasicMaterial({ color: COR.orange, transparent: true, opacity: 0, depthWrite: false });
    const w = 4 - T - 0.12, d = 3 - T - 0.12, s = 0.07, [cx, cz] = r.center;
    [[w, s, cx, cz - d / 2], [w, s, cx, cz + d / 2], [s, d, cx - w / 2, cz], [s, d, cx + w / 2, cz]].forEach(([bw, bd, x, z]) => {
      const e = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.012, bd), om);
      e.position.set(x, 0.046, z);
      e.raycast = () => {};
      house.add(e);
    });
    outlineMats[r.id] = om;
  });

  // paredes externas inteiras: fundo e esquerda
  const wallM = mat(COR.wall);
  box(8, H, T, 0, 0, -3 + T / 2, wallM);
  box(T, H, 6, -4 + T / 2, 0, 0, wallM);
  // paredes cortadas (corte de maquete com tampa escura)
  function cutWall(w, d, x, z) {
    box(w, HC, d, x, 0, z, wallM);
    box(w + 0.001, 0.03, d + 0.001, x, HC, z, COR.cut);
  }
  // divisória x=0 (com vão de porta entre z 0.4 e 1.3)
  cutWall(T, 2.6, 0, -1.7);
  cutWall(T, 1.7, 0, 2.15);
  // divisória z=0 (com vãos)
  cutWall(2.6, T, -2.7, 0);
  cutWall(2.4, T, 2.6, 0);
  // muretas frontal e direita baixas, só para fechar a planta
  cutWall(8, T, 0, 3 - T / 2);
  cutWall(T, 6, 4 - T / 2, 0);
  // abre a porta de entrada na mureta frontal
  // (não precisa: a mureta já está cortada abaixo do olhar)

  // janela iluminada no fundo do quarto (4 vidros, como no logo)
  const winGlow = mat(0xffe2a8, { emissive: new THREE.Color(0xffc56b), emissiveIntensity: 1.2, roughness: 0.3 });
  box(1.0, 1.0, 0.06, 3.3, 1.1, -3 + T + 0.01, COR.navy, 'quarto');
  [[-0.22, 0.22], [0.22, 0.22], [-0.22, -0.22], [0.22, -0.22]].forEach(([dx, dy]) => {
    box(0.38, 0.38, 0.02, 3.3 + dx, 1.41 + dy, -3 + T + 0.05, winGlow, 'quarto');
  });

  // ---------- banheiro (hidráulica) ----------
  box(1.0, 0.08, 1.0, -3.4, 0.04, -2.4, COR.white, 'banheiro');
  const glassM = mat(COR.glass, { transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.2 });
  const g1 = box(0.03, 1.9, 1.0, -2.9, 0.1, -2.4, glassM, 'banheiro'); g1.castShadow = false;
  const g2 = box(1.0, 1.9, 0.03, -3.4, 0.1, -1.9, glassM, 'banheiro'); g2.castShadow = false;
  cyl(0.025, 0.5, -3.4, 1.7, -2.86, COR.steel, 'banheiro');
  const showerHead = cyl(0.13, 0.04, -3.4, 2.15, -2.6, COR.steel, 'banheiro', 24);
  box(0.04, 0.04, 0.3, -3.4, 2.15, -2.74, COR.steel, 'banheiro');
  // vaso
  box(0.42, 0.4, 0.5, -1.85, 0.04, -2.5, COR.white, 'banheiro');
  box(0.46, 0.5, 0.18, -1.85, 0.3, -2.8, COR.white, 'banheiro');
  // pia com gabinete + espelho
  box(0.8, 0.8, 0.46, -0.75, 0.04, -2.7, COR.navy, 'banheiro');
  box(0.84, 0.06, 0.5, -0.75, 0.84, -2.7, COR.white, 'banheiro');
  cyl(0.02, 0.22, -0.75, 0.9, -2.85, COR.steel, 'banheiro');
  box(0.7, 0.8, 0.03, -0.75, 1.25, -3 + T + 0.02, mat(0xbfe2ff, { roughness: 0.1, metalness: 0.6 }), 'banheiro');

  // água do chuveiro
  const N = mobile ? 50 : 90;
  const waterPos = new Float32Array(N * 3);
  const waterSpd = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.random() * 0.11;
    waterPos[i * 3] = -3.4 + Math.cos(a) * r;
    waterPos[i * 3 + 1] = 0.15 + Math.random() * 1.95;
    waterPos[i * 3 + 2] = -2.6 + Math.sin(a) * r;
    waterSpd[i] = 2.2 + Math.random() * 1.2;
  }
  const waterGeo = new THREE.BufferGeometry();
  waterGeo.setAttribute('position', new THREE.BufferAttribute(waterPos, 3));
  const water = new THREE.Points(waterGeo, new THREE.PointsMaterial({ color: 0xaee0ff, size: 0.035, transparent: true, opacity: 0.85, depthWrite: false }));
  house.add(water);

  // ---------- quarto (pintura e drywall) ----------
  box(1.7, 0.3, 2.0, 1.9, 0.04, -1.9, COR.woodDark, 'quarto');
  box(1.6, 0.2, 1.9, 1.9, 0.34, -1.88, COR.white, 'quarto');
  box(1.7, 0.75, 0.1, 1.9, 0.04, -2.88, COR.navy, 'quarto');
  box(0.6, 0.12, 0.35, 1.5, 0.54, -2.6, 0xdfe7f2, 'quarto');
  box(0.6, 0.12, 0.35, 2.3, 0.54, -2.6, 0xdfe7f2, 'quarto');
  box(1.3, 0.06, 1.2, 1.9, 0.54, -1.4, mat(COR.orange, { roughness: 0.9 }), 'quarto');
  // sanca de gesso no alto da parede, com fita de LED
  const WZ = -3 + T;
  box(3.8, 0.14, 0.42, 2.0, 2.3, WZ + 0.21, COR.white, 'quarto');
  box(3.7, 0.02, 0.03, 2.0, 2.28, WZ + 0.4, mat(0xffe2a8, { emissive: new THREE.Color(0xffc56b), emissiveIntensity: 1.4 }), 'quarto');
  // parede sendo pintada: faixa já pintada + rolo trabalhando
  box(0.85, 2.2, 0.01, 0.58, 0.05, WZ + 0.006, mat(0xf2a65a, { roughness: 0.9 }), 'quarto');
  const roller = new THREE.Group();
  const rolo = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.34, 16), mat(0xe8873a, { roughness: 1 }));
  rolo.rotation.z = Math.PI / 2;
  roller.add(rolo);
  const cabo = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.5, 0.02), mat(COR.steel));
  cabo.position.set(0, -0.28, 0.06);
  cabo.rotation.x = 0.25;
  roller.add(cabo);
  roller.position.set(1.12, 1.2, WZ + 0.08);
  roller.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.userData.room = 'quarto'; roomMeshes.quarto.push(o); } });
  house.add(roller);
  // lata de tinta e escada
  cyl(0.14, 0.22, 0.45, 0.04, -2.35, COR.white, 'quarto');
  cyl(0.14, 0.02, 0.45, 0.26, -2.35, mat(0xf2a65a), 'quarto');
  [[-0.2, 0.22], [0.2, 0.22], [-0.2, -0.22], [0.2, -0.22]].forEach(([dx, tz]) => {
    const leg = add(beam([0.9 + dx, 0.04, -1.55 + tz * 1.6], [0.9 + dx, 1.45, -1.55], 0.04, mat(COR.steel)), 'quarto');
    leg.receiveShadow = true;
  });
  [0.45, 0.85, 1.2].forEach((y) => box(0.44, 0.03, 0.16, 0.9, y, -1.55 + 0.35 * (1 - y / 1.45) + 0.02, COR.steel, 'quarto'));

  // ---------- caixa d'água em cima do banheiro ----------
  box(1.25, 0.08, 1.25, -3.38, H, -2.37, COR.cut, 'banheiro');
  const tankM = mat(0x2f6db5, { roughness: 0.55 });
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.52, 0.62, 28), tankM);
  tank.position.set(-3.38, H + 0.08 + 0.31, -2.37);
  add(tank, 'banheiro');
  cyl(0.47, 0.07, -3.38, H + 0.7, -2.37, mat(0x1f5fb0, { roughness: 0.6 }), 'banheiro', 28);

  // ---------- calha e rufo no alto da parede do fundo ----------
  box(8.2, 0.1, 0.2, 0, H - 0.02, -3.1, mat(COR.steel, { metalness: 0.6, roughness: 0.35 }));
  box(T + 0.06, 0.05, 6.1, -4 + T / 2, H, 0, mat(COR.steel, { metalness: 0.6, roughness: 0.35 }));
  cyl(0.05, H, 3.95, 0, -3.1, mat(COR.steel, { metalness: 0.6, roughness: 0.35 }));

  // ---------- sala (elétrica) ----------
  box(2.6, 0.02, 1.7, 2.2, 0.04, 1.6, mat(0x2a3f6b, { roughness: 0.95 }), 'sala');
  // sofá virado para a TV
  box(0.85, 0.4, 2.0, 3.35, 0.04, 1.5, COR.navy, 'sala');
  box(0.22, 0.5, 2.0, 3.7, 0.44, 1.5, COR.navy, 'sala');
  box(0.85, 0.25, 0.2, 3.35, 0.44, 0.6, COR.navy, 'sala');
  box(0.85, 0.25, 0.2, 3.35, 0.44, 2.4, COR.navy, 'sala');
  box(0.3, 0.3, 0.12, 3.5, 0.5, 1.2, mat(COR.orange, { roughness: 0.9 }), 'sala');
  // rack + TV encostados na divisória
  box(0.4, 0.45, 1.5, 0.35, 0.04, 1.55, COR.woodDark, 'sala');
  box(0.06, 0.62, 1.15, 0.3, 0.6, 1.55, mat(0x0a0f1a, { roughness: 0.2, metalness: 0.4 }), 'sala');
  // mesa de centro
  box(0.6, 0.3, 0.9, 2.2, 0.04, 1.5, COR.wood, 'sala');
  // luminária de chão acesa
  cyl(0.15, 0.03, 3.5, 0.04, 2.75, COR.steel, 'sala');
  cyl(0.02, 1.5, 3.5, 0.07, 2.75, COR.steel, 'sala');
  const shadeM = mat(0xffe0b0, { emissive: new THREE.Color(0xffa94d), emissiveIntensity: 1.6 });
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 0.28, 20, 1, true), shadeM);
  shade.position.set(3.5, 1.65, 2.75);
  add(shade, 'sala');
  const lampLight = new THREE.PointLight(0xffb067, 4, 4, 1.6);
  lampLight.position.set(3.5, 1.55, 2.75);
  house.add(lampLight);
  // quadro de disjuntores na divisória (lado da sala)
  box(0.04, 0.5, 0.38, 0.09, 0.55, 2.55, COR.white, 'sala');
  box(0.01, 0.08, 0.3, 0.115, 0.85, 2.55, mat(COR.orange, { emissive: new THREE.Color(COR.orange), emissiveIntensity: 0.6 }), 'sala');
  for (let i = 0; i < 4; i++) box(0.02, 0.12, 0.05, 0.115, 0.62, 2.43 + i * 0.08, COR.navy, 'sala');

  // ---------- cozinha (reparos) ----------
  box(0.62, 0.86, 2.3, -3.62, 0.04, 1.75, COR.navy, 'cozinha');
  box(0.66, 0.05, 2.34, -3.62, 0.9, 1.75, 0xd9dde4, 'cozinha');
  box(0.42, 0.02, 0.5, -3.62, 0.94, 1.4, mat(0x7c8796, { metalness: 0.7, roughness: 0.3 }), 'cozinha');
  cyl(0.02, 0.3, -3.85, 0.95, 1.4, COR.steel, 'cozinha');
  box(0.2, 0.02, 0.02, -3.75, 1.24, 1.4, COR.steel, 'cozinha');
  // armários altos na parede (o "montei pra você")
  box(0.36, 0.6, 2.1, -3.75, 1.5, 1.75, COR.wood, 'cozinha');
  for (let i = 0; i < 3; i++) box(0.02, 0.56, 0.02, -3.56, 1.52, 1.05 + i * 0.7, COR.woodDark, 'cozinha');
  // prateleira com potes
  box(0.28, 0.04, 1.0, -3.78, 2.25, 1.6, COR.woodDark, 'cozinha');
  cyl(0.06, 0.16, -3.78, 2.29, 1.3, COR.orange, 'cozinha');
  cyl(0.06, 0.12, -3.78, 2.29, 1.55, COR.white, 'cozinha');
  cyl(0.06, 0.2, -3.78, 2.29, 1.8, COR.steel, 'cozinha');
  // geladeira
  box(0.7, 1.85, 0.68, -3.6, 0.04, 0.45, COR.white, 'cozinha');
  box(0.02, 0.5, 0.04, -3.24, 1.1, 0.7, COR.steel, 'cozinha');
  // mesa com 2 banquetas
  box(0.9, 0.05, 0.9, -1.6, 0.74, 1.7, COR.wood, 'cozinha');
  cyl(0.05, 0.72, -1.6, 0.04, 1.7, COR.navy, 'cozinha');
  cyl(0.18, 0.05, -1.0, 0.5, 1.7, COR.orange, 'cozinha');
  cyl(0.03, 0.48, -1.0, 0.04, 1.7, COR.steel, 'cozinha');
  cyl(0.18, 0.05, -2.2, 0.5, 1.7, COR.orange, 'cozinha');
  cyl(0.03, 0.48, -2.2, 0.04, 1.7, COR.steel, 'cozinha');

  // ---------- telhado: só o contorno laranja, como no logo ----------
  const roof = new THREE.Group();
  const roofM = mat(COR.orange, { emissive: new THREE.Color(COR.orange), emissiveIntensity: 0.25, roughness: 0.5 });
  // só a empena do fundo, emoldurando a casa por trás (não cobre os cômodos)
  const RY = H - 0.2, RT = H + 2.3, RW = 0.26, RZ = -3.25;
  roof.add(beam([-4.6, RY, RZ], [0, RT, RZ], RW, roofM));
  roof.add(beam([0, RT, RZ], [4.6, RY, RZ], RW, roofM));
  // chaminé presa na água esquerda, como no logo
  const chim = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.1, 0.34), roofM);
  chim.position.set(-2.5, RY + (RT - RY) * (2.1 / 4.6) + 0.35, RZ);
  roof.add(chim);
  house.add(roof);

  // sombra suave no "chão"
  const sc = document.createElement('canvas'); sc.width = sc.height = 128;
  const sx = sc.getContext('2d');
  const gr = sx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  sx.fillStyle = gr; sx.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(14, 11), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.6;
  house.add(shadow);

  // ---------- interface: pinos + cartão ----------
  const pinsBox = wrap.querySelector('.casa3d__pins');
  const card = wrap.querySelector('.casa3d__card');
  const resetBtn = wrap.querySelector('.casa3d__reset');
  const pins = {};
  ROOMS.forEach((r) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pin3d';
    b.dataset.room = r.id;
    b.setAttribute('aria-label', r.nome + ': ' + r.cat);
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[r.id] + '</svg><span>' + r.cat + '</span>';
    b.addEventListener('click', () => select(r.id, true));
    b.addEventListener('mouseenter', () => { hoverRoom = r.id; });
    b.addEventListener('mouseleave', () => { hoverRoom = null; });
    pinsBox.appendChild(b);
    pins[r.id] = b;
  });

  function fillCard(r) {
    card.querySelector('.casa3d__room').textContent = r.nome;
    card.querySelector('h3').textContent = r.cat;
    card.querySelector('ul').innerHTML = r.itens.map((t) => '<li>' + t + '</li>').join('');
    card.querySelector('a').href = WA + encodeURIComponent('Olá, Claudio! Vim pelo site da REST e gostaria de um orçamento de ' + r.servico + '.');
  }

  let active = 'banheiro', hoverRoom = null, focused = null, touring = !reduce;
  function select(id, user) {
    active = id;
    const r = ROOMS.find((x) => x.id === id);
    fillCard(r);
    card.classList.remove('is-swap'); void card.offsetWidth; card.classList.add('is-swap');
    if (user) {
      touring = false;
      focused = id;
      resetBtn.hidden = false;
      wrap.classList.add('is-used');
    }
  }
  resetBtn.addEventListener('click', () => { focused = null; resetBtn.hidden = true; });
  wrap.addEventListener('keydown', (e) => { if (e.key === 'Escape') { focused = null; resetBtn.hidden = true; } });
  select('banheiro', false);

  // tour automático até a pessoa interagir
  let tourIdx = 0;
  const tourTimer = setInterval(() => {
    if (!touring) return clearInterval(tourTimer);
    tourIdx = (tourIdx + 1) % ROOMS.length;
    select(ROOMS[tourIdx].id, false);
  }, 3800);

  // ---------- mouse / toque na cena ----------
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const allMeshes = Object.values(roomMeshes).flat();
  let pointer = { x: 0, y: 0 }, pointerLerp = { x: 0, y: 0 };
  function pick(e) {
    const rect = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(allMeshes, false)[0];
    return hit ? hit.object.userData.room : null;
  }
  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    if (e.pointerType === 'mouse') {
      hoverRoom = pick(e);
      canvas.style.cursor = hoverRoom ? 'pointer' : '';
    }
  });
  canvas.addEventListener('pointerleave', () => { hoverRoom = null; pointer.x = pointer.y = 0; });
  let downAt = null;
  canvas.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', (e) => {
    if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 8) return;
    const id = pick(e);
    if (id) select(id, true);
  });

  // ---------- tamanho / câmera ----------
  const target = new THREE.Vector3(0, 0.9, 0), targetGoal = new THREE.Vector3();
  let baseDist = 20, dist = 20;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // no computador o cartão fica no canto esquerdo: empurra a casa para a direita
    if (w >= 600 && matchMedia('(min-width: 900px)').matches) camera.setViewOffset(w, h, -w * 0.04, h * 0.03, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    // casa cabe na largura em telas estreitas
    baseDist = (w < 600 ? 17 : 21.5) * Math.max(1, 1.15 / camera.aspect);
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  // ---------- loop ----------
  const clock = new THREE.Clock();
  let running = false, started = performance.now();
  const tmp = new THREE.Vector3();
  const anchors = Object.fromEntries(ROOMS.map((r) => [r.id, new THREE.Vector3(...r.pin)]));
  const ease = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

  function frame() {
    if (!running) return;
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const intro = reduce ? 1 : ease((performance.now() - started) / 1600);

    // entrada: casa sobe, telhado desce
    house.position.y = (1 - intro) * -1.2;
    roof.position.y = (1 - intro) * 3;
    roofM.opacity = 1;

    // giro suave + mouse + rolagem
    const scrollK = Math.min(1, Math.max(0, window.scrollY / (wrap.offsetHeight || 1)));
    pointerLerp.x += (pointer.x - pointerLerp.x) * 0.05;
    pointerLerp.y += (pointer.y - pointerLerp.y) * 0.05;
    const idle = reduce ? 0 : Math.sin(t * 0.25) * 0.14;
    house.rotation.y = -0.12 + idle + pointerLerp.x * 0.22 + scrollK * 0.6;

    // câmera: foco no cômodo escolhido
    const f = focused && ROOMS.find((r) => r.id === focused);
    if (f) targetGoal.set(f.center[0] * 0.75, 0.7, f.center[1] * 0.75); else targetGoal.set(0, 0.9, 0);
    targetGoal.applyAxisAngle(new THREE.Vector3(0, 1, 0), house.rotation.y);
    target.lerp(targetGoal, 0.06);
    const goalDist = baseDist * (f ? 0.82 : 1);
    dist += (goalDist - dist) * 0.06;
    camera.position.copy(camDir).multiplyScalar(dist).add(target);
    camera.position.y += pointerLerp.y * -0.6;
    camera.lookAt(target);

    // destaque do cômodo
    const lit = hoverRoom || active;
    ROOMS.forEach((r) => {
      const m = floorMats[r.id];
      const on = r.id === lit;
      m.emissiveIntensity += ((on ? 0.12 : 0) - m.emissiveIntensity) * 0.12;
      const o = outlineMats[r.id];
      o.opacity += ((on ? 0.95 : 0) - o.opacity) * 0.12;
      pins[r.id].classList.toggle('is-active', r.id === lit);
    });

    // água caindo
    if (!reduce) {
      for (let i = 0; i < N; i++) {
        waterPos[i * 3 + 1] -= waterSpd[i] * dt;
        if (waterPos[i * 3 + 1] < 0.14) waterPos[i * 3 + 1] = 2.1;
      }
      waterGeo.attributes.position.needsUpdate = true;
    }
    // rolo pintando a parede
    if (!reduce) roller.position.y = 1.2 + Math.sin(t * 1.4) * 0.6;
    lampLight.intensity = 4 + Math.sin(t * 2.3) * 0.15;

    renderer.render(scene, camera);

    // pinos HTML seguem os cômodos
    house.updateMatrixWorld();
    const w = canvas.clientWidth, h = canvas.clientHeight;
    ROOMS.forEach((r) => {
      tmp.copy(anchors[r.id]).applyMatrix4(house.matrixWorld).project(camera);
      pins[r.id].style.transform = 'translate(' + ((tmp.x + 1) / 2 * w).toFixed(1) + 'px,' + ((1 - tmp.y) / 2 * h).toFixed(1) + 'px) translate(-50%,-100%)';
      pins[r.id].style.opacity = intro > 0.9 ? '' : '0';
    });
  }

  function setRunning(v) {
    if (v === running) return;
    running = v;
    if (v) { clock.getDelta(); frame(); }
  }
  new IntersectionObserver((en) => setRunning(en[0].isIntersecting && !document.hidden), { threshold: 0.05 }).observe(wrap);
  document.addEventListener('visibilitychange', () => setRunning(!document.hidden && wrap.getBoundingClientRect().bottom > 0));

  wrap.classList.add('is-ready');
}

init();
