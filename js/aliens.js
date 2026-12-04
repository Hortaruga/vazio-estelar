// ============================================================
//  ALIENS — modelos procedurais dos inimigos, com animação própria.
//  Cada construtor monta o bicho dentro de um grupo e devolve:
//    { raio, altura, mats, animar(dt, en, mov, t) }
//  raio = tamanho de referência do modelo (o motor escala para o raio do inimigo)
//  mats = materiais de "pele" que piscam com os efeitos de status
// ============================================================
const Aliens = (() => {
  const PI = Math.PI;
  const toonE = (cor, k = .12, extra) => Modelos.toon(cor, { emissive: new THREE.Color(cor), emissiveIntensity: k, ...(extra || {}) });
  const glow = (cor, op) => new THREE.MeshBasicMaterial(op ? { color: new THREE.Color(cor), transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false } : { color: new THREE.Color(cor) });
  const tom = (cor, f) => '#' + new THREE.Color(cor).multiplyScalar(f).getHexString();
  const claro = (cor, f) => '#' + new THREE.Color(cor).lerp(new THREE.Color('#ffffff'), f).getHexString();
  const grp = (pai, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); if (pai) pai.add(g); return g; };
  const em = (o, x, y, z) => { o.position.set(x, y, z); return o; };
  function esf(r, mat, esc, seg = 14) { const g = new THREE.SphereGeometry(r, seg, Math.max(8, seg * .7 | 0)); if (esc) g.scale(...esc); return new THREE.Mesh(g, mat); }
  // segmento que sai do pivô para baixo (-y) ou para cima (+y)
  function seg(rt, rb, len, mat, cima, s = 8) { const g = new THREE.CylinderGeometry(cima ? rb : rt, cima ? rt : rb, len, s); g.translate(0, cima ? len / 2 : -len / 2, 0); return new THREE.Mesh(g, mat); }
  // cone com a base no pivô, apontando para +y
  function cone(r, h, mat, s = 6) { const g = new THREE.ConeGeometry(r, h, s); g.translate(0, h / 2, 0); return new THREE.Mesh(g, mat); }
  // corrente de segmentos (tentáculo, caule, cauda); devolve as juntas
  function corrente(pai, n, comp, r0, r1, mat, cima, ponta) {
    const juntas = []; let p = pai;
    for (let i = 0; i < n; i++) {
      const j = grp(p), ra = r0 + (r1 - r0) * i / n, rb = r0 + (r1 - r0) * (i + 1) / n;
      j.add(seg(ra, rb, comp, mat, cima)); if (i) j.add(esf(ra, mat, null, 8));
      juntas.push(j); p = grp(j, 0, (cima ? 1 : -1) * comp * .95, 0);
    }
    if (ponta) p.add(esf(r1 * 1.7, ponta, null, 10));
    juntas.fim = p; return juntas;
  }
  const sstep = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const lim = (x, a = -1, b = 1) => Math.min(b, Math.max(a, x));
  // fases de animação lidas do estado do inimigo (o motor só cuida dos tempos):
  //   ante = preparo do golpe, golpe = impacto e recuperação, carga = antes do tiro,
  //   recuo = logo depois do tiro, dano = tranco ao apanhar, giro = velocidade de virada, agacha = antes do bote
  function fases(en) {
    const f = { ante: 0, golpe: 0, carga: 0, recuo: 0, dano: 0, giro: 0, agacha: 0 };
    if (!en) return f;
    if (en.ataque) { const k = en.ataque.t / en.ataque.dur; f.ante = k < .5 ? sstep(0, .42, k) : 1 - sstep(.5, .6, k); f.golpe = k < .5 ? 0 : k < .6 ? sstep(.5, .6, k) : 1 - sstep(.6, 1, k); }
    if (en.d && en.d.distancia) f.carga = sstep(.5, .05, en.tiroT);
    f.recuo = lim((en.disparoT || 0) / .35, 0, 1); f.dano = lim((en.danoT || 0) / .3, 0, 1); f.giro = lim(en.giro || 0);
    if (en.d && en.d.salto && !en.pulo) f.agacha = sstep(.55, .1, en.saltoT);
    return f;
  }
  const ondular = (juntas, t, f, amp, fase = 0, extraX = 0) => juntas.forEach((j, i) => {
    j.rotation.x = Math.sin(t * f + i * .7 + fase) * amp + (i ? extraX : 0);
    j.rotation.z = Math.cos(t * f * .8 + i * .9 + fase) * amp * .6;
  });

  // ---------- DRONE SENTINELA: máquina flutuante com anel giratório ----------
  function drone(c, cor) {
    const metal = toonE('#4a5266', .08), claroM = Modelos.toon('#8a93a8'), pele = toonE(cor, .15);
    const corpo = grp(c, 0, 1.1, 0);
    corpo.add(esf(.36, metal, [1, .9, 1], 18));
    const faixa = new THREE.Mesh(new THREE.TorusGeometry(.36, .04, 6, 24), pele); faixa.rotation.x = PI / 2; corpo.add(faixa);
    const capuz = esf(.37, pele, [1, .55, 1], 16); capuz.geometry = new THREE.SphereGeometry(.37, 16, 8, 0, PI * 2, 0, 1.0); capuz.scale.y = .9; corpo.add(capuz);
    const lente = em(esf(.15, glow('#1b1424'), [1, 1, .5]), 0, 0, .31); corpo.add(lente);
    const iris = em(esf(.085, glow('#ffe45c'), [1, 1, .4]), 0, 0, .38); corpo.add(iris);
    const anel = grp(corpo), rodaAnel = new THREE.Mesh(new THREE.TorusGeometry(.6, .035, 6, 28), metal); rodaAnel.rotation.x = PI / 2; anel.add(rodaAnel);
    for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3, f = new THREE.Mesh(new THREE.BoxGeometry(.08, .24, .16), claroM); f.position.set(Math.cos(a) * .6, 0, Math.sin(a) * .6); f.rotation.y = -a; anel.add(f);
      anel.add(em(esf(.035, glow(cor)), Math.cos(a) * .6, .14, Math.sin(a) * .6)); }
    anel.rotation.z = .25;
    const jato = new THREE.Mesh(new THREE.ConeGeometry(.12, .4, 8), glow(claro(cor, .4), .8)); jato.rotation.x = PI; jato.position.y = -.5; corpo.add(jato);
    const ant = seg(.012, .012, .26, claroM, true); ant.position.y = .3; corpo.add(ant); corpo.add(em(esf(.03, glow(cor)), 0, .58, 0));
    // dois braços-garra: ombro > cotovelo > pinça de dois dedos
    const bracos = [];
    for (const l of [-1, 1]) {
      const o = grp(corpo, l * .3, -.12, .05); o.add(esf(.07, claroM, null, 10)); o.add(seg(.035, .03, .3, metal));
      const cot = grp(o, 0, -.29, 0); cot.add(esf(.05, claroM, null, 8)); cot.add(seg(.03, .025, .26, metal));
      const dedos = [];
      for (const d of [-1, 1]) { const dj = grp(cot, 0, -.26, 0); const g = cone(.025, .14, pele, 5); g.rotation.x = PI; dj.add(g); dj.rotation.x = d * .35; dedos.push({ dj, d }); }
      bracos.push({ o, cot, dedos, l });
    }
    let giroAnel = 0, oscila = 0;
    return { raio: .6, altura: 1.7, mats: [pele, metal], animar(dt, en, mov, t, f) {
      oscila += ((-f.giro * .5) - oscila) * Math.min(1, dt * 4);
      corpo.position.y = 1.1 + Math.sin(t * 3) * .12 + f.ante * .15 - f.golpe * .1;
      giroAnel += dt * (2.6 + f.ante * 14 + mov * 2); anel.rotation.y = giroAnel; anel.rotation.z = .25 + oscila * .4;
      corpo.rotation.x = mov * .3 - f.ante * .35 + f.golpe * .55 - f.dano * .5; corpo.rotation.z = oscila * .5;
      jato.scale.set(1, .7 + Math.random() * .5 + mov * .5 + f.golpe, 1);
      iris.scale.setScalar(1 + Math.sin(t * 6) * .15 + f.ante * .5); iris.material.color.setHex(f.ante > .3 ? 0xff4d4d : 0xffe45c);
      for (const b of bracos) {
        const bal = Math.sin(t * 2.2 + b.l) * .12;
        b.o.rotation.x = .25 + bal + mov * .35 - f.ante * 1.6 + f.golpe * 2.0 + f.dano * .6;
        b.o.rotation.z = b.l * (.25 + f.ante * .35 - f.golpe * .2);
        b.cot.rotation.x = -.6 - f.ante * .9 + f.golpe * .5 + Math.sin(t * 2.2 + b.l - .6) * .1;
        const abre = .3 + f.ante * .6 - f.golpe * .4;
        for (const d of b.dedos) d.dj.rotation.x = d.d * abre;
      }
    } };
  }

  // ---------- RASTEJANTE XENO: aranha-inseto de 6 patas ----------
  function rastejante(c, cor) {
    const pele = toonE(cor), esc = Modelos.toon(tom(cor, .42)), olho = glow('#ff3d5a');
    const corpo = grp(c, 0, .42, 0);
    const abd = em(esf(.3, pele, [1, .75, 1.35]), 0, .08, -.4); corpo.add(abd);
    for (let i = 0; i < 4; i++) { const s = cone(.045, .2, esc); s.position.set(i % 2 ? .08 : -.08, .28, -.22 - i * .14); s.rotation.x = -.6; corpo.add(s); }
    for (const z of [-.3, -.5]) { const f = new THREE.Mesh(new THREE.TorusGeometry(.24, .025, 6, 18), esc); f.position.set(0, .1, z); f.scale.set(1, .75, 1); corpo.add(f); }
    corpo.add(esf(.2, esc, [1.1, .85, 1.1]));
    const cab = grp(corpo, 0, .02, .26); cab.add(esf(.15, pele, [1.1, .8, 1.1]));
    for (const [x, y] of [[-.06, .06], [.06, .06], [0, .1]]) cab.add(em(esf(.033, olho), x, y, .12));
    const mand = [];
    for (const l of [-1, 1]) { const m = grp(cab, l * .06, -.04, .12); const k = cone(.03, .17, esc); k.rotation.x = PI / 2; k.rotation.y = -l * .3; m.add(k); mand.push(m); }
    const pernas = [], zs = [.18, .02, -.14];
    for (const l of [-1, 1]) for (let k = 0; k < 3; k++) {
      const quad = grp(corpo, l * .14, 0, zs[k]); quad.rotation.order = 'YZX';
      const g = new THREE.CylinderGeometry(.035, .03, .38, 7); g.rotateZ(PI / 2); g.translate(l * .19, 0, 0); quad.add(new THREE.Mesh(g, esc));
      const joelho = grp(quad, l * .38, 0, 0); joelho.add(esf(.04, esc, null, 8)); joelho.add(seg(.03, .022, .4, pele));
      const tibia = grp(joelho, 0, -.39, 0); tibia.add(esf(.03, esc, null, 8)); tibia.add(seg(.022, .008, .36, esc));
      const yaw = [-l * .55, 0, l * .55][k]; quad.rotation.y = yaw;
      pernas.push({ quad, joelho, tibia, l, k, yaw, off: ((k + (l > 0 ? 1 : 0)) % 2) * PI });
    }
    let f = 0, lag = 0;
    return { raio: .5, altura: .95, mats: [pele], animar(dt, en, mov, t, fs) {
      f += dt * 15 * Math.max(mov, .12);
      const empina = fs.ante - fs.golpe * .6;
      for (const p of pernas) {
        const ph = f + p.off, sobe = Math.max(0, Math.sin(ph)) * Math.min(1, mov + .1);
        let yaw = p.yaw + Math.cos(ph) * .32 * mov, ergue = .45 + sobe * .45 + fs.dano * .3, dobra = .55 - sobe * .4;
        if (p.k === 0) { ergue += fs.ante * 1.0 - fs.golpe * .5; yaw -= p.l * (fs.ante * .5 + fs.golpe * .3); dobra += fs.ante * .5 - fs.golpe * .6; }
        if (p.k === 2) ergue -= empina * .3;
        p.quad.rotation.y = yaw; p.quad.rotation.z = p.l * ergue;
        p.joelho.rotation.z = -p.l * dobra; p.tibia.rotation.z = -p.l * (.35 - sobe * .25 + fs.ante * .2);
      }
      corpo.position.y = .42 + Math.abs(Math.sin(f)) * .03 * mov + empina * .12;
      corpo.rotation.x = -empina * .55 - fs.dano * .3; corpo.rotation.z = Math.sin(f) * .05 * mov - fs.giro * .15;
      lag += (fs.giro * .5 - lag) * Math.min(1, dt * 3);
      abd.rotation.x = Math.sin(t * 3) * .06 + empina * .4; abd.rotation.y = lag + Math.sin(f * .5) * .12 * mov; abd.scale.y = 1 + Math.sin(t * 4) * .04;
      cab.rotation.x = empina * .3 - fs.golpe * .2; cab.rotation.y = -lag * .6;
      const abre = fs.ante > .2 ? .5 + fs.ante * .4 : fs.golpe > .2 ? -.15 : .15 + Math.sin(t * 9) * .18;
      mand.forEach((m, i) => m.rotation.y = (i ? -1 : 1) * abre);
    } };
  }

  // ---------- BRUTO BLINDADO: gorila-besouro que anda apoiado nos punhos ----------
  function bruto(c, cor) {
    const pele = toonE(cor), casco = Modelos.toon(tom(cor, .4)), olho = glow('#ff3d3d'), osso = Modelos.toon('#efe4cf');
    const quadril = grp(c, 0, .86, -.2), J = {};
    for (const [l, n] of [[1, 'E'], [-1, 'D']]) {
      const coxa = grp(quadril, l * .38, 0, 0); coxa.add(esf(.22, pele)); coxa.add(seg(.21, .17, .5, pele)); J['coxa' + n] = coxa;
      const joelho = grp(coxa, 0, -.48, 0); joelho.add(seg(.16, .13, .4, pele)); J['joelho' + n] = joelho;
      const pe = grp(joelho, 0, -.4, 0); pe.add(em(esf(.21, casco, [1.1, .55, 1.5]), 0, 0, .1)); J['pe' + n] = pe;
    }
    const tronco = grp(quadril, 0, .12, 0); tronco.rotation.x = .5;
    tronco.add(em(esf(.78, pele, [1.15, .95, .92], 20), 0, .65, 0));
    const costas = new THREE.Mesh(new THREE.SphereGeometry(.84, 20, 10, 0, PI * 2, 0, 1.25), casco); costas.scale.set(1.15, .95, .92); costas.position.y = .68; costas.rotation.x = -.95; tronco.add(costas);
    for (let i = 0; i < 3; i++) { const s = cone(.1, .42, casco); s.position.set((i - 1) * .32, 1.2, -.42 + Math.abs(i - 1) * .1); s.rotation.x = -.9; tronco.add(s); }
    const cab = grp(tronco, 0, .72, .74); cab.add(esf(.27, pele, [1.1, .9, 1.1]));
    const mand = em(esf(.22, casco, [1.2, .5, 1]), 0, -.15, .08); cab.add(mand);
    for (const l of [-1, 1]) { cab.add(em(esf(.05, olho), l * .11, .06, .22)); const p = cone(.04, .2, osso); p.position.set(l * .13, -.1, .22); p.rotation.set(-.3, 0, l * .3); cab.add(p); }
    const chifre = cone(.08, .35, casco); chifre.position.set(0, .18, .08); chifre.rotation.x = .6; cab.add(chifre);
    for (const [l, n] of [[1, 'E'], [-1, 'D']]) {
      const o = grp(tronco, l * .92, .95, .25); o.add(em(esf(.3, casco, [1, .72, 1]), 0, .05, 0)); o.add(seg(.2, .17, .7, pele)); J['ombro' + n] = o;
      const cot = grp(o, 0, -.68, 0); cot.add(esf(.17, pele)); cot.add(seg(.18, .22, .6, pele)); J['cot' + n] = cot;
      const mao = grp(cot, 0, -.62, 0); J['mao' + n] = mao;
      mao.add(em(esf(.32, casco, [1, .85, 1]), 0, -.14, 0));
      for (let i = 0; i < 3; i++) { const s = cone(.05, .16, osso); s.position.set((i - 1) * .13, -.1, .25); s.rotation.x = 1.3; mao.add(s); }
    }
    let f = 0, resp = 0; const bOmbro = -.55;
    return { raio: 1, altura: 2.35, mats: [pele], animar(dt, en, mov, t, fs) {
      f += dt * 8 * mov; const s = Math.sin(f), c = Math.cos(f); resp += dt;
      const ergue = fs.ante, bate = fs.golpe;
      // pernas: passada com joelho dobrando no balanço e pé sempre plano
      for (const [n, ph] of [['E', 0], ['D', PI]]) {
        const sw = Math.sin(f + ph), cx = -sw * .5 * mov - ergue * .25 + bate * .35, jx = Math.max(0, Math.sin(f + ph - 1.4)) * .8 * mov + ergue * .4;
        J['coxa' + n].rotation.x = cx; J['joelho' + n].rotation.x = jx; J['pe' + n].rotation.x = -(cx + jx) + .0;
      }
      // braços: andam apoiados nos punhos; no preparo sobem acima da cabeça, no golpe socam o chão
      const sobe = -2.6 * ergue + 1.9 * bate;
      J.ombroE.rotation.x = bOmbro + s * .55 * mov * (1 - ergue) + sobe; J.ombroD.rotation.x = bOmbro - s * .55 * mov * (1 - ergue) + sobe;
      J.ombroE.rotation.z = .15 + ergue * .35 - fs.dano * .3; J.ombroD.rotation.z = -.15 - ergue * .35 + fs.dano * .3;
      J.cotE.rotation.x = -.35 - Math.max(0, s) * .3 * mov - ergue * .7 + bate * .2; J.cotD.rotation.x = -.35 - Math.max(0, -s) * .3 * mov - ergue * .7 + bate * .2;
      J.maoE.rotation.x = J.maoD.rotation.x = .2 - ergue * .5 + bate * .4;
      // tronco: empina no preparo, despenca no golpe, gira contra a passada, respira
      quadril.position.y = .86 + Math.abs(c) * .07 * mov - bate * .12; quadril.rotation.z = s * .06 * mov; quadril.rotation.y = -s * .1 * mov;
      tronco.rotation.x = .5 + Math.sin(resp * 2) * .03 - ergue * .75 + bate * .45 - fs.dano * .3; tronco.rotation.y = s * .14 * mov; tronco.rotation.z = -fs.giro * .12;
      tronco.scale.set(1 + Math.sin(resp * 2) * .015, 1, 1 + Math.sin(resp * 2) * .015);
      cab.rotation.x = -(tronco.rotation.x - .5) * .6; cab.rotation.y = Math.sin(t * .9) * .2 * (1 - ergue) - tronco.rotation.y * .7;
      mand.rotation.x = ergue > .1 ? ergue * .6 : Math.max(0, Math.sin(t * 1.7)) * .25 + fs.dano * .4;
    } };
  }

  // ---------- ARTILHEIRO: água-viva flutuante com braços-canhão ----------
  function artilheiro(c, cor) {
    const pele = toonE(cor, .22, { side: THREE.DoubleSide }), escuro = Modelos.toon(tom(cor, .45)), luz = glow(claro(cor, .5));
    const corpo = grp(c, 0, 1.45, 0);
    const sino = new THREE.Mesh(new THREE.SphereGeometry(.56, 22, 12, 0, PI * 2, 0, PI * .55), pele); sino.scale.y = .85; corpo.add(sino);
    corpo.add(em(esf(.22, luz), 0, .12, 0));
    const borda = new THREE.Mesh(new THREE.TorusGeometry(.55, .03, 6, 30), glow(cor)); borda.rotation.x = PI / 2; borda.position.y = -.07; corpo.add(borda);
    for (let i = 0; i < 6; i++) { const a = i * 1.05, el = .55 + (i % 2) * .3; corpo.add(em(esf(.05, escuro, [1, .5, 1]), Math.sin(a) * Math.sin(el) * .55, Math.cos(el) * .47, Math.cos(a) * Math.sin(el) * .55)); }
    const tent = [];
    for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; tent.push({ j: corrente(grp(corpo, Math.cos(a) * .42, -.08, Math.sin(a) * .42), 5, .2, .045, .014, pele), fase: a }); }
    const bracos = [];
    for (const l of [-1, 1]) { const b = grp(corpo, l * .24, -.1, .3); b.rotation.x = -.9; bracos.push(corrente(b, 4, .2, .07, .04, escuro, false, glow('#ffe45c'))); }
    let arrasto = 0;
    return { raio: .6, altura: 2.2, mats: [pele], animar(dt, en, mov, t, fs) {
      arrasto += (mov - arrasto) * Math.min(1, dt * 2);
      corpo.position.y = 1.45 + Math.sin(t * 2) * .14 + fs.carga * .12 - fs.recuo * .08;
      corpo.rotation.x = arrasto * .25 - fs.recuo * .35 - fs.dano * .4; corpo.rotation.z = -fs.giro * .3;
      const p = Math.sin(t * 3), aperta = fs.carga * .18 - fs.recuo * .22;
      sino.scale.set(1 + .06 * p - aperta, .85 * (1 - .12 * p + aperta * 1.4), 1 + .06 * p - aperta);
      for (const tt of tent) { ondular(tt.j, t, 2.4 + fs.carga * 3, .22, tt.fase, arrasto * .3 - fs.carga * .25 + fs.recuo * .4); tt.j[0].rotation.x += -Math.cos(tt.fase) * arrasto * .3; }
      bracos.forEach((b, i) => { ondular(b, t, 1.6, .12 * (1 - fs.carga), i * 2); b[0].rotation.x += -.7 * fs.carga + .5 * fs.recuo; });
    } };
  }

  // ---------- LEVIATÃ: olho gigante com coroa de espinhos e tentáculos ----------
  function leviata(c, cor) {
    const pele = toonE(cor, .14), esc = Modelos.toon(tom(cor, .35)), dente = Modelos.toon('#f2eadf'), escl = Modelos.toon('#f4f0e6');
    const corpo = grp(c, 0, 2.9, 0);
    const massa = esf(1.45, pele, [1, .95, 1], 26); corpo.add(massa);
    const casco = new THREE.Mesh(new THREE.SphereGeometry(1.52, 24, 12, 0, PI * 2, 0, 1.3), esc); casco.rotation.x = -1.1; corpo.add(casco);
    const olho = grp(corpo, 0, .3, 1.15);
    olho.add(esf(.64, escl, [1, 1, .6], 22));
    const iris = em(esf(.42, glow('#ffe45c'), [1, 1, .35]), 0, 0, .3); olho.add(iris);
    const pupila = em(esf(.13, glow('#120a18'), [.45, 1.6, .3]), 0, 0, .44); olho.add(pupila);
    const palp = new THREE.Mesh(new THREE.TorusGeometry(.66, .1, 8, 28), esc); palp.scale.z = .5; palp.position.z = .05; olho.add(palp);
    for (let i = 0; i < 7; i++) { const a = -1.3 + i * 2.6 / 6, s = cone(.2, 1.1 - Math.abs(i - 3) * .12, esc); s.position.set(Math.sin(a) * .95, 1.05, Math.cos(a) * .95 - .35); s.rotation.set(-.35 - Math.cos(a) * .2, 0, -Math.sin(a) * .6); corpo.add(s); }
    const boca = grp(corpo, 0, -.75, 1.05); boca.add(esf(.42, glow('#1b0a14'), [1.2, .5, .6]));
    for (let i = 0; i < 9; i++) { const a = -1.1 + i * 2.2 / 8; const d = cone(.06, .22, dente); d.position.set(Math.sin(a) * .42, i % 2 ? .12 : -.12, Math.cos(a) * .2); d.rotation.x = i % 2 ? PI : 0; boca.add(d); }
    for (const [x, y] of [[-.85, .7], [.85, .7], [-1.1, -.1], [1.1, -.1]]) corpo.add(em(esf(.12, glow('#ffe45c')), x, y, Math.sqrt(Math.max(0, 1.45 * 1.45 - x * x - y * y)) * .95));
    const tent = [];
    for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2, b = grp(corpo, Math.cos(a) * 1, -1, Math.sin(a) * 1); b.rotation.set(Math.sin(a) * .5, 0, -Math.cos(a) * .5);
      tent.push({ j: corrente(b, 7, .42, .24, .05, pele, false, glow(claro(cor, .5))), fase: a }); }
    let pisca = 3, olhar = 0, olharAlvo = 0, olharT = 1;
    return { raio: 2.2, altura: 5.4, mats: [pele], animar(dt, en, mov, t, fs) {
      const ataca = Math.max(fs.carga, fs.ante), solta = Math.max(fs.recuo, fs.golpe);
      corpo.position.y = 2.9 + Math.sin(t * 1.2) * .25 + ataca * .3 - solta * .2; massa.scale.setScalar(1 + Math.sin(t * 1.8) * .025 + ataca * .04);
      corpo.rotation.x = -ataca * .15 + solta * .2 - fs.dano * .12; corpo.rotation.z = -fs.giro * .1;
      for (const tt of tent) ondular(tt.j, t, 1.3 + ataca * 2, .28, tt.fase, .12 - ataca * .3 + solta * .25);
      boca.scale.y = 1 + Math.max(0, Math.sin(t * 1.5)) * .3 + ataca * .5 + solta * .8;
      // olho: movimentos rápidos (sacadas), pisca de tempos em tempos e espreme ao apanhar
      olharT -= dt; if (olharT <= 0) { olharT = .6 + Math.random() * 1.4; olharAlvo = (Math.random() - .5) * .5; }
      olhar += (olharAlvo * (1 - ataca) - olhar) * Math.min(1, dt * 14); iris.position.x = olhar * .35; pupila.position.x = olhar * .42;
      pisca -= dt; if (pisca < -.16) pisca = 2 + Math.random() * 3;
      olho.scale.y = (pisca < 0 ? .12 : 1) * (1 - fs.dano * .6);
      pupila.scale.x = .45 + ataca * .35; iris.scale.setScalar(1 + Math.sin(t * 4) * .04 + ataca * .15);
    } };
  }

  // ---------- SALTADOR XENO: anfíbio-raptor que dá botes ----------
  function saltador(c, cor) {
    const pele = toonE(cor), barriga = Modelos.toon(claro(cor, .55)), esc = Modelos.toon(tom(cor, .45)), olho = glow('#ff9a3d'), crista = glow('#ffd23a');
    const corpo = grp(c, 0, .62, 0);
    corpo.add(esf(.42, pele, [.85, .8, 1.25])); corpo.add(em(esf(.36, barriga, [.75, .62, 1.1]), 0, -.1, .06));
    for (let i = 0; i < 4; i++) corpo.add(em(esf(.06, esc), (i % 2 ? .12 : -.12), .3, -.25 + i * .12));
    const cab = grp(corpo, 0, .26, .46); cab.add(esf(.27, pele, [1.15, .8, 1.05]));
    const mand = em(esf(.22, barriga, [1.1, .42, 1]), 0, -.12, .06); cab.add(mand);
    for (const l of [-1, 1]) { cab.add(em(esf(.085, olho), l * .17, .12, .12)); cab.add(em(esf(.04, glow('#120a18'), [.5, 1, .5]), l * .2, .13, .19)); }
    for (let i = 0; i < 5; i++) { const s = cone(.03, .32, crista); s.position.set((i - 2) * .07, .12, -.18); s.rotation.set(-1 + Math.abs(i - 2) * .1, 0, (i - 2) * -.3); cab.add(s); }
    const bracos = [];
    const raboB = grp(corpo, 0, .05, -.48); raboB.rotation.x = -1.25; const rabo = corrente(raboB, 4, .18, .1, .03, pele);
    for (const l of [-1, 1]) { const b = grp(corpo, l * .22, -.16, .32); b.add(seg(.05, .035, .22, pele)); b.rotation.x = -.6; const g = cone(.02, .08, esc); g.position.y = -.24; g.rotation.x = PI; b.add(g); bracos.push(b); }
    const pernas = [];
    for (const l of [-1, 1]) {
      const coxa = grp(corpo, l * .3, -.08, -.18); coxa.add(em(esf(.2, pele, [.8, 1.3, 1]), 0, -.1, .04));
      const joelho = grp(coxa, 0, -.28, .16); joelho.add(seg(.08, .06, .4, pele));
      const pe = grp(joelho, 0, -.4, 0); pe.add(em(esf(.09, esc, [1, .4, 2.3]), 0, 0, .13));
      pernas.push({ coxa, joelho, pe });
    }
    let pousoT = 0, tinha = false, fp = 0;
    return { raio: .7, altura: 1.45, mats: [pele], animar(dt, en, mov, t, fs) {
      const pulo = en && en.pulo, k = pulo ? Math.min(1, pulo.t / pulo.dur) : 0;
      if (tinha && !pulo) pousoT = .28; tinha = !!pulo; pousoT = Math.max(0, pousoT - dt);
      const amort = Math.sin(pousoT / .28 * PI), ag = Math.min(1, fs.agacha + amort * .8);
      fp += dt * 10 * mov;
      pernas.forEach((p, i) => {
        if (pulo) {
          // impulso (estica tudo) > encolhe no alto > estica para frente para pousar
          const imp = 1 - sstep(0, .25, k), enc = Math.sin(sstep(.1, .85, k) * PI), pre = sstep(.65, 1, k);
          p.coxa.rotation.x = -.9 + imp * 1.5 - enc * .6 - pre * .5; p.joelho.rotation.x = 1.6 - imp * 1.5 + enc * .5 - pre * .3; p.pe.rotation.x = -.7 + imp * 1.2 - enc * .2 + pre * .4;
        } else {
          const passo = Math.sin(fp + i * PI) * mov;
          p.coxa.rotation.x = -.9 - ag * .45 + passo * .35 + fs.golpe * .5; p.joelho.rotation.x = 1.6 + ag * .5 + Math.max(0, passo) * .3; p.pe.rotation.x = -.7 - ag * .1 - passo * .2;
        }
      });
      corpo.position.y = .62 + (en && en.saltoY || 0) - ag * .16 - (pulo ? 0 : Math.abs(Math.sin(fp)) * .05 * mov);
      corpo.rotation.x = pulo ? -.5 * Math.cos(k * PI) : Math.sin(t * 2) * .03 + ag * .25 + fs.golpe * .3 - fs.ante * .2 - fs.dano * .3;
      corpo.rotation.z = -fs.giro * .2;
      raboB.rotation.x = -1.25 - corpo.rotation.x * .8 + (pulo ? .3 * Math.sin(k * PI) : 0);
      bracos.forEach((b, i) => b.rotation.x = pulo ? -1.4 + Math.sin(k * PI) * .9 : -.6 + Math.sin(fp + i * PI) * .3 * mov - fs.ante * .6 + fs.golpe * .8);
      cab.rotation.x = -corpo.rotation.x * .5 - fs.ante * .3 + fs.golpe * .2;
      mand.scale.y = 1 + (fs.ante > .1 ? fs.ante * 1.4 : pulo ? .9 : Math.max(0, Math.sin(t * 2.3)) * .5);
      ondular(rabo, t, 3 + mov * 3, .2 + (pulo ? .15 : 0));
    } };
  }

  // ---------- VESPA DO VAZIO: inseto voador com ferrão luminoso ----------
  function vespa(c, cor) {
    const pele = toonE(cor, .18), preto = Modelos.toon('#241c2c'), olhoM = glow('#ff5c3d'), asaM = glow('#dff6ff', .35);
    const corpo = grp(c, 0, 1.5, 0);
    corpo.add(esf(.17, preto, [1, .95, 1.15]));
    const abd = grp(corpo, 0, -.02, -.14); abd.rotation.x = .5;
    abd.add(em(esf(.16, pele, [1, .9, 1.2]), 0, 0, -.12)); abd.add(em(esf(.15, preto, [1, .9, 1]), 0, 0, -.27)); abd.add(em(esf(.12, pele, [1, .9, 1.1]), 0, 0, -.4));
    const ferrao = cone(.04, .2, glow(claro(cor, .3))); ferrao.rotation.x = -PI / 2; ferrao.position.z = -.48; abd.add(ferrao);
    const cab = grp(corpo, 0, .02, .2); cab.add(esf(.12, preto));
    for (const l of [-1, 1]) {
      cab.add(em(esf(.075, olhoM, [.8, 1.2, 1]), l * .075, .03, .05));
      const an = seg(.008, .008, .22, preto, true); an.position.set(l * .04, .08, .06); an.rotation.set(.7, 0, -l * .3); cab.add(an);
      const md = cone(.02, .07, pele); md.position.set(l * .04, -.08, .08); md.rotation.x = 2.4; cab.add(md);
    }
    const asas = [];
    for (const l of [-1, 1]) for (const [z, tam] of [[.03, .34], [-.08, .26]]) {
      const piv = grp(corpo, l * .07, .12, z); const g = new THREE.CircleGeometry(tam, 14); g.scale(1, .36, 1); g.translate(l * tam, 0, 0);
      const m = new THREE.Mesh(g, asaM); m.rotation.x = -PI / 2; piv.add(m); asas.push({ piv, l });
    }
    const patas = [];
    for (let i = 0; i < 3; i++) for (const l of [-1, 1]) {
      const pj = grp(corpo, l * .08, -.12, .08 - i * .08); pj.add(seg(.012, .01, .13, preto)); pj.rotation.z = l * .4;
      const pj2 = grp(pj, 0, -.12, 0); pj2.add(seg(.01, .006, .13, preto)); patas.push({ pj, pj2, i, l });
    }
    let arr = 0;
    return { raio: .45, altura: 2.0, mats: [pele], animar(dt, en, mov, t, fs) {
      const bate = 42 + fs.ante * 20;
      for (const a of asas) a.piv.rotation.z = a.l * (Math.sin(t * bate + (a.l > 0 ? 0 : .4)) * .65 + .25);
      arr += (mov - arr) * Math.min(1, dt * 4);
      corpo.position.y = 1.5 + Math.sin(t * 5) * .15 + fs.ante * .25 - fs.golpe * .3;
      corpo.rotation.x = .35 * mov - fs.ante * .5 + fs.golpe * .6 - fs.dano * .6; corpo.rotation.z = -fs.giro * .5;
      // ferroada: ergue o abdome no preparo e chicoteia para baixo e para frente no golpe
      abd.rotation.x = .5 + Math.sin(t * 6) * .12 * (1 - fs.ante) + fs.ante * .5 - fs.golpe * 2.1;
      for (const p of patas) { p.pj.rotation.x = .3 + arr * .7 + Math.sin(t * 4 + p.i) * .1 - fs.ante * .4; p.pj2.rotation.x = .4 + arr * .4 + Math.sin(t * 4 + p.i - .7) * .15 + fs.golpe * .5; }
      cab.rotation.x = -corpo.rotation.x * .5;
    } };
  }

  // ---------- CUSPIDOR ÁCIDO: planta carnívora que cospe ----------
  function cuspidor(c, cor) {
    const pele = toonE(cor, .14), caule = Modelos.toon('#2f6a3a'), folha = Modelos.toon('#3f8a3a'), boca = glow('#d6ff5c'), dente = Modelos.toon('#f2eadf');
    c.add(em(esf(.36, caule, [1, .45, 1]), 0, .12, 0));
    for (let i = 0; i < 5; i++) { const a = i * 1.26, r = cone(.1, .62, caule); r.position.set(Math.cos(a) * .2, .1, Math.sin(a) * .2); r.rotation.set(Math.sin(a) * 1.35, 0, -Math.cos(a) * 1.35); c.add(r); }
    const folhas = [];
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .4, f = grp(c, Math.cos(a) * .2, .22, Math.sin(a) * .2); f.rotation.y = -a; const m = esf(.32, folha, [1.3, .07, .45]); m.position.x = .3; m.rotation.z = .35; f.add(m); folhas.push(f); }
    const base = grp(c, 0, .3, 0), haste = corrente(base, 3, .42, .13, .09, caule, true);
    const cab = grp(haste.fim, 0, .25, 0);
    cab.add(esf(.4, pele, [1, .92, 1.1], 18));
    for (let i = 0; i < 5; i++) cab.add(em(esf(.05, glow(claro(cor, .5))), Math.sin(i * 1.3) * .25, .3, Math.cos(i * 1.3) * .2 - .1));
    const frente = grp(cab, 0, 0, .3);
    frente.add(em(esf(.22, boca, [1, 1, .3]), 0, 0, .05));
    const petalas = [];
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2, p = grp(frente, Math.cos(a) * .24, Math.sin(a) * .24, 0); p.rotation.z = a - PI / 2;
      const m = esf(.2, pele, [.55, 1, .12]); m.position.y = .16; p.add(m); petalas.push(p); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2, d = cone(.025, .1, dente); d.position.set(Math.cos(a) * .2, Math.sin(a) * .2, .08); d.rotation.z = a + PI / 2; frente.add(d); }
    const atraso = haste.map(() => ({ x: 0, z: 0 }));
    return { raio: .8, altura: 2.1, mats: [pele], animar(dt, en, mov, t, fs) {
      const puxa = -fs.carga * .35 + fs.recuo * .45 - fs.dano * .3 - fs.ante * .3 + fs.golpe * .5;
      haste.forEach((j, i) => {
        // cada segmento persegue o alvo com atraso crescente (efeito de chicote)
        const ax = (i === 0 ? .25 : .12) + Math.sin(t * 1.6 + i) * .08 + puxa * (i + 1) * .35, az = Math.sin(t * 1.2 + i * .8) * .1 - fs.giro * .2;
        const a = atraso[i], k = Math.min(1, dt * (14 - i * 3.5)); a.x += (ax - a.x) * k; a.z += (az - a.z) * k;
        j.rotation.x = a.x; j.rotation.z = a.z;
      });
      cab.rotation.x = -.35 - fs.recuo * .3 + fs.carga * .25;
      cab.scale.setScalar(1 + fs.carga * .18 - fs.recuo * .1 + Math.sin(t * 2.5) * .02);
      petalas.forEach((p, i) => p.rotation.x = -.5 + fs.carga * .6 - fs.recuo * 1.1 - fs.ante * .6 - Math.sin(t * 3 + i * .5) * .1);
      folhas.forEach((f, i) => f.rotation.z = Math.sin(t * 2 + i) * .06 + fs.recuo * .25 + fs.dano * .2);
    } };
  }

  const tipos = { octa: drone, drone, spike: rastejante, rastejante, box: bruto, bruto, ico: artilheiro, artilheiro, boss: leviata, chefe: leviata, leviata, saltador, vespa, cuspidor };
  // monta o modelo em "pai"; devolve os dados de animação (com fallback para o drone)
  function criar(forma, pai, cor) {
    const raiz = grp(pai), g = grp(raiz), cs = typeof cor === 'number' ? '#' + cor.toString(16).padStart(6, '0') : cor;
    const a = (tipos[forma] || drone)(g, cs), proprio = a.animar, r = a.raio, peso = forma === 'boss' || forma === 'chefe' || forma === 'leviata' ? .4 : 1;
    g.traverse(o => { if (o.isMesh && o.material && o.material.isMeshBasicMaterial) o.userData.semContorno = true; });
    a.animar = (dt, en, mov, t) => {
      const f = fases(en);
      proprio(dt, en, mov, t, f);
      // camada comum: estica/achata no preparo e no impacto, tranco para trás ao apanhar, inclina na curva
      const sq = (f.ante * .1 - f.golpe * .07 + f.dano * .09 + f.carga * .05 - f.recuo * .06) * peso, resp = Math.sin(t * 2.2) * .012 * (1 - Math.min(1, mov));
      raiz.scale.set(1 + sq * .6, 1 - sq + resp, 1 + sq * .6);
      raiz.rotation.x = (-f.ante * .12 + f.golpe * .18 - f.dano * .28 - f.recuo * .1) * peso;
      raiz.rotation.z = -f.giro * .12 * peso;
      raiz.position.z = (f.golpe * .35 - f.ante * .12 - f.dano * .18) * r * peso;
    };
    a.grupo = raiz; return a;
  }
  return { criar, tipos: Object.keys(tipos) };
})();
