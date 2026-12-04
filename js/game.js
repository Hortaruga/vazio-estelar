// ============================================================
//  VAZIO ESTELAR — motor do protótipo (Three.js r128)
//  Fluxo: menu (vitrine) → LOBBY (portas dos andares + mercador) → ANDAR (sala de entrada
//  → salas de combate que liberam em sequência → sala do chefe com baú) → lobby
//  A interface dos painéis (inventário, loja, baú) fica em interface.js e usa o objeto J.
// ============================================================
{
const $ = s => document.querySelector(s);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hex = n => '#' + n.toString(16).padStart(6, '0');
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TECLAS = ['Q', 'E', 'R', 'F'];
const EIXO_Y = V3(0, 1, 0);
const LOBBY_R = 17, LARG_CORREDOR = 4;
const plano2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// ---------------- ESTADO ----------------
const S = { fase: 'menu', pausa: false, andar: null, iAndar: -1, salas: [], corredores: [], salaAtiva: null, abates: 0, tempo: 0, zoom: 1, chefe: null, interativos: [], alvoInter: null, estoque: [] };
let P = null;
let inimigos = [], projeteis = [], torres = [], drops = [], fx = [], obstaculos = [], caindo = [];
const mouse = { x: 0, y: 0, mundo: V3(0, 0, 5), atirando: false };
const toque = { x: 0, z: 0, id: null, cx: 0, cy: 0, dir: V3(0, 0, -1) }; // joystick virtual
const modoToque = () => !!document.body.dataset.toque;
const teclas = {};

// ---------------- CENA ----------------
const cont = $('#jogo');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
cont.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x03050d);
scene.fog = new THREE.FogExp2(0x03050d, 0.008);
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 600);
scene.add(new THREE.HemisphereLight(0xbfd4ff, 0x2a1f40, 0.62));
const sol = new THREE.DirectionalLight(0xfff1dd, 0.62); sol.position.set(-12, 30, 18); scene.add(sol);
const luzJog = new THREE.PointLight(0x5ce1ff, .8, 12); scene.add(luzJog);
{
  const g = new THREE.BufferGeometry(), n = 2500, p = new Float32Array(n * 3), c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const v = V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(180, 300));
    p.set([v.x, v.y, v.z], i * 3);
    const t = Math.random(); c.set(t > .8 ? [1, .8, .6] : t > .6 ? [.6, .8, 1] : [1, 1, 1], i * 3);
  }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 1.1, vertexColors: true, fog: false })));
}
const planeta = new THREE.Group();
const matPlaneta = new THREE.MeshToonMaterial({ color: 0x3b2a7a, emissive: 0x150b30, fog: false });
{
  const m = new THREE.Mesh(new THREE.SphereGeometry(45, 48, 32), matPlaneta);
  const a = new THREE.Mesh(new THREE.RingGeometry(58, 80, 96), new THREE.MeshBasicMaterial({ color: 0xb67bff, transparent: true, opacity: .22, side: THREE.DoubleSide, fog: false }));
  a.rotation.x = 1.2; planeta.add(m, a); planeta.position.set(-90, -70, -170); scene.add(planeta);
}
const mira = new THREE.Mesh(new THREE.RingGeometry(.35, .5, 32), new THREE.MeshBasicMaterial({ color: 0x5ce1ff, transparent: true, opacity: .8, side: THREE.DoubleSide }));
mira.rotation.x = -Math.PI / 2; mira.visible = false; scene.add(mira);
function redimensionar() {
  const w = cont.clientWidth, h = cont.clientHeight;
  renderer.setSize(w, h); camera.aspect = w / h; camera.fov = w < h ? 68 : 50; camera.updateProjectionMatrix();
}
new ResizeObserver(redimensionar).observe(cont);

// ---------------- PEÇAS DE CENÁRIO ----------------
let mundo = null;
function novoMundo(T) {
  if (mundo) scene.remove(mundo);
  mundo = new THREE.Group(); scene.add(mundo); obstaculos = []; flutuantes.length = 0; caindo.length = 0; S.interativos = []; S.alvoInter = null; $('#interacao').hidden = true;
  scene.background.setHex(T.fundo); scene.fog.color.setHex(T.fundo); matPlaneta.color.setHex(T.planeta);
}
// contorno anime só nas peças sólidas (as de luz/brilho ficam sem)
function contornarCena(raiz) {
  raiz.traverse(o => { if (o.isMesh && o.material && o.material.isMeshBasicMaterial) o.userData.semContorno = true; });
  Modelos.contornar(raiz, .03);
}
function rotulo(txt, sub, cor = '#e6eeff', larg = 3.2) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(5,8,20,.82)'; g.beginPath(); if (g.roundRect) g.roundRect(4, 4, 504, 152, 22); else g.rect(4, 4, 504, 152); g.fill();
  g.strokeStyle = cor; g.lineWidth = 4; g.stroke();
  g.fillStyle = cor; g.textAlign = 'center'; g.font = '700 50px "Chakra Petch", sans-serif'; g.fillText(txt, 256, sub ? 70 : 96, 480);
  if (sub) { g.fillStyle = '#c9d4ee'; g.font = '500 34px Barlow, sans-serif'; g.fillText(sub, 256, 124, 480); }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  s.scale.set(larg, larg * 160 / 512, 1); return s;
}
// piso circular; a borda é feita de arcos, com aberturas onde chegam os corredores
// textura de piso em placas hexagonais (uma por tema, em cache)
const texPiso = {};
function texturaPiso(T) {
  const k = T.piso + '_' + T.linhas;
  if (texPiso[k]) return texPiso[k];
  // período da grade hexagonal (topo plano): 3R na horizontal e √3·R na vertical
  const W = 256, R = W / 3, VH = Math.sqrt(3) * R, Hc = Math.round(VH);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = Hc; const x = cv.getContext('2d');
  const base = new THREE.Color(T.piso), lin = new THREE.Color(T.linhas);
  x.fillStyle = '#' + base.clone().multiplyScalar(.55).getHexString(); x.fillRect(0, 0, W, Hc);
  const hexa = (cx, cy, rr) => { x.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; x[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.closePath(); };
  for (let col = -1; col <= 2; col++) for (let row = -1; row <= 1; row++) {
    const cx = col * 1.5 * R, cy = row * VH + (col & 1 ? VH / 2 : 0);
    hexa(cx, cy, R * .9);
    x.fillStyle = '#' + base.clone().lerp(new THREE.Color('#ffffff'), (((col + 2) * 5 + (row + 2) * 3) % 4) * .018).getHexString(); x.fill();
    x.lineWidth = 2; x.strokeStyle = '#' + lin.getHexString(); x.globalAlpha = .5; x.stroke(); x.globalAlpha = 1;
    hexa(cx, cy, R * .55); x.lineWidth = 1; x.strokeStyle = '#' + base.clone().multiplyScalar(.75).getHexString(); x.stroke();
  }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return texPiso[k] = t;
}
// arco de casca cilíndrica (parede) entre os ângulos a0..a1 (ângulo = atan2(z, x))
function cascaArco(raio, alt, a0, a1, mat, y = 0) {
  const g = new THREE.CylinderGeometry(raio, raio, alt, Math.max(4, Math.ceil((a1 - a0) * raio / 1.2)), 1, true, Math.PI / 2 - a1, a1 - a0);
  const m = new THREE.Mesh(g, mat); m.position.y = y + alt / 2; return m;
}
function tampoArco(r0, r1, a0, a1, mat, y) {
  const g = new THREE.RingGeometry(r0, r1, Math.max(4, Math.ceil((a1 - a0) * r1 / 1.2)), 1, a0, a1 - a0);
  const m = new THREE.Mesh(g, mat); m.rotation.x = Math.PI / 2; m.position.y = y; return m;
}
// sala circular estilizada: piso em placas, emblema central, mureta com friso de luz, pilares e pórticos nas saídas
function chaoCircular(c, r, T, aberturas = [], tipo = '') {
  const g = new THREE.Group(); g.position.copy(c);
  const DS = THREE.DoubleSide, corEmb = tipo === 'chefe' ? 0xff4d6d : tipo === 'elite' ? 0xffb43d : T.borda;
  const piso = new THREE.Mesh(new THREE.CylinderGeometry(r + .5, r - 1.4, 1.6, 64), Modelos.toon(hex(new THREE.Color(T.piso).multiplyScalar(.7).getHex()))); piso.position.y = -.8; g.add(piso);
  const tex = texturaPiso(T).clone(), asp = tex.image.width / tex.image.height; tex.needsUpdate = true; tex.repeat.set(r / 2.2, r / 2.2 * asp);
  const topo = new THREE.Mesh(new THREE.CircleGeometry(r + .5, 64), Modelos.toon('#ffffff', { map: tex })); topo.rotation.x = -Math.PI / 2; topo.position.y = .002; g.add(topo);
  // emblema: anéis, marcas e raios saindo do centro
  const brilho = (cor, op) => new THREE.MeshBasicMaterial({ color: cor, side: DS, transparent: op < 1, opacity: op });
  const anel = (r0, r1, cor, op, a0 = 0, al = Math.PI * 2, y = .012) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 72, 1, a0, al), brilho(cor, op)); m.rotation.x = -Math.PI / 2; m.position.y = y; g.add(m); return m; };
  anel(2.2, 2.38, corEmb, .9); anel(1.3, 1.36, corEmb, .6);
  for (let i = 0; i < 6; i++) anel(1.55, 1.95, corEmb, .45, i * Math.PI / 3 + .12, Math.PI / 3 - .24, .013);
  const rm = Math.max(4.5, r * .62); anel(rm, rm + .08, T.linhas, .9); anel(rm + .3, rm + .34, T.linhas, .5);
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, l = new THREE.Mesh(new THREE.PlaneGeometry(.06, rm - 2.6), brilho(T.linhas, .7)); l.rotation.set(-Math.PI / 2, 0, -a + Math.PI / 2); l.position.set(Math.cos(a) * (2.4 + rm) / 2, .011, Math.sin(a) * (2.4 + rm) / 2); g.add(l); }
  // aberturas para os corredores
  const meia = Math.asin(Math.min(1, (LARG_CORREDOR / 2 + .3) / r)), DP = Math.PI * 2;
  const ang = aberturas.map(a => ((a % DP) + DP) % DP).sort((a, b) => a - b), arcos = [];
  if (!ang.length) arcos.push([0, DP]);
  else ang.forEach((a, i) => { const prox = i + 1 < ang.length ? ang[i + 1] : ang[0] + DP; if (prox - a > meia * 2 + .05) arcos.push([a + meia, prox - meia]); });
  const parede = Modelos.toon(hex(new THREE.Color(T.piso).lerp(new THREE.Color('#8a93a8'), .35).getHex())), escuro = Modelos.toon(hex(new THREE.Color(T.piso).multiplyScalar(.6).getHex()));
  const luz = new THREE.MeshBasicMaterial({ color: T.borda }), H = .85;
  // TorusGeometry desenha o arco no plano XY a partir de +X; girar π/2 em X leva o ângulo a para atan2(z,x) = a
  for (const [a0, a1] of arcos) {
    g.add(cascaArco(r + .05, H, a0, a1, parede), cascaArco(r + .6, H + .1, a0, a1, escuro, -.1), tampoArco(r + .05, r + .6, a0, a1, parede, H));
    const t = new THREE.Mesh(new THREE.TorusGeometry(r + .32, .07, 6, Math.max(8, Math.ceil((a1 - a0) * r / 1.2)), a1 - a0), luz); t.rotation.set(Math.PI / 2, 0, a0); t.position.y = H + .03; g.add(t);
    const f = new THREE.Mesh(new THREE.TorusGeometry(r + .02, .05, 4, Math.max(8, Math.ceil((a1 - a0) * r / 1.2)), a1 - a0), luz); f.rotation.set(Math.PI / 2, 0, a0); f.position.y = .3; g.add(f);
    // pilares ao longo da mureta
    const n = Math.floor((a1 - a0) * r / 7.5);
    for (let i = 1; i <= n; i++) {
      const a = a0 + (a1 - a0) * i / (n + 1), px = Math.cos(a) * (r + .32), pz = Math.sin(a) * (r + .32), alto = 1.9 + ((i * 37) % 5) * .15;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(.26, .34, alto, 6), parede); col.position.set(px, alto / 2, pz); g.add(col);
      const capa = new THREE.Mesh(new THREE.CylinderGeometry(.36, .3, .18, 6), escuro); capa.position.set(px, alto + .09, pz); g.add(capa);
      const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(.2), luz); lamp.position.set(px, alto + .45, pz); g.add(lamp); giratorios.push(lamp);
      const poca = new THREE.Mesh(new THREE.CircleGeometry(1.3, 20), brilho(T.borda, .12)); poca.rotation.x = -Math.PI / 2; poca.position.set(Math.cos(a) * (r - .7), .014, Math.sin(a) * (r - .7)); g.add(poca);
    }
  }
  // pórtico em cada saída: dois pilares altos e uma viga com faixa de luz
  for (const a of ang) {
    const ex = Math.cos(a), ez = Math.sin(a), tx = -ez, tz = ex, w = LARG_CORREDOR / 2 + .55;
    for (const l of [-1, 1]) {
      const pi = new THREE.Mesh(new THREE.BoxGeometry(.6, 3.6, .6), parede); pi.position.set(ex * (r + .2) + tx * w * l, 1.8, ez * (r + .2) + tz * w * l); pi.rotation.y = -a; g.add(pi);
      const fx = new THREE.Mesh(new THREE.BoxGeometry(.64, .12, .64), luz); fx.position.set(pi.position.x, 2.9, pi.position.z); fx.rotation.y = -a; g.add(fx);
    }
    const vg = new THREE.Mesh(new THREE.BoxGeometry(.7, .55, w * 2 + .6), escuro); vg.position.set(ex * (r + .2), 3.75, ez * (r + .2)); vg.rotation.y = -a; g.add(vg);
    const vl = new THREE.Mesh(new THREE.BoxGeometry(.74, .1, w * 2 + .2), luz); vl.position.set(ex * (r + .2), 3.45, ez * (r + .2)); vl.rotation.y = -a; g.add(vl);
  }
  return g;
}
// torres e espigões ao fundo (só "atrás" das salas, para não tapar a câmera), fora das áreas andáveis
function cenarioFundo(T, salas, corredores) {
  const parede = Modelos.toon(hex(new THREE.Color(T.piso).lerp(new THREE.Color('#8a93a8'), .25).getHex())), escuro = Modelos.toon(hex(new THREE.Color(T.piso).multiplyScalar(.75).getHex()));
  const luz = new THREE.MeshBasicMaterial({ color: T.borda }), luz2 = new THREE.MeshBasicMaterial({ color: T.luz });
  const livre = (p, m) => salas.every(s => plano2(p, s.c) > s.r + m) && corredores.every(c => distSeg(p, c.a, c.b) > LARG_CORREDOR / 2 + m);
  for (const s of salas) {
    const n = Math.round(s.r * .45);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + rnd(-1.25, 1.25), d = s.r + rnd(3, 8), p = s.c.clone().add(V3(Math.cos(a) * d, 0, Math.sin(a) * d)), lg = rnd(1, 2.2);
      if (!livre(p, lg + 1.2)) continue;
      const alt = rnd(4, 13), g = new THREE.Group(); g.position.copy(p).setY(-5); g.rotation.y = rnd(0, 6.28);
      const corpo = new THREE.Mesh(new THREE.CylinderGeometry(lg * .55, lg, alt + 5, Math.random() < .5 ? 4 : 6), Math.random() < .6 ? parede : escuro); corpo.position.y = (alt + 5) / 2; g.add(corpo);
      for (let k = 0; k < 3; k++) { const f = new THREE.Mesh(new THREE.CylinderGeometry(lg * (.9 - k * .12) + .03, lg * (.9 - k * .12) + .03, .12, 6), k === 1 ? luz2 : luz); f.position.y = 5 + alt * (.3 + k * .22); g.add(f); }
      const ponta = new THREE.Mesh(new THREE.ConeGeometry(lg * .5, rnd(1.2, 3), 6), escuro); ponta.position.y = alt + 5 + .8; g.add(ponta);
      const farol = new THREE.Mesh(new THREE.SphereGeometry(.22, 8, 6), luz2); farol.position.y = alt + 5 + 2.3; g.add(farol);
      mundo.add(g);
    }
    // rochas flutuantes no vazio ao redor
    for (let i = 0; i < 3; i++) {
      const a = rnd(0, 6.28), d = s.r + rnd(2.5, 6), p = s.c.clone().add(V3(Math.cos(a) * d, rnd(-3.5, -1.5), Math.sin(a) * d));
      if (!livre(p, 1.5)) continue;
      const geo = new THREE.DodecahedronGeometry(rnd(.5, 1.3)); geo.scale(1, rnd(.5, .9), 1);
      const ro = new THREE.Mesh(geo, escuro); ro.position.copy(p); ro.rotation.set(rnd(0, 3), rnd(0, 3), 0); ro.userData.flutua = p.y; mundo.add(ro); flutuantes.push(ro);
    }
  }
}
const flutuantes = [];
function criarProp(T, pos) {
  const g = new THREE.Group(); g.position.copy(pos); g.rotation.y = rnd(0, 6.28);
  const glow = new THREE.MeshBasicMaterial({ color: T.luz });
  let r = .9;
  if (T.prop === 'caixa') {
    const a = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.2, 1.5), Modelos.toon('#5a6478')); a.position.y = .6; g.add(a);
    const b = new THREE.Mesh(new THREE.BoxGeometry(1, .9, 1), Modelos.toon('#c9802f')); b.position.set(.15, 1.65, -.1); b.rotation.y = .4; g.add(b);
    const s = new THREE.Mesh(new THREE.BoxGeometry(1.52, .12, 1.52), glow); s.position.y = .9; g.add(s); r = 1.05;
  } else if (T.prop === 'coluna') {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(.7, .85, 4, 8), Modelos.toon('#4a4f60')); c.position.y = 2; g.add(c);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(.72, .72, .2, 8), glow); b.position.y = 2.4; g.add(b); r = .9;
  } else if (T.prop === 'planta') {
    const caule = new THREE.Mesh(new THREE.CylinderGeometry(.15, .3, 1.8, 7), Modelos.toon('#2f6a3a')); caule.position.y = .9; g.add(caule);
    for (let i = 0; i < 4; i++) { const fo = new THREE.Mesh(new THREE.ConeGeometry(.3, 1.4, 5), Modelos.toon('#3f8a3a')); fo.position.set(Math.sin(i * 1.6) * .5, .6, Math.cos(i * 1.6) * .5); fo.rotation.set(Math.cos(i * 1.6) * .7, 0, -Math.sin(i * 1.6) * .7); g.add(fo); }
    const bulbo = new THREE.Mesh(new THREE.SphereGeometry(.45, 12, 10), glow); bulbo.position.y = 2; g.add(bulbo); r = .75;
  } else if (T.prop === 'cristal') {
    const m = new THREE.MeshToonMaterial({ color: T.borda, emissive: T.borda, emissiveIntensity: .35, transparent: true, opacity: .85 });
    for (let i = 0; i < 3; i++) { const geo = new THREE.OctahedronGeometry(.5); geo.scale(1, 3 - i * .7, 1); const c = new THREE.Mesh(geo, m); c.position.set((i - 1) * .45, 1.3 - i * .25, (i % 2) * .3); c.rotation.z = (i - 1) * .3; g.add(c); }
    r = 1;
  } else if (T.prop === 'casulo') {
    const geo = new THREE.SphereGeometry(.7, 14, 10); geo.scale(1, 1.5, 1);
    const ovo = new THREE.Mesh(geo, Modelos.toon('#8a3a6a')); ovo.position.y = 1; g.add(ovo);
    const n = new THREE.Mesh(new THREE.SphereGeometry(.3, 10, 8), glow); n.position.set(0, 1.1, .55); g.add(n); r = .85;
  } else {
    const m = Modelos.toon('#4a4f68');
    for (let i = 0; i < 3; i++) { const d = new THREE.Mesh(new THREE.BoxGeometry(rnd(.6, 1.3), rnd(.3, .7), rnd(.6, 1.3)), m); d.position.set(rnd(-.4, .4), .5 + i * .7, rnd(-.4, .4)); d.rotation.set(rnd(-.6, .6), rnd(0, 3), rnd(-.6, .6)); g.add(d); }
    g.userData.flutua = true; r = 1;
  }
  return { obj: g, r };
}
const giratorios = [];
function portal(cor, raio = 1.1) {
  const g = new THREE.Group();
  const anel = new THREE.Mesh(new THREE.TorusGeometry(raio, .12, 8, 40), new THREE.MeshBasicMaterial({ color: cor }));
  const disco = new THREE.Mesh(new THREE.CircleGeometry(raio, 40), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: .35, side: THREE.DoubleSide }));
  anel.position.y = disco.position.y = raio + .2; g.add(anel, disco); giratorios.push(anel);
  return g;
}

// ---------------- LOBBY ----------------
let mercadorMesh = null;
const LOBBY_T = { fundo: 0x04060f, piso: 0x1a2236, linhas: 0x2f4a7a, borda: 0x5ce1ff, luz: 0xffb43d, planeta: 0x3b2a7a };
const MERC_POS = V3(-9, 0, 5);
function montarLobby() {
  novoMundo(LOBBY_T); giratorios.length = 0;
  mundo.add(chaoCircular(V3(), LOBBY_R, LOBBY_T));
  // console central com holograma da estação
  const cons = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.5, 1, 10), Modelos.toon('#2a3148')); cons.position.set(0, .5, -1); mundo.add(cons);
  const holo = new THREE.Mesh(new THREE.IcosahedronGeometry(.8, 1), new THREE.MeshBasicMaterial({ color: 0x5ce1ff, wireframe: true, transparent: true, opacity: .7 }));
  holo.position.set(0, 2.2, -1); mundo.add(holo); giratorios.push(holo);
  obstaculos.push({ pos: V3(0, 0, -1), r: 1.5 });
  // portas dos andares no arco do fundo, viradas para o centro
  ANDARES.forEach((A, i) => {
    const a = -Math.PI * 5 / 6 + i * (Math.PI * 2 / 3) / (ANDARES.length - 1), pos = V3(Math.cos(a) * (LOBBY_R - 2), 0, Math.sin(a) * (LOBBY_R - 2));
    const lib = andarLiberado(i), feito = P.concluidos.has(i), cor = lib ? A.tema.borda : 0x8a2a3c;
    const g = new THREE.Group(); g.position.copy(pos); g.lookAt(0, 0, 0);
    const mat = Modelos.toon('#3a4258');
    for (const l of [-1, 1]) { const pi = new THREE.Mesh(new THREE.BoxGeometry(.45, 3.6, .6), mat); pi.position.set(l * 1.45, 1.8, 0); g.add(pi); }
    const ver = new THREE.Mesh(new THREE.BoxGeometry(3.4, .5, .7), mat); ver.position.y = 3.75; g.add(ver);
    const luz = new THREE.Mesh(new THREE.BoxGeometry(3.42, .1, .72), new THREE.MeshBasicMaterial({ color: cor })); luz.position.y = 3.5; g.add(luz);
    const campo = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 3.4), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: lib ? .45 : .7, side: THREE.DoubleSide }));
    campo.position.set(0, 1.7, 0); g.add(campo);
    if (!lib) for (const k of [-1, 1]) { const x = new THREE.Mesh(new THREE.BoxGeometry(.18, 3.6, .1), new THREE.MeshBasicMaterial({ color: 0xff4d6d })); x.position.set(0, 1.7, .12); x.rotation.z = k * .6; g.add(x); }
    const r = rotulo(`${i + 1} · ${A.nome}`, feito ? 'Concluído' : lib ? `Nível ${A.nivelMin}+ · ${A.salas} salas` : `Bloqueado · nível ${A.nivelMin}`, lib ? hex(A.tema.borda) : '#ff6b81', 4.2);
    r.position.y = 4.8; g.add(r);
    mundo.add(g); obstaculos.push({ pos: pos.clone(), r: 1.3 });
    const motivo = lib ? '' : i > 0 && !P.concluidos.has(i - 1) ? 'conclua o andar anterior' : `requer nível ${A.nivelMin}`;
    S.interativos.push({ pos: pos.clone().multiplyScalar((LOBBY_R - 4) / (LOBBY_R - 2)), raio: 2.6,
      texto: lib ? `Entrar: andar ${i + 1}, ${A.nome}` : `Andar ${i + 1} bloqueado: ${motivo}`, ativo: lib, acao: () => entrarAndar(i) });
  });
  // banca do mercador
  const mp = MERC_POS;
  const balcao = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.1, 1.2), Modelos.toon('#6a4a30')); balcao.position.set(mp.x, .55, mp.z - 1.2); mundo.add(balcao);
  const tampo = new THREE.Mesh(new THREE.BoxGeometry(3.8, .12, 1.4), new THREE.MeshBasicMaterial({ color: 0xffb43d })); tampo.position.set(mp.x, 1.12, mp.z - 1.2); mundo.add(tampo);
  for (let i = 0; i < 4; i++) { const cx = new THREE.Mesh(new THREE.BoxGeometry(.7, .7, .7), Modelos.toon(['#5a6478', '#c9802f', '#3f8a3a', '#7a4a8a'][i])); cx.position.set(mp.x - 2.4 + (i % 2) * .5, .35 + Math.floor(i / 2) * .7, mp.z - 2.6 + (i % 2) * .3); cx.rotation.y = i; mundo.add(cx); }
  const placa = rotulo('Mercador', MERCADOR.nome, '#ffb43d', 3); placa.position.set(mp.x, 3.7, mp.z - 1.6); mundo.add(placa);
  obstaculos.push({ pos: V3(mp.x, 0, mp.z - 1.6), r: 2 });
  S.interativos.push({ pos: V3(mp.x + .4, 0, mp.z + .4), raio: 2.8, texto: `Negociar com ${MERCADOR.nome}`, ativo: true, acao: () => J.ui.abrirLoja() });
  contornarCena(mundo);
  mercadorMesh = Modelos.criar(VISUAL_MERCADOR); mercadorMesh.position.set(mp.x, 0, mp.z - 2.4); mercadorMesh.lookAt(0, 0, 6); mundo.add(mercadorMesh);
}

// ---------------- MASMORRA (salas ligadas por corredores) ----------------
function gerarMasmorra(A) {
  const salas = [], corredores = [], n = A.salas + 1;
  salas.push({ c: V3(0, 0, 0), r: 10.5, tipo: 'entrada', limpa: true, ativa: false, aberturas: [] });
  let ang = -Math.PI / 2;
  for (let i = 1; i < n; i++) {
    const tipo = i === n - 1 ? 'chefe' : i === n - 2 ? 'elite' : 'combate', r = tipo === 'chefe' ? 19 : tipo === 'elite' ? 16 : rnd(13.5, 16.5), ant = salas[i - 1];
    let c = null, a = ang;
    for (let t = 0; t < 40 && !c; t++) {
      a = ang + rnd(-.85, .85) * (t < 20 ? 1 : 1.8);
      const cand = ant.c.clone().add(V3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(ant.r + 6 + r));
      if (salas.every(s => plano2(s.c, cand) > s.r + r + 3)) c = cand;
    }
    if (!c) { a = ang; c = ant.c.clone().add(V3(Math.cos(ang), 0, Math.sin(ang)).multiplyScalar(ant.r + 6 + r)); }
    ang = a;
    const s = { c, r, tipo, limpa: false, ativa: false, aberturas: [], onda: 0, ondas: tipo === 'combate' ? 2 : 1, fila: [], spawnT: 0, proxT: 0 };
    salas.push(s);
    const dir = c.clone().sub(ant.c).normalize();
    ant.aberturas.push(Math.atan2(dir.z, dir.x)); s.aberturas.push(Math.atan2(-dir.z, -dir.x));
    corredores.push({ a: ant.c.clone(), b: c.clone(), de: i - 1, para: i, dir, aberto: false, barreiras: [] });
  }
  return { salas, corredores };
}
function montarMasmorra() {
  const A = S.andar, T = A.tema;
  novoMundo(T); giratorios.length = 0;
  const { salas, corredores } = gerarMasmorra(A);
  S.salas = salas; S.corredores = corredores;
  for (const s of salas) {
    mundo.add(chaoCircular(s.c, s.r, T, s.aberturas, s.tipo));
    // sala do chefe: anel simétrico de pilares-obstáculo
    if (s.tipo === 'chefe') for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 + Math.PI / 6, pos = s.c.clone().add(V3(Math.cos(a) * s.r * .6, 0, Math.sin(a) * s.r * .6));
      if (corredores.some(c => distSeg(pos, c.a, c.b) < LARG_CORREDOR)) continue;
      const { obj, r } = criarProp({ ...T, prop: 'coluna' }, pos); mundo.add(obj); obstaculos.push({ pos, r, obj });
    }
    const nProps = s.tipo === 'entrada' ? 2 : s.tipo === 'chefe' ? 3 : Math.round(rnd(4, 7));
    for (let i = 0; i < nProps; i++) {
      let pos, t = 0;
      do { const a = rnd(0, 6.28), d = rnd(s.tipo === 'entrada' ? 6 : 3.5, s.r - 2.5); pos = s.c.clone().add(V3(Math.cos(a) * d, 0, Math.sin(a) * d)); }
      while (t++ < 30 && (obstaculos.some(o => plano2(o.pos, pos) < 3.5) || corredores.some(c => distSeg(pos, c.a, c.b) < LARG_CORREDOR) || plano2(pos, V3(0, 0, 5.5)) < 3));
      if (t > 30) continue;
      const { obj, r } = criarProp(T, pos); mundo.add(obj); obstaculos.push({ pos, r, obj });
    }
  }
  for (const c of corredores) {
    const A0 = salas[c.de], B0 = salas[c.para];
    const ini = A0.c.clone().addScaledVector(c.dir, A0.r - 1.2), fim = B0.c.clone().addScaledVector(c.dir, -(B0.r - 1.2));
    const comp = plano2(ini, fim), meio = ini.clone().lerp(fim, .5), rot = Math.atan2(c.dir.x, c.dir.z);
    const ponte = new THREE.Mesh(new THREE.BoxGeometry(LARG_CORREDOR, 1, comp + 1.4), Modelos.toon(hex(T.piso)));
    ponte.position.copy(meio).setY(-.52); ponte.rotation.y = rot; mundo.add(ponte);
    const lado = (l, k) => V3(c.dir.z * l * k, 0, -c.dir.x * k * l), mPar = Modelos.toon(hex(new THREE.Color(T.piso).lerp(new THREE.Color('#8a93a8'), .35).getHex()));
    const tex = texturaPiso(T).clone(); tex.needsUpdate = true; tex.repeat.set(LARG_CORREDOR / 4.4, (comp + 1.4) / 4.4 * tex.image.width / tex.image.height);
    const tp = new THREE.Mesh(new THREE.PlaneGeometry(LARG_CORREDOR, comp + 1.4), Modelos.toon('#ffffff', { map: tex })); tp.rotation.set(-Math.PI / 2, 0, rot); tp.position.copy(meio).setY(.003); mundo.add(tp);
    for (const l of [-1, 1]) {
      const g = new THREE.Mesh(new THREE.BoxGeometry(.12, .12, comp), new THREE.MeshBasicMaterial({ color: T.borda }));
      g.position.copy(meio).add(lado(l, LARG_CORREDOR / 2)).setY(.08); g.rotation.y = rot; mundo.add(g);
      const cor = new THREE.Mesh(new THREE.BoxGeometry(.14, .1, comp), new THREE.MeshBasicMaterial({ color: T.borda }));
      cor.position.copy(meio).add(lado(l, LARG_CORREDOR / 2 + .15)).setY(.95); cor.rotation.y = rot; mundo.add(cor);
      for (let k = 0, n = Math.max(1, Math.round(comp / 2.2)); k <= n; k++) {
        const pt = new THREE.Mesh(new THREE.BoxGeometry(.2, 1, .2), mPar); pt.position.copy(ini).lerp(fim, k / n).add(lado(l, LARG_CORREDOR / 2 + .15)).setY(.5); pt.rotation.y = rot; mundo.add(pt);
      }
    }
    // setas no piso apontando para a próxima sala
    for (let k = 1, n = Math.max(1, Math.floor(comp / 2.5)); k < n; k++) {
      const seta = new THREE.Mesh(new THREE.RingGeometry(.55, .75, 3, 1, -Math.PI / 3, Math.PI * 2 / 3), new THREE.MeshBasicMaterial({ color: T.borda, transparent: true, opacity: .5, side: THREE.DoubleSide }));
      seta.rotation.set(-Math.PI / 2, 0, rot - Math.PI / 2); seta.position.copy(ini).lerp(fim, k / n).setY(.012); mundo.add(seta);
    }
    for (const [p, de] of [[ini, true], [fim, false]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(LARG_CORREDOR + .4, 2.4, .2), new THREE.MeshBasicMaterial({ color: T.borda, transparent: true, opacity: .45, side: THREE.DoubleSide }));
      b.position.copy(p).addScaledVector(c.dir, de ? .4 : -.4).setY(1.2); b.rotation.y = rot; mundo.add(b); c.barreiras.push(b);
    }
  }
  // portal de volta na sala de entrada
  const pe = portal(0x5ce1ff); pe.position.set(0, 0, 5.5); mundo.add(pe);
  S.interativos.push({ pos: V3(0, 0, 5.5), raio: 2, texto: 'Voltar ao lobby (abandona o andar)', ativo: true, acao: () => irLobby() });
  cenarioFundo(T, salas, corredores);
  contornarCena(mundo);
  atualizarCorredores(); desenharMapa();
}
// um corredor fica aberto quando a sala de origem está limpa e nenhuma das duas está em combate
function atualizarCorredores() {
  for (const c of S.corredores) {
    c.aberto = S.salas[c.de].limpa && !S.salas[c.de].ativa && !S.salas[c.para].ativa;
    for (const b of c.barreiras) b.visible = !c.aberto;
  }
}
function andavel(p, r) {
  if (S.fase === 'lobby') return Math.hypot(p.x, p.z) < LOBBY_R - .8 - r;
  for (const s of S.salas) if (plano2(p, s.c) < s.r - .8 - r) return true;
  for (const c of S.corredores) if (c.aberto && distSeg(p, c.a, c.b) < LARG_CORREDOR / 2 - Math.max(0, r) * .4) return true;
  return false;
}
function mover(pos, d, r) {
  const t = pos.clone().add(d); if (andavel(t, r)) return pos.copy(t);
  t.copy(pos); t.x += d.x; if (andavel(t, r)) return pos.copy(t);
  t.copy(pos); t.z += d.z; if (andavel(t, r)) pos.copy(t);
}
function colidir(pos, r) {
  for (const o of obstaculos) {
    const dx = pos.x - o.pos.x, dz = pos.z - o.pos.z, d = Math.hypot(dx, dz), m = o.r + r;
    if (d < m && d > 0.001) { pos.x = o.pos.x + dx / d * m; pos.z = o.pos.z + dz / d * m; }
  }
}
const bateObstaculo = p => obstaculos.some(o => Math.hypot(p.x - o.pos.x, p.z - o.pos.z) < o.r);
function distSeg(p, a, b) {
  const abx = b.x - a.x, abz = b.z - a.z, apx = p.x - a.x, apz = p.z - a.z;
  const t = clamp((apx * abx + apz * abz) / (abx * abx + abz * abz || 1), 0, 1);
  return Math.hypot(apx - abx * t, apz - abz * t);
}

// ---------------- SALAS: ATIVAÇÃO, ONDAS, LIMPEZA ----------------
function ativarSala(s) {
  s.ativa = true; S.salaAtiva = s; atualizarCorredores();
  const iS = S.salas.indexOf(s);
  aviso(s.tipo === 'chefe' ? `Sala final: ${S.andar.chefe.nome}!` : s.tipo === 'elite' ? 'Sala de elite: inimigos reforçados!' : `Sala ${iS} de ${S.salas.length - 1}: portas trancadas!`);
  if (tem('egide')) { P.escudo = Math.max(P.escudo, stats().vida * .25); P.escudoT = 8; }
  proximaOnda(s); desenharMapa();
}
function proximaOnda(s) {
  s.onda++;
  const iS = S.salas.indexOf(s), A = S.andar, l = [];
  if (s.tipo === 'combate') for (let i = 0, n = 3 + S.iAndar + iS; i < n; i++) l.push(pick(A.inimigos));
  else if (s.tipo === 'elite') { l.push('ELITE', 'ELITE'); for (let i = 0; i < 2 + S.iAndar; i++) l.push(pick(A.inimigos)); }
  else { l.push('CHEFE'); for (let i = 0; i < 2 + Math.floor(S.iAndar / 2); i++) l.push(pick(A.inimigos)); }
  s.fila = l; s.spawnT = .4;
}
function limparSala(s) {
  s.ativa = false; s.limpa = true; S.salaAtiva = null; atualizarCorredores();
  const st = stats(); P.vida = Math.min(st.vida, P.vida + st.vida * .15); P.energia = st.energia;
  ganharXp(10 * (S.iAndar + 1));
  if (s.tipo === 'chefe') criarBau(s);
  else aviso('Sala limpa! A próxima porta foi liberada.');
  desenharMapa();
}
function criarBau(s) {
  const g = new THREE.Group(); g.position.copy(s.c);
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.8, .9, 1.1), Modelos.toon('#6a4a30')); base.position.y = .45; g.add(base);
  const tampa = new THREE.Group(); tampa.position.set(0, .9, -.55); g.add(tampa);
  const tm = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, 1.8, 12, 1, false, 0, Math.PI), Modelos.toon('#8a6038')); tm.rotation.z = Math.PI / 2; tm.position.z = .55; tampa.add(tm);
  for (const x of [-.7, 0, .7]) { const f = new THREE.Mesh(new THREE.BoxGeometry(.1, .95, 1.14), Modelos.toon('#d9b25a')); f.position.set(x, .45, 0); g.add(f); }
  const brilho = new THREE.Mesh(new THREE.CylinderGeometry(.1, .9, 6, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xffb43d, transparent: true, opacity: .25, side: THREE.DoubleSide }));
  brilho.position.y = 3; g.add(brilho);
  contornarCena(g); mundo.add(g); obstaculos.push({ pos: s.c.clone(), r: 1.1 });
  aviso(`${S.andar.chefe.nome} derrotado! Abra o baú.`);
  const inter = { pos: s.c.clone().add(V3(0, 0, 1.6)), raio: 2.4, texto: 'Abrir o baú', ativo: true, acao: () => {
    inter.texto = ''; tampa.rotation.x = -1.2; brilho.visible = false;
    const sorte = tem('sorte') ? .6 : 0, nv = Math.max(P.nivel, S.andar.nivelMin);
    const r = Itens.bau(S.iAndar, nv, sorte);
    const primeira = !P.concluidos.has(S.iAndar); P.concluidos.add(S.iAndar);
    ganharXp(25 * (S.iAndar + 1) * (primeira ? 2 : 1));
    if (primeira && ANDARES[S.iAndar + 1]) aviso(`Andar ${S.iAndar + 2} liberado no lobby${P.nivel < ANDARES[S.iAndar + 1].nivelMin ? ` (requer nível ${ANDARES[S.iAndar + 1].nivelMin})` : ''}`);
    J.ui.abrirBau(r, () => {
      const pt = portal(0x5ce1ff); pt.position.copy(s.c).add(V3(0, 0, -4)); mundo.add(pt);
      S.interativos.push({ pos: pt.position.clone(), raio: 2, texto: 'Voltar ao lobby (andar concluído)', ativo: true, acao: () => irLobby() });
      aviso('Portal de retorno aberto atrás do baú.');
    });
  } };
  S.interativos.push(inter);
}

// ---------------- INIMIGOS (modelo) ----------------
const corHex = s => new THREE.Color(s);
// os modelos ficam em aliens.js; aqui entram escala, coroa de elite e barra de vida
function criarInimigo(t, tam = 1, elite, visual) {
  const d = INIMIGOS[t], g = new THREE.Group(), cor = visual && visual.cor != null ? visual.cor : d.cor;
  const corpo = new THREE.Group(); g.add(corpo);
  const modelo = new THREE.Group(); corpo.add(modelo);
  const a = Aliens.criar((visual && visual.modelo) || d.forma, modelo, cor), k = d.raio / a.raio;
  modelo.scale.setScalar(k);
  Modelos.contornar(modelo, .032 / k);
  for (const m of a.mats) { m.userData.c0 = m.emissive.getHex(); m.userData.e0 = m.emissiveIntensity; }
  const alt = a.altura * k;
  if (elite) { const coroa = new THREE.Mesh(new THREE.TorusGeometry(.32, .06, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffb43d })); coroa.rotation.x = Math.PI / 2; coroa.position.y = alt + .25; corpo.add(coroa); }
  const bg = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x220000 })), fg = new THREE.Sprite(new THREE.SpriteMaterial({ color: elite ? 0xffb43d : 0xff4d6d }));
  for (const s of [bg, fg]) { s.center.set(0, .5); s.scale.set(d.raio * 2, .14, 1); s.position.set(-d.raio, alt + .55, 0); g.add(s); }
  g.scale.setScalar(tam);
  g.userData = { corpo, mats: a.mats, animar: a.animar, fg, largura: d.raio * 2 };
  return g;
}
function gerarInimigo(tipo, sala) {
  const A = S.andar, chefe = tipo === 'CHEFE', elite = tipo === 'ELITE';
  const t = chefe ? A.chefe.tipo : elite ? pick(A.inimigos.filter(x => x !== 'rastejante').concat(['bruto'])) : tipo, d = INIMIGOS[t];
  const tam = chefe ? A.chefe.tam : elite ? 1.35 : 1, iS = S.salas.indexOf(sala);
  const dif = A.nivelMin + iS * .45, mv = (1 + (dif - 1) * .2) * (chefe ? A.chefe.vida : elite ? 3 : 1);
  const visual = chefe ? A.chefe : null, mesh = criarInimigo(t, tam, elite, visual);
  let pos, tent = 0;
  do { const a = rnd(0, 6.28), dd = rnd(sala.r * .45, sala.r - 1.8); pos = sala.c.clone().add(V3(Math.cos(a) * dd, 0, Math.sin(a) * dd)); }
  while (tent++ < 25 && (plano2(pos, P.pos) < 6 || bateObstaculo(pos)));
  mesh.position.copy(pos); scene.add(mesh);
  const en = { tipo: t, d, mesh, pos: mesh.position, r: d.raio * tam, chefe, elite, sala, nome: chefe ? A.chefe.nome : elite ? `${d.nome} Elite` : d.nome,
    vida: d.vida * mv, vidaMax: d.vida * mv, esc: 1 + (dif - 1) * .05, dano: d.dano * (1 + (dif - 1) * .1) * (chefe ? 1.3 : elite ? 1.25 : 1), xpMult: (1 + dif * .1) * (elite ? 2.5 : 1),
    cor: visual && visual.cor != null ? visual.cor : d.cor, mov: 0, animT: rnd(0, 10), semente: rnd(0, 6.28), saltoT: rnd(.8, 2), saltoY: 0, pulo: null,
    contatoT: 0, tiroT: rnd(1, 2.5), danoT: 0, disparoT: 0, giro: 0, ataque: null, st: { queima: 0, queimaDps: 0, lento: 0, lentoAmt: 0, congelado: 0, atordoado: 0, puxado: 0, radStack: 0, radT: 0, radDps: 0 } };
  inimigos.push(en); burst(pos, en.cor, 10, .6);
  if (chefe) { S.chefe = en; onda(pos, 6, corHex('#ff4d6d')); }
}

// ---------------- ATRIBUTOS, AFINIDADES, ESPECIAIS ----------------
let cache = {};
function invalidar() { cache = {}; }
function esp() { return cache.esp || (cache.esp = Itens.especiais(P.equip)); }
const tem = id => !!P && esp().has(id);
function stats() {
  if (cache.stats) return cache.stats;
  const c = CLASSES[P.classe], s = { ...c.base };
  for (const k in c.cresc) s[k] += c.cresc[k] * (P.nivel - 1);
  if (P.fusao) for (const k in FUSOES[P.fusao].bonus) s[k] += FUSOES[P.fusao].bonus[k];
  if (P.secundaria) { const c2 = CLASSES[P.secundaria]; for (const k in c2.cresc) s[k] += c2.cresc[k] * (P.nivel - NIVEL_FUSAO) * .5; }
  for (const it of Object.values(P.equip)) if (it) for (const k in it.stats) s[k] += it.stats[k];
  for (const cj of Itens.conjuntos(P.equip)) if (cj.n >= 2) for (const k in cj.def.b2.stats || {}) s[k] += cj.def.b2.stats[k];
  if (tem('veloz')) s.velocidade *= 1.12;
  for (const k in s) s[k] = k === 'velocidade' ? Math.round(s[k] * 100) / 100 : Math.round(s[k] * 10) / 10;
  return cache.stats = s;
}
function afinidades() {
  if (cache.afin) return cache.afin;
  const a = {}; for (const e in ELEMENTOS) a[e] = 0;
  const soma = o => { for (const k in o) a[k] += o[k]; };
  soma(CLASSES[P.classe].inata);
  if (P.secundaria) soma(CLASSES[P.secundaria].inata);
  if (P.fusao) soma(FUSOES[P.fusao].afin);
  for (const it of Object.values(P.equip)) if (it) soma(it.afin);
  for (const cj of Itens.conjuntos(P.equip)) if (cj.n >= 2) soma(cj.def.b2.afin || {});
  return cache.afin = a;
}
const sinergia = nome => Itens.sinergias(afinidades()).some(r => r.nome === nome);
const multRecarga = () => (tem('quantico') ? .85 : 1) * (tem('sobrecarga') ? .8 : 1);
const modAndar = e => !S.andar || S.fase !== 'masmorra' ? 1 : S.andar.resist.includes(e) ? .5 : S.andar.fraco.includes(e) ? 1.5 : 1;
function efeitosDe(hab) {
  const a = afinidades(), lista = [];
  for (const e in ELEMENTOS) {
    const v = a[e] + (hab.elem === e ? 25 : 0);
    if (v <= 0) continue;
    const mod = modAndar(e);
    lista.push({ elem: e, afin: v, mod, chance: Math.min(.95, v / 100 * hab.proc * mod), intens: 1 + v / 50, avancado: v >= ELEMENTOS[e].limiar });
  }
  return lista.sort((x, y) => y.chance - x.chance);
}
function slots() {
  const c = CLASSES[P.classe], l = [c.hab[0], c.hab[1]];
  l.push(P.secundaria ? CLASSES[P.secundaria].hab[0] : null);
  l.push(P.fusao ? FUSOES[P.fusao].hab : null);
  return l;
}
const chaveFusao = (a, b) => [a, b].sort().join('+');

// ---------------- VITRINE DO MENU ----------------
const vitrine = new THREE.Group(); scene.add(vitrine);
const modelosVitrine = Object.keys(CLASSES).map((k, i) => {
  const m = Modelos.criar(VISUAIS[k]); m.position.set((i - 2) * 2.3, 0, 0); m.rotation.y = i * 1.2; vitrine.add(m);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(.75, .85, .12, 32), new THREE.MeshBasicMaterial({ color: corHex(CLASSES[k].cor), transparent: true, opacity: .35 }));
  base.position.set(m.position.x, .06, 0); vitrine.add(base);
  return m;
});
let realce = -1;

// ---------------- MODELO DO JOGADOR (procedural ou importado) ----------------
const BD = (() => { // IndexedDB só como conveniência: lembra o modelo importado neste navegador
  let db = null;
  const abrir = () => db ? Promise.resolve(db) : new Promise(ok => { try { const r = indexedDB.open('vazio-estelar', 1); r.onupgradeneeded = () => r.result.createObjectStore('modelos'); r.onsuccess = () => ok(db = r.result); r.onerror = () => ok(null); } catch (e) { ok(null); } });
  const op = (modo, f) => abrir().then(d => d ? new Promise(ok => { try { const t = d.transaction('modelos', modo), q = f(t.objectStore('modelos')); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null); } catch (e) { ok(null); } }) : null);
  return { ler: k => op('readonly', s => s.get(k)), gravar: (k, v) => op('readwrite', s => s.put(v, k)), apagar: k => op('readwrite', s => s.delete(k)) };
})();
function criarModeloJogador() {
  const m = P.modelo && P.modelo.gltf
    ? Modelos.deGLTF(P.modelo.gltf, { girar: P.modelo.girar, toon: P.modelo.toon, estilo: P.visual.estilo })
    : Modelos.criar(P.visual);
  if (P.secundaria) Modelos.recolorir(m, CLASSES[P.secundaria].cor);
  Modelos.vestir(m, P.equip);
  return m;
}
function reconstruirJogador() {
  const rot = P.mesh ? P.mesh.rotation.y : Math.PI;
  if (P.mesh) scene.remove(P.mesh);
  P.mesh = criarModeloJogador(); P.mesh.position.copy(P.pos); P.mesh.rotation.y = rot; scene.add(P.mesh);
  if (J.ui.modeloMudou) J.ui.modeloMudou();
}
async function importarModelo(buf, nome, salvar = true) {
  const gltf = await Modelos.lerArquivo(buf);
  const ext = gltf.parser && gltf.parser.json && gltf.parser.json.extensions || {};
  P.modelo = { gltf, nome, girar: !!ext.VRM, toon: true, buf, vrm: !!(ext.VRM || ext.VRMC_vrm) };
  reconstruirJogador();
  if (salvar) BD.gravar(P.classe, { buf, nome, girar: P.modelo.girar, toon: true });
  return Modelos.relatorio(P.mesh);
}
function opcoesModelo(o) {
  if (!P.modelo) return; Object.assign(P.modelo, o); reconstruirJogador();
  BD.gravar(P.classe, { buf: P.modelo.buf, nome: P.modelo.nome, girar: P.modelo.girar, toon: P.modelo.toon });
}
function removerModelo() { P.modelo = null; reconstruirJogador(); BD.apagar(P.classe); }
function mudarVisual(campo, valor) { P.visual[campo] = valor; if (!P.modelo) reconstruirJogador(); }
function restaurarVisual() { P.visual = JSON.parse(JSON.stringify(VISUAIS[P.classe])); if (!P.modelo) reconstruirJogador(); }

// ---------------- JOGADOR E FLUXO ----------------
function iniciar(classe) {
  P = { classe, visual: JSON.parse(JSON.stringify(VISUAIS[classe])), modelo: null, secundaria: null, fusao: null, nivel: 1, xp: 0, creditos: 60,
        vida: 0, energia: 0, escudo: 0, escudoT: 0, curas: [], pos: V3(0, 0, 8), recargas: {}, basicoT: 0, dash: null, invT: 0, concluidos: new Set(),
        equip: Object.fromEntries(Object.keys(SLOTS).map(k => [k, null])), inv: [], mesh: null };
  P.equip.arma = Itens.gerar(1, { slot: 'arma', rar: 'comum', base: ARMA_INICIAL[classe] }); P.equip.peito = Itens.gerar(1, { slot: 'peito', rar: 'comum' });
  P.inv.push(Itens.gerar(1, { max: 'incomum' }), Itens.gerar(1, { rar: 'raro' }), Itens.gerar(1, { rar: 'incomum', slot: 'botas' }));
  invalidar(); const s = stats(); P.vida = s.vida; P.energia = s.energia;
  reconstruirJogador();
  vitrine.visible = false; $('#menu').hidden = true;
  renovarEstoque(true);
  irLobby();
  aviso('Lobby da estação: escolha uma porta para descer ou fale com o mercador.');
  BD.ler(classe).then(r => {
    if (r && r.buf && P && P.classe === classe && !P.modelo)
      importarModelo(r.buf, r.nome, false).then(() => { Object.assign(P.modelo, { girar: r.girar, toon: r.toon }); reconstruirJogador(); aviso(`Modelo 3D "${r.nome}" carregado`); }).catch(() => {});
  });
  if (VISUAIS[classe].modelo) fetch(VISUAIS[classe].modelo).then(r => r.ok ? r.arrayBuffer() : null).then(b => b && !P.modelo && importarModelo(b, VISUAIS[classe].modelo, false)).catch(() => {});
}
function irLobby() {
  limparCombate(); S.fase = 'lobby'; S.andar = null; S.salas = []; S.corredores = []; S.salaAtiva = null; S.pausa = false;
  montarLobby();
  P.pos.set(0, 0, 6); P.mesh.position.copy(P.pos); P.mesh.rotation.y = Math.PI;
  const s = stats(); P.vida = s.vida; P.energia = s.energia; P.escudo = 0; P.recargas = {}; P.curas = [];
  ['#fim', '#elevador'].forEach(q => $(q).hidden = true);
  $('#hud').hidden = false; mira.visible = false; document.body.dataset.fase = 'lobby'; $('#a-mods').innerHTML = '';
  montarBarra(); atualizarHud(); desenharMapa();
}
const andarLiberado = i => i === 0 || (P.concluidos.has(i - 1) && P.nivel >= ANDARES[i].nivelMin);
function entrarAndar(i) {
  if (!andarLiberado(i)) return;
  limparCombate();
  const A = ANDARES[i]; S.andar = A; S.iAndar = i; S.fase = 'masmorra';
  montarMasmorra();
  P.pos.set(0, 0, 3); P.mesh.position.copy(P.pos);
  S.abates = 0; S.tempo = 0; S.chefe = null;
  $('#elevador').hidden = true; $('#hud').hidden = false; mira.visible = true; document.body.dataset.fase = 'masmorra';
  $('#a-mods').innerHTML = chipsAndar(A);
  montarBarra(); atualizarHud();
  aviso(`Andar ${i + 1}: ${A.nome}. ${A.salas} salas até o baú.`);
}
const chipsAndar = A => [...A.fraco.map(e => `<span class="chip-el" style="--c:${ELEMENTOS[e].cor}">Fraco: ${ELEMENTOS[e].nome}</span>`),
  ...A.resist.map(e => `<span class="chip-el res" style="--c:${ELEMENTOS[e].cor}">Resiste: ${ELEMENTOS[e].nome}</span>`)].join('');
function renderListaAndares() {
  $('#e-nome').textContent = nomeClasse(); $('#e-nivel').textContent = `Nível ${P.nivel} · ₢ ${P.creditos}`; $('#e-xp').style.width = (P.xp / xpProx() * 100) + '%';
  $('#andares').innerHTML = ANDARES.map((A, i) => {
    const lib = andarLiberado(i), feito = P.concluidos.has(i);
    const motivo = !lib ? (i > 0 && !P.concluidos.has(i - 1) ? 'Conclua o andar anterior' : `Requer nível ${A.nivelMin}`) : '';
    return `<button class="andar${feito ? ' feito' : ''}" data-andar="${i}" ${lib ? '' : 'disabled'} style="--c:${hex(A.tema.borda)}">
      <span class="num-andar">${i + 1}</span>
      <span class="a-info"><strong>${esc(A.nome)}</strong><small>Nível ${A.nivelMin}+ · ${A.salas} salas · chefe: ${esc(A.chefe.nome)}</small>
      <span class="a-desc">${esc(A.desc)}</span>${chipsAndar(A) ? `<span class="chips">${chipsAndar(A)}</span>` : ''}</span>
      <span class="a-estado">${feito ? 'Concluído' : lib ? 'Entrar' : motivo}</span></button>`;
  }).join('');
}
$('#andares').addEventListener('click', e => { const b = e.target.closest('[data-andar]'); if (b && !b.disabled) entrarAndar(+b.dataset.andar); });
function abrirListaAndares() { if (S.fase !== 'lobby') return; renderListaAndares(); $('#elevador').hidden = false; }
$('#fechar-andares').addEventListener('click', () => $('#elevador').hidden = true);
$('#e-painel').addEventListener('click', () => { $('#elevador').hidden = true; J.ui.abrirPainel(); });
function nomeClasse() { return P.fusao ? `${FUSOES[P.fusao].nome} (${CLASSES[P.classe].nome} + ${CLASSES[P.secundaria].nome})` : CLASSES[P.classe].nome; }
const xpProx = () => Math.floor(40 * Math.pow(P.nivel, 1.35));
function ganharXp(v) {
  P.xp += v;
  while (P.xp >= xpProx()) {
    P.xp -= xpProx(); P.nivel++; invalidar();
    const s = stats(); P.vida = Math.min(s.vida, P.vida + s.vida * .3); P.energia = s.energia;
    aviso(`Nível ${P.nivel}!`); if (S.fase === 'masmorra') burst(P.pos, 0x5ce1ff, 24, 1.5);
    const novo = ANDARES.findIndex((A, i) => A.nivelMin === P.nivel && i > 0);
    if (novo > 0) aviso(`Nível suficiente para o andar ${novo + 1}: ${ANDARES[novo].nome}`);
    if (P.nivel === NIVEL_FUSAO && !P.secundaria) abrirFusao();
    if (P.nivel === NIVEL_ASCENSAO) aviso('Ascensão: reações elementais causam +50% de dano.');
  }
}
function danoJogador(v) {
  if (P.invT > 0 || S.fase !== 'masmorra') return;
  v *= 100 / (100 + stats().defesa * 5);
  if (P.escudo > 0) { const a = Math.min(P.escudo, v); P.escudo -= a; v -= a; }
  P.vida -= v; P.invT = .25; if (v > 0) Modelos.acao(P.mesh, 'dano');
  if (v > 0) numero(P.pos, Math.round(v), '#ff4d6d');
  if (P.vida <= 0) fimDeJogo();
}
function curar(v) { const max = stats().vida, sobra = P.vida + v - max; P.vida = Math.min(max, P.vida + v); return sobra; }

// ---------------- MERCADOR E INVENTÁRIO ----------------
function renovarEstoque(gratis) {
  if (!gratis) { if (P.creditos < MERCADOR.renovar) { aviso('Créditos insuficientes', true); return false; } P.creditos -= MERCADOR.renovar; }
  const nv = Math.max(1, P.nivel);
  S.estoque = Array.from({ length: MERCADOR.estoque }, () => Itens.gerar(nv, { sorte: .4, max: 'lendario', min: 'incomum' }));
  return true;
}
function comprar(id) {
  const it = S.estoque.find(x => x.id === id); if (!it) return false;
  const p = Itens.preco(it);
  if (P.creditos < p) { aviso('Créditos insuficientes', true); return false; }
  if (P.inv.length >= CAPACIDADE_INVENTARIO) { aviso('Inventário cheio', true); return false; }
  P.creditos -= p; P.inv.push(it); S.estoque = S.estoque.filter(x => x !== it); aviso(`Comprado: ${it.nome}`); return true;
}
function vender(id) {
  const it = P.inv.find(x => x.id === id); if (!it) return 0;
  const v = Itens.venda(it); P.creditos += v; P.inv = P.inv.filter(x => x !== it); return v;
}
function equipar(id) {
  const it = P.inv.find(x => x.id === id); if (!it) return;
  const atual = P.equip[it.slot]; P.inv = P.inv.filter(x => x !== it); if (atual) P.inv.push(atual); P.equip[it.slot] = it; aposEquipar();
}
function desequipar(slot) {
  if (!P.equip[slot]) return; if (P.inv.length >= CAPACIDADE_INVENTARIO) return aviso('Inventário cheio', true);
  P.inv.push(P.equip[slot]); P.equip[slot] = null; aposEquipar();
}
function aposEquipar() { invalidar(); if (P.mesh) reconstruirJogador(); const s = stats(); P.vida = S.fase === 'lobby' ? s.vida : Math.min(P.vida, s.vida); P.energia = Math.min(P.energia, s.energia); montarBarra(); }
function recolherBau(itens, creditos) {
  let vendidos = 0;
  for (const it of itens) { if (P.inv.length < CAPACIDADE_INVENTARIO) P.inv.push(it); else { P.creditos += Itens.venda(it); vendidos++; } }
  P.creditos += creditos; return vendidos;
}

// ---------------- HABILIDADES ----------------
function usar(hab, basico) {
  const s = stats();
  if (!basico) {
    if ((P.recargas[hab.nome] || 0) > 0) return;
    if (P.energia < hab.custo) { aviso('Energia insuficiente', true); return; }
    P.energia -= hab.custo; P.recargas[hab.nome] = hab.recarga * multRecarga();
  }
  const golpe = P.visual.estilo === 'golpe';
  if (basico) Modelos.acao(P.mesh, golpe ? 'golpe' : 'mira', golpe ? .3 : .2);
  else Modelos.acao(P.mesh, hab.acoes.some(a => a.tipo === 'investida') ? 'golpe' : 'conjurar', .45);
  const dir = V3().subVectors(mouse.mundo, P.pos).setY(0);
  if (dir.lengthSq() < .01) dir.set(0, 0, -1); dir.normalize();
  for (let a of hab.acoes) {
    if (basico && tem('golpeDuplo') && a.tipo === 'projetil') a = { ...a, qtd: a.qtd + 1, abertura: Math.max(a.abertura || 0, .18) };
    executar(a, hab, dir, s);
  }
}
function executar(a, hab, dir, s) {
  const cor = corHex(ELEMENTOS[hab.elem].cor), origem = P.pos.clone().setY(1.2);
  if (a.tipo === 'projetil') {
    for (let i = 0; i < a.qtd; i++) {
      const ang = a.qtd > 1 ? (i / (a.qtd - 1) - .5) * a.abertura : 0;
      disparar(origem, dir.clone().applyAxisAngle(EIXO_Y, ang), a.vel, s.ataque * a.mult, hab, a.raio, a.perfura || 0, cor);
    }
  } else if (a.tipo === 'feixe') {
    const fim = origem.clone().addScaledVector(dir, a.alcance);
    for (const en of [...inimigos]) if (distSeg(en.pos, origem, fim) < a.largura + en.r) acertar(en, s.ataque * a.mult, hab);
    const m = new THREE.Mesh(new THREE.BoxGeometry(a.largura * .6, a.largura * .6, a.alcance), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: .9 }));
    m.position.copy(origem).addScaledVector(dir, a.alcance / 2); m.lookAt(fim); efeito(m, .3, 'some');
  } else if (a.tipo === 'area') {
    let c = P.pos.clone();
    if (a.alvo === 'cursor') { const v = mouse.mundo.clone().sub(P.pos).setY(0); if (v.length() > 16) v.setLength(16); c.add(v); }
    c.y = 0;
    for (const en of [...inimigos]) if (en.pos.distanceTo(c) < a.raio + en.r) acertar(en, s.ataque * a.mult, hab, c);
    onda(c, a.raio, cor);
  } else if (a.tipo === 'investida') {
    P.dash = { dir: dir.clone(), resta: a.dist, hab, mult: a.mult, atingidos: new Set() }; P.invT = a.dist / 30 + .1;
  } else if (a.tipo === 'escudo') {
    P.escudo = Math.max(P.escudo, a.valor * s.vida); P.escudoT = a.dur; onda(P.pos, 2.5, cor);
  } else if (a.tipo === 'cura') {
    P.curas.push({ porSeg: a.valor * s.vida / a.dur, t: a.dur }); burst(P.pos, 0x5cffb0, 16, 1);
  } else if (a.tipo === 'torre') {
    const m = new THREE.Group();
    const b = new THREE.Mesh(new THREE.CylinderGeometry(.35, .55, .8, 8), Modelos.toon('#2a3550'));
    const top = new THREE.Mesh(new THREE.OctahedronGeometry(.4), new THREE.MeshBasicMaterial({ color: cor })); top.position.y = 1; top.userData.semContorno = true;
    b.position.y = .4; m.add(b, top); Modelos.contornar(m, .03);
    const p = P.pos.clone().add(V3(rnd(-2, 2), 0, rnd(-2, 2))); if (!andavel(p, .4)) p.copy(P.pos); colidir(p, .5); m.position.copy(p);
    scene.add(m); torres.push({ mesh: m, top, t: a.dur, cad: a.cadencia, cd: 0, dano: s.ataque * a.mult, hab, cor });
  }
}
function disparar(orig, dir, vel, dano, hab, raio, perfura, cor, inimigo = false) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(raio, 10, 8), new THREE.MeshBasicMaterial({ color: cor }));
  m.position.copy(orig); scene.add(m);
  projeteis.push({ mesh: m, vel: dir.clone().multiplyScalar(vel), dano, hab, raio, perfura, vida: 1.6, atingidos: new Set(), inimigo });
}

// ---------------- COMBATE E EFEITOS ----------------
function acertar(en, base, hab, ponto, semProc) {
  if (en.morto) return;
  const s = stats(), crit = Math.random() * 100 < s.critico;
  let v = base * (crit ? (tem('olho') ? 2.25 : 1.75) : 1);
  const m = modAndar(hab.elem); v *= m < 1 ? .7 : m > 1 ? 1.25 : 1;
  if (hab.elem === 'ion' && en.st.congelado > 0) v *= 2 * reacao(en, 'Estilhaço');
  if (tem('zeroAbsoluto') && en.st.congelado > 0) v *= 1.5;
  if (tem('horizonte') && en.st.atordoado > 0) v *= 1.25;
  if (tem('furia') && P.vida < s.vida * .4) v *= 1.35;
  const def = en.d.def * en.esc * Math.max(0, 1 - en.st.radStack * .12);
  v *= 100 / (100 + def * 6);
  aplicarDano(en, v, crit ? '#ffe45c' : '#ffffff', crit);
  if (tem('vampirico')) curar(v * .04);
  if (!semProc) for (const ef of efeitosDe(hab)) if (Math.random() < ef.chance) {
    const vezes = tem('eco') && Math.random() < .2 ? 2 : 1;
    for (let k = 0; k < vezes; k++) { if (ef.elem === 'nano') sifao(v, ef); else if (!en.morto) aplicarEfeito(en, ef, v, ponto || en.pos, hab); }
  }
}
function sifao(v, ef) {
  const sobra = curar(v * .1 * ef.intens * (tem('sifaoDuplo') ? 2 : 1));
  if (ef.avancado && sobra > 0) { P.escudo += sobra; P.escudoT = Math.max(P.escudoT, 3); }
}
function aplicarDano(en, v, cor, grande) {
  if (en.morto) return;
  en.vida -= v; numero(en.pos, Math.round(v), cor, grande);
  en.mesh.userData.corpo.scale.setScalar(1.12); en.danoT = .3;
  if (en.vida <= 0) matar(en);
}
// reações: ascensão dá +50%; sinergia (as duas afinidades ≥ LIMIAR_SINERGIA no equipamento) dobra
function reacao(en, nome) {
  const sin = sinergia(nome);
  numero(en.pos.clone().setY(3.4), sin ? nome + '!!' : nome, '#ff9cf0', true);
  return (P.nivel >= NIVEL_ASCENSAO ? 1.5 : 1) * (sin ? 2 : 1);
}
function aplicarEfeito(en, ef, golpe, ponto, hab) {
  const st = en.st, e = ef.elem, k = ef.intens;
  if (e === 'plasma') {
    if (st.lento > 0 || st.congelado > 0) { st.lento = st.congelado = 0; aplicarDano(en, golpe * 2 * reacao(en, 'Choque Térmico'), '#ff9cf0', true); return; }
    if (st.radStack > 0 && st.queima > 0) {
      const m = 1.2 * reacao(en, 'Fissão');
      for (const o of [...inimigos]) if (o.pos.distanceTo(en.pos) < 4) aplicarDano(o, golpe * m, '#a6ff3d');
      onda(en.pos, 4, corHex('#a6ff3d')); return;
    }
    st.queima = tem('queimaLonga') ? 6 : 3; st.queimaDps = Math.max(st.queimaDps, golpe * .15 * k); st.explode = ef.avancado || tem('supernova');
  } else if (e === 'crio') {
    if (st.queima > 0) { st.queima = 0; aplicarDano(en, golpe * 2 * reacao(en, 'Choque Térmico'), '#ff9cf0', true); return; }
    st.lento = 2; st.lentoAmt = Math.min(.7, .25 * k);
    if (ef.avancado) st.congelado = (en.chefe ? .4 : 1) + (tem('congelaLongo') ? .5 : 0);
  } else if (e === 'ion') {
    const tempestade = st.puxado > 0, alvos = [];
    for (const o of inimigos) if (o !== en && !o.morto && o.pos.distanceTo(en.pos) < (tempestade ? 9 : 6)) alvos.push(o);
    alvos.sort((a, b) => a.pos.distanceTo(en.pos) - b.pos.distanceTo(en.pos));
    const mt = tempestade && alvos.length ? reacao(en, 'Tempestade') : 1;
    let de = en.pos;
    for (const o of alvos.slice(0, tempestade ? alvos.length : 1 + Math.floor(ef.afin / 30) + (tem('arcoExtra') ? 2 : 0))) {
      raio(de, o.pos); acertar(o, golpe * .5 * mt, hab, null, true);
      if (ef.avancado) o.st.atordoado = Math.max(o.st.atordoado, .4);
      de = o.pos;
    }
  } else if (e === 'grav') {
    const alc = 5 + k + (tem('pocoAmplo') ? 3 : 0);
    for (const o of inimigos) if (!o.chefe && o.pos.distanceTo(ponto) < alc) {
      o.st.puxado = .35; o.st.puxarPara = ponto.clone();
      if (ef.avancado) o.st.atordoado = Math.max(o.st.atordoado, .8);
    }
    onda(ponto, alc, corHex('#b67bff'), true);
  } else if (e === 'rad') {
    st.radStack = Math.min(tem('pragaMax') ? 8 : 5, st.radStack + 1); st.radT = 4; st.radDps = 3 * k * (1 + P.nivel * .15); st.radSpread = ef.avancado || tem('pandemia');
  }
}
function matar(en) {
  if (en.morto) return; en.morto = true; S.abates++;
  if (en.st.queima > 0 && en.st.explode) { const m = tem('supernova') ? .39 : .3; for (const o of inimigos) if (!o.morto && o.pos.distanceTo(en.pos) < 4) aplicarDano(o, en.vidaMax * m, '#ff7a2f'); onda(en.pos, 4, corHex('#ff7a2f')); }
  if (en.st.radStack > 0 && en.st.radSpread) for (const o of inimigos) if (!o.morto && o.pos.distanceTo(en.pos) < 5) { o.st.radStack = Math.min(tem('pragaMax') ? 8 : 5, o.st.radStack + en.st.radStack); o.st.radT = 4; o.st.radDps = en.st.radDps; }
  burst(en.pos, en.cor, en.chefe ? 60 : 18, en.r);
  ganharXp(Math.round(en.d.xp * en.xpMult * (en.chefe ? 3 : 1)));
  const cr = Math.round(en.d.xp * .5 * (en.chefe ? 4 : en.elite ? 2 : 1) * (1 + S.iAndar * .3));
  P.creditos += cr; numero(en.pos.clone().setY(2), `+₢${cr}`, '#ffb43d');
  if (en.chefe) S.chefe = null;
  const chance = en.chefe ? 0 : en.elite ? .7 : en.tipo === 'bruto' ? .3 : .1;
  if (Math.random() < chance) soltarItem(en.pos, Itens.gerar(Math.max(P.nivel, S.andar.nivelMin), { sorte: (tem('sorte') ? .6 : 0) + (en.elite ? .5 : 0), max: 'lendario' }));
}
function soltarItem(pos, it) {
  const cor = corHex(Itens.rar(it).cor);
  const m = new THREE.Mesh(new THREE.BoxGeometry(.7, .7, .7), new THREE.MeshToonMaterial({ color: cor, emissive: cor, emissiveIntensity: .5 }));
  m.position.copy(pos).setY(.7); colidir(m.position, .6); scene.add(m);
  const luz = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 6, 6), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: .5 }));
  luz.position.y = 3; m.add(luz);
  drops.push({ mesh: m, it, t: 60 });
}

// ---------------- EFEITOS VISUAIS ----------------
function efeito(obj, dur, modo, extra) { scene.add(obj); fx.push({ obj, t: dur, dur, modo, extra }); }
function onda(c, r, cor, inverso) {
  const m = new THREE.Mesh(new THREE.RingGeometry(.85, 1, 48), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: .9, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2; m.position.copy(c).setY(.1); efeito(m, .45, 'anel', { r, inverso });
  const d = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: .25, side: THREE.DoubleSide }));
  d.rotation.x = -Math.PI / 2; d.position.copy(c).setY(.06); efeito(d, .4, 'some');
}
function raio(a, b) {
  const g = new THREE.BufferGeometry().setFromPoints([a.clone().setY(1), V3((a.x + b.x) / 2 + rnd(-.6, .6), 1.5, (a.z + b.z) / 2 + rnd(-.6, .6)), b.clone().setY(1)]);
  efeito(new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xffe45c, transparent: true })), .2, 'some');
}
function burst(p, cor, n, tam) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(.15, .15, .15), new THREE.MeshBasicMaterial({ color: cor, transparent: true }));
    m.position.copy(p).setY(1);
    efeito(m, rnd(.4, .8), 'part', V3(rnd(-1, 1), rnd(.2, 1.5), rnd(-1, 1)).multiplyScalar(6 * tam));
  }
}
const camadaNum = $('#numeros');
let nums = [];
function numero(p, txt, cor, grande) {
  if (nums.length > 60) return;
  const el = document.createElement('div'); el.className = 'num' + (grande ? ' g' : ''); el.textContent = txt; el.style.color = cor;
  camadaNum.appendChild(el); nums.push({ el, p: p.clone().add(V3(rnd(-.4, .4), 2.6, 0)), t: .9 });
}
function limparCombate() {
  for (const l of [inimigos, projeteis, torres, drops, fx]) for (const o of l) scene.remove(o.mesh || o.obj);
  inimigos = []; projeteis = []; torres = []; drops = []; fx = []; S.chefe = null; if (P) P.dash = null;
  for (const n of nums) n.el.remove(); nums = [];
}

// ---------------- LOOP ----------------
const relogio = new THREE.Clock();
const tmp = V3();
const ray = new THREE.Raycaster(), plano = new THREE.Plane(V3(0, 1, 0), 0);
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(.05, relogio.getDelta());
  planeta.rotation.y += dt * .01;
  const agora = performance.now();
  for (const o of obstaculos) if (o.obj && o.obj.userData.flutua) o.obj.position.y = Math.sin(agora / 900 + o.pos.x) * .25;
  for (const g of giratorios) g.rotation.z += dt * .8, g.rotation.y += dt * .3;
  for (const f of flutuantes) { f.position.y = f.userData.flutua + Math.sin(S.tempo * .6 + f.id) * .3; f.rotation.y += dt * .15; }
  const suave = 1 - Math.pow(.002, dt);
  if (S.fase === 'menu') {
    const dist = Math.max(8, 6.4 / (Math.tan(camera.fov * Math.PI / 360) * camera.aspect));
    camera.position.lerp(tmp.set(0, 2.2, dist), suave); camera.lookAt(0, .8, 0);
    modelosVitrine.forEach((m, i) => {
      if (i === realce) { let d = -m.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); m.rotation.y += d * .12; } else m.rotation.y += dt * .6;
      Modelos.animar(m, dt, 0);
    });
  } else if (P) {
    if ((S.fase === 'lobby' || S.fase === 'masmorra') && !S.pausa) atualizar(dt);
    else Modelos.animar(P.mesh, dt, 0);
    if (mercadorMesh && S.fase === 'lobby') Modelos.animar(mercadorMesh, dt, 0);
    const z = S.zoom * (S.fase === 'lobby' ? 1.45 : 1);
    const fz = S.fase === 'lobby' ? P.pos.z * .7 - 3.5 : P.pos.z; // no lobby a câmera puxa para as portas
    camera.position.lerp(tmp.set(P.pos.x, 12 * z, fz + 10 * z), suave); camera.lookAt(P.pos.x, .6, fz - .5);
  }
  for (let i = nums.length - 1; i >= 0; i--) {
    const n = nums[i]; if (!S.pausa) { n.t -= dt; n.p.y += dt * 2; }
    const v = n.p.clone().project(camera);
    n.el.style.transform = `translate(${(v.x + 1) / 2 * cont.clientWidth}px,${(1 - v.y) / 2 * cont.clientHeight}px) translate(-50%,-50%)`;
    n.el.style.opacity = Math.min(1, n.t * 2);
    if (n.t <= 0) { n.el.remove(); nums.splice(i, 1); }
  }
  renderer.render(scene, camera);
  if (J.ui.quadro) J.ui.quadro(dt);
}
function atualizar(dt) {
  S.tempo += dt;
  const s = stats(), combate = S.fase === 'masmorra';
  const mv = V3((teclas.d ? 1 : 0) - (teclas.a ? 1 : 0) + toque.x, 0, (teclas.s ? 1 : 0) - (teclas.w ? 1 : 0) + toque.z);
  if (modoToque()) {
    // mira automática: inimigo mais próximo; sem inimigos, para onde o personagem anda
    if (mv.lengthSq() > .02) toque.dir.copy(mv).normalize();
    let alvoM = null, mdM = 18;
    for (const en of inimigos) { const d = plano2(en.pos, P.pos); if (d < mdM) { mdM = d; alvoM = en; } }
    if (alvoM) mouse.mundo.copy(alvoM.pos).setY(0); else mouse.mundo.copy(P.pos).addScaledVector(toque.dir, 6).setY(0);
  } else { ray.setFromCamera(new THREE.Vector2(mouse.x, mouse.y), camera); ray.ray.intersectPlane(plano, mouse.mundo); }
  mira.position.set(mouse.mundo.x, .05, mouse.mundo.z);
  // movimento
  let andando = 0;
  if (P.dash) {
    const passo = Math.min(P.dash.resta, 30 * dt); mover(P.pos, P.dash.dir.clone().multiplyScalar(passo), .5); P.dash.resta -= passo; andando = 1.4;
    for (const en of [...inimigos]) if (!P.dash.atingidos.has(en) && en.pos.distanceTo(P.pos) < 1.4 + en.r) { P.dash.atingidos.add(en); acertar(en, s.ataque * P.dash.mult, P.dash.hab, P.pos.clone()); }
    if (P.dash.resta <= 0) P.dash = null;
  } else if (mv.lengthSq() > .01) { const k = Math.min(1, mv.length()); mover(P.pos, mv.clone().normalize().multiplyScalar(s.velocidade * dt * k), .5); andando = k; }
  colidir(P.pos, .5);
  P.mesh.position.copy(P.pos);
  const olhar = combate ? mouse.mundo : andando ? P.pos.clone().add(mv) : null;
  if (olhar) { let dr = Math.atan2(olhar.x - P.pos.x, olhar.z - P.pos.z) - P.mesh.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); P.mesh.rotation.y += dr * Math.min(1, dt * 14); }
  Modelos.animar(P.mesh, dt, andando, combate && mouse.atirando);
  luzJog.position.set(P.pos.x, 4, P.pos.z);
  // interação (portas, mercador, baú, portais)
  let alvo = null, md = 1e9;
  for (const it of S.interativos) { if (!it.texto) continue; const d = plano2(it.pos, P.pos); if (d < it.raio && d < md) { md = d; alvo = it; } }
  if (alvo !== S.alvoInter || (alvo && $('#interacao').dataset.t !== alvo.texto)) {
    S.alvoInter = alvo; const b = $('#interacao'); b.hidden = !alvo;
    if (alvo) { b.innerHTML = `${alvo.ativo ? '<kbd>E</kbd> ' : ''}${esc(alvo.texto)}`; b.disabled = !alvo.ativo; b.dataset.t = alvo.texto; }
  }
  if (!combate) return atualizarHud();
  // recursos
  P.energia = Math.min(s.energia, P.energia + (5 + s.energia * .03) * dt);
  if (tem('regeneracao')) curar(s.vida * .02 * dt);
  P.invT -= dt; P.basicoT -= dt;
  for (const k in P.recargas) P.recargas[k] -= dt;
  if (P.escudoT > 0) { P.escudoT -= dt; if (P.escudoT <= 0) P.escudo = 0; }
  for (let i = P.curas.length - 1; i >= 0; i--) { const c = P.curas[i]; curar(c.porSeg * dt); c.t -= dt; if (c.t <= 0) P.curas.splice(i, 1); }
  if (mouse.atirando && P.basicoT <= 0) { usar(CLASSES[P.classe].basico, true); P.basicoT = CLASSES[P.classe].basico.recarga; }
  // salas: entrar numa sala não limpa tranca as portas e começa o combate
  if (!S.salaAtiva) { for (const sa of S.salas) if (!sa.limpa && !sa.ativa && plano2(P.pos, sa.c) < sa.r - 2) { ativarSala(sa); break; } }
  const sa = S.salaAtiva;
  if (sa) {
    if (sa.fila.length) { sa.spawnT -= dt; if (sa.spawnT <= 0) { gerarInimigo(sa.fila.shift(), sa); sa.spawnT = Math.max(.25, .55 - S.iAndar * .04); } }
    else if (!inimigos.length) { if (sa.onda < sa.ondas) { sa.proxT += dt; if (sa.proxT > 1.2) { sa.proxT = 0; proximaOnda(sa); } } else limparSala(sa); }
  }
  // inimigos
  for (const en of inimigos) {
    const st = en.st;
    if (st.queima > 0) { st.queima -= dt; en.vida -= st.queimaDps * dt; }
    if (st.radT > 0) { st.radT -= dt; en.vida -= st.radDps * st.radStack * dt; if (st.radT <= 0) st.radStack = 0; }
    if (en.vida <= 0) { matar(en); continue; }
    st.lento -= dt; st.congelado -= dt; st.atordoado -= dt; st.puxado -= dt; en.contatoT -= dt; en.danoT -= dt; en.disparoT -= dt;
    const preso = st.congelado > 0 || st.atordoado > 0, x0 = en.pos.x, z0 = en.pos.z;
    if (preso && en.pulo) { en.pulo = null; en.saltoY = 0; }
    if (st.puxado > 0) { const v = st.puxarPara.clone().sub(en.pos).setY(0); if (v.length() > .5) en.pos.addScaledVector(v.normalize(), 14 * dt); }
    else if (!preso) {
      const v = P.pos.clone().sub(en.pos).setY(0), dist = v.length();
      const vel = en.d.vel * (st.lento > 0 ? 1 - st.lentoAmt : 1) * (en.ataque ? .2 : 1), longe = en.d.distancia;
      if (en.d.salto) {
        // bote: agacha, salta em arco até perto do jogador e causa dano em área ao cair
        if (en.pulo) {
          const pl = en.pulo; pl.t += dt; const k = Math.min(1, pl.t / pl.dur);
          en.pos.addScaledVector(pl.dir, pl.vel * dt); en.saltoY = Math.sin(k * Math.PI) * 1.5;
          if (k >= 1) { en.pulo = null; en.saltoY = 0; onda(en.pos, 1.8, corHex(en.cor)); if (plano2(en.pos, P.pos) < en.r + 1.5) { danoJogador(en.dano * 1.2); en.contatoT = .8; } }
        } else {
          en.saltoT -= dt;
          if (en.saltoT <= 0 && dist < 11 && dist > 2.2) { en.pulo = { t: 0, dur: .6, dir: v.clone().normalize(), vel: Math.min(dist - 1, 8) / .6 }; en.saltoT = rnd(1.6, 2.6); }
          else en.pos.addScaledVector(v.clone().normalize(), vel * dt * (en.saltoT < .5 ? .2 : 1));
        }
      } else {
        if (longe && dist < longe) v.negate();
        if (!longe || Math.abs(dist - longe) > 1) en.pos.addScaledVector(v.clone().normalize(), vel * dt);
        // voadores fazem zigue-zague
        if (en.d.voa) en.pos.addScaledVector(tmp.set(-v.z, 0, v.x).normalize(), Math.sin(S.tempo * 3.5 + en.semente) * vel * .9 * dt);
      }
      if (longe) {
        en.tiroT -= dt;
        if (en.tiroT <= 0 && dist < 20) {
          en.tiroT = en.chefe ? 1.3 : 2.4; en.disparoT = .35;
          const d = P.pos.clone().sub(en.pos).setY(0).normalize(), n = en.chefe ? 5 : (en.d.rajada || 1) + (en.elite ? 2 : 0);
          for (let i = 0; i < n; i++) disparar(en.pos.clone().setY(1.2), d.clone().applyAxisAngle(EIXO_Y, n > 1 ? (i / (n - 1) - .5) * .9 : 0), en.d.rajada ? 10 : 13, en.dano, null, .3, 0, en.d.corTiro || 0xff4d6d, true);
        }
      }
      // corpo a corpo com preparo: arma o golpe (telegrafado), acerta na metade e se recupera
      if (en.ataque) {
        const at = en.ataque; at.t += dt;
        if (!at.feito && at.t >= at.dur * .5) { at.feito = true; if (dist < en.r + 1.4) { danoJogador(en.dano); onda(en.pos.clone().addScaledVector(v.clone().normalize(), en.r), .9, corHex(en.cor)); } }
        if (at.t >= at.dur) { en.ataque = null; en.contatoT = .3; }
      } else if (!en.pulo && dist < en.r + (longe ? .7 : 1) && en.contatoT <= 0) {
        if (longe) { danoJogador(en.dano); en.contatoT = .8; } else en.ataque = { t: 0, dur: en.chefe ? .85 : .6 };
      }
    }
    for (const o of inimigos) if (o !== en) { const v = en.pos.clone().sub(o.pos).setY(0), d = v.length(), m = en.r + o.r; if (d < m && d > 0) en.pos.addScaledVector(v.normalize(), (m - d) * .5); }
    colidir(en.pos, en.r * .8);
    const dc = plano2(en.pos, en.sala.c), lim = en.sala.r - .8 - en.r * .5;
    if (dc > lim) { en.pos.x = en.sala.c.x + (en.pos.x - en.sala.c.x) / dc * lim; en.pos.z = en.sala.c.z + (en.pos.z - en.sala.c.z) / dc * lim; }
    const ud = en.mesh.userData, cor = st.congelado > 0 ? 0x7fd8ff : st.queima > 0 ? 0xff7a2f : st.radStack > 0 ? 0xa6ff3d : st.lento > 0 ? 0x4a8cff : st.atordoado > 0 ? 0xb67bff : null;
    for (const m of ud.mats) { m.emissive.setHex(cor == null ? m.userData.c0 : cor); m.emissiveIntensity = cor == null ? m.userData.e0 : .8; }
    // animação do bicho: velocidade real de deslocamento (0..1,5), parada quando congelado/atordoado
    const andou = Math.hypot(en.pos.x - x0, en.pos.z - z0) / Math.max(1e-4, dt * en.d.vel);
    en.mov += (clamp(preso ? 0 : andou, 0, 1.5) - en.mov) * Math.min(1, dt * 8);
    if (!preso) en.animT += dt;
    // vira para o jogador com velocidade limitada; a velocidade de giro vira inclinação no modelo
    let dy = Math.atan2(P.pos.x - en.pos.x, P.pos.z - en.pos.z) - en.mesh.rotation.y;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    const passo = preso ? 0 : clamp(dy, -dt * 6, dt * 6); en.mesh.rotation.y += passo;
    en.giro += (passo / Math.max(dt, 1e-4) / 6 - en.giro) * Math.min(1, dt * 6);
    ud.animar(preso ? 0 : dt, en, en.mov, en.animT);
    ud.corpo.scale.lerp(tmp.set(1, 1, 1), .2);
    ud.fg.scale.x = ud.largura * Math.max(0, en.vida / en.vidaMax);
  }
  // torres
  for (let i = torres.length - 1; i >= 0; i--) {
    const t = torres[i]; t.t -= dt; t.cd -= dt; t.top.rotation.y += dt * 3;
    if (t.cd <= 0) {
      let al = null, mdd = 14;
      for (const en of inimigos) { const d = en.pos.distanceTo(t.mesh.position); if (d < mdd) { mdd = d; al = en; } }
      if (al) { t.cd = t.cad; disparar(t.mesh.position.clone().setY(1), al.pos.clone().sub(t.mesh.position).setY(0).normalize(), 30, t.dano, t.hab, .18, 0, t.cor); }
    }
    if (t.t <= 0) { scene.remove(t.mesh); torres.splice(i, 1); }
  }
  // projéteis: somem em obstáculos e fora da área andável (barreiras fechadas)
  for (let i = projeteis.length - 1; i >= 0; i--) {
    const p = projeteis[i]; p.vida -= dt; p.mesh.position.addScaledVector(p.vel, dt);
    let fim = p.vida <= 0 || !andavel(p.mesh.position, -.6) || (p.raio < 1 && bateObstaculo(p.mesh.position));
    if (p.inimigo) { if (!fim && p.mesh.position.distanceTo(tmp.copy(P.pos).setY(1)) < .9) { danoJogador(p.dano); fim = true; } }
    else if (!fim) for (const en of inimigos) {
      if (en.morto || p.atingidos.has(en)) continue;
      if (p.mesh.position.distanceTo(tmp.copy(en.pos).setY(en.r + .3)) < p.raio + en.r + .2) {
        p.atingidos.add(en); acertar(en, p.dano, p.hab, en.pos.clone());
        if (p.perfura-- <= 0) { fim = true; break; }
      }
    }
    if (fim) { scene.remove(p.mesh); projeteis.splice(i, 1); }
  }
  inimigos = inimigos.filter(en => {
    if (!en.morto) return true;
    // morte animada: tomba para trás e encolhe (fica no grupo do mundo, que é limpo ao trocar de cena)
    scene.remove(en.mesh); const ud = en.mesh.userData; ud.fg.visible = false; en.mesh.children.forEach(c => { if (c.isSprite) c.visible = false; });
    if (mundo) { mundo.add(en.mesh); caindo.push({ en, t: 0, lado: Math.random() < .5 ? -1 : 1 }); }
    return false;
  });
  for (let i = caindo.length - 1; i >= 0; i--) {
    const c = caindo[i], ud = c.en.mesh.userData; c.t += dt; const k = Math.min(1, c.t / .55), e = 1 - (1 - k) * (1 - k);
    ud.corpo.rotation.x = -e * 1.35; ud.corpo.rotation.z = c.lado * e * .35; ud.corpo.position.y = Math.sin(k * Math.PI) * .25 * c.en.r;
    ud.corpo.scale.setScalar(k < .6 ? 1 : 1 - (k - .6) / .4);
    if (!c.en.mesh.parent || k >= 1) { if (c.en.mesh.parent) c.en.mesh.parent.remove(c.en.mesh); caindo.splice(i, 1); }
  }
  // loot no chão
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i]; d.t -= dt; d.mesh.rotation.y += dt * 2; d.mesh.position.y = .7 + Math.sin(S.tempo * 3) * .15;
    if (d.mesh.position.distanceTo(tmp.copy(P.pos).setY(.7)) < 1.8) {
      if (P.inv.length >= CAPACIDADE_INVENTARIO) { if (!d.avisado) { aviso('Inventário cheio: venda ou descarte itens (C)', true); d.avisado = true; } continue; }
      P.inv.push(d.it); aviso(`Obtido: ${d.it.nome} (${Itens.rar(d.it).nome})`); d.t = 0;
    }
    if (d.t <= 0) { scene.remove(d.mesh); drops.splice(i, 1); }
  }
  // fx
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i], k = f.t / f.dur; f.t -= dt;
    if (f.modo === 'anel') f.obj.scale.setScalar(f.extra.inverso ? f.extra.r * k + .1 : f.extra.r * (1 - k) + .1);
    if (f.modo === 'part') { f.obj.position.addScaledVector(f.extra, dt); f.extra.y -= 12 * dt; }
    f.obj.material.opacity = Math.max(0, k);
    if (f.t <= 0) { scene.remove(f.obj); f.obj.geometry.dispose(); fx.splice(i, 1); }
  }
  atualizarHud();
}
function interagir() {
  const a = S.alvoInter; if (!a || !a.ativo || S.pausa) return false;
  S.alvoInter = null; $('#interacao').hidden = true; a.acao(); return true;
}
let ultimoToque = 0; // toques disparam no pointerdown (funciona com outro dedo no joystick); o click seguinte é ignorado
$('#interacao').addEventListener('pointerdown', e => { if (e.pointerType === 'touch') { ultimoToque = performance.now(); interagir(); } });
$('#interacao').addEventListener('click', () => { if (performance.now() - ultimoToque > 600) interagir(); });

// ---------------- MINIMAPA ----------------
function desenharMapa() {
  const svg = $('#mapa');
  if (S.fase !== 'masmorra' || !S.salas.length) { svg.setAttribute('hidden', ''); svg.innerHTML = ''; return; }
  svg.removeAttribute('hidden');
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const s of S.salas) { x0 = Math.min(x0, s.c.x - s.r); x1 = Math.max(x1, s.c.x + s.r); z0 = Math.min(z0, s.c.z - s.r); z1 = Math.max(z1, s.c.z + s.r); }
  const w = x1 - x0, h = z1 - z0, m = 4;
  svg.setAttribute('viewBox', `${x0 - m} ${z0 - m} ${w + m * 2} ${h + m * 2}`);
  const cor = s => s.ativa ? '#ff7a2f' : s.limpa ? '#5cffb0' : s.tipo === 'chefe' ? '#ff4d6d' : s.tipo === 'elite' ? '#ffb43d' : '#5a6a8a';
  svg.innerHTML = S.corredores.map(c => `<line x1="${c.a.x}" y1="${c.a.z}" x2="${c.b.x}" y2="${c.b.z}" stroke="${c.aberto ? '#5ce1ff' : '#2a3556'}" stroke-width="${LARG_CORREDOR * .8}"/>`).join('')
    + S.salas.map((s, i) => `<circle cx="${s.c.x}" cy="${s.c.z}" r="${s.r}" fill="${cor(s)}" fill-opacity=".3" stroke="${cor(s)}" stroke-width="1.4"/>`
      + `<text x="${s.c.x}" y="${s.c.z + s.r * .28}" text-anchor="middle" font-size="${s.r * .8}" fill="#e6eeff" font-family="Chakra Petch">${s.tipo === 'entrada' ? 'E' : s.tipo === 'chefe' ? '★' : i}</text>`).join('')
    + `<circle id="mapa-eu" r="${Math.max(w, h) * .03}" fill="#ffe45c" stroke="#050814" stroke-width="1"/>`;
}

// ---------------- HUD ----------------
function montarBarra() {
  if (!P) return;
  $('#barra').innerHTML = slots().map((h, i) => h
    ? `<button class="hab" data-i="${i}" style="--c:${ELEMENTOS[h.elem].cor}"><b>${TECLAS[i]}</b><span>${esc(h.nome)}</span><i class="cd"></i></button>`
    : `<div class="hab vazio"><b>${TECLAS[i]}</b><span>${i === 2 ? 'Classe secundária<br>nível ' + NIVEL_FUSAO : 'Suprema de fusão<br>nível ' + NIVEL_FUSAO}</span></div>`).join('');
  $('#titulo-classe').textContent = nomeClasse();
}
function atualizarHud() {
  if (!P) return;
  const s = stats();
  $('#vida').style.width = clamp(P.vida / s.vida * 100, 0, 100) + '%';
  $('#escudo').style.width = clamp(P.escudo / s.vida * 100, 0, 100) + '%';
  $('#energia').style.width = clamp(P.energia / s.energia * 100, 0, 100) + '%';
  $('#xp').style.width = (P.xp / xpProx() * 100) + '%';
  $('#txt-vida').textContent = `${Math.ceil(P.vida)} / ${s.vida}`;
  $('#txt-energia').textContent = `${Math.floor(P.energia)} / ${s.energia}`;
  $('#nivel').textContent = `Nível ${P.nivel}`;
  $('#creditos').textContent = `₢ ${P.creditos}`;
  const iS = S.salas.indexOf(S.salaAtiva), total = S.salas.length - 1;
  $('#onda').textContent = S.fase === 'lobby' ? 'Lobby da estação' : `Andar ${S.iAndar + 1} · ${S.salaAtiva ? (S.salaAtiva.tipo === 'chefe' ? 'sala do chefe' : `sala ${iS}/${total}`) : `${S.salas.filter(x => x.limpa).length - 1}/${total} salas limpas`}`;
  $('#inv-cont').textContent = `${P.inv.length}/${CAPACIDADE_INVENTARIO}`;
  $('#chefe').hidden = !S.chefe;
  if (S.chefe) { $('#chefe-nome').textContent = S.chefe.nome; $('#chefe-vida').style.width = clamp(S.chefe.vida / S.chefe.vidaMax * 100, 0, 100) + '%'; }
  const eu = document.getElementById('mapa-eu'); if (eu) { eu.setAttribute('cx', P.pos.x); eu.setAttribute('cy', P.pos.z); }
  slots().forEach((h, i) => {
    const b = document.querySelector(`.hab[data-i="${i}"]`); if (!b || !h) return;
    const r = Math.max(0, P.recargas[h.nome] || 0);
    b.querySelector('.cd').style.height = (r / (h.recarga * multRecarga()) * 100) + '%';
    b.classList.toggle('sem', P.energia < h.custo);
  });
}
function aviso(t, ruim) {
  const el = document.createElement('div'); el.className = 'aviso' + (ruim ? ' ruim' : ''); el.textContent = t;
  $('#avisos').prepend(el); setTimeout(() => el.remove(), 3200);
  while ($('#avisos').children.length > 4) $('#avisos').lastChild.remove();
}
function htmlEfeitos(h) {
  const efs = efeitosDe(h);
  return `<div class="ef-hab"><div class="ef-top"><strong>${esc(h.nome)}</strong><small>${h.custo != null ? h.custo + ' energia · ' + (h.recarga * multRecarga()).toFixed(1).replace('.0', '') + 's' : 'ataque básico'}</small></div>
    ${h.desc ? `<p>${esc(h.desc)}</p>` : ''}
    <ul>${efs.map(e => { const E = ELEMENTOS[e.elem]; return `<li style="--c:${E.cor}"><span class="chip">${E.efeito}${e.mod < 1 ? ' <small>resistido</small>' : e.mod > 1 ? ' <small class="fq">fraqueza</small>' : ''}</span>
      <span class="pct">${Math.round(e.chance * 100)}%</span><span class="int">×${e.intens.toFixed(2)}</span>
      ${e.avancado ? `<em title="${esc(E.avancado)}">avançado</em>` : `<small>${E.limiar - Math.round(e.afin)} p/ avançado</small>`}</li>`; }).join('')}</ul></div>`;
}
const tip = $('#tip');
$('#barra').addEventListener('mouseover', e => {
  const b = e.target.closest('.hab[data-i]'); if (!b) return;
  tip.innerHTML = htmlEfeitos(slots()[b.dataset.i]); tip.hidden = false;
  const r = b.getBoundingClientRect(), c = cont.getBoundingClientRect();
  tip.style.left = clamp(r.left - c.left + r.width / 2 - 150, 8, c.width - 308) + 'px'; tip.style.bottom = (c.bottom - r.top + 8) + 'px';
});
$('#barra').addEventListener('mouseout', () => tip.hidden = true);
const usarBotao = e => { const b = e.target.closest('.hab[data-i]'); if (b && S.fase === 'masmorra' && !S.pausa) usar(slots()[b.dataset.i]); };
$('#barra').addEventListener('pointerdown', e => { if (e.pointerType === 'touch') { ultimoToque = performance.now(); e.preventDefault(); usarBotao(e); } });
$('#barra').addEventListener('click', e => { if (performance.now() - ultimoToque > 600) usarBotao(e); });

// ---------------- FUSÃO ----------------
function abrirFusao() {
  S.pausa = true; $('#fusao').hidden = false;
  $('#fusao-lista').innerHTML = Object.keys(CLASSES).filter(k => k !== P.classe).map(k => {
    const f = FUSOES[chaveFusao(P.classe, k)], c = CLASSES[k];
    return `<button class="carta" data-sec="${k}" style="--c:${c.cor}">
      <small>${esc(CLASSES[P.classe].nome)} + ${esc(c.nome)}</small><h3>${esc(f.nome)}</h3>
      <p><b>Ganha:</b> ${esc(c.hab[0].nome)} (tecla R)</p>
      <p><b>Suprema:</b> ${esc(f.hab.nome)}: ${esc(f.hab.desc)} (tecla F)</p>
      <p class="tags">${Object.entries(f.bonus).map(([s, v]) => `+${v} ${NOMES_STAT[s]}`).join(' · ')}<br>${Object.entries(f.afin).map(([e, v]) => `<span style="color:${ELEMENTOS[e].cor}">+${v} ${ELEMENTOS[e].nome}</span>`).join(' · ')}</p></button>`;
  }).join('');
}
$('#fusao-lista').addEventListener('click', e => {
  const b = e.target.closest('[data-sec]'); if (!b) return;
  P.secundaria = b.dataset.sec; P.fusao = chaveFusao(P.classe, P.secundaria); invalidar();
  $('#fusao').hidden = true; S.pausa = sobreposicaoAberta(); relogio.getDelta();
  Modelos.recolorir(P.mesh, CLASSES[P.secundaria].cor);
  montarBarra(); aviso(`Fusão completa: ${FUSOES[P.fusao].nome}!`); if (S.fase === 'masmorra') onda(P.pos, 6, corHex(CLASSES[P.secundaria].cor));
  if (J.ui.atualizar) J.ui.atualizar();
});

// ---------------- MENU / FIM ----------------
$('#classes').innerHTML = Object.entries(CLASSES).map(([k, c], i) => `<button class="carta" data-classe="${k}" data-i="${i}" style="--c:${c.cor}">
  <h3>${esc(c.nome)}</h3><small>${esc(c.papel)}</small>
  <ul>${c.hab.map(h => `<li><b>${esc(h.nome)}</b> <span style="color:${ELEMENTOS[h.elem].cor}">${ELEMENTOS[h.elem].nome}</span></li>`).join('')}</ul>
  <p class="tags">Vida ${c.base.vida} · Ataque ${c.base.ataque} · Defesa ${c.base.defesa}</p></button>`).join('');
$('#classes').addEventListener('click', e => { const b = e.target.closest('[data-classe]'); if (b) iniciar(b.dataset.classe); });
const realcar = e => { const b = e.target.closest('[data-classe]'); const i = b ? +b.dataset.i : -1; if (i !== realce && i >= 0) Modelos.acao(modelosVitrine[i], 'conjurar', .8); realce = i; };
$('#classes').addEventListener('mouseover', realcar); $('#classes').addEventListener('focusin', realcar);
$('#classes').addEventListener('mouseleave', () => realce = -1);
function fimDeJogo() {
  S.fase = 'fim'; mira.visible = false; $('#hud').hidden = true; $('#fim').hidden = false; $('#interacao').hidden = true;
  $('#fim-txt').textContent = `${nomeClasse()} caiu no andar ${S.iAndar + 1} (${S.andar.nome}). Nível, itens e créditos foram mantidos.`;
}
$('#voltar').addEventListener('click', () => irLobby());
$('#reiniciar').addEventListener('click', () => {
  limparCombate(); scene.remove(P.mesh); P = null; S.fase = 'menu'; S.andar = null; document.body.dataset.fase = 'menu';
  ['#fim', '#hud', '#elevador'].forEach(q => $(q).hidden = true); $('#menu').hidden = false; vitrine.visible = true;
  cenarioMenu();
});
function cenarioMenu() { novoMundo(ANDARES[0].tema); giratorios.length = 0; mercadorMesh = null; mundo.add(chaoCircular(V3(), 22, ANDARES[0].tema)); contornarCena(mundo); desenharMapa(); }
const sobreposicaoAberta = () => ['#painel', '#loja', '#bau', '#fusao'].some(q => !$(q).hidden);

// ---------------- ENTRADA ----------------
renderer.domElement.addEventListener('pointermove', e => {
  const r = renderer.domElement.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) / r.width * 2 - 1; mouse.y = -(e.clientY - r.top) / r.height * 2 + 1;
});
renderer.domElement.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch' && e.button === 0 && S.fase === 'masmorra') mouse.atirando = true; });
// ---- controles de toque ----
function definirToque(sim) { if (sim) document.body.dataset.toque = '1'; else delete document.body.dataset.toque; }
if (matchMedia('(pointer: coarse)').matches) definirToque(true);
addEventListener('pointerdown', e => { if (e.pointerType === 'touch') definirToque(true); else if (e.pointerType === 'mouse') definirToque(false); }, true);
const joy = $('#joy'), pino = $('#joy-pino');
function moverJoy(e) {
  const R = joy.clientWidth / 2; let dx = e.clientX - toque.cx, dy = e.clientY - toque.cy; const d = Math.hypot(dx, dy);
  if (d > R) { dx *= R / d; dy *= R / d; }
  pino.style.transform = `translate(${dx}px,${dy}px)`;
  toque.x = d > 6 ? dx / R : 0; toque.z = d > 6 ? dy / R : 0;
}
joy.addEventListener('pointerdown', e => {
  toque.id = e.pointerId; joy.setPointerCapture(e.pointerId);
  const r = joy.getBoundingClientRect(); toque.cx = r.left + r.width / 2; toque.cy = r.top + r.height / 2; moverJoy(e); e.preventDefault();
});
joy.addEventListener('pointermove', e => { if (e.pointerId === toque.id) moverJoy(e); });
const soltarJoy = e => { if (e.pointerId !== toque.id) return; toque.id = null; toque.x = toque.z = 0; pino.style.transform = ''; };
joy.addEventListener('pointerup', soltarJoy); joy.addEventListener('pointercancel', soltarJoy);
const atq = $('#btn-atq');
atq.addEventListener('pointerdown', e => { atq.setPointerCapture(e.pointerId); mouse.atirando = true; atq.classList.add('on'); e.preventDefault(); });
for (const ev of ['pointerup', 'pointercancel']) atq.addEventListener(ev, () => { mouse.atirando = false; atq.classList.remove('on'); });
// pinça para zoom na área do jogo
const dedos = new Map(); let pinca0 = 0, zoom0 = 1;
const distDedos = () => { const [a, b] = [...dedos.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
renderer.domElement.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; dedos.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (dedos.size === 2) { pinca0 = distDedos(); zoom0 = S.zoom; } });
renderer.domElement.addEventListener('pointermove', e => { if (!dedos.has(e.pointerId)) return; dedos.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (dedos.size === 2) S.zoom = clamp(zoom0 * pinca0 / distDedos(), .55, 1.5); });
for (const ev of ['pointerup', 'pointercancel']) renderer.domElement.addEventListener(ev, e => dedos.delete(e.pointerId));
const btnTela = $('#btn-tela');
if (!document.fullscreenEnabled) btnTela.remove();
else btnTela.addEventListener('click', () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}));
renderer.domElement.addEventListener('wheel', e => { if (S.fase === 'masmorra' || S.fase === 'lobby') { S.zoom = clamp(S.zoom + Math.sign(e.deltaY) * .08, .55, 1.5); e.preventDefault(); } }, { passive: false });
addEventListener('pointerup', e => { if (e.pointerType !== 'touch') mouse.atirando = false; });
addEventListener('keydown', e => {
  if (e.target.matches('input, select, textarea')) return;
  const k = e.key.toLowerCase(); teclas[k] = true;
  if (S.fase !== 'masmorra' && S.fase !== 'lobby') return;
  if (!$('#fusao').hidden || !$('#bau').hidden) return;
  if (k === 'c' || k === 'i' || k === 'tab') { e.preventDefault(); if (!$('#loja').hidden) return; $('#painel').hidden ? J.ui.abrirPainel() : J.ui.fecharTudo(); return; }
  if (k === 'escape') { if (!$('#elevador').hidden) { $('#elevador').hidden = true; return; } return J.ui.fecharTudo(); }
  if (k === 'm' && S.fase === 'lobby' && !S.pausa) { $('#elevador').hidden ? abrirListaAndares() : ($('#elevador').hidden = true); return; }
  if (S.pausa) return;
  if (k === 'e' && interagir()) return;
  if (S.fase !== 'masmorra') return;
  if (k === ' ') { mouse.atirando = true; e.preventDefault(); }
  const i = TECLAS.indexOf(e.key.toUpperCase()); if (i >= 0 && slots()[i]) usar(slots()[i]);
  const n = '1234'.indexOf(e.key); if (n >= 0 && slots()[n]) usar(slots()[n]);
});
addEventListener('keyup', e => { const k = e.key.toLowerCase(); teclas[k] = false; if (k === ' ') mouse.atirando = false; });
addEventListener('blur', () => { for (const k in teclas) teclas[k] = false; mouse.atirando = false; });
$('#btn-painel').addEventListener('click', () => J.ui.abrirPainel());
$('#btn-andares').addEventListener('click', abrirListaAndares);

// ---------------- API PARA A INTERFACE (interface.js) E TESTES ----------------
const J = window.J = {
  S, get P() { return P; }, stats, afinidades, efeitosDe, slots, invalidar, aviso, nomeClasse, htmlEfeitos, xpProx, ganharXp, tem,
  equipar, desequipar, comprar, vender, renovarEstoque, recolherBau, criarModeloJogador, importarModelo, opcoesModelo, removerModelo,
  mudarVisual, restaurarVisual, multRecarga, sobreposicaoAberta, relogio, iniciar, entrarAndar, irLobby, montarBarra, atualizarHud, interagir,
  andarLiberado, get inimigos() { return inimigos; }, ui: {}
};
cenarioMenu();
redimensionar(); loop();
}
