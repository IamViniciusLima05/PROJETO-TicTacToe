/* TicTacToe — minimax com poda, três níveis, placar por modo e desfazer */

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const banco = {
  ler(k, padrao) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? padrao; } catch { return padrao; } },
  salvar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem storage */ } }
};

const LINHAS = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const cfg = banco.ler('ttt_cfg', { modo: 'cpu', nivel: 'medio', lado: 'X' });
let placar = banco.ler('ttt_placar', { cpu: { X: 0, O: 0, E: 0 }, '2p': { X: 0, O: 0, E: 0 } });
let tab, vez, fim, historico, quemComeca = 'X', pensando = null;

const tabEl = $('#tabuleiro');
for (let i = 0; i < 9; i++) tabEl.insertAdjacentHTML('beforeend', `<button class="casa" data-i="${i}" role="gridcell" aria-label="Casa ${i + 1}, vazia"></button>`);
const casas = $$('.casa');

/* ---------- Regras ---------- */
function vencedor(t) {
  for (const l of LINHAS) if (t[l[0]] && t[l[0]] === t[l[1]] && t[l[0]] === t[l[2]]) return { quem: t[l[0]], linha: l };
  return t.every(Boolean) ? { quem: 'E' } : null;
}
const humano = () => cfg.lado, cpu = () => (cfg.lado === 'X' ? 'O' : 'X');
const vezDaCpu = () => cfg.modo === 'cpu' && vez === cpu() && !fim;

function minimax(t, jogador, eu, alfa, beta, prof) {
  const v = vencedor(t);
  if (v) return v.quem === 'E' ? 0 : v.quem === eu ? 10 - prof : prof - 10;
  const outro = jogador === 'X' ? 'O' : 'X';
  let melhor = jogador === eu ? -Infinity : Infinity;
  for (let i = 0; i < 9; i++) {
    if (t[i]) continue;
    t[i] = jogador; const s = minimax(t, outro, eu, alfa, beta, prof + 1); t[i] = null;
    if (jogador === eu) { melhor = Math.max(melhor, s); alfa = Math.max(alfa, s); } else { melhor = Math.min(melhor, s); beta = Math.min(beta, s); }
    if (beta <= alfa) break;
  }
  return melhor;
}
function melhorJogada(eu) {
  const livres = tab.map((v, i) => (v ? null : i)).filter((i) => i !== null);
  const chance = { facil: 0.25, medio: 0.7, impossivel: 1 }[cfg.nivel];
  if (Math.random() > chance) return livres[Math.floor(Math.random() * livres.length)];
  let melhor = -Infinity, opcoes = [];
  const outro = eu === 'X' ? 'O' : 'X';
  for (const i of livres) {
    tab[i] = eu; const s = minimax(tab, outro, eu, -Infinity, Infinity, 1); tab[i] = null;
    if (s > melhor) { melhor = s; opcoes = [i]; } else if (s === melhor) opcoes.push(i);
  }
  return opcoes[Math.floor(Math.random() * opcoes.length)]; // varia entre jogadas igualmente boas
}

/* ---------- Partida ---------- */
function novaPartida(alternar = true) {
  clearTimeout(pensando);
  if (alternar && cfg.modo === '2p') quemComeca = quemComeca === 'X' ? 'O' : 'X'; // no 2p, revezam quem começa
  if (cfg.modo === 'cpu') quemComeca = 'X';
  tab = Array(9).fill(null); vez = quemComeca; fim = null; historico = [];
  $('#risco').classList.remove('on');
  render(); if (vezDaCpu()) agendarCpu();
}
function jogar(i) {
  if (fim || tab[i]) return;
  tab[i] = vez; historico.push(i);
  const v = vencedor(tab);
  if (v) terminar(v); else vez = vez === 'X' ? 'O' : 'X';
  render(i);
  if (vezDaCpu()) agendarCpu();
}
function agendarCpu() { $('#status').textContent = 'Computador pensando…'; travar(true); pensando = setTimeout(() => jogar(melhorJogada(cpu())), 450 + Math.random() * 300); }
function terminar(v) {
  fim = v; placar[cfg.modo][v.quem]++; banco.salvar('ttt_placar', placar);
  if (v.linha) {
    const c = (i) => [50 + (i % 3) * 100, 50 + Math.floor(i / 3) * 100];
    const [a, b] = [c(v.linha[0]), c(v.linha[2])], dx = Math.sign(b[0] - a[0]) * 30, dy = Math.sign(b[1] - a[1]) * 30;
    Object.entries({ x1: a[0] - dx, y1: a[1] - dy, x2: b[0] + dx, y2: b[1] + dy }).forEach(([k, val]) => $('#linha').setAttribute(k, val));
    $('#risco').classList.add('on');
    if (cfg.modo === '2p' || v.quem === humano()) confete(v.quem);
  }
}
function desfazer() {
  if (!historico.length || pensando && vezDaCpu()) return;
  if (fim) { placar[cfg.modo][fim.quem]--; banco.salvar('ttt_placar', placar); fim = null; $('#risco').classList.remove('on'); }
  // contra a CPU volta até a última jogada sua
  const voltar = cfg.modo === 'cpu' ? (tab[historico.at(-1)] === cpu() ? 2 : 1) : 1;
  for (let k = 0; k < voltar && historico.length; k++) { const i = historico.pop(); vez = tab[i]; tab[i] = null; }
  render(); if (vezDaCpu()) agendarCpu();
}

/* ---------- Tela ---------- */
const SVG = {
  X: '<svg viewBox="0 0 100 100"><path class="px" d="M20 20 L80 80"/><path class="px" d="M80 20 L20 80"/></svg>',
  O: '<svg viewBox="0 0 100 100"><circle class="po" cx="50" cy="50" r="32" transform="rotate(-90 50 50)"/></svg>'
};
function nome(l) { return cfg.modo === 'cpu' ? (l === humano() ? 'Você' : 'CPU') : `Jogador ${l}`; }
function travar(on) { casas.forEach((c, i) => { c.disabled = on || !!tab[i] || !!fim; }); }
function render(ultima) {
  casas.forEach((c, i) => {
    const v = tab[i];
    if (!v) c.innerHTML = '';
    else if (!c.firstChild || c.dataset.v !== v) c.innerHTML = SVG[v];
    if (i !== ultima && v && c.dataset.v === v) c.querySelectorAll('path,circle').forEach((p) => { p.style.animation = 'none'; p.style.strokeDashoffset = 0; });
    c.dataset.v = v || ''; c.dataset.previa = vez === 'X' ? '✕' : '◯';
    c.style.color = vez === 'X' ? 'var(--x)' : 'var(--o)';
    c.classList.toggle('apagada', !!fim?.linha && !fim.linha.includes(i));
    c.setAttribute('aria-label', `Casa ${i + 1}, ${v || 'vazia'}`);
  });
  travar(vezDaCpu());
  const p = placar[cfg.modo];
  $('#pts-x').textContent = p.X; $('#pts-o').textContent = p.O; $('#pts-e').textContent = p.E;
  const suf = (l) => (cfg.modo === 'cpu' ? ` (${l})` : ''); $('#nome-x').textContent = nome('X') + suf('X'); $('#nome-o').textContent = nome('O') + suf('O');
  $('.pl.x').classList.toggle('vez', !fim && vez === 'X'); $('.pl.o').classList.toggle('vez', !fim && vez === 'O');
  let s;
  if (fim) s = fim.quem === 'E' ? 'Deu velha! 🤝' : cfg.modo === 'cpu' ? (fim.quem === humano() ? 'Você venceu! 🎉' : 'O computador venceu 🤖') : `Jogador ${fim.quem} venceu! 🎉`;
  else s = cfg.modo === 'cpu' ? (vez === humano() ? 'Sua vez' : 'Computador pensando…') : `Vez do jogador ${vez}`;
  $('#status').textContent = s;
  $('#desfazer').disabled = !historico.length;
  $('#opcoes-cpu').hidden = cfg.modo !== 'cpu';
  $$('.modo').forEach((b) => b.setAttribute('aria-pressed', b.dataset.modo === cfg.modo));
}
function confete(l) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cores = l === 'X' ? ['#e4572e', '#f3a712', '#23304a'] : ['#2d7dd2', '#3bb273', '#23304a'];
  for (let k = 0; k < 40; k++) {
    const d = document.createElement('i'); d.className = 'confete';
    d.style.cssText = `left:${Math.random() * 100}vw;background:${cores[k % 3]};animation-duration:${1.2 + Math.random() * 1.4}s;animation-delay:${Math.random() * .3}s`;
    document.body.append(d); setTimeout(() => d.remove(), 3200);
  }
}
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2200); }

/* ---------- Eventos ---------- */
tabEl.addEventListener('click', (e) => { const c = e.target.closest('.casa'); if (c && !c.disabled) jogar(+c.dataset.i); });
tabEl.addEventListener('keydown', (e) => {
  const i = casas.indexOf(document.activeElement); if (i < 0) return;
  const mov = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 3, ArrowUp: -3 }[e.key];
  if (mov) { e.preventDefault(); casas[(i + mov + 9) % 9].focus(); }
});
document.addEventListener('keydown', (e) => { if (/^[1-9]$/.test(e.key) && !e.target.closest('select')) { const c = casas[+e.key - 1]; if (!c.disabled) jogar(+e.key - 1); } });
$$('.modo').forEach((b) => b.addEventListener('click', () => { if (cfg.modo === b.dataset.modo) return; cfg.modo = b.dataset.modo; banco.salvar('ttt_cfg', cfg); quemComeca = 'O'; novaPartida(); }));
$('#nivel').addEventListener('change', (e) => { cfg.nivel = e.target.value; banco.salvar('ttt_cfg', cfg); toast(`Dificuldade: ${e.target.selectedOptions[0].text}`); novaPartida(false); });
$('#lado').addEventListener('change', (e) => { cfg.lado = e.target.value; banco.salvar('ttt_cfg', cfg); novaPartida(false); });
$('#nova').addEventListener('click', () => novaPartida());
$('#desfazer').addEventListener('click', desfazer);
let zerarT;
$('#zerar').addEventListener('click', (e) => {
  const b = e.currentTarget;
  if (!b.classList.contains('confirmar')) { b.classList.add('confirmar'); b.textContent = 'Toque de novo'; zerarT = setTimeout(() => { b.classList.remove('confirmar'); b.textContent = 'Zerar placar'; }, 3000); return; }
  clearTimeout(zerarT); b.classList.remove('confirmar'); b.textContent = 'Zerar placar';
  placar[cfg.modo] = { X: 0, O: 0, E: 0 }; banco.salvar('ttt_placar', placar); render(); toast('Placar zerado');
});

$('#nivel').value = cfg.nivel; $('#lado').value = cfg.lado;
novaPartida(false);
