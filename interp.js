/* Frank: interpretador do pseudocódigo de Estruturas de Dados,
   no estilo dos slides do Prof. Franklin (UEM). Roda no navegador e no Node. */
(function (raiz) {
'use strict';

/* ======================= valores ======================= */
const INDEF = Object.freeze({ esp: '?' });   // ainda não recebeu valor
const VAZIO = Object.freeze({ esp: '∅' });   // célula vazia (hashing)
const DEL = Object.freeze({ esp: 'DEL' });   // célula removida (hashing)

class Celula { constructor(v) { this.v = v; this.tipo = null; } }
class No {
  constructor(id) { this.id = id; this.campos = new Map(); this.liberado = false; this.tipo = null; this.fixo = false; }
}
class Reg { constructor(tipo) { this.campos = new Map(); this.tipo = tipo || null; this.fixo = false; } }
class Vet {
  constructor(lo, hi, tipoElem) { this.lo = lo; this.hi = hi; this.cels = new Map(); this.tipoElem = tipoElem || null; }
}

class ErroPseudo extends Error {
  constructor(msg, linha, col, tipo) {
    super(msg);
    this.name = 'ErroPseudo';
    this.linha = linha || 0;
    this.col = col || 0;
    this.tipo = tipo || 'execução';
    this.pilha = null;
    this.bib = false;
    this.trecho = false;
    this.linhaUsuario = this.tipo === 'sintaxe' ? this.linha : 0;
  }
}

/* ======================= léxico ======================= */
const RESERVADAS = new Map([
  ['se', 'se'], ['então', 'então'], ['entao', 'então'], ['senão', 'senão'], ['senao', 'senão'],
  ['enquanto', 'enquanto'], ['faça', 'faça'], ['faca', 'faça'], ['repita', 'repita'], ['até', 'até'], ['ate', 'até'],
  ['para', 'para'], ['var', 'var'], ['const', 'const'], ['constante', 'const'],
  ['função', 'função'], ['funcao', 'função'], ['procedimento', 'procedimento'],
  ['div', 'div'], ['mod', 'mod'],
  ['E', 'E'], ['OU', 'OU'], ['NÃO', 'NÃO'], ['NAO', 'NÃO'],
  ['nil', 'nil'], ['NIL', 'nil'], ['Nil', 'nil'],
  ['VERDADEIRO', 'VERDADEIRO'], ['verdadeiro', 'VERDADEIRO'], ['Verdadeiro', 'VERDADEIRO'],
  ['FALSO', 'FALSO'], ['falso', 'FALSO'], ['Falso', 'FALSO'],
]);
const RE_LETRA = /[\p{L}_]/u;
const RE_ALNUM = /[\p{L}\p{N}\p{M}_]/u;
const OP1 = {
  '←': '←', '≠': '<>', '≤': '<=', '≥': '>=', '<': '<', '>': '>', '=': '=', '+': '+', '-': '-', '−': '-', '–': '-',
  '*': '*', '×': '*', '/': '/', '^': '^', '↑': '^', '.': '.', ',': ',', ';': ';', ':': ':',
  '(': '(', ')': ')', '[': '[', ']': ']',
};

function lexar(src) {
  const toks = [];
  const n = src.length;
  let i = 0, linha = 1, col = 0, ultLinha = 0;
  const comRecuado = [];
  const add = (t, v, s, ini, l, c) => { toks.push({ t, v, s, ini, fim: i, linha: l, col: c, ls: l !== ultLinha }); ultLinha = l; };
  while (i < n) {
    const ch = src[i];
    if (ch === '\n') { linha++; col = 0; i++; continue; }
    if (ch === '\r' || ch === '﻿') { i++; continue; }
    if (ch === ' ' || ch === ' ') { i++; col++; continue; }
    if (ch === '\t') { i++; col += 4 - (col % 4); continue; }
    if (ch === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (ch === '{') {
      const l0 = linha, c0 = col;
      if (ultLinha !== linha && col > 0) comRecuado.push({ linha, col });
      i++; col++;
      while (i < n && src[i] !== '}') { if (src[i] === '\n') { linha++; col = 0; } else col++; i++; }
      if (i >= n) throw new ErroPseudo('comentário aberto com { e nunca fechado com }', l0, c0, 'sintaxe');
      i++; col++;
      continue;
    }
    const ini = i, l = linha, c = col;
    if (ch >= '0' && ch <= '9') {
      while (i < n && src[i] >= '0' && src[i] <= '9') i++;
      if (src[i] === '.' && src[i + 1] >= '0' && src[i + 1] <= '9') { i++; while (i < n && src[i] >= '0' && src[i] <= '9') i++; }
      const s = src.slice(ini, i);
      col += i - ini;
      add('num', Number(s), s, ini, l, c);
      continue;
    }
    if (RE_LETRA.test(ch)) {
      i++;
      while (i < n && RE_ALNUM.test(src[i])) i++;
      const s = src.slice(ini, i);
      col += i - ini;
      if (s === 'Ø') { add('kw', '∅', s, ini, l, c); continue; }
      const r = RESERVADAS.get(s);
      if (r) add('kw', r, s, ini, l, c); else add('id', s, s, ini, l, c);
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '‘' || ch === '’' || ch === '“' || ch === '”' || ch === '´' || ch === '`') {
      const simples = ch === "'" || ch === '‘' || ch === '’' || ch === '´' || ch === '`';
      i++;
      let v = '';
      for (;;) {
        if (i >= n || src[i] === '\n') throw new ErroPseudo('texto entre aspas sem as aspas de fechamento', l, c, 'sintaxe');
        const d = src[i];
        if (simples ? (d === "'" || d === '’' || d === '‘' || d === '´' || d === '`') : (d === '"' || d === '”' || d === '“')) {
          if (d === "'" && src[i + 1] === "'") { v += "'"; i += 2; continue; }
          i++;
          break;
        }
        v += d;
        i++;
      }
      col += i - ini;
      add('str', v, src.slice(ini, i), ini, l, c);
      continue;
    }
    const dois = src.slice(i, i + 2);
    let op = null, tam = 1;
    if (dois === '<-' || dois === ':=') { op = '←'; tam = 2; }
    else if (dois === '<>' || dois === '!=') { op = '<>'; tam = 2; }
    else if (dois === '<=') { op = '<='; tam = 2; }
    else if (dois === '>=') { op = '>='; tam = 2; }
    else if (dois === '..') { op = '..'; tam = 2; }
    else if (dois === '==') throw new ErroPseudo('use = (um só) para comparar; para dar valor use ←', l, c, 'sintaxe');
    else if (dois === '&&' || dois === '||') throw new ErroPseudo(`em Frank os operadores lógicos são E, OU e NÃO (em vez de ${dois})`, l, c, 'sintaxe');
    else if (ch === '∅') { i++; col++; add('kw', '∅', ch, ini, l, c); continue; }
    else if (ch === '|' || ch === '│') throw new ErroPseudo('a barra vertical não é usada aqui. No papel, o professor desenha uma barra para marcar o bloco; neste editor, o bloco é marcado pela indentação (os comandos do bloco ficam mais à direita, alinhados).', l, c, 'sintaxe');
    else if (OP1[ch]) op = OP1[ch];
    if (!op) throw new ErroPseudo(`caractere inesperado: ${ch}`, l, c, 'sintaxe');
    i += tam; col += tam;
    add('op', op, src.slice(ini, i), ini, l, c);
  }
  toks.push({ t: 'eof', v: null, s: '', ini: n, fim: n, linha: linha + 1, col: 0, ls: true });
  toks.comRecuado = comRecuado;
  return toks;
}

/* ======================= sintaxe ======================= */
const FECHA = new Set(['então', 'senão', 'faça', 'até']);
const LVAL = new Set(['var', 'campo', 'indice']);
const REL = new Set(['=', '<>', '<', '<=', '>', '>=']);
const KEXPR = new Set(['lit', 'var', 'campo', 'indice', 'deref', 'bin', 'un', 'chamada']);

function descTok(t) { return t.t === 'eof' ? 'o fim do texto' : `"${t.s}"`; }
function comecaOperando(t) {
  if (t.t === 'num' || t.t === 'str' || t.t === 'id') return true;
  if (t.t === 'kw') return t.v === 'nil' || t.v === 'VERDADEIRO' || t.v === 'FALSO' || t.v === '∅' || t.v === 'NÃO';
  return t.t === 'op' && (t.v === '(' || t.v === '-');
}

class Parser {
  constructor(fonte, op) {
    op = op || {};
    this.fonte = fonte;
    this.toks = lexar(fonte);
    this.p = 0;
    this.colBloco = 0;
    this.bib = !!op.bib;
    this.trecho = !!op.trecho;
    this.repl = !!op.repl;
    this.pre = null;
    this.iniCmd = -1;
  }
  get a() { return this.toks[this.p]; }
  ol(k) { return this.toks[Math.min(this.p + k, this.toks.length - 1)]; }
  av() { return this.toks[this.p++]; }
  ehKw(v) { const t = this.a; return t.t === 'kw' && t.v === v; }
  ehOp(v) { const t = this.a; return t.t === 'op' && t.v === v; }
  ehId(v) { const t = this.a; return t.t === 'id' && t.v === v; }
  fimCmd() { const t = this.a; return t.t === 'eof' || (t.ls && t.col <= this.colBloco && this.p !== this.iniCmd); }
  ant() { return this.toks[Math.max(0, this.p - 1)]; }
  erro(msg, t) {
    t = t || this.a;
    const e = new ErroPseudo(msg, t.linha, t.col, 'sintaxe');
    if (t.t === 'eof' && this.p > 0) { const u = this.ant(); e.linha = u.linha; e.col = u.col + u.s.length; }
    e.linhaUsuario = this.bib || this.trecho ? 0 : e.linha;
    e.bib = this.bib; e.trecho = this.trecho;
    return e;
  }
  no(t0, o) {
    o.linha = t0.linha; o.col = t0.col;
    if (KEXPR.has(o.k)) { o.ini = t0.ini; o.fim = this.ant().fim; o.txt = this.fonte.slice(o.ini, o.fim); }
    if (this.bib) o.bib = true;
    if (this.trecho) o.trecho = true;
    return o;
  }
  posErro(u) { return u.t === 'eof' || u.ls ? this.ant() : u; }

  /* ---------- nível de fora ---------- */
  programa() {
    const itens = [];
    while (this.a.t !== 'eof') {
      const t = this.a;
      if (t.ls && t.col !== 0)
        throw this.erro('indentação inesperada: fora das funções, as linhas começam encostadas na margem esquerda. Se esta linha faz parte de uma função, alinhe com o bloco de cima.', t);
      this.colBloco = 0;
      for (const x of this.item()) itens.push(x);
      let sep = false;
      while (this.ehOp(';')) { this.av(); sep = true; }
      const u = this.a;
      if (u.t === 'eof') break;
      if (u.t === 'kw' && FECHA.has(u.v)) throw this.erroFechaSolto(u);
      if (!u.ls && !sep) throw this.erro(`esperava o fim do comando (nova linha ou ;) antes de ${descTok(u)}`, u);
    }
    return itens;
  }
  erroFechaSolto(t) {
    const m = {
      'então': 'este então não tem um se correspondente. No estilo do professor, o então fica embaixo do se (na mesma coluna) ou na mesma linha dele.',
      'senão': 'este senão não tem um se correspondente. O senão fica na mesma coluna do se e do então do bloco a que pertence.',
      'faça': 'este faça não tem um enquanto ou para correspondente.',
      'até': 'este até não tem um repita correspondente (o até fica na mesma coluna do repita).',
    };
    return this.erro(m[t.v], t);
  }
  item() {
    const t = this.a, t1 = this.ol(1);
    if (t.t === 'kw') {
      if (t.v === 'const') return this.declConst();
      if (t.v === 'função' || t.v === 'procedimento') { this.av(); return [this.defSub()]; }
    }
    if (t.t === 'id') {
      if (t.v === 'tipo' && t1.t === 'id' && this.ol(2).t === 'op' && this.ol(2).v === '=') { this.av(); return this.declTipos(t); }
      if (t1.t === 'op' && t1.v === '=') {
        const t2 = this.ol(2);
        if ((t2.t === 'op' && t2.v === '^') || (t2.t === 'id' && (t2.v === 'registro' || (t2.v === 'vetor' && this.ol(3).t === 'op' && this.ol(3).v === '['))))
          return this.declTipos(t);
        if (this.repl) return [this.comando()];
        throw this.erro(`para dar valor a ${t.v} use ← (ou digite <-, que vira ←). O = só compara. Se ${t.v} é uma constante, escreva: const ${t.v} = ...`, t1);
      }
      if (this.pareceDefinicao(t)) return [this.defSub()];
    }
    return [this.comando()];
  }
  pareceDefinicao(t) {
    let k = this.p + 1;
    const T = this.toks;
    if (T[k].t === 'op' && T[k].v === '(') {
      let prof = 0;
      for (;; k++) {
        const u = T[k];
        if (u.t === 'eof') return false;
        if (u.t === 'op' && u.v === '(') prof++;
        else if (u.t === 'op' && u.v === ')') { prof--; if (prof === 0) break; }
        else if (u.t === 'num' || u.t === 'str' || (u.t === 'kw' && u.v !== 'var')) return false;
        else if (u.t === 'op' && !(u.v === ',' || u.v === ';' || u.v === ':' || u.v === '^' || u.v === '[' || u.v === ']' || u.v === '..')) return false;
      }
      k++;
    }
    if (T[k].t === 'op' && T[k].v === ':') { k++; while (T[k].t !== 'eof' && !T[k].ls && !(T[k].t === 'op' && T[k].v === ';')) k++; }
    while (T[k].t === 'op' && T[k].v === ';') k++;
    const n = T[k];
    if (n.t !== 'eof' && n.ls && n.col > t.col) return true;
    return this.soComentario(T[k - 1].linha, n.t === 'eof' ? Infinity : n.linha, t.col);
  }
  soComentario(depois, antes, col) {
    return (this.toks.comRecuado || []).some(c => c.linha > depois && c.linha < antes && c.col > col);
  }
  defSub() {
    const tn = this.a;
    if (tn.t !== 'id') throw this.erro('esperava o nome da função ou do procedimento');
    this.av();
    const params = [];
    if (this.ehOp('(')) {
      this.av();
      let pend = [];
      while (!this.ehOp(')')) {
        let ref = false;
        if (this.ehKw('var')) { this.av(); ref = true; }
        const tp = this.a;
        if (tp.t !== 'id') throw this.erro(`na lista de parâmetros de ${tn.v}, esperava o nome de um parâmetro, mas veio ${descTok(tp)}`);
        this.av();
        if (params.some(q => q.nome === tp.v)) throw this.erro(`o parâmetro ${tp.v} aparece duas vezes em ${tn.v}`, tp);
        const par = { nome: tp.v, ref, tipo: null };
        params.push(par); pend.push(par);
        if (this.ehOp(':')) {
          this.av();
          const s = this.colBloco; this.colBloco = -1;
          const ty = this.tipo();
          this.colBloco = s;
          for (const q of pend) q.tipo = ty;
          pend = [];
        }
        if (this.ehOp(',')) { this.av(); continue; }
        if (this.ehOp(';')) { this.av(); pend = []; continue; }
        if (!this.ehOp(')')) throw this.erro(`na lista de parâmetros de ${tn.v}, esperava , ou ) mas veio ${descTok(this.a)}`);
      }
      this.av();
    }
    if (this.ehOp(':')) { this.av(); const s = this.colBloco; this.colBloco = -1; this.tipo(); this.colBloco = s; }
    while (this.ehOp(';')) this.av();
    const n = this.a;
    const corpo = (n.t === 'eof' || (n.ls && n.col <= tn.col)) && this.soComentario(this.ant().linha, n.t === 'eof' ? Infinity : n.linha, tn.col)
      ? [] : this.corpoDepois(0, `o cabeçalho de ${tn.v}`);
    const sub = this.no(tn, { k: 'sub', nome: tn.v, params, corpo });
    sub.linhaFim = this.ant().linha;
    return sub;
  }
  declTipos(t0) {
    const out = [];
    for (;;) {
      const tn = this.a;
      if (tn.t !== 'id') throw this.erro('esperava o nome do tipo');
      this.av();
      if (!this.ehOp('=')) throw this.erro(`esperava = depois do nome do tipo ${tn.v}`);
      this.av();
      const s = this.colBloco; this.colBloco = -1;
      const def = this.tipo();
      this.colBloco = s;
      out.push(this.no(tn, { k: 'tipo', nome: tn.v, def }));
      const marca = this.p;
      while (this.ehOp(';')) this.av();
      const n = this.a, n1 = this.ol(1);
      if (n.t === 'id' && n1.t === 'op' && n1.v === '=' && n.ls && n.col > t0.col) continue;
      this.p = marca;
      break;
    }
    return out;
  }
  declConst() {
    const t0 = this.av();
    const out = [];
    for (;;) {
      const tn = this.a;
      if (tn.t !== 'id') throw this.erro('esperava o nome da constante depois de const');
      this.av();
      if (!this.ehOp('=') && !this.ehOp('←')) throw this.erro(`esperava = e o valor da constante, como em const ${tn.v} = 10`);
      this.av();
      if (this.fimCmd()) throw this.erro(`faltou o valor da constante ${tn.v}`, this.ant());
      const ex = this.expr();
      out.push(this.no(tn, { k: 'const', nome: tn.v, ex }));
      const marca = this.p;
      while (this.ehOp(';')) this.av();
      const n = this.a, n1 = this.ol(1);
      if (n.t === 'id' && n1.t === 'op' && n1.v === '=' && n.ls && n.col > t0.col) continue;
      this.p = marca;
      break;
    }
    return out;
  }

  /* ---------- blocos ---------- */
  corpoDepois(colPai, oque) {
    const t = this.a;
    if (t.t === 'eof' || (t.t === 'kw' && FECHA.has(t.v)) || (t.ls && t.col <= colPai))
      throw this.erro(`faltou o bloco de comandos depois de ${oque}. Os comandos do bloco vêm na mesma linha ou nas linhas de baixo, mais à direita (indentados).`, t.t === 'eof' || t.ls ? this.ant() : t);
    return this.bloco(t.col);
  }
  bloco(C) {
    const salva = this.colBloco;
    this.colBloco = C;
    const cmds = [];
    for (;;) {
      cmds.push(this.comando());
      let sep = false;
      while (this.ehOp(';')) { this.av(); sep = true; }
      const n = this.a;
      if (n.t === 'eof' || (n.t === 'kw' && FECHA.has(n.v))) break;
      if (n.ls) {
        if (n.col === C) continue;
        if (n.col < C) break;
        throw this.erro('indentação inesperada: esta linha não está alinhada com o bloco de cima. No estilo do professor, os comandos de um mesmo bloco ficam na mesma coluna (por exemplo, embaixo do primeiro comando depois do então ou do faça). Se a linha de cima abre um bloco, confira se faltou o então, o faça ou o senão.', n);
      }
      if (sep) continue;
      throw this.erro(`esperava o fim do comando (nova linha ou ;) antes de ${descTok(n)}`, n);
    }
    this.colBloco = salva;
    return cmds;
  }

  /* ---------- comandos ---------- */
  comando() {
    this.iniCmd = this.p;
    const t = this.a;
    if (t.t === 'kw') {
      switch (t.v) {
        case 'se': return this.cmdSe();
        case 'enquanto': return this.cmdEnquanto();
        case 'para': return this.cmdPara();
        case 'repita': return this.cmdRepita();
        case 'var': return this.declVar(false);
        case 'const': throw this.erro('constantes são declaradas fora das funções (no começo do arquivo)', t);
        case 'função': case 'procedimento': throw this.erro('funções e procedimentos são definidos fora de outros blocos, encostados na margem esquerda', t);
        case 'então': case 'senão': case 'faça': case 'até': throw this.erroFechaSolto(t);
      }
      if (this.repl) return this.cmdExpr(t);
      throw this.erro(`um comando não pode começar com ${descTok(t)}`, t);
    }
    if (t.t === 'id') {
      const t1 = this.ol(1);
      if (/^fim[-_]?(se|enquanto|para|repita|fun[cç][aã]o|procedimento|algoritmo)$/i.test(t.v) || (t.v === 'fim' && (t1.t === 'eof' || t1.ls || (t1.t === 'op' && t1.v === ';'))))
        throw this.erro('Frank (como o pseudocódigo do professor) não fecha blocos com fim, fimse ou fimenquanto: o bloco termina quando a indentação volta para a esquerda. Apague esta linha.', t);
      if (t1.t === 'op' && t1.v === ':') return this.declVar(true);
      if (t1.t === 'op' && t1.v === ',' && this.pareceListaDecl()) return this.declVar(true);
      if (t.v === 'tipo' && t1.t === 'id' && this.ol(2).t === 'op' && this.ol(2).v === '=')
        throw this.erro('declare os tipos fora das funções (no começo do arquivo)', t);
      const alvo = this.posfixa();
      if (this.ehOp('←')) {
        if (!LVAL.has(alvo.k) && alvo.k !== 'deref')
          throw this.erro(`${alvo.txt} não pode receber valor: só variáveis, campos (P^.info, P.Topo), posições de vetor (A[i]) e P^`, t);
        this.av();
        if (this.fimCmd()) throw this.erro(`faltou o valor depois do ← em "${alvo.txt} ←"`, this.ant());
        const ex = this.expr();
        return this.no(t, { k: 'atrib', alvo, ex });
      }
      if (!this.repl && this.ehOp('=') && !this.fimCmd())
        throw this.erro(`para dar valor a ${alvo.txt} use ← (ou digite <-, que vira ←). O = só compara dois valores.`, this.a);
      if (this.repl && !(alvo.k === 'chamada' && this.terminouCmd())) {
        this.pre = alvo;
        const ex = this.expr();
        return this.no(t, { k: 'expr', ex });
      }
      if (alvo.k === 'chamada') return this.no(t, { k: 'chama', nome: alvo.nome, chamada: alvo });
      if (alvo.k === 'var') {
        const ch = { k: 'chamada', nome: alvo.nome, args: [], ger: true, linha: alvo.linha, col: alvo.col, txt: alvo.txt, bib: alvo.bib, trecho: alvo.trecho };
        return this.no(t, { k: 'chama', nome: alvo.nome, chamada: ch, semPar: true });
      }
      throw this.erro(`${alvo.txt} sozinho não é um comando. Para dar valor use ←, por exemplo: ${alvo.txt} ← ...`, t);
    }
    if (this.repl) return this.cmdExpr(t);
    throw this.erro(`um comando não pode começar com ${descTok(t)}`, t);
  }
  terminouCmd() { const t = this.a; return t.t === 'eof' || t.ls || (t.t === 'op' && t.v === ';') || (t.t === 'kw' && FECHA.has(t.v)); }
  cmdExpr(t) { const ex = this.expr(); return this.no(t, { k: 'expr', ex }); }
  cmdSe() {
    const t0 = this.av();
    const colB = this.colBloco;
    if (this.fimCmd() || this.ehKw('então')) throw this.erro('faltou a condição do se', t0);
    const cond = this.expr();
    if (!this.ehKw('então')) {
      const u = this.a;
      if (u.t === 'kw' && u.v === 'faça') throw this.erro('o se usa então (o faça é do enquanto e do para)', u);
      if (u.t === 'op' && u.v === '←') throw this.erro('na condição, use = para comparar (o ← é para dar valor)', u);
      throw this.erro(`esperava então depois da condição do se, mas veio ${descTok(u)}`, this.posErro(u));
    }
    const te = this.a;
    if (te.ls && te.col < colB) throw this.erro('este então está mais à esquerda que o se: alinhe o então com o se', te);
    this.av();
    const entao = this.corpoDepois(colB, 'então');
    let senao = null, linhaSenao = 0;
    if (this.ehKw('senão')) {
      const ts = this.a;
      if (!ts.ls || ts.col >= colB) { this.av(); linhaSenao = ts.linha; senao = this.corpoDepois(colB, 'senão'); }
    }
    return this.no(t0, { k: 'se', cond, entao, senao, linhaSenao });
  }
  cmdEnquanto() {
    const t0 = this.av();
    const colB = this.colBloco;
    if (this.fimCmd() || this.ehKw('faça')) throw this.erro('faltou a condição do enquanto', t0);
    const cond = this.expr();
    if (!this.ehKw('faça')) {
      const u = this.a;
      if (u.t === 'kw' && u.v === 'então') throw this.erro('o enquanto usa faça (o então é do se)', u);
      if (u.t === 'op' && u.v === '←') throw this.erro('na condição, use = para comparar (o ← é para dar valor)', u);
      throw this.erro(`esperava faça depois da condição do enquanto, mas veio ${descTok(u)}`, this.posErro(u));
    }
    const tf = this.a;
    if (tf.ls && tf.col < colB) throw this.erro('este faça está mais à esquerda que o enquanto: alinhe o faça com o enquanto', tf);
    this.av();
    const corpo = this.corpoDepois(colB, 'faça');
    return this.no(t0, { k: 'enquanto', cond, corpo });
  }
  cmdPara() {
    const t0 = this.av();
    const colB = this.colBloco;
    const tv = this.a;
    if (tv.t !== 'id') throw this.erro('esperava a variável de controle do para, como em: para i ← 1 até n faça');
    this.av();
    const vr = this.no(tv, { k: 'var', nome: tv.v });
    if (this.ehOp('←') || this.ehId('de')) this.av();
    else throw this.erro(`esperava ← depois de "para ${tv.v}", como em: para ${tv.v} ← 1 até n faça`);
    const ini = this.expr();
    if (!this.ehKw('até')) throw this.erro('esperava até no para, como em: para i ← 1 até n faça', this.posErro(this.a));
    this.av();
    const fim = this.expr();
    let passo = null;
    if (this.ehId('passo')) { this.av(); passo = this.expr(); }
    if (!this.ehKw('faça')) throw this.erro('esperava faça no fim da linha do para', this.posErro(this.a));
    const tf = this.a;
    if (tf.ls && tf.col < colB) throw this.erro('este faça está mais à esquerda que o para', tf);
    this.av();
    const corpo = this.corpoDepois(colB, 'faça');
    return this.no(t0, { k: 'para', vr, ini, fim, passo, corpo });
  }
  cmdRepita() {
    const t0 = this.av();
    const colB = this.colBloco;
    const corpo = this.corpoDepois(colB, 'repita');
    const ta = this.a;
    if (!this.ehKw('até') || (ta.ls && ta.col < colB))
      throw this.erro('faltou o até (com a condição de parada) no fim do repita. O até fica na mesma coluna do repita.', ta.t === 'eof' ? this.ant() : ta);
    this.av();
    if (this.fimCmd()) throw this.erro('faltou a condição depois do até', ta);
    const cond = this.expr();
    return this.no(t0, { k: 'repita', corpo, cond, linhaAte: ta.linha });
  }
  pareceListaDecl() {
    const T = this.toks;
    let k = this.p;
    while (T[k].t === 'id' && T[k + 1].t === 'op' && T[k + 1].v === ',') k += 2;
    return T[k].t === 'id' && T[k + 1].t === 'op' && T[k + 1].v === ':';
  }
  declVar(semVar) {
    const t0 = this.a;
    if (!semVar) this.av();
    const grupos = [];
    for (;;) {
      const tn = this.a;
      if (tn.t !== 'id') throw this.erro('esperava o nome da variável na declaração');
      const nomes = [this.av().v];
      while (this.ehOp(',')) {
        this.av();
        if (this.a.t !== 'id') throw this.erro('esperava o nome de outra variável depois da vírgula');
        nomes.push(this.av().v);
      }
      if (!this.ehOp(':')) throw this.erro(`esperava : e o tipo depois de ${nomes.join(', ')} (como em ${nomes[0]} : inteiro)`);
      this.av();
      const s = this.colBloco; this.colBloco = -1;
      const tipo = this.tipo();
      this.colBloco = s;
      grupos.push({ nomes, tipo });
      const marca = this.p;
      while (this.ehOp(';')) this.av();
      const n = this.a, n1 = this.ol(1);
      if (!semVar && n.t === 'id' && n1.t === 'op' && (n1.v === ':' || n1.v === ',') && n.ls && n.col > t0.col) continue;
      this.p = marca;
      break;
    }
    return this.no(t0, { k: 'decl', grupos });
  }

  /* ---------- tipos ---------- */
  tipo() {
    const t = this.a;
    if (this.ehOp('^')) { this.av(); return { k: 'ptr', alvo: this.tipo() }; }
    if (t.t === 'id' && t.v === 'vetor' && this.ol(1).t === 'op' && this.ol(1).v === '[') {
      this.av(); this.av();
      const lo = this.expr();
      if (!this.ehOp('..')) throw this.erro('esperava .. entre os limites do vetor, como em vetor[0..TamMax]');
      this.av();
      const hi = this.expr();
      if (!this.ehOp(']')) throw this.erro('esperava ] fechando os limites do vetor');
      this.av();
      if (!this.ehId('de')) throw this.erro('esperava "de" e o tipo dos elementos, como em vetor[0..9] de inteiro');
      this.av();
      const el = this.tipo();
      return { k: 'vet', lo, hi, el };
    }
    if (t.t === 'id' && t.v === 'registro') { this.av(); return this.registro(t); }
    if (t.t === 'id') { this.av(); return { k: 'nome', nome: t.v, linha: t.linha, col: t.col }; }
    throw this.erro(`esperava um tipo (inteiro, ^TpNó, vetor[0..9] de inteiro, registro início ... fim), mas veio ${descTok(t)}`);
  }
  registro(t0) {
    if (this.ehId('início') || this.ehId('inicio')) this.av();
    const campos = [];
    for (;;) {
      const t = this.a, t1 = this.ol(1);
      if (t.t === 'eof') throw this.erro(`o registro aberto na linha ${t0.linha} não foi fechado com fim`);
      if (t.t === 'id' && t.v === 'fim' && !(t1.t === 'op' && (t1.v === ':' || t1.v === ','))) { this.av(); break; }
      if (t.t !== 'id') throw this.erro(`esperava o nome de um campo (ou fim) no registro, mas veio ${descTok(t)}`);
      const nomes = [this.av().v];
      while (this.ehOp(',')) {
        this.av();
        if (this.a.t !== 'id') throw this.erro('esperava o nome de outro campo depois da vírgula');
        nomes.push(this.av().v);
      }
      if (!this.ehOp(':')) throw this.erro(`esperava : e o tipo do campo ${nomes.join(', ')}`);
      this.av();
      const ty = this.tipo();
      for (const nm of nomes) {
        if (campos.some(c => c.nome === nm)) throw this.erro(`o campo ${nm} aparece duas vezes no registro`, t);
        campos.push({ nome: nm, tipo: ty });
      }
      while (this.ehOp(';')) this.av();
    }
    return { k: 'reg', campos };
  }

  /* ---------- expressões ---------- */
  expr() { return this.expOu(); }
  opLog(maius, minus) {
    if (this.fimCmd()) return false;
    const t = this.a;
    return (t.t === 'kw' && t.v === maius) || (t.t === 'id' && t.v === minus);
  }
  expOu() {
    let a = this.expE();
    while (this.opLog('OU', 'ou')) {
      this.av();
      const b = this.expE();
      a = this.noBin(a, 'OU', b);
    }
    return a;
  }
  expE() {
    let a = this.expNao();
    while (this.opLog('E', 'e')) {
      this.av();
      const b = this.expNao();
      a = this.noBin(a, 'E', b);
    }
    return a;
  }
  noBin(a, op, b) {
    const o = { k: 'bin', op, a, b, ger: !!(a.ger || b.ger), linha: a.linha, col: a.col, ini: a.ini, fim: this.ant().fim };
    o.txt = this.fonte.slice(o.ini, o.fim);
    if (this.bib) o.bib = true;
    if (this.trecho) o.trecho = true;
    return o;
  }
  expNao() {
    const t = this.a;
    if (!this.pre && !this.fimCmd() && ((t.t === 'kw' && t.v === 'NÃO') || (t.t === 'id' && (t.v === 'não' || t.v === 'nao') && comecaOperando(this.ol(1))))) {
      this.av();
      const a = this.expNao();
      return this.no(t, { k: 'un', op: 'NÃO', a, ger: !!a.ger });
    }
    return this.expRel();
  }
  expRel() {
    let a = this.expAd();
    if (!this.fimCmd() && this.a.t === 'op' && REL.has(this.a.v)) {
      const op = this.av().v;
      if (this.fimCmd()) throw this.erro(`faltou o valor depois de ${op}`, this.ant());
      const b = this.expAd();
      a = this.noBin(a, op, b);
      if (!this.fimCmd() && this.a.t === 'op' && REL.has(this.a.v))
        throw this.erro('não dá para encadear comparações (como a < b < c): escreva (a < b) E (b < c)');
    }
    return a;
  }
  expAd() {
    let a = this.expMul();
    while (!this.fimCmd() && this.a.t === 'op' && (this.a.v === '+' || this.a.v === '-')) {
      const op = this.av().v;
      const b = this.expMul();
      a = this.noBin(a, op, b);
    }
    return a;
  }
  expMul() {
    let a = this.unario();
    for (;;) {
      if (this.fimCmd()) break;
      const t = this.a;
      let op = null;
      if (t.t === 'op' && (t.v === '*' || t.v === '/')) op = t.v;
      else if (t.t === 'kw' && (t.v === 'div' || t.v === 'mod')) op = t.v;
      if (!op) break;
      this.av();
      const b = this.unario();
      a = this.noBin(a, op, b);
    }
    return a;
  }
  unario() {
    if (this.pre) { const x = this.pre; this.pre = null; return x; }
    const t = this.a;
    if (!this.fimCmd() && t.t === 'op' && t.v === '-') {
      this.av();
      const a = this.unario();
      if (a.k === 'lit' && typeof a.v === 'number') return this.no(t, { k: 'lit', v: -a.v });
      return this.no(t, { k: 'un', op: '-', a, ger: !!a.ger });
    }
    if (!this.fimCmd() && t.t === 'op' && t.v === '+') { this.av(); return this.unario(); }
    return this.posfixa();
  }
  posfixa() {
    const t0 = this.a;
    let e = this.primario();
    for (;;) {
      if (this.fimCmd()) break;
      if (this.ehOp('^')) { this.av(); e = this.no(t0, { k: 'deref', obj: e, ger: !!e.ger }); continue; }
      if (this.ehOp('.')) {
        this.av();
        const tn = this.a;
        if (tn.t !== 'id') throw this.erro('esperava o nome de um campo depois do ponto');
        this.av();
        e = this.no(t0, { k: 'campo', obj: e, nome: tn.v, ger: !!e.ger });
        continue;
      }
      if (this.ehOp('[')) {
        this.av();
        const s = this.colBloco; this.colBloco = -1;
        const i = this.expr();
        this.colBloco = s;
        if (!this.ehOp(']')) throw this.erro('esperava ] fechando o índice');
        this.av();
        e = this.no(t0, { k: 'indice', obj: e, idx: i, ger: !!(e.ger || i.ger) });
        continue;
      }
      break;
    }
    return e;
  }
  primario() {
    const t = this.a;
    if (t.t === 'eof') throw this.erro('o texto terminou no meio de uma expressão', t);
    if (this.fimCmd()) throw this.erro('expressão incompleta: faltou um valor no fim da linha', this.ant());
    switch (t.t) {
      case 'num': case 'str': this.av(); return this.no(t, { k: 'lit', v: t.v });
      case 'kw':
        if (t.v === 'nil') { this.av(); return this.no(t, { k: 'lit', v: null }); }
        if (t.v === 'VERDADEIRO' || t.v === 'FALSO') { this.av(); return this.no(t, { k: 'lit', v: t.v === 'VERDADEIRO' }); }
        if (t.v === '∅') { this.av(); return this.no(t, { k: 'lit', v: VAZIO }); }
        throw this.erro(`faltou um valor antes de ${descTok(t)}`, t);
      case 'op':
        if (t.v === '(') {
          this.av();
          const s = this.colBloco; this.colBloco = -1;
          const e = this.expr();
          this.colBloco = s;
          if (!this.ehOp(')')) throw this.erro(`esperava ) fechando o parêntese aberto na linha ${t.linha}, mas veio ${descTok(this.a)}`);
          this.av();
          e.ini = t.ini; e.fim = this.ant().fim; e.txt = this.fonte.slice(e.ini, e.fim);
          return e;
        }
        if (t.v === '←') throw this.erro('o ← só pode aparecer depois de uma variável, para dar valor a ela', t);
        throw this.erro(`esperava um valor, mas veio ${descTok(t)}`, t);
      case 'id': {
        this.av();
        if (this.ehOp('(') && !this.a.ls) {
          this.av();
          const s = this.colBloco; this.colBloco = -1;
          const args = [];
          if (!this.ehOp(')')) {
            for (;;) {
              args.push(this.expr());
              if (this.ehOp(',')) { this.av(); continue; }
              break;
            }
          }
          this.colBloco = s;
          if (!this.ehOp(')')) throw this.erro(`esperava , ou ) na chamada de ${t.v}, mas veio ${descTok(this.a)}`);
          this.av();
          const ger = !EMB.has(t.v) || args.some(x => x.ger);
          return this.no(t, { k: 'chamada', nome: t.v, args, ger });
        }
        return this.no(t, { k: 'var', nome: t.v });
      }
    }
    throw this.erro(`esperava um valor, mas veio ${descTok(t)}`, t);
  }
}

/* ======================= mostrar valores ======================= */
function fmtNum(x) {
  if (Object.is(x, -0)) return '0';
  if (Number.isInteger(x) || !isFinite(x)) return String(x);
  return String(Math.round(x * 1e6) / 1e6);
}
function rotuloNo(q) {
  const i = q.campos.get('info');
  if (i) return mostra(i.v, false);
  const outros = [...q.campos].filter(([, c]) => !(c.v instanceof No) && c.v !== null);
  return '{' + outros.map(([k, c]) => k + ': ' + mostra(c.v, false)).join(', ') + '}';
}
function mostraArv(no, vistos) {
  if (no === null) return '·';
  if (no === INDEF) return '?';
  if (!(no instanceof No)) return mostra(no, false);
  if (no.liberado) return '✗';
  if (vistos.has(no)) return '(ciclo)';
  vistos.add(no);
  const e = no.campos.get('esq'), d = no.campos.get('dir');
  const ev = e ? e.v : null, dv = d ? d.v : null;
  const r = rotuloNo(no);
  if (ev === null && dv === null) return r;
  return r + '(' + mostraArv(ev, vistos) + ', ' + mostraArv(dv, vistos) + ')';
}
function mostraNo(no) {
  if (no.liberado) return '(nó liberado)';
  const f = no.campos;
  if (f.has('esq') || f.has('dir')) return mostraArv(no, new Set());
  const lig = f.has('prox') ? 'prox' : f.has('suc') ? 'suc' : null;
  if (!lig) return 'nó ' + rotuloNo(no);
  const partes = [];
  const vistos = new Set();
  let q = no;
  while (q instanceof No && !q.liberado && !vistos.has(q) && partes.length < 40) {
    vistos.add(q);
    partes.push(rotuloNo(q));
    const c = q.campos.get(lig);
    q = c ? c.v : INDEF;
  }
  let fim;
  if (q === null) fim = 'nil';
  else if (q instanceof No && vistos.has(q)) fim = `(volta ao ${rotuloNo(q)})`;
  else if (q instanceof No && q.liberado) fim = '(nó liberado)';
  else if (q === INDEF) fim = '?';
  else if (q instanceof No) fim = '…';
  else fim = mostra(q, false);
  return partes.join(f.has('pred') ? ' ⇄ ' : ' → ') + ' → ' + fim;
}
function mostraVet(v) {
  const itens = [];
  if (v.hi !== null) {
    const n = v.hi - v.lo + 1, lim = Math.min(n, 30);
    for (let i = v.lo; i < v.lo + lim; i++) { const c = v.cels.get(i); itens.push(c ? mostra(c.v, false) : '?'); }
    if (n > lim) itens.push('…');
    return (v.lo !== 0 ? `(${v.lo}..${v.hi}) ` : '') + '[' + itens.join(', ') + ']';
  }
  const ks = [...v.cels.keys()].sort((a, b) => a - b);
  return '[' + ks.slice(0, 30).map(i => i + ': ' + mostra(v.cels.get(i).v, false)).join(', ') + (ks.length > 30 ? ', …' : '') + ']';
}
function mostra(v, cru) {
  if (v === undefined) return '';
  if (v === INDEF) return '?';
  if (v === null) return 'nil';
  if (v === VAZIO) return '∅';
  if (v === DEL) return 'DEL';
  if (typeof v === 'boolean') return v ? 'VERDADEIRO' : 'FALSO';
  if (typeof v === 'number') return fmtNum(v);
  if (typeof v === 'string') return cru ? v : "'" + v + "'";
  if (v instanceof No) return mostraNo(v);
  if (v instanceof Reg) return '{' + [...v.campos].map(([k, c]) => k + ': ' + mostra(c.v, false)).join(', ') + '}';
  if (v instanceof Vet) return mostraVet(v);
  return String(v);
}
function descV(v) {
  if (v === null) return 'nil';
  if (v instanceof No) return 'um ponteiro';
  if (v instanceof Reg) return 'um registro';
  if (v instanceof Vet) return 'um vetor';
  if (typeof v === 'string') return `o texto ${mostra(v, false)}`;
  if (typeof v === 'boolean') return mostra(v);
  if (typeof v === 'number') return `o número ${fmtNum(v)}`;
  return mostra(v, false);
}
function igual(a, b) {
  if (a === b) return true;
  if (a instanceof Reg && b instanceof Reg) {
    if (a.campos.size !== b.campos.size) return false;
    for (const [k, c] of a.campos) { const d = b.campos.get(k); if (!d || !igual(c.v, d.v)) return false; }
    return true;
  }
  if (a instanceof Vet && b instanceof Vet) {
    if (a.lo !== b.lo || a.hi !== b.hi) return false;
    const ks = new Set([...a.cels.keys(), ...b.cels.keys()]);
    for (const k of ks) { const x = a.cels.get(k), y = b.cels.get(k); if (!igual(x ? x.v : INDEF, y ? y.v : INDEF)) return false; }
    return true;
  }
  return false;
}
function copia(v) {
  if (v instanceof Reg) {
    const r = new Reg(v.tipo); r.fixo = v.fixo;
    for (const [k, c] of v.campos) { const d = new Celula(copia(c.v)); d.tipo = c.tipo; r.campos.set(k, d); }
    return r;
  }
  if (v instanceof Vet) {
    const w = new Vet(v.lo, v.hi, v.tipoElem);
    for (const [i, c] of v.cels) w.cels.set(i, new Celula(copia(c.v)));
    return w;
  }
  return v;
}
function distancia(a, b) {
  const m = a.length, n = b.length;
  if (Math.abs(m - n) > 3) return 99;
  let ant = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(ant[j] + 1, cur[j - 1] + 1, ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    ant = cur;
  }
  return ant[n];
}
function sugestao(nome, lista) {
  const low = nome.toLowerCase();
  const semAc = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  for (const x of lista) if (x !== nome && (x.toLowerCase() === low || semAc(x) === semAc(nome))) return x;
  let melhor = null, d = 99;
  const lim = nome.length <= 3 ? 1 : 2;
  for (const x of lista) {
    if (x === nome) continue;
    const dd = distancia(semAc(x), semAc(nome));
    if (dd < d) { d = dd; melhor = x; }
  }
  if (d <= lim) return melhor;
  const sn = semAc(nome);
  if (sn.length >= 3) for (const x of lista) { const sx = semAc(x); if (x !== nome && sx.length >= 3 && (sx.startsWith(sn) || sn.startsWith(sx))) return x; }
  return null;
}

/* ======================= embutidas ======================= */
const ehNum = v => typeof v === 'number';
const FUNCS = {
  resto: { n: 2, f(c, [a, b]) { this.nums(c, [a, b]); if (b === 0) throw this.erro('resto com divisor zero', c); return a % b; } },
  abs: { n: 1, f(c, [a]) { this.nums(c, [a]); return Math.abs(a); } },
  max: { n: 2, f(c, [a, b]) { this.nums(c, [a, b]); return Math.max(a, b); } },
  min: { n: 2, f(c, [a, b]) { this.nums(c, [a, b]); return Math.min(a, b); } },
  piso: { n: 1, f(c, [a]) { this.nums(c, [a]); return Math.floor(a); } },
  teto: { n: 1, f(c, [a]) { this.nums(c, [a]); return Math.ceil(a); } },
  trunc: { n: 1, f(c, [a]) { this.nums(c, [a]); return Math.trunc(a); } },
  raiz: { n: 1, f(c, [a]) { this.nums(c, [a]); if (a < 0) throw this.erro('raiz de número negativo', c); return Math.sqrt(a); } },
  comprimento: { n: 1, f(c, [s]) { if (typeof s !== 'string') throw this.erro(`comprimento é para textos, mas recebeu ${descV(s)}`, c); return s.length; } },
  ord: { n: 1, f(c, [s]) { if (typeof s !== 'string' || !s.length) throw this.erro('ord precisa de um caractere', c); return s.codePointAt(0); } },
  chr: { n: 1, f(c, [x]) { this.nums(c, [x]); return String.fromCodePoint(x); } },
  'maiúscula': { n: 1, f(c, [s]) { this.texto1(c, s); return s.toUpperCase(); } },
  'minúscula': { n: 1, f(c, [s]) { this.texto1(c, s); return s.toLowerCase(); } },
  'éLetra': { n: 1, f(c, [s]) { this.texto1(c, s); return s.length === 1 && /\p{L}/u.test(s); } },
  'éDígito': { n: 1, f(c, [s]) { this.texto1(c, s); return s.length === 1 && s >= '0' && s <= '9'; } },
  CriaLista: { n: -1, f(c, a) { return this.criaLista(a); } },
  CriaListaCirc: { n: -1, f(c, a) { return this.criaListaCirc(a); } },
  CriaListaDupla: { n: -1, f(c, a) { return this.criaListaDupla(a); } },
  CriaABB: { n: -1, f(c, a) { this.nums(c, a); return this.criaABB(a); } },
  CriaVetor: { n: -1, f(c, a) { return this.criaVetor(a, 0); } },
};
FUNCS.maiuscula = FUNCS['maiúscula'];
FUNCS.minuscula = FUNCS['minúscula'];
FUNCS.ehLetra = FUNCS['éLetra'];
FUNCS.ehDigito = FUNCS['éDígito'];
const PROCS = new Set(['escreva', 'novo', 'dispose']);
const EMB = new Set([...Object.keys(FUNCS), ...PROCS]);
const PRIMITIVOS = new Set(['inteiro', 'real', 'caractere', 'caracter', 'char', 'cadeia', 'string', 'texto', 'lógico', 'logico', 'booleano', 'tipo', 'qualquer', 'TpElem', 'TpItem']);

/* ======================= execução ======================= */
class Quadro {
  constructor(nome, sub, linhaChamada) {
    this.nome = nome; this.sub = sub; this.vars = new Map();
    this.resultado = sub ? new Celula(INDEF) : null;
    this.linhaChamada = linhaChamada; this.linha = 0;
  }
}
function rodaSinc(g) { let r = g.next(); while (!r.done) r = g.next(); return r.value; }

class Interp {
  constructor(prog, op) {
    op = op || {};
    this.prog = prog;
    this.subs = prog.subs;
    this.tipos = prog.tipos;
    this.saidaTxt = '';
    this.aoEscrever = op.aoEscrever || null;
    this.heap = [];
    this.proxId = 1;
    this.contNovo = 0;
    this.contDispose = 0;
    this.global = new Quadro('programa principal', null, 0);
    this.quadros = [this.global];
    this.consts = new Set(['DEL']);
    this.predef = new Set(['DEL']);
    this.global.vars.set('DEL', new Celula(DEL));
    this.passos = 0;
    this.limitePassos = op.limitePassos || 3000000;
    this.limiteTempo = op.limiteTempo || 6000;
    this.limiteRec = op.limiteRec || 400;
    this.modoPasso = !!op.modoPasso;
    this.t0 = Date.now();
  }
  get quadro() { return this.quadros[this.quadros.length - 1]; }

  erro(msg, no) {
    const q = this.quadro;
    const e = new ErroPseudo(msg, no && no.linha ? no.linha : q.linha, no ? no.col : 0, 'execução');
    e.bib = !!(no && no.bib);
    e.trecho = !!(no && no.trecho);
    e.pilha = this.quadros.map(x => ({ nome: x.nome, linha: x.linha, bib: !!(x.sub && x.sub.bib), linhaChamada: x.linhaChamada, sub: !!x.sub }));
    let lu = 0;
    if (no && !no.bib && !no.trecho) lu = e.linha;
    else for (let i = this.quadros.length - 1; i >= 0; i--) {
      const x = this.quadros[i];
      if (x.sub && !x.sub.bib) { lu = x.linha; break; }
      if (!x.sub && !e.trecho) { lu = x.linha; break; }
    }
    e.linhaUsuario = lu;
    if (e.bib) {
      const qb = [...this.quadros].reverse().find(x => x.sub && x.sub.bib);
      if (qb) e.message = `dentro de ${qb.nome} (função da biblioteca): ${msg}`;
    }
    return e;
  }
  conta(c) {
    if (++this.passos > this.limitePassos)
      throw this.erro(`o programa já executou ${this.limitePassos.toLocaleString('pt-BR')} passos e não terminou: provavelmente há um laço infinito (por exemplo, um enquanto que nunca avança o ponteiro com Q ← Q^.prox)`, c);
    if ((this.passos & 1023) === 0 && Date.now() - this.t0 > this.limiteTempo)
      throw this.erro(`o programa rodou por mais de ${Math.round(this.limiteTempo / 1000)} segundos sem terminar: provavelmente há um laço infinito`, c);
  }
  escrever(txt) { this.saidaTxt += txt; if (this.aoEscrever) this.aoEscrever(txt); }
  nums(c, vs) { for (const v of vs) if (!ehNum(v)) throw this.erro(`${c.nome} precisa de números, mas recebeu ${descV(v)}`, c); }
  texto1(c, s) { if (typeof s !== 'string') throw this.erro(`${c.nome} precisa de um caractere (texto), mas recebeu ${descV(s)}`, c); }

  /* ---------- programa ---------- */
  *rodarPrograma() {
    this.t0 = Date.now();
    for (const c of this.prog.consts) {
      if (c.ex.ger) throw this.erro('o valor de uma constante não pode chamar funções', c);
      const v = this.aval(c.ex);
      this.global.vars.set(c.nome, new Celula(v));
      this.consts.add(c.nome);
    }
    for (const c of this.prog.itens) {
      if (c.k === 'sub' || c.k === 'tipo' || c.k === 'const') continue;
      yield* this.cmd(c);
    }
  }
  executarTudo() { return rodaSinc(this.rodarPrograma()); }
  executarTrecho(src, op) {
    const noAtual = !!(op && op.noQuadroAtual);
    let itens;
    try { itens = new Parser(src, { repl: true, trecho: true }).programa(); }
    catch (e) { if (e instanceof ErroPseudo) { e.trecho = true; e.linhaUsuario = 0; } throw e; }
    for (const it of itens)
      if (it.k === 'sub' || it.k === 'tipo' || it.k === 'const') throw new ErroPseudo('no console só dá para executar comandos e expressões; defina funções, tipos e constantes no editor', it.linha, it.col, 'sintaxe');
    const salva = { modo: this.modoPasso, passos: this.passos, t0: this.t0, n: this.quadros.length, linha: this.quadro.linha };
    if (!noAtual) this.quadros = [this.global];
    this.modoPasso = false;
    this.passos = 0;
    this.t0 = Date.now();
    const q = this.quadro;
    let res = { temValor: false, valor: undefined };
    try {
      for (const c of itens) {
        if (c.k === 'expr') { if (!noAtual) q.linha = c.linha; const v = rodaSinc(this.avalG(c.ex)); res = { temValor: true, valor: v }; }
        else if (c.k === 'chama') {
          if (!noAtual) q.linha = c.linha;
          const v = rodaSinc(this.chamar(c.chamada, false));
          res = (this.subs.has(c.nome) && v !== undefined && v !== INDEF) ? { temValor: true, valor: v } : { temValor: false, valor: undefined };
        } else { rodaSinc(this.cmd(c)); res = { temValor: false, valor: undefined }; }
      }
    } finally {
      if (noAtual) {
        this.modoPasso = salva.modo; this.passos = salva.passos; this.t0 = salva.t0;
        this.quadros.length = salva.n; q.linha = salva.linha;
      }
    }
    return res;
  }
  *bloco(cmds) { for (const c of cmds) yield* this.cmd(c); }
  pausa(linha, extra) { const o = { linha, prof: this.quadros.length }; if (extra) Object.assign(o, extra); return o; }

  *cmd(c) {
    const q = this.quadro;
    q.linha = c.linha;
    this.conta(c);
    if (this.modoPasso && !c.bib && !c.trecho) yield this.pausa(c.linha);
    switch (c.k) {
      case 'atrib': {
        const v = yield* this.avalG(c.ex);
        if (c.alvo.k === 'deref') {
          const p = yield* this.avalG(c.alvo.obj);
          const no = this.alvoPtr(p, c.alvo.obj, c.alvo);
          if (!(v instanceof Reg)) throw this.erro(`${c.alvo.txt} é o nó inteiro (um registro): só dá para copiar outro registro para ele, como em ${c.alvo.txt} ← R^`, c);
          for (const [k, cel] of v.campos) {
            const d = no.campos.get(k);
            if (d) d.v = copia(cel.v); else no.campos.set(k, new Celula(copia(cel.v)));
          }
          return;
        }
        const cel = yield* this.celulaG(c.alvo, 'escrever');
        cel.v = copia(v);
        return;
      }
      case 'chama': {
        const r = yield* this.chamar(c.chamada, false);
        this.ultimo = r;
        return;
      }
      case 'se': {
        const v = yield* this.avalG(c.cond);
        this.logico(v, c.cond, 'do se');
        if (v) yield* this.bloco(c.entao);
        else if (c.senao) yield* this.bloco(c.senao);
        return;
      }
      case 'enquanto': {
        for (let prim = true; ; prim = false) {
          if (!prim) {
            q.linha = c.linha;
            this.conta(c);
            if (this.modoPasso && !c.bib && !c.trecho) yield this.pausa(c.linha);
          }
          const v = yield* this.avalG(c.cond);
          this.logico(v, c.cond, 'do enquanto');
          if (!v) return;
          yield* this.bloco(c.corpo);
        }
      }
      case 'para': {
        const cel = this.celVar(c.vr, 'escrever');
        const ini = yield* this.avalG(c.ini);
        const fim = yield* this.avalG(c.fim);
        const passo = c.passo ? yield* this.avalG(c.passo) : 1;
        if (!ehNum(ini)) throw this.erro(`o início do para precisa ser um número, mas ${c.ini.txt} vale ${mostra(ini)}`, c.ini);
        if (!ehNum(fim)) throw this.erro(`o fim do para precisa ser um número, mas ${c.fim.txt} vale ${mostra(fim)}`, c.fim);
        if (!ehNum(passo) || passo === 0) throw this.erro('o passo do para precisa ser um número diferente de zero', c.passo || c);
        let i = ini;
        for (let prim = true; ; prim = false) {
          if (!prim) {
            q.linha = c.linha;
            this.conta(c);
            if (this.modoPasso && !c.bib && !c.trecho) yield this.pausa(c.linha);
          }
          if (passo > 0 ? i > fim : i < fim) { cel.v = i; return; }
          cel.v = i;
          yield* this.bloco(c.corpo);
          i = (ehNum(cel.v) ? cel.v : i) + passo;
        }
      }
      case 'repita': {
        for (;;) {
          yield* this.bloco(c.corpo);
          q.linha = c.linhaAte;
          this.conta(c);
          if (this.modoPasso && !c.bib && !c.trecho) yield this.pausa(c.linhaAte);
          const v = yield* this.avalG(c.cond);
          this.logico(v, c.cond, 'do até');
          if (v) return;
        }
      }
      case 'decl': {
        for (const g of c.grupos) for (const nm of g.nomes) {
          if (q.sub && q.sub.params.some(p => p.nome === nm)) throw this.erro(`${nm} já é parâmetro de ${q.sub.nome}; não declare de novo`, c);
          if (q === this.global && this.consts.has(nm)) throw this.erro(`${nm} já é uma constante`, c);
          const cel = new Celula(this.instancia(g.tipo, c));
          cel.tipo = g.tipo;
          q.vars.set(nm, cel);
        }
        return;
      }
      case 'expr': {
        this.ultimo = yield* this.avalG(c.ex);
        return;
      }
      default: return;
    }
  }

  /* ---------- chamadas ---------- */
  *chamar(c, comoExpr) {
    const nome = c.nome;
    if (PROCS.has(nome)) {
      if (comoExpr) throw this.erro(`${nome} é um procedimento: não devolve valor para usar numa expressão`, c);
      return yield* this.procEmbutido(c);
    }
    if (FUNCS[nome]) {
      const args = [];
      for (const a of c.args) args.push(yield* this.avalG(a));
      return this.funcEmbutida(c, args);
    }
    const sub = this.subs.get(nome);
    if (!sub) throw this.erroSemSub(c);
    if (c.args.length !== sub.params.length) {
      const ps = sub.params.map(p => p.nome).join(', ');
      throw this.erro(`${nome} recebe ${sub.params.length} parâmetro${sub.params.length === 1 ? '' : 's'} (${ps}), mas foi chamada com ${c.args.length}`, c);
    }
    const cels = [];
    for (const a of c.args) {
      if ((a.k === 'var' && !this.consts.has(a.nome) && !this.subs.has(a.nome)) || a.k === 'campo' || a.k === 'indice') cels.push(yield* this.celulaG(a, 'ref'));
      else cels.push(new Celula(copia(yield* this.avalG(a))));
    }
    if (this.quadros.length > this.limiteRec)
      throw this.erro(`a recursão passou de ${this.limiteRec} chamadas aninhadas: confira o caso base (a condição que faz a recursão parar) e se cada chamada recebe um problema menor`, c);
    const q = new Quadro(nome, sub, c.linha);
    for (let i = 0; i < sub.params.length; i++) q.vars.set(sub.params[i].nome, cels[i]);
    this.quadros.push(q);
    yield* this.bloco(sub.corpo);
    if (this.modoPasso && !sub.bib && !c.trecho) {
      q.linha = sub.linha;
      yield this.pausa(sub.linha, { evento: 'retorno', nome, valor: q.resultado.v, func: comoExpr });
    }
    this.quadros.pop();
    const r = q.resultado.v;
    if (comoExpr && r === INDEF)
      throw this.erro(`a função ${nome} terminou sem dar valor ao próprio nome. Para devolver o resultado, ela precisa executar ${nome} ← ... antes de terminar (em todos os caminhos)`, c);
    return r;
  }
  *procEmbutido(c) {
    const nome = c.nome;
    if (nome === 'escreva') {
      const partes = [];
      for (const a of c.args) partes.push(mostra(yield* this.avalG(a), true));
      this.escrever(partes.join(' ') + '\n');
      return undefined;
    }
    if (c.args.length !== 1) throw this.erro(`${nome} recebe exatamente um ponteiro, como em ${nome}(Q)`, c);
    const a = c.args[0];
    if (nome === 'novo') {
      if (!LVAL.has(a.k)) throw this.erro(`novo precisa de uma variável ponteiro, como novo(Q) ou novo(P^.prox); ${a.txt} não serve`, c);
      const cel = yield* this.celulaG(a, 'escrever');
      cel.v = this.novoNo(cel, !!c.bib);
      return undefined;
    }
    const v = yield* this.avalG(a);
    if (v === null) throw this.erro(`dispose(${a.txt}): ${a.txt} é nil, não há nó para liberar`, c);
    if (!(v instanceof No)) throw this.erro(`dispose precisa de um ponteiro, mas ${a.txt} vale ${mostra(v)}`, c);
    if (v.liberado) throw this.erro(`dispose(${a.txt}): este nó já tinha sido liberado antes (dispose duas vezes no mesmo nó)`, c);
    v.liberado = true;
    this.contDispose++;
    return undefined;
  }
  funcEmbutida(c, args) {
    const f = FUNCS[c.nome];
    if (f.n >= 0 && args.length !== f.n) throw this.erro(`${c.nome} recebe ${f.n} valor${f.n === 1 ? '' : 'es'}, mas foi chamada com ${args.length}`, c);
    return f.f.call(this, c, args);
  }
  erroSemSub(c) {
    const nome = c.nome;
    const cands = [...this.subs.keys(), ...Object.keys(FUNCS), ...PROCS];
    const s = sugestao(nome, cands);
    let msg = `não existe função ou procedimento chamado ${nome}`;
    if (s) msg += `. Você quis dizer ${s}?` + (s.toLowerCase() === nome.toLowerCase() ? ' (maiúsculas e minúsculas fazem diferença)' : '');
    else if (this.quadros.length === 1 && !c.trecho && c.args.every(a => a.k === 'var'))
      msg += `. Se esta linha era o cabeçalho de ${nome}, o corpo precisa vir nas linhas de baixo, mais à direita (indentado).`;
    return this.erro(msg, c);
  }

  /* ---------- memória ---------- */
  resolveTipo(t) {
    let k = 0;
    while (t && t.k === 'nome' && !PRIMITIVOS.has(t.nome) && k++ < 30) {
      const d = this.tipos.get(t.nome);
      if (!d) return null;
      t = d.def;
    }
    return t;
  }
  instancia(t, ctx, prof) {
    prof = prof || 0;
    if (prof > 25) throw this.erro('tipo recursivo demais (um registro que contém a si mesmo sem ser por ponteiro?)', ctx);
    switch (t.k) {
      case 'ptr': return INDEF;
      case 'vet': {
        const lo = this.aval(t.lo), hi = this.aval(t.hi);
        if (!Number.isInteger(lo) || !Number.isInteger(hi)) throw this.erro('os limites do vetor precisam ser inteiros', ctx);
        if (hi < lo) throw this.erro(`vetor[${lo}..${hi}]: o limite de cima é menor que o de baixo`, ctx);
        if (hi - lo > 200000) throw this.erro('vetor grande demais para este ambiente', ctx);
        const el = this.resolveTipo(t.el);
        return new Vet(lo, hi, el && (el.k === 'reg' || el.k === 'vet') ? t.el : null);
      }
      case 'reg': {
        const r = new Reg(null);
        r.fixo = true;
        for (const f of t.campos) { const c = new Celula(this.instancia(f.tipo, ctx, prof + 1)); c.tipo = f.tipo; r.campos.set(f.nome, c); }
        return r;
      }
      case 'nome': {
        if (PRIMITIVOS.has(t.nome)) return INDEF;
        const d = this.tipos.get(t.nome);
        if (!d) {
          const s = sugestao(t.nome, [...this.tipos.keys(), 'inteiro', 'real', 'caractere', 'cadeia', 'lógico']);
          throw this.erro(`o tipo ${t.nome} não foi declarado` + (s ? `. Você quis dizer ${s}?` : `. Declare antes com: tipo ${t.nome} = registro início ... fim;`), ctx);
        }
        const v = this.instancia(d.def, ctx, prof + 1);
        if (v instanceof Reg) v.tipo = t.nome;
        return v;
      }
    }
    return INDEF;
  }
  novoNo(cel, bib) {
    const no = new No(this.proxId++);
    let nomeT = null;
    if (cel.tipo && cel.tipo.k === 'ptr' && cel.tipo.alvo.k === 'nome') nomeT = cel.tipo.alvo.nome;
    if (!nomeT) nomeT = bib ? this.prog.tipoNoBib : this.prog.tipoNo;
    let def = null;
    if (nomeT) {
      const d = (bib ? this.prog.tiposBib.get(nomeT) : null) || this.tipos.get(nomeT);
      def = d ? (d.def.k === 'nome' ? this.resolveTipo(d.def) : d.def) : null;
    }
    if (def && def.k === 'reg') {
      for (const f of def.campos) { const c = new Celula(this.instancia(f.tipo, null)); c.tipo = f.tipo; no.campos.set(f.nome, c); }
      no.tipo = nomeT;
      no.fixo = true;
    }
    this.heap.push(no);
    this.contNovo++;
    return no;
  }
  criaNo(campos, tipo) {
    const no = new No(this.proxId++);
    no.tipo = tipo || null;
    no.fixo = true;
    for (const k of Object.keys(campos)) no.campos.set(k, new Celula(campos[k]));
    this.heap.push(no);
    return no;
  }
  criaLista(vals) { let p = null; for (let i = vals.length - 1; i >= 0; i--) p = this.criaNo({ info: vals[i], prox: p }, 'TpNó'); return p; }
  criaListaCirc(vals) {
    if (!vals.length) return null;
    const nos = vals.map(v => this.criaNo({ info: v, prox: null }, 'TpNó'));
    nos.forEach((n, i) => { n.campos.get('prox').v = nos[(i + 1) % nos.length]; });
    return nos[nos.length - 1];
  }
  criaListaDupla(vals) {
    const nos = vals.map(v => this.criaNo({ info: v, pred: null, suc: null }, 'TpNóDuplo'));
    nos.forEach((n, i) => { n.campos.get('pred').v = i ? nos[i - 1] : null; n.campos.get('suc').v = i < nos.length - 1 ? nos[i + 1] : null; });
    return nos.length ? nos[0] : null;
  }
  criaArvore(spec) {
    if (spec === null || spec === undefined) return null;
    if (!Array.isArray(spec)) spec = [spec, null, null];
    const [v, l, r] = spec;
    return this.criaNo({ info: v, esq: this.criaArvore(l), dir: this.criaArvore(r) }, 'TpNó');
  }
  criaABB(vals) {
    let raiz = null;
    for (const v of vals) {
      const n = this.criaNo({ info: v, esq: null, dir: null }, 'TpNó');
      if (!raiz) { raiz = n; continue; }
      let q = raiz;
      for (;;) {
        const lado = v < q.campos.get('info').v ? 'esq' : 'dir';
        const c = q.campos.get(lado);
        if (c.v === null) { c.v = n; break; }
        q = c.v;
      }
    }
    return raiz;
  }
  criaVetor(vals, lo, tam) {
    lo = lo || 0;
    const n = Math.max(vals.length, tam || 0);
    const vt = new Vet(lo, lo + Math.max(n, 1) - 1, null);
    vals.forEach((v, i) => vt.cels.set(lo + i, new Celula(v)));
    return vt;
  }

  /* ---------- variáveis ---------- */
  celVar(e, modo) {
    const n = e.nome, q = this.quadro;
    let c = q.vars.get(n);
    if (c) {
      if (modo === 'escrever' && q === this.global && this.consts.has(n)) throw this.erro(`${n} é uma constante: não pode receber outro valor`, e);
      return c;
    }
    if (q.sub && n === q.sub.nome) return q.resultado;
    if (modo !== 'escrever' && q !== this.global) { c = this.global.vars.get(n); if (c) return c; }
    if (modo === 'ler') throw this.erroNaoExiste(e);
    if (this.consts.has(n)) throw this.erro(`${n} é uma constante: não pode receber outro valor`, e);
    if (this.subs.has(n) || EMB.has(n)) {
      if (q.sub) throw this.erro(`${n} é o nome de outra função. Aqui você está dentro de ${q.sub.nome}: para devolver o resultado, use ${q.sub.nome} ← ...`, e);
      throw this.erro(`${n} é o nome de uma função; só dentro dela é que ${n} ← ... define o valor que ela devolve`, e);
    }
    c = new Celula(INDEF);
    q.vars.set(n, c);
    return c;
  }
  erroNaoExiste(e) {
    const n = e.nome, q = this.quadro;
    if (this.subs.has(n) || FUNCS[n]) return this.erro(`${n} é uma função: para chamá-la use parênteses, como em ${n}(...)`, e);
    const vis = [...q.vars.keys(), ...(q !== this.global ? [...this.global.vars.keys()] : []), ...(q.sub ? [q.sub.nome] : [])].filter(x => !this.predef.has(x));
    const s = sugestao(n, vis);
    let msg = q.sub ? `${n} não existe dentro de ${q.sub.nome}: não é parâmetro e nenhuma linha anterior deu valor a ${n}` : `${n} não existe: nenhuma linha anterior deu valor a ${n}`;
    if (s) msg += `. Você quis dizer ${s}?` + (s.toLowerCase() === n.toLowerCase() ? ' (maiúsculas e minúsculas fazem diferença)' : '');
    return this.erro(msg, e);
  }
  lerVar(e) {
    const c = this.celVar(e, 'ler');
    if (c.v === INDEF) {
      const q = this.quadro;
      if (q.sub && c === q.resultado) throw this.erro(`${e.nome} ainda não recebeu valor (é o valor que a função ${e.nome} vai devolver)`, e);
      throw this.erro(`${e.nome} ainda não recebeu valor`, e);
    }
    return c.v;
  }
  lerCel(c, e) {
    if (c.v !== INDEF) return c.v;
    let msg = `${e.txt} ainda não recebeu valor`;
    if (e.k === 'campo' && /^(prox|próx|suc|pred|ant|esq|dir)$/.test(e.nome)) msg += '. Todo nó criado com novo precisa ter os ponteiros preenchidos (nem que seja com nil) antes de serem lidos.';
    throw this.erro(msg, e);
  }
  alvoPtr(p, eObj, e) {
    if (p instanceof No) {
      if (p.liberado) throw this.erro(`${eObj.txt} aponta para um nó que já foi liberado com dispose (ponteiro pendente)`, e);
      return p;
    }
    if (p === null) throw this.erro(`${eObj.txt} é nil (não aponta para nenhum nó), então ${eObj.txt}^ não existe. Confira se a condição testa nil antes de usar ^.`, e);
    throw this.erro(`${eObj.txt} não é um ponteiro (vale ${mostra(p)}), então não dá para usar ^ nele`, e);
  }
  regDeNo(no) {
    const r = new Reg(no.tipo);
    r.fixo = no.fixo;
    for (const [k, c] of no.campos) r.campos.set(k, new Celula(copia(c.v)));
    return r;
  }
  celCampo(cont, e, criar) {
    if (cont instanceof No && cont.liberado) throw this.erro(`${e.obj.txt} aponta para um nó que já foi liberado com dispose; o campo ${e.nome} não existe mais`, e);
    let c = cont.campos.get(e.nome);
    if (c) return c;
    const lista = [...cont.campos.keys()];
    const s = sugestao(e.nome, lista);
    const dica = s ? ` Você quis dizer ${s}?` + (s.toLowerCase() === e.nome.toLowerCase() ? ' (maiúsculas e minúsculas fazem diferença)' : '') : '';
    const onde = cont instanceof No ? (cont.tipo ? `o nó (do tipo ${cont.tipo})` : 'o nó') : (cont.tipo ? `o registro (do tipo ${cont.tipo})` : 'o registro');
    if (!criar) {
      if (lista.length) throw this.erro(`${e.txt}: ${onde} não tem o campo ${e.nome}. Campos: ${lista.join(', ')}.${dica}`, e);
      throw this.erro(`${e.txt} ainda não recebeu valor`, e);
    }
    if (cont.fixo) throw this.erro(`${e.txt}: ${onde} não tem o campo ${e.nome}. Campos: ${lista.join(', ')}.${dica}`, e);
    c = new Celula(INDEF);
    cont.campos.set(e.nome, c);
    return c;
  }
  regDaCel(c, o, criar, ctx) {
    const v = c.v;
    if (v instanceof Reg) return v;
    if (v === INDEF) {
      if (criar) { const r = new Reg(null); c.v = r; return r; }
      throw this.erro(`${o.txt} ainda não recebeu valor`, o);
    }
    if (v instanceof No || v === null) throw this.erro(`${o.txt} é um ponteiro, não um registro: para chegar ao campo do nó apontado use ${o.txt}^.${ctx.nome}`, ctx);
    throw this.erro(`${o.txt} vale ${mostra(v)}, que não é um registro; não tem o campo ${ctx.nome}`, ctx);
  }
  baseDaCel(c, o, criar) {
    const v = c.v;
    if (v instanceof Vet || typeof v === 'string') return v;
    if (v === INDEF) {
      if (criar) { const vt = new Vet(0, null, null); c.v = vt; return vt; }
      throw this.erro(`${o.txt} ainda não recebeu valor`, o);
    }
    throw this.erro(`${o.txt} não é um vetor (vale ${mostra(v)}), então não dá para usar [ ] nele`, o);
  }
  celIdx(base, i, e, criar, modo) {
    if (typeof i !== 'number' || !Number.isInteger(i))
      throw this.erro(`o índice de ${e.obj.txt} precisa ser um número inteiro, mas ${e.idx.txt} vale ${mostra(i)}` + (typeof i === 'number' ? ' (para dividir inteiros use div)' : ''), e);
    if (typeof base === 'string') {
      if (criar && modo !== 'ref') throw this.erro('não dá para mudar uma letra de um texto', e);
      if (i < 1 || i > base.length) throw this.erro(`${e.txt}: o texto ${e.obj.txt} tem ${base.length} caractere${base.length === 1 ? '' : 's'} (posições 1 a ${base.length}); a posição ${i} não existe`, e);
      return new Celula(base[i - 1]);
    }
    if (base.hi !== null && (i < base.lo || i > base.hi)) throw this.erro(`${e.txt}: o índice ${i} está fora do vetor ${e.obj.txt}, que vai de ${base.lo} a ${base.hi}`, e);
    let c = base.cels.get(i);
    if (!c) {
      if (!criar && !base.tipoElem) return new Celula(INDEF);
      c = new Celula(base.tipoElem ? this.instancia(base.tipoElem, e) : INDEF);
      base.cels.set(i, c);
    }
    return c;
  }
  celula(e, modo) {
    switch (e.k) {
      case 'var': return this.celVar(e, modo);
      case 'campo': return this.celCampo(this.container(e.obj, modo, e), e, modo !== 'ler');
      case 'indice': { const base = this.baseIdx(e.obj, modo, e); return this.celIdx(base, this.aval(e.idx), e, modo !== 'ler', modo); }
    }
    throw this.erro(`${e.txt} não é uma variável`, e);
  }
  *celulaG(e, modo) {
    if (!e.ger) return this.celula(e, modo);
    switch (e.k) {
      case 'campo': return this.celCampo(yield* this.containerG(e.obj, modo, e), e, modo !== 'ler');
      case 'indice': { const base = yield* this.baseIdxG(e.obj, modo, e); const i = yield* this.avalG(e.idx); return this.celIdx(base, i, e, modo !== 'ler', modo); }
    }
    throw this.erro(`${e.txt} não é uma variável`, e);
  }
  container(o, modo, ctx) {
    if (o.k === 'deref') return this.alvoPtr(this.aval(o.obj), o.obj, o);
    if (LVAL.has(o.k)) return this.regDaCel(this.celula(o, modo === 'ler' ? 'ler' : 'ref'), o, modo !== 'ler', ctx);
    const v = this.aval(o);
    if (v instanceof Reg) return v;
    if (v instanceof No || v === null) throw this.erro(`${o.txt} é um ponteiro: para chegar ao campo do nó use ${o.txt}^.${ctx.nome}`, ctx);
    throw this.erro(`${o.txt} não é um registro, então não tem o campo ${ctx.nome}`, ctx);
  }
  *containerG(o, modo, ctx) {
    if (!o.ger) return this.container(o, modo, ctx);
    if (o.k === 'deref') { const p = yield* this.avalG(o.obj); return this.alvoPtr(p, o.obj, o); }
    if (LVAL.has(o.k)) return this.regDaCel(yield* this.celulaG(o, modo === 'ler' ? 'ler' : 'ref'), o, modo !== 'ler', ctx);
    const v = yield* this.avalG(o);
    if (v instanceof Reg) return v;
    if (v instanceof No || v === null) throw this.erro(`${o.txt} é um ponteiro: para chegar ao campo do nó use ${o.txt}^.${ctx.nome}`, ctx);
    throw this.erro(`${o.txt} não é um registro, então não tem o campo ${ctx.nome}`, ctx);
  }
  baseIdx(o, modo, ctx) {
    if (LVAL.has(o.k)) return this.baseDaCel(this.celula(o, modo === 'ler' ? 'ler' : 'ref'), o, modo !== 'ler');
    const v = this.aval(o);
    if (v instanceof Vet || typeof v === 'string') return v;
    throw this.erro(`${o.txt} não é um vetor, então não dá para usar [ ] nele`, ctx);
  }
  *baseIdxG(o, modo, ctx) {
    if (!o.ger) return this.baseIdx(o, modo, ctx);
    if (LVAL.has(o.k)) return this.baseDaCel(yield* this.celulaG(o, modo === 'ler' ? 'ler' : 'ref'), o, modo !== 'ler');
    const v = yield* this.avalG(o);
    if (v instanceof Vet || typeof v === 'string') return v;
    throw this.erro(`${o.txt} não é um vetor, então não dá para usar [ ] nele`, ctx);
  }

  /* ---------- expressões ---------- */
  logico(v, e, onde) {
    if (typeof v === 'boolean') return;
    const dica = (v instanceof No || v === null) ? ' Para testar um ponteiro, compare com nil, como em Q <> nil.' : '';
    const quem = onde === 'E' || onde === 'OU' ? `o operador ${onde} precisa de VERDADEIRO ou FALSO dos dois lados` : `a condição ${onde} precisa dar VERDADEIRO ou FALSO`;
    throw this.erro(`${quem}, mas ${e.txt} vale ${mostra(v)}.${dica}`, e);
  }
  nums2(e, a, b, op) {
    if (!ehNum(a) || !ehNum(b)) throw this.erro(`a operação ${op} precisa de números, mas recebeu ${descV(ehNum(a) ? b : a)} (em ${e.txt})`, e);
  }
  binop(e, a, b) {
    const op = e.op;
    switch (op) {
      case '=': return igual(a, b);
      case '<>': return !igual(a, b);
      case '<': case '<=': case '>': case '>=': {
        if (!((ehNum(a) && ehNum(b)) || (typeof a === 'string' && typeof b === 'string'))) {
          const pt = a === null || b === null || a instanceof No || b instanceof No;
          throw this.erro(`não dá para comparar ${descV(a)} com ${descV(b)} usando ${op}` + (pt ? '. Ponteiros só se comparam com = e <> (por exemplo, Q <> nil).' : ''), e);
        }
        return op === '<' ? a < b : op === '<=' ? a <= b : op === '>' ? a > b : a >= b;
      }
      case '+':
        if (ehNum(a) && ehNum(b)) return a + b;
        if (typeof a === 'string' && (typeof b === 'string' || ehNum(b))) return a + mostra(b, true);
        if (typeof b === 'string' && ehNum(a)) return mostra(a, true) + b;
        throw this.erro(`não dá para somar ${descV(a)} com ${descV(b)}`, e);
      case '-': case '*':
        this.nums2(e, a, b, op);
        return op === '-' ? a - b : a * b;
      case '/':
        this.nums2(e, a, b, op);
        if (b === 0) throw this.erro(`divisão por zero em ${e.txt}`, e);
        return a / b;
      case 'div': case 'mod':
        this.nums2(e, a, b, op);
        if (b === 0) throw this.erro(`divisão por zero em ${e.txt}`, e);
        if (!Number.isInteger(a) || !Number.isInteger(b)) throw this.erro(`${op} é para números inteiros (em ${e.txt})`, e);
        return op === 'div' ? Math.trunc(a / b) : a % b;
    }
    throw new Error('operador desconhecido ' + op);
  }
  unop(e, a) {
    if (e.op === 'NÃO') { this.logico(a, e.a, 'do NÃO'); return !a; }
    if (!ehNum(a)) throw this.erro(`o sinal de menos precisa de um número, mas ${e.a.txt} vale ${mostra(a)}`, e);
    return -a;
  }
  aval(e) {
    switch (e.k) {
      case 'lit': return e.v;
      case 'var': return this.lerVar(e);
      case 'campo': case 'indice': return this.lerCel(this.celula(e, 'ler'), e);
      case 'deref': return this.regDeNo(this.alvoPtr(this.aval(e.obj), e.obj, e));
      case 'un': return this.unop(e, this.aval(e.a));
      case 'bin': {
        if (e.op === 'E' || e.op === 'OU') {
          const a = this.aval(e.a);
          this.logico(a, e.a, e.op);
          if (e.op === 'E' ? !a : a) return a;
          const b = this.aval(e.b);
          this.logico(b, e.b, e.op);
          return b;
        }
        return this.binop(e, this.aval(e.a), this.aval(e.b));
      }
      case 'chamada': {
        if (PROCS.has(e.nome)) throw this.erro(`${e.nome} é um procedimento: não devolve valor para usar numa expressão`, e);
        if (!FUNCS[e.nome]) return rodaSinc(this.chamar(e, true));
        return this.funcEmbutida(e, e.args.map(a => this.aval(a)));
      }
    }
    throw new Error('expressão desconhecida ' + e.k);
  }
  *avalG(e) {
    if (!e.ger) return this.aval(e);
    switch (e.k) {
      case 'chamada': return yield* this.chamar(e, true);
      case 'campo': case 'indice': return this.lerCel(yield* this.celulaG(e, 'ler'), e);
      case 'deref': { const p = yield* this.avalG(e.obj); return this.regDeNo(this.alvoPtr(p, e.obj, e)); }
      case 'un': return this.unop(e, yield* this.avalG(e.a));
      case 'bin': {
        if (e.op === 'E' || e.op === 'OU') {
          const a = yield* this.avalG(e.a);
          this.logico(a, e.a, e.op);
          if (e.op === 'E' ? !a : a) return a;
          const b = yield* this.avalG(e.b);
          this.logico(b, e.b, e.op);
          return b;
        }
        const a = yield* this.avalG(e.a);
        const b = yield* this.avalG(e.b);
        return this.binop(e, a, b);
      }
    }
    return this.aval(e);
  }
}

/* ======================= bibliotecas ======================= */
const BIBLIOTECAS = {
  pilha: `{ Pilha com alocação dinâmica (lista ligada), como nos Slides 02 }
tipo TpNó = registro
               início
                  info : tipo;
                  prox : ^TpNó;
               fim;

tipo TpPilha = registro
                  início
                     Topo : ^TpNó;
                  fim;

InicializaPilha(P);
   P.Topo ← nil;

PilhaVazia(P);
   PilhaVazia ← P.Topo = nil;

PilhaCheia(P);
   PilhaCheia ← FALSO;

Empilha(P, x);
   novo(Q);
   Q^.info ← x;
   Q^.prox ← P.Topo;
   P.Topo ← Q;

Desempilha(P, x);
   se NÃO PilhaVazia(P)
   então  Q ← P.Topo;
          x ← Q^.info;
          P.Topo ← Q^.prox;
          dispose(Q);

ElementoDoTopo(P);
   ElementoDoTopo ← P.Topo^.info;
`,
  fila: `{ Fila com alocação dinâmica (lista ligada), como nos Slides 02 }
tipo TpNó = registro
               início
                  info : tipo;
                  prox : ^TpNó;
               fim;

tipo TpFila = registro
                 início
                    Início : ^TpNó;
                    Fim : ^TpNó;
                 fim;

InicializaFila(Q);
   Q.Início ← nil;
   Q.Fim ← nil;

FilaVazia(Q);
   FilaVazia ← Q.Início = nil;

FilaCheia(Q);
   FilaCheia ← FALSO;

InsereFila(Q, x);
   novo(N);
   N^.info ← x;
   N^.prox ← nil;
   se Q.Início = nil
   então  Q.Início ← N
   senão  Q.Fim^.prox ← N;
   Q.Fim ← N;

RemoveFila(Q, x);
   se NÃO FilaVazia(Q)
   então  N ← Q.Início;
          x ← N^.info;
          Q.Início ← N^.prox;
          se Q.Início = nil
          então  Q.Fim ← nil;
          dispose(N);

PrimeiroDaFila(Q);
   PrimeiroDaFila ← Q.Início^.info;
`,
  filadupla: `{ Fila dupla em lista duplamente ligada: todas as operações em tempo constante }
tipo TpNóDuplo = registro
                    início
                       info : tipo;
                       pred, suc : ^TpNóDuplo;
                    fim;

tipo TpFilaDupla = registro
                      início
                         Esq : ^TpNóDuplo;
                         Dir : ^TpNóDuplo;
                      fim;

InicializaFilaDupla(D);
   D.Esq ← nil;
   D.Dir ← nil;

FilaDuplaVazia(D);
   FilaDuplaVazia ← D.Esq = nil;

InsereEsquerdaFilaDupla(D, x);
   novo(N);
   N^.info ← x;
   N^.pred ← nil;
   N^.suc ← D.Esq;
   se D.Esq = nil
   então  D.Dir ← N
   senão  D.Esq^.pred ← N;
   D.Esq ← N;

InsereDireitaFilaDupla(D, x);
   novo(N);
   N^.info ← x;
   N^.suc ← nil;
   N^.pred ← D.Dir;
   se D.Dir = nil
   então  D.Esq ← N
   senão  D.Dir^.suc ← N;
   D.Dir ← N;

RemoveEsquerdaFilaDupla(D, x);
   se NÃO FilaDuplaVazia(D)
   então  N ← D.Esq;
          x ← N^.info;
          D.Esq ← N^.suc;
          se D.Esq = nil
          então  D.Dir ← nil
          senão  D.Esq^.pred ← nil;
          dispose(N);

RemoveDireitaFilaDupla(D, x);
   se NÃO FilaDuplaVazia(D)
   então  N ← D.Dir;
          x ← N^.info;
          D.Dir ← N^.pred;
          se D.Dir = nil
          então  D.Esq ← nil
          senão  D.Dir^.suc ← nil;
          dispose(N);

ElementoEsquerdaFilaDupla(D);
   ElementoEsquerdaFilaDupla ← D.Esq^.info;

ElementoDireitaFilaDupla(D);
   ElementoDireitaFilaDupla ← D.Dir^.info;
`,
};
const cacheBib = new Map();
function parseBib(nome) {
  if (!cacheBib.has(nome)) {
    const src = BIBLIOTECAS[nome];
    if (src == null) throw new Error('biblioteca desconhecida: ' + nome);
    cacheBib.set(nome, new Parser(src, { bib: true }).programa());
  }
  return cacheBib.get(nome);
}
function tipoAutoRef(origem) {
  const cands = [];
  for (const [nome, d] of origem) {
    const def = d.def;
    if (def.k === 'reg' && def.campos.some(f => f.tipo.k === 'ptr' && f.tipo.alvo.k === 'nome' && f.tipo.alvo.nome === nome)) cands.push(nome);
  }
  return cands.length === 1 ? cands[0] : null;
}
function compilar(fonte, bibs) {
  fonte = String(fonte || '').normalize('NFC');
  const tipos = new Map(), subs = new Map(), consts = [];
  const tiposBib = new Map();
  for (const b of bibs || []) {
    for (const it of parseBib(b)) {
      if (it.k === 'tipo') { tipos.set(it.nome, it); tiposBib.set(it.nome, it); }
      else if (it.k === 'sub') subs.set(it.nome, it);
      else if (it.k === 'const') consts.push(it);
    }
  }
  const itens = new Parser(fonte, {}).programa();
  const vistos = new Map(), tiposUsu = new Map();
  const errS = (msg, it) => { const e = new ErroPseudo(msg, it.linha, it.col, 'sintaxe'); return e; };
  for (const it of itens) {
    if (it.k === 'sub') {
      if (EMB.has(it.nome)) throw errS(`${it.nome} já é uma função pronta do ambiente; escolha outro nome`, it);
      if (vistos.has(it.nome)) throw errS(`${it.nome} já foi definida na linha ${vistos.get(it.nome)}: cada função ou procedimento só pode ser definido uma vez`, it);
      if (it.params.some(p => p.nome === it.nome)) throw errS(`o parâmetro ${it.nome} tem o mesmo nome da função; escolha outro nome para o parâmetro`, it);
      vistos.set(it.nome, it.linha);
      subs.set(it.nome, it);
    } else if (it.k === 'tipo') {
      if (tiposUsu.has(it.nome)) throw errS(`o tipo ${it.nome} já foi declarado na linha ${tiposUsu.get(it.nome).linha}`, it);
      tiposUsu.set(it.nome, it);
      tipos.set(it.nome, it);
    } else if (it.k === 'const') {
      if (consts.some(c => c.nome === it.nome && !c.bib)) throw errS(`a constante ${it.nome} já foi declarada`, it);
      for (let i = consts.length - 1; i >= 0; i--) if (consts[i].nome === it.nome) consts.splice(i, 1);
      consts.push(it);
    }
  }
  return { itens, subs, tipos, tiposBib, consts, tipoNo: tipoAutoRef(tiposUsu), tipoNoBib: tipoAutoRef(tiposBib), fonte, bibs: bibs || [] };
}
function verificarSintaxe(fonte, bibs) {
  try { compilar(fonte, bibs); return null; } catch (e) { if (e instanceof ErroPseudo) return e; throw e; }
}

/* ======================= testes ======================= */
class Falha extends Error { constructor(m) { super(m); this.name = 'Falha'; } }
const fmtLista = a => (a.length ? a.map(x => mostraJS(x)).join(' → ') + ' → nil' : 'nil (lista vazia)');
function jsDe(v) {
  if (v === null || typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') return v;
  if (v === INDEF) return '?';
  return mostra(v, false);
}
function mostraJS(v) {
  if (v === null) return 'nil';
  if (typeof v === 'boolean') return v ? 'VERDADEIRO' : 'FALSO';
  if (typeof v === 'string') return "'" + v + "'";
  if (typeof v === 'number') return fmtNum(v);
  if (Array.isArray(v)) return '[' + v.map(mostraJS).join(', ') + ']';
  return String(v);
}
function igualJS(a, b) {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => igualJS(x, b[i]));
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) < 1e-9;
  return a === b;
}
const normaliza = s => String(s).trim().split(/\s+/).filter(Boolean).join(' ');

class Teste {
  constructor(ip) { this.ip = ip; this.n0 = ip.contNovo; this.d0 = ip.contDispose; }
  def(nome, v) { this.ip.global.vars.set(nome, new Celula(v)); return v; }
  get(nome) { const c = this.ip.global.vars.get(nome); if (!c) throw new Falha(`a variável ${nome} não existe`); return c.v; }
  exec(src) { const a = this.ip.saidaTxt.length; this.ip.executarTrecho(src); return this.ip.saidaTxt.slice(a); }
  val(src) {
    const r = this.ip.executarTrecho(src);
    if (!r.temValor) throw new Falha(`${src} não devolveu valor (a função precisa terminar com ${src.split('(')[0]} ← ...)`);
    return r.valor;
  }
  zera() { this.n0 = this.ip.contNovo; this.d0 = this.ip.contDispose; }
  novos() { return this.ip.contNovo - this.n0; }
  liberados() { return this.ip.contDispose - this.d0; }
  lista(a) { return this.ip.criaLista(a); }
  circ(a) { return this.ip.criaListaCirc(a); }
  dupla(a) { return this.ip.criaListaDupla(a); }
  arv(spec) { return this.ip.criaArvore(spec); }
  abb(a) { return this.ip.criaABB(a); }
  vetor(a, tam, lo) { return this.ip.criaVetor(a, lo || 0, tam); }
  reg(obj, tipo) {
    const r = new Reg(tipo || null);
    for (const k of Object.keys(obj)) r.campos.set(k, new Celula(obj[k]));
    return r;
  }
  ptr(x) { return typeof x === 'string' ? this.get(x) : x; }
  nos(p, lig) {
    lig = lig || 'prox';
    const out = [], vistos = new Set();
    let q = this.ptr(p);
    while (q !== null) {
      if (q === INDEF) throw new Falha(`o último nó ficou com o campo ${lig} sem valor (faltou fazer ...^.${lig} ← nil?)`);
      if (!(q instanceof No)) throw new Falha(`esperava um ponteiro, mas encontrei ${mostra(q)}`);
      if (q.liberado) throw new Falha('a lista passa por um nó que já foi liberado com dispose');
      if (vistos.has(q)) throw new Falha(`a lista virou um ciclo: depois de ${out.map(n => mostra(n.campos.get('info') ? n.campos.get('info').v : '?', false)).join(' → ')} o ${lig} aponta de volta para um nó anterior`);
      vistos.add(q);
      out.push(q);
      const c = q.campos.get(lig);
      if (!c) throw new Falha(`um nó da lista não tem o campo ${lig}`);
      q = c.v;
      if (out.length > 5000) throw new Falha('a lista ficou grande demais');
    }
    return out;
  }
  info(no) { const c = no.campos.get('info'); return c ? jsDe(c.v) : '?'; }
  arr(p) { return this.nos(p).map(n => this.info(n)); }
  arrDupla(p) {
    const nos = this.nos(p, 'suc');
    nos.forEach((n, i) => {
      const pr = n.campos.get('pred');
      const esp = i ? nos[i - 1] : null;
      if (!pr || pr.v !== esp) throw new Falha(`o campo pred do nó ${this.info(n)} está errado: deveria apontar para ${esp ? 'o nó ' + mostraJS(this.info(esp)) : 'nil'}`);
    });
    return nos.map(n => this.info(n));
  }
  arrCirc(ult) {
    ult = this.ptr(ult);
    if (ult === null) return [];
    if (!(ult instanceof No) || ult.liberado) throw new Falha(`esperava um ponteiro para o último nó, mas encontrei ${mostra(ult)}`);
    const out = [];
    const vistos = new Set();
    let q = ult.campos.get('prox').v;
    for (;;) {
      if (!(q instanceof No)) throw new Falha(`a lista circular foi quebrada: um prox vale ${mostra(q)} em vez de apontar para o próximo nó`);
      if (q.liberado) throw new Falha('a lista circular passa por um nó liberado com dispose');
      if (vistos.has(q)) throw new Falha('a lista circular não volta para o primeiro nó depois do último');
      vistos.add(q);
      out.push(this.info(q));
      if (q === ult) break;
      q = q.campos.get('prox').v;
      if (out.length > 5000) throw new Falha('a lista ficou grande demais');
    }
    return out;
  }
  arvArr(p, vistos) {
    vistos = vistos || new Set();
    p = this.ptr(p);
    if (p === null) return null;
    if (p === INDEF) throw new Falha('um ponteiro esq ou dir ficou sem valor (faltou ← nil?)');
    if (!(p instanceof No)) throw new Falha(`esperava um ponteiro na árvore, mas encontrei ${mostra(p)}`);
    if (p.liberado) throw new Falha('a árvore passa por um nó liberado com dispose');
    if (vistos.has(p)) throw new Falha('a árvore tem um ciclo');
    vistos.add(p);
    const e = p.campos.get('esq'), d = p.campos.get('dir');
    if (!e || !d) throw new Falha('um nó da árvore não tem os campos esq e dir');
    return [this.info(p), this.arvArr(e.v, vistos), this.arvArr(d.v, vistos)];
  }
  normArv(s) { if (s === null || s === undefined) return null; if (!Array.isArray(s)) return [s, null, null]; return [s[0], this.normArv(s[1]), this.normArv(s[2])]; }
  fmtArv(a) {
    if (a === null) return 'nil';
    const [v, l, r] = a;
    if (l === null && r === null) return mostraJS(v);
    const f = x => (x === null ? '·' : this.fmtArv(x));
    return mostraJS(v) + '(' + f(l) + ', ' + f(r) + ')';
  }
  arvIgual(p, spec, rotulo) {
    const obt = this.arvArr(p), esp = this.normArv(spec);
    if (!igualJS(obt, esp)) throw new Falha(`${rotulo || (typeof p === 'string' ? p : 'a árvore')} deveria ser ${this.fmtArv(esp)}, mas ficou ${this.fmtArv(obt)}`);
  }
  campo(x, nome) {
    const r = typeof x === 'string' ? this.get(x) : x;
    if (!(r instanceof Reg)) throw new Falha(`${typeof x === 'string' ? x : 'o valor'} deveria ser um registro, mas vale ${mostra(r)}`);
    const c = r.campos.get(nome);
    if (!c) throw new Falha(`o registro ${typeof x === 'string' ? x : ''} não tem o campo ${nome} (campos: ${[...r.campos.keys()].join(', ')})`);
    return c.v;
  }
  logicoDe(src) {
    const v = this.val(src);
    if (typeof v !== 'boolean') throw new Falha(`${src} deveria devolver VERDADEIRO ou FALSO, mas devolveu ${mostra(v)}`);
    return v;
  }
  montaPilha(nome, vals) {
    this.exec(`InicializaPilha(${nome})`);
    for (const v of vals) { this.def('__v', v); this.exec(`Empilha(${nome}, __v)`); }
  }
  esvaziaPilha(nome) {
    const out = [];
    while (this.logicoDe(`PilhaVazia(${nome})`) === false) {
      this.exec(`Desempilha(${nome}, __x)`);
      out.push(jsDe(this.get('__x')));
      if (out.length > 2000) throw new Falha('a pilha nunca fica vazia (PilhaVazia não chega a VERDADEIRO)');
    }
    return out;
  }
  montaFila(nome, vals) {
    this.exec(`InicializaFila(${nome})`);
    for (const v of vals) { this.def('__v', v); this.exec(`InsereFila(${nome}, __v)`); }
  }
  esvaziaFila(nome) {
    const out = [];
    while (this.logicoDe(`FilaVazia(${nome})`) === false) {
      this.exec(`RemoveFila(${nome}, __x)`);
      out.push(jsDe(this.get('__x')));
      if (out.length > 2000) throw new Falha('a fila nunca fica vazia (FilaVazia não chega a VERDADEIRO)');
    }
    return out;
  }
  saidaPrincipal(esp) {
    if (normaliza(this.principal) !== normaliza(esp)) throw new Falha(`o programa deveria escrever "${normaliza(esp)}", mas escreveu "${normaliza(this.principal) || '(nada)'}"`);
  }
  seq(obt, esp, oque) { if (!igualJS(obt, esp)) throw new Falha(`${oque}: esperado ${esp.map(mostraJS).join(' ') || '(nada)'}, obtido ${obt.map(mostraJS).join(' ') || '(nada)'}`); }
  // verificações
  ok(cond, msg) { if (!cond) throw new Falha(msg); }
  igual(obt, esp, oque) { if (!igualJS(obt, esp)) throw new Falha(`${oque}: esperado ${mostraJS(esp)}, obtido ${mostraJS(obt)}`); }
  lst(p, esp, rotulo) {
    const obt = this.arr(p);
    if (!igualJS(obt, esp)) throw new Falha(`${rotulo || (typeof p === 'string' ? p : 'a lista')} deveria ser ${fmtLista(esp)}, mas ficou ${fmtLista(obt)}`);
  }
  vale(src, esp) {
    const v = jsDe(this.val(src));
    if (!igualJS(v, esp)) throw new Falha(`${src} deveria dar ${mostraJS(esp)}, mas deu ${mostraJS(v)}`);
    return v;
  }
  escreve(src, esp) {
    const s = this.exec(src);
    if (normaliza(s) !== normaliza(esp)) throw new Falha(`${src} deveria escrever "${normaliza(esp)}", mas escreveu "${normaliza(s) || '(nada)'}"`);
    return s;
  }
}
function linhaDoErro(e) { return e && e.linhaUsuario ? e.linhaUsuario : 0; }
function testar(fonte, ex) {
  let prog;
  try { prog = compilar(fonte, ex.bib); }
  catch (e) { if (e instanceof ErroPseudo) return { erro: e }; throw e; }
  const faltam = [];
  for (const sig of ex.exige || []) {
    const nome = sig.split('(')[0].trim();
    const nArgs = sig.includes('(') ? sig.slice(sig.indexOf('(') + 1, sig.lastIndexOf(')')).split(',').filter(s => s.trim()).length : null;
    const s = prog.subs.get(nome);
    if (!s || s.bib) faltam.push({ sig, msg: `defina ${sig}` });
    else if (nArgs !== null && s.params.length !== nArgs) faltam.push({ sig, msg: `${nome} deve receber ${nArgs} parâmetro${nArgs === 1 ? '' : 's'}, como em ${sig}; a sua recebe ${s.params.length}` });
  }
  if (faltam.length) return { faltam };
  const res = [];
  for (const caso of ex.testes) {
    const ip = new Interp(prog, { limitePassos: 300000, limiteTempo: 3000 });
    try { ip.executarTudo(); }
    catch (e) {
      if (e instanceof ErroPseudo) { res.push({ nome: caso.nome, ok: false, msg: 'as linhas fora das funções deram erro antes do teste: ' + e.message, linha: linhaDoErro(e) }); continue; }
      if (e instanceof RangeError) { res.push({ nome: caso.nome, ok: false, msg: 'as linhas fora das funções entraram numa recursão funda demais' }); continue; }
      throw e;
    }
    const principal = ip.saidaTxt;
    ip.saidaTxt = '';
    const t = new Teste(ip);
    t.principal = principal;
    try { caso.f(t); res.push({ nome: caso.nome, ok: true }); }
    catch (e) {
      if (e instanceof Falha) res.push({ nome: caso.nome, ok: false, msg: e.message });
      else if (e instanceof ErroPseudo) res.push({ nome: caso.nome, ok: false, msg: 'deu erro: ' + e.message, linha: linhaDoErro(e) });
      else if (e instanceof RangeError) res.push({ nome: caso.nome, ok: false, msg: 'a recursão ficou funda demais e estourou a pilha de execução: confira o caso base' });
      else throw e;
    }
  }
  return { res };
}

raiz.Pseudo = {
  lexar, Parser, compilar, verificarSintaxe, Interp, Teste, Falha, testar, ErroPseudo,
  INDEF, VAZIO, DEL, Celula, No, Reg, Vet, mostra, mostraNo, fmtNum, rodaSinc,
  BIBLIOTECAS, FUNCS, PROCS, EMB, RESERVADAS, fmtLista, mostraJS,
};
if (typeof module !== 'undefined' && module.exports) module.exports = raiz.Pseudo;
})(typeof window !== 'undefined' ? window : globalThis);
