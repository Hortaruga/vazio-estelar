// ============================================================
//  MODELOS — personagens estilo anime feitos de geometria procedural.
//  Sombreamento toon (3 tons) + contorno "inverted hull" + rosto desenhado em canvas.
//  Cada personagem tem um esqueleto simples (quadril, tronco, cabeça, ombros,
//  cotovelos, coxas, joelhos) animado por código: andar, respirar, atacar, conjurar.
// ============================================================
const Modelos = (() => {
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

  // ---------- materiais ----------
  const gradiente = (() => {
    const d = new Uint8Array([125, 125, 125, 255, 195, 195, 195, 255, 240, 240, 240, 255]);
    const t = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat);
    t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t;
  })();
  const cacheMat = {};
  function toon(cor, extra) {
    const k = cor + JSON.stringify(extra || {});
    if (!extra && cacheMat[k]) return cacheMat[k];
    const m = new THREE.MeshToonMaterial({ color: new THREE.Color(cor), gradientMap: gradiente, ...(extra || {}) });
    if (!extra) cacheMat[k] = m;
    return m;
  }
  const brilho = cor => new THREE.MeshBasicMaterial({ color: new THREE.Color(cor) });
  const cacheContorno = {};
  function matContorno(esp) {
    return cacheContorno[esp] || (cacheContorno[esp] = new THREE.ShaderMaterial({
      uniforms: { esp: { value: esp }, cor: { value: new THREE.Color(0x160f1f) } },
      vertexShader: 'uniform float esp; void main(){ vec3 p = position + normal * esp; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
      fragmentShader: 'uniform vec3 cor; void main(){ gl_FragColor = vec4(cor, 1.0); }',
      side: THREE.BackSide
    }));
  }
  // contorno de mangá: cópia da malha inflada pelas normais, desenhada só por trás
  function contornar(raiz, esp = .012) {
    const ms = []; raiz.traverse(o => { if (o.isMesh && !o.userData.semContorno) ms.push(o); });
    for (const m of ms) { const c = new THREE.Mesh(m.geometry, matContorno(esp)); c.userData.semContorno = true; c.raycast = () => {}; m.add(c); }
    return raiz;
  }

  // ---------- geometrias base ----------
  function torno(perfil, mat, seg = 18, aberto) {
    const g = new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(r, y)), seg);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); if (aberto) m.material = mat; return m;
  }
  // membro cônico com pivô no topo (cápsula afinada)
  function membro(rTopo, rBase, comp, mat) {
    const p = [], n = 5;
    for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI / 2; p.push([Math.cos(a) * rBase, -comp + Math.sin(a) * rBase]); }
    for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2; p.push([Math.cos(a) * rTopo, Math.sin(a) * rTopo]); }
    p[0][0] = 0.0001; p[p.length - 1][0] = 0.0001;
    return torno(p, mat, 14);
  }
  function esfera(r, mat, esc, seg = 16) {
    const g = new THREE.SphereGeometry(r, seg, Math.max(8, seg * .7 | 0));
    if (esc) g.scale(...esc);
    return new THREE.Mesh(g, mat);
  }
  function caixa(x, y, z, mat) { return new THREE.Mesh(new THREE.BoxGeometry(x, y, z), mat); }
  function cil(rt, rb, h, mat, seg = 12) { return new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); }
  function em(o, x, y, z) { o.position.set(x, y, z); return o; }
  function grupo(pai, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); if (pai) pai.add(g); return g; }

  // ---------- rosto desenhado ----------
  function texturaRosto(v) {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'), m = v.corpo === 'm', tinta = '#1b1424';
    const elipse = (x, y, rx, ry, cor) => { g.fillStyle = cor; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); };
    for (const lado of [-1, 1]) {
      const cx = 128 + lado * 54, cy = 112, ry = m ? 26 : 34;
      elipse(cx, cy, 31, ry, '#fdfbff');
      const gr = g.createLinearGradient(0, cy - ry, 0, cy + ry);
      gr.addColorStop(0, '#120a18'); gr.addColorStop(.5, v.olhos); gr.addColorStop(1, '#ffffff');
      elipse(cx, cy + 3, 21, ry - 4, gr);
      elipse(cx, cy + 4, 9, ry * .45, '#120a18');
      elipse(cx - lado * 7, cy - ry * .38, 7, 9, '#ffffff');
      elipse(cx + lado * 8, cy + ry * .45, 4, 4, '#ffffff');
      g.strokeStyle = tinta; g.lineCap = 'round';
      g.lineWidth = m ? 9 : 12; g.beginPath(); g.ellipse(cx, cy + 3, 35, ry + 5, 0, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
      if (!m) { g.lineWidth = 4; g.beginPath(); g.lineWidth = 6; g.moveTo(cx + lado * 33, cy - ry + 10); g.lineTo(cx + lado * 46, cy - ry); g.stroke(); }
      g.lineWidth = m ? 8 : 5; g.beginPath(); g.moveTo(cx - lado * 24, cy - ry - (m ? 12 : 18)); g.quadraticCurveTo(cx, cy - ry - (m ? 22 : 28), cx + lado * 30, cy - ry - (m ? 16 : 16)); g.stroke();
    }
    if (!v.acessorios.includes('mascara')) {
      g.strokeStyle = '#7a3a44'; g.lineWidth = 3; g.beginPath(); g.lineWidth = 4; g.moveTo(116, 218); g.quadraticCurveTo(128, m ? 221 : 225, 140, 218); g.stroke();
      if (!m) { elipse(58, 172, 22, 8, 'rgba(255,120,140,.3)'); elipse(198, 172, 22, 8, 'rgba(255,120,140,.3)'); }
    }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
  }

  // ---------- cabelo ----------
  function mecha(r, comp, mat, achatar = .55) {
    const g = new THREE.ConeGeometry(r, comp, 7); g.rotateX(Math.PI); g.translate(0, -comp / 2, 0); g.scale(1, 1, achatar);
    g.computeVertexNormals(); return new THREE.Mesh(g, mat);
  }
  function cabelo(cab, R, v, u) {
    const mat = toon(v.corCabelo, { side: THREE.DoubleSide }), hr = R * 1.08;
    cab.add(new THREE.Mesh(new THREE.SphereGeometry(hr, 24, 14, 0, Math.PI * 2, 0, 1.32), mat));
    cab.add(new THREE.Mesh(new THREE.SphereGeometry(hr, 24, 12, Math.PI / 2 + 1.25, Math.PI * 2 - 2.5, 1.1, v.cabelo === 'curto' ? .9 : 1.15), mat));
    // franja
    const n = v.cabelo === 'franja' ? 6 : 7;
    for (let i = 0; i < n; i++) {
      const f = -.95 + i / (n - 1) * 1.9, comp = (i % 2 ? .13 : .17) * (Math.abs(f) > .7 ? 1.5 : 1);
      const b = mecha(.075, comp, mat);
      b.position.set(Math.sin(f) * R * .97, R * .66, Math.cos(f) * R * .9);
      b.rotation.order = 'YXZ'; b.rotation.y = f; b.rotation.x = -.38;
      if (v.cabelo === 'franja') b.rotation.z = .35;
      cab.add(b);
    }
    // mechas laterais emoldurando o rosto
    for (const l of [-1, 1]) {
      const s = mecha(.07, v.cabelo === 'longo' ? .75 : v.corpo === 'm' ? .22 : .38, mat);
      s.position.set(l * R * .92, R * .35, R * .35); s.rotation.z = -l * .08; cab.add(s);
    }
    const cadeia = [];
    if (v.cabelo === 'rabo') {
      const base = grupo(cab, 0, R * .75, -R * .78);
      const laco = new THREE.Mesh(new THREE.TorusGeometry(.06, .025, 6, 16), toon(v.corLaco || '#c0392b')); laco.rotation.x = 1.2; base.add(laco);
      let pai = base;
      const segs = [[.1, .22, 2.0], [.11, .24, -.7], [.09, .24, -.5], [.06, .22, -.35]];
      for (const [r, c, rot] of segs) {
        const j = grupo(pai); j.rotation.x = rot; j.userData.base = rot;
        const m = esfera(r, mat, [1, c / r / 2, .8]); m.position.y = -c / 2; j.add(m);
        const prox = grupo(j, 0, -c * .9, 0); cadeia.push(j); pai = prox;
      }
    } else if (v.cabelo === 'coques') {
      for (const l of [-1, 1]) {
        const c = esfera(.12, mat); c.position.set(l * R * .72, R * .72, -R * .15); cab.add(c);
        const j = grupo(cab, l * R * .8, R * .55, -R * .25); j.userData.base = .2; j.rotation.x = .2;
        j.add(mecha(.06, .32, mat, .8)); cadeia.push(j);
        const anel = new THREE.Mesh(new THREE.TorusGeometry(.1, .018, 6, 16), brilho(v.acento)); anel.position.copy(c.position); anel.rotation.x = 1.3; cab.add(anel);
        u.acentos.push(anel.material);
      }
    } else if (v.cabelo === 'longo') {
      const j = grupo(cab, 0, R * .2, 0); j.userData.base = 0;
      const g = new THREE.CylinderGeometry(R * 1.02, R * 1.35, .95, 18, 3, true, Math.PI - 1.7, 3.4); g.translate(0, -.47, 0);
      j.add(new THREE.Mesh(g, mat)); cadeia.push(j);
      for (let i = 0; i < 5; i++) { const p = mecha(.09, .25, mat); const a = Math.PI - 1.2 + i * .6; p.position.set(Math.sin(a) * R * 1.3, -.9, Math.cos(a) * R * 1.3); j.add(p); }
    } else {
      // curto / franja: pontas espetadas no topo e na nuca
      const k = v.cabelo === 'curto' ? 10 : 6;
      for (let i = 0; i < k; i++) {
        const a = i / k * Math.PI * 2 + .3, el = .5 + (i % 3) * .25;
        const dir = V3(Math.sin(a) * Math.sin(el + .4), Math.cos(el + .4) + .2, Math.cos(a) * Math.sin(el + .4) - .35).normalize();
        const p = mecha(.085, .2, mat, .7); p.position.copy(dir).multiplyScalar(R * .95);
        p.quaternion.setFromUnitVectors(V3(0, -1, 0), dir); cab.add(p);
      }
    }
    u.cabelo = cadeia;
  }

  // ---------- montagem do personagem ----------
  function criar(v) {
    const u = { j: {}, cabelo: [], acentos: [], anim: { fase: 0, t: Math.random() * 10, acao: null, acaoT: 0, acaoDur: 1 }, estilo: v.estilo };
    const raiz = new THREE.Group(); raiz.userData = u;
    const J = u.j, m = v.corpo === 'm';
    const pele = toon(v.pele), top = toon(v.top), roupa = toon(v.roupa.cor, { side: THREE.DoubleSide });
    const perna = toon(v.calca || v.meia || v.pele), bota = toon(v.botas), luva = toon(v.luvas || v.pele);
    const acc = brilho(v.acento); u.acentos.push(acc);
    const quadrilY = 1.0; u.alturaQuadril = quadrilY;

    // quadril e pernas
    J.quadril = grupo(raiz, 0, quadrilY, 0);
    const pelve = torno([[0, -.13], [.17, -.1], [m ? .2 : .23, 0], [m ? .2 : .21, .1], [0, .12]], v.calca ? perna : top);
    pelve.geometry.scale(1, 1, .78); J.quadril.add(pelve);
    for (const [l, nome] of [[1, 'E'], [-1, 'D']]) {
      const coxa = grupo(J.quadril, l * .11, -.04, 0); J['coxa' + nome] = coxa;
      coxa.add(membro(.1, .075, .46, perna));
      const joelho = grupo(coxa, 0, -.46, 0); J['joelho' + nome] = joelho;
      joelho.add(membro(.074, .055, .44, perna));
      const b = membro(.088, .07, v.botaAlta ? .38 : .2, bota); b.position.y = v.botaAlta ? -.06 : -.24; joelho.add(b);
      const cano = new THREE.Mesh(new THREE.TorusGeometry(.088, .02, 6, 16), bota); cano.rotation.x = Math.PI / 2; cano.position.y = v.botaAlta ? -.06 : -.24; joelho.add(cano);
      const pe = esfera(.075, bota, [1, .75, 1.9]); pe.position.set(0, -.47, .06); joelho.add(pe);
    }
    // saia / avental / jaleco / robe / shorts
    const saias = {
      avental: [[.235, .1], [.26, -.08], [.3, -.32], [.33, -.5]],
      jaleco:  [[.24, .1], [.27, -.1], [.31, -.4], [.34, -.72]],
      robe:    [[.235, .1], [.28, -.15], [.36, -.55], [.42, -.92]],
      shorts:  [[.23, .08], [.25, -.06], [.26, -.16]]
    };
    if (saias[v.roupa.tipo]) { const s = torno(saias[v.roupa.tipo], roupa, 22); s.geometry.scale(1, 1, .85); J.quadril.add(s); }
    const cinto = new THREE.Mesh(new THREE.TorusGeometry(.235, .03, 6, 24), toon(v.cinto || '#5a3a24')); cinto.rotation.x = Math.PI / 2; cinto.scale.y = .85; cinto.position.y = .07; J.quadril.add(cinto);
    const fivela = caixa(.07, .06, .03, acc); fivela.position.set(0, .07, .21); fivela.userData.semContorno = true; J.quadril.add(fivela);
    if (v.acessorios.includes('laco')) {
      const lm = toon(v.cinto || '#7a4a2e');
      for (const l of [-1, 1]) { const a = esfera(.09, lm, [1.3, .8, .4]); a.position.set(l * .1, .1, -.22); a.rotation.z = l * .3; J.quadril.add(a);
        const f = mecha(.05, .26, lm, .4); f.position.set(l * .05, .06, -.22); f.rotation.z = l * .25; J.quadril.add(f); }
    }

    // tronco
    J.tronco = grupo(J.quadril, 0, .08, 0);
    const peito = m ? [[0, -.05], [.2, -.03], [.2, .12], [.22, .3], [.27, .45], [.26, .52], [.14, .6], [0, .62]]
                    : [[0, -.05], [.2, -.03], [.17, .14], [.2, .3], [.235, .4], [.22, .5], [.13, .59], [0, .61]];
    const torso = torno(peito, top, 18); torso.geometry.scale(1, 1, .72); J.tronco.add(torso);
    if (v.roupa.tipo === 'avental') { // peitilho do avental
      const pt = caixa(.28, .28, .02, roupa); pt.position.set(0, .26, .15); pt.rotation.x = -.05; J.tronco.add(pt);
    }
    if (v.roupa.tipo === 'jaleco' || v.casaco) {
      const c = torno([[.215, -.02], [.21, .14], [.24, .3], [.285, .46], [.2, .58]], toon(v.casaco || v.roupa.cor, { side: THREE.DoubleSide }), 18);
      c.geometry.scale(1, 1, .78); J.tronco.add(c);
    }
    if (v.acessorios.includes('mochila')) {
      const mo = caixa(.3, .36, .15, toon('#3a4150')); mo.position.set(0, .35, -.22); J.tronco.add(mo);
      const lz = caixa(.2, .04, .02, acc); lz.position.set(0, .38, -.3); lz.userData.semContorno = true; J.tronco.add(lz);
      const an = cil(.01, .01, .35, toon('#9aa3b5'), 5); an.position.set(.1, .65, -.24); J.tronco.add(an);
      const pt = esfera(.03, acc, null, 8); pt.position.set(.1, .83, -.24); pt.userData.semContorno = true; J.tronco.add(pt);
    }
    // pescoço e gola
    const pesc = cil(.055, .065, .14, pele, 10); pesc.position.y = .64; J.tronco.add(pesc);
    if (v.acessorios.includes('gola')) { const g = new THREE.Mesh(new THREE.TorusGeometry(.085, .035, 8, 18), top); g.rotation.x = Math.PI / 2; g.position.y = .62; J.tronco.add(g); }

    // braços
    const manga = v.mangas ? top : pele;
    for (const [l, nome] of [[1, 'E'], [-1, 'D']]) {
      const o = grupo(J.tronco, l * (m ? .3 : .27), .5, 0); J['ombro' + nome] = o;
      o.add(membro(.066, .055, .29, manga));
      if (v.acessorios.includes('ombreiras')) { const op = new THREE.Mesh(new THREE.SphereGeometry(.12, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), toon(v.armadura || '#8a93a8')); op.scale.set(1, .7, 1.05); op.position.y = .01; o.add(op);
        const lz = caixa(.12, .02, .02, acc); lz.position.set(l * .04, .06, .1); lz.userData.semContorno = true; o.add(lz); }
      const c = grupo(o, 0, -.29, 0); J['cotovelo' + nome] = c;
      c.add(membro(.053, .044, .26, v.mangas ? top : (v.acessorios.includes('faixas') ? toon(v.faixa || '#d8c39a') : pele)));
      const mao = grupo(c, 0, -.29, 0); J['mao' + nome] = mao;
      mao.add(esfera(.058, luva, [1, 1.15, .9]));
      if (v.luvas) { const pu = membro(.058, .05, .1, luva); pu.position.y = .1; mao.add(pu); }
    }

    // cabeça
    const R = .27;
    J.cabeca = grupo(J.tronco, 0, .68, 0);
    const hc = grupo(J.cabeca, 0, R * .95, .02);
    const cranio = esfera(R, pele, [1, 1.04, .97], 24); hc.add(cranio);
    const rosto = new THREE.Mesh(new THREE.SphereGeometry(R * 1.004, 28, 16, Math.PI / 2 - .72, 1.44, 1.2, 1.0),
      new THREE.MeshBasicMaterial({ map: texturaRosto(v), transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }));
    rosto.geometry.scale(1, 1.04, .97); rosto.userData.semContorno = true; hc.add(rosto);
    for (const l of [-1, 1]) { const or = esfera(.045, pele, [.5, 1, .8], 8); or.position.set(l * R * .98, -.02, -.02); hc.add(or); }
    cabelo(hc, R, v, u);
    if (v.acessorios.includes('tiara')) {
      const t = new THREE.Mesh(new THREE.TorusGeometry(R * 1.1, .024, 6, 32, Math.PI), toon(v.corTiara || '#d9b25a'));
      t.rotation.x = -.35; t.position.y = R * .05; hc.add(t);
    }
    if (v.acessorios.includes('oculos')) {
      const fita = new THREE.Mesh(new THREE.TorusGeometry(R * 1.1, .02, 6, 32), toon('#2a2a33')); fita.rotation.x = Math.PI / 2 - .5; fita.position.y = R * .35; hc.add(fita);
      for (const l of [-1, 1]) { const lente = cil(.065, .065, .05, toon('#3a3f4a'), 14); lente.rotation.x = Math.PI / 2 - .5; lente.position.set(l * .1, R * .78, R * .62); hc.add(lente);
        const vidro = new THREE.Mesh(new THREE.CircleGeometry(.05, 14), acc); vidro.position.set(l * .1, R * .78 + .012, R * .62 + .026); vidro.rotation.x = -.5; vidro.userData.semContorno = true; hc.add(vidro); }
    }
    if (v.acessorios.includes('visor')) {
      const vi = new THREE.Mesh(new THREE.SphereGeometry(R * 1.07, 20, 6, Math.PI / 2 - 1, 2, 1.25, .28), new THREE.MeshBasicMaterial({ color: new THREE.Color(v.acento), transparent: true, opacity: .55, side: THREE.DoubleSide }));
      vi.userData.semContorno = true; hc.add(vi); u.acentos.push(vi.material);
    }
    if (v.acessorios.includes('mascara')) {
      const mk = new THREE.Mesh(new THREE.SphereGeometry(R * 1.04, 20, 8, Math.PI / 2 - 1.1, 2.2, 1.78, .72), toon('#2d3138', { side: THREE.DoubleSide }));
      hc.add(mk);
      for (const l of [-1, 1]) { const f = cil(.045, .05, .07, toon('#4a505a'), 10); f.rotation.z = Math.PI / 2; f.rotation.y = l * .6; f.position.set(l * .16, -.14, .17); hc.add(f);
        const lz = new THREE.Mesh(new THREE.CircleGeometry(.03, 10), acc); lz.position.set(l * .2, -.14, .2); lz.rotation.y = l * .9; lz.userData.semContorno = true; hc.add(lz); }
    }

    // arma na mão direita
    arma(J.maoD, v, u, acc, raiz);
    contornar(raiz);
    return raiz;
  }

  function arma(mao, v, u, acc, raiz) {
    const metal = toon('#3b4152'), madeira = toon('#8a5a32'), g = grupo(mao);
    const glow = o => { o.userData.semContorno = true; return o; };
    if (v.arma === 'martelo') {
      const cabo = cil(.026, .03, .9, madeira, 8); cabo.position.y = -.3; g.add(cabo);
      const cab = caixa(.16, .16, .34, metal); cab.position.set(0, -.72, .05); g.add(cab);
      const pon = new THREE.Mesh(new THREE.ConeGeometry(.07, .18, 4), metal); pon.rotation.x = -Math.PI / 2; pon.position.set(0, -.72, -.2); g.add(pon);
      g.add(em(glow(caixa(.17, .03, .2, acc)), 0, -.72, .08));
      g.rotation.x = .25;
    } else if (v.arma === 'rifle') {
      const corpo = caixa(.08, .42, .12, metal); corpo.position.y = -.2; g.add(corpo);
      const cano = cil(.025, .025, .3, toon('#22252e'), 8); cano.position.y = -.55; g.add(cano);
      const cabo = caixa(.06, .1, .1, metal); cabo.position.set(0, 0, -.05); g.add(cabo);
      g.add(em(glow(caixa(.085, .2, .02, acc)), 0, -.22, .065));
      g.rotation.x = .15;
    } else if (v.arma === 'chave') {
      const cabo = cil(.03, .03, .55, metal, 8); cabo.position.y = -.2; g.add(cabo);
      const boca = new THREE.Mesh(new THREE.TorusGeometry(.08, .03, 6, 12, Math.PI * 1.5), toon('#c9a43a')); boca.position.y = -.52; boca.rotation.z = Math.PI * .75; g.add(boca);
      // drone ajudante
      const d = grupo(raiz, .55, 2.05, -.25); u.drone = d; d.userData.y0 = 2.05;
      d.add(esfera(.13, toon('#e8edf5'), [1, .8, 1]));
      const anel = new THREE.Mesh(new THREE.TorusGeometry(.19, .025, 6, 20), metal); anel.rotation.x = Math.PI / 2; d.add(anel);
      const olho = glow(esfera(.05, acc, null, 8)); olho.position.z = .11; d.add(olho);
    } else if (v.arma === 'cajado') {
      const h = cil(.025, .03, 1.6, toon('#4b3a6e'), 8); h.position.y = -.15; g.add(h);
      const garra = new THREE.Mesh(new THREE.TorusGeometry(.1, .02, 6, 14), toon('#d9b25a')); garra.position.y = .7; g.add(garra);
      const orbe = glow(esfera(.08, acc, null, 12)); orbe.position.y = .7; g.add(orbe); u.orbe = orbe;
      g.rotation.x = -.1;
    } else if (v.arma === 'seringa') {
      const cabo = cil(.022, .022, .5, metal, 8); cabo.position.y = -.05; g.add(cabo);
      const vidro = cil(.06, .06, .3, new THREE.MeshBasicMaterial({ color: new THREE.Color(v.acento), transparent: true, opacity: .55 }), 12); vidro.position.y = -.42; vidro.userData.semContorno = true; g.add(vidro);
      const ag = new THREE.Mesh(new THREE.ConeGeometry(.02, .35, 6), toon('#c5ccd8')); ag.rotation.x = Math.PI; ag.position.y = -.74; g.add(ag);
      for (const y of [-.27, -.57]) { const a = cil(.07, .07, .03, metal, 12); a.position.y = y; g.add(a); }
      g.rotation.x = .2;
    }
    return g;
  }

  // ---------- animação ----------
  function acao(raiz, tipo, dur = .35) { const a = raiz.userData.anim; a.acao = tipo; a.acaoT = a.acaoDur = dur; }
  function animar(raiz, dt, vel, mirando) {
    const u = raiz.userData, a = u.anim, J = u.j;
    a.t += dt; a.fase += dt * 10 * vel; a.acaoT = Math.max(0, a.acaoT - dt);
    const s = Math.sin(a.fase), resp = Math.sin(a.t * 2.2);
    J.coxaE.rotation.x = -s * .65 * vel; J.coxaD.rotation.x = s * .65 * vel;
    J.joelhoE.rotation.x = .05 + Math.max(0, Math.sin(a.fase - 1.4)) * 1.1 * vel;
    J.joelhoD.rotation.x = .05 + Math.max(0, Math.sin(a.fase - 1.4 + Math.PI)) * 1.1 * vel;
    J.quadril.position.y = u.alturaQuadril + Math.abs(Math.cos(a.fase)) * .05 * vel + resp * .006;
    J.tronco.rotation.x = .1 * vel + resp * .015; J.tronco.rotation.y = -s * .12 * vel;
    J.cabeca.rotation.x = -.05 * vel + resp * .02; J.cabeca.rotation.y = s * .06 * vel;
    let bE = s * .5 * vel, bD = -s * .5 * vel, zE = .12, zD = -.12, cE = -.25, cD = -.3;
    if (mirando && u.estilo !== 'golpe') { bD = -1.45; cD = -.05; }
    if (a.acaoT > 0) {
      const k = 1 - a.acaoT / a.acaoDur;
      if (a.acao === 'golpe') { bD = -2.9 + k * 3.3; cD = -.15; J.tronco.rotation.y += (k - .5) * .5; }
      else if (a.acao === 'mira') { bD = -1.45; cD = -.05; }
      else if (a.acao === 'conjurar') { const e = Math.sin(k * Math.PI); bE = bD = -2.5 * e; zE = .12 + .5 * e; zD = -.12 - .5 * e; cE = cD = -.2; }
    }
    J.ombroE.rotation.set(bE, 0, zE); J.ombroD.rotation.set(bD, 0, zD);
    J.cotoveloE.rotation.x = cE; J.cotoveloD.rotation.x = cD;
    u.cabelo.forEach((seg, i) => {
      seg.rotation.x = seg.userData.base + Math.sin(a.t * 2.6 + i * .9) * .05 + vel * .12 * (i ? 1 : .4);
      seg.rotation.z = Math.sin(a.fase * .5 + i) * .1 * vel;
    });
    if (u.drone) { u.drone.position.y = u.drone.userData.y0 + Math.sin(a.t * 2) * .1; u.drone.rotation.y += dt * 1.5; }
    if (u.orbe) u.orbe.scale.setScalar(1 + Math.sin(a.t * 5) * .15);
  }
  function recolorir(raiz, cor) { for (const m of raiz.userData.acentos) m.color.set(cor); }

  // ============================================================
  //  MODELOS IMPORTADOS (.glb / .gltf / .vrm)
  //  Aceita qualquer humanoide com esqueleto. Os ossos são reconhecidos pelo nome
  //  (Mixamo, VRoid/VRM, Blender/Rigify, Unity/Unreal) e animados pelo mesmo
  //  código dos modelos procedurais. Se o arquivo trouxer animações próprias
  //  chamadas idle / walk|run / attack, elas são usadas no lugar.
  // ============================================================
  const matContornoPele = {};
  function contornoSkin(esp) {
    return matContornoPele[esp] || (matContornoPele[esp] = new THREE.ShaderMaterial({
      uniforms: { esp: { value: esp }, cor: { value: new THREE.Color(0x160f1f) } },
      vertexShader: `#include <common>
        #include <skinning_pars_vertex>
        uniform float esp;
        void main(){
          #include <beginnormal_vertex>
          #include <skinbase_vertex>
          #include <skinnormal_vertex>
          #include <begin_vertex>
          #include <skinning_vertex>
          transformed += normalize(objectNormal) * esp;
          #include <project_vertex>
        }`,
      fragmentShader: 'uniform vec3 cor; void main(){ gl_FragColor = vec4(cor, 1.0); }',
      side: THREE.BackSide, skinning: true
    }));
  }
  function lerArquivo(buf) {
    return new Promise((ok, erro) => {
      if (!THREE.GLTFLoader) return erro(new Error('Carregador glTF não disponível'));
      new THREE.GLTFLoader().parse(buf, '', ok, erro);
    });
  }
  function classificarOsso(nome) {
    const raw = nome.toLowerCase();
    const lado = /left|(^|[_.\s:])l([_.\s]|$)|bip_l_|_l_/.test(raw) ? 'E' : /right|(^|[_.\s:])r([_.\s]|$)|bip_r_|_r_/.test(raw) ? 'D' : '';
    const n = raw.replace(/mixamorig|j_bip_|bip01|[^a-z]/g, '');
    if (/hips|pelvis/.test(n)) return 'quadril';
    if (/upperchest|chest|spine2/.test(n)) return 'peito';
    if (/spine/.test(n)) return 'tronco';
    if (/neck/.test(n)) return 'pescoco';
    if (/head/.test(n) && !/top|end|nub/.test(n)) return 'cabeca';
    if (/finger|thumb|index|middle|ring|pinky|little|toe|end|nub/.test(n)) return '';
    if (/forearm|lowerarm/.test(n)) return 'cotovelo' + lado;
    if (/upperarm|arm$/.test(n) && !/fore|lower/.test(n)) return 'ombro' + lado;
    if (/hand$/.test(n)) return 'mao' + lado;
    if (/upleg|upperleg|thigh/.test(n)) return 'coxa' + lado;
    if (/lowerleg|calf|shin|knee|leg$/.test(n)) return 'joelho' + lado;
    return '';
  }
  // gltf: resultado do GLTFLoader · op: { girar, toon }
  function deGLTF(gltf, op = {}) {
    const fonte = gltf.scene || gltf.scenes[0];
    const cena = THREE.SkeletonUtils ? THREE.SkeletonUtils.clone(fonte) : fonte;
    const raiz = new THREE.Group(), suporte = new THREE.Group(); raiz.add(suporte); suporte.add(cena);
    suporte.rotation.y = op.girar ? Math.PI : 0;
    // normaliza a altura para ~2,15 unidades e põe os pés no chão
    cena.updateMatrixWorld(true);
    let caixa = new THREE.Box3().setFromObject(cena), tam = caixa.getSize(new THREE.Vector3());
    const esc = 2.15 / Math.max(.01, tam.y); cena.scale.multiplyScalar(esc);
    cena.updateMatrixWorld(true); caixa = new THREE.Box3().setFromObject(cena);
    const centro = caixa.getCenter(new THREE.Vector3());
    cena.position.x -= centro.x; cena.position.z -= centro.z; cena.position.y -= caixa.min.y;
    const u = { tipo: 'importado', j: {}, cabelo: [], acentos: [], anim: { fase: 0, t: Math.random() * 10, acao: null, acaoT: 0, acaoDur: 1 }, estilo: op.estilo || 'mira', suporte, y0: 0 };
    raiz.userData = u;
    // materiais: toon + contorno (opcional), texturas exibidas como no arquivo
    const malhas = []; cena.traverse(o => { if (o.isMesh) malhas.push(o); });
    for (const m of malhas) {
      m.frustumCulled = false;
      const conv = mat => {
        if (mat.map) { mat.map.encoding = THREE.LinearEncoding; mat.map.needsUpdate = true; }
        if (!op.toon) return mat;
        return new THREE.MeshToonMaterial({ color: mat.color || new THREE.Color(1, 1, 1), map: mat.map || null, gradientMap: gradiente,
          transparent: mat.transparent, opacity: mat.opacity, alphaTest: mat.alphaTest || (mat.transparent ? 0 : .5), side: mat.side,
          skinning: !!m.isSkinnedMesh, morphTargets: !!mat.morphTargets, emissive: mat.emissive || new THREE.Color(0), emissiveMap: mat.emissiveMap || null });
      };
      m.material = Array.isArray(m.material) ? m.material.map(conv) : conv(m.material);
      if (op.toon) {
        const esp = .01 / (esc * (cena.scale.x / esc || 1));
        const espLocal = .012 / Math.max(1e-4, new THREE.Vector3().setFromMatrixScale(m.matrixWorld).x);
        if (m.isSkinnedMesh) {
          const c = new THREE.SkinnedMesh(m.geometry, contornoSkin(+espLocal.toFixed(5)));
          c.bind(m.skeleton, m.bindMatrix); c.bindMode = m.bindMode; c.frustumCulled = false;
          c.position.copy(m.position); c.quaternion.copy(m.quaternion); c.scale.copy(m.scale);
          m.parent.add(c);
        } else {
          const c = new THREE.Mesh(m.geometry, matContorno(+espLocal.toFixed(5))); m.add(c);
        }
      }
    }
    // ossos
    raiz.updateMatrixWorld(true);
    const invRaiz = new THREE.Matrix4().copy(raiz.matrixWorld).invert(), qRaizInv = new THREE.Quaternion().setFromRotationMatrix(invRaiz);
    cena.traverse(o => {
      if (!o.isBone) return;
      const k = classificarOsso(o.name); if (!k || u.j[k]) return;
      const pq = new THREE.Quaternion(); o.parent.getWorldQuaternion(pq); pq.premultiply(qRaizInv);
      u.j[k] = { osso: o, rest: o.quaternion.clone(), P: pq, Pinv: pq.clone().invert() };
    });
    // braços em T-pose: calcula quanto girar para baixo
    for (const l of ['E', 'D']) {
      const o = u.j['ombro' + l], c = u.j['cotovelo' + l]; if (!o || !c) continue;
      const a = o.osso.getWorldPosition(new THREE.Vector3()).applyMatrix4(invRaiz), b = c.osso.getWorldPosition(new THREE.Vector3()).applyMatrix4(invRaiz);
      const v = b.sub(a); o.base = -Math.atan2(v.x, -v.y) * .9;
    }
    u.temEsqueleto = !!(u.j.coxaE && u.j.coxaD);
    // animações embutidas
    if (gltf.animations && gltf.animations.length) {
      u.mixer = new THREE.AnimationMixer(cena);
      const achar = re => gltf.animations.find(c => re.test(c.name));
      const clips = { parado: achar(/idle|stand|parado/i) || gltf.animations[0], andar: achar(/walk|run|andar|correr/i), ataque: achar(/attack|slash|shoot|ataque/i) };
      u.clips = {}; for (const k in clips) if (clips[k]) u.clips[k] = u.mixer.clipAction(clips[k]);
      if (u.clips.ataque) { u.clips.ataque.setLoop(THREE.LoopOnce); u.clips.ataque.clampWhenFinished = false; }
      u.clips.parado.play(); u.clipAtual = 'parado';
    }
    return raiz;
  }
  const _q = new THREE.Quaternion(), _e = new THREE.Euler();
  function girarOsso(j, x, y, z) {
    if (!j) return;
    _q.setFromEuler(_e.set(x, y, z, 'XYZ'));
    j.osso.quaternion.copy(j.rest).premultiply(j.Pinv.clone().multiply(_q).multiply(j.P));
  }
  function animarImportado(raiz, dt, vel, mirando) {
    const u = raiz.userData, a = u.anim, J = u.j;
    a.t += dt; a.fase += dt * 10 * vel; a.acaoT = Math.max(0, a.acaoT - dt);
    if (u.mixer) {
      const alvo = a.acaoT > 0 && u.clips.ataque ? 'ataque' : vel > .1 && u.clips.andar ? 'andar' : 'parado';
      if (alvo !== u.clipAtual) { const de = u.clips[u.clipAtual], para = u.clips[alvo]; para.reset().play(); if (de) de.crossFadeTo(para, .2, false); u.clipAtual = alvo; }
      u.mixer.update(dt);
      if (u.clipAtual !== 'parado' || !u.temEsqueleto) return;
    }
    if (!u.temEsqueleto) { u.suporte.position.y = Math.abs(Math.sin(a.fase)) * .06 * vel; return; }
    const s = Math.sin(a.fase), resp = Math.sin(a.t * 2.2);
    girarOsso(J.coxaE, -s * .65 * vel, 0, 0); girarOsso(J.coxaD, s * .65 * vel, 0, 0);
    girarOsso(J.joelhoE, .05 + Math.max(0, Math.sin(a.fase - 1.4)) * 1.1 * vel, 0, 0);
    girarOsso(J.joelhoD, .05 + Math.max(0, Math.sin(a.fase - 1.4 + Math.PI)) * 1.1 * vel, 0, 0);
    u.suporte.position.y = Math.abs(Math.cos(a.fase)) * .05 * vel + resp * .006;
    girarOsso(J.tronco, .08 * vel + resp * .015, -s * .12 * vel, 0);
    girarOsso(J.cabeca, -.04 * vel, s * .05 * vel, 0);
    let bE = s * .5 * vel, bD = -s * .5 * vel, zE = .1, zD = -.1, cE = -.25, cD = -.3;
    if (mirando && u.estilo !== 'golpe') { bD = -1.45; cD = -.05; }
    if (a.acaoT > 0) {
      const k = 1 - a.acaoT / a.acaoDur;
      if (a.acao === 'golpe') { bD = -2.9 + k * 3.3; cD = -.15; }
      else if (a.acao === 'mira') { bD = -1.45; cD = -.05; }
      else if (a.acao === 'conjurar') { const e = Math.sin(k * Math.PI); bE = bD = -2.5 * e; zE = .1 + .5 * e; zD = -.1 - .5 * e; }
    }
    const oE = J.ombroE, oD = J.ombroD;
    girarOsso(oE, bE, 0, (oE ? oE.base || 0 : 0) + zE); girarOsso(oD, bD, 0, (oD ? oD.base || 0 : 0) + zD);
    girarOsso(J.cotoveloE, cE, 0, 0); girarOsso(J.cotoveloD, cD, 0, 0);
  }
  function relatorio(raiz) {
    const u = raiz.userData, achados = Object.keys(u.j);
    return { ossos: achados.length, esqueleto: u.temEsqueleto, animacoes: u.clips ? Object.keys(u.clips) : [] };
  }

  const animarQualquer = (r, dt, v, m) => r.userData.tipo === 'importado' ? animarImportado(r, dt, v, m) : animar(r, dt, v, m);
  return { criar, animar: animarQualquer, acao, recolorir, toon, contornar, lerArquivo, deGLTF, relatorio };
})();
