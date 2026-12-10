/* Frank: módulos 3 (pilhas, filas e filas duplas) e 4 (listas circulares, com cabeça e
   duplamente ligadas), dos Slides 02 do Prof. Franklin, e o trabalho da expressão posfixa. */
(function (raiz) {
'use strict';
// O verificador carrega os licoes*.js em ordem alfabética, e 'licoes-3-4.js' vem antes de
// 'licoes.js'. Se os auxiliares ainda não existem, eles são definidos aqui iguais aos de
// licoes.js (que, quando carregar, reaproveita este mesmo objeto e os redefine).
const L = raiz.PseudoLicoes = raiz.PseudoLicoes || { modulos: [] };
if (!L.modulo) {
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const limpa = s => {
    if (s == null) return s;
    const linhas = String(s).replace(/\r/g, '').replace(/\t/g, '    ').split('\n');
    while (linhas.length && !linhas[0].trim()) linhas.shift();
    while (linhas.length && !linhas[linhas.length - 1].trim()) linhas.pop();
    if (!linhas.length) return '';
    const ind = Math.min(...linhas.filter(l => l.trim()).map(l => l.match(/^ */)[0].length));
    return linhas.map(l => l.slice(Math.min(ind, l.match(/^ */)[0].length)).replace(/\s+$/, '')).join('\n') + '\n';
  };
  L.esc = esc;
  L.limpa = limpa;
  L.cod = (s, titulo) => `<pre class="cod"${titulo ? ` data-titulo="${esc(titulo)}"` : ''}>${esc(limpa(s).replace(/\n$/, ''))}</pre>`;
  L.codErrado = (s, titulo) => `<pre class="cod errado"${titulo ? ` data-titulo="${esc(titulo)}"` : ''}>${esc(limpa(s).replace(/\n$/, ''))}</pre>`;
  L.c = s => `<code>${esc(s)}</code>`;
  L.modulo = function (m) {
    for (const it of m.itens) {
      it.codigo = limpa(it.codigo || '');
      if (it.solucao != null) it.solucao = limpa(it.solucao);
      it.bib = it.bib || [];
      it.dicas = it.dicas || [];
      it.testes = it.testes || [];
      it.exige = it.exige || [];
    }
    L.modulos.push(m);
  };
}
const { cod, codErrado, c } = L;

/* ---------------- trechos de código reaproveitados ---------------- */
const TPNO = `
tipo TpNó = registro
               início
                  info : inteiro;
                  prox : ^TpNó;
               fim;
`;
const TPCIRC = TPNO + `
tipo TpListaCirc = registro
                      início
                         Ult : ^TpNó;
                      fim;
`;
const TPDUPLO = `
tipo TpNóDuplo = registro
                    início
                       info : inteiro;
                       pred, suc : ^TpNóDuplo;
                    fim;
`;
const pilhaEst = (tam, tipo) => `
const TamMax = ${tam}
tipo TpPilha = registro
                  início
                     Elem : vetor[0..TamMax] de ${tipo};
                     Topo : inteiro;
                  fim;

InicializaPilha(P);
   P.Topo ← -1;

PilhaVazia(P);
   PilhaVazia ← P.Topo = -1;

PilhaCheia(P);
   PilhaCheia ← P.Topo = TamMax;

Empilha(P, x);
   se NÃO PilhaCheia(P)
   então  P.Topo ← P.Topo + 1;
          P.Elem[P.Topo] ← x;

Desempilha(P, x);
   se NÃO PilhaVazia(P)
   então  x ← P.Elem[P.Topo];
          P.Topo ← P.Topo - 1;

ElementoDoTopo(P);
   ElementoDoTopo ← P.Elem[P.Topo];
`;
const bibTxt = nome => (raiz.Pseudo && raiz.Pseudo.BIBLIOTECAS && raiz.Pseudo.BIBLIOTECAS[nome]) || '';

/* ---------------- auxiliares dos testes ---------------- */
const txt = a => (a.length ? a.join(' ') : '(vazia)');
// valor de uma variável global, com '?' se ainda não recebeu valor
const pega = (t, nome) => { const v = t.get(nome); return v && typeof v === 'object' && v.esp === '?' ? '?' : v; };
// fila da biblioteca 'fila' montada direto na memória (sem chamar InicializaFila)
function filaDe(t, nome, vals) {
  const p = t.lista(vals);
  const nos = t.nos(p);
  t.def(nome, t.reg({ 'Início': p, Fim: nos.length ? nos[nos.length - 1] : null }, 'TpFila'));
}
// conteúdo de uma fila da biblioteca 'fila', conferindo também o campo Fim
function conteudoFila(t, nome) {
  const nos = t.nos(t.campo(nome, 'Início'));
  const fim = t.campo(nome, 'Fim');
  const ult = nos.length ? nos[nos.length - 1] : null;
  t.ok(fim === ult, nos.length ? `${nome}.Fim deveria apontar para o último nó da fila (o ${t.info(ult)})` : `a fila ${nome} está vazia, então ${nome}.Fim deveria ser nil`);
  return nos.map(n => t.info(n));
}
const ehReg = v => v && typeof v === 'object' && v.campos instanceof Map;
// quantos campos do registro são filas (Início/Fim) ou pilhas (Topo), e quantos nós há nelas
function partes(t, nome, campoLista) {
  const r = t.get(nome);
  let n = 0, elems = 0;
  if (ehReg(r)) for (const cel of r.campos.values()) {
    if (ehReg(cel.v) && cel.v.campos.has(campoLista)) { n++; elems += t.nos(cel.v.campos.get(campoLista).v).length; }
  }
  return { n, elems };
}
// ponteiro que deveria ser nil: mensagem clara em vez de mostrar o nó
const ehNil = (t, v, campo, quando) => {
  const p = t.campo(v, campo);
  t.ok(p === null, `${quando} deveria ser nil, mas ainda aponta para um nó${p && p.liberado ? ' (já liberado com dispose: ponteiro pendente)' : ''}`);
};
const semAcento = s => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim().split(/\s+/).filter(Boolean).join(' ');

/* =====================================================================
   MÓDULO 3: pilhas, filas e filas duplas
   ===================================================================== */
const desempilhaTudo = (t, n) => {
  const out = [];
  while (!t.logicoDe(`PilhaVazia${n}(P)`)) {
    t.def('__x', '?');
    t.exec(`Desempilha${n}(P, __x)`);
    out.push(pega(t, '__x'));
    t.ok(out.length <= 40, `a pilha ${n} nunca fica vazia: PilhaVazia${n}(P) não chega a VERDADEIRO`);
  }
  return out;
};
const novasPilhas = t => { t.exec('P : TpPilhas'); t.exec('InicializaPilha1(P)'); t.exec('InicializaPilha2(P)'); };
const elemVet = (t, i) => { const v = t.campo('P', 'Elem'); const cel = v && v.cels ? v.cels.get(i) : null; return cel ? cel.v : '?'; };
const pinos = (t, n) => {
  const d = [];
  for (let k = n; k >= 1; k--) d.push(k);
  t.montaPilha('A', d);
  t.montaPilha('B', []);
  t.montaPilha('C', []);
};
const confereHanoi = (t, n) => {
  pinos(t, n);
  t.zera();
  t.exec(`Hanoi(${n}, A, B, C)`);
  const esp = [];
  for (let k = 1; k <= n; k++) esp.push(k);
  const mov = t.novos();
  t.seq(t.esvaziaPilha('C'), esp, `depois de Hanoi(${n}, A, B, C), o pino C (do topo para a base)`);
  t.seq(t.esvaziaPilha('A'), [], `depois de Hanoi(${n}, A, B, C), o pino A`);
  t.seq(t.esvaziaPilha('B'), [], `depois de Hanoi(${n}, A, B, C), o pino B`);
  t.igual(mov, 2 ** n - 1, `número de movimentos (Empilha) de Hanoi(${n}, A, B, C)`);
};
const posf = (t, expr, esp) => {
  const s = t.exec(`Posfixa('${expr}')`);
  t.ok(semAcento(s) === semAcento(esp), `Posfixa('${expr}') deveria escrever "${esp}", mas escreveu "${s.trim().split(/\s+/).join(' ') || '(nada)'}"`);
};
const pilhaPelas = (t, vals, msg) => { t.montaPilha('P', vals); return t.esvaziaPilha('P'); };
// lista linear em vetor (registro L com Elem e n): conteúdo L.Elem[0..L.n - 1]
function vetLista(t) {
  const n = t.campo('L', 'n');
  t.ok(Number.isInteger(n) && n >= 0, `L.n deveria ser o número de elementos (um inteiro >= 0), mas é ${n === null ? 'nil' : n}`);
  const a = [];
  for (let k = 0; k < n; k++) a.push(t.val(`L.Elem[${k}]`));
  return a;
}
// monta a lista em vetor direto nos campos (sem depender de InsereIesimo)
function montaVet(t, vals) {
  t.exec('L : TpLista');
  t.exec(`L.n ← ${vals.length}`);
  vals.forEach((v, k) => t.exec(`L.Elem[${k}] ← ${v}`));
}
// nomes das funções chamadas pela função nome do aluno, seguindo também as funções que ela chama
// (confere na árvore compilada se o enunciado "utilize uma fila/pilha" foi seguido)
function chamadas(t, nome) {
  const subs = t.ip && t.ip.subs;
  const nomes = new Set();
  const visitados = new Set();
  const anda = o => {
    if (!o || typeof o !== 'object' || visitados.has(o)) return;
    visitados.add(o);
    if (o.k === 'chamada' && typeof o.nome === 'string' && !nomes.has(o.nome)) {
      nomes.add(o.nome);
      if (subs && subs.get(o.nome)) anda(subs.get(o.nome));
    }
    for (const v of Object.values(o)) {
      if (Array.isArray(v)) v.forEach(anda); else anda(v);
    }
  };
  if (subs && subs.get(nome)) anda(subs.get(nome).corpo);
  return nomes;
}

L.modulo({
  id: 'M3', ordem: 3, tit: 'Pilhas, filas e filas duplas',
  itens: [
    /* ------------------------------------------------------------------ */
    {
      id: 'ops-vet', tipo: 'exercicio', tit: 'Lista linear em vetor: localizar, inserir e remover o i-ésimo',
      fonte: 'Slides 02 · p. 246–250', prova: true,
      enunciado: 'Implemente as operações 1 a 10 do TAD lista linear (criar, localizar o i-ésimo, inserir na i-ésima posição, remover o i-ésimo, combinar, separar, copiar, informar o número de elementos, pesquisar, ordenar) com alocação estática (vetores) e com alocação dinâmica (listas ligadas). Apresente e compare a complexidade de pior caso.',
      html: `
<p>O TAD <b>lista linear</b> tem dez operações, e cada uma pode ser feita com alocação estática (vetor) ou dinâmica (lista ligada). Aqui você escreve, no vetor, as três que mais mostram a diferença entre as duas: localizar, inserir e remover o i-ésimo. O próximo exercício faz as mesmas na lista ligada e traz a tabela de complexidades que a prova pede.</p>
<p>Os elementos ficam em ${c('Elem[0..TamMax]')}, do primeiro ao último e sem buracos, e ${c('n')} conta quantos há. As posições contam a partir de 1: o i-ésimo está em ${c('L.Elem[i - 1]')}.</p>
<pre>
 posição     1    2    3    4
 índice      0    1    2    3    4   …    9
 Elem     [  5 | 10 | 20 | 30 |  ? | … |  ? ]          n = 4

 InsereIesimo(L, 2, 7): 30, 20 e 10 andam uma casa para a direita (de trás para frente)
 Elem     [  5 |  7 | 10 | 20 | 30 | … |  ? ]          n = 5
</pre>
<ul>
  <li>${c('Localiza(L, i)')}: devolve o i-ésimo elemento (suponha 1 ≤ i ≤ n). Θ(1): é só ler o vetor.</li>
  <li>${c('InsereIesimo(L, i, x)')}: x passa a ser o i-ésimo; os que estavam da posição i em diante andam uma casa para a direita. Vale de i = 1 (começo) até i = n + 1 (fim). Com a lista cheia ou i fora disso, nada acontece. O(n), por causa do deslocamento.</li>
  <li>${c('RemoveIesimo(L, i, x)')}: tira o i-ésimo, devolve-o em x e puxa os seguintes uma casa para a esquerda. Com i fora de 1..n, nada acontece (x não muda). O(n).</li>
</ul>
<p>${c('InicializaLista(L)')} (criar) já está pronta. Os testes declaram ${c('L : TpLista')} e usam o seu TamMax.</p>`,
      codigo: `
const TamMax = 9
tipo TpLista = registro
                  início
                     Elem : vetor[0..TamMax] de inteiro;
                     n : inteiro;
                  fim;

InicializaLista(L)
   L.n ← 0

Localiza(L, i)
   { o i-ésimo está em L.Elem[i - 1] }
   Localiza ← 0                  { corrija }

InsereIesimo(L, i, x)
   escreva('falta escrever InsereIesimo')

RemoveIesimo(L, i, x)
   escreva('falta escrever RemoveIesimo')
   x ← 0                         { corrija }

L : TpLista
InicializaLista(L)
InsereIesimo(L, 1, 10)
InsereIesimo(L, 2, 30)
InsereIesimo(L, 2, 20)
escreva(L)
escreva('2º:', Localiza(L, 2))
RemoveIesimo(L, 1, x)
escreva('saiu', x)
escreva(L)
`,
      exige: ['InicializaLista(L)', 'Localiza(L, i)', 'InsereIesimo(L, i, x)', 'RemoveIesimo(L, i, x)'],
      testes: [
        { nome: 'InsereIesimo no começo, no meio e no fim', f: t => {
          t.exec('L : TpLista');
          t.exec('InicializaLista(L)');
          const passos = [[1, 10, [10]], [2, 30, [10, 30]], [1, 5, [5, 10, 30]], [3, 20, [5, 10, 20, 30]], [5, 40, [5, 10, 20, 30, 40]]];
          let antes = [];
          for (const [i, x, esp] of passos) {
            t.exec(`InsereIesimo(L, ${i}, ${x})`);
            t.seq(vetLista(t), esp, `com a lista ${txt(antes)}, depois de InsereIesimo(L, ${i}, ${x}) a lista (L.Elem[0..L.n - 1])`);
            antes = esp;
          }
        } },
        { nome: 'Localiza', f: t => {
          montaVet(t, [5, 10, 20, 30]);
          t.vale('Localiza(L, 1)', 5);
          t.vale('Localiza(L, 3)', 20);
          t.vale('Localiza(L, 4)', 30);
        } },
        { nome: 'RemoveIesimo até esvaziar', f: t => {
          montaVet(t, [5, 10, 20, 30]);
          const passos = [[2, 10, [5, 20, 30]], [3, 30, [5, 20]], [1, 5, [20]], [1, 20, []]];
          let antes = [5, 10, 20, 30];
          for (const [i, x, esp] of passos) {
            t.def('__x', '?');
            t.exec(`RemoveIesimo(L, ${i}, __x)`);
            t.igual(pega(t, '__x'), x, `com a lista ${txt(antes)}, RemoveIesimo(L, ${i}, __x) deveria pôr em __x`);
            t.seq(vetLista(t), esp, `com a lista ${txt(antes)}, depois de RemoveIesimo(L, ${i}, __x) a lista`);
            antes = esp;
          }
        } },
        { nome: 'posição inválida ou lista cheia: nada muda', f: t => {
          montaVet(t, [5, 10]);
          t.exec('InsereIesimo(L, 4, 99)');
          t.seq(vetLista(t), [5, 10], 'com a lista 5 10 (n = 2), InsereIesimo(L, 4, 99) não deveria fazer nada (só vale de 1 a n + 1); a lista');
          t.exec('InsereIesimo(L, 0, 99)');
          t.seq(vetLista(t), [5, 10], 'com a lista 5 10, InsereIesimo(L, 0, 99) não deveria fazer nada; a lista');
          t.def('__x', 123);
          t.exec('RemoveIesimo(L, 3, __x)');
          t.exec('RemoveIesimo(L, 0, __x)');
          t.igual(pega(t, '__x'), 123, 'com a lista 5 10, RemoveIesimo nas posições 3 e 0 não deveria fazer nada; o valor de __x');
          t.seq(vetLista(t), [5, 10], 'com a lista 5 10, depois de RemoveIesimo nas posições 3 e 0 a lista');
          const tam = t.val('TamMax') + 1;
          const cheia = [];
          for (let k = 1; k <= tam; k++) cheia.push(k);
          montaVet(t, cheia);
          t.exec('InsereIesimo(L, 1, 99)');
          t.seq(vetLista(t), cheia, `com a lista cheia (${tam} elementos, TamMax = ${tam - 1}), InsereIesimo(L, 1, 99) não deveria fazer nada; a lista`);
        } },
      ],
      dicas: [
        `Inserir: desloque de trás para a frente, ${c('para k ← L.n - 1 até i - 1 passo -1')} com ${c('L.Elem[k + 1] ← L.Elem[k]')}. Indo da frente para trás, o mesmo valor é copiado em todas as casas. Depois, ${c('L.Elem[i - 1] ← x')} e ${c('L.n ← L.n + 1')}.`,
        `Remover: guarde ${c('x ← L.Elem[i - 1]')} e desloque da frente para trás, ${c('para k ← i até L.n - 1')} com ${c('L.Elem[k - 1] ← L.Elem[k]')}. No fim, ${c('L.n ← L.n - 1')}.`,
        `As condições: o vetor tem TamMax + 1 casas, então dá para inserir se ${c('L.n <= TamMax')}; a posição vale de 1 a ${c('L.n + 1')} para inserir e de 1 a ${c('L.n')} para remover. Junte tudo num ${c('se')} antes de mexer no vetor.`,
      ],
      solucao: `
const TamMax = 9
tipo TpLista = registro
                  início
                     Elem : vetor[0..TamMax] de inteiro;
                     n : inteiro;
                  fim;

InicializaLista(L);
   L.n ← 0;

Localiza(L, i);
   Localiza ← L.Elem[i - 1];

InsereIesimo(L, i, x);
   se (L.n <= TamMax) E (i >= 1) E (i <= L.n + 1)
   então  para k ← L.n - 1 até i - 1 passo -1
          faça   L.Elem[k + 1] ← L.Elem[k];
          L.Elem[i - 1] ← x;
          L.n ← L.n + 1;

RemoveIesimo(L, i, x);
   se (i >= 1) E (i <= L.n)
   então  x ← L.Elem[i - 1];
          para k ← i até L.n - 1
          faça   L.Elem[k - 1] ← L.Elem[k];
          L.n ← L.n - 1;

L : TpLista
InicializaLista(L)
InsereIesimo(L, 1, 10)
InsereIesimo(L, 2, 30)
InsereIesimo(L, 2, 20)
escreva(L)
escreva('2º:', Localiza(L, 2))
RemoveIesimo(L, 1, x)
escreva('saiu', x)
escreva(L)
`,
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'ops-lig', tipo: 'exercicio', tit: 'Lista linear ligada: localizar, inserir e remover o i-ésimo',
      fonte: 'Slides 02 · p. 246–250', prova: true,
      enunciado: 'Implemente as operações 1 a 10 do TAD lista linear (criar, localizar o i-ésimo, inserir na i-ésima posição, remover o i-ésimo, combinar, separar, copiar, informar o número de elementos, pesquisar, ordenar) com alocação estática (vetores) e com alocação dinâmica (listas ligadas). Apresente e compare a complexidade de pior caso.',
      html: `
<p>As mesmas três operações do exercício anterior, agora na lista ligada: L aponta para o primeiro nó (${c('TpNó')} com ${c('info')} e ${c('prox')}, como no módulo 2; nil é a lista vazia). As posições contam a partir de 1.</p>
<ul>
  <li>${c('Localiza(L, i)')}: devolve a info do i-ésimo nó (suponha 1 ≤ i ≤ n). Não há índice: é preciso andar i − 1 vezes a partir de L, com uma auxiliar (${c('Q ← L')}), porque mudar L dentro da função muda a lista de quem chamou. O(n).</li>
  <li>${c('InsereIesimo(L, i, x)')}: cria um nó com x que passa a ser o i-ésimo (de i = 1 até i = n + 1; fora disso, nada acontece). Com i = 1, L muda. O(n) para chegar à posição, mas ninguém precisa ser deslocado.</li>
  <li>${c('RemoveIesimo(L, i, x)')}: tira o i-ésimo nó, devolve a info em x e faz ${c('dispose')}. Com i fora de 1..n, nada acontece.</li>
</ul>
<p>(${c('CriaLista(10, 30)')} no programa é um atalho do ambiente, não do professor.)</p>
<h3>Comparando: complexidade de pior caso</h3>
<p>A outra metade da questão de prova é esta tabela. Saiba justificar cada linha: localizar é Θ(1) no vetor porque a posição de ${c('Elem[i - 1]')} se calcula direto, e O(n) na lista porque é preciso andar até lá; inserir e remover são O(n) nas duas, mas por motivos diferentes.</p>
<pre>
    Operação               Estática (vetor)        Dinâmica (lista ligada)
 1  Criar                  Θ(1)                    Θ(1)
 2  Localizar i-ésimo      Θ(1)                    O(n)
 3  Inserir na pos. i      O(n)  (deslocar)        O(n)  (chegar até i)
 4  Remover pos. i         O(n)  (deslocar)        O(n)  (chegar até i)
 5  Combinar               O(n1 + n2)  (copiar)    O(n1)  (achar o fim de L1)
 6  Separar                O(n)  (copiar)          O(n)  (achar o ponto)
 7  Copiar                 O(n)                    O(n)
 8  Nº de elementos        Θ(1)                    O(n)  (sem contador)
 9  Pesquisar              O(n)                    O(n)
10  Ordenar (simples)      O(n²)                   O(n²)
</pre>
<p>Num vetor <b>ordenado</b>, pesquisar pode ser O(log₂ n) com busca binária; na lista ligada, não (não dá para pular direto para o meio). Em troca, a lista ligada não tem tamanho máximo e não desloca nada ao inserir ou remover.</p>`,
      codigo: TPNO + `
Localiza(L, i)
   { ande com uma auxiliar até o i-ésimo nó }
   Localiza ← 0                  { corrija }

InsereIesimo(L, i, x)
   escreva('falta escrever InsereIesimo')

RemoveIesimo(L, i, x)
   escreva('falta escrever RemoveIesimo')
   x ← 0                         { corrija }

L ← CriaLista(10, 30)
InsereIesimo(L, 2, 20)
InsereIesimo(L, 1, 5)
escreva(L)
escreva('3º:', Localiza(L, 3))
RemoveIesimo(L, 2, x)
escreva('saiu', x)
escreva(L)
`,
      exige: ['Localiza(L, i)', 'InsereIesimo(L, i, x)', 'RemoveIesimo(L, i, x)'],
      testes: [
        { nome: 'Localiza (sem mudar L)', f: t => {
          t.def('L', t.lista([5, 10, 20, 30]));
          const prim = t.get('L');
          const fixo = q => t.ok(t.get('L') === prim, `depois de Localiza(L, ${q}), L deveria continuar apontando para o primeiro nó (o 5). Ande com uma auxiliar (Q ← L), sem mudar L: aqui, como no professor, mudar L dentro da função muda a variável de quem chamou`);
          t.vale('Localiza(L, 1)', 5);
          fixo(1);
          t.vale('Localiza(L, 3)', 20);
          fixo(3);
          t.vale('Localiza(L, 4)', 30);
          fixo(4);
        } },
        { nome: 'InsereIesimo no meio, no começo e no fim', f: t => {
          t.def('L', t.lista([10, 30]));
          const passos = [[2, 20, [10, 20, 30]], [1, 5, [5, 10, 20, 30]], [5, 40, [5, 10, 20, 30, 40]]];
          let antes = [10, 30];
          for (const [i, x, esp] of passos) {
            t.zera();
            t.exec(`InsereIesimo(L, ${i}, ${x})`);
            t.lst('L', esp, `com a lista ${txt(antes)}, depois de InsereIesimo(L, ${i}, ${x}) a lista`);
            t.igual(t.novos(), 1, `InsereIesimo(L, ${i}, ${x}): nós criados com novo`);
            antes = esp;
          }
        } },
        { nome: 'InsereIesimo na lista vazia', f: t => {
          t.def('L', null);
          t.exec('InsereIesimo(L, 1, 7)');
          t.lst('L', [7], 'com L = nil, depois de InsereIesimo(L, 1, 7) a lista');
        } },
        { nome: 'RemoveIesimo até esvaziar', f: t => {
          t.def('L', t.lista([5, 10, 20, 30]));
          const passos = [[2, 10, [5, 20, 30]], [3, 30, [5, 20]], [1, 5, [20]], [1, 20, []]];
          let antes = [5, 10, 20, 30];
          for (const [i, x, esp] of passos) {
            t.def('__x', '?');
            t.zera();
            t.exec(`RemoveIesimo(L, ${i}, __x)`);
            t.igual(pega(t, '__x'), x, `com a lista ${txt(antes)}, RemoveIesimo(L, ${i}, __x) deveria pôr em __x`);
            t.lst('L', esp, `com a lista ${txt(antes)}, depois de RemoveIesimo(L, ${i}, __x) a lista`);
            t.igual(t.liberados(), 1, `RemoveIesimo(L, ${i}, __x) com a lista ${txt(antes)}: nós devolvidos com dispose`);
            antes = esp;
          }
        } },
        { nome: 'posição inválida: nada muda', f: t => {
          t.def('L', t.lista([5, 10]));
          t.exec('InsereIesimo(L, 4, 99)');
          t.lst('L', [5, 10], 'com a lista 5 10, InsereIesimo(L, 4, 99) não deveria fazer nada (só vale de 1 a n + 1); a lista');
          t.exec('InsereIesimo(L, 0, 99)');
          t.lst('L', [5, 10], 'com a lista 5 10, InsereIesimo(L, 0, 99) não deveria fazer nada; a lista');
          t.def('__x', 123);
          t.exec('RemoveIesimo(L, 3, __x)');
          t.exec('RemoveIesimo(L, 0, __x)');
          t.igual(pega(t, '__x'), 123, 'com a lista 5 10, RemoveIesimo nas posições 3 e 0 não deveria fazer nada; o valor de __x');
          t.lst('L', [5, 10], 'com a lista 5 10, depois de RemoveIesimo nas posições 3 e 0 a lista');
          t.def('L', null);
          t.exec('RemoveIesimo(L, 1, __x)');
          t.igual(pega(t, '__x'), 123, 'com a lista vazia, RemoveIesimo(L, 1, __x) não deveria fazer nada; o valor de __x');
        } },
      ],
      dicas: [
        `Para chegar ao nó da posição i − 1: ${c('R ← L; k ← 1')} e ${c('enquanto (R <> nil) E (k < i - 1)')} faça ${c('R ← R^.prox; k ← k + 1')}. Se R terminar nil, essa posição não existe e não há o que fazer.`,
        `Inserir na posição 1 é o caso especial, porque muda L: ${c('N^.prox ← L; L ← N')}. Nas outras, o nó novo entra logo depois de R: ${c('N^.prox ← R^.prox; R^.prox ← N')}.`,
        `Remover: na posição 1 (e L <> nil), ${c('Q ← L; L ← Q^.prox')}. Nas outras, é preciso R e ${c('R^.prox <> nil')}: ${c('Q ← R^.prox; R^.prox ← Q^.prox')}. Nos dois casos, ${c('x ← Q^.info')} e ${c('dispose(Q)')}.`,
      ],
      solucao: TPNO + `
Localiza(L, i);
   Q ← L;
   para k ← 1 até i - 1
   faça   Q ← Q^.prox;
   Localiza ← Q^.info;

InsereIesimo(L, i, x);
   se i = 1
   então  novo(N);
          N^.info ← x;
          N^.prox ← L;
          L ← N;
   senão  se i > 1
          então  R ← L;                  { R: o nó da posição i - 1 }
                 k ← 1;
                 enquanto (R <> nil) E (k < i - 1)
                 faça   R ← R^.prox;
                        k ← k + 1;
                 se R <> nil
                 então  novo(N);
                        N^.info ← x;
                        N^.prox ← R^.prox;
                        R^.prox ← N;

RemoveIesimo(L, i, x);
   se (i = 1) E (L <> nil)
   então  Q ← L;
          x ← Q^.info;
          L ← Q^.prox;
          dispose(Q);
   senão  se i > 1
          então  R ← L;                  { R: o nó da posição i - 1 }
                 k ← 1;
                 enquanto (R <> nil) E (k < i - 1)
                 faça   R ← R^.prox;
                        k ← k + 1;
                 se (R <> nil) E (R^.prox <> nil)
                 então  Q ← R^.prox;
                        x ← Q^.info;
                        R^.prox ← Q^.prox;
                        dispose(Q);

L ← CriaLista(10, 30)
InsereIesimo(L, 2, 20)
InsereIesimo(L, 1, 5)
escreva(L)
escreva('3º:', Localiza(L, 3))
RemoveIesimo(L, 2, x)
escreva('saiu', x)
escreva(L)
`,
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'pilha-est', tipo: 'licao', tit: 'Pilha estática (em vetor)',
      fonte: 'Slides 02',
      html: `
<p>A <b>pilha</b> é uma lista em que tudo acontece numa ponta só, o <b>topo</b>: quem entra fica no topo e quem sai é sempre o do topo. O último a entrar é o primeiro a sair (<b>LIFO</b>, como uma pilha de pratos).</p>
<p>Operações (nomes dos slides): ${c('InicializaPilha(P)')}, ${c('PilhaVazia(P)')}, ${c('PilhaCheia(P)')}, ${c('Empilha(P, x)')}, ${c('Desempilha(P, x)')} (tira o topo e devolve em x) e ${c('ElementoDoTopo(P)')} (só olha). Quem usa a pilha só chama essas operações (é um TAD): nos exercícios "utilize pilha", não mexa em ${c('P.Topo')} por fora.</p>
<h3>Vetor + topo</h3>
<p>Os elementos ficam em ${c('Elem[0..TamMax]')}, da base (índice 0) para cima; ${c('Topo')} é o índice do elemento do topo. Vazia: ${c('Topo = -1')}. Cheia: ${c('Topo = TamMax')}.</p>
<pre>
depois de Empilha(P, 10), Empilha(P, 20), Empilha(P, 30):

 índice    0    1    2    3   …    9
 Elem    [ 10 | 20 | 30 |  ? | … |  ? ]
                     ↑
                 Topo = 2      (3 elementos = Topo + 1)
</pre>
${cod(pilhaEst(9, 'tipo') + `
P : TpPilha
InicializaPilha(P)
Empilha(P, 10)
Empilha(P, 20)
Empilha(P, 30)
escreva(P)
escreva('topo:', ElementoDoTopo(P))
enquanto NÃO PilhaVazia(P) faça
   Desempilha(P, x)
   escreva('saiu', x)
escreva(P)
`)}
<p>${c('de tipo')} é o jeito do professor dizer "o tipo dos elementos, qualquer que seja". A linha ${c('P : TpPilha')} é opcional; com ela a aba Memória mostra o vetor inteiro.</p>
<h3>Armadilhas</h3>
<ul>
  <li>No ${c('Empilha')}, primeiro sobe o topo, depois grava. No ${c('Desempilha')}, primeiro lê, depois desce.</li>
  <li>Desempilhar não apaga o valor do vetor: ele fica acima do Topo, fora da pilha (veja a última linha da saída: o vetor ainda tem 10, 20, 30 com Topo = -1).</li>
  <li>${c('Empilha')} em pilha cheia e ${c('Desempilha')} em pilha vazia não fazem nada (x não muda). ${c('ElementoDoTopo')} em pilha vazia lê ${c('Elem[-1]')}: erro. Teste ${c('PilhaVazia')} antes.</li>
  <li>Todas as operações são <b>Θ(1)</b>. O preço é o tamanho fixo: no máximo TamMax + 1 elementos.</li>
</ul>`,
      codigo: pilhaEst(9, 'tipo') + `
P : TpPilha
InicializaPilha(P)
Empilha(P, 10)
Empilha(P, 20)
Empilha(P, 30)
escreva(P)
escreva('topo:', ElementoDoTopo(P))
enquanto NÃO PilhaVazia(P) faça
   Desempilha(P, x)
   escreva('saiu', x)
escreva(P)
`,
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'pilha-din', tipo: 'licao', tit: 'Pilha dinâmica e a biblioteca pilha',
      fonte: 'Slides 02', bib: ['pilha'],
      html: `
<p>Na alocação dinâmica, a pilha é uma lista ligada e o <b>topo é o primeiro nó</b>: empilhar é inserir no começo, desempilhar é remover do começo. Tudo Θ(1) e sem limite de tamanho (${c('PilhaCheia')} é sempre FALSO).</p>
<pre>
P.Topo → [30] → [20] → [10] → nil
          topo                base
</pre>
<p>O registro ${c('TpPilha')} tem só o campo ${c('Topo : ^TpNó')}: assim a pilha dinâmica tem a mesma "cara" da estática (${c('P.Topo')}).</p>
<h3>A biblioteca pilha</h3>
<p>Nos exercícios marcados com a biblioteca <b>pilha</b>, estas operações já estão carregadas. É exatamente este código:</p>
${cod(bibTxt('pilha'))}
<p>Para usar, basta chamar (não precisa declarar nada). Os elementos podem ser de qualquer tipo: números, caracteres, ponteiros.</p>
${cod(`
InicializaPilha(P)
Empilha(P, 10)
Empilha(P, 20)
Empilha(P, 30)
escreva('do topo para a base:', P.Topo)
escreva('topo:', ElementoDoTopo(P))
enquanto NÃO PilhaVazia(P) faça
   Desempilha(P, x)
   escreva('saiu', x)
`)}
<h3>Redefinindo uma operação</h3>
<p>Se você escrever no editor uma função com o mesmo nome de uma operação da biblioteca, a <b>sua</b> é usada no lugar dela; as outras continuam valendo. O exercício "InicializaPilha devolvendo as células" usa isso.</p>
<h3>Armadilhas</h3>
<ul>
  <li>${c('Desempilha')} faz ${c('dispose')} do nó; ${c('ElementoDoTopo')} numa pilha vazia dá erro (${c('P.Topo')} é nil).</li>
  <li>A ${c('InicializaPilha')} da biblioteca só faz ${c('P.Topo ← nil')}: se a pilha tinha nós, eles ficam perdidos na memória.</li>
  <li>Variáveis passadas como argumento vão por referência: ${c('Desempilha(P, x)')} muda o x de quem chamou.</li>
</ul>`,
      codigo: `
InicializaPilha(P)
Empilha(P, 10)
Empilha(P, 20)
Empilha(P, 30)
escreva('do topo para a base:', P.Topo)
escreva('topo:', ElementoDoTopo(P))
enquanto NÃO PilhaVazia(P) faça
   Desempilha(P, x)
   escreva('saiu', x)
`,
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'inicpilha', tipo: 'exercicio', tit: 'InicializaPilha devolvendo as células',
      fonte: 'Slides 02 · p. 254', prova: true, bib: ['pilha'],
      enunciado: 'Implemente InicializaPilha(P) para uma pilha em lista ligada. A função deve inicializar a pilha devolvendo todas as células utilizadas para a memória.',
      html: `
<p>Escreva a sua ${c('InicializaPilha(P)')}: ela devolve com ${c('dispose')} cada nó que ainda está na pilha e termina com ${c('P.Topo = nil')}. A sua versão substitui a da biblioteca (as outras operações continuam disponíveis).</p>
<p>Ela só pode ser chamada numa pilha que já existe, porque lê ${c('P.Topo')}. Por isso o programa do editor começa com ${c('P.Topo ← nil')}, a "primeira" inicialização.</p>`,
      codigo: `
InicializaPilha(P)
   { devolva à memória (dispose) todas as células da pilha }
   P.Topo ← nil

P.Topo ← nil          { a primeira inicialização: a pilha ainda não existia }
Empilha(P, 10)
Empilha(P, 20)
Empilha(P, 30)
InicializaPilha(P)
escreva('vazia?', PilhaVazia(P))
`,
      exige: ['InicializaPilha(P)'],
      testes: [
        { nome: 'pilha com 3 elementos: devolve os 3 nós', f: t => {
          t.def('P', t.reg({ Topo: t.lista([30, 20, 10]) }, 'TpPilha'));
          t.zera();
          t.exec('InicializaPilha(P)');
          ehNil(t, 'P', 'Topo', 'depois de InicializaPilha(P), P.Topo');
          t.igual(t.liberados(), 3, 'com a pilha 30 20 10 (topo 30), número de nós devolvidos com dispose');
        } },
        { nome: 'pilha com 1 elemento', f: t => {
          t.def('P', t.reg({ Topo: t.lista([7]) }, 'TpPilha'));
          t.zera();
          t.exec('InicializaPilha(P)');
          ehNil(t, 'P', 'Topo', 'depois de InicializaPilha(P), P.Topo');
          t.igual(t.liberados(), 1, 'com a pilha só com o 7, número de nós devolvidos com dispose');
        } },
        { nome: 'pilha vazia: não libera nada', f: t => {
          t.def('P', t.reg({ Topo: null }, 'TpPilha'));
          t.zera();
          t.exec('InicializaPilha(P)');
          ehNil(t, 'P', 'Topo', 'com a pilha vazia, depois de InicializaPilha(P), P.Topo');
          t.igual(t.liberados(), 0, 'com a pilha vazia, número de nós liberados');
        } },
        { nome: 'a pilha continua funcionando depois', f: t => {
          t.def('P', t.reg({ Topo: t.lista([2, 1]) }, 'TpPilha'));
          t.exec('InicializaPilha(P)');
          t.exec('Empilha(P, 5)');
          t.exec('Empilha(P, 6)');
          t.seq(t.esvaziaPilha('P'), [6, 5], 'depois de InicializaPilha(P), Empilha 5 e Empilha 6, a pilha (do topo para a base)');
        } },
      ],
      dicas: [
        `Ande a partir do topo: guarde o nó atual (${c('Q ← P.Topo')}), avance ${c('P.Topo ← Q^.prox')} e só então ${c('dispose(Q)')}. Se fizer o dispose antes de avançar, você perde o resto da pilha.`,
        `O laço é ${c('enquanto P.Topo <> nil')}; quando ele termina, P.Topo já é nil. Também vale usar só o TAD: ${c('enquanto NÃO PilhaVazia(P) faça Desempilha(P, x)')}, porque a Desempilha da biblioteca faz o dispose.`,
      ],
      solucao: `
InicializaPilha(P);
   enquanto P.Topo <> nil
   faça   Q ← P.Topo;
          P.Topo ← Q^.prox;
          dispose(Q);

P.Topo ← nil
Empilha(P, 10)
Empilha(P, 20)
Empilha(P, 30)
InicializaPilha(P)
escreva('vazia?', PilhaVazia(P))
`,
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'parent', tipo: 'exercicio', tit: 'Parentização com pilha',
      fonte: 'Slides 02 · p. 251', prova: true, bib: ['pilha'],
      enunciado: 'Faça uma função que receba uma cadeia de caracteres contendo uma expressão numérica e que verifique se a parentização está correta, devolvendo VERDADEIRO ou FALSO. Utilize pilha. (a) Somente parênteses. (b) Parênteses, colchetes e chaves.',
      html: `
<p>Escreva duas funções que devolvem VERDADEIRO ou FALSO: (a) ${c('Parenteses(s)')}, só com ${c('(')} e ${c(')')}; (b) ${c('Parentizacao(s)')}, com ${c('( )')}, ${c('[ ]')} e chaves. Os outros caracteres (números, operadores, espaços) são ignorados.</p>
<p>Ideia: percorra ${c('s[i]')} com i de 1 até ${c('comprimento(s)')}. Abertura vai para a pilha; fechamento precisa encontrar no topo uma abertura do mesmo tipo. No fim, a pilha tem que estar vazia. A biblioteca pilha está carregada.</p>`,
      codigo: `
Parenteses(s)
   { (a) só parênteses }
   Parenteses ← VERDADEIRO

Parentizacao(s)
   { (b) parênteses, colchetes e chaves }
   Parentizacao ← VERDADEIRO

escreva(Parenteses('(1+2)*(3-(4/2))'), Parenteses('(1+2))'))
escreva(Parentizacao('{[(1+2)*3]-4}'), Parentizacao('([)]'))
`,
      exige: ['Parenteses(s)', 'Parentizacao(s)'],
      testes: [
        { nome: '(a) expressões certas', f: t => {
          t.vale("Parenteses('(1+2)*(3-(4/2))')", true);
          t.vale("Parenteses('((()))')", true);
          t.vale("Parenteses('7+8')", true);
          t.vale("Parenteses('')", true);
        } },
        { nome: '(a) fechamento sem abertura', f: t => {
          t.vale("Parenteses('(1+2))')", false);
          t.vale("Parenteses(')(')", false);
          t.vale("Parenteses(')')", false);
          t.vale("Parenteses('())()')", false);
        } },
        { nome: '(a) abertura sobrando', f: t => {
          t.vale("Parenteses('((1+2)')", false);
          t.vale("Parenteses('(')", false);
        } },
        { nome: '(a) usa a pilha', f: t => {
          t.zera();
          t.val("Parenteses('(())')");
          t.ok(t.novos() > 0, "Parenteses deveria usar a pilha (InicializaPilha/Empilha/Desempilha), como pede o enunciado, mas não empilhou nada");
        } },
        { nome: '(b) expressões certas', f: t => {
          t.vale("Parentizacao('{[(1+2)*3]-4}')", true);
          t.vale("Parentizacao('2*{3+[4-1]}')", true);
          t.vale("Parentizacao('([]{})')", true);
          t.vale("Parentizacao('')", true);
        } },
        { nome: '(b) tipos trocados ou cruzados', f: t => {
          t.vale("Parentizacao('([)]')", false);
          t.vale("Parentizacao('(]')", false);
          t.vale("Parentizacao('{[}]')", false);
          t.vale("Parentizacao('(]()')", false);
        } },
        { nome: '(b) sobrando ou faltando', f: t => {
          t.vale("Parentizacao('[(1+2)')", false);
          t.vale("Parentizacao('1+2]')", false);
          t.vale("Parentizacao('{')", false);
        } },
      ],
      dicas: [
        `Para (a): com ${c('c ← s[i]')}, se ${c("c = '('")}, empilhe c; se ${c("c = ')'")} e a pilha estiver vazia, há fechamento sobrando (${c('ok ← FALSO')}); senão, desempilhe. Pare o laço quando ok ficar FALSO: ${c('enquanto ok E (i <= comprimento(s))')}.`,
        `A resposta é ${c('ok E PilhaVazia(P)')}: se sobrou abertura na pilha, faltou fechar. Só contar aberturas e fechamentos não basta: ${c("')('")} tem um de cada e está errado.`,
        `Para (b), empilhe o próprio caractere de abertura. No fechamento, desempilhe e confira se os dois formam um par. Uma função auxiliar ${c('Par(a, f)')} que devolve VERDADEIRO para ( ), [ ] e as chaves deixa o código limpo. É por isso que ${c("'([)]'")} falha: no ${c(')')} o topo é ${c('[')}.`,
      ],
      solucao: `
Parenteses(s);
   InicializaPilha(P);
   ok ← VERDADEIRO;
   i ← 1;
   enquanto ok E (i <= comprimento(s))
   faça   c ← s[i];
          se c = '('
          então  Empilha(P, c)
          senão  se c = ')'
                 então  se PilhaVazia(P)
                        então  ok ← FALSO
                        senão  Desempilha(P, a);
          i ← i + 1;
   Parenteses ← ok E PilhaVazia(P);

Par(a, f);
   Par ← ((a = '(') E (f = ')')) OU ((a = '[') E (f = ']')) OU ((a = '{') E (f = '}'));

Parentizacao(s);
   InicializaPilha(P);
   ok ← VERDADEIRO;
   i ← 1;
   enquanto ok E (i <= comprimento(s))
   faça   c ← s[i];
          se (c = '(') OU (c = '[') OU (c = '{')
          então  Empilha(P, c)
          senão  se (c = ')') OU (c = ']') OU (c = '}')
                 então  se PilhaVazia(P)
                        então  ok ← FALSO
                        senão  Desempilha(P, a);
                               ok ← Par(a, c);
          i ← i + 1;
   Parentizacao ← ok E PilhaVazia(P);

escreva(Parenteses('(1+2)*(3-(4/2))'), Parenteses('(1+2))'))
escreva(Parentizacao('{[(1+2)*3]-4}'), Parentizacao('([)]'))
`,
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'base', tipo: 'exercicio', tit: 'Remover o elemento da base da pilha',
      fonte: 'Slides 02 · p. 253', prova: true, bib: ['pilha'],
      enunciado: 'Faça uma função que receba uma pilha e que remova um elemento que se encontre na base da estrutura. (Dica: utilize uma pilha auxiliar.)',
      html: `
<p>Escreva ${c('RemoveBase(P)')}: tira da pilha o elemento da base (o primeiro que entrou) e deixa os outros na mesma ordem. Use só as operações da biblioteca pilha, com uma pilha auxiliar. Se P estiver vazia, nada acontece.</p>`,
      codigo: `
RemoveBase(P)
   { use uma pilha auxiliar }
   Desempilha(P, x)

InicializaPilha(P)
Empilha(P, 1)
Empilha(P, 2)
Empilha(P, 3)
RemoveBase(P)
escreva('do topo para a base:', P.Topo)
`,
      exige: ['RemoveBase(P)'],
      testes: [
        { nome: 'pilha 1 2 3 (topo 3) fica 3 2', f: t => {
          t.montaPilha('P', [1, 2, 3]);
          t.zera();
          t.exec('RemoveBase(P)');
          const criados = t.novos();
          const sobra = t.liberados() - criados;
          t.seq(t.esvaziaPilha('P'), [3, 2], 'com a pilha 1 2 3 (base 1, topo 3), depois de RemoveBase(P) a pilha (do topo para a base)');
          t.igual(sobra, 1, 'nós devolvidos à memória a mais do que criados (o nó da base precisa ser liberado)');
          t.ok(criados > 0, 'use uma pilha auxiliar com Empilha/Desempilha, sem mexer em P.Topo e prox diretamente (a pilha é um TAD)');
        } },
        { nome: 'pilha com 5 elementos', f: t => {
          t.montaPilha('P', [10, 20, 30, 40, 50]);
          t.exec('RemoveBase(P)');
          t.seq(t.esvaziaPilha('P'), [50, 40, 30, 20], 'com a pilha 10 20 30 40 50 (topo 50), depois de RemoveBase(P) a pilha');
        } },
        { nome: 'pilha com um elemento fica vazia', f: t => {
          t.montaPilha('P', [7]);
          t.exec('RemoveBase(P)');
          t.seq(t.esvaziaPilha('P'), [], 'com a pilha só com o 7, depois de RemoveBase(P) a pilha');
        } },
        { nome: 'pilha vazia continua vazia (sem erro)', f: t => {
          t.montaPilha('P', []);
          t.exec('RemoveBase(P)');
          t.seq(t.esvaziaPilha('P'), [], 'com a pilha vazia, depois de RemoveBase(P) a pilha');
        } },
      ],
      dicas: [
        `Passe todos os elementos de P para a auxiliar (${c('Desempilha(P, x)')} e ${c('Empilha(Aux, x)')}). A ordem se inverte: a base de P vira o topo de Aux.`,
        `Agora desempilhe uma vez de Aux (é a antiga base, jogue fora) e devolva o resto para P, que volta à ordem original. Se Aux estiver vazia, ${c('Desempilha')} não faz nada, então a pilha vazia já está coberta.`,
      ],
      solucao: `
RemoveBase(P);
   InicializaPilha(Aux);
   enquanto NÃO PilhaVazia(P)
   faça   Desempilha(P, x);
          Empilha(Aux, x);
   Desempilha(Aux, x);          { a antiga base sai aqui }
   enquanto NÃO PilhaVazia(Aux)
   faça   Desempilha(Aux, x);
          Empilha(P, x);

InicializaPilha(P)
Empilha(P, 1)
Empilha(P, 2)
Empilha(P, 3)
RemoveBase(P)
escreva('do topo para a base:', P.Topo)
`,
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'duaspilhas', tipo: 'exercicio', tit: 'Duas pilhas em um vetor',
      fonte: 'Slides 02 · p. 255', prova: true,
      enunciado: 'Implemente duas pilhas em um único vetor, com um registro TpPilhas contendo o vetor e os topos. Implemente InicializaPilha1/2, PilhaVazia1/2, PilhaCheia1/2, Empilha1/2, Desempilha1/2 e ElementoDoTopo1/2.',
      html: `
<p>Um vetor só guarda as duas pilhas: a pilha 1 cresce do índice 0 para a direita e a pilha 2 cresce do índice TamMax para a esquerda. O espaço livre fica no meio e serve às duas.</p>
<pre>
 índice   0    1    2    3    4    5    6    7    8    9
 Elem   [ 10 | 20 | 30 |    |    |    |    |    | 80 | 90 ]
                    ↑                             ↑
                Topo1 = 2                     Topo2 = 8
</pre>
<p>A pilha 1 já está no editor (é a pilha estática da lição, com ${c('Topo1')}), mas <b>uma das operações dela não vale mais</b> com o vetor dividido: descubra qual e corrija. Depois escreva as seis da pilha 2: ${c('InicializaPilha2(P)')}, ${c('PilhaVazia2(P)')}, ${c('PilhaCheia2(P)')}, ${c('Empilha2(P, x)')}, ${c('Desempilha2(P, x)')} e ${c('ElementoDoTopo2(P)')}. Os testes declaram ${c('P : TpPilhas')} e usam o seu TamMax.</p>`,
      codigo: `
const TamMax = 9
tipo TpPilhas = registro
                   início
                      Elem : vetor[0..TamMax] de tipo;
                      Topo1, Topo2 : inteiro;
                   fim;

{ ---------- pilha 1: cresce do índice 0 para a direita ---------- }
InicializaPilha1(P)
   P.Topo1 ← -1

PilhaVazia1(P)
   PilhaVazia1 ← P.Topo1 = -1

PilhaCheia1(P)
   PilhaCheia1 ← P.Topo1 = TamMax

Empilha1(P, x)
   se NÃO PilhaCheia1(P)
   então  P.Topo1 ← P.Topo1 + 1
          P.Elem[P.Topo1] ← x

Desempilha1(P, x)
   se NÃO PilhaVazia1(P)
   então  x ← P.Elem[P.Topo1]
          P.Topo1 ← P.Topo1 - 1

ElementoDoTopo1(P)
   ElementoDoTopo1 ← P.Elem[P.Topo1]

{ ---------- pilha 2: cresce do índice TamMax para a esquerda ---------- }
InicializaPilha2(P)
   P.Topo2 ← 0                         { corrija }

PilhaVazia2(P)
   PilhaVazia2 ← VERDADEIRO            { corrija }

PilhaCheia2(P)
   PilhaCheia2 ← VERDADEIRO            { corrija }

Empilha2(P, x)
   escreva('falta escrever Empilha2')

Desempilha2(P, x)
   escreva('falta escrever Desempilha2')

ElementoDoTopo2(P)
   ElementoDoTopo2 ← 0                 { corrija }

P : TpPilhas
InicializaPilha1(P)
InicializaPilha2(P)
Empilha1(P, 10)
Empilha1(P, 20)
Empilha2(P, 90)
Empilha2(P, 80)
escreva(P)
escreva('topos:', ElementoDoTopo1(P), ElementoDoTopo2(P))
`,
      exige: ['InicializaPilha1(P)', 'PilhaVazia1(P)', 'PilhaCheia1(P)', 'Empilha1(P, x)', 'Desempilha1(P, x)', 'ElementoDoTopo1(P)',
        'InicializaPilha2(P)', 'PilhaVazia2(P)', 'PilhaCheia2(P)', 'Empilha2(P, x)', 'Desempilha2(P, x)', 'ElementoDoTopo2(P)'],
      testes: [
        { nome: 'recém-inicializadas: vazias e não cheias', f: t => {
          novasPilhas(t);
          t.ok(t.logicoDe('PilhaVazia1(P)') === true, 'depois de inicializar, PilhaVazia1(P) deveria dar VERDADEIRO');
          t.ok(t.logicoDe('PilhaVazia2(P)') === true, 'depois de inicializar, PilhaVazia2(P) deveria dar VERDADEIRO');
          t.ok(t.logicoDe('PilhaCheia1(P)') === false, 'depois de inicializar, PilhaCheia1(P) deveria dar FALSO');
          t.ok(t.logicoDe('PilhaCheia2(P)') === false, 'depois de inicializar, PilhaCheia2(P) deveria dar FALSO');
        } },
        { nome: 'a pilha 2 começa no fim do vetor e é LIFO', f: t => {
          novasPilhas(t);
          const tm = t.val('TamMax');
          t.exec('Empilha2(P, 10)');
          t.igual(elemVet(t, tm), 10, `a pilha 2 começa no fim do vetor: depois de Empilha2(P, 10), P.Elem[${tm}]`);
          t.ok(t.logicoDe('PilhaVazia2(P)') === false, 'depois de Empilha2(P, 10), PilhaVazia2(P) deveria dar FALSO');
          t.exec('Empilha2(P, 20)');
          t.exec('Empilha2(P, 30)');
          t.vale('ElementoDoTopo2(P)', 30);
          t.seq(desempilhaTudo(t, 2), [30, 20, 10], 'empilhando 10 20 30 na pilha 2, ela deveria devolver');
        } },
        { nome: 'as duas pilhas juntas não se misturam', f: t => {
          novasPilhas(t);
          for (const v of [1, 2, 3]) t.exec(`Empilha1(P, ${v})`);
          for (const v of [7, 8, 9]) t.exec(`Empilha2(P, ${v})`);
          t.igual(elemVet(t, 0), 1, 'a pilha 1 começa no índice 0: P.Elem[0]');
          t.vale('ElementoDoTopo1(P)', 3);
          t.vale('ElementoDoTopo2(P)', 9);
          t.seq(desempilhaTudo(t, 2), [9, 8, 7], 'com 1 2 3 na pilha 1 e 7 8 9 na pilha 2, a pilha 2 deveria devolver');
          t.seq(desempilhaTudo(t, 1), [3, 2, 1], 'e a pilha 1 deveria devolver');
        } },
        { nome: 'a pilha 1 não invade a pilha 2', f: t => {
          novasPilhas(t);
          const tam = t.val('TamMax') + 1;
          for (const v of [10, 20, 30, 40]) t.exec(`Empilha2(P, ${v})`);
          for (let i = 1; i <= tam; i++) t.exec(`Empilha1(P, ${i})`);
          t.igual(t.val('ElementoDoTopo2(P)'), 40, `com 10 20 30 40 na pilha 2, depois de tentar empilhar ${tam} elementos na pilha 1, ElementoDoTopo2(P) (se mudou, a pilha 1 escreveu por cima da pilha 2)`);
          t.ok(t.logicoDe('PilhaCheia1(P)') === true, `com 4 elementos na pilha 2 e ${tam - 4} na pilha 1, o vetor de ${tam} posições está todo ocupado: PilhaCheia1(P) deveria dar VERDADEIRO`);
          t.ok(t.logicoDe('PilhaCheia2(P)') === true, `com o vetor todo ocupado, PilhaCheia2(P) também deveria dar VERDADEIRO`);
          t.seq(desempilhaTudo(t, 2), [40, 30, 20, 10], `a pilha 2 tinha 40 30 20 10 e depois tentamos empilhar ${tam} elementos na pilha 1; a pilha 2 deveria continuar intacta (se não ficou, a pilha 1 passou por cima dela)`);
          const esp = [];
          for (let i = tam - 4; i >= 1; i--) esp.push(i);
          t.seq(desempilhaTudo(t, 1), esp, `só havia lugar para ${tam - 4} elementos na pilha 1; ela deveria devolver`);
        } },
        { nome: 'a pilha 2 não invade a pilha 1', f: t => {
          novasPilhas(t);
          const tam = t.val('TamMax') + 1;
          for (const v of [1, 2, 3]) t.exec(`Empilha1(P, ${v})`);
          for (let i = 1; i <= tam; i++) t.exec(`Empilha2(P, ${100 + i})`);
          t.vale('ElementoDoTopo1(P)', 3);
          t.ok(t.logicoDe('PilhaCheia2(P)') === true, `com 3 elementos na pilha 1 e ${tam - 3} na pilha 2, PilhaCheia2(P) deveria dar VERDADEIRO`);
          t.seq(desempilhaTudo(t, 1), [3, 2, 1], 'a pilha 1 tinha 1 2 3 e depois a pilha 2 foi enchida; a pilha 1 deveria continuar intacta');
          const esp = [];
          for (let i = tam - 3; i >= 1; i--) esp.push(100 + i);
          t.seq(desempilhaTudo(t, 2), esp, `só havia lugar para ${tam - 3} elementos na pilha 2; ela deveria devolver`);
        } },
        { nome: 'desempilhar de pilha vazia não muda nada', f: t => {
          novasPilhas(t);
          t.def('__y', 123);
          t.exec('Desempilha1(P, __y)');
          t.exec('Desempilha2(P, __y)');
          t.igual(pega(t, '__y'), 123, 'Desempilha1(P, __y)/Desempilha2(P, __y) com as pilhas vazias não deveriam mudar __y (uma variável do teste)');
          t.ok(t.logicoDe('PilhaVazia1(P)') && t.logicoDe('PilhaVazia2(P)'), 'depois de tentar desempilhar de pilhas vazias, as duas deveriam continuar vazias');
        } },
      ],
      dicas: [
        `A pilha 2 é o espelho da 1: começa "uma posição depois do fim" (${c('P.Topo2 ← TamMax + 1')}), e ${c('Empilha2')} primeiro <b>decrementa</b> o topo e depois grava. ${c('Desempilha2')} lê e depois <b>incrementa</b>.`,
        `Quando o vetor está cheio? Quando não sobra posição livre entre os topos: ${c('P.Topo1 + 1 = P.Topo2')}. Essa é a condição de ${c('PilhaCheia1')} (é ela que estava errada) e também de ${c('PilhaCheia2')}: as duas enchem ao mesmo tempo.`,
      ],
      solucao: `
const TamMax = 9
tipo TpPilhas = registro
                   início
                      Elem : vetor[0..TamMax] de tipo;
                      Topo1, Topo2 : inteiro;
                   fim;

InicializaPilha1(P);
   P.Topo1 ← -1;

PilhaVazia1(P);
   PilhaVazia1 ← P.Topo1 = -1;

PilhaCheia1(P);
   PilhaCheia1 ← P.Topo1 + 1 = P.Topo2;

Empilha1(P, x);
   se NÃO PilhaCheia1(P)
   então  P.Topo1 ← P.Topo1 + 1;
          P.Elem[P.Topo1] ← x;

Desempilha1(P, x);
   se NÃO PilhaVazia1(P)
   então  x ← P.Elem[P.Topo1];
          P.Topo1 ← P.Topo1 - 1;

ElementoDoTopo1(P);
   ElementoDoTopo1 ← P.Elem[P.Topo1];

InicializaPilha2(P);
   P.Topo2 ← TamMax + 1;

PilhaVazia2(P);
   PilhaVazia2 ← P.Topo2 = TamMax + 1;

PilhaCheia2(P);
   PilhaCheia2 ← P.Topo1 + 1 = P.Topo2;

Empilha2(P, x);
   se NÃO PilhaCheia2(P)
   então  P.Topo2 ← P.Topo2 - 1;
          P.Elem[P.Topo2] ← x;

Desempilha2(P, x);
   se NÃO PilhaVazia2(P)
   então  x ← P.Elem[P.Topo2];
          P.Topo2 ← P.Topo2 + 1;

ElementoDoTopo2(P);
   ElementoDoTopo2 ← P.Elem[P.Topo2];

P : TpPilhas
InicializaPilha1(P)
InicializaPilha2(P)
Empilha1(P, 10)
Empilha1(P, 20)
Empilha2(P, 90)
Empilha2(P, 80)
escreva(P)
escreva('topos:', ElementoDoTopo1(P), ElementoDoTopo2(P))
`,
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'hanoi', tipo: 'exercicio', tit: 'Torre de Hanói com pilhas',
      fonte: 'Slides 02 · p. 252', prova: true, bib: ['pilha'],
      enunciado: 'Considere uma partida da Torre de Hanói com cinco discos no pino inicial. Apresente a sequência de operações Empilha / Desempilha executada para passar os cinco discos para uma outra pilha.',
      html: `
<p>Os três pinos são pilhas da biblioteca e cada disco é um número (1 é o menor). Mover um disco é ${c('Desempilha')} de um pino e ${c('Empilha')} em outro; nunca um disco pode ficar sobre um menor.</p>
<p>No papel, a resposta é a lista dos movimentos, cada um com o seu ${c('Desempilha')} e o seu ${c('Empilha')}. Com os pinos A (início), B e C (destino), os 5 discos começam assim:</p>
<pre>
 1  Desempilha(A, 1); Empilha(C, 1)
 2  Desempilha(A, 2); Empilha(B, 2)
 3  Desempilha(C, 1); Empilha(B, 1)
 4  Desempilha(A, 3); Empilha(C, 3)
 5  Desempilha(B, 1); Empilha(A, 1)
 6  Desempilha(B, 2); Empilha(C, 2)
 7  Desempilha(A, 1); Empilha(C, 1)
 8  Desempilha(A, 4); Empilha(B, 4)
    ...
16  Desempilha(A, 5); Empilha(C, 5)      (o disco 5 se move uma vez só, bem no meio)
    ...
31  Desempilha(A, 1); Empilha(C, 1)
</pre>
<p>São 2⁵ − 1 = 31 movimentos (T(n) = 2T(n − 1) + 1). Aqui você escreve o procedimento recursivo ${c('Hanoi(n, Orig, Aux, Dest)')}, que leva os n discos de cima de Orig para Dest usando Aux, movendo os discos de verdade entre as pilhas. Os pinos chegam por referência e não têm nome para escrever, então escreva só o disco (por exemplo ${c("escreva('move o disco', d)")}). Os testes conferem os pinos no fim e contam os ${c('Empilha')}.</p>
<p><b>Caso base:</b> ${c('Hanoi(0, ...)')} não move nada e os testes chamam com n = 0. Use n = 0 como caso base (${c('se n > 0 então ...')}); com ${c('se n = 1')}, Hanoi(0) desce para n negativo e não para mais.</p>
<p>Para ver as 31 operações no formato da prova, rode esta variante (não tem teste). Ela recebe os <b>nomes</b> dos pinos como texto e só escreve; o disco que se move no meio de ${c('HanoiNomes(n, ...)')} é sempre o disco n:</p>
${cod(`
HanoiNomes(n, o, a, d);
   se n > 0
   então  HanoiNomes(n - 1, o, d, a);
          escreva('Desempilha(' + o + ', ' + n + '); Empilha(' + d + ', ' + n + ')');
          HanoiNomes(n - 1, a, o, d);

HanoiNomes(5, 'A', 'B', 'C')
`)}`,
      codigo: `
Hanoi(n, Orig, Aux, Dest)
   { leve os n discos de cima de Orig para Dest, usando Aux }
   Desempilha(Orig, d)
   Empilha(Dest, d)
   escreva('move o disco', d)

InicializaPilha(A)
InicializaPilha(B)
InicializaPilha(C)
para i ← 5 até 1 passo -1 faça
   Empilha(A, i)          { o disco 5 na base, o 1 no topo }
Hanoi(5, A, B, C)
escreva('pino C, do topo para a base:', C.Topo)
`,
      exige: ['Hanoi(n, Orig, Aux, Dest)'],
      testes: [
        { nome: '1 disco: um movimento', f: t => confereHanoi(t, 1) },
        { nome: '3 discos: 7 movimentos', f: t => confereHanoi(t, 3) },
        { nome: '5 discos: 31 movimentos', f: t => confereHanoi(t, 5) },
        { nome: 'pinos em outra ordem: Hanoi(2, B, C, A)', f: t => {
          t.montaPilha('A', []);
          t.montaPilha('B', [2, 1]);
          t.montaPilha('C', []);
          t.exec('Hanoi(2, B, C, A)');
          t.seq(t.esvaziaPilha('A'), [1, 2], 'com os discos 2 e 1 em B, depois de Hanoi(2, B, C, A) o pino A');
          t.seq(t.esvaziaPilha('B'), [], 'e o pino B');
        } },
        { nome: 'n = 0: nada acontece', f: t => {
          pinos(t, 1);
          t.zera();
          try { t.exec('Hanoi(0, A, B, C)'); }
          catch (e) {
            if (e && /chamadas aninhadas/.test(e.message || '')) t.ok(false, 'com n = 0 não há disco para mover; o caso base deve ser n = 0 (se n > 0 ...), senão Hanoi(0, A, B, C) desce para n negativo sem parar');
            throw e;
          }
          t.igual(t.novos(), 0, 'Hanoi(0, A, B, C) não deveria mover nada; número de Empilha');
          t.seq(t.esvaziaPilha('A'), [1], 'depois de Hanoi(0, A, B, C), o pino A');
        } },
      ],
      dicas: [
        `Caso base: com ${c('n = 0')} não há o que fazer. O corpo inteiro fica dentro de ${c('se n > 0')}.`,
        `Para n > 0: ${c('Hanoi(n - 1, Orig, Dest, Aux)')} tira os n − 1 menores do caminho; ${c('Desempilha(Orig, d)')} e ${c('Empilha(Dest, d)')} movem o maior; ${c('Hanoi(n - 1, Aux, Orig, Dest)')} traz os menores para cima dele.`,
      ],
      solucao: `
Hanoi(n, Orig, Aux, Dest);
   se n > 0
   então  Hanoi(n - 1, Orig, Dest, Aux);
          Desempilha(Orig, d);
          Empilha(Dest, d);
          escreva('move o disco', d);
          Hanoi(n - 1, Aux, Orig, Dest);

InicializaPilha(A)
InicializaPilha(B)
InicializaPilha(C)
para i ← 5 até 1 passo -1 faça
   Empilha(A, i)
Hanoi(5, A, B, C)
escreva('pino C, do topo para a base:', C.Topo)
`,
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'filas', tipo: 'licao', tit: 'Filas: estática, circular e dinâmica',
      fonte: 'Slides 02', bib: ['fila'],
      html: `
<p>Na <b>fila</b>, quem entra vai para o fim e quem sai é sempre o do início: o primeiro a entrar é o primeiro a sair (<b>FIFO</b>). Operações: ${c('InicializaFila(Q)')}, ${c('FilaVazia(Q)')}, ${c('FilaCheia(Q)')}, ${c('InsereFila(Q, x)')}, ${c('RemoveFila(Q, x)')}, ${c('PrimeiroDaFila(Q)')}.</p>
<h3>1. Estática simples, com DeslocaFila</h3>
<p>Vetor ${c('Elem[0..TamMax]')} e dois índices: ${c('Início')} (o primeiro) e ${c('Fim')} (o último). Vazia: ${c('Início > Fim')}. Remover só avança o Início, então a fila "anda" para a direita; quando o Fim chega em TamMax e ainda há lugar no começo, ${c('DeslocaFila')} empurra todos para o começo do vetor.</p>
${cod(`
const TamMax = 4
tipo TpFila = registro
                 início
                    Elem : vetor[0..TamMax] de tipo;
                    Início, Fim : inteiro;
                 fim;

InicializaFila(Q);
   Q.Início ← 0;
   Q.Fim ← -1;

FilaVazia(Q);
   FilaVazia ← Q.Início > Q.Fim;

FilaCheia(Q);
   FilaCheia ← Q.Fim - Q.Início = TamMax;      { TamMax + 1 elementos }

DeslocaFila(Q);
   j ← 0;
   para i ← Q.Início até Q.Fim
   faça   Q.Elem[j] ← Q.Elem[i];
          j ← j + 1;
   Q.Fim ← Q.Fim - Q.Início;
   Q.Início ← 0;

InsereFila(Q, x);
   se NÃO FilaCheia(Q)
   então  se Q.Fim = TamMax
          então  DeslocaFila(Q);
          Q.Fim ← Q.Fim + 1;
          Q.Elem[Q.Fim] ← x;

RemoveFila(Q, x);
   se NÃO FilaVazia(Q)
   então  x ← Q.Elem[Q.Início];
          Q.Início ← Q.Início + 1;

PrimeiroDaFila(Q);
   PrimeiroDaFila ← Q.Elem[Q.Início];

Q : TpFila
InicializaFila(Q)
InsereFila(Q, 10)
InsereFila(Q, 20)
InsereFila(Q, 30)
RemoveFila(Q, x)
RemoveFila(Q, x)
InsereFila(Q, 40)
InsereFila(Q, 50)
escreva(Q)            { o Fim chegou em TamMax, mas há lugar no começo }
InsereFila(Q, 60)     { DeslocaFila leva 30 40 50 para o começo antes de inserir }
escreva(Q)
escreva('primeiro:', PrimeiroDaFila(Q))
`)}
<p>Custo: ${c('InsereFila')} é <b>O(n)</b> no pior caso, por causa do deslocamento. As outras são Θ(1).</p>
<h3>2. Circular (código do professor)</h3>
<p>Em vez de deslocar, os índices dão a volta no vetor com ${c('resto(…, TamMax)')}. O vetor é ${c('Elem[0..TamMax-1]')} e ${c('Início')} aponta <b>uma posição antes</b> do primeiro. Vazia: ${c('Início = Fim')}. Para não confundir cheia com vazia, uma posição fica sempre livre: cabem TamMax − 1 elementos.</p>
${cod(`
const TamMax = 5
tipo TpFilaCirc = registro
                     início
                        Elem : vetor[0..TamMax-1] de tipo;
                        Início, Fim : inteiro;
                     fim;

InicializaFilaCirc(Q);
   Q.Início ← 0;
   Q.Fim ← 0;

FilaCircVazia(Q);
   FilaCircVazia ← Q.Início = Q.Fim;

FilaCircCheia(Q);
   FilaCircCheia ← resto((Q.Fim + 1), TamMax) = Q.Início;

InsereFilaCirc(Q, x);
   se NÃO FilaCircCheia(Q)
   então  Q.Fim ← resto((Q.Fim + 1), TamMax);
          Q.Elem[Q.Fim] ← x;

RemoveFilaCirc(Q, x);
   se NÃO FilaCircVazia(Q)
   então  Q.Início ← resto((Q.Início + 1), TamMax);
          x ← Q.Elem[Q.Início];

PrimeiroDaFilaCirc(Q);
   PrimeiroDaFilaCirc ← Q.Elem[resto((Q.Início + 1), TamMax)];

Q : TpFilaCirc
InicializaFilaCirc(Q)
para i ← 1 até 4 faça
   InsereFilaCirc(Q, i * 10)
escreva(Q, 'cheia?', FilaCircCheia(Q))     { 4 elementos num vetor de 5: cheia }
RemoveFilaCirc(Q, x)
RemoveFilaCirc(Q, x)
InsereFilaCirc(Q, 50)                      { o Fim dá a volta: posição 0 }
InsereFilaCirc(Q, 60)
escreva(Q)
enquanto NÃO FilaCircVazia(Q) faça
   RemoveFilaCirc(Q, x)
   escreva('saiu', x)
`)}
<p>Todas Θ(1). Armadilha clássica: esquecer que ${c('Início')} fica uma posição antes do primeiro (por isso ${c('RemoveFilaCirc')} avança antes de ler).</p>
<h3>3. Dinâmica: a biblioteca fila</h3>
<p>Lista ligada com dois ponteiros: ${c('Início')} (de onde se remove) e ${c('Fim')} (onde se insere). Tudo Θ(1), sem limite. É o código da biblioteca <b>fila</b>, carregada nos exercícios de fila:</p>
${cod(bibTxt('fila'))}
${cod(`
InicializaFila(F)
InsereFila(F, 10)
InsereFila(F, 20)
InsereFila(F, 30)
escreva(F.Início, '| último:', F.Fim^.info)
RemoveFila(F, x)
escreva('saiu', x, '| primeiro agora:', PrimeiroDaFila(F))
`)}
<h3>Armadilhas</h3>
<ul>
  <li>Na fila dinâmica, inserir numa fila vazia muda o ${c('Início')} também; remover o último elemento precisa voltar ${c('Fim')} para nil.</li>
  <li>${c('PrimeiroDaFila')} em fila vazia dá erro: teste ${c('FilaVazia')} antes.</li>
  <li>Como na pilha, a fila é um TAD: nos exercícios use só as operações.</li>
</ul>`,
      codigo: `
InicializaFila(F)
InsereFila(F, 10)
InsereFila(F, 20)
InsereFila(F, 30)
escreva(F.Início, '| último:', F.Fim^.info)
RemoveFila(F, x)
escreva('saiu', x, '| primeiro agora:', PrimeiroDaFila(F))
`,
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'invpilha', tipo: 'exercicio', tit: 'Inverter uma pilha usando uma fila',
      fonte: 'Slides 02 · p. 253', prova: true, bib: ['pilha', 'fila'],
      enunciado: 'Faça uma função que inverta os elementos de uma pilha utilizando uma fila.',
      html: `
<p>Escreva ${c('InvertePilha(P)')}: depois dela, o antigo topo fica na base e a antiga base fica no topo. Use uma fila auxiliar e só as operações das bibliotecas pilha e fila (as duas estão carregadas).</p>`,
      codigo: `
InvertePilha(P)
   { use uma fila auxiliar }
   InicializaFila(F)

InicializaPilha(P)
Empilha(P, 1)
Empilha(P, 2)
Empilha(P, 3)
InvertePilha(P)
escreva('topo:', ElementoDoTopo(P), '| do topo para a base:', P.Topo)
`,
      exige: ['InvertePilha(P)'],
      testes: [
        { nome: 'pilha 1 2 3 (topo 3) passa a ter topo 1', f: t => {
          t.montaPilha('P', [1, 2, 3]);
          t.exec('InvertePilha(P)');
          t.seq(t.esvaziaPilha('P'), [1, 2, 3], 'com a pilha 1 2 3 (topo 3), depois de InvertePilha(P) a pilha (do topo para a base)');
        } },
        { nome: 'pilha com 5 elementos', f: t => {
          t.montaPilha('P', [5, 4, 9, 7, 8]);
          t.exec('InvertePilha(P)');
          t.seq(t.esvaziaPilha('P'), [5, 4, 9, 7, 8], 'com a pilha 5 4 9 7 8 (topo 8), depois de InvertePilha(P) a pilha (do topo para a base)');
        } },
        { nome: 'pilha vazia e pilha com um elemento', f: t => {
          t.montaPilha('P', []);
          t.exec('InvertePilha(P)');
          t.seq(t.esvaziaPilha('P'), [], 'com a pilha vazia, depois de InvertePilha(P) a pilha');
          t.montaPilha('P', [6]);
          t.exec('InvertePilha(P)');
          t.seq(t.esvaziaPilha('P'), [6], 'com a pilha só com o 6, depois de InvertePilha(P) a pilha');
        } },
        { nome: 'usa uma fila auxiliar, como pede o enunciado', f: t => {
          const ch = chamadas(t, 'InvertePilha');
          t.ok(ch.has('InsereFila') && ch.has('RemoveFila'), 'InvertePilha deveria usar uma fila auxiliar (InsereFila/RemoveFila), como pede o enunciado');
        } },
      ],
      dicas: [
        `Desempilhe tudo de P inserindo na fila: os elementos entram na fila na ordem topo → base.`,
        `A fila devolve na mesma ordem em que recebeu. Removendo da fila e empilhando de volta em P, o antigo topo entra primeiro e vai parar na base. (Com uma segunda pilha no lugar da fila, a ordem seria invertida duas vezes e nada mudaria.)`,
      ],
      solucao: `
InvertePilha(P);
   InicializaFila(F);
   enquanto NÃO PilhaVazia(P)
   faça   Desempilha(P, x);
          InsereFila(F, x);
   enquanto NÃO FilaVazia(F)
   faça   RemoveFila(F, x);
          Empilha(P, x);

InicializaPilha(P)
Empilha(P, 1)
Empilha(P, 2)
Empilha(P, 3)
InvertePilha(P)
escreva('topo:', ElementoDoTopo(P), '| do topo para a base:', P.Topo)
`,
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'invfila', tipo: 'exercicio', tit: 'Inverter uma fila e intercalar duas filas',
      fonte: 'Slides 02 · p. 257', prova: true, bib: ['pilha', 'fila'],
      enunciado: 'Faça uma função que inverta os elementos de uma fila utilizando uma pilha. Faça uma função que receba duas filas F1 e F2 ordenadas em ordem crescente e que gere uma única fila ordenada; F1 e F2 ficarão vazias.',
      html: `
<p>Duas funções, usando só as operações das bibliotecas pilha e fila:</p>
<ul>
  <li>${c('InverteFila(F)')}: inverte a fila F usando uma pilha.</li>
  <li>${c('IntercalaFilas(F1, F2, S)')}: F1 e F2 estão em ordem crescente; gere em S uma fila com todos os elementos em ordem crescente. Comece com ${c('InicializaFila(S)')} dentro da função. No fim, F1 e F2 ficam vazias.</li>
</ul>
<p>Para comparar os primeiros sem tirá-los da fila, use ${c('PrimeiroDaFila')}.</p>`,
      codigo: `
InverteFila(F)
   { use uma pilha auxiliar }
   InicializaPilha(P)

IntercalaFilas(F1, F2, S)
   InicializaFila(S)

InicializaFila(A)
InsereFila(A, 1)
InsereFila(A, 2)
InsereFila(A, 3)
InverteFila(A)
escreva('A invertida:', A.Início)

InicializaFila(B)
InsereFila(B, 1)
InsereFila(B, 4)
InicializaFila(C)
InsereFila(C, 2)
InsereFila(C, 3)
IntercalaFilas(B, C, S)
escreva('S:', S.Início)
`,
      exige: ['InverteFila(F)', 'IntercalaFilas(F1, F2, S)'],
      testes: [
        { nome: 'InverteFila: 1 2 3 vira 3 2 1', f: t => {
          t.montaFila('F', [1, 2, 3]);
          t.exec('InverteFila(F)');
          t.seq(t.esvaziaFila('F'), [3, 2, 1], 'com a fila 1 2 3 (1 é o primeiro), depois de InverteFila(F) a fila (do primeiro ao último)');
        } },
        { nome: 'InverteFila: fila vazia e com um elemento', f: t => {
          t.montaFila('F', []);
          t.exec('InverteFila(F)');
          t.seq(t.esvaziaFila('F'), [], 'com a fila vazia, depois de InverteFila(F) a fila');
          t.montaFila('F', [8]);
          t.exec('InverteFila(F)');
          t.seq(t.esvaziaFila('F'), [8], 'com a fila só com o 8, depois de InverteFila(F) a fila');
        } },
        { nome: 'InverteFila usa uma pilha, como pede o enunciado', f: t => {
          const ch = chamadas(t, 'InverteFila');
          t.ok(ch.has('Empilha') && ch.has('Desempilha'), 'InverteFila deveria usar uma pilha auxiliar (Empilha/Desempilha), como pede o enunciado');
        } },
        { nome: 'IntercalaFilas: 1 4 6 com 2 3 7 8', f: t => {
          t.montaFila('F1', [1, 4, 6]);
          t.montaFila('F2', [2, 3, 7, 8]);
          t.ip.global.vars.delete('S');
          t.exec('IntercalaFilas(F1, F2, S)');
          t.seq(t.esvaziaFila('S'), [1, 2, 3, 4, 6, 7, 8], 'com F1 = 1 4 6 e F2 = 2 3 7 8, a fila S');
          t.ok(t.logicoDe('FilaVazia(F1)') && t.logicoDe('FilaVazia(F2)'), 'depois de IntercalaFilas, F1 e F2 deveriam estar vazias');
          t.montaFila('F1', [1, 2, 5]);
          t.montaFila('F2', [3, 4]);
          t.ip.global.vars.delete('S');
          t.exec('IntercalaFilas(F1, F2, S)');
          t.seq(t.esvaziaFila('S'), [1, 2, 3, 4, 5], 'com F1 = 1 2 5 e F2 = 3 4, a fila S (compare os primeiros das filas e tire só o menor; tirar um de cada fila por vez não funciona)');
        } },
        { nome: 'IntercalaFilas: uma das filas vazia', f: t => {
          t.montaFila('F1', []);
          t.montaFila('F2', [5, 9]);
          t.ip.global.vars.delete('S');
          t.exec('IntercalaFilas(F1, F2, S)');
          t.seq(t.esvaziaFila('S'), [5, 9], 'com F1 vazia e F2 = 5 9, a fila S');
          t.montaFila('F1', [2, 3]);
          t.montaFila('F2', []);
          t.ip.global.vars.delete('S');
          t.exec('IntercalaFilas(F1, F2, S)');
          t.seq(t.esvaziaFila('S'), [2, 3], 'com F1 = 2 3 e F2 vazia, a fila S');
          t.ok(t.logicoDe('FilaVazia(F1)'), 'depois de IntercalaFilas, F1 deveria estar vazia');
        } },
        { nome: 'IntercalaFilas: valores repetidos e as duas vazias', f: t => {
          t.montaFila('F1', [1, 3, 3]);
          t.montaFila('F2', [1, 2, 3]);
          t.ip.global.vars.delete('S');
          t.exec('IntercalaFilas(F1, F2, S)');
          t.seq(t.esvaziaFila('S'), [1, 1, 2, 3, 3, 3], 'com F1 = 1 3 3 e F2 = 1 2 3, a fila S');
          t.montaFila('F1', []);
          t.montaFila('F2', []);
          t.ip.global.vars.delete('S');
          t.exec('IntercalaFilas(F1, F2, S)');
          t.seq(t.esvaziaFila('S'), [], 'com F1 e F2 vazias, a fila S');
        } },
      ],
      dicas: [
        `InverteFila é a InvertePilha ao contrário: remova tudo da fila empilhando, depois desempilhe tudo inserindo na fila.`,
        `IntercalaFilas: ${c('enquanto NÃO FilaVazia(F1) E NÃO FilaVazia(F2)')}, compare ${c('PrimeiroDaFila(F1) <= PrimeiroDaFila(F2)')}, remova da fila que tem o menor e insira em S.`,
        `Quando uma das filas acabar, a outra ainda pode ter elementos (todos maiores): passe o resto dela para S com mais um laço (um para F1 e outro para F2).`,
      ],
      solucao: `
InverteFila(F);
   InicializaPilha(P);
   enquanto NÃO FilaVazia(F)
   faça   RemoveFila(F, x);
          Empilha(P, x);
   enquanto NÃO PilhaVazia(P)
   faça   Desempilha(P, x);
          InsereFila(F, x);

IntercalaFilas(F1, F2, S);
   InicializaFila(S);
   enquanto NÃO FilaVazia(F1) E NÃO FilaVazia(F2)
   faça   se PrimeiroDaFila(F1) <= PrimeiroDaFila(F2)
          então  RemoveFila(F1, x)
          senão  RemoveFila(F2, x);
          InsereFila(S, x);
   enquanto NÃO FilaVazia(F1)
   faça   RemoveFila(F1, x);
          InsereFila(S, x);
   enquanto NÃO FilaVazia(F2)
   faça   RemoveFila(F2, x);
          InsereFila(S, x);

InicializaFila(A)
InsereFila(A, 1)
InsereFila(A, 2)
InsereFila(A, 3)
InverteFila(A)
escreva('A invertida:', A.Início)

InicializaFila(B)
InsereFila(B, 1)
InsereFila(B, 4)
InicializaFila(C)
InsereFila(C, 2)
InsereFila(C, 3)
IntercalaFilas(B, C, S)
escreva('S:', S.Início)
`,
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'posneg', tipo: 'exercicio', tit: 'Positivos antes dos negativos; InicializaFila liberando as células',
      fonte: 'Slides 02 · p. 258', prova: true, bib: ['fila'],
      enunciado: 'Faça uma função que receba uma fila de números inteiros e que devolva a mesma fila com todos os elementos positivos posicionados antes de todos os elementos negativos. Implemente também InicializaFila(Q) para fila em lista ligada, devolvendo as células à memória.',
      html: `
<p>Duas partes (a biblioteca fila está carregada):</p>
<ul>
  <li>${c('PosNeg(F)')}: reorganiza F para que todos os positivos fiquem antes de todos os negativos. O enunciado não diz onde fica o zero: escolha um lado e escreva num comentário (os testes não usam zero). Os testes aceitam qualquer ordem dentro de cada grupo.</li>
  <li>${c('InicializaFila(Q)')}: a da biblioteca só faz ${c('Q.Início ← nil')} e ${c('Q.Fim ← nil')}. A sua devolve com ${c('dispose')} cada nó antes, e substitui a da biblioteca.</li>
</ul>
<p><b>Cuidado:</b> a sua InicializaFila lê ${c('Q.Início')}, então só funciona numa fila que já existe. Uma fila nova, como as auxiliares de PosNeg, ainda não tem Início nem Fim: comece-a com ${c('Aux.Início ← nil')} e ${c('Aux.Fim ← nil')}.</p>
<p>Isso é só por causa deste exercício, que junta as duas partes. <b>Na prova</b>, PosNeg começa com ${c('InicializaFila(Pos)')} e ${c('InicializaFila(Neg)')}, como no esboço do professor: a fila é um TAD e quem a usa não mexe nos campos. A InicializaFila que libera as células serve para reinicializar uma fila que já existe.</p>`,
      codigo: `
InicializaFila(Q)
   { devolva as células à memória (dispose) }
   Q.Início ← nil
   Q.Fim ← nil

PosNeg(F)
   { positivos antes dos negativos; o zero fica do lado que você escolher }
   Q ← F

F.Início ← nil          { a primeira inicialização: a fila ainda não existia }
F.Fim ← nil
InsereFila(F, 3)
InsereFila(F, -1)
InsereFila(F, 5)
InsereFila(F, -7)
InsereFila(F, 2)
PosNeg(F)
escreva(F.Início)
InicializaFila(F)
escreva('vazia?', FilaVazia(F))
`,
      exige: ['PosNeg(F)', 'InicializaFila(Q)'],
      testes: [
        { nome: 'PosNeg: 3 -1 5 -7 2 -4', f: t => {
          const vals = [3, -1, 5, -7, 2, -4];
          filaDe(t, 'F', vals);
          t.exec('PosNeg(F)');
          const obt = conteudoFila(t, 'F');
          const ord = a => [...a].sort((x, y) => x - y).join(' ');
          t.ok(ord(obt) === ord(vals), `com a fila ${txt(vals)}, depois de PosNeg(F) a fila deveria ter os mesmos elementos, mas ficou ${txt(obt)}`);
          const k = obt.findIndex(x => x < 0);
          t.ok(k < 0 || obt.slice(k).every(x => x < 0), `com a fila ${txt(vals)}, depois de PosNeg(F) os positivos deveriam vir antes de todos os negativos, mas a fila ficou ${txt(obt)}`);
        } },
        { nome: 'PosNeg: negativos na frente', f: t => {
          const vals = [-2, -9, 4, 1];
          filaDe(t, 'F', vals);
          t.exec('PosNeg(F)');
          const obt = conteudoFila(t, 'F');
          t.ok(obt.length === 4 && obt.slice(0, 2).every(x => x > 0) && obt.slice(2).every(x => x < 0), `com a fila ${txt(vals)}, depois de PosNeg(F) a fila deveria ter 4 1 (ou 1 4) e depois os negativos, mas ficou ${txt(obt)}`);
        } },
        { nome: 'PosNeg: só positivos, só negativos, vazia', f: t => {
          filaDe(t, 'F', [1, 2, 3]);
          t.exec('PosNeg(F)');
          t.seq(conteudoFila(t, 'F'), [1, 2, 3], 'com a fila 1 2 3 (só positivos), depois de PosNeg(F) a fila');
          filaDe(t, 'F', [-1, -2]);
          t.exec('PosNeg(F)');
          t.seq(conteudoFila(t, 'F').sort((x, y) => y - x), [-1, -2], 'com a fila -1 -2 (só negativos), depois de PosNeg(F) a fila');
          filaDe(t, 'F', []);
          t.exec('PosNeg(F)');
          t.seq(conteudoFila(t, 'F'), [], 'com a fila vazia, depois de PosNeg(F) a fila');
        } },
        { nome: 'InicializaFila: devolve as 3 células', f: t => {
          filaDe(t, 'F', [1, 2, 3]);
          t.zera();
          t.exec('InicializaFila(F)');
          ehNil(t, 'F', 'Início', 'depois de InicializaFila(F), F.Início');
          ehNil(t, 'F', 'Fim', 'depois de InicializaFila(F), F.Fim');
          t.igual(t.liberados(), 3, 'com a fila 1 2 3, número de nós devolvidos com dispose');
        } },
        { nome: 'InicializaFila: fila vazia', f: t => {
          filaDe(t, 'F', []);
          t.zera();
          t.exec('InicializaFila(F)');
          ehNil(t, 'F', 'Início', 'com a fila vazia, depois de InicializaFila(F), F.Início');
          ehNil(t, 'F', 'Fim', 'com a fila vazia, depois de InicializaFila(F), F.Fim');
          t.igual(t.liberados(), 0, 'com a fila vazia, número de nós liberados');
        } },
      ],
      dicas: [
        `InicializaFila: igual à da pilha, andando por ${c('Q.Início')} (guarde o nó, avance, dispose) e terminando com ${c('Q.Fim ← nil')}.`,
        `PosNeg: tire todos os elementos de F, colocando os positivos numa fila Pos e os negativos numa fila Neg (as duas começam com ${c('.Início ← nil')} e ${c('.Fim ← nil')}). Depois devolva Pos inteira para F e, em seguida, Neg inteira.`,
      ],
      solucao: `
InicializaFila(Q);
   enquanto Q.Início <> nil
   faça   N ← Q.Início;
          Q.Início ← N^.prox;
          dispose(N);
   Q.Fim ← nil;

PosNeg(F);
   { o zero fica junto com os positivos }
   { Só neste exercício: a InicializaFila acima lê Q.Início e só serve para uma fila que já }
   { existe. Na prova, comece com InicializaFila(Pos) e InicializaFila(Neg), como o professor; }
   { a InicializaFila que libera as células é para reinicializar uma fila que já existe. }
   Pos.Início ← nil;
   Pos.Fim ← nil;
   Neg.Início ← nil;
   Neg.Fim ← nil;
   enquanto NÃO FilaVazia(F)
   faça   RemoveFila(F, x);
          se x >= 0
          então  InsereFila(Pos, x)
          senão  InsereFila(Neg, x);
   enquanto NÃO FilaVazia(Pos)
   faça   RemoveFila(Pos, x);
          InsereFila(F, x);
   enquanto NÃO FilaVazia(Neg)
   faça   RemoveFila(Neg, x);
          InsereFila(F, x);

F.Início ← nil
F.Fim ← nil
InsereFila(F, 3)
InsereFila(F, -1)
InsereFila(F, 5)
InsereFila(F, -7)
InsereFila(F, 2)
PosNeg(F)
escreva(F.Início)
InicializaFila(F)
escreva('vazia?', FilaVazia(F))
`,
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'decrementa', tipo: 'exercicio', tit: 'Esvaziar a fila decrementando',
      fonte: 'Slides 02 · p. 259', prova: true, bib: ['fila'],
      enunciado: 'Faça uma função que receba uma fila de números inteiros e que a esvazie assim: remova o primeiro elemento; se for positivo, decremente-o e insira-o novamente na fila; se for negativo ou zero, descarte-o.',
      html: `
<p>Escreva ${c('Esvazia(F)')}, que esvazia a fila do jeito do enunciado e <b>escreve cada elemento no momento em que ele é removido</b> (só o número, com ${c('escreva(x)')}). Exemplo: com a fila 3, −1, 2, 0 a sequência de remoções é ${c('3 -1 2 0 2 1 1 0 0')}. Use as operações da biblioteca fila.</p>`,
      codigo: `
Esvazia(F)
   { remova o primeiro; se for positivo, decremente e insira de novo; senão, descarte }
   RemoveFila(F, x)
   escreva(x)

InicializaFila(F)
InsereFila(F, 3)
InsereFila(F, -1)
InsereFila(F, 2)
InsereFila(F, 0)
Esvazia(F)
escreva('vazia?', FilaVazia(F))
`,
      exige: ['Esvazia(F)'],
      testes: [
        { nome: 'exemplo: 3 -1 2 0', f: t => {
          t.montaFila('F', [3, -1, 2, 0]);
          t.escreve('Esvazia(F)', '3 -1 2 0 2 1 1 0 0');
          t.ok(t.logicoDe('FilaVazia(F)'), 'depois de Esvazia(F), a fila deveria estar vazia');
        } },
        { nome: 'só negativos e zero: saem direto', f: t => {
          t.montaFila('F', [-5, 0, -2]);
          t.escreve('Esvazia(F)', '-5 0 -2');
          t.ok(t.logicoDe('FilaVazia(F)'), 'depois de Esvazia(F), a fila deveria estar vazia');
        } },
        { nome: 'um elemento: 2', f: t => {
          t.montaFila('F', [2]);
          t.escreve('Esvazia(F)', '2 1 0');
        } },
        { nome: 'dois positivos se alternam: 2 1', f: t => {
          t.montaFila('F', [2, 1]);
          t.escreve('Esvazia(F)', '2 1 1 0 0');
        } },
        { nome: 'fila vazia: não escreve nada', f: t => {
          t.montaFila('F', []);
          t.escreve('Esvazia(F)', '');
        } },
      ],
      dicas: [
        `O laço é ${c('enquanto NÃO FilaVazia(F)')}: a cada volta, ${c('RemoveFila(F, x)')} e ${c('escreva(x)')}.`,
        `Se ${c('x > 0')}, devolva ${c('x - 1')} para o fim da fila (${c('InsereFila(F, x - 1)')}); senão não faz nada (a RemoveFila já tirou e liberou o nó). Termina porque cada positivo diminui até chegar a 0.`,
      ],
      solucao: `
Esvazia(F);
   enquanto NÃO FilaVazia(F)
   faça   RemoveFila(F, x);
          escreva(x);
          se x > 0
          então  InsereFila(F, x - 1);

InicializaFila(F)
InsereFila(F, 3)
InsereFila(F, -1)
InsereFila(F, 2)
InsereFila(F, 0)
Esvazia(F)
escreva('vazia?', FilaVazia(F))
`,
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'pilha2filas', tipo: 'exercicio', tit: 'Pilha implementada com duas filas',
      fonte: 'Slides 02 · p. 256', prova: true, bib: ['fila'],
      enunciado: 'Implemente uma pilha utilizando duas filas, com um registro TpPilha cujos campos são as duas filas, e as operações de manipulação.',
      html: `
<p>A biblioteca fila está carregada (a de pilha, não). Monte a pilha num registro com duas filas, ${c('F1, F2 : TpFila')}, e escreva ${c('InicializaPilha(P)')}, ${c('PilhaVazia(P)')}, ${c('Empilha(P, x)')}, ${c('Desempilha(P, x)')} e ${c('ElementoDoTopo(P)')} usando só as operações da fila sobre ${c('P.F1')} e ${c('P.F2')}.</p>
<p>Os testes usam as suas operações como um usuário da pilha faria, e conferem que os elementos estão guardados nas duas filas.</p>`,
      codigo: `
tipo TpPilha = registro
                  início
                     F1, F2 : TpFila;
                  fim;

InicializaPilha(P)
   InicializaFila(P.F1)
   InicializaFila(P.F2)

PilhaVazia(P)
   PilhaVazia ← VERDADEIRO       { corrija }

Empilha(P, x)
   escreva('falta escrever Empilha')

Desempilha(P, x)
   escreva('falta escrever Desempilha')

ElementoDoTopo(P)
   ElementoDoTopo ← 0            { corrija }

InicializaPilha(P)
Empilha(P, 1)
Empilha(P, 2)
Empilha(P, 3)
escreva('topo:', ElementoDoTopo(P))
enquanto NÃO PilhaVazia(P) faça
   Desempilha(P, x)
   escreva('saiu', x)
`,
      exige: ['InicializaPilha(P)', 'PilhaVazia(P)', 'Empilha(P, x)', 'Desempilha(P, x)', 'ElementoDoTopo(P)'],
      testes: [
        { nome: 'empilha 1 2 3 e desempilha 3 2 1', f: t => {
          t.seq(pilhaPelas(t, [1, 2, 3]), [3, 2, 1], 'empilhando 1 2 3, os elementos deveriam sair na ordem');
        } },
        { nome: 'ElementoDoTopo não tira o elemento', f: t => {
          t.montaPilha('P', [1, 2, 3]);
          t.vale('ElementoDoTopo(P)', 3);
          t.vale('ElementoDoTopo(P)', 3);
          t.seq(t.esvaziaPilha('P'), [3, 2, 1], 'depois de chamar ElementoDoTopo duas vezes, a pilha deveria continuar 3 2 1');
        } },
        { nome: 'operações misturadas', f: t => {
          t.montaPilha('P', [10, 20]);
          t.exec('Desempilha(P, __y)');
          t.igual(pega(t, '__y'), 20, 'com 10 20 empilhados, Desempilha(P, __y) deveria pôr em __y (uma variável do teste)');
          t.exec('Empilha(P, 30)');
          t.exec('Empilha(P, 40)');
          t.exec('Desempilha(P, __y)');
          t.igual(pega(t, '__y'), 40, 'depois de empilhar 30 e 40, Desempilha(P, __y) deveria pôr em __y');
          t.vale('ElementoDoTopo(P)', 30);
          t.seq(t.esvaziaPilha('P'), [30, 10], 'no fim, a pilha (do topo para a base)');
        } },
        { nome: 'pilha vazia e com um elemento', f: t => {
          t.montaPilha('P', []);
          t.ok(t.logicoDe('PilhaVazia(P)') === true, 'depois de InicializaPilha(P), PilhaVazia(P) deveria dar VERDADEIRO');
          t.exec('Empilha(P, 5)');
          t.ok(t.logicoDe('PilhaVazia(P)') === false, 'depois de Empilha(P, 5), PilhaVazia(P) deveria dar FALSO');
          t.vale('ElementoDoTopo(P)', 5);
          t.exec('Desempilha(P, __y)');
          t.igual(pega(t, '__y'), 5, 'Desempilha(P, __y) com só o 5 na pilha deveria pôr em __y (uma variável do teste)');
          t.ok(t.logicoDe('PilhaVazia(P)') === true, 'depois de desempilhar o único elemento, PilhaVazia(P) deveria dar VERDADEIRO');
        } },
        { nome: 'a pilha é feita de duas filas', f: t => {
          t.montaPilha('P', [1, 2, 3]);
          const p = partes(t, 'P', 'Início');
          t.ok(p.n >= 2, `P deveria ser um registro com duas filas da biblioteca (campos F1 e F2 do tipo TpFila, iniciados com InicializaFila), mas tem ${p.n}`);
          t.igual(p.elems, 3, 'depois de empilhar 1 2 3, total de elementos guardados nas filas de P');
        } },
      ],
      dicas: [
        `Empilha é só ${c('InsereFila(P.F1, x)')}: F1 guarda os elementos na ordem em que entraram, e o topo é o <b>último</b> da fila.`,
        `Para desempilhar, passe os elementos de F1 para F2 um a um. O último a sair de F1 é o topo, e ele não vai para F2. Como saber que é o último? Depois de removê-lo, F1 ficou vazia: ${c('RemoveFila(P.F1, x)')} e, ${c('enquanto NÃO FilaVazia(P.F1)')}, ${c('InsereFila(P.F2, x)')} seguido de nova remoção.`,
        `No fim, F2 tem os outros na ordem certa: troque os papéis (${c('Aux ← P.F1; P.F1 ← P.F2; P.F2 ← Aux')}). ElementoDoTopo pode ser ${c('Desempilha')} seguido de ${c('Empilha')} do mesmo valor. Custo: Empilha Θ(1), Desempilha Θ(n).`,
      ],
      solucao: `
tipo TpPilha = registro
                  início
                     F1, F2 : TpFila;
                  fim;

InicializaPilha(P);
   InicializaFila(P.F1);
   InicializaFila(P.F2);

PilhaVazia(P);
   PilhaVazia ← FilaVazia(P.F1);

Empilha(P, x);
   InsereFila(P.F1, x);

Desempilha(P, x);
   se NÃO PilhaVazia(P)
   então  RemoveFila(P.F1, x);
          enquanto NÃO FilaVazia(P.F1)
          faça   InsereFila(P.F2, x);
                 RemoveFila(P.F1, x);
          Aux ← P.F1;          { x é o topo; os outros estão em F2 }
          P.F1 ← P.F2;
          P.F2 ← Aux;

ElementoDoTopo(P);
   Desempilha(P, x);
   Empilha(P, x);
   ElementoDoTopo ← x;

InicializaPilha(P)
Empilha(P, 1)
Empilha(P, 2)
Empilha(P, 3)
escreva('topo:', ElementoDoTopo(P))
enquanto NÃO PilhaVazia(P) faça
   Desempilha(P, x)
   escreva('saiu', x)
`,
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'fila2pilhas', tipo: 'exercicio', tit: 'Fila implementada com duas pilhas',
      fonte: 'Slides 02 · p. 260', prova: true, bib: ['pilha'],
      enunciado: 'Implemente uma fila utilizando duas pilhas, com um registro TpFila cujos campos são as duas pilhas, e as operações de manipulação.',
      html: `
<p>O simétrico do anterior: a biblioteca pilha está carregada (a de fila, não). Monte a fila num registro com duas pilhas, ${c('P1, P2 : TpPilha')}, e escreva ${c('InicializaFila(F)')}, ${c('FilaVazia(F)')}, ${c('InsereFila(F, x)')}, ${c('RemoveFila(F, x)')} e ${c('PrimeiroDaFila(F)')} usando só as operações da pilha sobre ${c('F.P1')} e ${c('F.P2')}.</p>
<p>Ideia: P1 é a pilha de entrada e P2 a de saída. Despejar uma pilha na outra inverte a ordem, e quem estava no fundo (o mais antigo) fica no topo.</p>`,
      codigo: `
tipo TpFila = registro
                 início
                    P1, P2 : TpPilha;
                 fim;

InicializaFila(F)
   InicializaPilha(F.P1)
   InicializaPilha(F.P2)

FilaVazia(F)
   FilaVazia ← VERDADEIRO        { corrija }

InsereFila(F, x)
   escreva('falta escrever InsereFila')

RemoveFila(F, x)
   escreva('falta escrever RemoveFila')

PrimeiroDaFila(F)
   PrimeiroDaFila ← 0            { corrija }

InicializaFila(F)
InsereFila(F, 1)
InsereFila(F, 2)
InsereFila(F, 3)
escreva('primeiro:', PrimeiroDaFila(F))
enquanto NÃO FilaVazia(F) faça
   RemoveFila(F, x)
   escreva('saiu', x)
`,
      exige: ['InicializaFila(F)', 'FilaVazia(F)', 'InsereFila(F, x)', 'RemoveFila(F, x)', 'PrimeiroDaFila(F)'],
      testes: [
        { nome: 'insere 1 2 3 e remove 1 2 3', f: t => {
          t.montaFila('F', [1, 2, 3]);
          t.seq(t.esvaziaFila('F'), [1, 2, 3], 'inserindo 1 2 3, os elementos deveriam sair na ordem');
        } },
        { nome: 'PrimeiroDaFila não remove', f: t => {
          t.montaFila('F', [5, 6]);
          t.vale('PrimeiroDaFila(F)', 5);
          t.vale('PrimeiroDaFila(F)', 5);
          t.seq(t.esvaziaFila('F'), [5, 6], 'depois de chamar PrimeiroDaFila duas vezes, a fila deveria continuar 5 6');
        } },
        { nome: 'operações misturadas', f: t => {
          t.montaFila('F', [1, 2, 3]);
          t.exec('RemoveFila(F, __y)');
          t.igual(pega(t, '__y'), 1, 'com 1 2 3 inseridos, RemoveFila(F, __y) deveria pôr em __y (uma variável do teste)');
          t.exec('InsereFila(F, 4)');
          t.exec('RemoveFila(F, __y)');
          t.igual(pega(t, '__y'), 2, 'depois de inserir o 4, RemoveFila(F, __y) deveria pôr em __y');
          t.exec('InsereFila(F, 5)');
          t.vale('PrimeiroDaFila(F)', 3);
          t.seq(t.esvaziaFila('F'), [3, 4, 5], 'no fim, a fila (do primeiro ao último)');
        } },
        { nome: 'fila vazia e com um elemento', f: t => {
          t.montaFila('F', []);
          t.ok(t.logicoDe('FilaVazia(F)') === true, 'depois de InicializaFila(F), FilaVazia(F) deveria dar VERDADEIRO');
          t.exec('InsereFila(F, 9)');
          t.ok(t.logicoDe('FilaVazia(F)') === false, 'depois de InsereFila(F, 9), FilaVazia(F) deveria dar FALSO');
          t.vale('PrimeiroDaFila(F)', 9);
          t.exec('RemoveFila(F, __y)');
          t.igual(pega(t, '__y'), 9, 'RemoveFila(F, __y) com só o 9 na fila deveria pôr em __y (uma variável do teste)');
          t.ok(t.logicoDe('FilaVazia(F)') === true, 'depois de remover o único elemento, FilaVazia(F) deveria dar VERDADEIRO');
        } },
        { nome: 'a fila é feita de duas pilhas', f: t => {
          t.montaFila('F', [1, 2, 3]);
          const p = partes(t, 'F', 'Topo');
          t.ok(p.n >= 2, `F deveria ser um registro com duas pilhas da biblioteca (campos P1 e P2 do tipo TpPilha, iniciados com InicializaPilha), mas tem ${p.n}`);
          t.igual(p.elems, 3, 'depois de inserir 1 2 3, total de elementos guardados nas pilhas de F');
        } },
      ],
      dicas: [
        `InsereFila é só ${c('Empilha(F.P1, x)')}. A fila está vazia quando as duas pilhas estão vazias.`,
        `Para remover: se P2 está vazia, despeje P1 inteira em P2 (desempilha de uma, empilha na outra); aí o mais antigo está no topo de P2, e é só ${c('Desempilha(F.P2, x)')}. PrimeiroDaFila faz o mesmo despejo e devolve ${c('ElementoDoTopo(F.P2)')}.`,
        `Só despeje quando P2 estiver <b>vazia</b>. Se despejar com P2 ainda tendo elementos, os novos passam na frente dos antigos (o teste "operações misturadas" pega isso).`,
      ],
      solucao: `
tipo TpFila = registro
                 início
                    P1, P2 : TpPilha;
                 fim;

InicializaFila(F);
   InicializaPilha(F.P1);
   InicializaPilha(F.P2);

FilaVazia(F);
   FilaVazia ← PilhaVazia(F.P1) E PilhaVazia(F.P2);

InsereFila(F, x);
   Empilha(F.P1, x);

Despeja(F);           { se a pilha de saída está vazia, passa para ela a de entrada }
   se PilhaVazia(F.P2)
   então  enquanto NÃO PilhaVazia(F.P1)
          faça   Desempilha(F.P1, y);
                 Empilha(F.P2, y);

RemoveFila(F, x);
   Despeja(F);
   Desempilha(F.P2, x);

PrimeiroDaFila(F);
   Despeja(F);
   PrimeiroDaFila ← ElementoDoTopo(F.P2);

InicializaFila(F)
InsereFila(F, 1)
InsereFila(F, 2)
InsereFila(F, 3)
escreva('primeiro:', PrimeiroDaFila(F))
enquanto NÃO FilaVazia(F) faça
   RemoveFila(F, x)
   escreva('saiu', x)
`,
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'posfixa', tipo: 'exercicio', tit: 'Expressão posfixa com pilha estática',
      fonte: 'Trabalhos 01 e 02 · posfixa', prova: true,
      enunciado: 'Implemente em Python 3 um programa que leia um arquivo com expressões posfixas (uma por linha; cada operando termina com ponto) e avalie cada uma com o TAD Pilha estático em vetor, como nos slides, sem funções prontas da linguagem. Divisão inteira. Mensagens de erro para: falta de operando, falta de operador, divisão por zero. Para cada expressão, imprimir o resultado ou a mensagem de erro adequada (faltando operando, faltando operador, divisão por zero). A avaliação deve usar o TAD Pilha com implementação estática em vetor, conforme os slides. É vedado o uso de quaisquer funções prontas da linguagem na Pilha.',
      html: `
<p>Aqui o trabalho é feito em Frank: em vez de ler um arquivo, cada expressão chega como texto.</p>
<ul>
  <li><b>Trabalho 01:</b> escreva a pilha estática dos slides (${c('Elem')} e ${c('Topo')}): ${c('InicializaPilha')}, ${c('PilhaVazia')}, ${c('PilhaCheia')}, ${c('Empilha')}, ${c('Desempilha')}, ${c('ElementoDoTopo')}.</li>
  <li><b>Trabalho 02:</b> escreva ${c('Posfixa(s)')}, que avalia a expressão s e escreve <b>uma linha</b>: o resultado (só o número) ou uma das mensagens ${c('faltando operando')}, ${c('faltando operador')}, ${c('divisão por zero')}.</li>
</ul>
<p>Exemplo: ${c("'98765.76543.-54321.32109.-*'")} é (98765 − 76543) × (54321 − 32109) = 493595064. Operadores: ${c('+ - * /')}, com ${c('/')} sendo divisão inteira (${c('div')}). Não há função pronta para transformar texto em número: monte o número algarismo por algarismo com ${c('ord')}.</p>
<h3>No papel: a pilha passo a passo (Slides 02 · p. 252)</h3>
<p>A prova pode pedir para <b>demonstrar</b> o uso da pilha numa expressão posfixa, passo a passo. Mostre a pilha depois de cada símbolo: operando é empilhado; operador desempilha b (o operando da direita, que sai primeiro) e depois a, e empilha ${c('a op b')}. Exemplo dos slides: 5 1 2 + 4 * + 3 − = 14.</p>
<pre>
 símbolo   o que acontece                      pilha (base → topo)
    5      Empilha(P, 5)                       [5]
    1      Empilha(P, 1)                       [5 1]
    2      Empilha(P, 2)                       [5 1 2]
    +      b = 2, a = 1; Empilha(P, 1 + 2)     [5 3]
    4      Empilha(P, 4)                       [5 3 4]
    *      b = 4, a = 3; Empilha(P, 3 * 4)     [5 12]
    +      b = 12, a = 5; Empilha(P, 5 + 12)   [17]
    3      Empilha(P, 3)                       [17 3]
    −      b = 3, a = 17; Empilha(P, 17 − 3)   [14]
</pre>
<p>No fim sobra um único elemento, o 14: é o resultado. Para ver isso acontecer, rode ${c("Posfixa('5.1.2.+4.*+3.-')")} no <b>passo a passo</b> do site e acompanhe ${c('P.Elem')} e ${c('P.Topo')} na aba Memória.</p>`,
      codigo: `
{ Trabalho 01: a pilha estática em vetor, como nos slides }
const TamMax = 49
tipo TpPilha = registro
                  início
                     Elem : vetor[0..TamMax] de inteiro;
                     Topo : inteiro;
                  fim;

InicializaPilha(P)
   P.Topo ← 0                    { corrija }

PilhaVazia(P)
   PilhaVazia ← VERDADEIRO       { corrija }

PilhaCheia(P)
   PilhaCheia ← FALSO            { corrija }

Empilha(P, x)
   escreva('falta escrever Empilha')

Desempilha(P, x)
   escreva('falta escrever Desempilha')

ElementoDoTopo(P)
   ElementoDoTopo ← 0            { corrija }

{ Trabalho 02: avaliar a expressão posfixa }
Posfixa(s)
   { escreva o resultado ou: faltando operando / faltando operador / divisão por zero }
   escreva('?')

Posfixa('98765.76543.-54321.32109.-*')      { 493595064 }
Posfixa('5.1.2.+4.*+3.-')                   { 14 }
Posfixa('3.4.+*')                           { faltando operando }
Posfixa('7.2.3.*')                          { faltando operador }
Posfixa('8.4.4.-/')                         { divisão por zero }
`,
      exige: ['InicializaPilha(P)', 'PilhaVazia(P)', 'PilhaCheia(P)', 'Empilha(P, x)', 'Desempilha(P, x)', 'ElementoDoTopo(P)', 'Posfixa(s)'],
      testes: [
        { nome: 'Trabalho 01: a pilha estática (Elem e Topo)', f: t => {
          t.exec('InicializaPilha(P)');
          t.igual(t.campo('P', 'Topo'), -1, 'depois de InicializaPilha(P), P.Topo');
          t.ok(t.logicoDe('PilhaVazia(P)') === true, 'depois de InicializaPilha(P), PilhaVazia(P) deveria dar VERDADEIRO');
          t.def('__y', 123);
          try { t.exec('Desempilha(P, __y)'); }
          catch (e) {
            const EP = raiz.Pseudo && raiz.Pseudo.ErroPseudo;
            if (EP && e instanceof EP) t.ok(false, `com a pilha vazia, Desempilha(P, __y) deu erro (${e.message}). Desempilha deveria testar "se NÃO PilhaVazia(P)" antes de ler P.Elem[P.Topo], e não fazer nada com a pilha vazia`);
            throw e;
          }
          t.igual(pega(t, '__y'), 123, 'com a pilha vazia, Desempilha(P, __y) não deveria fazer nada (falta o "se NÃO PilhaVazia(P)"?); o valor de __y');
          t.igual(t.campo('P', 'Topo'), -1, 'com a pilha vazia, Desempilha(P, __y) não deveria mudar P.Topo');
          t.exec('Empilha(P, 7)');
          t.exec('Empilha(P, 8)');
          t.igual(t.campo('P', 'Topo'), 1, 'depois de empilhar 7 e 8, P.Topo');
          t.igual(t.val('P.Elem[0]'), 7, 'depois de empilhar 7 e 8, P.Elem[0]');
          t.igual(t.val('P.Elem[1]'), 8, 'depois de empilhar 7 e 8, P.Elem[1]');
          t.vale('ElementoDoTopo(P)', 8);
          t.def('__y', '?');
          t.exec('Desempilha(P, __y)');
          t.igual(pega(t, '__y'), 8, 'com 7 e 8 na pilha, Desempilha(P, __y) deveria pôr em __y (uma variável do teste)');
          t.igual(t.campo('P', 'Topo'), 0, 'depois de desempilhar, P.Topo');
          const tm = t.val('TamMax');
          for (let i = 0; i < tm; i++) t.exec(`Empilha(P, ${i})`);
          t.ok(t.logicoDe('PilhaCheia(P)') === true, `com TamMax + 1 = ${tm + 1} elementos, PilhaCheia(P) deveria dar VERDADEIRO`);
          t.exec('Empilha(P, 999)');
          t.igual(t.campo('P', 'Topo'), tm, 'Empilha numa pilha cheia não deveria mudar P.Topo');
        } },
        { nome: 'o exemplo grande: 493595064', f: t => posf(t, '98765.76543.-54321.32109.-*', '493595064') },
        { nome: 'expressões corretas', f: t => {
          posf(t, '5.1.2.+4.*+3.-', '14');
          posf(t, '42.', '42');
          posf(t, '100.8./', '12');
          posf(t, '3.5.-', '-2');
          posf(t, '1.2.3.4.5.++++', '15');
        } },
        { nome: 'faltando operando', f: t => {
          posf(t, '3.4.+*', 'faltando operando');
          posf(t, '+', 'faltando operando');
          posf(t, '5.-', 'faltando operando');
        } },
        { nome: 'faltando operador', f: t => {
          posf(t, '7.2.3.*', 'faltando operador');
          posf(t, '1.2.', 'faltando operador');
        } },
        { nome: 'divisão por zero', f: t => {
          posf(t, '8.4.4.-/', 'divisão por zero');
          posf(t, '5.0./', 'divisão por zero');
        } },
        { nome: 'várias expressões seguidas', f: t => {
          posf(t, '1.2.', 'faltando operador');
          posf(t, '3.4.+', '7');
          posf(t, '9.0./', 'divisão por zero');
          posf(t, '6.2./3.*', '9');
        } },
      ],
      dicas: [
        `Percorra ${c('s[i]')} com i de 1 até ${c('comprimento(s)')}. Algarismo (${c('éDígito(c)')}): ${c("num ← num * 10 + ord(c) - ord('0')")}. Ponto: o número terminou, ${c('Empilha(P, num)')} e ${c('num ← 0')}. Qualquer outro caractere é operador.`,
        `No operador, o primeiro a sair é o operando da <b>direita</b>: ${c('Desempilha(P, b)')} e depois ${c('Desempilha(P, a)')}, e empilhe ${c('a op b')} (a ordem importa em - e /). Se a pilha estiver vazia antes de um dos dois: 'faltando operando'. Na divisão, b = 0 dá 'divisão por zero'.`,
        `Guarde o erro numa variável (${c("erro ← ''")} quando não há erro) e pare o laço no primeiro erro. No fim, sem erro: pilha vazia é 'faltando operando'; desempilhe o resultado, e se ainda sobrar algo é 'faltando operador'. Chame ${c('InicializaPilha(P)')} dentro de Posfixa, para cada expressão começar do zero.`,
      ],
      solucao: pilhaEst(49, 'inteiro') + `
Opera(P, op, erro);
   { tira b e a da pilha e empilha a op b }
   se PilhaVazia(P)
   então  erro ← 'faltando operando'
   senão  Desempilha(P, b);
          se PilhaVazia(P)
          então  erro ← 'faltando operando'
          senão  Desempilha(P, a);
                 se op = '+' então  Empilha(P, a + b);
                 se op = '-' então  Empilha(P, a - b);
                 se op = '*' então  Empilha(P, a * b);
                 se op = '/'
                 então  se b = 0
                        então  erro ← 'divisão por zero'
                        senão  Empilha(P, a div b);

Posfixa(s);
   P : TpPilha;
   InicializaPilha(P);
   erro ← '';
   num ← 0;
   i ← 1;
   enquanto (erro = '') E (i <= comprimento(s))
   faça   c ← s[i];
          se éDígito(c)
          então  num ← num * 10 + ord(c) - ord('0')
          senão  se c = '.'
                 então  Empilha(P, num);
                        num ← 0;
                 senão  Opera(P, c, erro);
          i ← i + 1;
   se erro = ''
   então  se PilhaVazia(P)
          então  erro ← 'faltando operando'
          senão  Desempilha(P, r);
                 se NÃO PilhaVazia(P)
                 então  erro ← 'faltando operador';
   se erro = ''
   então  escreva(r)
   senão  escreva(erro);

Posfixa('98765.76543.-54321.32109.-*')
Posfixa('5.1.2.+4.*+3.-')
Posfixa('3.4.+*')
Posfixa('7.2.3.*')
Posfixa('8.4.4.-/')
`,
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'filadupla', tipo: 'licao', tit: 'Fila dupla e a biblioteca filadupla',
      fonte: 'Slides 02', bib: ['filadupla'],
      html: `
<p>Na <b>fila dupla</b> (deque) dá para inserir e remover nas duas pontas, esquerda e direita. Ela generaliza as outras: usando só a direita é uma pilha; inserindo pela direita e removendo pela esquerda é uma fila.</p>
<p>Operações: ${c('InicializaFilaDupla(D)')}, ${c('FilaDuplaVazia(D)')}, ${c('InsereEsquerdaFilaDupla(D, x)')}, ${c('InsereDireitaFilaDupla(D, x)')}, ${c('RemoveEsquerdaFilaDupla(D, x)')}, ${c('RemoveDireitaFilaDupla(D, x)')}, ${c('ElementoEsquerdaFilaDupla(D)')}, ${c('ElementoDireitaFilaDupla(D)')}. Na versão estática dos slides (vetor) aparecem também ${c('FilaDuplaCheia(D)')} e ${c('DeslocaFilaDupla(D)')}, com a mesma ideia da fila estática.</p>
<h3>Por que lista duplamente ligada</h3>
<p>Remover pela direita exige achar o penúltimo. Numa lista simples isso é O(n); com nós ${c('TpNóDuplo')} (campos ${c('pred')} e ${c('suc')}) o penúltimo é ${c('D.Dir^.pred')}, e tudo fica Θ(1). O registro ${c('TpFilaDupla')} guarda as duas pontas, ${c('Esq')} e ${c('Dir')}.</p>
<pre>
D.Esq → [1] ⇄ [2] ⇄ [3] ← D.Dir
</pre>
<p>Código da biblioteca <b>filadupla</b>:</p>
${cod(bibTxt('filadupla'))}
${cod(`
InicializaFilaDupla(D)
InsereDireitaFilaDupla(D, 2)
InsereDireitaFilaDupla(D, 3)
InsereEsquerdaFilaDupla(D, 1)
escreva(D.Esq)
escreva('pontas:', ElementoEsquerdaFilaDupla(D), ElementoDireitaFilaDupla(D))
RemoveDireitaFilaDupla(D, x)
escreva('saiu pela direita:', x)
RemoveEsquerdaFilaDupla(D, x)
escreva('saiu pela esquerda:', x)
escreva(D.Esq)
`)}
<h3>Armadilhas</h3>
<ul>
  <li>Inserir na fila vazia muda as <b>duas</b> pontas; remover o último elemento deixa as duas nil.</li>
  <li>Toda ligação tem duas setas: se ${c('A^.suc = B')}, então ${c('B^.pred = A')}. Esquecer uma delas só aparece quando você percorre no outro sentido.</li>
</ul>`,
      codigo: `
InicializaFilaDupla(D)
InsereDireitaFilaDupla(D, 2)
InsereDireitaFilaDupla(D, 3)
InsereEsquerdaFilaDupla(D, 1)
escreva(D.Esq)
escreva('pontas:', ElementoEsquerdaFilaDupla(D), ElementoDireitaFilaDupla(D))
RemoveDireitaFilaDupla(D, x)
escreva('saiu pela direita:', x)
RemoveEsquerdaFilaDupla(D, x)
escreva('saiu pela esquerda:', x)
escreva(D.Esq)
`,
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'palindromo', tipo: 'exercicio', tit: 'Palíndromo com fila dupla',
      fonte: 'Slides 02 · p. 261', prova: true, bib: ['filadupla'],
      enunciado: 'Faça uma função que receba uma cadeia de caracteres e que verifique se ela é um palíndromo, usando fila dupla. (a) Uma única palavra. (b) Uma frase, ignorando espaços e pontuação.',
      html: `
<p>Duas funções que devolvem VERDADEIRO ou FALSO, usando a biblioteca filadupla:</p>
<ul>
  <li>(a) ${c('Palindromo(s)')}: s é uma palavra (minúsculas, sem espaços).</li>
  <li>(b) ${c('PalindromoFrase(s)')}: s é uma frase; considere só as letras (${c('éLetra')}) e ignore maiúsculas/minúsculas (${c('minúscula')}). As frases dos testes não têm acento.</li>
</ul>
<p>Ideia: coloque os caracteres na fila dupla e vá tirando um da esquerda e um da direita, comparando.</p>`,
      codigo: `
Palindromo(s)
   { (a) uma palavra: use uma fila dupla }
   Palindromo ← FALSO

PalindromoFrase(s)
   { (b) uma frase: só as letras, sem diferenciar maiúsculas }
   PalindromoFrase ← FALSO

escreva(Palindromo('arara'), Palindromo('casa'))
escreva(PalindromoFrase('Socorram-me, subi no onibus em Marrocos!'))
`,
      exige: ['Palindromo(s)', 'PalindromoFrase(s)'],
      testes: [
        { nome: '(a) palavras que são palíndromos', f: t => {
          t.vale("Palindromo('arara')", true);
          t.vale("Palindromo('ovo')", true);
          t.vale("Palindromo('abba')", true);
          t.vale("Palindromo('a')", true);
          t.vale("Palindromo('')", true);
        } },
        { nome: '(a) palavras que não são', f: t => {
          t.vale("Palindromo('casa')", false);
          t.vale("Palindromo('abca')", false);
          t.vale("Palindromo('ab')", false);
          t.vale("Palindromo('radares')", false);
          t.vale("Palindromo('xaay')", false);
        } },
        { nome: '(a) usa a fila dupla', f: t => {
          t.zera();
          t.val("Palindromo('radar')");
          t.ok(t.novos() > 0, "Palindromo('radar') deveria usar a fila dupla (InsereDireitaFilaDupla etc.), mas não criou nenhum nó");
        } },
        { nome: '(b) frases que são palíndromos', f: t => {
          t.vale("PalindromoFrase('Socorram-me, subi no onibus em Marrocos!')", true);
          t.vale("PalindromoFrase('A base do teto desaba.')", true);
          t.vale("PalindromoFrase('Roma me tem amor')", true);
          t.vale("PalindromoFrase('Ame a ema')", true);
          t.vale("PalindromoFrase('')", true);
        } },
        { nome: '(b) frases que não são', f: t => {
          t.vale("PalindromoFrase('Isto nao e um palindromo')", false);
          t.vale("PalindromoFrase('Ana e Bia')", false);
          t.vale("PalindromoFrase('Ame a emas')", false);
          t.vale("PalindromoFrase('Bame a emas')", false);
        } },
        { nome: '(b) usa a fila dupla', f: t => {
          t.zera();
          t.val("PalindromoFrase('Ame a ema')");
          t.ok(t.novos() > 0, "PalindromoFrase('Ame a ema') deveria usar a fila dupla (InsereDireitaFilaDupla etc.), mas não criou nenhum nó");
        } },
      ],
      dicas: [
        `Monte a fila: ${c('InicializaFilaDupla(D)')} e, para i de 1 até ${c('comprimento(s)')}, ${c('c ← s[i]')} e ${c('InsereDireitaFilaDupla(D, c)')}. Em (b), só insira se ${c('éLetra(c)')}, e insira ${c('minúscula(c)')}.`,
        `Compare: ${c('enquanto ok E NÃO FilaDuplaVazia(D)')}, tire um da esquerda; se ainda sobrar algum, tire um da direita e compare os dois. Com tamanho ímpar, o do meio sai sozinho e não precisa de par.`,
      ],
      solucao: `
Palindromo(s);
   InicializaFilaDupla(D);
   para i ← 1 até comprimento(s)
   faça   c ← s[i];
          InsereDireitaFilaDupla(D, c);
   ok ← VERDADEIRO;
   enquanto ok E NÃO FilaDuplaVazia(D)
   faça   RemoveEsquerdaFilaDupla(D, a);
          se NÃO FilaDuplaVazia(D)
          então  RemoveDireitaFilaDupla(D, b);
                 ok ← a = b;
   Palindromo ← ok;

PalindromoFrase(s);
   InicializaFilaDupla(D);
   para i ← 1 até comprimento(s)
   faça   c ← s[i];
          se éLetra(c)
          então  InsereDireitaFilaDupla(D, minúscula(c));
   ok ← VERDADEIRO;
   enquanto ok E NÃO FilaDuplaVazia(D)
   faça   RemoveEsquerdaFilaDupla(D, a);
          se NÃO FilaDuplaVazia(D)
          então  RemoveDireitaFilaDupla(D, b);
                 ok ← a = b;
   PalindromoFrase ← ok;

escreva(Palindromo('arara'), Palindromo('casa'))
escreva(PalindromoFrase('Socorram-me, subi no onibus em Marrocos!'))
`,
    },
  ],
});

/* =====================================================================
   MÓDULO 4: listas circulares, com cabeça e duplamente ligadas
   ===================================================================== */
const CIRC_OPS = `
InicializaListaCirc(LC);
   LC.Ult ← nil;

InsereEsquerdaListaCirc(LC, x);       { no começo }
   novo(Q);
   Q^.info ← x;
   se LC.Ult = nil
   então  Q^.prox ← Q;                 { único nó: aponta para si mesmo }
          LC.Ult ← Q;
   senão  Q^.prox ← LC.Ult^.prox;      { entra entre o último e o primeiro }
          LC.Ult^.prox ← Q;

InsereDireitaListaCirc(LC, x);        { no fim }
   novo(Q);
   Q^.info ← x;
   se LC.Ult = nil
   então  Q^.prox ← Q;
   senão  Q^.prox ← LC.Ult^.prox;
          LC.Ult^.prox ← Q;
   LC.Ult ← Q;                         { o novo nó vira o último }

RemoveEsquerdaListaCirc(LC, x);
   se LC.Ult <> nil
   então  Q ← LC.Ult^.prox;            { o primeiro }
          x ← Q^.info;
          se Q = LC.Ult
          então  LC.Ult ← nil          { era o único }
          senão  LC.Ult^.prox ← Q^.prox;
          dispose(Q);

RemoveDireitaListaCirc(LC, x);        { O(n): precisa achar o penúltimo }
   se LC.Ult <> nil
   então  Q ← LC.Ult;
          x ← Q^.info;
          se Q^.prox = Q
          então  LC.Ult ← nil
          senão  R ← Q^.prox;
                 enquanto R^.prox <> Q
                 faça   R ← R^.prox;
                 R^.prox ← Q^.prox;
                 LC.Ult ← R;
          dispose(Q);

ElementoEsquerdaListaCirc(LC);
   ElementoEsquerdaListaCirc ← LC.Ult^.prox^.info;

ElementoDireitaListaCirc(LC);
   ElementoDireitaListaCirc ← LC.Ult^.info;
`;
const CIRC_DEMO = `
InicializaListaCirc(LC)
InsereDireitaListaCirc(LC, 20)
InsereDireitaListaCirc(LC, 30)
InsereEsquerdaListaCirc(LC, 10)
escreva(LC.Ult^.prox)              { a partir do primeiro }
escreva('esquerda:', ElementoEsquerdaListaCirc(LC), 'direita:', ElementoDireitaListaCirc(LC))
RemoveEsquerdaListaCirc(LC, x)
escreva('saiu da esquerda:', x)
RemoveDireitaListaCirc(LC, x)
escreva('saiu da direita:', x)
escreva(LC.Ult)                    { só o 20, apontando para si mesmo }
`;
const lcDe = (t, vals) => t.def('LC', t.reg({ Ult: t.circ(vals) }, 'TpListaCirc'));
// nós da lista circular, do primeiro ao último
const nosCirc = ult => {
  const a = [];
  if (!ult) return a;
  let q = ult.campos.get('prox').v;
  for (;;) { a.push(q); if (q === ult) break; q = q.campos.get('prox').v; }
  return a;
};
const confereMove = (t, oper, vals, esp, novoPrimeiro) => {
  lcDe(t, vals);
  const nos = nosCirc(t.campo('LC', 'Ult'));
  t.zera();
  t.exec(`${oper}(LC)`);
  const obt = t.arrCirc(t.campo('LC', 'Ult'));
  t.seq(obt, esp, `com a lista circular ${txt(vals)}, depois de ${oper}(LC) a lista (do primeiro ao último)`);
  t.ok(t.novos() === 0 && t.liberados() === 0, `${oper} não deveria criar nem liberar nós, só mudar ponteiros (novo: ${t.novos()}, dispose: ${t.liberados()})`);
  if (vals.length > 1) {
    const prim = t.campo('LC', 'Ult').campos.get('prox').v;
    t.ok(prim === nos[novoPrimeiro], `${oper} deveria mover o próprio nó, e não trocar os valores de info: o nó que tinha o ${vals[novoPrimeiro]} deveria ser agora o primeiro (LC.Ult^.prox)`);
  }
};
const confereConcat = (t, a, b) => {
  t.def('P1', t.circ(a));
  t.def('P2', t.circ(b));
  const ultEsp = b.length ? t.get('P2') : t.get('P1');
  t.zera();
  t.exec('ConcatenaCirc(P1, P2)');
  const esp = a.concat(b);
  const obt = t.arrCirc('P1');
  t.ok(obt.join(' ') === esp.join(' '), `com P1 = ${txt(a)} e P2 = ${txt(b)}, depois de ConcatenaCirc(P1, P2), P1 deveria ser a lista circular ${txt(esp)} (com P1 apontando para o último), mas lendo a partir de P1^.prox ela é ${txt(obt)}`);
  if (esp.length) t.ok(t.get('P1') === ultEsp, `P1 deveria apontar para o último nó da lista concatenada (o ${esp[esp.length - 1]})`);
  t.igual(t.novos(), 0, 'ConcatenaCirc só liga ponteiros; nós criados com novo');
};
// listas com cabeça: nos testes, a cabeça tem info 0
const confereCab = (t, a, b) => {
  t.def('P1', t.lista([0].concat(a)));
  t.def('P2', t.lista([0].concat(b)));
  const cab1 = t.get('P1'), cab2 = t.get('P2');
  const nosB = t.nos('P2').slice(1);
  t.zera();
  t.exec('ConcatenaCab(P1, P2)');
  t.ok(t.get('P1') === cab1, 'P1 deveria continuar apontando para a sua cabeça (com nó cabeça, P1 nunca muda)');
  const nos = t.nos('P1').slice(1);
  const obt = nos.map(n => t.info(n));
  const esp = a.concat(b);
  t.ok(obt.join(' ') === esp.join(' '), `com P1 = ${txt(a)} e P2 = ${txt(b)} (cada uma com sua cabeça), depois de ConcatenaCab(P1, P2) os elementos de P1 deveriam ser ${txt(esp)}, mas são ${txt(obt)}`);
  t.ok(nosB.every((n, i) => nos[a.length + i] === n), 'os elementos de P2 deveriam ser os mesmos nós, só religados (sem copiar com novo)');
  const p2 = t.get('P2');
  if (p2 === null) {
    t.ok(cab2.liberado, 'P2 ficou nil, mas a cabeça de P2 não voltou para a memória: faça dispose(P2) antes de P2 ← nil');
  } else {
    t.ok(p2 === cab2, 'P2 deveria ficar nil (cabeça liberada) ou continuar na sua cabeça, como lista vazia');
    t.ok(!cab2.liberado, 'P2 aponta para a cabeça que já foi liberada com dispose (ponteiro pendente): depois de dispose(P2), faça P2 ← nil');
    t.ok(cab2.campos.get('prox').v === null, 'P2 ainda enxerga elementos que agora são de P1 (as duas listas dividem os mesmos nós). Libere a cabeça de P2 (dispose e P2 ← nil) ou deixe P2 vazia (P2^.prox ← nil)');
  }
  t.igual(t.novos(), 0, 'ConcatenaCab não cria nós; nós criados com novo');
};
const confereDupla = (t, oper, vals, x, esp, novos, livres) => {
  t.def('P', t.dupla(vals));
  const prim = t.get('P');
  t.zera();
  t.exec(`${oper}(P, ${x})`);
  // o primeiro nó não muda: se P andou, a mensagem certa é essa (e não a de arrDupla, lendo a partir do P movido)
  if (vals.length > 0 && esp[0] === vals[0] && x !== vals[0]) {
    t.ok(t.get('P') === prim, `${oper}(P, ${x}) com a lista ${txt(vals)}: P deveria continuar apontando para o primeiro nó (o ${vals[0]}). Para percorrer, ande com uma auxiliar (Q ← P), sem mudar P: aqui, como no professor, mudar P dentro da função muda a variável de quem chamou`);
  }
  const obt = t.arrDupla('P');
  t.ok(obt.join(' ') === esp.join(' '), `com a lista ${txt(vals)}, depois de ${oper}(P, ${x}) a lista deveria ser ${txt(esp)}, mas ficou ${txt(obt)}`);
  if (novos !== null) t.igual(t.novos(), novos, `${oper}(P, ${x}): nós criados com novo`);
  if (livres !== null) t.igual(t.liberados(), livres, `${oper}(P, ${x}) com a lista ${txt(vals)}: nós devolvidos com dispose`);
};
// fila dupla circular: confere a estrutura a partir de D.Esq
const confereDeque = (t, esp, quando) => {
  const esq = t.campo('D', 'Esq');
  if (!esp.length) { t.ok(esq === null, `${quando}, a fila dupla está vazia: D.Esq deveria ser nil`); return; }
  t.ok(esq !== null && typeof esq === 'object', `${quando}, D.Esq deveria apontar para o nó da esquerda, mas é nil`);
  const nos = [];
  let q = esq;
  for (;;) {
    t.ok(q && q.campos instanceof Map, `${quando}, a lista não é circular: depois de ${nos.map(n => t.info(n)).join(' ')} um suc vale nil (o suc do nó da direita deve voltar para D.Esq)`);
    t.ok(!q.liberado, `${quando}, a lista passa por um nó liberado com dispose`);
    nos.push(q);
    q = q.campos.get('suc').v;
    if (q === esq) break;
    t.ok(nos.length <= esp.length + 1 && !nos.includes(q), `${quando}, seguindo os suc a partir de D.Esq não se volta para D.Esq: a lista circular está quebrada`);
  }
  const obt = nos.map(n => t.info(n));
  t.ok(obt.join(' ') === esp.join(' '), `${quando}, a fila dupla (da esquerda para a direita) deveria ser ${txt(esp)}, mas é ${txt(obt)}`);
  nos.forEach((n, i) => {
    const ant = nos[(i + nos.length - 1) % nos.length];
    t.ok(n.campos.get('pred').v === ant, `${quando}, o pred do nó ${t.info(n)} deveria apontar para o nó ${t.info(ant)}${i === 0 ? ' (o pred do primeiro é o último: a lista é circular)' : ''}`);
  });
};
const tira = (t, lado) => { t.def('__y', '?'); t.exec(`Remove${lado}FilaDupla(D, __y)`); return pega(t, '__y'); };

L.modulo({
  id: 'M4', ordem: 4, tit: 'Listas circulares, com cabeça e duplamente ligadas',
  itens: [
    /* ------------------------------------------------------------------ */
    {
      id: 'circ', tipo: 'licao', tit: 'Lista circular com ponteiro para o último',
      fonte: 'Slides 02',
      html: `
<p>Na <b>lista circular</b>, o ${c('prox')} do último nó volta para o primeiro. O truque dos slides é guardar um ponteiro para o <b>último</b> (${c('Ult')}): o primeiro é ${c('Ult^.prox')}, e as duas pontas ficam a um passo.</p>
<pre>
[10] → [20] → [30] → (volta ao 10)
                ↑
             LC.Ult           primeiro = LC.Ult^.prox

um nó só:  [10] → (volta ao 10)      LC.Ult^.prox = LC.Ult
vazia:     LC.Ult = nil
</pre>
<p>O registro ${c('TpListaCirc')} tem o campo ${c('Ult : ^TpNó')}. Esquerda é o começo da lista; direita é o fim.</p>
${cod(TPCIRC + CIRC_OPS + CIRC_DEMO)}
<ul>
  <li>Inserir nas duas pontas é Θ(1): o nó novo entra entre o último e o primeiro; na direita, ele ainda vira o último (${c('LC.Ult ← Q')}).</li>
  <li>${c('RemoveEsquerdaListaCirc')} é Θ(1). ${c('RemoveDireitaListaCirc')} é <b>O(n)</b>: o penúltimo precisa virar o último, e só se chega a ele percorrendo.</li>
</ul>
<h3>Percorrer: repita até voltar ao primeiro</h3>
<p>${c('enquanto Q <> nil')} nunca termina numa lista circular. Comece no primeiro e pare ao voltar a ele:</p>
${cod(TPCIRC + `
ImprimeListaCirc(LC);
   se LC.Ult <> nil
   então  Q ← LC.Ult^.prox;
          repita
             escreva(Q^.info);
             Q ← Q^.prox;
          até Q = LC.Ult^.prox;

LC.Ult ← CriaListaCirc(12, 20, 43)
ImprimeListaCirc(LC)
`)}
<h3>Armadilhas</h3>
<ul>
  <li>Toda operação tem dois casos especiais: lista vazia (${c('LC.Ult = nil')}) e um nó só (ele aponta para si mesmo).</li>
  <li>O atalho ${c('CriaListaCirc(12, 20, 43)')} (do ambiente, não do professor) devolve o ponteiro para o <b>último</b> nó, pronto para ${c('LC.Ult ← …')}. Escrever ${c('LC.Ult')} mostra a lista começando pelo último; ${c('LC.Ult^.prox')} mostra a partir do primeiro.</li>
</ul>`,
      codigo: TPCIRC + CIRC_OPS + CIRC_DEMO,
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'circmove', tipo: 'exercicio', tit: 'Lista circular: mover o primeiro e o último',
      fonte: 'Slides 02 · p. 262', prova: true,
      enunciado: 'Com uma lista linear implementada como lista circular (ponteiro Ult): (1) mova o primeiro elemento para a última posição; (2) mova o último elemento para a primeira posição.',
      html: `
<p>LC é um registro ${c('TpListaCirc')} com o campo ${c('Ult')}. Escreva:</p>
<ul>
  <li>(1) ${c('MovePrimeiroParaFim(LC)')}: o primeiro nó passa a ser o último.</li>
  <li>(2) ${c('MoveUltimoParaInicio(LC)')}: o último nó passa a ser o primeiro.</li>
</ul>
<p>Mova os <b>nós</b> mexendo só em ponteiros: sem ${c('novo')}, sem ${c('dispose')} e sem trocar valores de ${c('info')}. Lista vazia ou com um nó não muda.</p>`,
      codigo: TPCIRC + `
MovePrimeiroParaFim(LC)
   { (1) o primeiro passa a ser o último }
   LC.Ult ← LC.Ult

MoveUltimoParaInicio(LC)
   { (2) o último passa a ser o primeiro }
   LC.Ult ← LC.Ult

LC.Ult ← CriaListaCirc(1, 2, 3, 4)
escreva(LC.Ult^.prox)
MovePrimeiroParaFim(LC)
escreva(LC.Ult^.prox)           { 2 3 4 1 }
MoveUltimoParaInicio(LC)
escreva(LC.Ult^.prox)           { 1 2 3 4 de novo }
`,
      exige: ['MovePrimeiroParaFim(LC)', 'MoveUltimoParaInicio(LC)'],
      testes: [
        { nome: '(1) 1 2 3 4 vira 2 3 4 1', f: t => confereMove(t, 'MovePrimeiroParaFim', [1, 2, 3, 4], [2, 3, 4, 1], 1) },
        { nome: '(2) 1 2 3 4 vira 4 1 2 3', f: t => confereMove(t, 'MoveUltimoParaInicio', [1, 2, 3, 4], [4, 1, 2, 3], 3) },
        { nome: 'lista com dois nós', f: t => {
          confereMove(t, 'MovePrimeiroParaFim', [1, 2], [2, 1], 1);
          confereMove(t, 'MoveUltimoParaInicio', [1, 2], [2, 1], 1);
        } },
        { nome: 'lista com um nó', f: t => {
          confereMove(t, 'MovePrimeiroParaFim', [7], [7], 0);
          confereMove(t, 'MoveUltimoParaInicio', [7], [7], 0);
        } },
        { nome: 'lista vazia (sem erro)', f: t => {
          confereMove(t, 'MovePrimeiroParaFim', [], [], 0);
          confereMove(t, 'MoveUltimoParaInicio', [], [], 0);
        } },
      ],
      dicas: [
        `Desenhe 1 → 2 → 3 → 4 → (volta) com LC.Ult no 4. Se LC.Ult passar a apontar para o 1, quem é o primeiro agora? A parte (1) é uma linha só, Θ(1).`,
        `Para (2), o último vira o primeiro se o <b>penúltimo</b> virar o último: ache R com ${c('R^.prox = LC.Ult')} (comece em ${c('LC.Ult')} e ande) e faça ${c('LC.Ult ← R')}. Custa O(n). Não esqueça o ${c('se LC.Ult <> nil')}.`,
      ],
      solucao: TPCIRC + `
MovePrimeiroParaFim(LC);
   se LC.Ult <> nil
   então  LC.Ult ← LC.Ult^.prox;

MoveUltimoParaInicio(LC);
   se LC.Ult <> nil
   então  R ← LC.Ult;
          enquanto R^.prox <> LC.Ult
          faça   R ← R^.prox;
          LC.Ult ← R;

LC.Ult ← CriaListaCirc(1, 2, 3, 4)
escreva(LC.Ult^.prox)
MovePrimeiroParaFim(LC)
escreva(LC.Ult^.prox)
MoveUltimoParaInicio(LC)
escreva(LC.Ult^.prox)
`,
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'circconcat', tipo: 'exercicio', tit: 'Concatenar duas listas circulares',
      fonte: 'Slides 02 · p. 263', prova: true,
      enunciado: 'Faça uma função que receba duas listas ligadas circulares P1 e P2 e que realize a concatenação, com P2 no final de P1. A lista de saída também deve ser circular.',
      html: `
<p>P1 e P2 são ponteiros para o <b>último</b> nó de cada lista circular (como o campo Ult; ${c('CriaListaCirc')} devolve exatamente isso), ou nil quando a lista é vazia. Escreva ${c('ConcatenaCirc(P1, P2)')}: no fim, P1 aponta para o último nó da lista concatenada, que continua circular. Só religue ponteiros (sem ${c('novo')}). O que acontece com P2 depois não importa.</p>`,
      codigo: TPNO + `
ConcatenaCirc(P1, P2)
   { P2 vai para o fim de P1; P1 termina apontando para o último }
   P1 ← P1

A ← CriaListaCirc(1, 2, 3)
B ← CriaListaCirc(4, 5)
ConcatenaCirc(A, B)
escreva(A^.prox)        { a partir do primeiro: 1 2 3 4 5 }
`,
      exige: ['ConcatenaCirc(P1, P2)'],
      testes: [
        { nome: '1 2 3 com 4 5', f: t => confereConcat(t, [1, 2, 3], [4, 5]) },
        { nome: 'listas de um nó cada', f: t => confereConcat(t, [1], [2]) },
        { nome: 'P1 vazia: o resultado é P2', f: t => confereConcat(t, [], [4, 5]) },
        { nome: 'P2 vazia: P1 não muda', f: t => confereConcat(t, [1, 2], []) },
        { nome: 'as duas vazias', f: t => confereConcat(t, [], []) },
      ],
      dicas: [
        `As quatro pontas estão à mão: o primeiro de P1 é ${c('P1^.prox')} e o último é P1; o primeiro de P2 é ${c('P2^.prox')} e o último é P2. Desenhe as duas listas e veja quais setas mudam.`,
        `Mudam duas setas: o último de P1 passa a apontar para o primeiro de P2, e o último de P2 volta para o primeiro de P1. Guarde ${c('P1^.prox')} numa auxiliar antes de mudar. No fim, ${c('P1 ← P2')}. Tudo Θ(1): é a vantagem de guardar o último. Trate antes ${c('P1 = nil')} e ${c('P2 = nil')}.`,
      ],
      solucao: TPNO + `
ConcatenaCirc(P1, P2);
   se P1 = nil
   então  P1 ← P2
   senão  se P2 <> nil
          então  Aux ← P1^.prox;          { o primeiro de P1 }
                 P1^.prox ← P2^.prox;     { o último de P1 aponta o primeiro de P2 }
                 P2^.prox ← Aux;          { o último de P2 volta ao primeiro de P1 }
                 P1 ← P2;                 { o último agora é o de P2 }

A ← CriaListaCirc(1, 2, 3)
B ← CriaListaCirc(4, 5)
ConcatenaCirc(A, B)
escreva(A^.prox)
`,
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'cabeca', tipo: 'licao', tit: 'Lista com nó cabeça',
      fonte: 'Slides 02',
      html: `
<p>Na lista com <b>nó cabeça</b>, o primeiro nó não guarda elemento: ele só marca o começo, e os elementos vêm depois dele. A lista vazia é só a cabeça, com ${c('P^.prox = nil')}.</p>
<pre>
com elementos:  P → [cabeça] → [12] → [20] → [43] → nil
vazia:          P → [cabeça] → nil
</pre>
<p>Vantagem: P aponta sempre para a cabeça e <b>nunca muda</b> nem vale nil. Inserir ou remover no começo vira "inserir ou remover depois da cabeça", igual a qualquer posição; somem os casos especiais da lista comum. O info da cabeça não é usado (aqui ele aparece como ${c('?')}).</p>
${cod(TPNO + `
InicializaListaCab(P);
   novo(P);                    { a cabeça }
   P^.prox ← nil;

InsereOrdenadoCab(P, x);
   R ← P;                      { começa na cabeça }
   enquanto (R^.prox <> nil) E (R^.prox^.info < x)
   faça   R ← R^.prox;
   novo(Q);                    { Q entra logo depois de R }
   Q^.info ← x;
   Q^.prox ← R^.prox;
   R^.prox ← Q;

RemoveCab(P, x);
   R ← P;
   enquanto (R^.prox <> nil) E (R^.prox^.info <> x)
   faça   R ← R^.prox;
   se R^.prox <> nil           { achou: o nó de x é R^.prox }
   então  Q ← R^.prox;
          R^.prox ← Q^.prox;
          dispose(Q);

ImprimeCab(P);
   Q ← P^.prox;                { pula a cabeça }
   enquanto Q <> nil
   faça   escreva(Q^.info);
          Q ← Q^.prox;

InicializaListaCab(L)
InsereOrdenadoCab(L, 20)
InsereOrdenadoCab(L, 43)
InsereOrdenadoCab(L, 12)       { entra no começo: mesmo código, sem caso especial }
escreva(L)                     { o ? é a cabeça }
RemoveCab(L, 12)               { remove o primeiro: também sem caso especial }
ImprimeCab(L)
`)}
<h3>Armadilhas</h3>
<ul>
  <li>Para percorrer os elementos, comece em ${c('P^.prox')}: a cabeça não é elemento.</li>
  <li>Nas buscas, R fica um nó <b>antes</b> do que interessa (compare ${c('R^.prox^.info')}), pronto para religar.</li>
  <li>A lista nasce com ${c('novo(P)')} e ${c('P^.prox ← nil')}; depois disso, P não muda mais.</li>
</ul>`,
      codigo: TPNO + `
InicializaListaCab(P);
   novo(P);
   P^.prox ← nil;

InsereOrdenadoCab(P, x);
   R ← P;
   enquanto (R^.prox <> nil) E (R^.prox^.info < x)
   faça   R ← R^.prox;
   novo(Q);
   Q^.info ← x;
   Q^.prox ← R^.prox;
   R^.prox ← Q;

InicializaListaCab(L)
InsereOrdenadoCab(L, 20)
InsereOrdenadoCab(L, 43)
InsereOrdenadoCab(L, 12)
escreva(L)
`,
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'cabconcat', tipo: 'exercicio', tit: 'Concatenar listas com nó cabeça',
      fonte: 'Slides 02 · p. 264', prova: true,
      enunciado: 'Faça uma função que receba duas listas ligadas com cabeça de lista P1 e P2 e que realize a concatenação (P2 no final de P1). A saída também deve ser uma lista com cabeça.',
      html: `
<p>P1 e P2 apontam para a cabeça de cada lista. Escreva ${c('ConcatenaCab(P1, P2)')}: os elementos de P2 vão para o fim de P1, que continua com a sua cabeça. Só religue ponteiros (sem copiar nós).</p>
<p>A cabeça de P2 sobra: devolva-a com ${c('dispose')} e faça ${c('P2 ← nil')} (ou, se preferir, deixe P2 como lista vazia: ${c('P2^.prox ← nil')}). O que não pode é P2 continuar enxergando os elementos que agora são de P1. Nos testes, a cabeça tem info 0.</p>`,
      codigo: TPNO + `
ConcatenaCab(P1, P2)
   { os elementos de P2 vão para o fim de P1 }
   P1 ← P1

A ← CriaLista(0, 1, 2, 3)      { o 0 faz o papel da cabeça }
B ← CriaLista(0, 4, 5)
ConcatenaCab(A, B)
escreva(A, '|', B)
`,
      exige: ['ConcatenaCab(P1, P2)'],
      testes: [
        { nome: '1 2 3 com 4 5', f: t => confereCab(t, [1, 2, 3], [4, 5]) },
        { nome: 'P1 vazia (só a cabeça)', f: t => confereCab(t, [], [7, 8]) },
        { nome: 'P2 vazia (só a cabeça)', f: t => confereCab(t, [1, 2], []) },
        { nome: 'as duas vazias', f: t => confereCab(t, [], []) },
      ],
      dicas: [
        `Com cabeça não há caso especial: comece R na cabeça de P1 e ande ${c('enquanto R^.prox <> nil')}. Se P1 estiver vazia, R fica na própria cabeça, e funciona igual.`,
        `Os elementos de P2 começam em ${c('P2^.prox')} (pule a cabeça): ${c('R^.prox ← P2^.prox')}. Depois, a cabeça de P2 não serve mais: ${c('dispose(P2)')} e ${c('P2 ← nil')}. Custo O(n1), o tamanho de P1.`,
      ],
      solucao: TPNO + `
ConcatenaCab(P1, P2);
   R ← P1;                     { a cabeça de P1 }
   enquanto R^.prox <> nil
   faça   R ← R^.prox;         { R para no último nó de P1 (ou na cabeça) }
   R^.prox ← P2^.prox;         { pendura os elementos de P2 }
   dispose(P2);                { a cabeça de P2 sobrou }
   P2 ← nil;

A ← CriaLista(0, 1, 2, 3)
B ← CriaLista(0, 4, 5)
ConcatenaCab(A, B)
escreva(A, '|', B)
`,
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'dupla', tipo: 'licao', tit: 'Lista duplamente ligada',
      fonte: 'Slides 02',
      html: `
<p>Na lista <b>duplamente ligada</b>, cada nó tem ${c('suc')} (o próximo) e ${c('pred')} (o anterior). O primeiro tem ${c('pred = nil')} e o último ${c('suc = nil')}.</p>
<pre>
P → [nil | 10 | •] ⇄ [• | 20 | •] ⇄ [• | 30 | nil]
</pre>
<ul>
  <li>Anda nos dois sentidos.</li>
  <li>Com um ponteiro Q para um nó, os vizinhos estão à mão: remover Q ou inserir antes dele é Θ(1), sem procurar o anterior.</li>
  <li>Guardando as duas pontas num registro ${c('TpListaDupla')} (campos ${c('Esq')} e ${c('Dir')}), dá para remover do fim em Θ(1): é a base da biblioteca filadupla.</li>
  <li>Custo: um ponteiro a mais por nó e o dobro de ligações para acertar.</li>
</ul>
${cod(TPDUPLO + `
InsereInicioDupla(P, x);
   novo(Q);
   Q^.info ← x;
   Q^.pred ← nil;
   Q^.suc ← P;
   se P <> nil
   então  P^.pred ← Q;         { o antigo primeiro ganha um anterior }
   P ← Q;

ImprimeDeTrasParaFrente(P);
   se P <> nil
   então  Q ← P;
          enquanto Q^.suc <> nil
          faça   Q ← Q^.suc;    { vai até o último pelo suc }
          enquanto Q <> nil
          faça   escreva(Q^.info);
                 Q ← Q^.pred;   { volta pelo pred }

P ← nil
InsereInicioDupla(P, 30)
InsereInicioDupla(P, 20)
InsereInicioDupla(P, 10)
escreva(P)
ImprimeDeTrasParaFrente(P)
`)}
<h3>Armadilhas</h3>
<ul>
  <li>Toda ligação tem duas setas: se ${c('A^.suc = B')}, então ${c('B^.pred = A')}. Nos testes, os ${c('pred')} também são conferidos.</li>
  <li>Para tirar um nó Q do meio, os vizinhos passam a se apontar (${c('Q^.pred^.suc ← Q^.suc')} e ${c('Q^.suc^.pred ← Q^.pred')}). Nas pontas um dos vizinhos é nil, e quando Q é o primeiro quem muda é o próprio P.</li>
  <li>O atalho ${c('CriaListaDupla(10, 20, 30)')} (do ambiente) monta a lista com pred e suc e devolve o primeiro nó.</li>
</ul>`,
      codigo: TPDUPLO + `
InsereInicioDupla(P, x);
   novo(Q);
   Q^.info ← x;
   Q^.pred ← nil;
   Q^.suc ← P;
   se P <> nil
   então  P^.pred ← Q;
   P ← Q;

P ← nil
InsereInicioDupla(P, 30)
InsereInicioDupla(P, 20)
InsereInicioDupla(P, 10)
escreva(P)
`,
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'dupla-rem', tipo: 'exercicio', tit: 'Remover x de uma lista duplamente ligada',
      fonte: 'Slides 02 · p. 265', prova: true,
      enunciado: 'Faça uma função que remova um elemento x de uma lista duplamente ligada P (sem repetidos).',
      html: `
<p>Escreva ${c('RemoveDupla(P, x)')}: P aponta para o primeiro nó (nós ${c('TpNóDuplo')} com ${c('pred')} e ${c('suc')}). Se x estiver na lista, o nó sai e volta à memória com ${c('dispose')}; senão, nada muda. Cuidado com os casos: primeiro, último, único e lista vazia.</p>`,
      codigo: TPDUPLO + `
RemoveDupla(P, x)
   { ache o nó de x, religue os vizinhos e faça dispose }
   P ← P

L ← CriaListaDupla(10, 20, 30)
RemoveDupla(L, 20)
escreva(L)
`,
      exige: ['RemoveDupla(P, x)'],
      testes: [
        { nome: 'remove do meio', f: t => confereDupla(t, 'RemoveDupla', [10, 20, 30], 20, [10, 30], null, 1) },
        { nome: 'remove o primeiro', f: t => confereDupla(t, 'RemoveDupla', [10, 20, 30], 10, [20, 30], null, 1) },
        { nome: 'remove o último', f: t => confereDupla(t, 'RemoveDupla', [10, 20, 30], 30, [10, 20], null, 1) },
        { nome: 'remove o único', f: t => confereDupla(t, 'RemoveDupla', [7], 7, [], null, 1) },
        { nome: 'x não está / lista vazia', f: t => {
          confereDupla(t, 'RemoveDupla', [10, 20], 99, [10, 20], null, 0);
          confereDupla(t, 'RemoveDupla', [], 5, [], null, 0);
        } },
      ],
      dicas: [
        `Procure com ${c('Q ← P')} e ${c('enquanto (Q <> nil) E (Q^.info <> x)')}. Se Q ficar nil, não há o que remover.`,
        `Achou: o anterior passa a apontar para o seguinte (se ${c('Q^.pred = nil')}, Q é o primeiro e quem muda é ${c('P ← Q^.suc')}); o seguinte, se existir, passa a ter como anterior o anterior de Q. Por fim, ${c('dispose(Q)')}.`,
      ],
      solucao: TPDUPLO + `
RemoveDupla(P, x);
   Q ← P;
   enquanto (Q <> nil) E (Q^.info <> x)
   faça   Q ← Q^.suc;
   se Q <> nil
   então  se Q^.pred = nil
          então  P ← Q^.suc
          senão  Q^.pred^.suc ← Q^.suc;
          se Q^.suc <> nil
          então  Q^.suc^.pred ← Q^.pred;
          dispose(Q);

L ← CriaListaDupla(10, 20, 30)
RemoveDupla(L, 20)
escreva(L)
`,
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'dupla-ins', tipo: 'exercicio', tit: 'Inserir em ordem numa lista duplamente ligada',
      fonte: 'Slides 02 · p. 265', prova: true,
      enunciado: 'Faça uma função que insira x numa lista duplamente ligada P ordenada, mantendo-a ordenada.',
      html: `
<p>Escreva ${c('InsereOrdenadoDupla(P, x)')}: P aponta para o primeiro nó de uma lista em ordem crescente (pode ser nil). Crie um nó com ${c('novo')} e encaixe-o na posição certa, acertando ${c('pred')} e ${c('suc')} dos vizinhos. Casos: lista vazia, começo, meio e fim.</p>`,
      codigo: TPDUPLO + `
InsereOrdenadoDupla(P, x)
   { crie o nó e encaixe-o mantendo a ordem }
   P ← P

L ← CriaListaDupla(10, 20, 40)
InsereOrdenadoDupla(L, 30)
InsereOrdenadoDupla(L, 5)
escreva(L)
`,
      exige: ['InsereOrdenadoDupla(P, x)'],
      testes: [
        { nome: 'insere no meio', f: t => confereDupla(t, 'InsereOrdenadoDupla', [10, 20, 40], 30, [10, 20, 30, 40], 1, null) },
        { nome: 'insere no começo', f: t => confereDupla(t, 'InsereOrdenadoDupla', [10, 20], 5, [5, 10, 20], 1, null) },
        { nome: 'insere no fim', f: t => confereDupla(t, 'InsereOrdenadoDupla', [10, 20], 25, [10, 20, 25], 1, null) },
        { nome: 'lista vazia', f: t => confereDupla(t, 'InsereOrdenadoDupla', [], 7, [7], 1, null) },
        { nome: 'valor repetido', f: t => confereDupla(t, 'InsereOrdenadoDupla', [10, 20], 20, [10, 20, 20], 1, null) },
        { nome: 'várias inserções seguidas', f: t => {
          t.def('P', null);
          for (const v of [30, 10, 20, 40, 5]) t.exec(`InsereOrdenadoDupla(P, ${v})`);
          t.seq(t.arrDupla('P'), [5, 10, 20, 30, 40], 'começando com P = nil e inserindo 30 10 20 40 5, a lista');
        } },
      ],
      dicas: [
        `Começo (lista vazia ou ${c('x <= P^.info')}): o nó novo tem ${c('pred = nil')} e ${c('suc = P')}; se P existia, ${c('P^.pred')} passa a ser o novo; e ${c('P ← N')}.`,
        `Senão, ache R, o último nó com info menor que x: ${c('enquanto (R^.suc <> nil) E (R^.suc^.info < x)')}. O novo entra entre R e ${c('R^.suc')}: são quatro setas (${c('N^.pred')}, ${c('N^.suc')}, o ${c('pred')} do seguinte, se existir, e ${c('R^.suc')}). Acerte o seguinte antes de mudar ${c('R^.suc')}.`,
      ],
      solucao: TPDUPLO + `
InsereOrdenadoDupla(P, x);
   novo(N);
   N^.info ← x;
   se (P = nil) OU (x <= P^.info)
   então  N^.pred ← nil;               { entra no começo }
          N^.suc ← P;
          se P <> nil
          então  P^.pred ← N;
          P ← N;
   senão  R ← P;                       { R: último nó menor que x }
          enquanto (R^.suc <> nil) E (R^.suc^.info < x)
          faça   R ← R^.suc;
          N^.pred ← R;
          N^.suc ← R^.suc;
          se R^.suc <> nil
          então  R^.suc^.pred ← N;
          R^.suc ← N;

L ← CriaListaDupla(10, 20, 40)
InsereOrdenadoDupla(L, 30)
InsereOrdenadoDupla(L, 5)
escreva(L)
`,
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'dequecirc', tipo: 'exercicio', tit: 'Fila dupla em lista circular duplamente ligada',
      fonte: 'Slides 02 · p. 266', prova: true,
      enunciado: 'Escreva todas as operações de gerenciamento de uma fila dupla armazenada em uma lista circular duplamente ligada.',
      html: `
<p>Agora a lista é circular <b>e</b> duplamente ligada: o ${c('suc')} do nó da direita volta para o da esquerda, e o ${c('pred')} do da esquerda vai para o da direita. Por isso basta um ponteiro, ${c('D.Esq')}: o nó da direita é ${c('D.Esq^.pred')}. Com um nó só, ele aponta para si mesmo nos dois sentidos.</p>
<p>Escreva as oito operações (sem biblioteca): ${c('InicializaFilaDupla(D)')}, ${c('FilaDuplaVazia(D)')}, ${c('InsereEsquerdaFilaDupla(D, x)')}, ${c('InsereDireitaFilaDupla(D, x)')}, ${c('RemoveEsquerdaFilaDupla(D, x)')}, ${c('RemoveDireitaFilaDupla(D, x)')}, ${c('ElementoEsquerdaFilaDupla(D)')}, ${c('ElementoDireitaFilaDupla(D)')}. Remover de fila vazia não faz nada. Todas são Θ(1). Os testes percorrem a lista a partir de ${c('D.Esq')} conferindo ${c('suc')} e ${c('pred')}.</p>`,
      codigo: TPDUPLO + `
tipo TpFilaDupla = registro
                      início
                         Esq : ^TpNóDuplo;      { o da direita é Esq^.pred }
                      fim;

InicializaFilaDupla(D)
   D.Esq ← nil

FilaDuplaVazia(D)
   FilaDuplaVazia ← D.Esq = nil

InsereDireitaFilaDupla(D, x)
   escreva('falta escrever InsereDireitaFilaDupla')

InsereEsquerdaFilaDupla(D, x)
   escreva('falta escrever InsereEsquerdaFilaDupla')

RemoveEsquerdaFilaDupla(D, x)
   escreva('falta escrever RemoveEsquerdaFilaDupla')

RemoveDireitaFilaDupla(D, x)
   escreva('falta escrever RemoveDireitaFilaDupla')

ElementoEsquerdaFilaDupla(D)
   ElementoEsquerdaFilaDupla ← D.Esq^.info

ElementoDireitaFilaDupla(D)
   ElementoDireitaFilaDupla ← 0       { corrija }

InicializaFilaDupla(D)
InsereDireitaFilaDupla(D, 2)
InsereDireitaFilaDupla(D, 3)
InsereEsquerdaFilaDupla(D, 1)
escreva(D.Esq)
`,
      exige: ['InicializaFilaDupla(D)', 'FilaDuplaVazia(D)', 'InsereEsquerdaFilaDupla(D, x)', 'InsereDireitaFilaDupla(D, x)',
        'RemoveEsquerdaFilaDupla(D, x)', 'RemoveDireitaFilaDupla(D, x)', 'ElementoEsquerdaFilaDupla(D)', 'ElementoDireitaFilaDupla(D)'],
      testes: [
        { nome: 'um elemento aponta para si mesmo', f: t => {
          t.exec('InicializaFilaDupla(D)');
          t.ok(t.logicoDe('FilaDuplaVazia(D)') === true, 'depois de InicializaFilaDupla(D), FilaDuplaVazia(D) deveria dar VERDADEIRO');
          t.exec('InsereDireitaFilaDupla(D, 5)');
          confereDeque(t, [5], 'depois de InsereDireitaFilaDupla(D, 5) na fila vazia');
          t.ok(t.logicoDe('FilaDuplaVazia(D)') === false, 'com um elemento, FilaDuplaVazia(D) deveria dar FALSO');
          t.vale('ElementoEsquerdaFilaDupla(D)', 5);
          t.vale('ElementoDireitaFilaDupla(D)', 5);
        } },
        { nome: 'InsereEsquerda na fila vazia', f: t => {
          t.exec('InicializaFilaDupla(D)');
          t.exec('InsereEsquerdaFilaDupla(D, 5)');
          confereDeque(t, [5], 'depois de InsereEsquerdaFilaDupla(D, 5) na fila vazia');
          t.exec('InsereDireitaFilaDupla(D, 6)');
          confereDeque(t, [5, 6], 'depois de inserir 6 pela direita');
        } },
        { nome: 'inserir nas duas pontas', f: t => {
          t.exec('InicializaFilaDupla(D)');
          t.exec('InsereDireitaFilaDupla(D, 2)');
          t.exec('InsereDireitaFilaDupla(D, 3)');
          confereDeque(t, [2, 3], 'depois de inserir 2 e 3 pela direita');
          t.exec('InsereEsquerdaFilaDupla(D, 1)');
          confereDeque(t, [1, 2, 3], 'depois de inserir 1 pela esquerda');
          t.exec('InsereEsquerdaFilaDupla(D, 0)');
          confereDeque(t, [0, 1, 2, 3], 'depois de inserir 0 pela esquerda');
          t.vale('ElementoEsquerdaFilaDupla(D)', 0);
          t.vale('ElementoDireitaFilaDupla(D)', 3);
        } },
        { nome: 'RemoveEsquerda até esvaziar', f: t => {
          t.exec('InicializaFilaDupla(D)');
          for (const v of [1, 2, 3]) t.exec(`InsereDireitaFilaDupla(D, ${v})`);
          t.zera();
          t.igual(tira(t, 'Esquerda'), 1, 'com 1 2 3, RemoveEsquerdaFilaDupla(D, __y) deveria pôr em __y');
          confereDeque(t, [2, 3], 'depois de remover o 1 pela esquerda');
          t.igual(tira(t, 'Esquerda'), 2, 'depois, RemoveEsquerdaFilaDupla(D, __y) deveria pôr em __y');
          confereDeque(t, [3], 'depois de remover o 2 pela esquerda');
          t.igual(tira(t, 'Esquerda'), 3, 'depois, RemoveEsquerdaFilaDupla(D, __y) deveria pôr em __y');
          confereDeque(t, [], 'depois de remover o último elemento');
          t.igual(t.liberados(), 3, 'nós devolvidos com dispose ao remover 3 elementos');
        } },
        { nome: 'RemoveDireita até esvaziar', f: t => {
          t.exec('InicializaFilaDupla(D)');
          for (const v of [1, 2, 3]) t.exec(`InsereDireitaFilaDupla(D, ${v})`);
          t.zera();
          t.igual(tira(t, 'Direita'), 3, 'com 1 2 3, RemoveDireitaFilaDupla(D, __y) deveria pôr em __y');
          confereDeque(t, [1, 2], 'depois de remover o 3 pela direita');
          t.igual(tira(t, 'Direita'), 2, 'depois, RemoveDireitaFilaDupla(D, __y) deveria pôr em __y');
          confereDeque(t, [1], 'depois de remover o 2 pela direita');
          t.igual(tira(t, 'Direita'), 1, 'depois, RemoveDireitaFilaDupla(D, __y) deveria pôr em __y');
          confereDeque(t, [], 'depois de remover o último elemento');
          t.igual(t.liberados(), 3, 'nós devolvidos com dispose ao remover 3 elementos');
        } },
        { nome: 'usada como pilha e como fila', f: t => {
          t.exec('InicializaFilaDupla(D)');
          for (const v of [1, 2, 3]) t.exec(`InsereDireitaFilaDupla(D, ${v})`);
          t.igual(tira(t, 'Direita'), 3, 'com 1 2 3, RemoveDireitaFilaDupla deveria dar');
          t.exec('InsereEsquerdaFilaDupla(D, 0)');
          t.igual(tira(t, 'Esquerda'), 0, 'depois de inserir 0 pela esquerda, RemoveEsquerdaFilaDupla deveria dar');
          t.igual(tira(t, 'Esquerda'), 1, 'em seguida, RemoveEsquerdaFilaDupla deveria dar');
          confereDeque(t, [2], 'no fim');
        } },
        { nome: 'remover de fila vazia não faz nada', f: t => {
          t.exec('InicializaFilaDupla(D)');
          t.def('__y', 123);
          t.exec('RemoveEsquerdaFilaDupla(D, __y)');
          t.exec('RemoveDireitaFilaDupla(D, __y)');
          t.igual(pega(t, '__y'), 123, 'remover de fila dupla vazia não deveria mudar __y (a variável do teste passada como x)');
          confereDeque(t, [], 'depois de tentar remover de fila vazia');
        } },
      ],
      dicas: [
        `InsereDireita: crie N. Fila vazia: ${c('N^.pred ← N')}, ${c('N^.suc ← N')}, ${c('D.Esq ← N')}. Senão, N entra entre o da direita ${c('U ← D.Esq^.pred')} e o da esquerda: ${c('N^.pred ← U')}, ${c('N^.suc ← D.Esq')}, ${c('U^.suc ← N')}, ${c('D.Esq^.pred ← N')}.`,
        `InsereEsquerda é quase igual: no círculo, "logo à direita do último" é "logo à esquerda do primeiro". Faça a InsereDireita e depois ${c('D.Esq ← D.Esq^.pred')}.`,
        `Remover um nó N que não é o único: ${c('N^.pred^.suc ← N^.suc')} e ${c('N^.suc^.pred ← N^.pred')}; se era o da esquerda, ${c('D.Esq ← N^.suc')}. Se era o único (${c('N^.suc = N')}), ${c('D.Esq ← nil')}. Depois, ${c('dispose(N)')}.`,
      ],
      solucao: TPDUPLO + `
tipo TpFilaDupla = registro
                      início
                         Esq : ^TpNóDuplo;
                      fim;

InicializaFilaDupla(D);
   D.Esq ← nil;

FilaDuplaVazia(D);
   FilaDuplaVazia ← D.Esq = nil;

InsereDireitaFilaDupla(D, x);
   novo(N);
   N^.info ← x;
   se D.Esq = nil
   então  N^.pred ← N;
          N^.suc ← N;
          D.Esq ← N;
   senão  U ← D.Esq^.pred;           { o da direita }
          N^.pred ← U;
          N^.suc ← D.Esq;
          U^.suc ← N;
          D.Esq^.pred ← N;

InsereEsquerdaFilaDupla(D, x);
   InsereDireitaFilaDupla(D, x);      { entra à direita do último... }
   D.Esq ← D.Esq^.pred;               { ...que, no círculo, é à esquerda do primeiro }

RemoveEsquerdaFilaDupla(D, x);
   se D.Esq <> nil
   então  N ← D.Esq;
          x ← N^.info;
          se N^.suc = N
          então  D.Esq ← nil
          senão  N^.pred^.suc ← N^.suc;
                 N^.suc^.pred ← N^.pred;
                 D.Esq ← N^.suc;
          dispose(N);

RemoveDireitaFilaDupla(D, x);
   se D.Esq <> nil
   então  N ← D.Esq^.pred;
          x ← N^.info;
          se N = D.Esq
          então  D.Esq ← nil
          senão  N^.pred^.suc ← N^.suc;
                 N^.suc^.pred ← N^.pred;
          dispose(N);

ElementoEsquerdaFilaDupla(D);
   ElementoEsquerdaFilaDupla ← D.Esq^.info;

ElementoDireitaFilaDupla(D);
   ElementoDireitaFilaDupla ← D.Esq^.pred^.info;

InicializaFilaDupla(D)
InsereDireitaFilaDupla(D, 2)
InsereDireitaFilaDupla(D, 3)
InsereEsquerdaFilaDupla(D, 1)
escreva(D.Esq)
`,
    },
  ],
});

})(typeof window !== 'undefined' ? window : globalThis);
