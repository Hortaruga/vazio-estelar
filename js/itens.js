// ============================================================
//  ITENS — geração de loot, conjuntos, bônus únicos, sinergias, preços, baú e ícones.
//  Só depende de data.js; o motor (game.js) consulta este módulo.
// ============================================================
const Itens = (() => {
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const r1 = v => Math.round(v * 10) / 10;
  const idx = id => RARIDADES.findIndex(r => r.id === id);
  let proxId = 1;

  // sorte > 0 multiplica o peso de cada raridade por (1 + sorte)^posição
  function rolarRaridade(sorte = 0, min = 'comum', max = 'mitico') {
    const a = idx(min), b = idx(max), pool = RARIDADES.slice(a, b + 1);
    const pesos = pool.map((r, i) => r.peso * Math.pow(1 + sorte, a + i));
    let x = Math.random() * pesos.reduce((s, p) => s + p, 0);
    for (let i = 0; i < pool.length; i++) if ((x -= pesos[i]) <= 0) return pool[i];
    return pool[pool.length - 1];
  }

  function gerar(nv, o = {}) {
    const rar = o.rar ? RARIDADES[idx(o.rar)] : rolarRaridade(o.sorte || 0, o.min, o.max);
    const slot = o.slot || pick(Object.keys(SLOTS)), sd = SLOTS[slot];
    const it = { id: proxId++, slot, rar: rar.id, nivel: nv, stats: {}, afin: {}, bonus: [], conjunto: null };
    it.stats[sd.principal] = sd.base * (1 + nv * .25) * rar.mult;
    const elems = Object.keys(ELEMENTOS);
    for (let i = 0; i < rar.afixos; i++) {
      if (i === 0 || Math.random() < (slot === 'nucleo' ? .7 : .45)) { // 1º afixo sempre elemental: todo item muda algum efeito
        const e = pick(elems); it.afin[e] = (it.afin[e] || 0) + Math.round(rnd(8, 18) * rar.mult * (1 + nv * .04));
      } else {
        const f = pick(AFIXOS_ATRIB); it.stats[f.stat] = (it.stats[f.stat] || 0) + f.por * (1 + nv * .2) * rar.mult * rnd(.8, 1.3);
      }
    }
    const chanceConj = { comum: 0, incomum: .08, raro: .2, epico: .35, lendario: .5, mitico: .6 }[rar.id];
    if (o.conjunto || Math.random() < chanceConj) {
      it.conjunto = o.conjunto || pick(Object.keys(CONJUNTOS));
      const e = CONJUNTOS[it.conjunto].elem; it.afin[e] = (it.afin[e] || 0) + Math.round(6 * rar.mult * (1 + nv * .04));
    }
    const nb = rar.id === 'mitico' ? 2 : rar.id === 'lendario' ? 1 : 0, ids = Object.keys(BONUS_UNICOS);
    while (it.bonus.length < nb) { const b = pick(ids); if (!it.bonus.includes(b)) it.bonus.push(b); }
    for (const k in it.stats) it.stats[k] = k === 'velocidade' ? Math.round(it.stats[k] * 100) / 100 : r1(it.stats[k]);
    const dom = Object.keys(it.afin).sort((x, y) => it.afin[y] - it.afin[x])[0];
    const base = o.base && sd.bases.includes(o.base) ? o.base : pick(sd.bases);
    it.base = base;
    it.nome = rar.id === 'mitico' ? `${base} «${pick(NOMES_MITICOS)}»`
      : it.conjunto ? `${base} ${CONJUNTOS[it.conjunto].sufixo}`
      : `${base} ${PREFIXO_ELEM[dom]}`;
    return it;
  }

  // ---------- combinações do equipamento ----------
  function conjuntos(equip) {
    const cont = {};
    for (const it of Object.values(equip)) if (it && it.conjunto) cont[it.conjunto] = (cont[it.conjunto] || 0) + 1;
    return Object.entries(cont).map(([id, n]) => ({ id, n, def: CONJUNTOS[id], ativos: [2, 4, 6].filter(k => n >= k) }));
  }
  // conjunto de ids especiais ativos (bônus únicos + efeitos de conjunto)
  function especiais(equip) {
    const s = new Set();
    for (const it of Object.values(equip)) if (it) for (const b of it.bonus || []) s.add(b);
    for (const c of conjuntos(equip)) for (const k of c.ativos) if (c.def['b' + k].esp) s.add(c.def['b' + k].esp);
    return s;
  }
  function sinergias(afin) { return REACOES.filter(r => afin[r.a] >= LIMIAR_SINERGIA && afin[r.b] >= LIMIAR_SINERGIA); }

  const preco = it => Math.round(RARIDADES[idx(it.rar)].preco * (1 + it.nivel * .15));
  const venda = it => Math.max(1, Math.round(preco(it) * MERCADOR.vendaFator));

  // ---------- baú do fim do andar ----------
  // Sempre vai do mais básico ao mais forte: 1 comum/incomum, alguns rolados, e um prêmio final épico+.
  function bau(iAndar, nv, sorte = 0) {
    const n = 4 + Math.floor(iAndar / 2), l = [];
    l.push(gerar(nv, { max: 'incomum' }));
    for (let i = 1; i < n - 1; i++) l.push(gerar(nv, { sorte: .5 + iAndar * .12 + sorte, max: 'lendario' }));
    const pMit = .04 + iAndar * .02 + sorte * .05, pLen = .18 + iAndar * .05 + sorte * .1, x = Math.random();
    l.push(gerar(nv + 1, { rar: x < pMit ? 'mitico' : x < pMit + pLen ? 'lendario' : 'epico' }));
    l.sort((a, b) => idx(a.rar) - idx(b.rar));
    return { itens: l, creditos: Math.round(60 * (1 + iAndar * .6) * rnd(.8, 1.3)) };
  }

  // ---------- ícones dos espaços (SVG traço) ----------
  const D = {
    cabeca: '<path d="M4 15a8 8 0 0 1 16 0v3H4z"/><path d="M8 15h8M12 7v4"/>',
    peito: '<path d="M7 4l2 2h6l2-2 4 4-3 3v9H6v-9L3 8z"/><path d="M12 6v14"/>',
    manoplas: '<path d="M7 21v-7l-2-3V7h2.5v4M9.5 11V4h2.5v7M12 11V5h2.5v6M14.5 11V7H17v8l-3 6"/>',
    pernas: '<path d="M7 3h10l-1 18h-3l-1-11-1 11H8z"/>',
    botas: '<path d="M8 3h5v10l6 3v4H6v-4l2-1z"/><path d="M6 18h13"/>',
    arma: '<path d="M14 3l7 7-10 10-3 1 1-3z"/><path d="M4 20l4-4M6 13l5 5"/>',
    secundaria: '<path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z"/><path d="M12 7v10"/>',
    modulo: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
    nucleo: '<circle cx="12" cy="12" r="5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>'
  };
  const icone = (slot, cor = 'currentColor') => `<svg viewBox="0 0 24 24" fill="none" stroke="${cor}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${D[slot]}</svg>`;

  return { gerar, conjuntos, especiais, sinergias, preco, venda, bau, icone, idx, rar: it => RARIDADES[idx(it.rar)] };
})();
