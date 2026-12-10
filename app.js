/* Frank: interface (editor, execução, passo a passo, memória, testes, lições) */
(function () {
'use strict';
const P = window.Pseudo;
const LIC = window.PseudoLicoes || { modulos: [] };
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const LH = 21;

/* ---------------- dados ---------------- */
// módulos com a mesma ordem (vindos de arquivos diferentes) viram um só, na ordem em que foram carregados
const modulos = [];
for (const m of [...LIC.modulos].sort((a, b) => a.ordem - b.ordem)) {
  const ja = modulos.find(x => x.ordem === m.ordem);
  if (ja) ja.itens.push(...m.itens); else modulos.push({ ...m, itens: [...m.itens] });
}
// dentro do módulo, o campo pos (se houver) decide a ordem; sem pos, fica a ordem de carga
for (const m of modulos) m.itens.sort((a, b) => (a.pos ?? 1e9) - (b.pos ?? 1e9));
const itens = [];
for (const m of modulos) for (const it of m.itens) { it.mod = m; itens.push(it); }
const porId = new Map(itens.map(i => [i.id, i]));
const exercicios = itens.filter(i => i.tipo === 'exercicio');

const CHAVE = 'frank-v1';
let est = { codigos: {}, feitos: {}, vistos: {}, dicas: {}, bps: {}, atual: null };
try {
  const s = JSON.parse(localStorage.getItem(CHAVE) || 'null');
  if (s && typeof s === 'object') for (const k of Object.keys(est)) if (s[k] != null) est[k] = s[k];
} catch (e) { /* sem armazenamento */ }
const salvar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(est)); } catch (e) { /* cheio ou bloqueado */ } };


/* ---------------- elementos ---------------- */
const ta = $('#ta'), realce = $('#realce'), gutter = $('#gutter'), licao = $('#licao');
const cons = $('#console'), repl = $('#repl'), pMem = $('#pMem'), pTestes = $('#pTestes');
const status = $('#status'), barraPassos = $('#barraPassos'), bpInfo = $('#bpInfo');
const gaveta = $('#gaveta'), veu = $('#veu');
let item = null;
let ip = null;      // último interpretador (memória e console)
let passo = null;   // estado do passo a passo
let bps = new Set();
const marcas = { atual: 0, erro: 0, sint: 0 };

/* ---------------- realce de sintaxe ---------------- */
const KW = new Set(['se', 'então', 'entao', 'senão', 'senao', 'enquanto', 'faça', 'faca', 'repita', 'até', 'ate', 'para', 'var', 'const', 'constante', 'função', 'funcao', 'procedimento', 'div', 'mod', 'E', 'OU', 'NÃO', 'NAO', 'tipo', 'registro', 'vetor']);
const LIT = new Set(['nil', 'NIL', 'Nil', 'VERDADEIRO', 'verdadeiro', 'Verdadeiro', 'FALSO', 'falso', 'Falso', 'DEL', 'Ø']);
const RE_TOK = /(\{[^}]*\}?|\/\/[^\n]*)|('(?:[^'\n]|'')*'?|"[^"\n]*"?)|(\d+(?:\.\d+)?)|([\p{L}_][\p{L}\p{N}\p{M}_]*)|(←|<-|:=|<>|<=|>=|≠|≤|≥|∅|[\^↑=<>+\-−*/×])|(\n)|([ \t ]+)|([\s\S])/gu;
function tokens(src) {
  const out = [];
  RE_TOK.lastIndex = 0;
  let m;
  while ((m = RE_TOK.exec(src))) {
    const t = { tx: m[0], cls: '' };
    if (m[1]) t.cls = 't-com';
    else if (m[2]) t.cls = 't-str';
    else if (m[3]) t.cls = 't-num';
    else if (m[4]) t.id = true;
    else if (m[5]) t.cls = m[0] === '∅' ? 't-lit' : 't-op';
    else if (m[6]) t.nl = true;
    else if (m[7]) t.sp = true;
    out.push(t);
  }
  // classificação dos identificadores (olha vizinhos)
  let iniLinha = 0;
  for (let i = 0; i < out.length; i++) {
    const t = out[i];
    if (t.nl) { iniLinha = i + 1; continue; }
    if (!t.id) continue;
    let a = i - 1; while (a >= iniLinha && out[a].sp) a--;
    let d = i + 1; while (d < out.length && out[d].sp) d++;
    const ant = a >= iniLinha ? out[a] : null, prox = out[d] || null;
    const w = t.tx;
    if (ant && ant.tx === '.') continue;
    if (KW.has(w)) { t.cls = 't-kw'; continue; }
    if (LIT.has(w)) { t.cls = 't-lit'; continue; }
    if ((w === 'início' || w === 'inicio' || w === 'fim') && ((ant && ant.tx === 'registro') || (!ant && (!prox || prox.nl || prox.tx === ';')))) { t.cls = 't-kw'; continue; }
    if (w === 'de' && ant && ant.tx === ']') { t.cls = 't-kw'; continue; }
    if (w === 'passo' && out[iniLinha] && /^\s*$/.test(out[iniLinha].tx) ? out[iniLinha + 1] && out[iniLinha + 1].tx === 'para' : out[iniLinha] && out[iniLinha].tx === 'para') { t.cls = 't-kw'; continue; }
    if (P.EMB.has(w)) { t.cls = 't-emb'; continue; }
    if (prox && prox.tx === '(') t.cls = (a < iniLinha && i === iniLinha) ? 't-def' : 't-fn';
    else if (i === iniLinha && (!prox || prox.nl || prox.tx === ';')) {
      // procedimento sem parâmetros: cabeçalho sozinho na linha seguida de linha indentada
      let k = d; while (k < out.length && !out[k].nl) k++;
      if (out[k + 1] && out[k + 1].sp) t.cls = 't-def';
    }
  }
  return out;
}
function linhasHTML(src) {
  const linhas = [];
  let atual = '';
  for (const t of tokens(src)) {
    if (t.nl) { linhas.push(atual); atual = ''; continue; }
    const partes = t.tx.split('\n');
    partes.forEach((p, i) => {
      if (i > 0) { linhas.push(atual); atual = ''; }
      if (p) atual += t.cls ? `<span class="${t.cls}">${esc(p)}</span>` : esc(p);
    });
  }
  linhas.push(atual);
  return linhas;
}
const realcar = src => linhasHTML(src.replace(/\n$/, '')).join('\n');

/* ---------------- editor ---------------- */
function desenhaEditor() {
  const ls = linhasHTML(ta.value);
  realce.innerHTML = ls.map(h => `<div class="l">${h}</div>`).join('');
  let g = '';
  for (let i = 1; i <= ls.length; i++) g += `<div class="n" data-l="${i}">${i}</div>`;
  gutter.innerHTML = g;
  aplicaMarcas();
  sincroniza();
}
function aplicaMarcas() {
  const ls = realce.children, gs = gutter.children;
  for (let i = 0; i < ls.length; i++) {
    const n = i + 1;
    ls[i].className = 'l' + (n === marcas.atual ? ' atual' : n === marcas.erro ? ' erro' : '');
    if (gs[i]) gs[i].className = 'n' + (bps.has(n) ? ' bp' : '') + (n === marcas.atual ? ' atual' : '') + (n === marcas.erro || n === marcas.sint ? ' erro' : '');
  }
}
function sincroniza() {
  realce.style.transform = `translate(${-ta.scrollLeft}px,${-ta.scrollTop}px)`;
  gutter.style.transform = `translateY(${-ta.scrollTop}px)`;
}
ta.addEventListener('scroll', sincroniza);
function irParaLinha(n, focar) {
  if (!n) return;
  const y = (n - 1) * LH;
  if (y < ta.scrollTop || y > ta.scrollTop + ta.clientHeight - 3 * LH) ta.scrollTop = Math.max(0, y - ta.clientHeight / 3);
  if (focar) {
    const ls = ta.value.split('\n');
    let pos = 0;
    for (let i = 0; i < n - 1 && i < ls.length; i++) pos += ls[i].length + 1;
    pos += (ls[n - 1] || '').match(/^ */)[0].length;
    ta.focus();
    ta.setSelectionRange(pos, pos);
  }
  sincroniza();
}
function inserir(txt, ini, fim) {
  ta.focus();
  if (ini != null) ta.setSelectionRange(ini, fim);
  let ok = false;
  try { ok = document.execCommand('insertText', false, txt); } catch (e) { ok = false; }
  if (!ok) { ta.setRangeText(txt, ta.selectionStart, ta.selectionEnd, 'end'); aoMudar(); }
}
function blocoLinhas() {
  const v = ta.value, s = ta.selectionStart, e = ta.selectionEnd;
  const ini = v.lastIndexOf('\n', s - 1) + 1;
  let fim = v.indexOf('\n', e > s && v[e - 1] === '\n' ? e - 1 : e);
  if (fim < 0) fim = v.length;
  return [ini, fim];
}
function indenta() {
  const s = ta.selectionStart, e = ta.selectionEnd, v = ta.value;
  if (s === e || !v.slice(s, e).includes('\n')) { inserir('   '); return; }
  const [ini, fim] = blocoLinhas();
  const novo = v.slice(ini, fim).split('\n').map(l => (l ? '   ' + l : l)).join('\n');
  inserir(novo, ini, fim);
  ta.setSelectionRange(ini, ini + novo.length);
}
function desindenta() {
  const [ini, fim] = blocoLinhas();
  const v = ta.value;
  const novo = v.slice(ini, fim).split('\n').map(l => l.replace(/^ {1,3}/, '')).join('\n');
  if (novo === v.slice(ini, fim)) return;
  inserir(novo, ini, fim);
  ta.setSelectionRange(ini, ini + novo.length);
}
function novaLinha() {
  const v = ta.value, s = ta.selectionStart;
  const antes = v.slice(v.lastIndexOf('\n', s - 1) + 1, s);
  let ind = antes.match(/^ */)[0].length;
  const m = antes.match(/^(\s*)(então|entao|senão|senao|faça|faca)(\s+)\S/);
  if (m) ind = m[1].length + m[2].length + m[3].length;
  else if (/(^|\s)(então|entao|senão|senao|faça|faca|repita)\s*$/.test(antes)) ind += 3;
  else if (ind === 0 && /^[\p{L}_][\p{L}\p{N}\p{M}_]*\s*(\([^()]*\))?\s*(:\s*[^;]*)?;\s*$/u.test(antes)) ind = 3;
  inserir('\n' + ' '.repeat(ind));
}
let autoMenor = -1;
ta.addEventListener('mousedown', () => { autoMenor = -1; });
ta.addEventListener('keydown', e => {
  if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); if (e.shiftKey) desindenta(); else indenta(); return; }
  if (e.key === 'Enter' && !e.ctrlKey && !e.shiftKey && !e.altKey && !e.metaKey) { e.preventDefault(); novaLinha(); return; }
  // < vira <> (diferente); logo em seguida, - vira ←, = vira <=, > não duplica, Backspace volta a <
  const sem = !e.ctrlKey && !e.altKey && !e.metaKey;
  if (autoMenor >= 0) {
    const s = ta.selectionStart, ok = s === autoMenor && s === ta.selectionEnd && ta.value.slice(s - 2, s) === '<>';
    autoMenor = -1;
    if (ok && sem) {
      if (e.key === '-') { e.preventDefault(); inserir('←', s - 2, s); return; }
      if (e.key === '=') { e.preventDefault(); inserir('<=', s - 2, s); return; }
      if (e.key === '>') { e.preventDefault(); return; }
    }
  }
  if (e.key === '<' && sem && ta.selectionStart === ta.selectionEnd) {
    e.preventDefault();
    inserir('<>');
    autoMenor = ta.selectionStart;
    return;
  }
  // fecha ( [ { sozinho; com texto selecionado, envolve a seleção
  const PARES = { '(': ')', '[': ']', '{': '}' };
  // dentro de um texto entre aspas ('(' ou '[') não fecha sozinho
  const linhaAntes = ta.value.slice(ta.value.lastIndexOf('\n', ta.selectionStart - 1) + 1, ta.selectionStart);
  const emTexto = (linhaAntes.match(/'/g) || []).length % 2 === 1;
  if (PARES[e.key] && !emTexto && !e.ctrlKey && !e.altKey && !e.metaKey) {
    e.preventDefault();
    const s = ta.selectionStart, f = ta.selectionEnd, sel = ta.value.slice(s, f);
    inserir(e.key + sel + PARES[e.key]);
    ta.setSelectionRange(s + 1, s + 1 + sel.length);
    return;
  }
  // digitar o fechamento que já está logo à frente só pula por cima dele
  if ((e.key === ')' || e.key === ']' || e.key === '}') && !emTexto && !e.ctrlKey && !e.altKey && !e.metaKey
      && ta.selectionStart === ta.selectionEnd && ta.value[ta.selectionStart] === e.key) {
    e.preventDefault();
    ta.setSelectionRange(ta.selectionStart + 1, ta.selectionStart + 1);
    return;
  }
  if (e.key === 'Backspace' && ta.selectionStart === ta.selectionEnd) {
    const v = ta.value, s = ta.selectionStart;
    // apagar a abertura de um par vazio apaga o fechamento junto
    if (s > 0 && PARES[v[s - 1]] && v[s] === PARES[v[s - 1]]) { e.preventDefault(); inserir('', s - 1, s + 1); return; }
    const antes = v.slice(v.lastIndexOf('\n', s - 1) + 1, s);
    if (antes.length >= 2 && /^ +$/.test(antes)) { e.preventDefault(); const n = antes.length % 3 || 3; inserir('', s - Math.min(n, antes.length), s); }
  }
});
ta.addEventListener('input', () => {
  const p = ta.selectionStart;
  if (p >= 2 && p === ta.selectionEnd && ta.value.slice(p - 2, p) === '<-') { inserir('←', p - 2, p); return; }
  // acento agudo/crase digitados no lugar do apóstrofo viram aspas simples
  if (p >= 1 && p === ta.selectionEnd && /[´`‘’]/.test(ta.value[p - 1])) { inserir("'", p - 1, p); return; }
  aoMudar();
});
let tSalvar = 0, tSint = 0;
function aoMudar() {
  desenhaEditor();
  if (!item) return;
  est.codigos[item.id] = ta.value;
  clearTimeout(tSalvar);
  tSalvar = setTimeout(() => { salvar(); const s = $('#salvo'); s.textContent = 'salvo'; setTimeout(() => { s.textContent = ''; }, 1400); }, 450);
  if (passo) { pararPasso(); notaConsole('O passo a passo foi encerrado porque o código mudou.'); }
  if (marcas.erro) { marcas.erro = 0; aplicaMarcas(); }
  clearTimeout(tSint);
  tSint = setTimeout(checaSintaxe, 350);
}
function checaSintaxe() {
  const e = P.verificarSintaxe(ta.value, item ? item.bib : []);
  if (!e) { status.className = 'status ok'; status.textContent = '✓ sintaxe ok'; marcas.sint = 0; }
  else {
    status.className = 'status err';
    status.innerHTML = `✗ <b>linha ${e.linha}:</b>&nbsp;${esc(e.message)}`;
    status.title = 'clique para ir até a linha';
    status.dataset.linha = e.linha;
    marcas.sint = e.bib ? 0 : e.linha;
  }
  aplicaMarcas();
}
status.addEventListener('click', () => { if (status.dataset.linha && status.classList.contains('err')) irParaLinha(+status.dataset.linha, true); });
gutter.parentElement.addEventListener('click', e => {
  const n = e.target.closest('.n');
  if (!n || !item) return;
  const l = +n.dataset.l;
  if (bps.has(l)) bps.delete(l); else bps.add(l);
  est.bps[item.id] = [...bps];
  salvar();
  aplicaMarcas();
});
for (const b of document.querySelectorAll('.sym')) b.addEventListener('click', () => inserir(b.dataset.s));

/* ---------------- console ---------------- */
let buf = '';
function tiraVazio() { const v = cons.querySelector('.vazio'); if (v) v.remove(); }
function addConsole(el) { tiraVazio(); cons.appendChild(el); cons.scrollTop = cons.scrollHeight; }
function despeja() {
  if (!buf) return;
  let t = buf;
  buf = '';
  if (t.length > 200000) t = t.slice(0, 200000) + '\n… (saída cortada: grande demais)\n';
  const last = cons.lastElementChild;
  if (last && last.classList.contains('out')) last.textContent += t;
  else { const s = document.createElement('div'); s.className = 'out'; s.textContent = t; addConsole(s); }
  cons.scrollTop = cons.scrollHeight;
}
function limpaConsole() { cons.innerHTML = ''; buf = ''; }
function notaConsole(txt, cls) { despeja(); const d = document.createElement('div'); d.className = cls || 'fim'; d.textContent = txt; addConsole(d); }
function normalizaErro(e) {
  if (e instanceof P.ErroPseudo) return e;
  if (e instanceof RangeError) return new P.ErroPseudo('a recursão ficou funda demais e estourou a pilha de execução: confira o caso base (a condição que faz a recursão parar)', 0, 0, 'execução');
  if (window.console) window.console.error(e);
  return new P.ErroPseudo('erro interno do ambiente: ' + (e && e.message), 0, 0, 'execução');
}
function pilhaHTML(e) {
  if (!e.pilha || e.pilha.length < 2) return '';
  const partes = e.pilha.map(q => (q.sub ? `${esc(q.nome)}${q.bib ? ' (biblioteca)' : ` (linha ${q.linha})`}` : `programa principal (linha ${q.linha})`));
  return `<span class="pilha">Chamadas: ${partes.join(' → ')}</span>`;
}
function erroHTML(e) {
  const l = e.linhaUsuario;
  const tipo = e.tipo === 'sintaxe' ? 'Erro de sintaxe' : 'Erro';
  return `<b>${tipo}${l ? ` na <button class="lk" data-linha="${l}">linha ${l}</button>` : ''}:</b> ${esc(e.message)}${pilhaHTML(e)}`;
}
function mostraErro(e0) {
  despeja();
  const e = normalizaErro(e0);
  const d = document.createElement('div');
  d.className = 'erro';
  d.innerHTML = erroHTML(e);
  addConsole(d);
  if (e.linhaUsuario && !e.trecho) { marcas.erro = e.linhaUsuario; aplicaMarcas(); irParaLinha(e.linhaUsuario); }
  return e;
}
document.addEventListener('click', e => {
  const b = e.target.closest('.lk[data-linha]');
  if (b) irParaLinha(+b.dataset.linha, true);
});

/* ---------------- execução ---------------- */
function novoInterp(prog, modoPasso) { return new P.Interp(prog, { modoPasso, aoEscrever: t => { buf += t; } }); }
function compila() { return P.compilar(ta.value, item.bib); }
function limpaMarcas() { marcas.atual = 0; marcas.erro = 0; aplicaMarcas(); }
function executar() {
  pararPasso();
  limpaConsole();
  limpaMarcas();
  mostraAba('saida');
  let prog;
  try { prog = compila(); } catch (e) { const en = mostraErro(e); ip = null; renderMem(); return; }
  ip = novoInterp(prog, false);
  let erro = null;
  try { ip.executarTudo(); } catch (e) { erro = mostraErro(e); }
  despeja();
  if (!erro) notaConsole(cons.querySelector('.out') ? `fim do programa (${ip.passos.toLocaleString('pt-BR')} passos)` : 'o programa terminou sem escrever nada (use escreva para mostrar valores, ou o console abaixo)');
  renderMem();
}
function iniciarPasso() {
  pararPasso();
  limpaConsole();
  limpaMarcas();
  let prog;
  try { prog = compila(); } catch (e) { mostraAba('saida'); mostraErro(e); return; }
  mostraAba('mem');
  const novo = novoInterp(prog, true);
  passo = { ip: novo, g: novo.rodarPrograma(), k: 0, pausa: null, fim: false, prog, erro: null };
  ip = novo;
  barraPassos.classList.add('on');
  avancaUm();
  depoisDoPasso();
}
function avancaUm() {
  const p = passo;
  p.ip.t0 = Date.now();
  let r;
  try { r = p.g.next(); }
  catch (e) { p.fim = true; p.pausa = null; p.erro = mostraErro(e); return false; }
  if (r.done) { p.fim = true; p.pausa = null; return false; }
  p.k++;
  p.pausa = r.value;
  return true;
}
function proximo() { if (!passo) { iniciarPasso(); return; } if (passo.fim) return; avancaUm(); depoisDoPasso(); }
function porCima() {
  if (!passo) { iniciarPasso(); return; }
  if (passo.fim) return;
  const prof = passo.pausa ? passo.pausa.prof : 1;
  const t0 = Date.now();
  while (avancaUm()) {
    if (passo.pausa.prof <= prof) break;
    if (Date.now() - t0 > 4000) { notaConsole('Pausei: a chamada estava demorando muito (laço infinito?).'); break; }
  }
  depoisDoPasso();
}
function continuar() {
  if (!passo) { iniciarPasso(); if (!passo || passo.fim || bps.has(passo.pausa && passo.pausa.linha)) return; }
  if (passo.fim) return;
  const t0 = Date.now();
  while (avancaUm()) {
    const pz = passo.pausa;
    if (bps.has(pz.linha) && !pz.evento) break;
    if (Date.now() - t0 > 4000) { notaConsole('Pausei: a execução estava demorando muito (laço infinito?). Use Próximo para ver onde ela está.'); break; }
  }
  depoisDoPasso();
}
function voltar() {
  if (!passo || passo.k <= 1) return;
  const alvo = passo.k - 1;
  limpaConsole();
  limpaMarcas();
  const novo = novoInterp(passo.prog, true);
  passo = { ip: novo, g: novo.rodarPrograma(), k: 0, pausa: null, fim: false, prog: passo.prog, erro: null };
  ip = novo;
  while (passo.k < alvo && avancaUm()) { /* refaz até o passo anterior */ }
  depoisDoPasso();
}
function depoisDoPasso() {
  despeja();
  const p = passo;
  if (!p) return;
  if (p.fim) {
    marcas.atual = 0;
    aplicaMarcas();
    bpInfo.textContent = p.erro ? `Parou com erro no passo ${p.k}.` : `O programa terminou (${p.k} passos). Clique em Parar ou mude o código.`;
    if (!p.erro) notaConsole('fim do programa');
  } else {
    const pz = p.pausa;
    marcas.atual = pz.linha;
    aplicaMarcas();
    irParaLinha(pz.linha);
    const q = p.ip.quadro;
    let info = `Passo ${p.k} · linha ${pz.linha}`;
    if (q.sub) info += ` · dentro de ${q.nome}` + (q.linhaChamada ? ` (chamada na linha ${q.linhaChamada})` : '');
    if (pz.evento === 'retorno') info = `Passo ${p.k} · ${pz.nome} ` + (pz.func ? `devolve ${P.mostra(pz.valor, false)}` : 'terminou') + (q.linhaChamada ? `, voltando para a linha ${q.linhaChamada}` : '');
    bpInfo.textContent = info;
  }
  $('#bpProx').disabled = $('#bpPorCima').disabled = $('#bpCont').disabled = p.fim;
  $('#bpVoltar').disabled = p.k <= 1;
  renderMem();
}
function pararPasso() {
  if (!passo) return;
  passo = null;
  barraPassos.classList.remove('on');
  marcas.atual = 0;
  aplicaMarcas();
}

/* ---------------- console interativo ---------------- */
const hist = [];
let hPos = 0;
repl.addEventListener('keydown', e => {
  if (e.key === 'Enter') { e.preventDefault(); const s = repl.value; if (!s.trim()) return; hist.push(s); hPos = hist.length; repl.value = ''; avaliar(s); }
  else if (e.key === 'ArrowUp') { if (hPos > 0) { hPos--; repl.value = hist[hPos]; e.preventDefault(); } }
  else if (e.key === 'ArrowDown') { if (hPos < hist.length) { hPos++; repl.value = hist[hPos] || ''; e.preventDefault(); } }
});
function avaliar(src) {
  const eco = document.createElement('div');
  eco.className = 'eco';
  eco.textContent = '› ' + src;
  addConsole(eco);
  if (!ip) {
    try { ip = novoInterp(compila(), false); ip.executarTudo(); despeja(); }
    catch (e) { mostraErro(e); return; }
  }
  try {
    const r = ip.executarTrecho(src, { noQuadroAtual: !!passo });
    despeja();
    const txt = r.temValor ? P.mostra(r.valor, false) : '';
    if (r.temValor) { const d = document.createElement('div'); d.className = 'res'; d.textContent = txt; addConsole(d); }
  } catch (e) { mostraErro(e); }
  renderMem();
}

/* ---------------- memória ---------------- */
const SUB = '₀₁₂₃₄₅₆₇₈₉';
const subscrito = n => String(n).split('').map(d => SUB[+d]).join('');
const MARCADORES = /^(topo|topo1|topo2|início|inicio|fim|ult|primeiro|último|ultimo|n|tam|raiz|livre)$/i;
function infoDe(no) {
  const c = no.campos.get('info');
  if (c) return P.mostra(c.v, false);
  const outros = [...no.campos].filter(([, x]) => !(x.v instanceof P.No) && x.v !== null);
  return outros.length ? outros.map(([k, x]) => `${k}: ${P.mostra(x.v, false)}`).join(', ') : `nó ${no.id}`;
}
function renderMem() {
  if (!ip) { pMem.innerHTML = '<p class="vazio">Use o Passo a passo (F10) ou Executar para ver as variáveis, os nós e os ponteiros.</p>'; return; }
  const qs = ip.quadros;
  const oculta = n => n.startsWith('__') || ip.predef.has(n);
  const rot = new Map();
  const addRot = (no, t) => { if (!rot.has(no)) rot.set(no, []); const a = rot.get(no); if (!a.includes(t) && a.length < 5) a.push(t); };
  const raizes = [];
  const visita = (v, nome, prof) => {
    if (v instanceof P.No) { addRot(v, nome); raizes.push(v); }
    else if (v instanceof P.Reg && prof < 4) { for (const [k, c] of v.campos) visita(c.v, `${nome}.${k}`, prof + 1); }
    else if (v instanceof P.Vet && prof < 4) { let n = 0; for (const [i, c] of v.cels) { if (++n > 300) break; visita(c.v, `${nome}[${i}]`, prof + 1); } }
  };
  const dono = new Map();
  qs.forEach((q, qi) => { for (const [n, c] of q.vars) if (!oculta(n) && !dono.has(c)) dono.set(c, { qi, nome: n }); });
  const nomeQ = qi => (qi === 0 ? 'programa principal' : qs[qi].nome);
  qs.forEach((q, qi) => {
    const plano = qi === 0 || qi === qs.length - 1;
    for (const [n, c] of q.vars) if (!oculta(n)) visita(c.v, plano ? n : n + subscrito(qi), 0);
    if (q.sub && q.resultado.v !== P.INDEF) visita(q.resultado.v, q.nome, 0);
  });
  // alcançáveis
  const alc = new Set();
  const fila = [...raizes];
  while (fila.length && alc.size < 2000) {
    const no = fila.shift();
    if (!(no instanceof P.No) || alc.has(no)) continue;
    alc.add(no);
    if (no.liberado) continue;
    for (const [, c] of no.campos) if (c.v instanceof P.No && !alc.has(c.v)) fila.push(c.v);
  }
  const vazados = ip.heap.filter(no => !no.liberado && !alc.has(no));
  // variáveis por quadro
  const quadrosHTML = [];
  for (let qi = qs.length - 1; qi >= 0; qi--) {
    const q = qs[qi];
    const linhas = [];
    for (const [n, c] of q.vars) {
      if (oculta(n)) continue;
      const d = dono.get(c);
      const alias = d && d.qi !== qi ? `<div class="alias">é a variável ${esc(d.nome)} de ${esc(nomeQ(d.qi))} (passada por referência)</div>` : '';
      linhas.push(`<tr><th>${esc(n)}</th><td>${valHTML(c.v, 0)}${alias}</td></tr>`);
    }
    if (q.sub && q.resultado.v !== P.INDEF) linhas.push(`<tr><th>${esc(q.nome)}</th><td>${valHTML(q.resultado.v, 0)}<div class="alias">valor que a função vai devolver</div></td></tr>`);
    const tit = q.sub ? `${esc(q.nome)}(${q.sub.params.map(p => esc(p.nome)).join(', ')})` : 'programa principal';
    const inf = q.sub ? (q.sub.bib ? 'biblioteca' : `linha ${q.linha}${q.linhaChamada ? ` · chamada na linha ${q.linhaChamada}` : ''}`) : (q.linha ? `linha ${q.linha}` : '');
    quadrosHTML.push(`<div class="quadro${qi === qs.length - 1 && qs.length > 1 ? ' topo-q' : ''}"><div class="qt">${tit}<span>${inf}</span></div>${linhas.length ? `<table class="vars">${linhas.join('')}</table>` : '<div class="vazio" style="padding:6px 10px;font-size:13px">sem variáveis ainda</div>'}</div>`);
  }
  // estruturas
  const desenhados = new Set();
  const estr = [];
  const nos = [...alc];
  const arv = nos.filter(n => n.campos.has('esq') || n.campos.has('dir'));
  const ehFilho = new Set();
  for (const n of arv) for (const k of ['esq', 'dir']) { const c = n.campos.get(k); if (c && c.v instanceof P.No) ehFilho.add(c.v); }
  const raizesArv = arv.filter(n => !ehFilho.has(n)).sort((a, b) => (rot.has(b) - rot.has(a)) || a.id - b.id);
  for (const r of raizesArv) estr.push(arvSVG(r, rot, desenhados));
  for (const n of arv) if (!desenhados.has(n)) estr.push(arvSVG(n, rot, desenhados));
  estr.push(...cadeias(nos.filter(n => !desenhados.has(n)), rot, desenhados));
  let vazHTML = '';
  if (vazados.length) {
    const ds = new Set();
    const vz = cadeias(vazados.slice(0, 300), new Map(), ds);
    vazHTML = `<div class="vaz"><h4>Nós inacessíveis (vazamento de memória): ${vazados.length}</h4><p style="margin:0 0 6px;font-size:13px">Nenhuma variável aponta para estes nós e eles não foram devolvidos com dispose.</p><div class="estr">${vz.join('')}</div></div>`;
  }
  const cont = `${ip.contNovo + ip.heap.length - ip.contNovo} nós criados · ${ip.heap.filter(n => n.liberado).length} liberados com dispose`;
  pMem.innerHTML = `<div class="mem"><div><h4>Variáveis${qs.length > 1 ? ' (a chamada atual em destaque)' : ''}</h4>${quadrosHTML.join('')}</div>` +
    `<div><h4>Nós e ponteiros <span style="font-weight:400">· ${cont}</span></h4><div class="estr">${estr.length ? estr.join('') : '<p class="vazio" style="margin:0">Nenhum nó alcançável. Os nós aparecem aqui quando você usa novo (ou CriaLista).</p>'}${vazHTML}</div></div></div>`;
}
function valHTML(v, prof) {
  if (v === P.INDEF) return '<span class="indef" title="ainda não recebeu valor">?</span>';
  if (v === null) return '<span class="ptr">nil</span>';
  if (v instanceof P.No) return v.liberado ? '<span class="ptr" style="color:var(--err)">→ nó liberado (dispose)</span>' : `<span class="ptr">→ nó ${esc(infoDe(v))}</span>`;
  if (v instanceof P.Reg) {
    if (prof > 3) return '{…}';
    const marcas = new Map();
    for (const [k, c] of v.campos) if (MARCADORES.test(k) && Number.isInteger(c.v)) { if (!marcas.has(c.v)) marcas.set(c.v, []); marcas.get(c.v).push(k); }
    const ls = [...v.campos].map(([k, c]) => `<tr><th>${esc(k)}</th><td>${c.v instanceof P.Vet ? vetHTML(c.v, marcas, prof + 1) : valHTML(c.v, prof + 1)}</td></tr>`);
    return `<table class="subreg">${ls.join('')}</table>`;
  }
  if (v instanceof P.Vet) return vetHTML(v, null, prof + 1);
  return `<span>${esc(P.mostra(v, false))}</span>`;
}
function vetHTML(v, marcas, prof) {
  const idx = [];
  if (v.hi !== null) for (let i = v.lo; i <= v.hi && idx.length < 40; i++) idx.push(i);
  else idx.push(...[...v.cels.keys()].sort((a, b) => a - b).slice(0, 40));
  const total = v.hi !== null ? v.hi - v.lo + 1 : v.cels.size;
  const cel = i => {
    const c = v.cels.get(i);
    const val = c ? c.v : P.INDEF;
    const conteudo = val instanceof P.Reg ? valHTML(val, prof + 1) : val instanceof P.No ? '•' : val === P.INDEF ? '<span class="indef">?</span>' : esc(P.mostra(val, false));
    const m = marcas && marcas.get(i) ? `<span class="m">${esc(marcas.get(i).join(', '))}</span>` : '';
    return `<div class="cel"><span class="v">${conteudo}</span><span class="i">${i}</span>${m}</div>`;
  };
  return `<span class="cels">${idx.map(cel).join('')}${total > idx.length ? '<div class="cel"><span class="v">…</span><span class="i"></span></div>' : ''}</span>`;
}
function cadeias(nos, rot, desenhados) {
  const out = [];
  const lig = n => (n.campos.has('prox') ? 'prox' : n.campos.has('suc') ? 'suc' : null);
  const conj = new Set(nos);
  const temPred = new Set();
  for (const n of nos) { const l = lig(n); if (!l || n.liberado) continue; const c = n.campos.get(l); if (c && c.v instanceof P.No && conj.has(c.v)) temPred.add(c.v); }
  const ordem = [...nos].sort((a, b) => ((rot.has(b) ? 1 : 0) - (rot.has(a) ? 1 : 0)) || a.id - b.id);
  for (const n of ordem) if (!desenhados.has(n) && !temPred.has(n)) out.push(cadeiaHTML(n, rot, desenhados));
  // ciclos (listas circulares)
  for (const n of ordem) {
    if (desenhados.has(n)) continue;
    let ini = n;
    const r = rot.get(n);
    if (r && r.some(x => /ult/i.test(x))) { const l = lig(n); const c = l && n.campos.get(l); if (c && c.v instanceof P.No) ini = c.v; }
    out.push(cadeiaHTML(ini, rot, desenhados));
  }
  return out;
}
function noHTML(no, rot, l) {
  const rs = rot.get(no);
  const partes = [];
  if (no.liberado) partes.push(`<span>${esc(infoDe(no))}</span><span>✗</span>`);
  else {
    const pred = no.campos.get('pred');
    if (pred && l === 'suc') partes.push(`<span class="pp" title="pred">${pred.v === null ? '/' : pred.v === P.INDEF ? '?' : '•'}</span>`);
    let temDado = false;
    for (const [k, c] of no.campos) {
      if (k === l || (k === 'pred' && l === 'suc')) continue;
      const v = c.v;
      if (v instanceof P.No || v === null) { partes.push(`<span class="pp" title="${esc(k)}">${v === null ? '/' : '•'}</span>`); continue; }
      temDado = true;
      partes.push(`<span title="${esc(k)}">${k === 'info' || no.campos.size <= 2 ? esc(P.mostra(v, false)) : `${esc(k)}: ${esc(P.mostra(v, false))}`}</span>`);
    }
    if (!temDado && !no.campos.size) partes.push(`<span class="indef" title="nó sem campos preenchidos">?</span>`);
    if (l) { const c = no.campos.get(l); partes.push(`<span class="pp" title="${l}">${c.v === null ? '/' : c.v === P.INDEF ? '?' : '•'}</span>`); }
  }
  return `<div class="noc"><span class="rot">${rs ? esc(rs.join(', ')) : ''}</span><div class="no${no.liberado ? ' lib' : ''}" title="${no.liberado ? 'nó liberado com dispose' : 'nó ' + no.id}">${partes.join('')}</div></div>`;
}
function cadeiaHTML(ini, rot, desenhados) {
  const partes = [];
  const nesta = new Set();
  let q = ini;
  for (let guarda = 0; q instanceof P.No && guarda < 300; guarda++) {
    const l = q.campos.has('prox') ? 'prox' : q.campos.has('suc') ? 'suc' : null;
    desenhados.add(q);
    nesta.add(q);
    partes.push(noHTML(q, rot, l));
    if (q.liberado || !l) break;
    const nx = q.campos.get(l).v;
    if (nx === null) { partes.push('<span class="seta">→</span><span class="fimc">nil</span>'); break; }
    if (nx === P.INDEF) { partes.push('<span class="seta">→</span><span class="fimc indef" title="o campo ainda não recebeu valor">?</span>'); break; }
    if (!(nx instanceof P.No)) { partes.push(`<span class="seta">→</span><span class="fimc">${esc(P.mostra(nx, false))}</span>`); break; }
    if (nesta.has(nx)) { partes.push(`<span class="seta">→</span><span class="fimc">↺ volta ao ${esc(infoDe(nx))}</span>`); break; }
    if (desenhados.has(nx)) { partes.push(`<span class="seta">→</span><span class="fimc">(segue no nó ${esc(infoDe(nx))}, desenhado acima)</span>`); break; }
    const dupla = l === 'suc' && nx.campos.get('pred') && nx.campos.get('pred').v === q;
    partes.push(`<span class="seta">${dupla ? '⇄' : '→'}</span>`);
    q = nx;
  }
  return `<div class="cadeia-w"><div class="cadeia">${partes.join('')}</div></div>`;
}
function arvSVG(raiz, rot, desenhados) {
  const pos = new Map();
  let x = 0, maxD = 0;
  const percorre = (no, d) => {
    if (!(no instanceof P.No) || pos.has(no) || d > 40) return;
    pos.set(no, null);
    desenhados.add(no);
    const e = no.liberado ? null : no.campos.get('esq'), r = no.campos.get('dir');
    if (e) percorre(e.v, d + 1);
    pos.set(no, { x: x++, d });
    maxD = Math.max(maxD, d);
    if (r && !no.liberado) percorre(r.v, d + 1);
  };
  percorre(raiz, 0);
  const DX = 50, DY = 60, MX = 30, MY = 30;
  const W = Math.max(x * DX + MX, 140), H = (maxD + 1) * DY + 6;
  const cx = p => MX / 2 + p.x * DX + DX / 2 - 10, cy = p => MY + p.d * DY;
  let arestas = '', nosS = '';
  for (const [no, p] of pos) {
    if (!p || no.liberado) continue;
    for (const k of ['esq', 'dir']) {
      const c = no.campos.get(k);
      if (c && c.v instanceof P.No && pos.get(c.v)) { const f = pos.get(c.v); arestas += `<line x1="${cx(p)}" y1="${cy(p) + 14}" x2="${cx(f)}" y2="${cy(f) - 14}" stroke="var(--no-borda)" stroke-width="1.5"/>`; }
      else if (c && c.v === P.INDEF) nosS += `<text x="${cx(p) + (k === 'esq' ? -16 : 16)}" y="${cy(p) + 30}" text-anchor="middle" class="indef" style="fill:var(--mut)">?</text>`;
    }
  }
  for (const [no, p] of pos) {
    if (!p) continue;
    const t = infoDe(no);
    const w = Math.max(32, t.length * 8.4 + 14);
    nosS += `<g><rect x="${cx(p) - w / 2}" y="${cy(p) - 14}" width="${w}" height="28" rx="6" fill="${no.liberado ? 'var(--err-suave)' : 'var(--no)'}" stroke="${no.liberado ? 'var(--err)' : 'var(--no-borda)'}" stroke-width="1.5"${no.liberado ? ' stroke-dasharray="4 3"' : ''}/><text x="${cx(p)}" y="${cy(p) + 4.5}" text-anchor="middle">${esc(t)}</text>`;
    const r = rot.get(no);
    if (r) nosS += `<text class="rot" x="${cx(p)}" y="${cy(p) - 19}" text-anchor="middle">${esc(r.join(', '))}</text>`;
    nosS += '</g>';
  }
  return `<div class="arv-w"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="árvore">${arestas}${nosS}</svg></div>`;
}

/* ---------------- testes ---------------- */
function testar() {
  pararPasso();
  mostraAba('testes');
  const cont = $('#contTestes');
  if (!item.testes.length) {
    pTestes.innerHTML = '<p class="vazio">Esta lição não tem testes automáticos. Use Executar e o Passo a passo para explorar os exemplos, e siga para o próximo item.</p>';
    cont.hidden = true;
    return;
  }
  let r;
  try { r = P.testar(ta.value, item); }
  catch (e) { const en = normalizaErro(e); pTestes.innerHTML = `<div class="msg-erro">${erroHTML(en)}</div>`; cont.hidden = true; return; }
  if (r.erro) {
    const e = normalizaErro(r.erro);
    pTestes.innerHTML = `<div class="banner err">O código tem um erro de sintaxe, então os testes não rodaram.</div><div class="msg-erro">${erroHTML(e)}</div>`;
    if (e.linhaUsuario) { marcas.erro = e.linhaUsuario; aplicaMarcas(); }
    cont.hidden = false; cont.className = 'cont err'; cont.textContent = '!';
    return;
  }
  if (r.faltam) {
    pTestes.innerHTML = `<div class="banner err">Ainda falta definir o que os testes procuram:</div>${r.faltam.map(f => `<div class="caso falha"><span class="ic">!</span><div><div class="nome">${esc(f.sig)}</div><div class="det">${esc(f.msg)}</div></div></div>`).join('')}`;
    cont.hidden = false; cont.className = 'cont err'; cont.textContent = '!';
    return;
  }
  const n = r.res.length, ok = r.res.filter(x => x.ok).length;
  const todos = ok === n;
  const idx = itens.indexOf(item);
  const prox = itens[idx + 1];
  let h = todos
    ? `<div class="banner ok">Todos os ${n} testes passaram.${prox ? ` <button class="btn" id="tProx">Próximo: ${esc(prox.tit)} →</button>` : ''}</div>`
    : `<div class="banner err">${ok} de ${n} testes passaram.</div>`;
  h += r.res.map(x => `<div class="caso ${x.ok ? 'ok' : 'falha'}"><span class="ic">${x.ok ? '✓' : '✗'}</span><div><div class="nome">${esc(x.nome)}</div>${x.ok ? '' : `<div class="det">${esc(x.msg)}${x.linha ? ` <button class="lk" data-linha="${x.linha}">(linha ${x.linha})</button>` : ''}</div>`}</div></div>`).join('');
  if (todos && item.solucao) h += '<p class="vazio" style="margin-top:10px">Compare com a solução comentada no fim da lição: às vezes ela mostra um jeito mais curto ou o estilo exato dos slides.</p>';
  pTestes.innerHTML = h;
  cont.hidden = false;
  cont.className = 'cont ' + (todos ? 'ok' : 'err');
  cont.textContent = `${ok}/${n}`;
  const b = $('#tProx');
  if (b) b.addEventListener('click', () => abrir(prox.id));
  if (todos && !est.feitos[item.id]) {
    est.feitos[item.id] = true;
    salvar();
    renderGaveta();
    renderProgresso();
    const sel = licao.querySelector('.selos');
    if (sel && !sel.querySelector('.feito-selo')) sel.insertAdjacentHTML('beforeend', '<span class="feito-selo">✓ resolvido</span>');
  }
}

/* ---------------- abas ---------------- */
const ABAS = { saida: ['#abaSaida', '#pSaida'], mem: ['#abaMem', '#pMem'], testes: ['#abaTestes', '#pTestes'] };
function mostraAba(q) {
  for (const [k, [a, p]] of Object.entries(ABAS)) { $(a).setAttribute('aria-selected', String(k === q)); $(p).classList.toggle('on', k === q); }
  if (q === 'mem') renderMem();
}
$('#abaSaida').addEventListener('click', () => mostraAba('saida'));
$('#abaMem').addEventListener('click', () => mostraAba('mem'));
$('#abaTestes').addEventListener('click', () => mostraAba('testes'));

/* ---------------- lição ---------------- */
function renderLicao() {
  const it = item;
  const idx = itens.indexOf(it);
  const ant = itens[idx - 1], prox = itens[idx + 1];
  const h = [];
  h.push(`<div class="origem">Módulo ${it.mod.ordem} · ${esc(it.mod.tit)} · ${it.tipo === 'licao' ? 'lição' : 'exercício'}</div>`);
  const selos = [];
  if (it.prova) selos.push('<span class="selo-prova">cai na prova</span>');
  if (it.fonte) selos.push(`<span class="fonte">${esc(it.fonte)}</span>`);
  if (est.feitos[it.id]) selos.push('<span class="feito-selo">✓ resolvido</span>');
  h.push(`<div class="selos">${selos.join('')}</div>`);
  h.push(`<h1>${esc(it.tit)}</h1>`);
  if (it.enunciado) h.push(`<div class="enunciado"><div class="rot">Enunciado do professor${it.fonte ? ' · ' + esc(it.fonte) : ''}</div><p>${esc(it.enunciado)}</p></div>`);
  h.push(`<div class="texto">${it.html || ''}</div>`);
  if (it.exige.length) h.push(`<div class="tarefa">Os testes procuram ${it.exige.map(x => `<code>${esc(x)}</code>`).join(', ')}. Escreva no editor e clique em <b>Testar</b> <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Enter</kbd>.</div>`);
  if (it.bib.length) h.push(`<details><summary>Biblioteca carregada: ${it.bib.map(esc).join(', ')}</summary><div><p style="margin-top:0;font-size:14px">Estas operações já existem no ambiente deste item. Se você escrever uma função com o mesmo nome, a sua é usada no lugar.</p>${it.bib.map(b => `<pre class="bibcod">${realcar(P.BIBLIOTECAS[b] || '')}</pre>`).join('')}</div></details>`);
  if (it.dicas.length) h.push('<div class="dicas" id="dicas"></div>');
  if (it.solucao && it.tipo === 'exercicio') h.push(`<details id="solDet"><summary>Solução comentada (tente antes)</summary><div><pre class="cod" data-titulo="solução">${esc(it.solucao.replace(/\n$/, ''))}</pre>${it.notaSolucao ? `<p style="font-size:14px">${it.notaSolucao}</p>` : ''}</div></details>`);
  else if (it.solucao) h.push(`<details><summary>Uma solução para a tarefa</summary><div><pre class="cod" data-titulo="solução">${esc(it.solucao.replace(/\n$/, ''))}</pre></div></details>`);
  h.push(`<nav class="nav-licao">${ant ? `<button class="btn" data-ir="${esc(ant.id)}">← ${esc(ant.tit)}</button>` : '<span></span>'}${prox ? `<button class="btn pri" data-ir="${esc(prox.id)}">${esc(prox.tit)} →</button>` : '<span></span>'}</nav>`);
  licao.innerHTML = h.join('');
  for (const pre of licao.querySelectorAll('pre.cod')) enfeitaBloco(pre);
  for (const b of licao.querySelectorAll('[data-ir]')) b.addEventListener('click', () => abrir(b.dataset.ir));
  renderDicas();
  licao.scrollTop = 0;
  if (window.matchMedia('(max-width: 999px)').matches) window.scrollTo(0, 0);
}
function enfeitaBloco(pre) {
  const src = pre.textContent;
  const errado = pre.classList.contains('errado');
  const w = document.createElement('div');
  w.className = 'blococod' + (errado ? ' errado' : '');
  w.innerHTML = `<div class="cab"><span>${esc(pre.dataset.titulo || (errado ? 'com erro (de propósito)' : 'Frank'))}</span><button class="btn" type="button">Abrir no editor</button></div>`;
  pre.replaceWith(w);
  w.appendChild(pre);
  pre.innerHTML = realcar(src);
  w.querySelector('button').addEventListener('click', () => abrirNoEditor(src + '\n', w));
}
function abrirNoEditor(src, onde) {
  const anterior = ta.value;
  if (anterior === src) { ta.focus(); return; }
  inserir(src, 0, ta.value.length);
  ta.setSelectionRange(0, 0);
  ta.scrollTop = 0;
  sincroniza();
  for (const d of licao.querySelectorAll('.desfazer')) d.remove();
  const d = document.createElement('div');
  d.className = 'desfazer';
  d.innerHTML = '<span>O editor recebeu este código.</span><button class="btn" type="button">Desfazer</button>';
  d.querySelector('button').addEventListener('click', () => { inserir(anterior, 0, ta.value.length); d.remove(); });
  onde.after(d);
  limpaMarcas();
}
function renderDicas() {
  const box = $('#dicas');
  if (!box) return;
  const n = Math.min(est.dicas[item.id] || 0, item.dicas.length);
  let h = item.dicas.slice(0, n).map((d, i) => `<div class="dica"><b>Dica ${i + 1}.</b> ${d}</div>`).join('');
  if (n < item.dicas.length) h += `<button class="btn" id="btnDica">Mostrar dica ${n + 1} de ${item.dicas.length}</button>`;
  box.innerHTML = h;
  const b = $('#btnDica');
  if (b) b.addEventListener('click', () => { est.dicas[item.id] = n + 1; salvar(); renderDicas(); });
}

/* ---------------- navegação ---------------- */
function renderGaveta() {
  gaveta.innerHTML = modulos.map(m => `<div class="mod-t">${m.ordem}. ${esc(m.tit)}</div>` + m.itens.map(it => {
    const feito = est.feitos[it.id] || (it.tipo === 'licao' && !it.testes.length && est.vistos[it.id]);
    return `<button class="it${it === item ? ' cur' : ''}" data-id="${esc(it.id)}"><span class="st ${feito ? 'feito' : est.vistos[it.id] ? 'visto' : ''}">${feito ? '✓' : ''}</span><span class="tx">${esc(it.tit)}</span>${it.prova ? '<span class="pv">prova</span>' : it.tipo === 'licao' ? '<span class="pv" style="color:var(--mut);font-weight:500">lição</span>' : ''}</button>`;
  }).join('')).join('');
}
gaveta.addEventListener('click', e => { const b = e.target.closest('.it'); if (b) { abrir(b.dataset.id); fechaGaveta(); } });
function abreGaveta() { gaveta.classList.add('on'); veu.classList.add('on'); $('#btnMenu').setAttribute('aria-expanded', 'true'); const c = gaveta.querySelector('.cur'); if (c) c.scrollIntoView({ block: 'center' }); }
function fechaGaveta() { gaveta.classList.remove('on'); veu.classList.remove('on'); $('#btnMenu').setAttribute('aria-expanded', 'false'); }
$('#btnMenu').addEventListener('click', () => (gaveta.classList.contains('on') ? fechaGaveta() : abreGaveta()));
veu.addEventListener('click', fechaGaveta);
function renderProgresso() {
  const feitos = exercicios.filter(i => est.feitos[i.id]).length;
  const prova = exercicios.filter(i => i.prova);
  const fp = prova.filter(i => est.feitos[i.id]).length;
  $('#progresso').innerHTML = `<b>${feitos}</b>/${exercicios.length} exercícios · <b>${fp}</b>/${prova.length} da prova`;
}
function abrir(id) {
  const it = porId.get(id) || itens[0];
  if (!it) return;
  pararPasso();
  item = it;
  est.atual = it.id;
  est.vistos[it.id] = true;
  salvar();
  try { history.replaceState(null, '', '#' + it.id); } catch (e) { /* file:// em alguns navegadores */ }
  document.title = `${it.tit} · Frank`;
  $('#tituloAtual').textContent = it.tit;
  bps = new Set(est.bps[it.id] || []);
  ta.value = est.codigos[it.id] != null ? est.codigos[it.id] : it.codigo;
  ta.scrollTop = 0; ta.scrollLeft = 0;
  marcas.atual = marcas.erro = marcas.sint = 0;
  desenhaEditor();
  checaSintaxe();
  ip = null;
  limpaConsole();
  cons.innerHTML = '<div class="vazio">Clique em Executar (Ctrl+Enter) para rodar o programa. O que ele escrever aparece aqui.</div>';
  pTestes.innerHTML = it.testes.length ? '<p class="vazio">Clique em Testar (Ctrl+Shift+Enter) para rodar os testes automáticos deste exercício.</p>' : '<p class="vazio">Esta lição não tem testes automáticos.</p>';
  $('#contTestes').hidden = true;
  renderMem();
  mostraAba('saida');
  renderLicao();
  renderGaveta();
  renderProgresso();
}

/* ---------------- botões e atalhos ---------------- */
$('#btnExec').addEventListener('click', executar);
$('#btnPasso').addEventListener('click', () => (passo ? proximo() : iniciarPasso()));
$('#btnTestar').addEventListener('click', testar);
$('#bpProx').addEventListener('click', proximo);
$('#bpPorCima').addEventListener('click', porCima);
$('#bpCont').addEventListener('click', continuar);
$('#bpVoltar').addEventListener('click', voltar);
$('#bpParar').addEventListener('click', () => { pararPasso(); notaConsole('passo a passo encerrado'); });
$('#btnCopiar').addEventListener('click', () => {
  const b = $('#btnCopiar');
  const ok = () => { b.firstElementChild.textContent = 'Copiado'; setTimeout(() => { b.firstElementChild.textContent = 'Copiar'; }, 1300); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value).then(ok, () => { ta.select(); document.execCommand('copy'); ok(); });
  else { ta.select(); document.execCommand('copy'); ok(); }
});
const zonaReset = $('#zonaReset');
const resetOriginal = zonaReset.innerHTML;
function ligaReset() {
  $('#btnReset').addEventListener('click', () => {
    zonaReset.innerHTML = '<span class="confirma">Trocar seu código pelo inicial? <button class="btn" id="rSim">Trocar</button><button class="btn" id="rNao">Cancelar</button></span>';
    $('#rSim').addEventListener('click', () => { inserir(item.codigo, 0, ta.value.length); ta.setSelectionRange(0, 0); ta.scrollTop = 0; sincroniza(); zonaReset.innerHTML = resetOriginal; ligaReset(); });
    $('#rNao').addEventListener('click', () => { zonaReset.innerHTML = resetOriginal; ligaReset(); });
  });
}
ligaReset();
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); if (e.shiftKey) testar(); else executar(); }
  else if (e.key === 'F10') { e.preventDefault(); if (e.shiftKey) porCima(); else proximo(); }
  else if (e.key === 'F11' && passo) { e.preventDefault(); porCima(); }
  else if (e.key === 'F8') { e.preventDefault(); continuar(); }
  else if (e.key === 'Escape') { if (gaveta.classList.contains('on')) fechaGaveta(); else if (passo) { pararPasso(); notaConsole('passo a passo encerrado'); } }
});

/* ---------------- início ---------------- */
if (!itens.length) { licao.innerHTML = '<p>Nenhuma lição carregada.</p>'; return; }
const h = decodeURIComponent((location.hash || '').slice(1));
abrir(porId.has(h) ? h : est.atual && porId.has(est.atual) ? est.atual : itens[0].id);
window.addEventListener('hashchange', () => { const x = decodeURIComponent(location.hash.slice(1)); if (porId.has(x) && (!item || x !== item.id)) abrir(x); });

})();
