// ============================================================
//  INTERFACE — painel do personagem (equipamento com espaços visuais, atributos,
//  aparência, modelo 3D), loja do mercador e baú do fim do andar.
//  Conversa com o motor só pelo objeto J (game.js).
// ============================================================
{
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (k, v) => k === 'velocidade' ? v.toFixed(2).replace(/\.?0+$/, '') : k === 'critico' ? v.toFixed(1).replace('.0', '') : String(Math.round(v * 10) / 10);
const rarDe = it => Itens.rar(it);
const ORDEM_E = Object.keys(SLOTS).filter(k => SLOTS[k].lado === 'e'), ORDEM_D = Object.keys(SLOTS).filter(k => SLOTS[k].lado === 'd');
const PESO = { ataque: 3, defesa: 2.5, vida: .3, energia: .3, critico: 2, velocidade: 10 };
const pontuar = it => !it ? 0 : Object.entries(it.stats).reduce((s, [k, v]) => s + v * (PESO[k] || 1), 0)
  + Object.values(it.afin).reduce((s, v) => s + v * .5, 0) + (it.conjunto ? 6 : 0) + it.bonus.length * 15;

let aba = 'equip', sel = null, filtro = 'todos';

// ---------- abrir / fechar ----------
function pausar() { J.S.pausa = true; }
function fecharTudo() {
  for (const q of ['#painel', '#loja', '#bau']) if (q !== '#bau' || !bauAberto) $(q).hidden = true;
  J.S.pausa = J.sobreposicaoAberta(); J.relogio.getDelta(); J.montarBarra(); J.atualizarHud();
}
function abrirPainel(qualAba) {
  if (!J.P) return;
  if (qualAba) aba = qualAba;
  $('#painel').hidden = false; pausar(); sel = sel && acharSel() ? sel : null; render();
}
$('#fechar').addEventListener('click', fecharTudo);
$('#abandonar').addEventListener('click', () => { fecharTudo(); J.irLobby(); });
$('#abas').addEventListener('click', e => { const b = e.target.closest('[data-aba]'); if (b) { aba = b.dataset.aba; render(); } });

function render() {
  const P = J.P; if (!P) return;
  $('#p-titulo').textContent = J.nomeClasse();
  $('#p-sub').textContent = `Nível ${P.nivel} · XP ${Math.floor(P.xp)}/${J.xpProx()} · ₢ ${P.creditos} · ${P.inv.length}/${CAPACIDADE_INVENTARIO} itens`;
  $('#abandonar').hidden = J.S.fase !== 'masmorra';
  document.querySelectorAll('#abas [data-aba]').forEach(b => b.setAttribute('aria-selected', b.dataset.aba === aba));
  document.querySelectorAll('.aba').forEach(d => d.hidden = d.id !== 'aba-' + aba);
  if (aba === 'equip') renderEquip();
  else if (aba === 'atrib') renderAtrib();
  else if (aba === 'aparencia') renderAparencia();
  else renderModelo();
  const vaga = $(`#aba-${aba} .vaga-preview`);
  if (vaga && previa.canvas.parentNode !== vaga) vaga.prepend(previa.canvas);
  previa.ajustar();
}

// ---------- EQUIPAMENTO ----------
function acharSel() {
  if (!sel) return null; const P = J.P;
  if (sel.de === 'equip') return P.equip[sel.slot] || null;
  if (sel.de === 'inv') return P.inv.find(i => i.id === sel.id) || null;
  return null;
}
function botaoSlot(k) {
  const it = J.P.equip[k], r = it && rarDe(it), ativo = sel && sel.de === 'equip' && sel.slot === k;
  return `<button class="slot${it ? '' : ' livre'}${ativo ? ' sel' : ''}" data-slot="${k}" style="--r:${r ? r.cor : '#3a4566'}" title="${esc(SLOTS[k].nome)}${it ? ': ' + esc(it.nome) : ' (vazio)'}">
    <span class="ico">${Itens.icone(k, r ? r.cor : '#5a6a8a')}</span>
    <span class="s-txt"><small>${esc(SLOTS[k].nome)}</small><b>${it ? esc(it.nome) : 'Vazio'}</b>${it ? `<i>${r.nome} · nv ${it.nivel}${it.conjunto ? ' · ◆' : ''}</i>` : ''}</span></button>`;
}
function renderEquip() {
  const P = J.P;
  $('#slots-e').innerHTML = ORDEM_E.map(botaoSlot).join('');
  $('#slots-d').innerHTML = ORDEM_D.map(botaoSlot).join('');
  const s = J.stats();
  $('#mini-stats').innerHTML = Object.keys(NOMES_STAT).map(k => `<span><small>${NOMES_STAT[k]}</small><b>${fmt(k, s[k])}</b></span>`).join('');
  const cj = Itens.conjuntos(P.equip);
  $('#mini-conj').innerHTML = cj.length ? cj.map(c => `<span class="cj${c.n >= 2 ? ' on' : ''}" style="--c:${ELEMENTOS[c.def.elem].cor}">◆ ${esc(c.def.nome)} ${Math.min(c.n, 6)}/6</span>`).join('') : '<span class="vazio-txt">Nenhuma peça de conjunto equipada</span>';
  // filtros e inventário
  const usados = new Set(P.inv.map(i => i.slot));
  $('#filtros').innerHTML = `<button class="filtro" data-f="todos" aria-pressed="${filtro === 'todos'}">Todos <small>${P.inv.length}</small></button>`
    + Object.keys(SLOTS).filter(k => usados.has(k)).map(k => `<button class="filtro" data-f="${k}" aria-pressed="${filtro === k}" title="${esc(SLOTS[k].nome)}">${Itens.icone(k)}<small>${P.inv.filter(i => i.slot === k).length}</small></button>`).join('');
  if (filtro !== 'todos' && !usados.has(filtro)) filtro = 'todos';
  const lista = P.inv.filter(i => filtro === 'todos' || i.slot === filtro).sort((a, b) => Itens.idx(b.rar) - Itens.idx(a.rar) || b.nivel - a.nivel);
  $('#p-inv').innerHTML = lista.length ? lista.map(it => {
    const r = rarDe(it), melhor = pontuar(it) > pontuar(P.equip[it.slot]), ativo = sel && sel.de === 'inv' && sel.id === it.id;
    return `<button class="tile${ativo ? ' sel' : ''}" data-id="${it.id}" style="--r:${r.cor}" title="${esc(it.nome)} (${r.nome})">
      ${Itens.icone(it.slot, r.cor)}<small>${it.nivel}</small>${melhor ? '<i class="up" aria-label="melhor que o equipado">▲</i>' : ''}${it.conjunto ? '<u>◆</u>' : ''}</button>`;
  }).join('') + Array.from({ length: Math.max(0, (filtro === 'todos' ? CAPACIDADE_INVENTARIO : 0) - lista.length) }, () => '<span class="tile vaga"></span>').join('')
    : '<p class="vazio-txt">Nenhum item deste tipo.</p>';
  renderDetalhe();
}
function linhasItem(it, cmp) {
  const chaves = [...new Set([...Object.keys(it.stats), ...Object.keys(cmp ? cmp.stats : {})])];
  const st = chaves.map(k => {
    const v = it.stats[k] || 0, d = cmp ? v - (cmp.stats[k] || 0) : 0;
    if (!v && !d) return '';
    return `<li><span>${NOMES_STAT[k]}</span><b>${v ? '+' + fmt(k, v) : '—'}</b>${cmp && Math.abs(d) > .001 ? `<em class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '▲' : '▼'}${fmt(k, Math.abs(d))}</em>` : '<em></em>'}</li>`;
  }).join('');
  const els = [...new Set([...Object.keys(it.afin), ...Object.keys(cmp ? cmp.afin : {})])];
  const af = els.map(e => {
    const v = it.afin[e] || 0, d = cmp ? v - (cmp.afin[e] || 0) : 0, E = ELEMENTOS[e];
    if (!v && !d) return '';
    return `<li style="--c:${E.cor}"><span class="chip">${E.nome} <small>${E.efeito}</small></span><b>${v ? '+' + v : '—'}</b>${cmp && d ? `<em class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '▲' : '▼'}${Math.abs(d)}</em>` : '<em></em>'}</li>`;
  }).join('');
  return `<ul class="linhas">${st}</ul><ul class="linhas afl">${af}</ul>`;
}
function blocoConjunto(it, equip) {
  if (!it.conjunto) return '';
  const C = CONJUNTOS[it.conjunto], n = Object.values(equip).filter(x => x && x.conjunto === it.conjunto).length;
  return `<div class="conj" style="--c:${ELEMENTOS[C.elem].cor}"><b>◆ ${esc(C.nome)}</b> <small>${Math.min(n, 6)}/6 equipadas</small>
    <ul>${[2, 4, 6].map(k => `<li class="${n >= k ? 'on' : ''}"><span>${k} peças</span> ${esc(C['b' + k].desc)}</li>`).join('')}</ul></div>`;
}
function blocoBonus(it) {
  return it.bonus.length ? `<ul class="bonus">${it.bonus.map(b => `<li><b>✦ ${esc(BONUS_UNICOS[b].nome)}</b> ${esc(BONUS_UNICOS[b].desc)}</li>`).join('')}</ul>` : '';
}
function cartaItem(it, o = {}) {
  const r = rarDe(it);
  return `<div class="carta-item" style="--r:${r.cor}">
    <div class="ci-top"><span class="ico">${Itens.icone(it.slot, r.cor)}</span><div><strong>${esc(it.nome)}</strong>
    <small>${r.nome} · ${esc(SLOTS[it.slot].nome)} · nível ${it.nivel}</small></div></div>
    ${linhasItem(it, o.cmp)}${blocoConjunto(it, o.equip || J.P.equip)}${blocoBonus(it)}${o.rodape || ''}</div>`;
}
function renderDetalhe() {
  const P = J.P, it = acharSel(), d = $('#p-detalhe');
  if (!it) {
    d.innerHTML = `<div class="dica-det"><h3>Detalhes</h3><p>Clique num espaço do boneco ou num item do inventário para ver o que ele faz. Itens com <span class="up">▲</span> são melhores que o equipado no mesmo espaço (estimativa).</p>
      <p><b>◆ Conjuntos:</b> peças do mesmo conjunto dão bônus com 2, 4 e 6 equipadas.<br><b>✦ Bônus únicos:</b> Lendários têm 1 e Míticos têm 2.<br><b>Sinergia:</b> 40+ de afinidade nos dois elementos de uma reação dobra o dano dela.</p></div>`;
    return;
  }
  const equipado = sel.de === 'equip', cmp = equipado ? null : P.equip[it.slot];
  const acoes = equipado
    ? `<button class="mini" data-acao="desequipar">Desequipar</button>`
    : `<button class="mini prim" data-acao="equipar">Equipar${cmp ? ' (troca)' : ''}</button><button class="mini fraco" data-acao="descartar">Descartar</button>`;
  d.innerHTML = `<h3>${equipado ? 'Equipado' : 'No inventário'}${cmp ? ' <small>comparando com o equipado</small>' : ''}</h3>`
    + cartaItem(it, { cmp, rodape: `<p class="valor">Vale ₢ ${Itens.venda(it)} no mercador</p><div class="acoes">${acoes}</div>` })
    + (cmp ? `<h3 class="sub-det">Equipado agora</h3>` + cartaItem(cmp) : '');
}
$('#aba-equip').addEventListener('click', e => {
  const P = J.P;
  const s = e.target.closest('[data-slot]'); if (s) { sel = { de: 'equip', slot: s.dataset.slot }; if (!P.equip[s.dataset.slot]) { filtro = P.inv.some(i => i.slot === s.dataset.slot) ? s.dataset.slot : 'todos'; sel = null; } return renderEquip(); }
  const t = e.target.closest('.tile[data-id]'); if (t) { sel = { de: 'inv', id: +t.dataset.id }; return renderEquip(); }
  const f = e.target.closest('[data-f]'); if (f) { filtro = f.dataset.f; return renderEquip(); }
  const a = e.target.closest('[data-acao]'); if (!a) return;
  const it = acharSel(); if (!it) return;
  if (a.dataset.acao === 'equipar') { J.equipar(it.id); sel = { de: 'equip', slot: it.slot }; }
  else if (a.dataset.acao === 'desequipar') { J.desequipar(it.slot); sel = { de: 'inv', id: it.id }; }
  else if (a.dataset.acao === 'descartar') { P.inv = P.inv.filter(x => x !== it); sel = null; J.aviso(`Descartado: ${it.nome}`); }
  render();
});
$('#aba-equip').addEventListener('dblclick', e => {
  const t = e.target.closest('.tile[data-id]'); if (t) { const it = J.P.inv.find(i => i.id === +t.dataset.id); if (it) { J.equipar(it.id); sel = { de: 'equip', slot: it.slot }; render(); } }
});

// ---------- ATRIBUTOS E EFEITOS ----------
function renderAtrib() {
  const P = J.P, s = J.stats(), a = J.afinidades();
  $('#p-stats').innerHTML = Object.entries(NOMES_STAT).map(([k, n]) => `<li><span>${n}</span><b>${fmt(k, s[k])}</b></li>`).join('');
  $('#p-afin').innerHTML = Object.entries(ELEMENTOS).map(([k, E]) => `<li style="--c:${E.cor}"><span>${E.nome}<small>${E.efeito}</small></span>
    <span class="bar"><i style="width:${Math.min(100, a[k])}%"></i><u style="left:${LIMIAR_SINERGIA}%" title="sinergia"></u><u style="left:${E.limiar}%;background:#fff" title="avançado"></u></span><b>${a[k]}</b></li>`).join('');
  $('#p-efeitos').innerHTML = [CLASSES[P.classe].basico, ...J.slots().filter(Boolean)].map(J.htmlEfeitos).join('');
  const cj = Itens.conjuntos(P.equip);
  $('#p-conj').innerHTML = Object.entries(CONJUNTOS).map(([id, C]) => {
    const n = (cj.find(c => c.id === id) || { n: 0 }).n;
    return `<li class="${n ? '' : 'apagado'}" style="--c:${ELEMENTOS[C.elem].cor}"><b>◆ ${esc(C.nome)}</b> <small>${Math.min(n, 6)}/6 · ${ELEMENTOS[C.elem].nome}</small>
      <ul>${[2, 4, 6].map(k => `<li class="${n >= k ? 'on' : ''}"><span>${k}</span> ${esc(C['b' + k].desc)}</li>`).join('')}</ul></li>`;
  }).join('');
  const bon = [...new Set(Object.values(P.equip).flatMap(i => i ? i.bonus : []))];
  $('#p-bonus').innerHTML = bon.length ? bon.map(b => `<li><b>✦ ${esc(BONUS_UNICOS[b].nome)}</b> ${esc(BONUS_UNICOS[b].desc)}</li>`).join('') : '<li class="vazio-txt">Nenhum. Itens Lendários e Míticos trazem bônus únicos.</li>';
  const sin = Itens.sinergias(a);
  $('#p-reacoes').innerHTML = REACOES.map(r => {
    const on = sin.includes(r), A = ELEMENTOS[r.a], B = ELEMENTOS[r.b];
    return `<li class="${on ? 'on' : ''}"><strong>${esc(r.nome)}</strong> <small><span style="color:${A.cor}">${A.nome} ${a[r.a]}</span> + <span style="color:${B.cor}">${B.nome} ${a[r.b]}</span></small><br>${esc(r.desc)}
      ${on ? '<em>Sinergia ativa: dano ×2</em>' : `<small>Sinergia com ${LIMIAR_SINERGIA}+ nos dois</small>`}</li>`;
  }).join('');
}

// ---------- APARÊNCIA ----------
const OP = {
  corpo: [['f', 'Feminino'], ['m', 'Masculino']],
  cabelo: [['rabo', 'Rabo de cavalo'], ['coques', 'Coques'], ['longo', 'Longo'], ['curto', 'Curto'], ['franja', 'Franja']],
  roupa: [['avental', 'Avental'], ['jaleco', 'Jaleco'], ['robe', 'Robe'], ['shorts', 'Shorts'], ['nenhum', 'Nenhuma']],
  arma: [['martelo', 'Martelo'], ['rifle', 'Rifle'], ['chave', 'Chave + drone'], ['cajado', 'Cajado'], ['seringa', 'Seringa'], ['nenhuma', 'Nenhuma']],
  acessorios: [['tiara', 'Tiara'], ['laco', 'Laço'], ['faixas', 'Faixas'], ['ombreiras', 'Ombreiras'], ['gola', 'Gola'], ['visor', 'Visor'], ['oculos', 'Óculos'], ['mochila', 'Mochila'], ['mascara', 'Máscara']]
};
const CORES = [['corCabelo', 'Cabelo'], ['pele', 'Pele'], ['olhos', 'Olhos'], ['top', 'Blusa'], ['roupa.cor', 'Roupa'], ['botas', 'Botas'], ['acento', 'Brilho']];
const lerV = (v, c) => c.split('.').reduce((o, k) => o && o[k], v);
function renderAparencia() {
  const P = J.P, v = P.visual, imp = !!P.modelo;
  const sel1 = (id, rot, lista, val) => `<label><span>${rot}</span><select data-campo="${id}">${lista.map(([k, n]) => `<option value="${k}"${k === val ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`;
  $('#ap-form').innerHTML = (imp ? `<p class="aviso-ap">Você está usando um modelo 3D importado. Estas opções valem para o modelo padrão; remova o importado na aba “Modelo 3D” para vê-las.</p>` : '')
    + `<div class="ap-grade">${sel1('corpo', 'Corpo', OP.corpo, v.corpo)}${sel1('cabelo', 'Penteado', OP.cabelo, v.cabelo)}${sel1('roupa.tipo', 'Roupa', OP.roupa, v.roupa && v.roupa.tipo)}${sel1('arma', 'Arma visível', OP.arma, v.arma)}</div>
    <div class="ap-cores">${CORES.map(([c, n]) => `<label><input type="color" data-campo="${c}" value="${lerV(v, c) || '#888888'}"><span>${n}</span></label>`).join('')}</div>
    <fieldset class="ap-acc"><legend>Acessórios</legend>${OP.acessorios.map(([k, n]) => `<label><input type="checkbox" data-acc="${k}"${(v.acessorios || []).includes(k) ? ' checked' : ''}> ${n}</label>`).join('')}</fieldset>
    <button class="mini" id="ap-restaurar">Restaurar visual da classe</button>`;
}
function aplicarCampo(campo, valor) {
  const P = J.P;
  if (campo.startsWith('roupa.')) J.mudarVisual('roupa', { ...P.visual.roupa, [campo.slice(6)]: valor });
  else J.mudarVisual(campo, valor);
}
$('#ap-form').addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.campo) aplicarCampo(t.dataset.campo, t.value);
  else if (t.dataset.acc) {
    const l = new Set(J.P.visual.acessorios || []); t.checked ? l.add(t.dataset.acc) : l.delete(t.dataset.acc);
    J.mudarVisual('acessorios', [...l]);
  }
});
$('#ap-form').addEventListener('input', e => { if (e.target.type === 'color') aplicarCampo(e.target.dataset.campo, e.target.value); });
$('#ap-form').addEventListener('click', e => { if (e.target.id === 'ap-restaurar') { J.restaurarVisual(); renderAparencia(); } });

// ---------- MODELO 3D IMPORTADO ----------
let relatorio = null, erroModelo = '';
function renderModelo() {
  const P = J.P, m = P.modelo;
  if (m && !relatorio && P.mesh) relatorio = Modelos.relatorio(P.mesh);
  $('#mod-estado').innerHTML = m ? `<div class="mod-ok"><b>${esc(m.nome)}</b>${m.vrm ? ' <small>(VRM)</small>' : ''}
      <ul>${relatorio ? `<li>${relatorio.ossos} ossos reconhecidos${relatorio.esqueleto ? '' : ' <span class="dn">(sem esqueleto: o modelo fica parado, só desliza)</span>'}</li>
      <li>${relatorio.animacoes.length ? 'Animações do arquivo: ' + esc(relatorio.animacoes.join(', ')) : 'Sem animações no arquivo: usando a animação procedural pelos ossos'}</li>` : ''}</ul>
      <label class="chk"><input type="checkbox" id="mod-girar"${m.girar ? ' checked' : ''}> Girar 180° (use se o modelo andar de costas)</label>
      <label class="chk"><input type="checkbox" id="mod-toon"${m.toon ? ' checked' : ''}> Estilo anime (sombreamento toon + contorno)</label>
      <button class="mini fraco" id="mod-remover">Remover e voltar ao modelo padrão</button></div>`
    : `<p class="vazio-txt">Usando o modelo padrão da classe.</p>`;
  $('#mod-erro').textContent = erroModelo; $('#mod-erro').hidden = !erroModelo;
}
$('#mod-arquivo').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  erroModelo = ''; $('#mod-estado').innerHTML = '<p class="vazio-txt">Carregando…</p>';
  try {
    const buf = await f.arrayBuffer();
    relatorio = await J.importarModelo(buf, f.name);
    J.aviso(`Modelo "${f.name}" importado`);
  } catch (err) {
    erroModelo = `Não foi possível ler "${f.name}": ${err && err.message ? err.message : err}. Use .glb ou .vrm (um arquivo só, com texturas embutidas).`;
    relatorio = null;
  }
  e.target.value = ''; render();
});
$('#aba-modelo').addEventListener('change', e => {
  if (e.target.id === 'mod-girar') { J.opcoesModelo({ girar: e.target.checked }); relatorio = Modelos.relatorio(J.P.mesh); }
  if (e.target.id === 'mod-toon') { J.opcoesModelo({ toon: e.target.checked }); relatorio = Modelos.relatorio(J.P.mesh); }
});
$('#aba-modelo').addEventListener('click', e => { if (e.target.id === 'mod-remover') { J.removerModelo(); relatorio = null; render(); } });

// ---------- PRÉVIA 3D (segundo renderizador, arrastar para girar) ----------
const previa = (() => {
  const canvas = document.createElement('canvas'); canvas.className = 'previa'; canvas.setAttribute('aria-label', 'Prévia 3D do personagem: arraste para girar');
  let r = null, cena, cam, modelo = null, rotY = 0, arrasto = null, sujo = true;
  function init() {
    r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); r.setPixelRatio(Math.min(2, devicePixelRatio));
    cena = new THREE.Scene(); cam = new THREE.PerspectiveCamera(30, 1, .1, 50); cam.position.set(0, 1.25, 6.4); cam.lookAt(0, 1.05, 0);
    cena.add(new THREE.HemisphereLight(0xbfd4ff, 0x2a1f40, .75));
    const d = new THREE.DirectionalLight(0xfff1dd, .6); d.position.set(-3, 5, 4); cena.add(d);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(.9, 1, .08, 40), new THREE.MeshBasicMaterial({ color: 0x5ce1ff, transparent: true, opacity: .25 })); base.position.y = .02; cena.add(base);
  }
  function ajustar() {
    if (!canvas.isConnected) return; if (!r) init();
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    if (sujo) { if (modelo) cena.remove(modelo); modelo = J.criarModeloJogador(); cena.add(modelo); sujo = false; }
  }
  canvas.addEventListener('pointerdown', e => { arrasto = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (arrasto != null) { rotY += (e.clientX - arrasto) * .012; arrasto = e.clientX; } });
  canvas.addEventListener('pointerup', () => arrasto = null);
  function quadro(dt) {
    if (!r || !canvas.isConnected || $('#painel').hidden || !canvas.clientWidth) return;
    if (sujo) ajustar();
    if (modelo) { modelo.rotation.y = rotY + (arrasto == null ? (rotY += dt * .25, 0) : 0); Modelos.animar(modelo, dt, 0); }
    r.render(cena, cam);
  }
  return { canvas, ajustar, quadro, sujar: () => { sujo = true; ajustar(); } };
})();
new ResizeObserver(() => previa.ajustar()).observe(document.body);

// ---------- LOJA DO MERCADOR ----------
let lojaSel = null;
function abrirLoja() { $('#loja').hidden = false; pausar(); lojaSel = null; renderLoja(); }
function renderLoja() {
  const P = J.P, S = J.S;
  $('#l-cred').textContent = `₢ ${P.creditos}`;
  $('#l-renovar').textContent = `Renovar estoque (₢ ${MERCADOR.renovar})`;
  $('#l-renovar').disabled = P.creditos < MERCADOR.renovar;
  $('#l-estoque').innerHTML = S.estoque.length ? S.estoque.map(it => {
    const p = Itens.preco(it), cmp = P.equip[it.slot], pode = P.creditos >= p;
    return cartaItem(it, { cmp, rodape: `<div class="acoes"><button class="mini prim" data-comprar="${it.id}" ${pode ? '' : 'disabled'}>Comprar ₢ ${p}</button>${pontuar(it) > pontuar(cmp) ? '<span class="up">▲ melhor que o equipado</span>' : ''}</div>` });
  }).join('') : '<p class="vazio-txt">Estoque vazio. Renove ou volte depois de um andar.</p>';
  const inv = [...P.inv].sort((a, b) => Itens.idx(b.rar) - Itens.idx(a.rar));
  $('#l-inv').innerHTML = inv.length ? inv.map(it => {
    const r = rarDe(it);
    return `<div class="linha-venda" style="--r:${r.cor}"><span class="ico">${Itens.icone(it.slot, r.cor)}</span>
      <span class="lv-txt"><b>${esc(it.nome)}</b><small>${r.nome} · ${esc(SLOTS[it.slot].nome)} · nv ${it.nivel}${it.conjunto ? ' · ◆' : ''}${it.bonus.length ? ' · ✦' : ''}</small></span>
      <button class="mini" data-vender="${it.id}">Vender ₢ ${Itens.venda(it)}</button></div>`;
  }).join('') : '<p class="vazio-txt">Inventário vazio.</p>';
  $('#l-vender-comuns').disabled = !P.inv.some(i => i.rar === 'comum');
}
$('#loja').addEventListener('click', e => {
  const c = e.target.closest('[data-comprar]'); if (c) { J.comprar(+c.dataset.comprar); return renderLoja(); }
  const v = e.target.closest('[data-vender]'); if (v) { const g = J.vender(+v.dataset.vender); if (g) J.aviso(`Vendido por ₢ ${g}`); return renderLoja(); }
  if (e.target.id === 'l-renovar') { if (J.renovarEstoque()) J.aviso('Estoque renovado'); return renderLoja(); }
  if (e.target.id === 'l-vender-comuns') { let t = 0; for (const it of J.P.inv.filter(i => i.rar === 'comum')) t += J.vender(it.id); J.aviso(`Itens comuns vendidos por ₢ ${t}`); return renderLoja(); }
  if (e.target.id === 'l-fechar') fecharTudo();
  if (e.target.id === 'l-painel') { $('#loja').hidden = true; abrirPainel('equip'); }
});

// ---------- BAÚ ----------
let bauAberto = false;
function abrirBau(r, aoFechar) {
  bauAberto = true; $('#bau').hidden = false; pausar();
  const lista = $('#b-itens'); lista.innerHTML = '';
  $('#b-cred').textContent = `+ ₢ ${r.creditos}`; $('#b-recolher').disabled = true; $('#b-msg').textContent = '';
  // revela do mais fraco ao mais forte; o último (prêmio) ganha destaque
  r.itens.forEach((it, i) => setTimeout(() => {
    const ult = i === r.itens.length - 1, d = document.createElement('div');
    d.className = 'b-item' + (ult ? ' premio' : ''); d.style.setProperty('--r', rarDe(it).cor);
    d.innerHTML = (ult ? `<span class="selo">Prêmio do andar</span>` : '') + cartaItem(it, { cmp: J.P.equip[it.slot] });
    lista.appendChild(d); d.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    if (ult) $('#b-recolher').disabled = false;
  }, 250 + i * 420));
  $('#b-recolher').onclick = () => {
    const vend = J.recolherBau(r.itens, r.creditos);
    $('#b-recolher').disabled = true;
    J.aviso(`Baú recolhido: ${r.itens.length - vend} itens e ₢ ${r.creditos}${vend ? ` (${vend} vendidos por falta de espaço)` : ''}`);
    bauAberto = false; $('#bau').hidden = true; J.S.pausa = J.sobreposicaoAberta(); J.relogio.getDelta();
    aoFechar && aoFechar();
  };
}

// ---------- ganchos para o motor ----------
J.ui.abrirPainel = abrirPainel;
J.ui.fecharTudo = fecharTudo;
J.ui.abrirLoja = abrirLoja;
J.ui.abrirBau = abrirBau;
J.ui.atualizar = () => { if (!$('#painel').hidden) render(); if (!$('#loja').hidden) renderLoja(); };
J.ui.modeloMudou = () => { relatorio = null; previa.sujar(); };
J.ui.quadro = dt => previa.quadro(dt);
}
