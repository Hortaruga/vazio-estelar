// ============================================================
//  DADOS DO JOGO — tudo que é "design" fica aqui, separado do motor.
//  Para criar novas classes, fusões, itens ou elementos basta editar este arquivo.
// ============================================================

// ---------- ELEMENTOS (afinidades que os itens carregam) ----------
// Cada elemento define o efeito que uma habilidade aplica ao acertar.
// "limiar" = afinidade a partir da qual o efeito ganha a versão avançada.
const ELEMENTOS = {
  plasma: { nome: 'Plasma',    cor: '#ff7a2f', efeito: 'Queimadura',   limiar: 50,
            desc: 'Dano contínuo por 3s.', avancado: 'Inimigos em chamas explodem ao morrer.' },
  crio:   { nome: 'Criogenia', cor: '#7fd8ff', efeito: 'Lentidão',     limiar: 50,
            desc: 'Reduz a velocidade do alvo por 2s.', avancado: 'Congela o alvo por 1s.' },
  ion:    { nome: 'Íon',       cor: '#ffe45c', efeito: 'Arco elétrico', limiar: 50,
            desc: 'Salta para inimigos próximos (50% do dano).', avancado: 'Arcos atordoam por 0,4s.' },
  grav:   { nome: 'Gravidade', cor: '#b67bff', efeito: 'Colapso',      limiar: 50,
            desc: 'Puxa inimigos próximos para o ponto do impacto.', avancado: 'Atordoa os puxados por 0,8s.' },
  nano:   { nome: 'Nanitos',   cor: '#5cffb0', efeito: 'Sifão',        limiar: 50,
            desc: 'Cura parte do dano causado.', avancado: 'O excesso de cura vira escudo.' },
  rad:    { nome: 'Radiação',  cor: '#a6ff3d', efeito: 'Contaminação', limiar: 50,
            desc: 'Veneno acumulável (até 5x) que reduz a defesa.', avancado: 'Ao morrer, contamina vizinhos.' }
};

// Reações: quando um alvo já sofre um efeito e recebe outro.
const REACOES = [
  { a: 'plasma', b: 'crio',   nome: 'Choque Térmico', desc: 'Remove ambos e causa 200% do dano do golpe.' },
  { a: 'plasma', b: 'rad',    nome: 'Fissão',         desc: 'Explosão em área de 120% do dano.' },
  { a: 'ion',    b: 'crio',   nome: 'Estilhaço',      desc: 'Alvo congelado recebe +100% de dano iônico.' },
  { a: 'grav',   b: 'ion',    nome: 'Tempestade',     desc: 'O arco salta para todos os alvos puxados.' }
];

// ---------- AÇÕES DE HABILIDADE ----------
// Toda habilidade é uma lista de "acoes". Tipos que o motor entende:
//  projetil {mult, qtd, abertura, vel, perfura, raio}
//  feixe    {mult, alcance, largura}
//  area     {mult, raio, alvo:'cursor'|'self'}
//  investida{mult, dist}
//  escudo   {valor (x vida máx), dur}
//  torre    {mult, dur, cadencia}
//  cura     {valor (x vida máx), dur}
// "elem" = elemento inato da habilidade (+25 de afinidade para ela).
// "proc" = multiplicador de chance de efeito (habilidades fortes e lentas têm proc alto).

const CLASSES = {
  vanguarda: {
    nome: 'Vanguarda', papel: 'Tanque de linha de frente', cor: '#4aa3ff', inata: { grav: 10 },
    base: { vida: 170, energia: 60, ataque: 10, defesa: 9, critico: 5, velocidade: 6.0 },
    cresc: { vida: 22, energia: 4, ataque: 1.6, defesa: 1.4, critico: 0.2 },
    basico: { nome: 'Rifle de Impulso', elem: 'grav', proc: 0.5, recarga: 0.38,
              acoes: [{ tipo: 'projetil', mult: 1, qtd: 1, vel: 26, raio: 0.25 }] },
    hab: [
      { id: 'van1', nome: 'Investida de Choque', elem: 'grav', proc: 1.4, custo: 20, recarga: 5,
        desc: 'Avança e atropela tudo no caminho.', acoes: [{ tipo: 'investida', mult: 2.2, dist: 9 }] },
      { id: 'van2', nome: 'Barreira Cinética', elem: 'crio', proc: 1.2, custo: 30, recarga: 12,
        desc: 'Escudo de 35% da vida e onda congelante ao redor.',
        acoes: [{ tipo: 'escudo', valor: 0.35, dur: 6 }, { tipo: 'area', mult: 0.8, raio: 5, alvo: 'self' }] }
    ]
  },
  atirador: {
    nome: 'Atirador', papel: 'Dano à distância e crítico', cor: '#ff6a3d', inata: { plasma: 10 },
    base: { vida: 105, energia: 70, ataque: 15, defesa: 3, critico: 15, velocidade: 6.8 },
    cresc: { vida: 12, energia: 5, ataque: 2.4, defesa: 0.6, critico: 0.6 },
    basico: { nome: 'Pistola de Plasma', elem: 'plasma', proc: 0.5, recarga: 0.26,
              acoes: [{ tipo: 'projetil', mult: 1, qtd: 1, vel: 34, raio: 0.2 }] },
    hab: [
      { id: 'ati1', nome: 'Rajada Tripla', elem: 'plasma', proc: 1, custo: 15, recarga: 3,
        desc: 'Três disparos em leque.', acoes: [{ tipo: 'projetil', mult: 1.6, qtd: 3, abertura: 0.35, vel: 32, raio: 0.3 }] },
      { id: 'ati2', nome: 'Feixe Perfurante', elem: 'ion', proc: 1.3, custo: 30, recarga: 7,
        desc: 'Feixe que atravessa toda a linha de inimigos.', acoes: [{ tipo: 'feixe', mult: 3, alcance: 26, largura: 1.1 }] }
    ]
  },
  tecnomante: {
    nome: 'Tecnomante', papel: 'Engenheiro de torres e drones', cor: '#3dffb0', inata: { ion: 10 },
    base: { vida: 120, energia: 100, ataque: 12, defesa: 5, critico: 8, velocidade: 6.3 },
    cresc: { vida: 15, energia: 8, ataque: 1.9, defesa: 0.9, critico: 0.3 },
    basico: { nome: 'Disparador de Arco', elem: 'ion', proc: 0.5, recarga: 0.32,
              acoes: [{ tipo: 'projetil', mult: 1, qtd: 1, vel: 28, raio: 0.22 }] },
    hab: [
      { id: 'tec1', nome: 'Torre Sentinela', elem: 'plasma', proc: 0.6, custo: 35, recarga: 10,
        desc: 'Instala uma torre que atira sozinha por 10s.', acoes: [{ tipo: 'torre', mult: 0.8, dur: 10, cadencia: 0.45 }] },
      { id: 'tec2', nome: 'Pulso EMP', elem: 'ion', proc: 1.5, custo: 25, recarga: 6,
        desc: 'Descarga elétrica ao seu redor.', acoes: [{ tipo: 'area', mult: 1.8, raio: 6, alvo: 'self' }] }
    ]
  },
  psionico: {
    nome: 'Psiônico', papel: 'Controle de grupo e área', cor: '#b67bff', inata: { crio: 10 },
    base: { vida: 110, energia: 120, ataque: 13, defesa: 4, critico: 10, velocidade: 6.4 },
    cresc: { vida: 13, energia: 9, ataque: 2.1, defesa: 0.7, critico: 0.4 },
    basico: { nome: 'Fagulha Mental', elem: 'crio', proc: 0.5, recarga: 0.34,
              acoes: [{ tipo: 'projetil', mult: 1, qtd: 1, vel: 24, raio: 0.28 }] },
    hab: [
      { id: 'psi1', nome: 'Singularidade', elem: 'grav', proc: 1.6, custo: 35, recarga: 8,
        desc: 'Abre um poço gravitacional no cursor.', acoes: [{ tipo: 'area', mult: 2.2, raio: 5, alvo: 'cursor' }] },
      { id: 'psi2', nome: 'Lâmina Mental', elem: 'crio', proc: 1.1, custo: 18, recarga: 3.5,
        desc: 'Lâmina que atravessa inimigos.', acoes: [{ tipo: 'projetil', mult: 2, qtd: 1, vel: 22, perfura: 99, raio: 0.6 }] }
    ]
  },
  xenobiologo: {
    nome: 'Xenobiólogo', papel: 'Veneno, cura e sustentação', cor: '#9bd63a', inata: { rad: 10, nano: 5 },
    base: { vida: 125, energia: 90, ataque: 11, defesa: 5, critico: 7, velocidade: 6.3 },
    cresc: { vida: 16, energia: 7, ataque: 1.8, defesa: 0.9, critico: 0.3 },
    basico: { nome: 'Agulha Biológica', elem: 'rad', proc: 0.5, recarga: 0.3,
              acoes: [{ tipo: 'projetil', mult: 1, qtd: 1, vel: 27, raio: 0.2 }] },
    hab: [
      { id: 'xen1', nome: 'Nuvem de Esporos', elem: 'rad', proc: 1.8, custo: 25, recarga: 6,
        desc: 'Explosão de esporos no cursor.', acoes: [{ tipo: 'area', mult: 1.5, raio: 4.5, alvo: 'cursor' }] },
      { id: 'xen2', nome: 'Simbiose', elem: 'nano', proc: 1, custo: 30, recarga: 11,
        desc: 'Cura 40% da vida em 5s e libera nanitos ao redor.',
        acoes: [{ tipo: 'cura', valor: 0.4, dur: 5 }, { tipo: 'area', mult: 0.7, raio: 4, alvo: 'self' }] }
    ]
  }
};

// ---------- FUSÕES (classe base + classe secundária) ----------
// Chave = ids das duas classes em ordem alfabética.
// Cada fusão dá: novo título, bônus de atributo, afinidade extra e uma habilidade suprema.
const FUSOES = {
  'atirador+vanguarda':    { nome: 'Couraçado', bonus: { defesa: 6, ataque: 4 }, afin: { plasma: 10, grav: 10 },
    hab: { nome: 'Canhão de Cerco', elem: 'plasma', proc: 1.5, custo: 50, recarga: 16, desc: 'Feixe colossal + escudo.',
      acoes: [{ tipo: 'feixe', mult: 5, alcance: 30, largura: 2.4 }, { tipo: 'escudo', valor: 0.2, dur: 4 }] } },
  'tecnomante+vanguarda':  { nome: 'Exotitã', bonus: { defesa: 8, vida: 60 }, afin: { ion: 10, grav: 10 },
    hab: { nome: 'Fortaleza Móvel', elem: 'ion', proc: 1, custo: 55, recarga: 18, desc: 'Escudo e duas torres.',
      acoes: [{ tipo: 'escudo', valor: 0.4, dur: 8 }, { tipo: 'torre', mult: 0.9, dur: 12, cadencia: 0.4 }, { tipo: 'torre', mult: 0.9, dur: 12, cadencia: 0.4 }] } },
  'psionico+vanguarda':    { nome: 'Templário Estelar', bonus: { defesa: 5, energia: 40 }, afin: { grav: 20 },
    hab: { nome: 'Égide Gravitacional', elem: 'grav', proc: 2, custo: 50, recarga: 15, desc: 'Colapso enorme ao seu redor + escudo.',
      acoes: [{ tipo: 'area', mult: 3, raio: 9, alvo: 'self' }, { tipo: 'escudo', valor: 0.25, dur: 5 }] } },
  'vanguarda+xenobiologo': { nome: 'Colosso Simbiótico', bonus: { vida: 90, defesa: 4 }, afin: { nano: 15, grav: 5 },
    hab: { nome: 'Carapaça Viva', elem: 'nano', proc: 1.5, custo: 45, recarga: 16, desc: 'Escudo, cura e pulso de nanitos.',
      acoes: [{ tipo: 'escudo', valor: 0.35, dur: 6 }, { tipo: 'cura', valor: 0.35, dur: 4 }, { tipo: 'area', mult: 1.5, raio: 6, alvo: 'self' }] } },
  'atirador+tecnomante':   { nome: 'Artilheiro Orbital', bonus: { ataque: 6, critico: 4 }, afin: { ion: 10, plasma: 10 },
    hab: { nome: 'Ataque Orbital', elem: 'ion', proc: 1.8, custo: 50, recarga: 14, desc: 'Bombardeio do satélite no cursor.',
      acoes: [{ tipo: 'area', mult: 4.5, raio: 6, alvo: 'cursor' }, { tipo: 'torre', mult: 0.7, dur: 8, cadencia: 0.3 }] } },
  'atirador+psionico':     { nome: 'Caçador do Vazio', bonus: { critico: 8, ataque: 4 }, afin: { grav: 10, crio: 10 },
    hab: { nome: 'Disparo do Vazio', elem: 'grav', proc: 1.8, custo: 45, recarga: 12, desc: 'Esfera de vazio que atravessa tudo.',
      acoes: [{ tipo: 'projetil', mult: 4, qtd: 1, vel: 16, perfura: 99, raio: 1.3 }] } },
  'atirador+xenobiologo':  { nome: 'Predador Tóxico', bonus: { ataque: 5, critico: 5 }, afin: { rad: 15, plasma: 5 },
    hab: { nome: 'Chuva Ácida', elem: 'rad', proc: 1.4, custo: 45, recarga: 12, desc: 'Leque de 9 projéteis ácidos.',
      acoes: [{ tipo: 'projetil', mult: 1.8, qtd: 9, abertura: 1.4, vel: 28, raio: 0.3 }] } },
  'psionico+tecnomante':   { nome: 'Ciberoráculo', bonus: { energia: 60, ataque: 4 }, afin: { ion: 10, crio: 10 },
    hab: { nome: 'Rede Neural', elem: 'ion', proc: 2, custo: 60, recarga: 15, desc: 'Pulso de 11m de raio que eletrocuta e resfria.',
      acoes: [{ tipo: 'area', mult: 2.6, raio: 11, alvo: 'self' }] } },
  'tecnomante+xenobiologo':{ nome: 'Nanocirurgião', bonus: { vida: 50, energia: 30 }, afin: { nano: 15, ion: 5 },
    hab: { nome: 'Enxame de Nanitos', elem: 'nano', proc: 1.5, custo: 50, recarga: 15, desc: 'Torre de nanitos e cura.',
      acoes: [{ tipo: 'torre', mult: 1.1, dur: 12, cadencia: 0.3 }, { tipo: 'cura', valor: 0.3, dur: 6 }] } },
  'psionico+xenobiologo':  { nome: 'Druida Estelar', bonus: { energia: 40, vida: 40 }, afin: { rad: 10, crio: 10 },
    hab: { nome: 'Florescer Cósmico', elem: 'rad', proc: 2, custo: 50, recarga: 13, desc: 'Explosão viva no cursor e cura.',
      acoes: [{ tipo: 'area', mult: 3.2, raio: 7, alvo: 'cursor' }, { tipo: 'cura', valor: 0.25, dur: 3 }] } }
};

const NIVEL_FUSAO = 5;      // nível em que se escolhe a classe secundária
const NIVEL_ASCENSAO = 10;  // nível em que as reações elementais ficam mais fortes

// ---------- ITENS ----------
// peso = chance relativa de cair. O baú final e a "sorte" deslocam as chances para as raridades altas.
const RARIDADES = [
  { id: 'comum',    nome: 'Comum',    cor: '#b8c2d6', afixos: 1, mult: 1.0,  peso: 50,  preco: 20 },
  { id: 'incomum',  nome: 'Incomum',  cor: '#6fdc6a', afixos: 2, mult: 1.1,  peso: 26,  preco: 40 },
  { id: 'raro',     nome: 'Raro',     cor: '#4aa3ff', afixos: 2, mult: 1.25, peso: 15,  preco: 80 },
  { id: 'epico',    nome: 'Épico',    cor: '#c77dff', afixos: 3, mult: 1.45, peso: 6.5, preco: 170 },
  { id: 'lendario', nome: 'Lendário', cor: '#ffb43d', afixos: 4, mult: 1.8,  peso: 2,   preco: 420 },
  { id: 'mitico',   nome: 'Mítico',   cor: '#ff4f8b', afixos: 5, mult: 2.2,  peso: 0.5, preco: 1000 }
];

// 9 espaços de equipamento. lado: onde aparece no boneco do inventário (e = esquerda, d = direita).
const SLOTS = {
  cabeca:     { nome: 'Cabeça',          lado: 'e', principal: 'energia',    base: 8,   bases: ['Visor Tático', 'Capacete de Vácuo', 'Tiara Neural', 'Máscara Filtrante'] },
  peito:      { nome: 'Peitoral',        lado: 'e', principal: 'defesa',     base: 3,   bases: ['Couraça de Titânio', 'Traje de Vácuo', 'Manto de Fase', 'Colete Balístico'] },
  manoplas:   { nome: 'Manoplas',        lado: 'e', principal: 'ataque',     base: 1.5, bases: ['Manoplas Hidráulicas', 'Luvas de Arco', 'Punhos de Fase', 'Garras Sintéticas'] },
  pernas:     { nome: 'Pernas',          lado: 'e', principal: 'vida',       base: 14,  bases: ['Grevas Blindadas', 'Calças de Fibra', 'Saiote de Placas', 'Coxotes Servo'] },
  botas:      { nome: 'Botas',           lado: 'e', principal: 'velocidade', base: .25, bases: ['Botas Magnéticas', 'Botas de Salto', 'Coturnos de Fase', 'Passos de Plasma'] },
  arma:       { nome: 'Arma principal',  lado: 'd', principal: 'ataque',     base: 4,   bases: ['Rifle de Pulso', 'Lâmina de Fótons', 'Martelo Gravítico', 'Cajado Psiônico', 'Lança-Seringa', 'Canhão Portátil', 'Chave Quântica'] },
  secundaria: { nome: 'Mão secundária',  lado: 'd', principal: 'critico',    base: 1.5, bases: ['Escudo de Fase', 'Pistola de Mão', 'Drone Auxiliar', 'Orbe Focal'] },
  modulo:     { nome: 'Implante',        lado: 'd', principal: 'energia',    base: 12,  bases: ['Implante Neural', 'Chip Tático', 'Processador Quântico', 'Mira Ocular'] },
  nucleo:     { nome: 'Núcleo',          lado: 'd', principal: 'vida',       base: 18,  bases: ['Núcleo Estelar', 'Reator de Bolso', 'Cristal do Vazio', 'Coração Xeno'] }
};

// arma inicial de cada classe (combina com o visual dela)
const ARMA_INICIAL = { vanguarda: 'Martelo Gravítico', atirador: 'Rifle de Pulso', tecnomante: 'Chave Quântica', psionico: 'Cajado Psiônico', xenobiologo: 'Lança-Seringa' };

const AFIXOS_ATRIB = [
  { stat: 'ataque', por: 1.6 }, { stat: 'defesa', por: 1.2 }, { stat: 'vida', por: 9 },
  { stat: 'energia', por: 6 }, { stat: 'critico', por: 0.9 }
];

// ---------- CONJUNTOS (bônus por combinação de loot) ----------
// Peças do mesmo conjunto ativam bônus com 2, 4 e 6 peças equipadas.
// esp = efeito especial que o motor reconhece pelo id.
const CONJUNTOS = {
  forjador:   { nome: 'Forjador Estelar',    sufixo: 'do Forjador Estelar',   elem: 'plasma',
    b2: { stats: { ataque: 5 }, afin: { plasma: 15 }, desc: '+5 Ataque e +15 Plasma' },
    b4: { esp: 'queimaLonga', desc: 'Queimaduras duram o dobro' },
    b6: { esp: 'supernova', desc: 'Supernova: todo inimigo em chamas explode ao morrer (+30% de dano)' } },
  glacial:    { nome: 'Vigília Glacial',     sufixo: 'da Vigília Glacial',    elem: 'crio',
    b2: { stats: { defesa: 4 }, afin: { crio: 15 }, desc: '+4 Defesa e +15 Criogenia' },
    b4: { esp: 'congelaLongo', desc: 'Congelamentos duram +0,5s' },
    b6: { esp: 'zeroAbsoluto', desc: 'Zero Absoluto: +50% de dano contra alvos congelados' } },
  tempestade: { nome: 'Coroa da Tempestade', sufixo: 'da Tempestade',         elem: 'ion',
    b2: { stats: { energia: 20 }, afin: { ion: 15 }, desc: '+20 Energia e +15 Íon' },
    b4: { esp: 'arcoExtra', desc: 'Arcos elétricos saltam para +2 alvos' },
    b6: { esp: 'sobrecarga', desc: 'Sobrecarga: recargas 20% mais rápidas' } },
  abismo:     { nome: 'Manto do Abismo',     sufixo: 'do Abismo',             elem: 'grav',
    b2: { stats: { vida: 30 }, afin: { grav: 15 }, desc: '+30 Vida e +15 Gravidade' },
    b4: { esp: 'pocoAmplo', desc: 'Colapsos puxam de 3m mais longe' },
    b6: { esp: 'horizonte', desc: 'Horizonte de Eventos: +25% de dano contra atordoados' } },
  enxame:     { nome: 'Simbionte do Enxame', sufixo: 'do Enxame',             elem: 'nano',
    b2: { stats: { critico: 4 }, afin: { nano: 15 }, desc: '+4% Crítico e +15 Nanitos' },
    b4: { esp: 'sifaoDuplo', desc: 'Sifão cura o dobro' },
    b6: { esp: 'regeneracao', desc: 'Regeneração: recupera 2% da vida por segundo' } },
  praga:      { nome: 'Arauto da Praga',     sufixo: 'do Arauto da Praga',    elem: 'rad',
    b2: { stats: { ataque: 5 }, afin: { rad: 15 }, desc: '+5 Ataque e +15 Radiação' },
    b4: { esp: 'pragaMax', desc: 'Contaminação acumula até 8 vezes' },
    b6: { esp: 'pandemia', desc: 'Pandemia: a contaminação sempre se espalha ao morrer' } }
};

// ---------- BÔNUS ÚNICOS (Lendário: 1 · Mítico: 2) ----------
const BONUS_UNICOS = {
  vampirico:  { nome: 'Vampírico',          desc: 'Cura 4% de todo dano causado.' },
  eco:        { nome: 'Eco Elemental',      desc: 'Efeitos elementais têm 20% de chance de se aplicar duas vezes.' },
  furia:      { nome: 'Fúria',              desc: '+35% de dano com menos de 40% de vida.' },
  egide:      { nome: 'Égide',              desc: 'Ao iniciar o combate de uma sala, ganha escudo de 25% da vida.' },
  quantico:   { nome: 'Recarga Quântica',   desc: 'Recargas 15% mais rápidas.' },
  veloz:      { nome: 'Passo de Fase',      desc: '+12% de velocidade de movimento.' },
  olho:       { nome: 'Olho do Vazio',      desc: 'Críticos causam 2,25× em vez de 1,75×.' },
  sorte:      { nome: 'Sorte do Saqueador', desc: 'Inimigos e baús soltam itens de raridade maior.' },
  golpeDuplo: { nome: 'Golpe Duplo',        desc: 'O ataque básico dispara um projétil extra.' }
};
const NOMES_MITICOS = ['Aurora Partida', 'Coração de Quasar', 'Lamento de Órion', 'Fim do Horizonte', 'Véu de Nyx', 'Canção da Anã Branca', 'Eco do Big Bang'];

// Sinergia: com 40+ de afinidade nos dois elementos de uma reação, ela causa o dobro de dano.
const LIMIAR_SINERGIA = 40;
const CAPACIDADE_INVENTARIO = 30;

// ---------- MERCADOR (fica no lobby) ----------
const MERCADOR = { nome: 'Ozzy, o Sucateiro', estoque: 6, renovar: 30, vendaFator: .3 };
const VISUAL_MERCADOR = { corpo: 'm', cabelo: 'curto', corCabelo: '#9aa0ad', pele: '#d9b59a', olhos: '#e0a040',
  top: '#5a3a24', mangas: true, roupa: { tipo: 'robe', cor: '#7a5030' }, calca: '#3a2a20', botas: '#2a1e16', botaAlta: false,
  luvas: '#3a2a20', cinto: '#d9b25a', acento: '#ffb43d', acessorios: ['oculos', 'gola', 'mochila'], arma: 'nenhuma', estilo: 'mira' };

const NOMES_STAT = { vida: 'Vida', energia: 'Energia', ataque: 'Ataque', defesa: 'Defesa', critico: 'Crítico %', velocidade: 'Velocidade' };

const PREFIXO_ELEM = { plasma: 'Incandescente', crio: 'Glacial', ion: 'Iônico', grav: 'Gravítico', nano: 'Nanítico', rad: 'Radioativo' };

// ---------- INIMIGOS ----------
// forma = modelo em js/aliens.js · distancia = mantém distância e atira · salto = dá botes · voa = voa em zigue-zague · rajada = tiros por disparo
const INIMIGOS = {
  drone:    { nome: 'Drone Sentinela', vida: 34,  dano: 8,  vel: 3.4, def: 2,  xp: 6,  raio: 0.6, cor: 0xff4d6d, forma: 'octa' },
  rastejante:{ nome: 'Rastejante Xeno', vida: 22, dano: 6,  vel: 5.0, def: 0,  xp: 5,  raio: 0.5, cor: 0x9bd63a, forma: 'spike' },
  bruto:    { nome: 'Bruto Blindado',  vida: 130, dano: 16, vel: 2.1, def: 8,  xp: 18, raio: 1.0, cor: 0xffa53d, forma: 'box' },
  artilheiro:{ nome: 'Artilheiro',     vida: 40,  dano: 10, vel: 2.6, def: 3,  xp: 10, raio: 0.6, cor: 0x4ad8ff, forma: 'ico', distancia: 11 },
  chefe:    { nome: 'Leviatã do Vazio', vida: 900, dano: 25, vel: 2.4, def: 12, xp: 150, raio: 2.2, cor: 0xb67bff, forma: 'boss', distancia: 9 },
  saltador: { nome: 'Saltador Xeno',   vida: 48,  dano: 12, vel: 2.4, def: 3,  xp: 11, raio: 0.7, cor: 0x3ad6a0, forma: 'saltador', salto: true },
  vespa:    { nome: 'Vespa do Vazio',  vida: 18,  dano: 5,  vel: 6.0, def: 0,  xp: 5,  raio: 0.45, cor: 0xffc83a, forma: 'vespa', voa: true },
  cuspidor: { nome: 'Cuspidor Ácido',  vida: 55,  dano: 9,  vel: 1.3, def: 4,  xp: 12, raio: 0.8, cor: 0x9b5cff, forma: 'cuspidor', distancia: 13, rajada: 3, corTiro: 0xa6ff3d }
};

// ---------- VISUAL DOS PERSONAGENS (lido por js/modelos.js) ----------
// corpo: 'f' | 'm' · cabelo: 'rabo' | 'coques' | 'longo' | 'curto' | 'franja'
// roupa.tipo: 'avental' | 'jaleco' | 'robe' | 'shorts' | 'nenhum' · estilo de ataque: 'golpe' (corpo a corpo) | 'mira'
const VISUAIS = {
  vanguarda:   { corpo: 'f', cabelo: 'rabo', corCabelo: '#3b2621', corLaco: '#b83a2e', pele: '#f6dcc8', olhos: '#9a5a32',
                 top: '#22222c', roupa: { tipo: 'avental', cor: '#efe7dc' }, meia: '#2b2633', botas: '#7a4a2e', botaAlta: true,
                 luvas: '#c9a46a', cinto: '#7a4a2e', faixa: '#22222c', armadura: '#8fa0bf', acento: '#4aa3ff',
                 acessorios: ['tiara', 'laco', 'faixas', 'ombreiras'], arma: 'martelo', estilo: 'golpe' },
  atirador:    { corpo: 'm', cabelo: 'curto', corCabelo: '#c8492b', pele: '#f1d2bb', olhos: '#2f6fb0',
                 top: '#2d313d', mangas: true, roupa: { tipo: 'nenhum', cor: '#2d313d' }, calca: '#3c4252', botas: '#26262c', botaAlta: true,
                 luvas: '#1d1f26', cinto: '#ff6a3d', acento: '#ff6a3d', acessorios: ['gola', 'visor'], arma: 'rifle', estilo: 'mira' },
  tecnomante:  { corpo: 'f', cabelo: 'coques', corCabelo: '#2fae9a', pele: '#f8dfcc', olhos: '#1f8a6a',
                 top: '#d9962b', mangas: false, roupa: { tipo: 'shorts', cor: '#c4831f' }, meia: '#33363f', botas: '#3a3f4a', botaAlta: false,
                 luvas: '#3a3f4a', cinto: '#3a3f4a', faixa: '#e8e2d2', acento: '#3dffb0', acessorios: ['oculos', 'mochila', 'faixas'], arma: 'chave', estilo: 'mira' },
  psionico:    { corpo: 'f', cabelo: 'longo', corCabelo: '#e6e1fb', pele: '#f7e0d6', olhos: '#8a4cff',
                 top: '#3a2a6a', mangas: true, roupa: { tipo: 'robe', cor: '#4b3590' }, meia: '#241a3d', botas: '#241a3d', botaAlta: false,
                 cinto: '#d9b25a', corTiara: '#d9b25a', acento: '#c48cff', acessorios: ['tiara', 'gola'], arma: 'cajado', estilo: 'mira' },
  xenobiologo: { corpo: 'm', cabelo: 'franja', corCabelo: '#1f3d2b', pele: '#eecdb5', olhos: '#6abf3a',
                 top: '#2a3a2e', mangas: true, roupa: { tipo: 'jaleco', cor: '#eef2ea' }, calca: '#2a3a2e', botas: '#3a3a30', botaAlta: true,
                 luvas: '#7fbf4a', cinto: '#3a3a30', acento: '#a6ff3d', acessorios: ['mascara'], arma: 'seringa', estilo: 'mira' }
};

// ---------- DUNGEON: ANDARES ----------
// Um andar é liberado quando o personagem atinge nivelMin E concluiu o andar anterior.
// salas: quantas salas de combate depois da sala de entrada (a última tem o chefe e o baú).
// resist/fraco: elementos aos quais os inimigos do andar resistem (efeito e dano reduzidos) ou são fracos (aumentados).
// chefe: tipo base de inimigo + multiplicadores de vida e tamanho; modelo/cor opcionais trocam o visual.
const ANDARES = [
  { nome: 'Doca de Atracação', nivelMin: 1, salas: 4, inimigos: ['drone', 'drone', 'rastejante', 'vespa'], resist: [], fraco: [], raio: 22, obstaculos: 4,
    chefe: { tipo: 'bruto', nome: 'Capataz da Doca', vida: 4, tam: 1.5 }, desc: 'O hangar de entrada da estação abandonada. Drones de segurança ainda patrulham.',
    tema: { fundo: 0x03050d, piso: 0x1d2740, linhas: 0x2f4a7a, borda: 0x5ce1ff, luz: 0xff7a2f, prop: 'caixa', planeta: 0x3b2a7a } },
  { nome: 'Corredores de Carga', nivelMin: 3, salas: 4, inimigos: ['drone', 'rastejante', 'artilheiro', 'vespa'], resist: [], fraco: ['ion'], raio: 21, obstaculos: 7,
    chefe: { tipo: 'artilheiro', nome: 'Torre Viva', vida: 7, tam: 2 }, desc: 'Túneis estreitos cheios de contêineres. Os artilheiros usam a cobertura.',
    tema: { fundo: 0x07060a, piso: 0x2a2620, linhas: 0x5a4a2a, borda: 0xffb43d, luz: 0xffb43d, prop: 'coluna', planeta: 0x6a4a2a } },
  { nome: 'Estufa Hidropônica', nivelMin: 5, salas: 5, inimigos: ['rastejante', 'cuspidor', 'saltador', 'artilheiro', 'vespa'], resist: ['rad'], fraco: ['plasma'], raio: 23, obstaculos: 8,
    chefe: { tipo: 'bruto', nome: 'Flor Carnívora Alfa', vida: 8, tam: 1.9, modelo: 'cuspidor', cor: 0xff5c8a }, desc: 'Plantas alienígenas tomaram a estufa. Resistem a radiação, mas queimam fácil.',
    tema: { fundo: 0x030a06, piso: 0x1a2b20, linhas: 0x2f6a3a, borda: 0x9bd63a, luz: 0xa6ff3d, prop: 'planta', planeta: 0x2a6a3a } },
  { nome: 'Reator Criogênico', nivelMin: 7, salas: 5, inimigos: ['drone', 'bruto', 'artilheiro', 'saltador'], resist: ['crio'], fraco: ['plasma'], raio: 22, obstaculos: 7,
    chefe: { tipo: 'bruto', nome: 'Golem de Gelo', vida: 10, tam: 2.1, cor: 0x7fd8ff }, desc: 'O resfriamento do reator congelou tudo. Gelo não funciona aqui; fogo sim.',
    tema: { fundo: 0x040a12, piso: 0x203448, linhas: 0x4a8ab0, borda: 0x7fd8ff, luz: 0x7fd8ff, prop: 'cristal', planeta: 0x3a7aa0 } },
  { nome: 'Colmeia Xeno', nivelMin: 9, salas: 5, inimigos: ['rastejante', 'vespa', 'vespa', 'saltador', 'bruto', 'cuspidor'], resist: ['rad', 'nano'], fraco: ['crio'], raio: 24, obstaculos: 9,
    chefe: { tipo: 'chefe', nome: 'Rainha da Colmeia', vida: 1.4, tam: 1, modelo: 'rastejante', cor: 0xff5cc8 }, desc: 'Ninho vivo que pulsa nas paredes. A rainha protege os ovos.',
    tema: { fundo: 0x0a0408, piso: 0x2b1a28, linhas: 0x6a2a5a, borda: 0xff5cc8, luz: 0xa6ff3d, prop: 'casulo', planeta: 0x6a2a5a } },
  { nome: 'Câmara de Gravidade Zero', nivelMin: 11, salas: 6, inimigos: ['drone', 'artilheiro', 'bruto', 'vespa'], resist: ['grav'], fraco: ['ion'], raio: 24, obstaculos: 8,
    chefe: { tipo: 'artilheiro', nome: 'Sentinela Orbital', vida: 12, tam: 2.4, modelo: 'drone', cor: 0xb67bff }, desc: 'Destroços flutuam por toda parte. Campos gravitacionais não afetam as máquinas daqui.',
    tema: { fundo: 0x05030d, piso: 0x221d3a, linhas: 0x4a3a8a, borda: 0xb67bff, luz: 0xb67bff, prop: 'destroco', planeta: 0x4a3a8a } },
  { nome: 'Forja Estelar', nivelMin: 13, salas: 6, inimigos: ['bruto', 'artilheiro', 'drone', 'saltador', 'cuspidor'], resist: ['plasma'], fraco: ['crio'], raio: 23, obstaculos: 7,
    chefe: { tipo: 'bruto', nome: 'Ferreiro Colossal', vida: 14, tam: 2.4, cor: 0xff7a2f }, desc: 'Fornalhas alimentadas por uma estrela anã. Tudo aqui suporta calor extremo.',
    tema: { fundo: 0x0d0503, piso: 0x3a2018, linhas: 0x8a3a1a, borda: 0xff7a2f, luz: 0xff7a2f, prop: 'coluna', planeta: 0xa04a1a } },
  { nome: 'Núcleo do Vazio', nivelMin: 15, salas: 6, inimigos: ['drone', 'rastejante', 'bruto', 'artilheiro', 'saltador', 'vespa', 'cuspidor'], resist: [], fraco: [], raio: 25, obstaculos: 6,
    chefe: { tipo: 'chefe', nome: 'Leviatã do Vazio', vida: 2.4, tam: 1.3 }, desc: 'O coração da estação. Algo antigo acordou aqui.',
    tema: { fundo: 0x010103, piso: 0x14121f, linhas: 0x3a2a6a, borda: 0xe6e1fb, luz: 0xb67bff, prop: 'cristal', planeta: 0x1a1030 } }
];
