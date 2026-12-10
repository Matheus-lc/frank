/* Frank: módulo 5 (árvores binárias e ABB, Slides 03) e módulo 6 (hashing, Slides 04). */
(function (raiz) {
'use strict';
const L = raiz.PseudoLicoes;
const { cod, codErrado, c } = L;

/* =====================================================================
   Auxiliares dos testes (JavaScript; o aluno não vê)
   ===================================================================== */
const PS = () => raiz.Pseudo;   // o interpretador: já está carregado quando os testes rodam
const fmtV = v => PS().mostra(v, false);

// põe o caso (qual árvore, qual tabela...) no começo da mensagem de falha ou de erro
function caso(desc, f) {
  try { return f(); }
  catch (e) {
    if (e && (e.name === 'Falha' || e.name === 'ErroPseudo') && !e.comCaso) { e.message = `${desc}: ${e.message}`; e.comCaso = true; }
    throw e;
  }
}
const vale = (t, expr, esp, desc) => caso(desc, () => t.vale(expr, esp));
const juntaSaida = s => String(s).trim().split(/\s+/).filter(Boolean).join(' ');
function escreveSeq(t, cmd, esp, desc) {
  const obt = juntaSaida(caso(desc, () => t.exec(cmd)));
  const e = esp.join(' ');
  t.ok(obt === e, `${desc}, ${cmd} deveria escrever ${e || '(nada)'}, mas escreveu ${obt || '(nada)'}`);
}

/* ---------- árvores em JS: [valor, esq, dir]; folha pode ser só o valor; null = vazia ---------- */
const norm = s => (s === null || s === undefined) ? null : Array.isArray(s) ? [s[0], norm(s[1]), norm(s[2])] : [s, null, null];
const preJS = s => (s = norm(s)) ? [s[0], ...preJS(s[1]), ...preJS(s[2])] : [];
const inJS = s => (s = norm(s)) ? [...inJS(s[1]), s[0], ...inJS(s[2])] : [];
const posJS = s => (s = norm(s)) ? [...posJS(s[1]), ...posJS(s[2]), s[0]] : [];
const altJS = s => (s = norm(s)) ? 1 + Math.max(altJS(s[1]), altJS(s[2])) : -1;
const nNosJS = s => (s = norm(s)) ? 1 + nNosJS(s[1]) + nNosJS(s[2]) : 0;
const grau2JS = s => (s = norm(s)) ? (s[1] && s[2] ? 1 : 0) + grau2JS(s[1]) + grau2JS(s[2]) : 0;
const estritJS = s => (s = norm(s)) ? (!s[1] === !s[2]) && estritJS(s[1]) && estritJS(s[2]) : true;
const espJS = s => (s = norm(s)) ? [s[0], espJS(s[2]), espJS(s[1])] : null;
const insJS = (s, v) => !s ? [v, null, null] : v < s[0] ? [s[0], insJS(s[1], v), s[2]] : v > s[0] ? [s[0], s[1], insJS(s[2], v)] : s;
const abbJS = vals => vals.reduce((s, v) => insJS(s, v), null);
const minJS = s => (s[1] ? minJS(s[1]) : s[0]);
const maxJS = s => (s[2] ? maxJS(s[2]) : s[0]);
function remJS(s, v, modo) {   // modo 'suc': troca pelo menor da direita; 'ant': pelo maior da esquerda
  s = norm(s);
  if (!s) return null;
  const [x, e, d] = s;
  if (v < x) return [x, remJS(e, v, modo), d];
  if (v > x) return [x, e, remJS(d, v, modo)];
  if (!e) return d;
  if (!d) return e;
  if (modo === 'suc') { const y = minJS(d); return [y, e, remJS(d, y, modo)]; }
  const y = maxJS(e);
  return [y, remJS(e, y, modo), d];
}
const ehABBJS = (s, lo = -Infinity, hi = Infinity) => !(s = norm(s)) || (s[0] > lo && s[0] < hi && ehABBJS(s[1], lo, s[0]) && ehABBJS(s[2], s[0], hi));
const balJS = s => !(s = norm(s)) || (Math.abs(altJS(s[1]) - altJS(s[2])) <= 1 && balJS(s[1]) && balJS(s[2]));
const mesma = (a, b) => JSON.stringify(norm(a)) === JSON.stringify(norm(b));
const fmtA = s => {
  s = norm(s);
  if (!s) return 'nil';
  const f = x => (x ? fmtA(x) : '·');
  return !s[1] && !s[2] ? String(s[0]) : `${s[0]}(${f(s[1])}, ${f(s[2])})`;
};
// confere a árvore do programa (nome de variável ou ponteiro) com a esperada
function confereArv(t, p, esp, rotulo, comPre) {
  const obt = t.arvArr(p);
  if (mesma(obt, esp)) return;
  const pre = a => preJS(a).join(' ') || 'vazia';
  t.ok(false, `${rotulo} deveria ser ${fmtA(esp)}${comPre ? ` (pré-ordem ${pre(esp)})` : ''}, mas ficou ${fmtA(obt)}${comPre ? ` (pré-ordem ${pre(obt)})` : ''}`);
}
// T ← a (árvore JS); avalia fn(T) e confere, ANTES do resultado, que a função não mexeu na árvore
function ehT(t, fn, a, esp, desc) {
  t.def('T', t.arv(a));
  const expr = `${fn}(T)`;
  const v = caso(desc, () => t.val(expr));
  caso(desc, () => confereArv(t, 'T', a, `depois de ${expr}, T (a função não pode alterar a árvore: ande com um auxiliar, não com o próprio parâmetro)`));
  if (v !== esp) t.ok(false, `${desc}: ${expr} deveria dar ${PS().mostraJS(esp)}, mas deu ${typeof v === 'boolean' ? PS().mostraJS(v) : fmtV(v)}`);
}
// todos os nós (objetos do interpretador) de uma árvore
function nosDe(p) {
  const P = PS(), out = [];
  const vai = q => {
    if (!(q instanceof P.No) || out.includes(q)) return;
    out.push(q);
    for (const k of ['esq', 'dir']) { const cel = q.campos.get(k); if (cel) vai(cel.v); }
  };
  vai(p);
  return out;
}
// grafo de chamadas a partir de uma função do aluno (as das bibliotecas ficam de fora):
// usaEmpilha = alguma função alcançável chama Empilha; rec = nome de uma função num ciclo (recursão), ou null
function chamadasDe(sub) {
  const out = new Set(), vistos = new Set();
  const pr = o => {
    if (!o || typeof o !== 'object' || vistos.has(o)) return;
    vistos.add(o);
    if (o.k === 'chamada') out.add(o.nome);
    Object.values(o).forEach(x => (Array.isArray(x) ? x.forEach(pr) : pr(x)));
  };
  (sub.corpo || []).forEach(pr);
  return out;
}
function analisaChamadas(t, nome) {
  const subs = (t.ip && t.ip.subs) || new Map();
  let usaEmpilha = false, rec = null;
  const caminho = [], feitos = new Set();
  const dfs = n => {
    const s = subs.get(n);
    if (!s || s.bib) return;
    if (caminho.includes(n)) { rec = rec || n; return; }
    if (feitos.has(n)) return;
    caminho.push(n);
    for (const c of chamadasDe(s)) { if (c === 'Empilha') usaEmpilha = true; dfs(c); }
    caminho.pop();
    feitos.add(n);
  };
  dfs(nome);
  return { usaEmpilha, rec };
}
// exige o percurso sem recursão (nem direta, nem por meio de outra função) e usando Empilha
function semRecursaoComPilha(t, nome) {
  const { usaEmpilha, rec } = analisaChamadas(t, nome);
  if (rec) t.ok(false, `${nome} ${rec === nome ? 'chama a si mesma' : `usa recursão (por meio de ${rec})`}: aqui o percurso é sem recursão, com a pilha guardando o que falta visitar`);
  t.ok(usaEmpilha, `${nome} deveria guardar os nós numa pilha (chamando Empilha)`);
}

const T155 = ['A', ['B', ['D', null, 'G'], null], ['C', 'E', 'F']];
const T156 = ['A', ['B', ['D', 'H', 'I'], ['E', 'J', 'K']], ['C', ['F', 'L', 'M'], ['G', 'N', 'O']]];
const T157 = ['A', null, ['B', null, ['C', null, 'D']]];
const FIGURAS = [['da p. 155', T155], ['da p. 156', T156], ['da p. 157', T157]];
const SEQ158 = [
  [15, 6, 2, 8, 20, 16, 7, 4, 10, 5],
  [35, 28, 5, 39, 52, 77, 78, 2, 42, 15],
  [16, 27, 10, 14, 11, 13, 29, 23, 25, 24],
  [10, 9, 8, 7, 6, 5, 4, 3, 2, 1],
];
const ABB158 = SEQ158.map(abbJS);
const nomeSeq = i => `a ABB da sequência (${i + 1}) da p. 158 (${SEQ158[i].join(', ')})`;
// as AVLs da p. 159, dadas pela pré-ordem (inserir a pré-ordem numa ABB vazia remonta a árvore)
const AVL159 = [
  [15, 6, 4, 2, 5, 8, 7, 10, 20, 16],
  [39, 28, 5, 2, 15, 35, 77, 52, 42, 78],
  [14, 11, 10, 13, 25, 23, 16, 24, 27, 29],
  [7, 3, 2, 1, 5, 4, 6, 9, 8, 10],
].map(abbJS);

// percorre as três árvores das figuras e confere a saída (e que a árvore não mudou)
function percorre(t, proc, ordemJS) {
  for (const [onde, a] of FIGURAS) {
    const desc = `com a árvore ${onde}`;
    t.def('T', t.arv(a));
    t.zera();
    escreveSeq(t, `${proc}(T)`, ordemJS(a), desc);
    caso(desc, () => confereArv(t, 'T', a, `depois de ${proc}(T), T`));
  }
}
function vaziaEUmNo(t, procs) {
  for (const p of procs) {
    t.def('T', null);
    escreveSeq(t, `${p}(T)`, [], 'com a árvore vazia (T = nil)');
    t.def('T', t.arv('X'));
    escreveSeq(t, `${p}(T)`, ['X'], 'com a árvore de um nó só (X)');
  }
}

/* ---------- AVL (p. 159 e 160) ---------- */
// a árvore da p. 160 e o resultado da remoção do 98 (3 rotações simples à direita: em 93, 84 e 63)
const T160 = [63, [40, [32, [21, [12, [9, 5, null], 20], [28, 26, null]], [37, [36, 34, null], 39]], [52, [46, [45, 42, null], 50], [61, 58, null]]], [84, [73, [68, [67, 65, null], 70], [78, 75, null]], [93, [90, 86, null], 98]]];
const T160R = [40, [32, [21, [12, [9, 5, null], 20], [28, 26, null]], [37, [36, 34, null], 39]], [63, [52, [46, [45, 42, null], 50], [61, 58, null]], [73, [68, [67, 65, null], 70], [84, [78, 75, null], [90, 86, 93]]]]];
// rotações em JS; balanceiaJS registra em log o caso, com os nomes dos slides
// (1.1 simples à direita, 1.2 dupla à direita, 2.1 simples à esquerda, 2.2 dupla à esquerda) e o nó desbalanceado
const rotDirJS = s => { const [v, e, d] = norm(s); return [e[0], e[1], [v, e[2], d]]; };
const rotEsqJS = s => { const [v, e, d] = norm(s); return [d[0], [v, e, d[1]], d[2]]; };
function balanceiaJS(s, log) {
  s = norm(s);
  const [v, e, d] = s, fb = altJS(e) - altJS(d);
  if (fb > 1) {
    if (altJS(e[1]) >= altJS(e[2])) { log.push(['1.1', v]); return rotDirJS(s); }
    log.push(['1.2', v]); return rotDirJS([v, rotEsqJS(e), d]);
  }
  if (fb < -1) {
    if (altJS(d[2]) >= altJS(d[1])) { log.push(['2.1', v]); return rotEsqJS(s); }
    log.push(['2.2', v]); return rotEsqJS([v, e, rotDirJS(d)]);
  }
  return s;
}
function insAVLJS(s, x, log) {
  s = norm(s);
  if (!s) return [x, null, null];
  if (x < s[0]) return balanceiaJS([s[0], insAVLJS(s[1], x, log), s[2]], log);
  if (x > s[0]) return balanceiaJS([s[0], s[1], insAVLJS(s[2], x, log)], log);
  return s;
}
function remAVLJS(s, x, modo, log) {   // dois filhos: modo 'suc' (menor da direita) ou 'ant' (maior da esquerda)
  s = norm(s);
  if (!s) return null;
  const [v, e, d] = s;
  if (x < v) return balanceiaJS([v, remAVLJS(e, x, modo, log), d], log);
  if (x > v) return balanceiaJS([v, e, remAVLJS(d, x, modo, log)], log);
  if (!e) return d;
  if (!d) return e;
  if (modo === 'suc') { const y = minJS(d); return balanceiaJS([y, e, remAVLJS(d, y, modo, log)], log); }
  const y = maxJS(e);
  return balanceiaJS([y, remAVLJS(e, y, modo, log), d], log);
}
// árvore do programa com o campo alt já preenchido em todos os nós
function altNoJS(q) { return q instanceof PS().No ? 1 + Math.max(altNoJS(q.campos.get('esq').v), altNoJS(q.campos.get('dir').v)) : -1; }
function arvAVL(t, spec) {
  const p = t.arv(spec);
  for (const n of nosDe(p)) n.campos.set('alt', new (PS().Celula)(altNoJS(n)));
  return p;
}
// confere o campo alt de todos os nós (chame depois de conferir a forma da árvore)
function confereAlt(t, p, desc) {
  for (const n of nosDe(t.ptr(p))) {
    const cel = n.campos.get('alt');
    t.ok(cel, `${desc}: o nó ${t.info(n)} não tem o campo alt (não mude o TpNó)`);
    t.ok(cel.v === altNoJS(n), `${desc}: o campo alt do nó ${t.info(n)} deveria ser ${altNoJS(n)} (a altura da subárvore dele), mas é ${fmtV(cel.v)}`);
  }
}
// as rotações escritas pelo programa: escreva('Caso 1.1 em', T^.info)
const lerCasos = s => [...String(s).matchAll(/Caso\s*([12])\s*[.,]\s*([12])\s*em\s*(-?\d+)/gi)].map(m => `Caso ${m[1]}.${m[2]} em ${m[3]}`);
const fmtCasos = a => (a.length ? a.join('; ') : '(nenhuma rotação)');
const casosDe = log => log.map(([cs, v]) => `Caso ${cs} em ${v}`);
function confereCasos(t, saida, log, desc, cmd) {
  const obt = lerCasos(saida), esp = casosDe(log);
  if (JSON.stringify(obt) !== JSON.stringify(esp)) t.ok(false, `${desc}: ${cmd} deveria escrever ${fmtCasos(esp)}, mas escreveu ${fmtCasos(obt)}`);
}
// insere a sequência i da p. 158 com InsereAVL, conferindo a árvore e as alturas (ou só as rotações escritas) a cada passo
function insereSeqAVL(t, i, soCasos) {
  const seq = SEQ158[i];
  let esp = null;
  t.def('T', null);
  seq.forEach((x, k) => {
    const log = [];
    esp = insAVLJS(esp, x, log);
    const desc = `sequência (${i + 1}), inserindo ${seq.slice(0, k + 1).join(', ')}`;
    const saida = caso(desc, () => t.exec(`InsereAVL(T, ${x})`));
    if (soCasos) { confereCasos(t, saida, log, desc, `InsereAVL(T, ${x})`); return; }
    const obt = caso(desc, () => t.arvArr('T'));
    if (!mesma(obt, esp)) {
      const pq = !ehABBJS(obt) ? ' (deixou de ser ABB)' : !balJS(obt) ? ' (ficou desbalanceada: faltou uma rotação)' : '';
      t.ok(false, `${desc}: T deveria ficar ${fmtA(esp)}, mas ficou ${fmtA(obt)}${pq}`);
    }
    confereAlt(t, 'T', desc);
  });
  if (!soCasos) confereArv(t, 'T', AVL159[i], `no fim da sequência (${i + 1}), T`, true);
}
// RemoveAVL(T, x) com T = a; aceita o sucessor ou o antecessor no caso de dois filhos; devolve o que foi escrito e o log esperado
function removeAVL(t, a, x, desc) {
  t.def('T', arvAVL(t, a));
  t.zera();
  const saida = caso(desc, () => t.exec(`RemoveAVL(T, ${x})`));
  const obt = caso(desc, () => t.arvArr('T'));
  const cands = ['suc', 'ant'].map(m => { const log = []; return { arv: remAVLJS(a, x, m, log), log }; });
  const certo = cands.find(k => mesma(obt, k.arv));
  if (!certo) {
    const [s, n] = cands.map(k => k.arv);
    const pq = !ehABBJS(obt) ? ' (deixou de ser ABB)' : !balJS(obt) ? ' (ficou desbalanceada: faltou uma rotação)' : '';
    t.ok(false, `${desc}: T deveria ficar ${fmtA(s)}${mesma(s, n) ? '' : ` (trocando pelo sucessor) ou ${fmtA(n)} (pelo antecessor)`}, mas ficou ${fmtA(obt)}${pq}`);
  }
  confereAlt(t, 'T', desc);
  const tem = preJS(a).includes(x);
  t.ok(t.liberados() === (tem ? 1 : 0), `${desc}: ${tem ? 'o nó removido deveria voltar à memória com dispose (1 dispose)' : `o ${x} não está, então nenhum nó deveria ser liberado`}, mas houve ${t.liberados()}`);
  t.ok(t.novos() === 0, `${desc}: remover não deveria criar nós (houve ${t.novos()} novo)`);
  return { saida, log: certo.log };
}
// desenho "deitado" de uma árvore JS: a raiz à esquerda, a subárvore direita em cima
function deitada(s, nivel = 0) {
  s = norm(s);
  if (!s) return [];
  return [...deitada(s[2], nivel + 1), `${'      '.repeat(nivel)}${s[0]}`, ...deitada(s[1], nivel + 1)];
}

/* ---------- ABB em vetor, com a lista de posições livres ligada pelo campo esq ---------- */
const CAP_VET = 10;   // TamMax = 9
// modelo JS: { nos: [{info, esq, dir}] (10 posições), raiz, livre }
function vetNovo() {
  const nos = Array.from({ length: CAP_VET }, (_, i) => ({ info: null, esq: i < CAP_VET - 1 ? i + 1 : -1, dir: null }));
  return { nos, raiz: -1, livre: 0 };
}
function vetBusca(V, x) {
  let r = V.raiz;
  while (r !== -1 && V.nos[r].info !== x) r = x < V.nos[r].info ? V.nos[r].esq : V.nos[r].dir;
  return r;
}
function vetIns(V, x) {
  if (V.livre === -1 || vetBusca(V, x) !== -1) return;
  const p = V.livre;
  V.livre = V.nos[p].esq;
  V.nos[p] = { info: x, esq: -1, dir: -1 };
  if (V.raiz === -1) { V.raiz = p; return; }
  let r = V.raiz, pai = -1;
  while (r !== -1) { pai = r; r = x < V.nos[r].info ? V.nos[r].esq : V.nos[r].dir; }
  if (x < V.nos[pai].info) V.nos[pai].esq = p; else V.nos[pai].dir = p;
}
// remoção; modo 'suc': dois filhos → copia o sucessor; 'ant': o antecessor. A posição liberada entra no início da lista de livres.
function vetRem(V, x, modo) {
  const rem = (get, set, x) => {
    const r = get();
    if (r === -1) return;
    const n = V.nos[r];
    if (x < n.info) { rem(() => n.esq, v => { n.esq = v; }, x); return; }
    if (x > n.info) { rem(() => n.dir, v => { n.dir = v; }, x); return; }
    if (n.esq === -1 || n.dir === -1) { set(n.esq === -1 ? n.dir : n.esq); n.esq = V.livre; n.dir = -1; V.livre = r; return; }
    const lado = modo === 'suc' ? 'dir' : 'esq', volta = modo === 'suc' ? 'esq' : 'dir';
    let s = n[lado];
    while (V.nos[s][volta] !== -1) s = V.nos[s][volta];
    const y = V.nos[s].info;
    n.info = y;
    rem(() => n[lado], v => { n[lado] = v; }, y);
  };
  rem(() => V.raiz, v => { V.raiz = v; }, x);
}
const vetDe = vals => { const V = vetNovo(); for (const x of vals) vetIns(V, x); return V; };
function posArv(V) { const out = []; const vai = r => { if (r === -1 || out.includes(r)) return; out.push(r); vai(V.nos[r].esq); vai(V.nos[r].dir); }; vai(V.raiz); return out; }
function cadeiaLivre(V) {
  const out = [];
  let p = V.livre;
  while (p !== -1) {
    if (typeof p !== 'number' || p < 0 || p >= CAP_VET) { out.push(`${p} (posição inválida)`); break; }
    if (out.includes(p)) { out.push(`${p} (de novo: a lista tem um ciclo)`); break; }
    out.push(p);
    p = V.nos[p].esq;
  }
  return out;
}
const fmtCad = a => (a.length ? `${a.join(' → ')}${typeof a[a.length - 1] === 'number' ? ' → -1' : ''}` : 'nenhuma (A.Livre = -1)');
// lê A (TpABBVetor) do programa no mesmo formato do modelo; valor sem número vira texto ('?' = sem valor)
function leVet(t) {
  const P = PS(), A = t.get('A');
  const cel = (r, k) => { const c = r && r.campos && r.campos.get(k); return c ? c.v : P.INDEF; };
  const num = v => (typeof v === 'number' ? v : fmtV(v));
  const vet = cel(A, 'Nó');
  t.ok(vet instanceof P.Vet, `A.Nó deveria ser o vetor de TpNóVetor, mas vale ${fmtV(vet)}`);
  const nos = [];
  for (let i = 0; i < CAP_VET; i++) { const c = vet.cels.get(i); const r = c ? c.v : null; nos.push({ info: num(cel(r, 'info')), esq: num(cel(r, 'esq')), dir: num(cel(r, 'dir')) }); }
  return { nos, raiz: num(cel(A, 'Raiz')), livre: num(cel(A, 'Livre')) };
}
// null se o estado obtido bate com o modelo; senão, a primeira diferença
function vetDifere(obt, esp) {
  if (obt.raiz !== esp.raiz) return `A.Raiz deveria ser ${esp.raiz}, mas é ${obt.raiz}`;
  for (const i of posArv(esp)) {
    const n = esp.nos[i], o = obt.nos[i];
    if (o.info !== n.info || o.esq !== n.esq || o.dir !== n.dir) return `A.Nó[${i}] deveria ter info ${n.info}, esq ${n.esq} e dir ${n.dir}, mas tem info ${o.info}, esq ${o.esq} e dir ${o.dir}`;
  }
  const ce = cadeiaLivre(esp), co = cadeiaLivre(obt);
  if (JSON.stringify(ce) !== JSON.stringify(co)) return `as posições livres (de A.Livre, seguindo o campo esq) deveriam ser ${fmtCad(ce)}, mas são ${fmtCad(co)}`;
  return null;
}
function iniciaVet(t) { t.exec('A : TpABBVetor'); t.exec('InicializaABBVet(A)'); }
function insereVet(t, vals, desc) { for (const v of vals) caso(desc, () => t.exec(`InsereABBVet(A, ${v})`)); }
function confereVet(t, esp, desc) {
  const d = vetDifere(caso(desc, () => leVet(t)), esp);
  if (d) t.ok(false, `${desc}: ${d}`);
}
// insere vals e executa os passos (['I', x] ou ['R', x]), conferindo depois de cada um;
// no caso de dois filhos vale o sucessor ou o antecessor (o mesmo em todos os passos)
function passosVet(t, vals, passos, desc0) {
  iniciaVet(t);
  insereVet(t, vals, `${desc0}, inserindo ${vals.join(', ')}`);
  let cands = ['suc', 'ant'].map(modo => ({ modo, V: vetDe(vals) }));
  const feitos = [];
  for (const [op, x] of passos) {
    const cmd = `${op === 'I' ? 'InsereABBVet' : 'RemoveABBVet'}(A, ${x})`;
    feitos.push(cmd);
    const desc = `${desc0}, depois de ${feitos.join('; ')}`;
    caso(desc, () => t.exec(cmd));
    for (const c of cands) { if (op === 'I') vetIns(c.V, x); else vetRem(c.V, x, c.modo); }
    const obt = caso(desc, () => leVet(t));
    const vivos = cands.filter(c => !vetDifere(obt, c.V));
    if (!vivos.length) t.ok(false, `${desc}: ${vetDifere(obt, cands[0].V)}`);
    cands = vivos;
  }
}

/* ---------- hashing ---------- */
const VZ = '∅';
// lê a tabela (vetor) do programa como array JS: números, '∅', 'DEL' ou '?'
function tabela(t, nome) {
  const P = PS(), v = t.get(nome);
  t.ok(v instanceof P.Vet && v.hi !== null, `${nome} deveria ser um vetor, mas vale ${fmtV(v)}`);
  const out = [];
  for (let i = v.lo; i <= v.hi; i++) {
    const cel = v.cels.get(i);
    const x = cel ? cel.v : P.INDEF;
    out.push(typeof x === 'number' ? x : fmtV(x));
  }
  return out;
}
const fmtT = a => `[${a.join(', ')}]`;
function defTabela(t, nome, arr) {
  const P = PS();
  t.def(nome, t.vetor(arr.map(x => (x === VZ ? P.VAZIO : x === 'DEL' ? P.DEL : x)), arr.length));
}
function confereTab(t, nome, esp, desc, dica) {
  const obt = tabela(t, nome);
  if (JSON.stringify(obt) === JSON.stringify(esp)) return;
  t.ok(false, `${desc}, ${nome} deveria ficar ${fmtT(esp)}, mas ficou ${fmtT(obt)}${(dica && dica(obt)) || ''}`);
}
// confere um valor que pode ser número ou ∅ (resultado da busca do professor)
function valeHash(t, expr, esp, desc) {
  const P = PS();
  const v = caso(desc, () => t.val(expr));
  const obt = v === P.VAZIO ? VZ : v === P.DEL ? 'DEL' : v;
  if (obt !== esp) t.ok(false, `${desc}, ${expr} deveria dar ${esp}, mas deu ${typeof obt === 'number' || obt === VZ || obt === 'DEL' ? obt : fmtV(v)}`);
}
const hLin = (k, i) => (k % 8 + i) % 8;
const hQua = (k, i) => (k % 8 + (i + i * i) / 2) % 8;
const hDup = (k, i) => (k % 13 + i * (1 + k % 11)) % 13;
function insAbertoJS(T, k, h, reusaDel) {
  for (let i = 0; i < T.length; i++) { const j = h(k, i); if (T[j] === VZ || (reusaDel && T[j] === 'DEL')) { T[j] = k; return j; } }
  return -1;
}
function remAbertoJS(T, k, h) {
  for (let i = 0; i < T.length; i++) { const j = h(k, i); if (T[j] === k) { T[j] = 'DEL'; return j; } if (T[j] === VZ) return -1; }
  return -1;
}
const tabAbertaJS = (seq, m, h) => { const T = Array(m).fill(VZ); for (const k of seq) insAbertoJS(T, k, h, false); return T; };
const SEQ_A = [15, 8, 20, 16, 7, 4, 10, 5];
const SEQ_B = [35, 28, 5, 39, 52, 77, 78, 42];
const SEQ_C = [16, 27, 10, 14, 13, 29, 25, 24];
const SEQS = [['A', SEQ_A], ['B', SEQ_B], ['C', SEQ_C]];
const CHAVES_SOND = [...new Set([...SEQ_A, ...SEQ_B, ...SEQ_C])];
const SEQ_ENC = [15, 8, 20, 16, 7, 4, 10, 5, 35, 28, 39, 52, 77, 78, 42, 27, 14, 13, 29, 25, 24];
const A_OURO = (Math.sqrt(5) - 1) / 2;
const hDivJS = k => k % 10000;
const hMulJS = k => Math.floor(10000 * ((k * A_OURO) % 1));
const fmt6 = x => String(Math.round(x * 1e6) / 1e6);

function confereH(t, nome, hJS, m, formula) {
  for (const k of CHAVES_SOND) for (let i = 0; i < m; i++) {
    const v = caso(`${nome}(${k}, ${i})`, () => t.val(`${nome}(${k}, ${i})`));
    const esp = hJS(k, i);
    if (v !== esp) t.ok(false, `${nome}(${k}, ${i}) deveria dar ${esp} = ${formula(k, i)}, mas deu ${fmtV(v)}`);
  }
}
function confereSond(t, proc, m, hJS, metodo) {
  for (const [nome, seq] of SEQS) {
    const desc = `${metodo}, sequência ${nome} (${seq.join(', ')})`;
    defTabela(t, 'T', Array(m).fill(VZ));
    for (const k of seq) caso(desc, () => t.exec(`${proc}(T, ${k})`));
    confereTab(t, 'T', tabAbertaJS(seq, m, hJS), desc);
  }
}

function tabEncJS(seq) { const T = Array.from({ length: 8 }, () => []); for (const k of seq) T[k % 8].unshift(k); return T; }
const fmtL = a => (a.length ? a.join(' → ') + ' → nil' : 'nil');
function listasEnc(t) {
  const P = PS(), v = t.get('T'), out = [];
  for (let j = 0; j < 8; j++) {
    const cel = v.cels.get(j);
    const p = cel ? cel.v : P.INDEF;
    t.ok(p !== P.INDEF, `T[${j}] ficou sem valor`);
    out.push(caso(`na lista T[${j}]`, () => t.arr(p)));
  }
  return out;
}
function confereEnc(t, seq, desc) {
  const esp = tabEncJS(seq), obt = listasEnc(t);
  for (let j = 0; j < 8; j++) {
    if (JSON.stringify(obt[j]) === JSON.stringify(esp[j])) continue;
    const inv = esp[j].length > 1 && JSON.stringify([...obt[j]].reverse()) === JSON.stringify(esp[j]);
    t.ok(false, `${desc}, T[${j}] deveria ser ${fmtL(esp[j])}, mas ficou ${fmtL(obt[j])}${inv ? ' (ordem invertida: o nó novo entra no início da lista, não no fim)' : ''}`);
  }
}

const BUSCA = 'Hash_Endereçamento_Aberto_Busca';
const INSERE = 'Hash_Endereçamento_Aberto_Insere';
const REMOVE = 'Hash_Endereçamento_Aberto_Remove';

/* =====================================================================
   Trechos de pseudocódigo reaproveitados
   ===================================================================== */
const TPARV = `
tipo TpNó = registro
               início
                  info : tipo;
                  esq, dir : ^TpNó;
               fim;
`;
const TPABB = `
tipo TpNó = registro
               início
                  info : inteiro;
                  esq, dir : ^TpNó;
               fim;
`;
const NO_AUX = `
{ auxiliar (não faz parte do exercício): devolve um nó novo já ligado aos filhos }
Nó(x, Esq, Dir);
   novo(N);
   N^.info ← x;
   N^.esq ← Esq;
   N^.dir ← Dir;
   Nó ← N;
`;
const ARV155 = `
{ árvore da p. 155 }
T ← Nó('A', Nó('B', Nó('D', nil, Nó('G', nil, nil)), nil),
            Nó('C', Nó('E', nil, nil), Nó('F', nil, nil)))
`;
const INSERE_ABB = `
InsereABB(T, x);
   se T = nil
   então  novo(T);
          T^.info ← x;
          T^.esq ← nil;
          T^.dir ← nil;
   senão  se x < T^.info
          então  InsereABB(T^.esq, x)
          senão  se x > T^.info
                 então  InsereABB(T^.dir, x);     { x = T^.info: já está, não insere }
`;
const MINIMO_ABB = `
MinimoABB(T);                     { T <> nil: devolve o ponteiro para o menor }
   P ← T;
   enquanto P^.esq <> nil
   faça   P ← P^.esq;
   MinimoABB ← P;
`;
const BUSCA_PROF = `
Hash_Endereçamento_Aberto_Busca(T, k);
   i ← 0;
   repita j ← h(k, i);
          i ← i + 1;
   até (T[j] = k) OU (T[j] = ∅) OU (i = m);
   se T[j] = k
   então  Hash_Endereçamento_Aberto_Busca ← j
   senão  Hash_Endereçamento_Aberto_Busca ← ∅;
`;
const INSERE_PROF = `
Hash_Endereçamento_Aberto_Insere(T, x);
   i ← 0;
   repita j ← h(x, i);
          se T[j] <> ∅ então i ← i + 1;
   até (i = m) OU (T[j] = ∅);
   se i < m então T[j] ← x;
`;
const TABVET = `
const TamMax = 9

tipo TpNóVetor = registro
                    início
                       info : inteiro;
                       esq, dir : inteiro;        { posições dos filhos no vetor; -1 = vazio }
                    fim;

tipo TpABBVetor = registro
                     início
                        Nó : vetor[0..TamMax] de TpNóVetor;
                        Raiz : inteiro;           { posição da raiz; -1 = árvore vazia }
                        Livre : inteiro;          { primeira posição livre; as livres formam uma lista ligada pelo campo esq }
                     fim;

InicializaABBVet(A);
   A.Raiz ← -1;
   para p ← 0 até TamMax - 1 faça A.Nó[p].esq ← p + 1;     { livres: 0 → 1 → … → TamMax → -1 }
   A.Nó[TamMax].esq ← -1;
   A.Livre ← 0;
`;
const TPAVL = `
tipo TpNó = registro
               início
                  info : inteiro;
                  alt : inteiro;            { altura da subárvore que começa neste nó }
                  esq, dir : ^TpNó;
               fim;
`;
const ALT_AVL = `
Alt(T);                           { pronto: altura de T, -1 se T = nil }
   se T = nil
   então  Alt ← -1
   senão  Alt ← T^.alt;

AtualizaAlt(T);                   { pronto: T <> nil; recalcula T^.alt a partir dos filhos }
   T^.alt ← 1 + max(Alt(T^.esq), Alt(T^.dir));
`;
const ROT_AVL = `
RotacaoDireita(T);                { o filho esquerdo sobe e T desce para a direita }
   B ← T^.esq;
   T^.esq ← B^.dir;               { a subárvore do meio muda de pai }
   B^.dir ← T;
   AtualizaAlt(T);                { T agora está embaixo: ele primeiro }
   AtualizaAlt(B);
   T ← B;                         { quem apontava para T passa a apontar para B }

RotacaoEsquerda(T);               { o filho direito sobe e T desce para a esquerda }
   B ← T^.dir;
   T^.dir ← B^.esq;
   B^.esq ← T;
   AtualizaAlt(T);
   AtualizaAlt(B);
   T ← B;
`;
// monta a árvore da p. 160 no programa (inserindo a pré-ordem numa ABB e calculando as alturas)
const MONTA_T160 = `
{ ---------- pronto: só para montar a árvore da p. 160 ---------- }
InsereABB(T, x);
   se T = nil
   então  novo(T);
          T^.info ← x;
          T^.alt ← 0;
          T^.esq ← nil;
          T^.dir ← nil;
   senão  se x < T^.info
          então  InsereABB(T^.esq, x)
          senão  InsereABB(T^.dir, x);

CalculaAlturas(T);
   se T <> nil
   então  CalculaAlturas(T^.esq);
          CalculaAlturas(T^.dir);
          AtualizaAlt(T);

S ← CriaVetor(63, 40, 32, 21, 12, 9, 5, 20, 28, 26, 37, 36, 34, 39, 52, 46, 45, 42, 50, 61, 58,
              84, 73, 68, 67, 65, 70, 78, 75, 93, 90, 86, 98)      { a pré-ordem da árvore da p. 160 }
T ← nil
para p ← 0 até 32 faça InsereABB(T, S[p])
CalculaAlturas(T)
`;
const INSERE_SOND = `
{ ---------- daqui para baixo já está pronto ---------- }
{ o Insere do professor, um para cada sondagem (com uma guarda que avisa se h(k, i) sai da tabela) }
InsereLinear(T, x);
   i ← 0;
   repita j ← HLinear(x, i);
          se (j < 0) OU (j > m - 1)              { guarda: h fora da tabela }
          então  escreva('HLinear(', x, ',', i, ') =', j, 'está fora de 0 ..', m - 1);
                 i ← m
          senão  se T[j] <> ∅ então i ← i + 1;
   até (i = m) OU (T[j] = ∅);
   se i < m então T[j] ← x;

InsereQuadratica(T, x);
   i ← 0;
   repita j ← HQuadratica(x, i);
          se (j < 0) OU (j > m - 1)              { guarda: h fora da tabela }
          então  escreva('HQuadratica(', x, ',', i, ') =', j, 'está fora de 0 ..', m - 1);
                 i ← m
          senão  se T[j] <> ∅ então i ← i + 1;
   até (i = m) OU (T[j] = ∅);
   se i < m então T[j] ← x;

InsereDuplo(T, x);
   i ← 0;
   repita j ← HDuplo(x, i);
          se (j < 0) OU (j > mDuplo - 1)         { guarda: h fora da tabela }
          então  escreva('HDuplo(', x, ',', i, ') =', j, 'está fora de 0 ..', mDuplo - 1);
                 i ← mDuplo
          senão  se T[j] <> ∅ então i ← i + 1;
   até (i = mDuplo) OU (T[j] = ∅);
   se i < mDuplo então T[j] ← x;

{ sequência A nos três métodos }
SeqA ← CriaVetor(15, 8, 20, 16, 7, 4, 10, 5)
L : vetor[0..m-1] de inteiro
Q : vetor[0..m-1] de inteiro
D : vetor[0..mDuplo-1] de inteiro
para j ← 0 até m - 1 faça L[j] ← ∅
para j ← 0 até m - 1 faça Q[j] ← ∅
para j ← 0 até mDuplo - 1 faça D[j] ← ∅
para p ← 0 até 7 faça InsereLinear(L, SeqA[p])
para p ← 0 até 7 faça InsereQuadratica(Q, SeqA[p])
para p ← 0 até 7 faça InsereDuplo(D, SeqA[p])
escreva('linear:    ', L)
escreva('quadrática:', Q)
escreva('duplo:     ', D)
`;

// rotação à direita (usada no html do exercício avl)
const ROT_DESENHO = String.raw`          T                    B
         / \                  / \
        B   c      ──►       a   T
       / \                      / \
      a   b                    b   c

a, b e c são subárvores (podem ser vazias): só a b muda de pai.`;

// desenhos das árvores das p. 155 a 157 (String.raw por causa das barras invertidas)
const FIG_PERC = String.raw`p. 155                    p. 157
        A                 A
      /   \                \
     B     C                B
    /     / \                \
   D     E   F                C
    \                          \
     G                          D

p. 156 (completa)
               A
           /       \
         B           C
       /   \       /   \
      D     E     F     G
     / \   / \   / \   / \
    H   I J   K L   M N   O`;

/* =====================================================================
   MÓDULO 5: árvores binárias e ABB (Slides 03)
   ===================================================================== */
L.modulo({
  id: 'M5', ordem: 5, tit: 'Árvores binárias e ABB',
  itens: [
    {
      id: 'arvores', tipo: 'licao', tit: 'Árvores binárias, recursão e percursos',
      fonte: 'Slides 03',
      html: `
<p>Uma <b>árvore binária</b> ou é vazia (${c('nil')}) ou é um nó com um valor e duas subárvores binárias, a da <b>esquerda</b> e a da <b>direita</b>. O nó tem dois ponteiros:</p>
${cod(TPARV)}
<h3>Termos</h3>
<ul>
  <li><b>Raiz</b>: o nó de cima, o único sem pai. A variável da árvore aponta para a raiz.</li>
  <li><b>Filhos</b> de um nó: as raízes das suas subárvores. <b>Folha</b>: nó sem filhos.</li>
  <li><b>Grau</b> de um nó: quantos filhos ele tem (0, 1 ou 2).</li>
  <li><b>Nível</b>: a raiz está no nível 0, e os filhos de um nó do nível n estão no nível n + 1.</li>
  <li><b>Altura</b>: o maior nível de uma folha, isto é, quantas arestas tem o caminho mais longo da raiz até uma folha. Um nó só: altura 0; árvore vazia: −1 (a convenção da solução da p. 152).</li>
</ul>
<h3>Montando uma árvore</h3>
<p>À mão, com ${c('novo')}. Todo nó criado precisa ter ${c('esq')} e ${c('dir')} preenchidos, nem que seja com ${c('nil')}. ${c('escreva(T)')} mostra a árvore no formato ${c('raiz(esq, dir)')}, com ${c('·')} no lugar da subárvore vazia.</p>
${cod(TPARV + `
novo(T)                       { a raiz }
T^.info ← 'A'
novo(T^.esq)                  { filho esquerdo: uma folha }
T^.esq^.info ← 'B'
T^.esq^.esq ← nil
T^.esq^.dir ← nil
novo(T^.dir)                  { filho direito: outra folha }
T^.dir^.info ← 'C'
T^.dir^.esq ← nil
T^.dir^.dir ← nil
escreva(T)
`)}
<p>Para árvores maiores, use uma função auxiliar que devolve o nó já ligado aos filhos, como a ${c('Nó(x, Esq, Dir)')} abaixo. Para árvores de números, o atalho do ambiente ${c('CriaABB(15, 6, 20, 2, 8, 16)')} (não é do professor) insere os valores numa árvore binária de busca e devolve a raiz.</p>
<h3>Recursão e os três percursos</h3>
<p>Quase toda função de árvore tem o mesmo molde: o caso base é a árvore vazia; senão, resolva as duas subárvores com chamadas recursivas e junte com a raiz. Nos percursos, a "visita" (o ${c('escreva')}) muda de lugar:</p>
<ul>
  <li><b>Pré-ordem</b>: raiz, esquerda, direita.</li>
  <li><b>In-ordem</b> (ordem simétrica): esquerda, raiz, direita.</li>
  <li><b>Pós-ordem</b>: esquerda, direita, raiz.</li>
</ul>
${cod(TPARV + NO_AUX.replace('{ auxiliar (não faz parte do exercício): devolve', '{ auxiliar: devolve') + `
NumNós(T);
   se T = nil
   então  NumNós ← 0
   senão  NumNós ← 1 + NumNós(T^.esq) + NumNós(T^.dir);

PreOrdem(T);
   se T <> nil
   então  escreva(T^.info);
          PreOrdem(T^.esq);
          PreOrdem(T^.dir);

EmOrdem(T);
   se T <> nil
   então  EmOrdem(T^.esq);
          escreva(T^.info);
          EmOrdem(T^.dir);

PosOrdem(T);
   se T <> nil
   então  PosOrdem(T^.esq);
          PosOrdem(T^.dir);
          escreva(T^.info);

T ← Nó('A', Nó('B', nil, nil), Nó('C', Nó('D', nil, nil), nil))
escreva(T, '  nós:', NumNós(T))
escreva('pré-ordem:')
PreOrdem(T)
escreva('in-ordem:')
EmOrdem(T)
escreva('pós-ordem:')
PosOrdem(T)
`)}
<h3>Armadilhas</h3>
<ul>
  <li>Esquecer o caso ${c('T = nil')}: ${c('T^.esq')} com T = nil dá erro. Deixe a recursão testar o nil, em vez de olhar ${c('T^.esq^.info')}.</li>
  <li>Nó criado sem ${c('esq ← nil')} e ${c('dir ← nil')}: o percurso para no campo sem valor.</li>
  <li>${c('E')} e ${c('OU')} são operadores lógicos: não servem de nome de variável ou parâmetro (por isso a auxiliar usa Esq e Dir).</li>
</ul>
<p><b>Sua vez:</b> os exercícios seguintes (percursos, altura, grau 2, espelho) seguem todos esse molde.</p>`,
      codigo: TPARV + NO_AUX.replace('{ auxiliar (não faz parte do exercício): devolve', '{ auxiliar: devolve') + `
NumNós(T);
   se T = nil
   então  NumNós ← 0
   senão  NumNós ← 1 + NumNós(T^.esq) + NumNós(T^.dir);

PreOrdem(T);
   se T <> nil
   então  escreva(T^.info);
          PreOrdem(T^.esq);
          PreOrdem(T^.dir);

EmOrdem(T);
   se T <> nil
   então  EmOrdem(T^.esq);
          escreva(T^.info);
          EmOrdem(T^.dir);

PosOrdem(T);
   se T <> nil
   então  PosOrdem(T^.esq);
          PosOrdem(T^.dir);
          escreva(T^.info);

T ← Nó('A', Nó('B', nil, nil), Nó('C', Nó('D', nil, nil), nil))
escreva(T, '  nós:', NumNós(T))
escreva('pré-ordem:')
PreOrdem(T)
escreva('in-ordem:')
EmOrdem(T)
escreva('pós-ordem:')
PosOrdem(T)
`,
    },
    {
      id: 'percursos', tipo: 'exercicio', tit: 'Percursos in-ordem, pré-ordem e pós-ordem',
      fonte: 'Slides 03 · p. 155–157', prova: true,
      enunciado: 'Considerando esta árvore binária, escreva a ordem dos nós visitados nos percursos in-ordem, pré-ordem e pós-ordem. (É uma árvore em cada página: p. 155, 156 e 157.)',
      html: `
<p>As três árvores das figuras:</p>
<pre>${FIG_PERC}</pre>
<p>Escreva ${c('EmOrdem(T)')}, ${c('PreOrdem(T)')} e ${c('PosOrdem(T)')}: cada um escreve, com ${c('escreva')}, o ${c('info')} dos nós (uma letra) na ordem do percurso. Os testes conferem a saída nas três árvores, na vazia e numa de um nó só.</p>
<p>Na prova a resposta é a sequência de letras. Antes de executar, escreva as três ordens de cada árvore no papel e depois compare com a saída. O programa já monta a árvore da p. 155.</p>`,
      codigo: TPARV + `
EmOrdem(T);
   se T <> nil
   então  escreva(T^.info)      { complete: esquerda, raiz, direita }

PreOrdem(T);
   se T <> nil
   então  escreva(T^.info)      { complete: raiz, esquerda, direita }

PosOrdem(T);
   se T <> nil
   então  escreva(T^.info)      { complete: esquerda, direita, raiz }
` + NO_AUX + ARV155 + `escreva(T)
escreva('in-ordem:')
EmOrdem(T)
escreva('pré-ordem:')
PreOrdem(T)
escreva('pós-ordem:')
PosOrdem(T)
`,
      exige: ['EmOrdem(T)', 'PreOrdem(T)', 'PosOrdem(T)'],
      testes: [
        { nome: 'in-ordem nas árvores das p. 155, 156 e 157', f: t => percorre(t, 'EmOrdem', inJS) },
        { nome: 'pré-ordem nas árvores das p. 155, 156 e 157', f: t => percorre(t, 'PreOrdem', preJS) },
        { nome: 'pós-ordem nas árvores das p. 155, 156 e 157', f: t => percorre(t, 'PosOrdem', posJS) },
        { nome: 'árvore vazia e árvore de um nó só', f: t => vaziaEUmNo(t, ['EmOrdem', 'PreOrdem', 'PosOrdem']) },
      ],
      dicas: [
        `Cada percurso é um ${c('se T <> nil')} com três ações: as duas chamadas recursivas (com ${c('T^.esq')} e com ${c('T^.dir')}) e o ${c('escreva(T^.info)')}. O nome diz onde fica a raiz: <b>pré</b> = antes das subárvores, <b>in</b> = no meio, <b>pós</b> = depois.`,
        `No papel, para a in-ordem: desça sempre pela esquerda até não dar mais, escreva esse nó, depois faça a in-ordem da direita dele e volte ao pai. Na p. 155 ela começa por D (o mais à esquerda), depois G (a direita do D) e então B.`,
        `Respostas da p. 155: in-ordem D G B A E C F; pré-ordem A B D G C E F; pós-ordem G D B E F C A. As das outras duas árvores estão na solução.`,
      ],
      solucao: `
EmOrdem(T);
   se T <> nil
   então  EmOrdem(T^.esq);
          escreva(T^.info);
          EmOrdem(T^.dir);

PreOrdem(T);
   se T <> nil
   então  escreva(T^.info);
          PreOrdem(T^.esq);
          PreOrdem(T^.dir);

PosOrdem(T);
   se T <> nil
   então  PosOrdem(T^.esq);
          PosOrdem(T^.dir);
          escreva(T^.info);

{ in-ordem   p. 155: D G B A E C F   p. 156: H D I B J E K A L F M C N G O   p. 157: A B C D }
{ pré-ordem  p. 155: A B D G C E F   p. 156: A B D H I E J K C F L M G N O   p. 157: A B C D }
{ pós-ordem  p. 155: G D B E F C A   p. 156: H I D J K E B L M F N O G C A   p. 157: D C B A }
`,
    },
    {
      id: 'altura', tipo: 'exercicio', tit: 'Altura de uma árvore binária',
      fonte: 'Slides 03 · p. 152', prova: true,
      enunciado: 'Faça uma função recursiva que receba uma árvore binária T e que retorne a altura desta árvore.',
      html: `
<p>Escreva a função recursiva ${c('Altura(T)')}: devolve o número de arestas do caminho mais longo da raiz até uma folha.</p>
<p>Convenção (a mesma da solução dos slides): um nó só tem altura 0 e a <b>árvore vazia tem altura −1</b>. Com isso a recursão não precisa de caso especial para folha. Exemplos: a ABB da sequência (1) da p. 158 tem altura 4; a degenerada 10, 9, …, 1 tem altura 9.</p>`,
      codigo: `
Altura(T);
   { devolva a altura de T: vazia → -1, um nó só → 0 }
   Altura ← 0;

T ← CriaABB(15, 6, 2, 8, 20, 16, 7, 4, 10, 5)
escreva(T)
escreva('altura:', Altura(T))
`,
      exige: ['Altura(T)'],
      testes: [
        { nome: 'árvore vazia', f: t => { t.def('T', null); vale(t, 'Altura(T)', -1, 'com a árvore vazia (T = nil)'); } },
        { nome: 'um nó e dois níveis', f: t => {
          for (const a of [7, [7, 3, 9], [7, 3, null], [7, null, 9]]) { t.def('T', t.arv(a)); vale(t, 'Altura(T)', altJS(a), `com T = ${fmtA(a)}`); }
        } },
        { nome: 'ABBs da p. 158 (altura 4, 4, 4 e 9)', f: t => {
          SEQ158.forEach((s, i) => { t.def('T', t.abb(s)); vale(t, 'Altura(T)', altJS(ABB158[i]), `com ${nomeSeq(i)}`); });
        } },
        { nome: 'o caminho mais fundo pode estar de qualquer lado', f: t => {
          for (const a of [[1, 2, [3, null, [4, 5, null]]], [1, [2, [3, 4, null], null], 5], T155]) { t.def('T', t.arv(a)); vale(t, 'Altura(T)', altJS(a), `com T = ${fmtA(a)}`); }
        } },
        { nome: 'não altera a árvore', f: t => {
          t.def('T', t.abb(SEQ158[0]));
          t.val('Altura(T)');
          confereArv(t, 'T', ABB158[0], 'depois de Altura(T), T');
        } },
      ],
      dicas: [
        `Use o molde ${c('se T = nil então … senão …')}. Quanto vale a altura da árvore vazia?`,
        `A altura de um nó é 1 a mais que a altura da <b>maior</b> das duas subárvores. A função ${c('max(a, b)')} existe no ambiente.`,
        `Confira numa folha: as duas subárvores são vazias, então dá 1 + max(−1, −1) = 0, como deve ser.`,
      ],
      solucao: `
Altura(T);
   se T = nil
   então  Altura ← -1
   senão  Altura ← 1 + max(Altura(T^.esq), Altura(T^.dir));
`,
    },
    {
      id: 'grau2', tipo: 'exercicio', tit: 'Nós de grau 2 e árvore estritamente binária',
      fonte: 'Slides 03 · p. 152', prova: true,
      enunciado: 'Faça uma função recursiva que retorne o número de nós de grau 2. Uma árvore binária é estritamente binária se todos os nós não-folha são de grau 2: faça uma função recursiva que devolva VERDADEIRO se T for estritamente binária.',
      html: `
<p>Escreva duas funções recursivas:</p>
<ul>
  <li>${c('Grau2(T)')}: quantos nós de T têm grau 2 (os dois filhos).</li>
  <li>${c('EstritamenteBinaria(T)')}: VERDADEIRO se nenhum nó tem exatamente um filho (todo nó tem 0 ou 2). A árvore vazia e a de um nó só são estritamente binárias.</li>
</ul>
<p>Na árvore da p. 155, só A e C têm grau 2 (Grau2 = 2); B e D têm um filho só, então ela não é estritamente binária. A completa da p. 156 é.</p>`,
      codigo: `
Grau2(T);
   { quantos nós de T têm os dois filhos? }
   Grau2 ← 0;

EstritamenteBinaria(T);
   { VERDADEIRO se todo nó tem 0 ou 2 filhos }
   EstritamenteBinaria ← FALSO;

T ← CriaABB(15, 6, 20, 2, 8, 16)
escreva(T)
escreva('grau 2:', Grau2(T), '  estritamente binária:', EstritamenteBinaria(T))
`,
      exige: ['Grau2(T)', 'EstritamenteBinaria(T)'],
      testes: [
        { nome: 'Grau2 nas árvores das p. 155, 156 e 157', f: t => {
          for (const [onde, a] of FIGURAS) { t.def('T', t.arv(a)); vale(t, 'Grau2(T)', grau2JS(a), `com a árvore ${onde}`); }
        } },
        { nome: 'Grau2: vazia, um nó e ABBs da p. 158', f: t => {
          t.def('T', null); vale(t, 'Grau2(T)', 0, 'com a árvore vazia (T = nil)');
          t.def('T', t.arv(7)); vale(t, 'Grau2(T)', 0, 'com a árvore de um nó só');
          for (const i of [0, 2, 3]) { t.def('T', t.abb(SEQ158[i])); vale(t, 'Grau2(T)', grau2JS(ABB158[i]), `com ${nomeSeq(i)}`); }
        } },
        { nome: 'EstritamenteBinaria: árvores que são', f: t => {
          t.def('T', t.arv(T156)); vale(t, 'EstritamenteBinaria(T)', true, 'com a árvore completa da p. 156');
          for (const a of [null, 7, [1, 2, [3, 4, 5]], [8, [4, 2, 6], [12, 10, 14]]]) { t.def('T', t.arv(a)); vale(t, 'EstritamenteBinaria(T)', true, a === null ? 'com a árvore vazia (T = nil)' : `com T = ${fmtA(a)}`); }
        } },
        { nome: 'EstritamenteBinaria: árvores com nó de grau 1', f: t => {
          t.def('T', t.arv(T155)); vale(t, 'EstritamenteBinaria(T)', false, 'com a árvore da p. 155 (B e D têm um filho só)');
          t.def('T', t.arv(T157)); vale(t, 'EstritamenteBinaria(T)', false, 'com a árvore da p. 157');
          for (const a of [[1, 2, [3, [4, 6, null], 5]], [1, [2, 4, 5], [3, null, 7]], [1, 2, null]]) {
            t.def('T', t.arv(a)); vale(t, 'EstritamenteBinaria(T)', false, `com T = ${fmtA(a)} (tem nó com um filho só)`);
          }
        } },
      ],
      dicas: [
        `As duas seguem o molde: árvore vazia é o caso base; senão, junte o que acontece na raiz com o resultado das duas subárvores.`,
        `Grau2: a raiz conta 1 quando ${c('(T^.esq <> nil) E (T^.dir <> nil)')}, senão 0; some com ${c('Grau2(T^.esq) + Grau2(T^.dir)')}.`,
        `EstritamenteBinaria: se a raiz tem exatamente um filho, já é FALSO. Senão, a resposta é ${c('EstritamenteBinaria(T^.esq) E EstritamenteBinaria(T^.dir)')} (a folha também cai aqui: as duas vazias dão VERDADEIRO).`,
      ],
      solucao: `
Grau2(T);
   se T = nil
   então  Grau2 ← 0
   senão  se (T^.esq <> nil) E (T^.dir <> nil)
          então  Grau2 ← 1 + Grau2(T^.esq) + Grau2(T^.dir)
          senão  Grau2 ← Grau2(T^.esq) + Grau2(T^.dir);

EstritamenteBinaria(T);
   se T = nil
   então  EstritamenteBinaria ← VERDADEIRO
   senão  se ((T^.esq = nil) E (T^.dir <> nil)) OU ((T^.esq <> nil) E (T^.dir = nil))
          então  EstritamenteBinaria ← FALSO          { um filho só }
          senão  EstritamenteBinaria ← EstritamenteBinaria(T^.esq) E EstritamenteBinaria(T^.dir);
`,
    },
    {
      id: 'espelho', tipo: 'exercicio', tit: 'Espelho, árvores idênticas e subárvore',
      fonte: 'Slides 03 · p. 153', prova: true,
      enunciado: 'Faça funções recursivas: (1) devolver T2, cópia espelhada de T1; (2) dizer se T1 e T2 são idênticas; (3) dizer se T2 é subárvore de T1 (dica: use o exercício anterior).',
      html: `
<p>Escreva três funções recursivas:</p>
<ul>
  <li>${c('Espelho(T1)')}: devolve uma <b>cópia nova</b> de T1 com esquerda e direita trocadas em todos os nós. Os nós da cópia são criados com ${c('novo')}, e T1 não muda.</li>
  <li>${c('Identicas(T1, T2)')}: VERDADEIRO se as duas têm o mesmo formato e os mesmos valores nas mesmas posições (podem ser nós diferentes na memória).</li>
  <li>${c('SubArvore(T1, T2)')}: VERDADEIRO se T2 é idêntica a algum nó de T1 <b>junto com todos os seus descendentes</b>. A árvore vazia é subárvore de qualquer árvore.</li>
</ul>
<p>Exemplo com a árvore completa da p. 156: ${c('F(L, M)')} é subárvore dela, mas ${c('C(F, G)')} não é, porque lá o F e o G têm filhos.</p>`,
      codigo: `
Espelho(T1);
   { devolva uma cópia espelhada de T1, com nós novos }
   Espelho ← nil;

Identicas(T1, T2);
   Identicas ← FALSO;

SubArvore(T1, T2);
   SubArvore ← FALSO;

A ← CriaABB(15, 6, 20, 2, 8, 16)
B ← Espelho(A)
escreva(A)
escreva(B)
escreva(Identicas(A, CriaABB(15, 6, 20, 2, 8, 16)), SubArvore(A, CriaABB(6, 2, 8)))
`,
      exige: ['Espelho(T1)', 'Identicas(T1, T2)', 'SubArvore(T1, T2)'],
      testes: [
        { nome: 'Espelho das árvores das p. 155 e 156 e de uma ABB', f: t => {
          for (const [onde, a] of [['a árvore da p. 155', T155], ['a árvore da p. 156', T156], [fmtA(ABB158[0]), ABB158[0]]]) {
            t.def('T1', t.arv(a));
            const orig = new Set(nosDe(t.get('T1')));
            t.zera();
            caso(`com T1 = ${onde}`, () => {
              const r = t.val('Espelho(T1)');
              confereArv(t, r, espJS(a), 'Espelho(T1)');
              confereArv(t, 'T1', a, 'depois de Espelho(T1), T1 (que não pode mudar)');
              t.ok(!nosDe(r).some(x => orig.has(x)), 'a árvore devolvida usa nós de T1; a cópia precisa de nós novos, criados com novo');
              t.ok(t.novos() === nNosJS(a), `Espelho(T1) deveria criar ${nNosJS(a)} nós novos (um para cada nó de T1), mas criou ${t.novos()}`);
            });
          }
        } },
        { nome: 'Espelho da árvore vazia e de um nó', f: t => {
          t.def('T1', null);
          t.zera();
          caso('com T1 = nil', () => { const r = t.val('Espelho(T1)'); t.ok(r === null, `Espelho(T1) deveria devolver nil, mas devolveu ${fmtV(r)}`); t.ok(t.novos() === 0, 'Espelho(nil) não deveria criar nós'); });
          t.def('T1', t.arv('X'));
          const orig = t.get('T1');
          caso('com T1 = X (um nó só)', () => {
            const r = t.val('Espelho(T1)');
            confereArv(t, r, 'X', 'Espelho(T1)');
            t.ok(r !== orig, 'Espelho(T1) devolveu o próprio nó de T1; a cópia precisa de um nó novo');
          });
        } },
        { nome: 'Identicas', f: t => {
          const pares = [
            [T156, T156, true, 'a árvore da p. 156 e uma cópia dela (nós diferentes)'],
            [T155, ['A', ['B', ['D', null, 'H'], null], ['C', 'E', 'F']], false, 'a árvore da p. 155 e a mesma com H no lugar do G'],
            [[1, 2, null], [1, null, 2], false, 'T1 = 1(2, ·) e T2 = 1(·, 2) (mesmos valores, formatos diferentes)'],
            [ABB158[0], abbJS(SEQ158[0].slice(0, 9)), false, 'a ABB (1) da p. 158 e a mesma sem o 5'],
            [abbJS(SEQ158[0].slice(0, 9)), ABB158[0], false, 'a ABB (1) da p. 158 sem o 5 e a ABB (1) completa'],
            [null, null, true, 'duas árvores vazias'],
            [null, 'X', false, 'T1 vazia e T2 = X'],
            ['X', null, false, 'T1 = X e T2 vazia'],
          ];
          for (const [a, b, esp, desc] of pares) { t.def('T1', t.arv(a)); t.def('T2', t.arv(b)); vale(t, 'Identicas(T1, T2)', esp, `com ${desc}`); }
          t.def('T1', t.arv(T155));
          vale(t, 'Identicas(T1, T1)', true, 'com a mesma árvore dos dois lados');
        } },
        { nome: 'SubArvore: casos em que é', f: t => {
          const sim = [
            [['C', ['F', 'L', 'M'], ['G', 'N', 'O']], 'C(F(L, M), G(N, O))'],
            [['F', 'L', 'M'], 'F(L, M)'],
            ['O', 'a folha O'],
            [T156, 'uma cópia da própria árvore'],
            [null, 'a árvore vazia'],
          ];
          for (const [b, desc] of sim) { t.def('T1', t.arv(T156)); t.def('T2', t.arv(b)); vale(t, 'SubArvore(T1, T2)', true, `com T1 = a árvore da p. 156 e T2 = ${desc}`); }
        } },
        { nome: 'SubArvore: casos em que não é', f: t => {
          const nao = [
            [T156, ['C', 'F', 'G'], 'C(F, G) (em T1, o F e o G têm filhos)'],
            [T156, ['B', 'D', 'E'], 'B(D, E)'],
            [T156, ['E', 'K', 'J'], 'E(K, J), o espelho de E(J, K)'],
            [T156, 'Z', 'Z, que não está em T1'],
            [T155, ['B', 'D', null], 'B(D, ·) (em T1, o D tem o filho G)'],
            [null, 'X', 'X'],
          ];
          for (const [a, b, desc] of nao) {
            t.def('T1', t.arv(a)); t.def('T2', t.arv(b));
            vale(t, 'SubArvore(T1, T2)', false, `com T1 = ${a === null ? 'nil' : a === T156 ? 'a árvore da p. 156' : 'a árvore da p. 155'} e T2 = ${desc}`);
          }
        } },
      ],
      dicas: [
        `Espelho: se T1 = nil, devolva nil. Senão, crie um nó com ${c('novo(N)')}, copie o info e ligue ${c('N^.esq ← Espelho(T1^.dir)')} e ${c('N^.dir ← Espelho(T1^.esq)')}.`,
        `Identicas: as duas vazias → VERDADEIRO; só uma vazia → FALSO; senão compare as raízes ${c('E')} as duas esquerdas ${c('E')} as duas direitas (chamadas recursivas).`,
        `SubArvore: T2 vazia → VERDADEIRO; T1 vazia → FALSO; ${c('Identicas(T1, T2)')} → VERDADEIRO; senão, procure T2 em ${c('T1^.esq')} ${c('OU')} em ${c('T1^.dir')}.`,
      ],
      solucao: `
Espelho(T1);
   se T1 = nil
   então  Espelho ← nil
   senão  novo(T2);
          T2^.info ← T1^.info;
          T2^.esq ← Espelho(T1^.dir);
          T2^.dir ← Espelho(T1^.esq);
          Espelho ← T2;

Identicas(T1, T2);
   se (T1 = nil) E (T2 = nil)
   então  Identicas ← VERDADEIRO
   senão  se (T1 = nil) OU (T2 = nil)
          então  Identicas ← FALSO
          senão  Identicas ← (T1^.info = T2^.info) E Identicas(T1^.esq, T2^.esq)
                                                   E Identicas(T1^.dir, T2^.dir);

SubArvore(T1, T2);
   se T2 = nil
   então  SubArvore ← VERDADEIRO
   senão  se T1 = nil
          então  SubArvore ← FALSO
          senão  se Identicas(T1, T2)
                 então  SubArvore ← VERDADEIRO
                 senão  SubArvore ← SubArvore(T1^.esq, T2) OU SubArvore(T1^.dir, T2);
`,
    },
    {
      id: 'abb', tipo: 'licao', tit: 'Árvore binária de busca (ABB)',
      fonte: 'Slides 03',
      html: `
<p>Numa <b>árvore binária de busca</b> (ABB), em todo nó os valores da subárvore esquerda são menores que o info do nó e os da direita são maiores. Por isso a in-ordem sai em ordem crescente e, para achar x, basta descer comparando: cada comparação descarta uma subárvore inteira.</p>
${cod(TPABB + `
BuscaABB(T, x);
   se (T = nil) OU (T^.info = x)
   então  BuscaABB ← T
   senão  se x < T^.info
          então  BuscaABB ← BuscaABB(T^.esq, x)
          senão  BuscaABB ← BuscaABB(T^.dir, x);
` + INSERE_ABB + `
EmOrdem(T);
   se T <> nil
   então  EmOrdem(T^.esq);
          escreva(T^.info);
          EmOrdem(T^.dir);

A ← nil
InsereABB(A, 15); InsereABB(A, 6); InsereABB(A, 20); InsereABB(A, 2); InsereABB(A, 8)
escreva(A)
EmOrdem(A)                        { sai em ordem crescente }
escreva(BuscaABB(A, 8), BuscaABB(A, 9))
`)}
<p>O truque da inserção recursiva: ${c('InsereABB(T^.esq, x)')} passa o <b>próprio campo esq</b> do nó (passagem por referência). Quando a chamada chega ao nil e faz ${c('novo(T)')}, é esse campo do pai que passa a apontar para o nó novo. Lá fora, ${c('InsereABB(A, x)')} com A = nil cria a raiz.</p>
<h3>Inserção iterativa, mínimo e máximo</h3>
<p>Sem recursão: desça com um ponteiro P lembrando o pai e, no fim, ligue o nó novo no lado certo do pai. O mínimo é o nó mais à esquerda; o máximo, o mais à direita.</p>
${cod(TPABB + `
InsereABBIt(T, x);
   Pai ← nil;
   P ← T;
   enquanto (P <> nil) E (P^.info <> x)
   faça   Pai ← P;
          se x < P^.info
          então  P ← P^.esq
          senão  P ← P^.dir;
   se P = nil                     { x ainda não está na árvore }
   então  novo(N);
          N^.info ← x;
          N^.esq ← nil;
          N^.dir ← nil;
          se Pai = nil
          então  T ← N            { a árvore estava vazia }
          senão  se x < Pai^.info
                 então  Pai^.esq ← N
                 senão  Pai^.dir ← N;
` + MINIMO_ABB + `
MaximoABB(T);                     { T <> nil: devolve o ponteiro para o maior }
   P ← T;
   enquanto P^.dir <> nil
   faça   P ← P^.dir;
   MaximoABB ← P;

A ← nil
InsereABBIt(A, 15); InsereABBIt(A, 6); InsereABBIt(A, 20); InsereABBIt(A, 2); InsereABBIt(A, 8)
escreva(A)
escreva(MinimoABB(A)^.info, MaximoABB(A)^.info)
`)}
<h3>Remoção: três casos</h3>
<ul>
  <li><b>Folha</b>: o ponteiro do pai vira nil.</li>
  <li><b>Um filho</b>: o ponteiro do pai passa a apontar para esse filho.</li>
  <li><b>Dois filhos</b>: copie para o nó o valor do <b>sucessor</b> (o menor da subárvore direita) e remova o sucessor da subárvore direita. Ele não tem filho esquerdo, então cai num dos casos anteriores. Usar o antecessor (o maior da esquerda) também vale.</li>
</ul>
<p>O nó que sai da árvore volta à memória com ${c('dispose')}. Os casos 1 e 2 cabem numa linha só de decisão, quando T é o ponteiro (por referência) para o nó a remover:</p>
${cod(TPABB + `
TiraNó(T);                        { casos 1 e 2: o nó T tem no máximo um filho }
   Q ← T;
   se T^.esq = nil
   então  T ← T^.dir
   senão  T ← T^.esq;
   dispose(Q);

A ← CriaABB(15, 6, 20, 16)
escreva(A)
TiraNó(A^.dir)                    { o 20 tem um filho: o dir do 15 passa a apontar para o 16 }
escreva(A)
TiraNó(A^.esq)                    { o 6 é folha: o esq do 15 vira nil }
escreva(A)
`)}
<h3>Custo e AVL</h3>
<p>Buscar, inserir e remover descem um caminho da raiz: custam O(h), sendo h a altura. Com n nós, h fica entre ⌊log₂ n⌋ (árvore cheia) e n − 1 (degenerada: inserir 10, 9, …, 1 dá uma "lista" de altura 9, p. 158).</p>
<p>A <b>AVL</b> é uma ABB balanceada: em todo nó, as alturas das subárvores esquerda e direita diferem de no máximo 1. O <b>fator de balanceamento</b> FB(n) = altura(esq) − altura(dir) (alguns autores fazem direita − esquerda) fica sempre em −1, 0 ou 1. Quando uma inserção ou remoção deixa algum |FB| = 2, a árvore é consertada com <b>rotações</b> (nos slides: Caso 1.1, simples à direita (LL); Caso 1.2, dupla à direita (LR); Caso 2.1, simples à esquerda (RR); Caso 2.2, dupla à esquerda (RL)). Assim a altura fica O(log n), e as três operações também. Os exercícios das p. 159 e 160 (construir AVLs e remover numa AVL) vêm depois do "É ABB? É AVL?".</p>
<h3>Armadilhas</h3>
<ul>
  <li>Na versão iterativa, andar com o próprio parâmetro (${c('T ← T^.esq')}) muda a variável de quem chamou e perde a árvore: ande com um auxiliar P.</li>
  <li>Nó novo sem ${c('esq ← nil')} e ${c('dir ← nil')}.</li>
  <li>Na remoção com dois filhos, ligar uma subárvore e perder a outra; e esquecer o ${c('dispose')}.</li>
</ul>
<p><b>Sua vez:</b> no editor, ${c('InsereABB')} e ${c('MinimoABB')} já estão prontas. Complete ${c('RemoveABB(T, x)')} com os três casos, liberando o nó com dispose (se x não está na árvore, nada muda). Os testes usam as sequências da p. 158; por exemplo, inserindo 15, 6, 2, 8, 20, 16, 7, 4, 10, 5 a pré-ordem fica 15 6 2 4 5 8 7 10 20 16. No caso de dois filhos, tanto o sucessor quanto o antecessor são aceitos.</p>`,
      codigo: TPABB + INSERE_ABB + MINIMO_ABB + `
RemoveABB(T, x);
   { Sua vez: complete os três casos e libere o nó com dispose }
   se T <> nil
   então  se x < T^.info
          então  RemoveABB(T^.esq, x)
          senão  se x > T^.info
                 então  RemoveABB(T^.dir, x)
                 senão  escreva('achei o', x, ': falta remover')

A ← nil
S ← CriaVetor(15, 6, 2, 8, 20, 16, 7, 4, 10, 5)      { sequência (1) da p. 158 }
para p ← 0 até 9 faça InsereABB(A, S[p])
escreva(A)
RemoveABB(A, 7)                   { folha }
RemoveABB(A, 2)                   { um filho }
RemoveABB(A, 6)                   { dois filhos }
escreva(A)
`,
      exige: ['InsereABB(T, x)', 'RemoveABB(T, x)'],
      testes: [
        { nome: 'InsereABB: sequência (1) da p. 158', f: t => {
          t.def('T', null);
          for (const v of SEQ158[0]) t.exec(`InsereABB(T, ${v})`);
          confereArv(t, 'T', ABB158[0], `depois de inserir ${SEQ158[0].join(', ')} na árvore vazia, T`, true);
        } },
        { nome: 'InsereABB: sequências (2), (3) e (4) da p. 158', f: t => {
          for (const i of [1, 2, 3]) {
            t.def('T', null);
            for (const v of SEQ158[i]) t.exec(`InsereABB(T, ${v})`);
            confereArv(t, 'T', ABB158[i], `depois de inserir ${SEQ158[i].join(', ')} na árvore vazia, T`, true);
          }
        } },
        { nome: 'InsereABB: árvore vazia e valor repetido', f: t => {
          t.def('T', null);
          t.exec('InsereABB(T, 7)');
          confereArv(t, 'T', 7, 'depois de InsereABB(T, 7) com T = nil, T');
          t.def('T', t.abb(SEQ158[0]));
          t.zera();
          t.exec('InsereABB(T, 8)');
          confereArv(t, 'T', ABB158[0], 'inserir um valor que já está (8) não deveria mudar a árvore; T');
          t.ok(t.novos() === 0, 'inserir um valor que já está (8) não deveria criar nó');
        } },
        { nome: 'RemoveABB: folha e nó com um filho', f: t => {
          for (const [x, oque] of [[7, 'uma folha'], [5, 'uma folha'], [2, 'um nó com um filho (à direita)'], [20, 'um nó com um filho (à esquerda)']]) {
            t.def('T', t.abb(SEQ158[0]));
            t.zera();
            const desc = `RemoveABB(T, ${x}) na ABB (1) da p. 158 (o ${x} é ${oque})`;
            caso(desc, () => t.exec(`RemoveABB(T, ${x})`));
            caso(desc, () => confereArv(t, 'T', remJS(ABB158[0], x, 'suc'), `depois, T`));
            t.ok(t.liberados() === 1, `${desc}: o nó removido deveria voltar à memória com dispose (1 dispose), mas houve ${t.liberados()}`);
            t.ok(t.novos() === 0, `${desc}: remover não deveria criar nós (houve ${t.novos()} novo)`);
          }
          // a raiz com um filho só: quem passa a ser a raiz é esse filho
          for (const [vals, esp, oque] of [[[10, 5, 3], [5, 3, null], 'só o filho esquerdo'], [[10, 20, 30], [20, null, 30], 'só o filho direito']]) {
            t.def('T', t.abb(vals));
            t.zera();
            const desc = `RemoveABB(T, 10) com T = ${fmtA(abbJS(vals))} (a raiz tem ${oque})`;
            caso(desc, () => t.exec('RemoveABB(T, 10)'));
            caso(desc, () => confereArv(t, 'T', esp, 'depois, T (o filho passa a ser a raiz)'));
            t.ok(t.liberados() === 1, `${desc}: o nó removido deveria voltar à memória com dispose (1 dispose), mas houve ${t.liberados()}`);
          }
        } },
        { nome: 'RemoveABB: nó com dois filhos e a raiz', f: t => {
          const casos = [[0, 6], [0, 8], [0, 15], [2, 16]];   // na ABB (3), o sucessor e o antecessor da raiz 16 têm filho
          for (const [s, x] of casos) {
            t.def('T', t.abb(SEQ158[s]));
            t.zera();
            const desc = `RemoveABB(T, ${x}) na ABB (${s + 1}) da p. 158, ${fmtA(ABB158[s])}`;
            caso(desc, () => t.exec(`RemoveABB(T, ${x})`));
            const obt = caso(desc, () => t.arvArr('T'));
            const suc = remJS(ABB158[s], x, 'suc'), ant = remJS(ABB158[s], x, 'ant');
            t.ok(mesma(obt, suc) || mesma(obt, ant), `${desc}: T deveria ficar ${fmtA(suc)} (trocando pelo sucessor) ou ${fmtA(ant)} (pelo antecessor), mas ficou ${fmtA(obt)}${s === 2 ? ' (aqui o sucessor 23 tem o filho direito 25(24, ·), e o antecessor 14 tem o filho esquerdo 11(·, 13): ele não pode se perder)' : ''}`);
            t.ok(t.liberados() === 1, `${desc}: deveria liberar exatamente um nó com dispose, mas houve ${t.liberados()}`);
            t.ok(t.novos() === 0, `${desc}: remover não deveria criar nós (houve ${t.novos()} novo)`);
          }
        } },
        { nome: 'RemoveABB: valor ausente, árvore vazia e árvore de um nó', f: t => {
          t.def('T', t.abb(SEQ158[0]));
          t.zera();
          caso('RemoveABB(T, 99), com 99 fora da árvore', () => { t.exec('RemoveABB(T, 99)'); confereArv(t, 'T', ABB158[0], 'T'); });
          t.ok(t.liberados() === 0, 'RemoveABB(T, 99), com 99 fora da árvore, não deveria liberar nenhum nó');
          t.def('T', null);
          caso('RemoveABB(T, 5) com T = nil', () => { t.exec('RemoveABB(T, 5)'); confereArv(t, 'T', null, 'T'); });
          t.def('T', t.abb([7]));
          t.zera();
          caso('RemoveABB(T, 7) com T = 7 (um nó só)', () => { t.exec('RemoveABB(T, 7)'); confereArv(t, 'T', null, 'T'); });
          t.ok(t.liberados() === 1, 'RemoveABB(T, 7) com T = 7 (um nó só) deveria liberar o nó com dispose');
        } },
      ],
      dicas: [
        `A parte de achar o nó já está pronta. Quando ${c('x = T^.info')}, T é o próprio ponteiro (do pai ou da raiz) que aponta para o nó: mudar T muda a árvore.`,
        `Casos 1 e 2 juntos: se ${c('T^.esq = nil')} ou ${c('T^.dir = nil')}, guarde ${c('Q ← T')}, faça T apontar para o filho que existe (ou nil) e ${c('dispose(Q)')}. É o ${c('TiraNó')} da lição.`,
        `Caso 3: ${c('y ← MinimoABB(T^.dir)^.info')}, depois ${c('T^.info ← y')} e ${c('RemoveABB(T^.dir, y)')}. A chamada recursiva acha o sucessor e cai no caso 1 ou 2, que já faz o dispose.`,
      ],
      solucao: TPABB + INSERE_ABB + MINIMO_ABB + `
RemoveABB(T, x);
   se T <> nil
   então  se x < T^.info
          então  RemoveABB(T^.esq, x)
          senão  se x > T^.info
                 então  RemoveABB(T^.dir, x)
                 senão  se (T^.esq = nil) OU (T^.dir = nil)
                        então  Q ← T;                         { casos 1 e 2 }
                               se T^.esq = nil
                               então  T ← T^.dir
                               senão  T ← T^.esq;
                               dispose(Q);
                        senão  y ← MinimoABB(T^.dir)^.info;   { caso 3: sucessor }
                               T^.info ← y;
                               RemoveABB(T^.dir, y);
`,
    },
    {
      id: 'abbseq', tipo: 'exercicio', tit: 'Construir ABBs a partir das sequências',
      fonte: 'Slides 03 · p. 158', prova: true,
      enunciado: 'Construa, passo a passo, uma árvore binária de busca para cada sequência, inserindo os elementos na ordem dada: (1) 15, 6, 2, 8, 20, 16, 7, 4, 10, 5. (2) 35, 28, 5, 39, 52, 77, 78, 2, 42, 15. (3) 16, 27, 10, 14, 11, 13, 29, 23, 25, 24. (4) 10, 9, 8, 7, 6, 5, 4, 3, 2, 1.',
      html: `
<p>Na prova isso é feito no papel: cada valor desce a partir da raiz (menor: esquerda; maior: direita) até achar um lugar vazio, e vira folha ali. Desenhe as quatro árvores antes de executar.</p>
<p>Aqui, escreva ${c('ConstroiABB(S, n)')}: insere ${c('S[0]')}, ${c('S[1]')}, …, ${c('S[n-1]')}, nessa ordem, numa árvore <b>vazia</b> e devolve a raiz. ${c('InsereABB(T, x)')}, da lição de ABB, já está pronta. O programa escreve as quatro árvores no formato ${c('raiz(esq, dir)')} para você comparar com os seus desenhos. Os testes conferem a forma de cada árvore (e a pré-ordem, que junto com "é ABB" determina o desenho).</p>
<p>Repare na (4): inserir em ordem decrescente dá uma árvore degenerada, uma "lista" para a esquerda com altura 9. As outras três têm altura 4.</p>`,
      codigo: TPABB + INSERE_ABB + `
ConstroiABB(S, n);
   { insira S[0], ..., S[n-1] numa árvore vazia e devolva a raiz }
   ConstroiABB ← nil;

S1 ← CriaVetor(15, 6, 2, 8, 20, 16, 7, 4, 10, 5)
S2 ← CriaVetor(35, 28, 5, 39, 52, 77, 78, 2, 42, 15)
S3 ← CriaVetor(16, 27, 10, 14, 11, 13, 29, 23, 25, 24)
S4 ← CriaVetor(10, 9, 8, 7, 6, 5, 4, 3, 2, 1)
escreva('(1)', ConstroiABB(S1, 10))
escreva('(2)', ConstroiABB(S2, 10))
escreva('(3)', ConstroiABB(S3, 10))
escreva('(4)', ConstroiABB(S4, 10))
`,
      exige: ['ConstroiABB(S, n)'],
      testes: [
        { nome: 'as quatro sequências da p. 158', f: t => {
          SEQ158.forEach((s, i) => {
            t.def('S', t.vetor(s, 10));
            t.zera();
            const desc = `com a sequência (${i + 1}), ${s.join(', ')}`;
            const r = caso(desc, () => t.val('ConstroiABB(S, 10)'));
            caso(desc, () => confereArv(t, r, ABB158[i], 'ConstroiABB(S, 10)', true));
            t.ok(t.novos() === 10, `${desc}: deveriam ser criados 10 nós (um por valor), mas foram ${t.novos()}`);
          });
        } },
        { nome: 'só os n primeiros (n = 0, 1 e 5)', f: t => {
          t.def('S', t.vetor(SEQ158[0], 10));
          for (const n of [0, 1, 5]) {
            const pre = SEQ158[0].slice(0, n);
            const desc = `com S = ${SEQ158[0].join(', ')} e n = ${n}`;
            const r = caso(desc, () => t.val(`ConstroiABB(S, ${n})`));
            caso(desc, () => confereArv(t, r, abbJS(pre), `ConstroiABB(S, ${n})`, true));
          }
        } },
        { nome: 'cada chamada começa de uma árvore vazia', f: t => {
          t.def('S', t.vetor(SEQ158[1], 10));
          caso('a primeira chamada', () => t.val('ConstroiABB(S, 10)'));
          t.def('S', t.vetor(SEQ158[2], 10));
          const r = caso('a segunda chamada', () => t.val('ConstroiABB(S, 10)'));
          caso('chamando ConstroiABB duas vezes, com as sequências (2) e (3)', () => confereArv(t, r, ABB158[2], 'a segunda árvore', true));
        } },
      ],
      dicas: [
        `Use uma variável local para a árvore e comece com ela vazia: ${c('T ← nil')}.`,
        `Um ${c('para p ← 0 até n - 1')} chamando ${c('InsereABB(T, S[p])')}. Como T é passado por referência, a primeira chamada cria a raiz.`,
        `No fim, ${c('ConstroiABB ← T')}. Para o papel: (1) pré-ordem 15 6 2 4 5 8 7 10 20 16; as outras estão na solução.`,
      ],
      solucao: TPABB + INSERE_ABB + `
ConstroiABB(S, n);
   T ← nil;
   para p ← 0 até n - 1 faça InsereABB(T, S[p]);
   ConstroiABB ← T;

{ pré-ordem e altura de cada árvore:
  (1) 15 6 2 4 5 8 7 10 20 16          altura 4
  (2) 35 28 5 2 15 39 52 42 77 78      altura 4
  (3) 16 10 14 11 13 27 23 25 24 29    altura 4
  (4) 10 9 8 7 6 5 4 3 2 1             altura 9 (degenerada: cada nó só tem o filho esquerdo) }
`,
    },
    {
      id: 'ehabb', tipo: 'exercicio', tit: 'É ABB? É AVL?',
      fonte: 'Slides 03 · p. 154', prova: true,
      enunciado: 'Faça uma função que receba uma árvore binária T qualquer e que devolva VERDADEIRO se T é uma árvore binária de busca. Faça outra que diga se T é uma árvore AVL.',
      html: `
<p>Escreva ${c('EhABB(T)')} e ${c('EhAVL(T)')}. Elas recebem uma árvore binária qualquer, de números sem repetição, e devolvem VERDADEIRO ou FALSO:</p>
<ul>
  <li>${c('EhABB(T)')}: em <b>todo</b> nó, todos os valores da subárvore esquerda são menores que o info do nó e todos os da direita são maiores.</li>
  <li>${c('EhAVL(T)')}: T é ABB <b>e</b>, em todo nó, as alturas das subárvores esquerda e direita diferem de no máximo 1.</li>
</ul>
<p>A armadilha clássica: comparar cada nó só com os filhos não basta. Em ${c('10(5(·, 12), 20)')} cada pai é maior que o filho esquerdo e menor que o direito, mas o 12 está à esquerda do 10. Pode criar funções auxiliares (altura, menor e maior valor...).</p>`,
      codigo: `
EhABB(T);
   EhABB ← VERDADEIRO;

EhAVL(T);
   EhAVL ← VERDADEIRO;
` + NO_AUX + `
A ← CriaABB(15, 6, 20, 2, 8, 16)
B ← Nó(10, Nó(5, nil, Nó(12, nil, nil)), Nó(20, nil, nil))    { não é ABB: o 12 está à esquerda do 10 }
escreva(A, EhABB(A), EhAVL(A))
escreva(B, EhABB(B), EhAVL(B))
`,
      exige: ['EhABB(T)', 'EhAVL(T)'],
      testes: [
        { nome: 'EhABB: as ABBs da p. 158, a vazia e a de um nó', f: t => {
          ABB158.forEach((a, i) => ehT(t, 'EhABB', a, true, `com ${nomeSeq(i)}`));
          ehT(t, 'EhABB', null, true, 'com a árvore vazia (T = nil)');
          ehT(t, 'EhABB', 7, true, 'com a árvore de um nó só');
        } },
        { nome: 'EhABB: o erro pode estar longe do pai', f: t => {
          const casos = [
            [[10, [5, null, 12], 20], 'o 12 está na subárvore esquerda do 10, mas é maior que 10'],
            [[20, [10, [5, 1, 12], 15], 30], 'o 12 está na subárvore esquerda do 10, mas é maior que 10'],
            [[10, 5, [20, 8, 30]], 'o 8 está na subárvore direita do 10, mas é menor que 10'],
            [[15, [6, 2, [8, 7, 16]], 20], 'o 16 está à esquerda do 15'],
            [[10, 15, 20], 'o filho esquerdo é maior que a raiz'],
          ];
          for (const [a, porque] of casos) ehT(t, 'EhABB', a, false, `com T = ${fmtA(a)} (${porque})`);
        } },
        { nome: 'EhAVL: as AVLs da p. 159', f: t => {
          AVL159.forEach(a => ehT(t, 'EhAVL', a, true, `com T = ${fmtA(a)} (pré-ordem ${preJS(a).join(' ')})`));
          ehT(t, 'EhAVL', null, true, 'com a árvore vazia (T = nil)');
          ehT(t, 'EhAVL', [2, 1, 3], true, 'com T = 2(1, 3)');
        } },
        { nome: 'EhAVL: ABBs desbalanceadas', f: t => {
          ehT(t, 'EhAVL', ABB158[0], false, `com ${nomeSeq(0)}, em que o 2 tem altura −1 à esquerda e 1 à direita`);
          ehT(t, 'EhAVL', ABB158[3], false, `com ${nomeSeq(3)}`);
          const a = abbJS([50, 30, 70, 20, 60, 80, 10, 55]);
          ehT(t, 'EhAVL', a, false, `com T = ${fmtA(a)} (a raiz está equilibrada, mas o 30 não)`);
        } },
        { nome: 'EhAVL: balanceada, mas não é ABB', f: t => {
          for (const a of [[10, [5, null, 12], 20], [2, 3, 1]]) ehT(t, 'EhAVL', a, false, `com T = ${fmtA(a)} (balanceada, mas não é ABB)`);
        } },
      ],
      dicas: [
        `Teste em todos os nós, e contra todos os valores das subárvores. Um jeito: T é ABB se as duas subárvores são ABB, o maior valor da esquerda é menor que ${c('T^.info')} e o menor valor da direita é maior.`,
        `Se a subárvore esquerda já é ABB, o maior valor dela está no fim do caminho sempre para a direita (e o menor da direita, no fim do caminho sempre para a esquerda). Faça duas auxiliares para isso.`,
        `EhAVL: use a ${c('Altura(T)')} do exercício da p. 152 e confira ${c('abs(Altura(T^.esq) - Altura(T^.dir)) <= 1')} em todos os nós (recursão), além de ${c('EhABB(T)')}.`,
      ],
      solucao: `
MaiorValor(T);                    { T <> nil e T é ABB }
   P ← T;
   enquanto P^.dir <> nil
   faça   P ← P^.dir;
   MaiorValor ← P^.info;

MenorValor(T);                    { T <> nil e T é ABB }
   P ← T;
   enquanto P^.esq <> nil
   faça   P ← P^.esq;
   MenorValor ← P^.info;

EhABB(T);
   se T = nil
   então  EhABB ← VERDADEIRO
   senão  ok ← EhABB(T^.esq) E EhABB(T^.dir);
          se ok E (T^.esq <> nil)
          então  ok ← MaiorValor(T^.esq) < T^.info;
          se ok E (T^.dir <> nil)
          então  ok ← MenorValor(T^.dir) > T^.info;
          EhABB ← ok;

Altura(T);
   se T = nil
   então  Altura ← -1
   senão  Altura ← 1 + max(Altura(T^.esq), Altura(T^.dir));

Balanceada(T);
   se T = nil
   então  Balanceada ← VERDADEIRO
   senão  Balanceada ← (abs(Altura(T^.esq) - Altura(T^.dir)) <= 1)
                       E Balanceada(T^.esq) E Balanceada(T^.dir);

EhAVL(T);
   EhAVL ← EhABB(T) E Balanceada(T);
`,
    },
    {
      id: 'avl', tipo: 'exercicio', tit: 'Construir AVLs: rotações e inserção',
      fonte: 'Slides 03 · p. 159', prova: true,
      enunciado: 'Construa, passo a passo, uma árvore AVL para cada uma das quatro sequências do exercício anterior, inserindo na ordem dada. Descreva as rotações; rotações duplas, passo a passo.',
      html: `
<p>Uma <b>AVL</b> é uma ABB em que, em todo nó, as alturas das subárvores esquerda e direita diferem de no máximo 1. O fator de balanceamento FB = altura(esq) − altura(dir) fica em −1, 0 ou 1. Depois de inserir como na ABB, volte pelo caminho até a raiz: o primeiro nó com |FB| = 2 é consertado com uma rotação, e na inserção uma rotação (simples ou dupla) basta. Os quatro casos, com os nomes dos slides:</p>
<ul>
  <li><b>Caso 1.1</b>, simples à direita (LL): FB = 2 e o valor entrou na esquerda do filho esquerdo. Rotação à direita no nó.</li>
  <li><b>Caso 1.2</b>, dupla à direita (LR): FB = 2 e o valor entrou na direita do filho esquerdo. Primeiro rotação à esquerda no filho esquerdo, depois à direita no nó.</li>
  <li><b>Caso 2.1</b>, simples à esquerda (RR): FB = −2 e o valor entrou na direita do filho direito. Rotação à esquerda no nó.</li>
  <li><b>Caso 2.2</b>, dupla à esquerda (RL): FB = −2 e o valor entrou na esquerda do filho direito. Primeiro rotação à direita no filho direito, depois à esquerda no nó.</li>
</ul>
<p>A rotação à direita em T (a à esquerda é o espelho):</p>
<pre>${ROT_DESENHO}</pre>
<p>Para não recalcular alturas toda hora, o ${c('TpNó')} daqui tem o campo ${c('alt')}, a altura da subárvore do nó (folha: 0). ${c('Alt(T)')} (−1 para nil) e ${c('AtualizaAlt(T)')} já estão prontas; assim FB = ${c('Alt(T^.esq) - Alt(T^.dir)')}. (Os slides podem guardar o FB no nó em vez da altura: a ideia é a mesma.) Escreva:</p>
<ul>
  <li>${c('RotacaoDireita(T)')} e ${c('RotacaoEsquerda(T)')}: fazem a rotação, atualizam ${c('alt')} dos dois nós que mudaram (o que desceu primeiro) e fazem T apontar para a nova raiz. Como T é passado por referência, ${c('RotacaoDireita(T^.esq)')} conserta o ponteiro do pai.</li>
  <li>${c('InsereAVL(T, x)')}: insere como a ${c('InsereABB')} e, na volta da recursão, confere o FB do nó, faz a rotação certa e atualiza ${c('T^.alt')}. Antes de cada rotação, descreva-a com ${c("escreva('Caso 1.1 em', T^.info)")} (ou 1.2, 2.1, 2.2), com o info do nó desbalanceado: é a resposta da prova, e os testes conferem.</li>
</ul>
<p>As sequências (1) a (4) da p. 158 têm, respectivamente, 3, 4, 5 e 6 rotações. Faça no papel antes e confira com a saída do programa, que escreve a árvore depois de cada inserção.</p>`,
      codigo: TPAVL + ALT_AVL + `
RotacaoDireita(T);                { Caso 1.1: o filho esquerdo sobe }
   B ← T^.esq;                    { complete }

RotacaoEsquerda(T);               { Caso 2.1: o filho direito sobe }
   B ← T^.dir;                    { complete }

InsereAVL(T, x);
   { por enquanto é só a inserção da ABB: falta balancear na volta da recursão }
   se T = nil
   então  novo(T);
          T^.info ← x;
          T^.esq ← nil;
          T^.dir ← nil;
   senão  se x < T^.info
          então  InsereAVL(T^.esq, x)
          senão  se x > T^.info
                 então  InsereAVL(T^.dir, x);
   AtualizaAlt(T);

S ← CriaVetor(15, 6, 2, 8, 20, 16, 7, 4, 10, 5)      { sequência (1) }
T ← nil
para p ← 0 até 9 faça
   InsereAVL(T, S[p])
   escreva('inseri', S[p], ':', T)
escreva('altura:', Alt(T))
`,
      exige: ['RotacaoDireita(T)', 'RotacaoEsquerda(T)', 'InsereAVL(T, x)'],
      testes: [
        { nome: 'RotacaoDireita e RotacaoEsquerda', f: t => {
          const casos = [
            ['RotacaoDireita(T)', [30, [20, 10, null], null], [20, 10, 30]],
            ['RotacaoDireita(T)', [50, [30, [20, 10, null], 40], 60], [30, [20, 10, null], [50, 40, 60]]],
            ['RotacaoEsquerda(T)', [10, null, [20, null, 30]], [20, 10, 30]],
            ['RotacaoEsquerda(T)', [20, 10, [40, 30, [50, null, 60]]], [40, [20, 10, 30], [50, null, 60]]],
          ];
          for (const [cmd, a, esp] of casos) {
            const desc = `com T = ${fmtA(a)}`;
            t.def('T', arvAVL(t, a));
            t.zera();
            caso(desc, () => t.exec(cmd));
            caso(desc, () => confereArv(t, 'T', esp, `depois de ${cmd}, T`));
            confereAlt(t, 'T', `${desc}, depois de ${cmd}`);
            t.ok(t.novos() === 0 && t.liberados() === 0, `${desc}: a rotação só troca ponteiros; não deveria usar novo nem dispose`);
          }
        } },
        { nome: 'rotação de uma subárvore (o ponteiro do pai muda)', f: t => {
          const casos = [
            ['RotacaoEsquerda(T^.esq)', [50, [30, null, [40, null, 45]], [70, 60, [80, null, 90]]], [50, [40, 30, 45], [70, 60, [80, null, 90]]]],
            ['RotacaoDireita(T^.dir)', [50, [20, [10, 5, null], 30], [70, [60, 55, null], null]], [50, [20, [10, 5, null], 30], [60, 55, 70]]],
          ];
          for (const [cmd, a, esp] of casos) {
            const desc = `com T = ${fmtA(a)}`;
            t.def('T', arvAVL(t, a));
            caso(desc, () => t.exec(cmd));
            caso(desc, () => confereArv(t, 'T', esp, `depois de ${cmd}, T (a rotação tem que terminar fazendo o parâmetro apontar para a nova raiz)`));
            confereAlt(t, 'T', `${desc}, depois de ${cmd}`);
          }
        } },
        { nome: 'InsereAVL: árvore vazia, dois níveis e valor repetido', f: t => {
          t.def('T', null);
          t.exec('InsereAVL(T, 7)');
          confereArv(t, 'T', 7, 'depois de InsereAVL(T, 7) com T = nil, T');
          confereAlt(t, 'T', 'depois de InsereAVL(T, 7) com T = nil');
          t.exec('InsereAVL(T, 3)');
          t.exec('InsereAVL(T, 9)');
          confereArv(t, 'T', [7, 3, 9], 'depois de inserir 7, 3 e 9, T');
          confereAlt(t, 'T', 'depois de inserir 7, 3 e 9');
          t.zera();
          t.exec('InsereAVL(T, 3)');
          confereArv(t, 'T', [7, 3, 9], 'inserir um valor que já está (3) não deveria mudar a árvore; T');
          t.ok(t.novos() === 0, 'inserir um valor que já está (3) não deveria criar nó');
        } },
        { nome: 'InsereAVL: sequências (1) e (2) da p. 158', f: t => { insereSeqAVL(t, 0); insereSeqAVL(t, 1); } },
        { nome: 'InsereAVL: sequências (3) e (4) da p. 158', f: t => { insereSeqAVL(t, 2); insereSeqAVL(t, 3); } },
        { nome: 'as rotações descritas (3, 4, 5 e 6 por sequência)', f: t => { for (const i of [0, 1, 2, 3]) insereSeqAVL(t, i, true); } },
      ],
      dicas: [
        `RotacaoDireita: ${c('B ← T^.esq')}; a subárvore direita de B vira a esquerda de T (${c('T^.esq ← B^.dir')}); T vira o filho direito de B (${c('B^.dir ← T')}). Atualize a altura de T e depois a de B, e por fim ${c('T ← B')}.`,
        `InsereAVL: depois de ${c('InsereAVL(T^.esq, x)')}, se ${c('Alt(T^.esq) - Alt(T^.dir) = 2')}, o caso é 1.1 se ${c('x < T^.esq^.info')} (entrou na esquerda do filho esquerdo) e 1.2 senão. O lado direito é o espelho, com 2.1 e 2.2. No fim, ${c('AtualizaAlt(T)')}.`,
        `Caso 1.2 (dupla à direita) são duas simples: ${c('RotacaoEsquerda(T^.esq)')} e depois ${c('RotacaoDireita(T)')}. Na sequência (1): inserindo o 2, o 15 fica com FB = 2 e o 2 entrou à esquerda do 6: Caso 1.1 em 15.`,
      ],
      solucao: TPAVL + ALT_AVL + ROT_AVL + `
InsereAVL(T, x);
   se T = nil
   então  novo(T);
          T^.info ← x;
          T^.esq ← nil;
          T^.dir ← nil;
   senão  se x < T^.info
          então  InsereAVL(T^.esq, x);
                 se Alt(T^.esq) - Alt(T^.dir) = 2
                 então  se x < T^.esq^.info
                        então  escreva('Caso 1.1 em', T^.info);     { simples à direita (LL) }
                               RotacaoDireita(T);
                        senão  escreva('Caso 1.2 em', T^.info);     { dupla à direita (LR) }
                               RotacaoEsquerda(T^.esq);
                               RotacaoDireita(T);
          senão  se x > T^.info
                 então  InsereAVL(T^.dir, x);
                        se Alt(T^.dir) - Alt(T^.esq) = 2
                        então  se x > T^.dir^.info
                               então  escreva('Caso 2.1 em', T^.info);     { simples à esquerda (RR) }
                                      RotacaoEsquerda(T);
                               senão  escreva('Caso 2.2 em', T^.info);     { dupla à esquerda (RL) }
                                      RotacaoDireita(T^.dir);
                                      RotacaoEsquerda(T);
   AtualizaAlt(T);

{ (1) Caso 1.1 em 15 (ins. 2); 2.1 em 6 (ins. 16); 2.1 em 2 (ins. 5)
      pré-ordem 15 6 4 2 5 8 7 10 20 16, altura 3
  (2) Caso 1.1 em 35 (ins. 5); 2.1 em 35 (ins. 52); 2.1 em 28 (ins. 77); 2.1 em 52 (ins. 78)
      pré-ordem 39 28 5 2 15 35 77 52 42 78, altura 3
  (3) Caso 2.2 em 10 (ins. 11); 1.2 em 16 (ins. 13); 2.1 em 16 (ins. 29); 2.1 em 16 (ins. 25); 1.2 em 27 (ins. 24)
      pré-ordem 14 11 10 13 25 23 16 24 27 29, altura 3
  (4) Caso 1.1 em 10, 8, 9, 6, 4 e 5 (ins. 8, 6, 5, 4, 2 e 1)
      pré-ordem 7 3 2 1 5 4 6 9 8 10, altura 3 }
`,
    },
    {
      id: 'avlrem', tipo: 'exercicio', tit: 'AVL: remoção do 98',
      fonte: 'Slides 03 · p. 160', prova: true,
      enunciado: 'Considere a árvore AVL abaixo. Escreva a árvore AVL resultante da remoção do 98.',
      html: `
<p>A árvore da p. 160, desenhada deitada (a raiz à esquerda, a subárvore direita em cima):</p>
<pre>${deitada(T160).join('\n')}</pre>
<p>Remover numa AVL é remover como na ABB (folha, um filho, ou dois filhos trocando pelo sucessor) e, na volta da recursão, em <b>cada</b> nó do caminho até a raiz: atualizar a altura e, se |FB| = 2, rodar. Diferenças em relação à inserção:</p>
<ul>
  <li>O caso sai das alturas do filho do lado mais alto, não do valor removido: com FB = 2, é o Caso 1.1 (simples à direita) se ${c('Alt(T^.esq^.esq) >= Alt(T^.esq^.dir)')}, e o Caso 1.2 (dupla à direita) senão. Com FB = −2, o espelho: 2.1 ou 2.2.</li>
  <li>Uma rotação pode diminuir a altura da subárvore, e aí o desequilíbrio sobe: a remoção pode precisar de várias rotações. Na p. 160, tirar o 98 desequilibra o 93; consertado o 93, desequilibra o 84; depois, a raiz 63.</li>
</ul>
<p>Escreva ${c('RemoveAVL(T, x)')}, liberando o nó com ${c('dispose')} e, antes de cada rotação, descrevendo-a com ${c("escreva('Caso 1.1 em', T^.info)")}, como no exercício anterior. O TpNó, ${c('Alt')} e ${c('AtualizaAlt')} são os mesmos; copie as suas ${c('RotacaoDireita')} e ${c('RotacaoEsquerda')} do exercício anterior. O programa já monta a árvore da figura. Os testes usam a p. 160 e removem cada valor das AVLs da p. 159.</p>`,
      codigo: TPAVL + ALT_AVL + `
RotacaoDireita(T);
   { copie aqui a sua, do exercício anterior }
   B ← T^.esq;

RotacaoEsquerda(T);
   { copie aqui a sua, do exercício anterior }
   B ← T^.dir;

RemoveAVL(T, x);
   { complete: remova como na ABB e, na volta da recursão, atualize a altura e balanceie }
   se T <> nil
   então  se x < T^.info
          então  RemoveAVL(T^.esq, x)
          senão  se x > T^.info
                 então  RemoveAVL(T^.dir, x)
                 senão  escreva('achei o', x, ': falta remover')
` + MONTA_T160 + `escreva(T)
RemoveAVL(T, 98)
escreva(T)
`,
      exige: ['RotacaoDireita(T)', 'RotacaoEsquerda(T)', 'RemoveAVL(T, x)'],
      testes: [
        { nome: 'a remoção do 98 da p. 160', f: t => { removeAVL(t, T160, 98, 'RemoveAVL(T, 98) com a árvore da p. 160'); confereArv(t, 'T', T160R, 'depois de RemoveAVL(T, 98), T', true); } },
        { nome: 'as rotações descritas (p. 160: Caso 1.1 em 93, em 84 e em 63)', f: t => {
          const r = removeAVL(t, T160, 98, 'com a árvore da p. 160');
          confereCasos(t, r.saida, r.log, 'com a árvore da p. 160', 'RemoveAVL(T, 98)');
          const pequenas = [
            [[20, [10, 5, null], 30], 30], [[20, [10, null, 15], 30], 30],
            [[20, 10, [30, 25, 40]], 10], [[20, 10, [30, 25, null]], 10],
          ];
          for (const [a, x] of pequenas) {
            const desc = `com T = ${fmtA(a)}`;
            const s = removeAVL(t, a, x, desc);
            confereCasos(t, s.saida, s.log, desc, `RemoveAVL(T, ${x})`);
          }
        } },
        { nome: 'os quatro casos de rotação em árvores pequenas', f: t => {
          for (const [a, x, cs] of [[[20, [10, 5, null], 30], 30, '1.1'], [[20, [10, null, 15], 30], 30, '1.2'], [[20, 10, [30, 25, 40]], 10, '2.1'], [[20, 10, [30, 25, null]], 10, '2.2']]) {
            removeAVL(t, a, x, `RemoveAVL(T, ${x}) com T = ${fmtA(a)} (Caso ${cs})`);
          }
        } },
        { nome: 'remover cada valor das AVLs (1) e (2) da p. 159', f: t => {
          for (const i of [0, 1]) for (const x of preJS(AVL159[i])) removeAVL(t, AVL159[i], x, `RemoveAVL(T, ${x}) com T = ${fmtA(AVL159[i])}`);
        } },
        { nome: 'remover cada valor das AVLs (3) e (4) da p. 159', f: t => {
          for (const i of [2, 3]) for (const x of preJS(AVL159[i])) removeAVL(t, AVL159[i], x, `RemoveAVL(T, ${x}) com T = ${fmtA(AVL159[i])}`);
        } },
        { nome: 'valor ausente, árvore vazia e árvore de um nó', f: t => {
          removeAVL(t, AVL159[0], 99, `RemoveAVL(T, 99) com T = ${fmtA(AVL159[0])} (o 99 não está)`);
          removeAVL(t, null, 5, 'RemoveAVL(T, 5) com T = nil');
          removeAVL(t, 7, 7, 'RemoveAVL(T, 7) com T = 7 (um nó só)');
        } },
      ],
      dicas: [
        `A descida e os casos 1, 2 e 3 são os da ${c('RemoveABB')}. O que muda é o fim: depois do ${c('se')} que acha e remove o nó, se ainda ${c('T <> nil')}, atualize ${c('T^.alt')} e balanceie T. Como isso roda em cada chamada da recursão, vale para todo o caminho até a raiz.`,
        `Faça uma auxiliar ${c('Balanceia(T)')}: ${c('AtualizaAlt(T)')}; se ${c('Alt(T^.esq) - Alt(T^.dir) = 2')}, escolha o caso pelas alturas dos filhos de ${c('T^.esq')}; se ${c('Alt(T^.dir) - Alt(T^.esq) = 2')}, pelos de ${c('T^.dir')}.`,
        `No papel, para a p. 160: sem o 98, o 93 fica com FB = 2 e o filho 90 tem FB = 1: Caso 1.1 em 93 (o 90 sobe). Isso diminui a altura da subárvore e o 84 fica com FB = 2: Caso 1.1 em 84. Depois, a raiz 63 fica com FB = 2: Caso 1.1 em 63, e o 40 vira a raiz.`,
      ],
      solucao: TPAVL + ALT_AVL + ROT_AVL + `
Balanceia(T);                     { T <> nil: acerta a altura e, se |FB| = 2, roda }
   AtualizaAlt(T);
   se Alt(T^.esq) - Alt(T^.dir) = 2
   então  se Alt(T^.esq^.esq) >= Alt(T^.esq^.dir)
          então  escreva('Caso 1.1 em', T^.info);     { simples à direita }
                 RotacaoDireita(T);
          senão  escreva('Caso 1.2 em', T^.info);     { dupla à direita }
                 RotacaoEsquerda(T^.esq);
                 RotacaoDireita(T);
   senão  se Alt(T^.dir) - Alt(T^.esq) = 2
          então  se Alt(T^.dir^.dir) >= Alt(T^.dir^.esq)
                 então  escreva('Caso 2.1 em', T^.info);     { simples à esquerda }
                        RotacaoEsquerda(T);
                 senão  escreva('Caso 2.2 em', T^.info);     { dupla à esquerda }
                        RotacaoDireita(T^.dir);
                        RotacaoEsquerda(T);

RemoveAVL(T, x);
   se T <> nil
   então  se x < T^.info
          então  RemoveAVL(T^.esq, x)
          senão  se x > T^.info
                 então  RemoveAVL(T^.dir, x)
                 senão  se (T^.esq = nil) OU (T^.dir = nil)
                        então  Q ← T;                          { casos 1 e 2 }
                               se T^.esq = nil
                               então  T ← T^.dir
                               senão  T ← T^.esq;
                               dispose(Q);
                        senão  P ← T^.dir;                     { caso 3: sucessor }
                               enquanto P^.esq <> nil
                               faça   P ← P^.esq;
                               y ← P^.info;
                               T^.info ← y;
                               RemoveAVL(T^.dir, y);
          se T <> nil                                          { na volta: altura e balanceamento }
          então  Balanceia(T);
` + MONTA_T160 + `escreva(T)
RemoveAVL(T, 98)
escreva(T)

{ resultado (pré-ordem): 40 32 21 12 9 5 20 28 26 37 36 34 39 63 52 46 45 42 50 61 58 73 68 67 65 70 84 78 75 90 86 93
  rotações: Caso 1.1 em 93, Caso 1.1 em 84, Caso 1.1 em 63 }
`,
    },
    {
      id: 'iterativo', tipo: 'exercicio', tit: 'Percursos iterativos com pilha',
      fonte: 'Slides 03 · p. 154', prova: true,
      bib: ['pilha'],
      enunciado: 'Descreva a execução dos passeios in-ordem, pré-ordem e pós-ordem de modo iterativo, usando uma pilha para gerenciar os passeios.',
      html: `
<p>Escreva ${c('PreOrdemIt(T)')}, ${c('EmOrdemIt(T)')} e ${c('PosOrdemIt(T)')}: escrevem os nós na mesma ordem de PreOrdem, EmOrdem e PosOrdem, mas <b>sem recursão</b>. Quem guarda "o que falta visitar" é uma pilha da biblioteca ${c('pilha')} (InicializaPilha, Empilha, Desempilha, PilhaVazia, ElementoDoTopo), com <b>ponteiros para os nós</b> da árvore: ${c('Empilha(S, N^.esq)')} empilha o ponteiro, e ${c('Desempilha(S, N)')} devolve um ponteiro em N.</p>
<p>Os testes usam as árvores das p. 155 a 157 e conferem que a pilha foi usada. Na prova, "descreva a execução" é mostrar a pilha passo a passo: rode no ⏭ Passo a passo e acompanhe a aba Memória.</p>`,
      codigo: `
PreOrdemIt(T);
   se T <> nil
   então  escreva(T^.info)      { complete sem recursão, com uma pilha de ponteiros }

EmOrdemIt(T);
   se T <> nil
   então  escreva(T^.info)

PosOrdemIt(T);
   se T <> nil
   então  escreva(T^.info)
` + NO_AUX + ARV155 + `escreva('pré-ordem:')
PreOrdemIt(T)
escreva('in-ordem:')
EmOrdemIt(T)
escreva('pós-ordem:')
PosOrdemIt(T)
`,
      exige: ['PreOrdemIt(T)', 'EmOrdemIt(T)', 'PosOrdemIt(T)'],
      testes: [
        { nome: 'pré-ordem com pilha nas árvores das p. 155 a 157', f: t => {
          semRecursaoComPilha(t, 'PreOrdemIt');
          percorre(t, 'PreOrdemIt', preJS);
        } },
        { nome: 'in-ordem com pilha nas árvores das p. 155 a 157', f: t => {
          semRecursaoComPilha(t, 'EmOrdemIt');
          percorre(t, 'EmOrdemIt', inJS);
        } },
        { nome: 'pós-ordem com pilha nas árvores das p. 155 a 157', f: t => {
          semRecursaoComPilha(t, 'PosOrdemIt');
          percorre(t, 'PosOrdemIt', posJS);
        } },
        { nome: 'árvore vazia e árvore de um nó só', f: t => vaziaEUmNo(t, ['PreOrdemIt', 'EmOrdemIt', 'PosOrdemIt']) },
      ],
      dicas: [
        `Pré-ordem: empilhe a raiz (se existir). Enquanto a pilha não estiver vazia: desempilhe um nó, escreva-o e empilhe os filhos que existirem. Qual filho entra primeiro, se o esquerdo tem que sair antes?`,
        `In-ordem: ande com um ponteiro N a partir de T. Enquanto ${c('N <> nil')}, empilhe N e desça para a esquerda; quando N for nil, desempilhe em N, escreva e vá para a direita (${c('N ← N^.dir')}). Repita enquanto ${c('(N <> nil) OU NÃO PilhaVazia(S)')}.`,
        `Pós-ordem com duas pilhas: faça uma "pré-ordem ao contrário" (raiz, direita, esquerda) que, em vez de escrever, empilha cada nó visitado numa segunda pilha. No fim, desempilhe a segunda pilha escrevendo os nós.`,
      ],
      solucao: `
PreOrdemIt(T);
   InicializaPilha(S);
   se T <> nil
   então  Empilha(S, T);
   enquanto NÃO PilhaVazia(S)
   faça   Desempilha(S, N);
          escreva(N^.info);
          se N^.dir <> nil                { o direito entra antes para sair depois }
          então  Empilha(S, N^.dir);
          se N^.esq <> nil
          então  Empilha(S, N^.esq);

EmOrdemIt(T);
   InicializaPilha(S);
   N ← T;
   enquanto (N <> nil) OU NÃO PilhaVazia(S)
   faça   se N <> nil
          então  Empilha(S, N);           { desce pela esquerda, guardando o caminho }
                 N ← N^.esq;
          senão  Desempilha(S, N);
                 escreva(N^.info);
                 N ← N^.dir;

PosOrdemIt(T);
   InicializaPilha(S1);
   InicializaPilha(S2);
   se T <> nil
   então  Empilha(S1, T);
   enquanto NÃO PilhaVazia(S1)            { raiz, direita, esquerda, guardando em S2 }
   faça   Desempilha(S1, N);
          Empilha(S2, N);
          se N^.esq <> nil
          então  Empilha(S1, N^.esq);
          se N^.dir <> nil
          então  Empilha(S1, N^.dir);
   enquanto NÃO PilhaVazia(S2)            { S2 devolve na ordem inversa: a pós-ordem }
   faça   Desempilha(S2, N);
          escreva(N^.info);
`,
    },
    {
      id: 'abbvetor', tipo: 'exercicio', tit: 'ABB em vetor (TpNóVetor)',
      fonte: 'Slides 03 · p. 149–150', prova: true,
      enunciado: 'Com a representação estática T: vetor[0..TamMax] de TpNóVetor (info, esq, dir: inteiro), implemente uma ABB com busca, inserção, remoção, mínimo e máximo, e os passeios in-ordem, pré-ordem e pós-ordem.',
      html: `
<p>Sem ponteiros: cada nó ocupa uma posição de um vetor, e ${c('esq')} e ${c('dir')} guardam a <b>posição</b> do filho (${c('-1')} faz o papel do nil). O registro ${c('TpABBVetor')}, já declarado, junta o vetor ${c('Nó')}, a posição da raiz ${c('Raiz')} e ${c('Livre')}, o começo da <b>lista de posições livres</b>.</p>
<p>A lista de livres faz o papel do ${c('novo')} e do ${c('dispose')}: as posições livres ficam encadeadas pelo próprio campo ${c('esq')} (${c('A.Livre')} é a primeira, ${c('A.Nó[A.Livre].esq')} a segunda, e assim por diante, até −1). ${c('InicializaABBVet(A)')}, já pronta, encadeia 0 → 1 → … → 9 → −1. Um contador de posições usadas não bastaria: depois de uma remoção, a posição liberada nunca seria reaproveitada, e a inserção diria "cheio" com posições livres. Implemente:</p>
<ul>
  <li>${c('InsereABBVet(A, x)')}: tira a <b>primeira</b> posição da lista de livres (${c('p ← A.Livre')}, e ${c('A.Livre')} passa a ser ${c('A.Nó[p].esq')}), põe o nó novo nela e o liga ao pai certo. Sem remoções, as posições são ocupadas em ordem: 0, 1, 2, … Se x já está na árvore, ou se não há posição livre (${c('A.Livre = -1')}), não faz nada.</li>
  <li>${c('BuscaABBVet(A, x)')}: devolve a posição de x no vetor, ou −1.</li>
  <li>${c('RemoveABBVet(A, x)')}: os três casos da ${c('RemoveABB')}, com índices (no de dois filhos, copie o info do sucessor ou do antecessor e remova esse nó). A posição que sai da árvore volta para o <b>início</b> da lista de livres: ${c('A.Nó[q].esq ← A.Livre')} e ${c('A.Livre ← q')}. Se x não está, nada muda.</li>
  <li>${c('EmOrdemVet(A, r)')}: escreve em in-ordem os valores da subárvore cuja raiz está na posição r; chame com ${c('EmOrdemVet(A, A.Raiz)')}. Ela não pode mudar A.</li>
</ul>
<p>Não mude os tipos nem ${c('TamMax = 9')}: os testes contam com 10 posições. A passagem por referência ajuda na remoção: ${c('RemoveVet(A, A.Nó[r].esq, x)')} passa o próprio campo esq, como ${c('RemoveABB(T^.esq, x)')} fazia com o ponteiro. Depois, treine o resto do enunciado (mínimo, máximo, pré e pós-ordem): é a ABB com ponteiros trocando ${c('P^.esq')} por ${c('A.Nó[p].esq')} e ${c('nil')} por −1.</p>`,
      codigo: TABVET + `
InsereABBVet(A, x);
   { por enquanto só funciona com a árvore vazia: complete }
   se A.Raiz = -1
   então  p ← A.Livre;                    { tira a primeira posição livre }
          A.Livre ← A.Nó[p].esq;
          A.Nó[p].info ← x;
          A.Nó[p].esq ← -1;
          A.Nó[p].dir ← -1;
          A.Raiz ← p;

BuscaABBVet(A, x);
   { devolva a posição de x no vetor, ou -1 }
   BuscaABBVet ← -1;

RemoveABBVet(A, x);
   { remova x (se estiver) e devolva a posição dele para o início da lista de livres }
   r ← BuscaABBVet(A, x);

EmOrdemVet(A, r);
   se r <> -1
   então  escreva(A.Nó[r].info)    { complete: esquerda, raiz, direita }

A : TpABBVetor
InicializaABBVet(A)
InsereABBVet(A, 15); InsereABBVet(A, 6); InsereABBVet(A, 2); InsereABBVet(A, 8); InsereABBVet(A, 20)
escreva('raiz:', A.Raiz, '  primeira livre:', A.Livre)
escreva(A.Nó)
EmOrdemVet(A, A.Raiz)
escreva('posição do 8:', BuscaABBVet(A, 8))
RemoveABBVet(A, 6)
escreva('depois de remover o 6: raiz', A.Raiz, '  primeira livre:', A.Livre)
EmOrdemVet(A, A.Raiz)
`,
      exige: ['InicializaABBVet(A)', 'InsereABBVet(A, x)', 'BuscaABBVet(A, x)', 'RemoveABBVet(A, x)', 'EmOrdemVet(A, r)'],
      testes: [
        { nome: 'inicializa e insere o primeiro e o segundo', f: t => {
          iniciaVet(t);
          confereVet(t, vetNovo(), 'depois de InicializaABBVet(A)');
          insereVet(t, [15], 'InsereABBVet(A, 15) na árvore vazia');
          confereVet(t, vetDe([15]), 'depois de inserir 15 na árvore vazia');
          insereVet(t, [6], 'InsereABBVet(A, 6)');
          confereVet(t, vetDe([15, 6]), 'depois de inserir 15 e 6');
        } },
        { nome: 'sequência (1) da p. 158: posições, esq e dir', f: t => {
          iniciaVet(t);
          insereVet(t, SEQ158[0], 'inserindo a sequência (1) da p. 158');
          confereVet(t, vetDe(SEQ158[0]), `depois de inserir ${SEQ158[0].join(', ')}`);
        } },
        { nome: 'EmOrdemVet escreve em ordem crescente e não muda A', f: t => {
          iniciaVet(t);
          escreveSeq(t, 'EmOrdemVet(A, A.Raiz)', [], 'com a árvore vazia');
          for (const i of [1, 3]) {
            iniciaVet(t);
            insereVet(t, SEQ158[i], `inserindo ${SEQ158[i].join(', ')}`);
            escreveSeq(t, 'EmOrdemVet(A, A.Raiz)', [...SEQ158[i]].sort((a, b) => a - b), `depois de inserir ${SEQ158[i].join(', ')}`);
            confereVet(t, vetDe(SEQ158[i]), 'depois de EmOrdemVet(A, A.Raiz), A não pode mudar (ande com chamadas recursivas, não alterando o parâmetro r)');
          }
          iniciaVet(t);
          insereVet(t, SEQ158[0], 'inserindo a sequência (1) da p. 158');
          escreveSeq(t, 'EmOrdemVet(A, A.Nó[A.Raiz].esq)', [2, 4, 5, 6, 7, 8, 10], 'com a sequência (1) da p. 158, a subárvore esquerda da raiz');
          confereVet(t, vetDe(SEQ158[0]), 'depois de EmOrdemVet(A, A.Nó[A.Raiz].esq), A não pode mudar');
        } },
        { nome: 'BuscaABBVet', f: t => {
          iniciaVet(t);
          vale(t, 'BuscaABBVet(A, 5)', -1, 'com a árvore vazia');
          insereVet(t, SEQ158[0], 'inserindo a sequência (1) da p. 158');
          const esp = vetDe(SEQ158[0]);
          for (const i of posArv(esp)) vale(t, `BuscaABBVet(A, ${esp.nos[i].info})`, i, `depois de inserir ${SEQ158[0].join(', ')} (o ${esp.nos[i].info} está na posição ${i})`);
          for (const x of [1, 9, 99]) vale(t, `BuscaABBVet(A, ${x})`, -1, `depois de inserir ${SEQ158[0].join(', ')} (o ${x} não está)`);
        } },
        { nome: 'valor repetido e vetor cheio', f: t => {
          iniciaVet(t);
          const ini = SEQ158[0].slice(0, 5);
          insereVet(t, [...ini, 6, 15], `inserindo ${ini.join(', ')} e depois os repetidos 6 e 15`);
          confereVet(t, vetDe(ini), `valores repetidos não entram: depois de inserir ${ini.join(', ')} e de novo 6 e 15`);
          iniciaVet(t);
          insereVet(t, SEQ158[0], 'inserindo a sequência (1) da p. 158');
          insereVet(t, [99, 1], 'com o vetor cheio (10 nós), InsereABBVet(A, 99) e InsereABBVet(A, 1) não deveriam fazer nada');
          confereVet(t, vetDe(SEQ158[0]), 'com o vetor cheio (10 nós), depois de tentar inserir 99 e 1');
          vale(t, 'BuscaABBVet(A, 99)', -1, 'com o vetor cheio, o 99 não pode ter entrado');
        } },
        { nome: 'RemoveABBVet: folha, um filho, dois filhos e a raiz', f: t => {
          const desc = 'com a ABB da sequência (1) da p. 158';
          for (const x of [7, 5, 2, 20, 6, 15]) passosVet(t, SEQ158[0], [['R', x]], desc);
          passosVet(t, SEQ158[0], [['R', 99]], `${desc} (o 99 não está)`);
          passosVet(t, [16, 27, 10, 14, 11, 13, 29, 23, 25, 24], [['R', 16]], 'com a ABB da sequência (3) da p. 158 (o sucessor 23 e o antecessor 14 da raiz têm filho)');
          passosVet(t, [5], [['R', 5]], 'com a árvore de um nó só (5)');
          passosVet(t, [], [['R', 5]], 'com a árvore vazia');
        } },
        { nome: 'RemoveABBVet: a posição liberada é reaproveitada', f: t => {
          passosVet(t, SEQ158[0], [['I', 99], ['R', 7], ['I', 99], ['R', 15], ['I', 1], ['R', 6], ['R', 2], ['I', 3], ['I', 9], ['I', 12]],
            'com o vetor cheio (sequência (1) da p. 158)');
        } },
      ],
      dicas: [
        `Busca: é a busca da ABB com índices. Comece com ${c('r ← A.Raiz')} e ande com ${c('r ← A.Nó[r].esq')} ou ${c('r ← A.Nó[r].dir')} enquanto ${c('(r <> -1) E (A.Nó[r].info <> x)')}.`,
        `Insere: só insira se ${c('A.Livre <> -1')} e x não estiver na árvore. Tire a posição da lista (${c('p ← A.Livre')}; ${c('A.Livre ← A.Nó[p].esq')}), preencha info, esq = −1 e dir = −1. Depois desça da raiz lembrando o último nó visitado (o pai) até cair em −1, e faça ${c('A.Nó[pai].esq ← p')} ou ${c('A.Nó[pai].dir ← p')} (ou ${c('A.Raiz ← p')} se a árvore estava vazia).`,
        `Remove: escreva uma auxiliar recursiva ${c('RemoveVet(A, r, x)')}, em que r é o campo que aponta para o nó (${c('A.Raiz')}, ${c('A.Nó[pai].esq')} ou ${c('A.Nó[pai].dir')}), passado por referência, e chame ${c('RemoveVet(A, A.Raiz, x)')}. Com um filho ou nenhum: ${c('q ← r')}, r passa a ser o filho que existe (ou −1) e q volta para a lista (${c('A.Nó[q].esq ← A.Livre; A.Livre ← q')}). Com dois: copie o info do menor da direita e remova esse valor da direita. EmOrdemVet é o EmOrdem de sempre, com ${c('A.Nó[r].esq')} e ${c('A.Nó[r].dir')}.`,
      ],
      solucao: TABVET + `
BuscaABBVet(A, x);
   r ← A.Raiz;
   enquanto (r <> -1) E (A.Nó[r].info <> x)
   faça   se x < A.Nó[r].info
          então  r ← A.Nó[r].esq
          senão  r ← A.Nó[r].dir;
   BuscaABBVet ← r;

InsereABBVet(A, x);
   se (A.Livre <> -1) E (BuscaABBVet(A, x) = -1)
   então  p ← A.Livre;                    { tira a primeira posição livre }
          A.Livre ← A.Nó[p].esq;
          A.Nó[p].info ← x;
          A.Nó[p].esq ← -1;
          A.Nó[p].dir ← -1;
          se A.Raiz = -1
          então  A.Raiz ← p
          senão  r ← A.Raiz;
                 repita pai ← r;
                        se x < A.Nó[r].info
                        então  r ← A.Nó[r].esq
                        senão  r ← A.Nó[r].dir;
                 até r = -1;
                 se x < A.Nó[pai].info
                 então  A.Nó[pai].esq ← p
                 senão  A.Nó[pai].dir ← p;

RemoveVet(A, r, x);                       { r: A.Raiz ou o esq/dir do pai, por referência }
   se r <> -1
   então  se x < A.Nó[r].info
          então  RemoveVet(A, A.Nó[r].esq, x)
          senão  se x > A.Nó[r].info
                 então  RemoveVet(A, A.Nó[r].dir, x)
                 senão  se (A.Nó[r].esq = -1) OU (A.Nó[r].dir = -1)
                        então  q ← r;                          { casos 1 e 2 }
                               se A.Nó[r].esq = -1
                               então  r ← A.Nó[r].dir
                               senão  r ← A.Nó[r].esq;
                               A.Nó[q].esq ← A.Livre;          { a posição q volta para a lista }
                               A.Nó[q].dir ← -1;
                               A.Livre ← q;
                        senão  s ← A.Nó[r].dir;                { caso 3: sucessor }
                               enquanto A.Nó[s].esq <> -1
                               faça   s ← A.Nó[s].esq;
                               y ← A.Nó[s].info;
                               A.Nó[r].info ← y;
                               RemoveVet(A, A.Nó[r].dir, y);

RemoveABBVet(A, x);
   RemoveVet(A, A.Raiz, x);

EmOrdemVet(A, r);
   se r <> -1
   então  EmOrdemVet(A, A.Nó[r].esq);
          escreva(A.Nó[r].info);
          EmOrdemVet(A, A.Nó[r].dir);
`,
    },
  ],
});

/* =====================================================================
   MÓDULO 6: hashing (Slides 04)
   ===================================================================== */
L.modulo({
  id: 'M6', ordem: 6, tit: 'Hashing',
  itens: [
    {
      id: 'hash', tipo: 'licao', tit: 'Tabelas hash',
      fonte: 'Slides 04',
      html: `
<p>Uma <b>tabela hash</b> guarda as chaves num vetor ${c('T[0..m-1]')} e usa uma <b>função hash</b> ${c('h(k)')} para calcular direto a posição da chave k, sem percorrer nada. Quando duas chaves diferentes caem na mesma posição (${c('h(k1) = h(k2)')}) há uma <b>colisão</b>. Como existem muito mais chaves possíveis que posições, colisões sempre acontecem; os métodos diferem no jeito de tratá-las.</p>
<h3>Funções hash</h3>
<ul>
  <li><b>Divisão</b> (p. 78): ${c('h(k) = k mod m')}. Prefira m primo e longe de potências de 2 e de 10: com m = 10000, h(k) seria só os 4 últimos dígitos de k.</li>
  <li><b>Multiplicação</b> (p. 79): ${c('h(k) = ⌊m · (k·A mod 1)⌋')}, com 0 &lt; A &lt; 1 (Knuth sugere A = (√5 − 1)/2 ≈ 0,618). ${c('k·A mod 1')} é a parte fracionária de k·A. Aqui m pode ser potência de 2 ou de 10.</li>
</ul>
<p>Neste ambiente o ${c('mod')} só aceita inteiros: a parte fracionária de um real x é ${c('x - piso(x)')} (ou ${c('resto(x, 1)')}), e ⌊ ⌋ é ${c('piso')}.</p>
<h3>Encadeamento</h3>
<p>${c('T[j]')} é o começo de uma lista ligada com as chaves que caem em j (${c('nil')} = lista vazia). Inserir é pôr o nó novo no <b>início</b> da lista ${c('T[h(k)]')}, em tempo constante; buscar é percorrer só essa lista. Com n chaves, o <b>fator de carga</b> ${c('α = n/m')} é o tamanho médio das listas, e a busca custa em média O(1 + α). Aqui α pode passar de 1.</p>
<h3>Endereçamento aberto</h3>
<p>As chaves ficam no próprio vetor, então n ≤ m e α ≤ 1. Se a posição está ocupada, tenta-se outra: a função recebe também o número da tentativa, ${c('h(k, i)')} com i = 0, 1, …, m − 1, e a sequência ${c('h(k, 0), h(k, 1), …')} deve passar por todas as posições.</p>
<ul>
  <li><b>Sondagem linear</b>: ${c("h(k, i) = (h'(k) + i) mod m")}. Simples, mas forma blocos de posições ocupadas seguidas (agrupamento primário).</li>
  <li><b>Sondagem quadrática</b>: ${c("h(k, i) = (h'(k) + c1·i + c2·i²) mod m")}. Com c1 = c2 = 1/2 e m potência de 2, passa por todas as posições. Como i + i² é sempre par, ${c('(i + i*i) div 2')} dá o mesmo que i/2 + i²/2, sem reais.</li>
  <li><b>Hash duplo</b>: ${c('h(k, i) = (h1(k) + i·h2(k)) mod m')}. O passo h2(k) depende da chave e não pode ter divisor comum com m (por exemplo, m primo e ${c("h2(k) = 1 + (k mod m')")} com m′ = m − 1 ou m − 2).</li>
</ul>
<p>O código do professor marca a célula vazia com ${c('∅')}. Nos slides a tabela guarda registros e a chave é ${c('x.chave')}; aqui, para simplificar, a tabela guarda só a chave (um inteiro), e por isso a chamada é ${c('h(x, i)')}:</p>
${cod(`
const m = 8

h(k, i);                          { sondagem linear, h'(k) = k mod m }
   h ← (k mod m + i) mod m;
` + BUSCA_PROF + INSERE_PROF + `
T : vetor[0..m-1] de inteiro
para j ← 0 até m - 1 faça T[j] ← ∅
Hash_Endereçamento_Aberto_Insere(T, 15)
Hash_Endereçamento_Aberto_Insere(T, 8)
Hash_Endereçamento_Aberto_Insere(T, 23)     { 23 mod 8 = 7: sonda 7 (15), 0 (8) e cai em 1 }
escreva(T)
escreva(Hash_Endereçamento_Aberto_Busca(T, 23), Hash_Endereçamento_Aberto_Busca(T, 31))
`)}
<p>Com α = n/m, o número esperado de sondagens (p. 92) é no máximo ${c('1/(1 − α)')} numa busca sem sucesso e ${c('(1/α)·ln(1/(1 − α))')} numa busca com sucesso. Com a tabela pela metade, cerca de 2 e 1,4; com 90% ocupada, 10 e 2,6. A tabela da p. 92 é o último exercício deste módulo.</p>
<h3>Armadilhas</h3>
<ul>
  <li>A busca só para na chave, em ${c('∅')} ou depois de m tentativas. Por isso remover não pode pôr ∅ de volta: a remoção usa ${c('DEL')} (exercício da p. 90–91).</li>
  <li>${c('i')} começa em 0: a primeira tentativa é a própria ${c("h'(k)")}.</li>
  <li>${c('mod')} com número real dá erro aqui: use ${c('piso')}, ${c('resto')} ou ${c('div')}.</li>
</ul>
<p><b>Sua vez:</b> os exercícios seguintes calculam as tabelas dos slides (p. 78 a 92).</p>`,
      codigo: `
const m = 8

h(k, i);                          { sondagem linear, h'(k) = k mod m }
   h ← (k mod m + i) mod m;
` + BUSCA_PROF + INSERE_PROF + `
T : vetor[0..m-1] de inteiro
para j ← 0 até m - 1 faça T[j] ← ∅
Hash_Endereçamento_Aberto_Insere(T, 15)
Hash_Endereçamento_Aberto_Insere(T, 8)
Hash_Endereçamento_Aberto_Insere(T, 23)     { 23 mod 8 = 7: sonda 7 (15), 0 (8) e cai em 1 }
escreva(T)
escreva(Hash_Endereçamento_Aberto_Busca(T, 23), Hash_Endereçamento_Aberto_Busca(T, 31))
`,
    },
    {
      id: 'hash-div', tipo: 'exercicio', tit: 'Métodos da divisão e da multiplicação',
      fonte: 'Slides 04 · p. 78–79', prova: true,
      enunciado: 'Considere h(k) = k mod m, com m = 10000. Calcule h(k) para as chaves 341256, 634521, 5324 e 731199. Considere agora h(k) = ⌊m · (kA mod 1)⌋, com m = 10000 e A ≈ (√5 − 1)/2 = 0,6180339887… Calcule h(k) para 341256, 634521, 5324 e 731199.',
      html: `
<p>Escreva ${c('HDivisao(k)')} (método da divisão) e ${c('HMultiplicacao(k)')} (método da multiplicação) usando as constantes ${c('m')} e ${c('A')} já declaradas. As duas devolvem um inteiro de 0 a m − 1.</p>
<p>Na multiplicação, ${c('k * A')} é um real. A parte fracionária ("mod 1") é ${c('x - piso(x)')} ou ${c('resto(x, 1)')}, porque o ${c('mod')} daqui só aceita inteiros, e ⌊ ⌋ é ${c('piso')}. Faça as contas no papel antes e confira com a saída.</p>`,
      codigo: `
const m = 10000
const A = (raiz(5) - 1) / 2       { 0,6180339887... }

HDivisao(k);
   HDivisao ← 0;

HMultiplicacao(k);
   HMultiplicacao ← 0;

escreva('chave, divisão, multiplicação:')
escreva(341256, HDivisao(341256), HMultiplicacao(341256))
escreva(634521, HDivisao(634521), HMultiplicacao(634521))
escreva(5324, HDivisao(5324), HMultiplicacao(5324))
escreva(731199, HDivisao(731199), HMultiplicacao(731199))
`,
      exige: ['HDivisao(k)', 'HMultiplicacao(k)'],
      testes: [
        { nome: 'divisão com as chaves da p. 78', f: t => {
          for (const k of [341256, 634521, 5324, 731199]) vale(t, `HDivisao(${k})`, hDivJS(k), `com k = ${k} (${k} mod 10000)`);
        } },
        { nome: 'multiplicação com as chaves da p. 79', f: t => {
          for (const k of [341256, 634521, 5324, 731199]) confereMult(t, k);
        } },
        { nome: 'outras chaves (0, 1, 9999, 10000, 20000, 123456789)', f: t => {
          for (const k of [0, 1, 9999, 10000, 20000, 123456789]) { vale(t, `HDivisao(${k})`, hDivJS(k), `com k = ${k}`); confereMult(t, k); }
        } },
      ],
      dicas: [
        `Divisão: é uma linha, ${c('HDivisao ← k mod m')}.`,
        `Multiplicação em passos: ${c('x ← k * A')}; depois ${c('f ← x - piso(x)')} (a parte fracionária, entre 0 e 1); por fim ${c('HMultiplicacao ← piso(m * f)')}.`,
        `Confira com a p. 79: para k = 341256, k·A = 210907,806865…, a parte fracionária é 0,806865… e ⌊10000 · 0,806865…⌋ = 8068.`,
      ],
      solucao: `
const m = 10000
const A = (raiz(5) - 1) / 2

HDivisao(k);
   HDivisao ← k mod m;

HMultiplicacao(k);
   x ← k * A;
   HMultiplicacao ← piso(m * (x - piso(x)));     { x - piso(x) = k·A mod 1 }

{ divisão:       1256, 4521, 5324, 1199 }
{ multiplicação: 8068, 5445, 4129, 8345 }
`,
    },
    {
      id: 'hash-enc', tipo: 'exercicio', tit: 'Tabela hash com encadeamento',
      fonte: 'Slides 04 · p. 80', prova: true,
      enunciado: 'Sequência 15, 8, 20, 16, 7, 4, 10, 5, 35, 28, 39, 52, 77, 78, 42, 27, 14, 13, 29, 25, 24. Tabela com encadeamento, m = 8, h(k) = k mod 8. Insira passo a passo e desenhe a tabela com as m listas.',
      html: `
<p>A tabela é um vetor de ponteiros: ${c('T[j]')} aponta para o primeiro nó da lista das chaves com h(k) = j (${c('nil')} = lista vazia). Escreva:</p>
<ul>
  <li>${c('InsereHashEnc(T, k)')}: cria um nó com k e o coloca <b>no início</b> da lista ${c('T[h(k)]')}, como nos slides (não precisa conferir repetidos).</li>
  <li>${c('BuscaHashEnc(T, k)')}: devolve o ponteiro para o nó que contém k, ou ${c('nil')}.</li>
</ul>
<p>${c('h(k)')}, ${c('InicializaHashEnc(T)')} e o programa que insere a sequência da p. 80 já estão prontos. Desenhe a tabela no papel antes e compare: ${c('escreva(T[j])')} mostra a lista de T[j].</p>`,
      codigo: `
const m = 8

tipo TpNó = registro
               início
                  info : inteiro;
                  prox : ^TpNó;
               fim;

h(k);
   h ← k mod m;

InicializaHashEnc(T);
   para j ← 0 até m - 1 faça T[j] ← nil;

InsereHashEnc(T, k);
   { coloque um nó novo com k no início da lista T[h(k)] }
   j ← h(k);

BuscaHashEnc(T, k);
   { devolva o ponteiro para o nó com k, ou nil }
   BuscaHashEnc ← nil;

T : vetor[0..m-1] de ^TpNó
InicializaHashEnc(T)
S ← CriaVetor(15, 8, 20, 16, 7, 4, 10, 5, 35, 28, 39, 52, 77, 78, 42, 27, 14, 13, 29, 25, 24)
para p ← 0 até 20 faça InsereHashEnc(T, S[p])
para j ← 0 até m - 1 faça escreva('T[' + j + ']:', T[j])
escreva('busca do 29:', BuscaHashEnc(T, 29))
`,
      exige: ['InsereHashEnc(T, k)', 'BuscaHashEnc(T, k)'],
      testes: [
        { nome: 'primeira inserção na tabela vazia', f: t => {
          t.def('T', t.vetor(Array(8).fill(null), 8));
          t.zera();
          caso('InsereHashEnc(T, 15) com a tabela vazia', () => t.exec('InsereHashEnc(T, 15)'));
          confereEnc(t, [15], 'depois de inserir 15 na tabela vazia');
          t.ok(t.novos() === 1, `InsereHashEnc(T, 15) deveria criar um nó (novo), mas criou ${t.novos()}`);
        } },
        { nome: 'colisões: 15, 7 e 39 caem todos em T[7]', f: t => {
          t.def('T', t.vetor(Array(8).fill(null), 8));
          for (const k of [15, 7, 39]) caso(`InsereHashEnc(T, ${k})`, () => t.exec(`InsereHashEnc(T, ${k})`));
          confereEnc(t, [15, 7, 39], 'depois de inserir 15, 7 e 39');
        } },
        { nome: 'a sequência da p. 80 (21 chaves)', f: t => {
          t.def('T', t.vetor(Array(8).fill(null), 8));
          t.zera();
          for (const k of SEQ_ENC) caso(`InsereHashEnc(T, ${k})`, () => t.exec(`InsereHashEnc(T, ${k})`));
          confereEnc(t, SEQ_ENC, 'depois de inserir a sequência da p. 80');
          t.ok(t.novos() === SEQ_ENC.length, `a sequência tem ${SEQ_ENC.length} chaves, então deveriam ser criados ${SEQ_ENC.length} nós, mas foram ${t.novos()}`);
        } },
        { nome: 'BuscaHashEnc', f: t => {
          t.def('T', t.vetor(Array(8).fill(null), 8));
          vale(t, 'BuscaHashEnc(T, 5)', null, 'com a tabela vazia');
          for (const k of SEQ_ENC) t.exec(`InsereHashEnc(T, ${k})`);
          const P = PS(), v = t.get('T');
          for (const k of SEQ_ENC) {
            const r = caso(`BuscaHashEnc(T, ${k})`, () => t.val(`BuscaHashEnc(T, ${k})`));
            const lista = t.nos(v.cels.get(k % 8).v);
            t.ok(r instanceof P.No && lista.includes(r) && t.info(r) === k, `com a tabela da p. 80, BuscaHashEnc(T, ${k}) deveria devolver o nó do ${k} na lista T[${k % 8}], mas devolveu ${fmtV(r)}`);
          }
          for (const k of [0, 31, 99, 44]) vale(t, `BuscaHashEnc(T, ${k})`, null, `com a tabela da p. 80 (o ${k} não está)`);
        } },
      ],
      dicas: [
        `Inserir no início é como na lista ligada simples: ${c('novo(N)')}, ${c('N^.info ← k')}, o ${c('N^.prox')} aponta para o antigo primeiro (${c('T[j]')}) e ${c('T[j]')} passa a apontar para N.`,
        `A busca é a Busca da lista ligada (Slides 01), começando em ${c('T[h(k)]')}: ${c('enquanto (Q <> nil) E (Q^.info <> k)')}.`,
        `Para conferir no papel: como cada chave entra no início, cada lista sai na ordem inversa da chegada. T[4] recebe 20, 4, 28 e 52, nessa ordem, e fica 52 → 28 → 4 → 20.`,
      ],
      solucao: `
const m = 8

tipo TpNó = registro
               início
                  info : inteiro;
                  prox : ^TpNó;
               fim;

h(k);
   h ← k mod m;

InicializaHashEnc(T);
   para j ← 0 até m - 1 faça T[j] ← nil;

InsereHashEnc(T, k);
   j ← h(k);
   novo(N);
   N^.info ← k;
   N^.prox ← T[j];            { o nó novo entra no início da lista T[j] }
   T[j] ← N;

BuscaHashEnc(T, k);
   Q ← T[h(k)];
   enquanto (Q <> nil) E (Q^.info <> k)
   faça   Q ← Q^.prox;
   BuscaHashEnc ← Q;

{ T[0]: 24 → 16 → 8          T[4]: 52 → 28 → 4 → 20
  T[1]: 25                   T[5]: 29 → 13 → 77 → 5
  T[2]: 42 → 10              T[6]: 14 → 78
  T[3]: 27 → 35              T[7]: 39 → 7 → 15 }
`,
    },
    {
      id: 'hash-sond', tipo: 'exercicio', tit: 'Sondagem linear, quadrática e hash duplo',
      fonte: 'Slides 04 · p. 81–89', prova: true,
      enunciado: 'Sondagem linear: m = 8, h′(k) = k mod 8, h(k, i) = (h′(k) + i) mod 8. Escreva a sequência de sondagem de cada chave e insira passo a passo: (A) 15, 8, 20, 16, 7, 4, 10, 5. (B) 35, 28, 5, 39, 52, 77, 78, 42. (C) 16, 27, 10, 14, 13, 29, 25, 24. Sondagem quadrática: m = 8, c1 = c2 = 1/2, h′(k) = k mod 8, h(k, i) = (h′(k) + i/2 + i²/2) mod 8, mesmas três sequências. Hash duplo: m = 13, m2 = m − 2 = 11, h1(k) = k mod 13, h2(k) = 1 + (k mod 11), h(k, i) = (h1(k) + i·h2(k)) mod 13, mesmas três sequências.',
      html: `
<p>Na prova isso é feito no papel. Aqui você escreve as três funções de sondagem e o programa calcula as tabelas, para conferir as suas:</p>
<ul>
  <li>${c('HLinear(k, i)')}: sondagem linear, m = 8.</li>
  <li>${c('HQuadratica(k, i)')}: sondagem quadrática com c1 = c2 = 1/2, m = 8.</li>
  <li>${c('HDuplo(k, i)')}: hash duplo, m = 13, h1(k) = k mod 13 e h2(k) = 1 + (k mod 11).</li>
</ul>
<p>A inserção já está pronta: é o Insere do professor, um para cada sondagem (${c('InsereLinear')}, ${c('InsereQuadratica')}, ${c('InsereDuplo')}). Os testes conferem h(k, i) para todas as chaves e tentativas e depois as tabelas finais das sequências A, B e C nos três métodos. Lembre: ${c('i²')} se escreve ${c('i*i')}, e o ${c('mod')} só aceita inteiros.</p>`,
      codigo: `
const m = 8           { sondagens linear e quadrática }
const mDuplo = 13     { hash duplo }

HLinear(k, i);
   { h(k, i) = (h'(k) + i) mod 8, com h'(k) = k mod 8 }
   HLinear ← 0;

HQuadratica(k, i);
   { h(k, i) = (h'(k) + i/2 + i²/2) mod 8 }
   HQuadratica ← 0;

HDuplo(k, i);
   { h(k, i) = (h1(k) + i·h2(k)) mod 13, com h1(k) = k mod 13 e h2(k) = 1 + (k mod 11) }
   HDuplo ← 0;
` + INSERE_SOND,
      exige: ['HLinear(k, i)', 'HQuadratica(k, i)', 'HDuplo(k, i)', 'InsereLinear(T, x)', 'InsereQuadratica(T, x)', 'InsereDuplo(T, x)'],
      testes: [
        { nome: 'HLinear(k, i) para todas as chaves e tentativas', f: t => confereH(t, 'HLinear', hLin, 8, (k, i) => `(${k} mod 8 + ${i}) mod 8`) },
        { nome: 'HQuadratica(k, i) para todas as chaves e tentativas', f: t => confereH(t, 'HQuadratica', hQua, 8, (k, i) => `(${k} mod 8 + ${i}/2 + ${i}²/2) mod 8`) },
        { nome: 'HDuplo(k, i) para todas as chaves e tentativas', f: t => confereH(t, 'HDuplo', hDup, 13, (k, i) => `(${k} mod 13 + ${i}·(1 + ${k} mod 11)) mod 13`) },
        { nome: 'tabelas da sondagem linear (A, B e C)', f: t => confereSond(t, 'InsereLinear', 8, hLin, 'sondagem linear') },
        { nome: 'tabelas da sondagem quadrática (A, B e C)', f: t => confereSond(t, 'InsereQuadratica', 8, hQua, 'sondagem quadrática') },
        { nome: 'tabelas do hash duplo (A, B e C)', f: t => confereSond(t, 'InsereDuplo', 13, hDup, 'hash duplo') },
      ],
      dicas: [
        `Linear: ${c('HLinear ← (k mod 8 + i) mod 8')}. Para treinar a prova, anote a sequência de sondagem: na sequência A, o 7 tenta 7, 0, 1 e 2 (as três primeiras já estavam ocupadas por 15, 8 e 16).`,
        `Quadrática: i/2 + i²/2 = (i + i²)/2, e i + i² = i(i + 1) é sempre par. Então ${c('(k mod 8 + (i + i*i) div 2) mod 8')} dá o valor exato, sem reais. As tentativas somam 0, 1, 3, 6, 10, … ao h′(k).`,
        `Duplo: calcule ${c('h1 ← k mod 13')} e ${c('h2 ← 1 + (k mod 11)')} e devolva ${c('(h1 + i * h2) mod 13')}. Para k = 7: h1 = 7, h2 = 8, tentativas 7, 2, 10, …`,
      ],
      solucao: `
const m = 8
const mDuplo = 13

HLinear(k, i);
   HLinear ← (k mod m + i) mod m;

HQuadratica(k, i);                { (i + i²) div 2 = i/2 + i²/2, sempre inteiro }
   HQuadratica ← (k mod m + (i + i * i) div 2) mod m;

HDuplo(k, i);
   h1 ← k mod mDuplo;
   h2 ← 1 + (k mod 11);
   HDuplo ← (h1 + i * h2) mod mDuplo;
` + INSERE_SOND + `
{ linear      A: [8, 16, 7, 10, 20, 4, 5, 15]   B: [77, 78, 42, 35, 28, 5, 52, 39]   C: [16, 25, 10, 27, 24, 13, 14, 29] }
{ quadrática  A: [8, 16, 7, 10, 20, 4, 5, 15]   B: [42, 78, 52, 35, 28, 5, 77, 39]   C: [16, 25, 10, 27, 24, 13, 14, 29] }
{ duplo  A: [∅, ∅, 15, 16, 4, 5, 10, 20, 8, ∅, 7, ∅, ∅]
         B: [39, 52, 28, 42, 78, 5, ∅, ∅, ∅, 35, ∅, ∅, 77]
         C: [13, 27, ∅, 16, 24, 14, ∅, ∅, ∅, ∅, 10, 29, 25] }
`,
    },
    {
      id: 'hash-del', tipo: 'exercicio', tit: 'Remoção com DEL no endereçamento aberto',
      fonte: 'Slides 04 · p. 90–91', prova: true,
      enunciado: 'Implemente Hash_Endereçamento_Aberto_Remove(T, x): ao encontrar x, faça T[h(x.chave, i)] ← DEL. Depois modifique Hash_Endereçamento_Aberto_Insere(T, x) para tratar as células marcadas com DEL.',
      html: `
<p>Por que DEL e não ∅? A busca do professor só para quando acha a chave ou uma célula ${c('∅')}. Se a remoção pusesse ∅, uma chave que ficou mais adiante na sequência de sondagem (por causa de uma colisão) não seria mais encontrada. Com ${c('DEL')} a busca passa por cima e continua: ela <b>não muda</b>.</p>
<p>Aqui a tabela guarda só a chave (inteiro), então x é a própria chave. A sondagem é a linear com m = 8, e a Busca e o Insere do professor já estão no código. Faça:</p>
<ul>
  <li>${c('Hash_Endereçamento_Aberto_Remove(T, x)')}: se x está na tabela, marca a posição dele com ${c('DEL')}; senão, não faz nada.</li>
  <li>Modifique ${c('Hash_Endereçamento_Aberto_Insere(T, x)')} para que uma célula ${c('DEL')} também receba a chave nova (ela está livre), e não só ${c('∅')}.</li>
</ul>`,
      codigo: `
const m = 8

h(k, i);                          { sondagem linear }
   h ← (k mod m + i) mod m;
` + BUSCA_PROF + `
{ modifique: uma célula DEL também está livre }` + INSERE_PROF + `
Hash_Endereçamento_Aberto_Remove(T, x);
   { se x está em T, marque a posição dele com DEL }
   j ← Hash_Endereçamento_Aberto_Busca(T, x);

T : vetor[0..m-1] de inteiro
para j ← 0 até m - 1 faça T[j] ← ∅
Hash_Endereçamento_Aberto_Insere(T, 8)        { h'(8) = 0 }
Hash_Endereçamento_Aberto_Insere(T, 16)       { colide: vai para 1 }
Hash_Endereçamento_Aberto_Insere(T, 24)       { colide duas vezes: vai para 2 }
escreva(T)
Hash_Endereçamento_Aberto_Remove(T, 16)
escreva(T)
escreva('busca do 24:', Hash_Endereçamento_Aberto_Busca(T, 24))
Hash_Endereçamento_Aberto_Insere(T, 32)       { deveria reaproveitar a posição 1 }
escreva(T)
`,
      exige: [`${BUSCA}(T, k)`, `${INSERE}(T, x)`, `${REMOVE}(T, x)`],
      testes: [
        { nome: 'Remove marca a posição com DEL', f: t => {
          const T = tabAbertaJS([8, 16, 24, 15], 8, hLin);
          defTabela(t, 'T', T);
          for (const x of [16, 15, 8]) {
            caso(`${REMOVE}(T, ${x})`, () => t.exec(`${REMOVE}(T, ${x})`));
            remAbertoJS(T, x, hLin);
            confereTab(t, 'T', [...T], `depois de ${REMOVE}(T, ${x})`, obt => (obt.includes(VZ) && obt.filter(v => v === VZ).length > T.filter(v => v === VZ).length ? ' (a posição removida ficou ∅: use DEL, senão a busca para ali e não acha as chaves que vieram depois)' : ''));
          }
        } },
        { nome: 'Remove de chave que não está não muda nada', f: t => {
          const T = tabAbertaJS([8, 16, 24, 15], 8, hLin);
          defTabela(t, 'T', T);
          for (const x of [32, 7, 3]) { caso(`${REMOVE}(T, ${x})`, () => t.exec(`${REMOVE}(T, ${x})`)); confereTab(t, 'T', T, `depois de ${REMOVE}(T, ${x}), com ${x} fora da tabela`); }
          defTabela(t, 'T', Array(8).fill(VZ));
          caso(`${REMOVE}(T, 5) com a tabela vazia`, () => t.exec(`${REMOVE}(T, 5)`));
          confereTab(t, 'T', Array(8).fill(VZ), `depois de ${REMOVE}(T, 5) com a tabela vazia`);
          const cheia = tabAbertaJS([8, 16, 24, 32, 40, 48, 56, 64], 8, hLin);
          defTabela(t, 'T', cheia);
          caso(`${REMOVE}(T, 72) com a tabela cheia`, () => t.exec(`${REMOVE}(T, 72)`));
          confereTab(t, 'T', cheia, `depois de ${REMOVE}(T, 72) com a tabela cheia (o 72 não está)`);
        } },
        { nome: 'a busca passa por cima do DEL', f: t => {
          defTabela(t, 'T', tabAbertaJS([8, 16, 24, 15], 8, hLin));
          caso(`${REMOVE}(T, 16)`, () => t.exec(`${REMOVE}(T, 16)`));
          valeHash(t, `${BUSCA}(T, 24)`, 2, 'depois de remover o 16 de [8, 16, 24, ∅, ∅, ∅, ∅, 15]');
          valeHash(t, `${BUSCA}(T, 16)`, VZ, 'depois de remover o 16 de [8, 16, 24, ∅, ∅, ∅, ∅, 15]');
          valeHash(t, `${BUSCA}(T, 8)`, 0, 'depois de remover o 16 de [8, 16, 24, ∅, ∅, ∅, ∅, 15]');
        } },
        { nome: 'Insere reaproveita a célula DEL', f: t => {
          const T = [8, 'DEL', 24, VZ, VZ, VZ, VZ, 15];
          defTabela(t, 'T', T);
          caso(`${INSERE}(T, 32)`, () => t.exec(`${INSERE}(T, 32)`));
          insAbertoJS(T, 32, hLin, true);
          confereTab(t, 'T', [...T], `com T = [8, DEL, 24, ∅, ∅, ∅, ∅, 15], depois de ${INSERE}(T, 32)`, obt => (obt[3] === 32 ? ' (o 32 passou por cima do DEL; a célula DEL também está livre)' : ''));
          caso(`${INSERE}(T, 7)`, () => t.exec(`${INSERE}(T, 7)`));
          insAbertoJS(T, 7, hLin, true);
          confereTab(t, 'T', [...T], `depois de ${INSERE}(T, 7)`);
        } },
        { nome: 'Insere com a tabela cheia', f: t => {
          const cheia = tabAbertaJS([8, 16, 24, 32, 40, 48, 56, 64], 8, hLin);
          defTabela(t, 'T', cheia);
          caso(`${INSERE}(T, 72) com a tabela cheia`, () => t.exec(`${INSERE}(T, 72)`));
          confereTab(t, 'T', cheia, `com a tabela cheia, ${INSERE}(T, 72) não deveria mudar nada; depois dele`);
          // DEL no meio da sondagem do 72 (posição 5) e na última sondagem (posição 7, com i = m − 1)
          for (const pos of [5, 7]) {
            const comDel = [...cheia];
            comDel[pos] = 'DEL';
            defTabela(t, 'T', comDel);
            caso(`${INSERE}(T, 72)`, () => t.exec(`${INSERE}(T, 72)`));
            comDel[pos] = 72;
            confereTab(t, 'T', comDel, `com T = ${fmtT(cheia.map((v, i) => (i === pos ? 'DEL' : v)))}, depois de ${INSERE}(T, 72)`,
              obt => (obt[pos] === 'DEL' ? ` (o DEL da posição ${pos} é a ${pos + 1}ª sondagem do 72; o i não pode avançar quando a célula está livre, ∅ ou DEL, senão ele chega a m e a chave não entra)` : ''));
          }
        } },
        { nome: 'sequência A da p. 81 com remoções e inserções', f: t => {
          defTabela(t, 'T', Array(8).fill(VZ));
          const T = Array(8).fill(VZ);
          const passos = [...SEQ_A.map(k => ['I', k]), ['R', 16], ['R', 7], ['I', 23], ['I', 31]];
          const feitos = [];
          for (const [op, k] of passos) {
            const cmd = `${op === 'I' ? INSERE : REMOVE}(T, ${k})`;
            feitos.push(op === 'I' ? `inserir ${k}` : `remover ${k}`);
            caso(cmd, () => t.exec(cmd));
            if (op === 'I') insAbertoJS(T, k, hLin, true); else remAbertoJS(T, k, hLin);
            if (op === 'R' || feitos.length > SEQ_A.length) confereTab(t, 'T', [...T], `depois de inserir a sequência A (${SEQ_A.join(', ')}) e de ${feitos.slice(SEQ_A.length).join(', ')}`);
          }
          valeHash(t, `${BUSCA}(T, 10)`, 3, 'no fim');
          valeHash(t, `${BUSCA}(T, 7)`, VZ, 'no fim');
        } },
      ],
      dicas: [
        `Remove: use a própria busca. ${c('j ← Hash_Endereçamento_Aberto_Busca(T, x)')}; se ${c('j <> ∅')}, achou, e ${c('T[j] ← DEL')}.`,
        `Insere: a sondagem tem que parar na primeira célula livre, e agora livre é ${c('∅')} ou ${c('DEL')}. Mude as duas condições: o ${c('se')} que avança o i e o ${c('até')}.`,
        `A busca não muda: ela só para em ∅, então passa direto por DEL. É por isso que o 24 continua sendo achado depois que o 16 vira DEL.`,
      ],
      solucao: `
const m = 8

h(k, i);
   h ← (k mod m + i) mod m;
` + BUSCA_PROF + `
Hash_Endereçamento_Aberto_Insere(T, x);
   i ← 0;
   repita j ← h(x, i);
          se (T[j] <> ∅) E (T[j] <> DEL) então i ← i + 1;
   até (i = m) OU (T[j] = ∅) OU (T[j] = DEL);
   se i < m então T[j] ← x;

Hash_Endereçamento_Aberto_Remove(T, x);
   j ← Hash_Endereçamento_Aberto_Busca(T, x);
   se j <> ∅ então T[j] ← DEL;
`,
    },
    {
      id: 'hash-sondagens', tipo: 'exercicio', tit: 'Número esperado de sondagens (m = 8)',
      fonte: 'Slides 04 · p. 92', prova: true,
      enunciado: 'Preencha a tabela com o número máximo de sondagens (caso médio, m = 8), para n = 0 … 7: busca bem-sucedida (1/α)·ln(1/(1 − α)) e mal-sucedida 1/(1 − α), com α = n/m.',
      html: `
<p>No endereçamento aberto, com fator de carga α = n/m &lt; 1 (e supondo hash uniforme), o número esperado de sondagens é no máximo:</p>
<ul>
  <li>busca <b>mal-sucedida</b> (e inserção): ${c('1/(1 − α)')};</li>
  <li>busca <b>bem-sucedida</b>: ${c('(1/α)·ln(1/(1 − α))')} (para n = 0 não há o que achar: a célula fica com "–").</li>
</ul>
<p>Na prova a tabela é feita com a calculadora. Aqui, escreva ${c('MalSucedida(n)')}, que devolve ${c('1/(1 − α)')} com α = n/m e a constante ${c('m = 8')} já declarada; o programa escreve a coluna para n = 0 … 7. Cuidado: ${c('n / m')} dá real, mas ${c('n div m')} dá a divisão inteira (0 para n &lt; 8).</p>
<p>Este ambiente não tem ${c('ln')}, então a coluna da bem-sucedida fica para o papel. Para conferir, com n = 1 … 7: 1,0683; 1,1507; 1,2533; 1,3863; 1,5693; 1,8484; 2,3765. Repare como a mal-sucedida explode perto de α = 1 (8 sondagens com n = 7), enquanto a bem-sucedida cresce devagar.</p>`,
      codigo: `
const m = 8

MalSucedida(n);
   { devolva 1/(1 - α), com α = n/m }
   MalSucedida ← 1;

escreva('n   alfa   mal-sucedida')
para n ← 0 até 7 faça escreva(n, n / m, MalSucedida(n))
`,
      exige: ['MalSucedida(n)'],
      testes: [
        { nome: 'MalSucedida(n) para n = 0 … 7', f: t => {
          for (let n = 0; n <= 7; n++) {
            const esp = 1 / (1 - n / 8);
            const v = caso(`com n = ${n}`, () => t.val(`MalSucedida(${n})`));
            const ok = typeof v === 'number' && Math.abs(v - esp) < 1e-6;
            const dica = typeof v === 'number' && n > 0 && Math.abs(v - 1) < 1e-9 ? ' (deu 1: α virou 0? use n / m, não n div m)' : '';
            t.ok(ok, `com n = ${n} (α = ${PS().fmtNum(n / 8)}): MalSucedida(${n}) deveria dar ${PS().fmtNum(esp)}, mas deu ${fmtV(v)}${dica}`);
          }
        } },
      ],
      dicas: [
        `Calcule ${c('alfa ← n / m')} e depois ${c('MalSucedida ← 1 / (1 - alfa)')}.`,
        `Com n = 4 (α = 0,5) deve dar 2; com n = 6 (α = 0,75), 4; com n = 7, 8.`,
      ],
      solucao: `
const m = 8

MalSucedida(n);
   alfa ← n / m;
   MalSucedida ← 1 / (1 - alfa);

escreva('n   alfa   mal-sucedida')
para n ← 0 até 7 faça escreva(n, n / m, MalSucedida(n))

{ n   α       bem-sucedida   mal-sucedida
  0   0       –              1
  1   0,125   1,0683         1,1429
  2   0,25    1,1507         1,3333
  3   0,375   1,2533         1,6
  4   0,5     1,3863         2
  5   0,625   1,5693         2,6667
  6   0,75    1,8484         4
  7   0,875   2,3765         8 }
`,
    },
  ],
});

// verificação da multiplicação (usada no hash-div)
function confereMult(t, k) {
  const v = caso(`com k = ${k}`, () => t.val(`HMultiplicacao(${k})`));
  const esp = hMulJS(k), x = k * A_OURO;
  if (typeof v === 'number' && !Number.isInteger(v)) t.ok(false, `com k = ${k}: HMultiplicacao(${k}) deu ${PS().fmtNum(v)}, que não é inteiro: faltou o piso (⌊ ⌋)`);
  if (v !== esp) t.ok(false, `com k = ${k}: HMultiplicacao(${k}) deveria dar ${esp} (k·A = ${fmt6(x)}, parte fracionária ${fmt6(x % 1)}, ⌊10000 · ${fmt6(x % 1)}⌋ = ${esp}), mas deu ${fmtV(v)}. Use a constante A = (raiz(5) - 1) / 2 já declarada, sem arredondar`);
}
})(typeof window !== 'undefined' ? window : globalThis);
