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
    return { raio: .6, altura: 1.7, mats: [pele, metal], animar(dt, en, mov, t) {
      corpo.position.y = 1.1 + Math.sin(t * 3) * .12; anel.rotation.y += dt * 2.6; corpo.rotation.x = mov * .3;
      jato.scale.set(1, .7 + Math.random() * .5, 1); iris.scale.setScalar(1 + Math.sin(t * 6) * .15);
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
      const joelho = grp(quad, l * .38, 0, 0); joelho.add(esf(.04, esc, null, 8)); joelho.add(seg(.03, .012, .68, pele)); joelho.rotation.z = -l * .25;
      const yaw = [-l * .55, 0, l * .55][k]; quad.rotation.y = yaw;
      pernas.push({ quad, l, yaw, off: ((k + (l > 0 ? 1 : 0)) % 2) * PI });
    }
    let f = 0;
    return { raio: .5, altura: .95, mats: [pele], animar(dt, en, mov, t) {
      f += dt * 15 * Math.max(mov, .15);
      for (const p of pernas) { p.quad.rotation.y = p.yaw + Math.sin(f + p.off) * .35 * mov; p.quad.rotation.z = p.l * (.55 + Math.max(0, Math.cos(f + p.off)) * .4 * mov); }
      corpo.position.y = .42 + Math.abs(Math.sin(f)) * .03 * mov;
      abd.rotation.x = Math.sin(t * 3) * .06; abd.scale.y = 1 + Math.sin(t * 4) * .04;
      mand.forEach((m, i) => m.rotation.y = (i ? -1 : 1) * (.15 + Math.sin(t * 9) * .18));
    } };
  }

  // ---------- BRUTO BLINDADO: gorila-besouro que anda apoiado nos punhos ----------
  function bruto(c, cor) {
    const pele = toonE(cor), casco = Modelos.toon(tom(cor, .4)), olho = glow('#ff3d3d'), osso = Modelos.toon('#efe4cf');
    const quadril = grp(c, 0, .86, -.2), J = {};
    for (const [l, n] of [[1, 'E'], [-1, 'D']]) {
      const coxa = grp(quadril, l * .38, 0, 0); coxa.add(esf(.22, pele)); coxa.add(seg(.21, .17, .5, pele)); J['coxa' + n] = coxa;
      const joelho = grp(coxa, 0, -.48, 0); joelho.add(seg(.16, .13, .4, pele)); joelho.add(em(esf(.21, casco, [1.1, .55, 1.5]), 0, -.4, .1)); J['joelho' + n] = joelho;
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
      const cot = grp(o, 0, -.68, 0); cot.add(esf(.17, pele)); cot.add(seg(.18, .25, .66, pele)); J['cot' + n] = cot;
      cot.add(em(esf(.32, casco, [1, .85, 1]), 0, -.76, 0));
      for (let i = 0; i < 3; i++) { const s = cone(.05, .16, osso); s.position.set((i - 1) * .13, -.72, .25); s.rotation.x = 1.3; cot.add(s); }
    }
    let f = 0; const bOmbro = -.55;
    return { raio: 1, altura: 2.35, mats: [pele], animar(dt, en, mov, t) {
      f += dt * 8 * mov; const s = Math.sin(f);
      J.coxaE.rotation.x = -s * .5 * mov; J.coxaD.rotation.x = s * .5 * mov;
      J.joelhoE.rotation.x = Math.max(0, Math.sin(f - 1.4)) * .8 * mov; J.joelhoD.rotation.x = Math.max(0, Math.sin(f - 1.4 + PI)) * .8 * mov;
      let aE = bOmbro + s * .55 * mov, aD = bOmbro - s * .55 * mov;
      if (en && en.contatoT > 0) { const k = Math.sin(Math.min(1, en.contatoT / .8) * PI); aE -= 2.1 * k; aD -= 2.1 * k; }
      J.ombroE.rotation.x = aE; J.ombroD.rotation.x = aD; J.ombroE.rotation.z = .15; J.ombroD.rotation.z = -.15;
      J.cotE.rotation.x = J.cotD.rotation.x = -.35;
      quadril.position.y = .86 + Math.abs(Math.cos(f)) * .07 * mov; tronco.rotation.x = .5 + Math.sin(t * 2) * .03;
      mand.rotation.x = Math.max(0, Math.sin(t * 1.7)) * .25; cab.rotation.y = Math.sin(t * .9) * .2;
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
    return { raio: .6, altura: 2.2, mats: [pele], animar(dt, en, mov, t) {
      corpo.position.y = 1.45 + Math.sin(t * 2) * .14;
      const disparo = en && en.tiroT > (en.chefe ? 1.3 : 2.4) - .3 ? 1 : 0, p = Math.sin(t * 3);
      sino.scale.set(1 + .06 * p + .15 * disparo, .85 * (1 - .12 * p - .2 * disparo), 1 + .06 * p + .15 * disparo);
      for (const tt of tent) ondular(tt.j, t, 2.4, .22, tt.fase, mov * .3);
      bracos.forEach((b, i) => ondular(b, t, 1.6, .12, i * 2));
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
    return { raio: 2.2, altura: 5.4, mats: [pele], animar(dt, en, mov, t) {
      corpo.position.y = 2.9 + Math.sin(t * 1.2) * .25; massa.scale.setScalar(1 + Math.sin(t * 1.8) * .025);
      for (const tt of tent) ondular(tt.j, t, 1.3, .28, tt.fase, .12);
      const disparo = en && en.tiroT > 1.0 ? 1 : 0;
      boca.scale.y = 1 + Math.max(0, Math.sin(t * 1.5)) * .3 + disparo * .6;
      pupila.scale.x = .45 + disparo * .3; iris.scale.setScalar(1 + Math.sin(t * 4) * .04);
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
    const raboB = grp(corpo, 0, .05, -.48); raboB.rotation.x = -1.25; const rabo = corrente(raboB, 4, .18, .1, .03, pele);
    for (const l of [-1, 1]) { const b = grp(corpo, l * .22, -.16, .32); b.add(seg(.05, .035, .22, pele)); b.rotation.x = -.6; const g = cone(.02, .08, esc); g.position.y = -.24; g.rotation.x = PI; b.add(g); }
    const pernas = [];
    for (const l of [-1, 1]) {
      const coxa = grp(corpo, l * .3, -.08, -.18); coxa.add(em(esf(.2, pele, [.8, 1.3, 1]), 0, -.1, .04));
      const joelho = grp(coxa, 0, -.28, .16); joelho.add(seg(.08, .06, .4, pele));
      const pe = grp(joelho, 0, -.4, 0); pe.add(em(esf(.09, esc, [1, .4, 2.3]), 0, 0, .13));
      pernas.push({ coxa, joelho, pe });
    }
    return { raio: .7, altura: 1.45, mats: [pele], animar(dt, en, mov, t) {
      const pulo = en && en.pulo, k = pulo ? Math.min(1, pulo.t / pulo.dur) : 0, est = pulo ? Math.sin(k * PI) : 0;
      const ag = pulo ? 0 : .5 + Math.sin(t * 3) * .05;
      for (const p of pernas) { p.coxa.rotation.x = -.9 + est * 1.4 + (1 - ag) * .1; p.joelho.rotation.x = 1.6 - est * 1.5; p.pe.rotation.x = -.7 + est * 1.1; }
      corpo.position.y = .62 + (en && en.saltoY || 0) - (pulo ? 0 : Math.abs(Math.sin(t * 7)) * .04 * mov);
      corpo.rotation.x = pulo ? -.5 * Math.cos(k * PI) : Math.sin(t * 2) * .03;
      mand.scale.y = 1 + Math.max(0, Math.sin(t * 2.3)) * .5; ondular(rabo, t, 3, .2);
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
    for (let i = 0; i < 3; i++) for (const l of [-1, 1]) { const p = seg(.012, .008, .22, preto); p.position.set(l * .08, -.12, .08 - i * .08); p.rotation.set(.3, 0, l * .4); corpo.add(p); }
    return { raio: .45, altura: 2.0, mats: [pele], animar(dt, en, mov, t) {
      for (const a of asas) a.piv.rotation.z = a.l * (Math.sin(t * 42 + (a.l > 0 ? 0 : .4)) * .65 + .25);
      corpo.position.y = 1.5 + Math.sin(t * 5) * .15; corpo.rotation.x = .35 * mov;
      abd.rotation.x = .5 + Math.sin(t * 6) * .12;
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
    return { raio: .8, altura: 2.1, mats: [pele], animar(dt, en, mov, t) {
      haste.forEach((j, i) => { j.rotation.x = (i === 0 ? .25 : .12) + Math.sin(t * 1.6 + i) * .08; j.rotation.z = Math.sin(t * 1.2 + i * .8) * .1; });
      const disparo = en && en.tiroT > 2.4 - .35 ? 1 : 0;
      cab.rotation.x = -.35 - disparo * .4;
      petalas.forEach(p => p.rotation.x = -.5 - disparo * .7 - Math.sin(t * 3) * .1);
      folhas.forEach((f, i) => f.rotation.z = Math.sin(t * 2 + i) * .06);
    } };
  }

  const tipos = { octa: drone, drone, spike: rastejante, rastejante, box: bruto, bruto, ico: artilheiro, artilheiro, boss: leviata, chefe: leviata, leviata, saltador, vespa, cuspidor };
  // monta o modelo em "pai"; devolve os dados de animação (com fallback para o drone)
  function criar(forma, pai, cor) {
    const g = grp(pai), cs = typeof cor === 'number' ? '#' + cor.toString(16).padStart(6, '0') : cor;
    const a = (tipos[forma] || drone)(g, cs);
    g.traverse(o => { if (o.isMesh && o.material && o.material.isMeshBasicMaterial) o.userData.semContorno = true; });
    a.grupo = g; return a;
  }
  return { criar, tipos: Object.keys(tipos) };
})();
