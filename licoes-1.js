/* Frank: módulo 1, fundamentos da linguagem */
(function (raiz) {
'use strict';
const L = raiz.PseudoLicoes;
const { c } = L;
const perto = (t, src, esp, dica) => {
  const v = t.val(src);
  t.ok(typeof v === 'number' && Math.abs(v - esp) < 1e-9, `${src} deveria dar ${String(+esp.toFixed(4)).replace('.', ',')}, mas deu ${typeof v === 'number' ? String(+v.toFixed(4)).replace('.', ',') : v}${dica ? ': ' + dica : ''}`);
};
const V4 = t => t.def('V', t.vetor([3, 9, 2, 7]));
// profundidade máxima de chamadas a subs do aluno (não da biblioteca) durante src: >= 3 indica recursão
const prof = (t, src) => {
  const ip = t.ip, orig = ip.chamar; let max = 0;
  ip.chamar = function* (ch, e) { if (this.subs.has(ch.nome)) max = Math.max(max, this.quadros.filter(q => q.sub && !q.sub.bib).length + 1); return yield* orig.call(this, ch, e); };
  try { t.exec(src); } finally { ip.chamar = orig; }
  return max;
};
const recursiva = (t, src, msg) => t.ok(prof(t, src) >= 3, msg);

L.modulo({
  id: 'M1', ordem: 1, tit: 'Fundamentos de Frank',
  itens: [
    {
      id: 'dobro', pos: 10, tipo: 'exercicio', tit: 'Funções: Dobro e Media3',
      html: `<p>Uma função devolve o resultado atribuindo ao <b>próprio nome</b>: ${c('Dobro ← 2 * x')}. Faça ${c('Dobro(x)')}, que devolve o dobro de x, e ${c('Media3(a, b, c)')}, que devolve a média dos três números.</p>`,
      codigo: `
Dobro(x);
   { devolva o dobro de x }
   Dobro ← 0;

Media3(a, b, c);
   { devolva a média de a, b e c }
   Media3 ← 0;

escreva(Dobro(21));
escreva(Media3(7, 8, 9));
`,
      exige: ['Dobro(x)', 'Media3(a, b, c)'],
      testes: [
        { nome: 'Dobro de positivo, negativo e zero', f: t => { t.vale('Dobro(4)', 8); t.vale('Dobro(-3)', -6); t.vale('Dobro(0)', 0); } },
        { nome: 'Media3 exata', f: t => { t.vale('Media3(2, 4, 9)', 5); t.vale('Media3(5, 5, 5)', 5); } },
        { nome: 'Media3 com resultado quebrado', f: t => perto(t, 'Media3(1, 2, 4)', 7 / 3, 'use / (divisão real); div descarta a parte fracionária') },
      ],
      dicas: [
        `A expressão da média é ${c('(a + b + c) / 3')}. Sem os parênteses, só o c seria dividido por 3.`,
        `${c('div')} é a divisão inteira (7 div 2 = 3) e ${c('/')} é a divisão real (7 / 2 = 3,5).`,
      ],
      solucao: `
Dobro(x);
   Dobro ← 2 * x;

Media3(a, b, c);
   Media3 ← (a + b + c) / 3;
`,
    },
    {
      id: 'maior3', pos: 20, tipo: 'exercicio', tit: 'se … então … senão: Maior3 e Sinal',
      html: `<p>Faça ${c('Maior3(a, b, c)')}, que devolve o maior dos três, e ${c('Sinal(x)')}, que devolve 1 se x for positivo, -1 se for negativo e 0 se for zero. O ${c('senão')} fica alinhado embaixo do ${c('então')}, e um ${c('se')} pode ficar dentro do outro.</p>`,
      codigo: `
Maior3(a, b, c);
   Maior3 ← a;

Sinal(x);
   Sinal ← 0;

escreva(Maior3(4, 9, 2), Sinal(-7));
`,
      exige: ['Maior3(a, b, c)', 'Sinal(x)'],
      testes: [
        { nome: 'Maior3 com o maior em cada posição', f: t => { t.vale('Maior3(9, 4, 2)', 9); t.vale('Maior3(4, 9, 2)', 9); t.vale('Maior3(4, 2, 9)', 9); t.vale('Maior3(1, 2, 3)', 3); t.vale('Maior3(2, 1, 3)', 3); } },
        { nome: 'Maior3 com empates', f: t => { t.vale('Maior3(5, 5, 1)', 5); t.vale('Maior3(1, 7, 7)', 7); t.vale('Maior3(3, 3, 3)', 3); } },
        { nome: 'Maior3 com negativos', f: t => { t.vale('Maior3(-5, -2, -9)', -2); } },
        { nome: 'Sinal', f: t => { t.vale('Sinal(12)', 1); t.vale('Sinal(-7)', -1); t.vale('Sinal(0)', 0); } },
      ],
      dicas: [
        `Uma saída: ${c('se (a >= b) E (a >= c)')} então o maior é a. Senão, o maior está entre b e c.`,
        `No estilo do professor (e em Pascal, onde é obrigatório), cada comparação de uma condição composta vai entre parênteses: ${c('(a >= b) E (a >= c)')}. Este ambiente aceita sem, mas na prova escreva com.`,
      ],
      solucao: `
Maior3(a, b, c);
   se (a >= b) E (a >= c)
   então  Maior3 ← a
   senão  se b >= c
          então  Maior3 ← b
          senão  Maior3 ← c;

Sinal(x);
   se x > 0
   então  Sinal ← 1
   senão  se x < 0
          então  Sinal ← -1
          senão  Sinal ← 0;
`,
    },
    {
      id: 'fatorial', pos: 30, tipo: 'exercicio', tit: 'Laços: Fatorial e SomaAte',
      html: `<p>Faça ${c('Fatorial(n)')} com ${c('para')} (lembre que 0! = 1) e ${c('SomaAte(n)')}, que devolve 1 + 2 + … + n, com ${c('enquanto')}. O corpo do laço é o que fica indentado embaixo do ${c('faça')}.</p>`,
      codigo: `
Fatorial(n);
   Fatorial ← 1;

SomaAte(n);
   SomaAte ← 0;

escreva(Fatorial(5), SomaAte(100));
`,
      exige: ['Fatorial(n)', 'SomaAte(n)'],
      testes: [
        { nome: 'Fatorial de 0 e 1', f: t => { t.vale('Fatorial(0)', 1); t.vale('Fatorial(1)', 1); } },
        { nome: 'Fatorial de 5 e 10', f: t => { t.vale('Fatorial(5)', 120); t.vale('Fatorial(10)', 3628800); } },
        { nome: 'SomaAte', f: t => { t.vale('SomaAte(0)', 0); t.vale('SomaAte(4)', 10); t.vale('SomaAte(100)', 5050); } },
      ],
      dicas: [
        `Use um acumulador: comece com ${c('f ← 1')} (para produto) ou ${c('s ← 0')} (para soma), atualize dentro do laço e só no fim faça ${c('Fatorial ← f')}.`,
        `No ${c('enquanto')} é você quem avança o contador: ${c('i ← i + 1')} dentro do laço. Sem isso o laço não termina.`,
      ],
      solucao: `
Fatorial(n);
   f ← 1;
   para i ← 2 até n faça
      f ← f * i;
   Fatorial ← f;

SomaAte(n);
   s ← 0;
   i ← 1;
   enquanto i <= n faça
      s ← s + i;
      i ← i + 1;
   SomaAte ← s;
`,
    },
    {
      id: 'fib-iter', pos: 40, tipo: 'exercicio', tit: 'Fibonacci iterativo (a)',
      fonte: 'Slides 01 · p. 223', prova: true,
      enunciado: 'Faça uma função que receba um inteiro n > 0 e que escreva os n primeiros números da sequência de Fibonacci. (a) Escreva uma função iterativa. (b) Escreva uma função recursiva.',
      html: `<p>Item (a): ${c('FibIter(n)')} <b>escreve</b> os n primeiros termos (1 1 2 3 5 8 …), um ${c('escreva')} por termo. A sequência começa com dois 1 e cada termo seguinte é a soma dos dois anteriores.</p>`,
      codigo: `
FibIter(n);
   { escreva os n primeiros termos: 1 1 2 3 5 ... }
   escreva(1);

FibIter(7);
`,
      exige: ['FibIter(n)'],
      testes: [
        { nome: 'n = 1 e n = 2', f: t => { t.escreve('FibIter(1)', '1'); t.escreve('FibIter(2)', '1 1'); } },
        { nome: 'n = 7', f: t => { t.escreve('FibIter(7)', '1 1 2 3 5 8 13'); } },
        { nome: 'n = 12', f: t => { t.escreve('FibIter(12)', '1 1 2 3 5 8 13 21 34 55 89 144'); } },
      ],
      dicas: [
        `Guarde os dois últimos termos em a e b (os dois começam em 1). A cada volta: escreva a, calcule o próximo e "ande" uma posição.`,
        `Para andar sem perder valor use uma terceira variável: ${c('c ← a + b; a ← b; b ← c;')}.`,
      ],
      solucao: `
FibIter(n);
   a ← 1;
   b ← 1;
   para i ← 1 até n faça
      escreva(a);
      c ← a + b;
      a ← b;
      b ← c;
`,
    },
    {
      id: 'vetores', pos: 50, tipo: 'exercicio', tit: 'Vetores: MaiorVet e SomaVet',
      html: `<p>Os vetores dos slides começam no índice 0: um vetor com n elementos usa ${c('A[0]')} até ${c('A[n-1]')}. Faça ${c('MaiorVet(A, n)')} e ${c('SomaVet(A, n)')} com laços (sem recursão), olhando só os n primeiros elementos. No editor, ${c('CriaVetor(3, 9, 2, 7)')} monta um vetor de teste. Ele não é sintaxe do professor, só um atalho deste ambiente: na prova o vetor já chega pronto como parâmetro.</p>`,
      codigo: `
MaiorVet(A, n);
   MaiorVet ← A[0];

SomaVet(A, n);
   SomaVet ← 0;

V ← CriaVetor(3, 9, 2, 7);
escreva(MaiorVet(V, 4), SomaVet(V, 4));
`,
      exige: ['MaiorVet(A, n)', 'SomaVet(A, n)'],
      testes: [
        { nome: 'MaiorVet em [3, 9, 2, 7]', f: t => { V4(t); t.vale('MaiorVet(V, 4)', 9); } },
        { nome: 'MaiorVet com o maior na primeira e na última posição', f: t => { t.def('A', t.vetor([10, 4, 6])); t.vale('MaiorVet(A, 3)', 10); t.def('B', t.vetor([4, 6, 10])); t.vale('MaiorVet(B, 3)', 10); } },
        { nome: 'MaiorVet só com negativos', f: t => { t.def('A', t.vetor([-5, -2, -9])); t.vale('MaiorVet(A, 3)', -2); } },
        { nome: 'olha só os n primeiros', f: t => { t.def('A', t.vetor([3, 9, 2, 7, 100])); t.vale('MaiorVet(A, 4)', 9); t.vale('SomaVet(A, 4)', 21); } },
        { nome: 'SomaVet', f: t => { V4(t); t.vale('SomaVet(V, 4)', 21); t.vale('SomaVet(V, 1)', 3); t.vale('SomaVet(V, 0)', 0); } },
      ],
      dicas: [
        `Para o maior, comece com ${c('m ← A[0]')} e compare com A[1] até A[n-1]. Começar com ${c('m ← 0')} erra quando todos são negativos.`,
        `${c('para i ← 0 até n - 1 faça')} visita exatamente os n primeiros.`,
      ],
      solucao: `
MaiorVet(A, n);
   m ← A[0];
   para i ← 1 até n - 1 faça
      se A[i] > m
      então  m ← A[i];
   MaiorVet ← m;

SomaVet(A, n);
   s ← 0;
   para i ← 0 até n - 1 faça
      s ← s + A[i];
   SomaVet ← s;
`,
    },
    {
      id: 'troca', pos: 60, tipo: 'exercicio', tit: 'Passagem por referência: Troca',
      html: `<p>Nos slides, quem recebe uma <b>variável</b> trabalha na própria variável de quem chamou (passagem por referência). Faça o procedimento ${c('Troca(a, b)')}, que troca os valores das duas variáveis. Ele também precisa funcionar com posições de vetor: ${c('Troca(V[0], V[2])')}.</p>`,
      codigo: `
Troca(a, b);
   { troque os valores de a e b }
   a ← b;

x ← 1;
y ← 2;
Troca(x, y);
escreva(x, y);
`,
      exige: ['Troca(a, b)'],
      testes: [
        { nome: 'troca duas variáveis', f: t => { t.def('x', 1); t.def('y', 2); t.exec('Troca(x, y)'); t.igual(t.get('x'), 2, 'x depois de Troca(x, y)'); t.igual(t.get('y'), 1, 'y depois de Troca(x, y)'); } },
        { nome: 'trocar duas vezes volta ao começo', f: t => { t.def('x', 5); t.def('y', 8); t.exec('Troca(x, y)'); t.exec('Troca(x, y)'); t.igual(t.get('x'), 5, 'x'); t.igual(t.get('y'), 8, 'y'); } },
        { nome: 'troca posições de um vetor', f: t => { t.def('V', t.vetor([1, 2, 3])); t.exec('Troca(V[0], V[2])'); t.vale('V[0]', 3); t.vale('V[1]', 2); t.vale('V[2]', 1); } },
      ],
      dicas: [
        `Se você fizer ${c('a ← b')} primeiro, o valor antigo de a se perde. Guarde antes numa auxiliar: ${c('aux ← a')}.`,
      ],
      solucao: `
Troca(a, b);
   aux ← a;
   a ← b;
   b ← aux;
`,
    },
    {
      id: 'fat-rec', pos: 70, tipo: 'exercicio', tit: 'Recursão: FatRec',
      html: `<p>Uma função recursiva chama a si mesma com um problema menor e tem um <b>caso base</b> que para a recursão. Faça ${c('FatRec(n)')} sem laço: n! = n · (n−1)!, e 0! = 1! = 1. Use o Passo a passo para ver as chamadas empilhando na aba Memória.</p>`,
      codigo: `
FatRec(n);
   FatRec ← 1;

escreva(FatRec(5));
`,
      exige: ['FatRec(n)'],
      testes: [
        { nome: 'casos base', f: t => { t.vale('FatRec(0)', 1); t.vale('FatRec(1)', 1); } },
        { nome: 'FatRec(5) e FatRec(10)', f: t => { t.vale('FatRec(5)', 120); t.vale('FatRec(10)', 3628800); } },
        { nome: 'é recursiva', f: t => recursiva(t, 'FatRec(5)', 'FatRec(5) não chamou a si mesma: faça sem laço, com FatRec(n - 1)') },
      ],
      dicas: [
        `Estrutura: ${c('se n <= 1')} então devolve 1, senão devolve ${c('n * FatRec(n - 1)')}.`,
      ],
      solucao: `
FatRec(n);
   se n <= 1
   então  FatRec ← 1
   senão  FatRec ← n * FatRec(n - 1);
`,
    },
    {
      id: 'somavet', pos: 80, tipo: 'exercicio', tit: 'Soma recursiva de um vetor',
      fonte: 'Slides 01 · p. 222', prova: true,
      enunciado: 'Faça uma função que receba um vetor de inteiros e que calcule recursivamente a soma de todos os elementos do vetor.',
      html: `<p>Faça ${c('Soma(A, n)')}, que soma A[0] até A[n-1] <b>sem laço</b>. A ideia: a soma dos n primeiros é o último deles mais a soma dos n−1 primeiros. Vetor vazio (n = 0) soma 0.</p>`,
      codigo: `
Soma(A, n);
   { A[0..n-1] }
   Soma ← 0;

V ← CriaVetor(3, 9, 2, 7);
escreva(Soma(V, 4));
`,
      exige: ['Soma(A, n)'],
      testes: [
        { nome: 'vetor [3, 9, 2, 7]', f: t => { V4(t); t.vale('Soma(V, 4)', 21); } },
        { nome: 'n = 0 e n = 1', f: t => { V4(t); t.vale('Soma(V, 0)', 0); t.vale('Soma(V, 1)', 3); } },
        { nome: 'com negativos', f: t => { t.def('A', t.vetor([5, -8, 2, -1, 10])); t.vale('Soma(A, 5)', 8); } },
        { nome: 'é recursiva', f: t => { V4(t); recursiva(t, 'Soma(V, 4)', 'Soma(V, 4) não chamou a si mesma: o enunciado pede recursão (sem laço)'); } },
        { nome: 'não altera o n de quem chamou', f: t => { V4(t); t.def('k', 4); t.vale('Soma(V, k)', 21); t.igual(t.get('k'), 4, 'k depois de Soma(V, k) (Soma não deve mudar n: ele é passado por referência)'); } },
      ],
      dicas: [
        `Caso base: ${c('se n = 0')} então a soma é 0.`,
        `Caso recursivo: ${c('Soma ← A[n-1] + Soma(A, n-1)')}.`,
      ],
      solucao: `
Soma(A, n);
   se n = 0
   então  Soma ← 0
   senão  Soma ← A[n-1] + Soma(A, n-1);
`,
    },
    {
      id: 'fib-rec', pos: 90, tipo: 'exercicio', tit: 'Fibonacci recursivo (b)',
      fonte: 'Slides 01 · p. 223', prova: true,
      enunciado: 'Faça uma função que receba um inteiro n > 0 e que escreva os n primeiros números da sequência de Fibonacci. (a) Escreva uma função iterativa. (b) Escreva uma função recursiva.',
      html: `<p>Item (b): ${c('FibRec(k)')} devolve o k-ésimo termo de forma recursiva (FibRec(1) = FibRec(2) = 1), e ${c('EscreveFib(n)')} escreve os n primeiros usando FibRec.</p>`,
      codigo: `
FibRec(k);
   FibRec ← 1;

EscreveFib(n);
   escreva(FibRec(1));

EscreveFib(7);
`,
      exige: ['FibRec(k)', 'EscreveFib(n)'],
      testes: [
        { nome: 'FibRec: casos base', f: t => { t.vale('FibRec(1)', 1); t.vale('FibRec(2)', 1); } },
        { nome: 'FibRec(7) e FibRec(15)', f: t => { t.vale('FibRec(7)', 13); t.vale('FibRec(15)', 610); } },
        { nome: 'EscreveFib(1) e EscreveFib(8)', f: t => { t.escreve('EscreveFib(1)', '1'); t.escreve('EscreveFib(8)', '1 1 2 3 5 8 13 21'); } },
        { nome: 'é recursiva', f: t => { recursiva(t, 'FibRec(7)', 'FibRec(7) não chamou a si mesma: o item (b) pede recursão'); recursiva(t, 'EscreveFib(5)', 'EscreveFib(5) não usou recursão: chame FibRec para cada termo'); } },
      ],
      dicas: [
        `${c('se k <= 2')} então 1, senão ${c('FibRec(k-1) + FibRec(k-2)')}.`,
        `EscreveFib é só um ${c('para i ← 1 até n faça escreva(FibRec(i))')}.`,
      ],
      solucao: `
FibRec(k);
   se k <= 2
   então  FibRec ← 1
   senão  FibRec ← FibRec(k-1) + FibRec(k-2);

EscreveFib(n);
   para i ← 1 até n faça
      escreva(FibRec(i));
`,
      notaSolucao: 'Esta versão recalcula os mesmos termos muitas vezes (cresce exponencialmente). Ela também pode ser feita carregando os dois últimos valores como parâmetros, e então fica O(n).',
    },
    {
      id: 'buscavet', pos: 100, tipo: 'exercicio', tit: 'Busca recursiva em vetor',
      fonte: 'Slides 01 · p. 223', prova: true,
      enunciado: 'Faça uma função que receba um vetor de inteiros e que recursivamente pesquise se um determinado elemento x está no vetor.',
      html: `<p>Faça ${c('Pesq(A, n, x)')}, que devolve ${c('VERDADEIRO')} se x está em A[0..n-1] e ${c('FALSO')} se não está, sem laço. Nos slides aparece V/F; aqui escreva ${c('VERDADEIRO')}/${c('FALSO')}.</p>`,
      codigo: `
Pesq(A, n, x);
   Pesq ← FALSO;

W ← CriaVetor(3, 9, 2, 7);
escreva(Pesq(W, 4, 2), Pesq(W, 4, 5));
`,
      exige: ['Pesq(A, n, x)'],
      testes: [
        { nome: 'acha no meio', f: t => { t.def('W', t.vetor([3, 9, 2, 7])); t.vale('Pesq(W, 4, 2)', true); } },
        { nome: 'acha o primeiro e o último', f: t => { t.def('W', t.vetor([3, 9, 2, 7])); t.vale('Pesq(W, 4, 3)', true); t.vale('Pesq(W, 4, 7)', true); } },
        { nome: 'não acha', f: t => { t.def('W', t.vetor([3, 9, 2, 7])); t.vale('Pesq(W, 4, 5)', false); } },
        { nome: 'vetor vazio (n = 0)', f: t => { t.def('W', t.vetor([3, 9, 2, 7])); t.vale('Pesq(W, 0, 3)', false); } },
        { nome: 'olha só os n primeiros', f: t => { t.def('W', t.vetor([3, 9, 2, 7])); t.vale('Pesq(W, 2, 7)', false); } },
        { nome: 'é recursiva', f: t => { t.def('W', t.vetor([3, 9, 2, 7])); recursiva(t, 'Pesq(W, 4, 5)', 'Pesq(W, 4, 5) não chamou a si mesma: o enunciado pede recursão (sem laço)'); } },
        { nome: 'não altera o n de quem chamou', f: t => { t.def('W', t.vetor([3, 9, 2, 7])); t.def('k', 4); t.vale('Pesq(W, k, 5)', false); t.igual(t.get('k'), 4, 'k depois de Pesq(W, k, 5) (Pesq não deve mudar n: ele é passado por referência)'); } },
      ],
      dicas: [
        `Dois casos base: ${c('n = 0')} (não achou) e ${c('A[n-1] = x')} (achou). Senão, procure nos n−1 primeiros.`,
      ],
      solucao: `
Pesq(A, n, x);
   se n = 0
   então  Pesq ← FALSO
   senão  se A[n-1] = x
          então  Pesq ← VERDADEIRO
          senão  Pesq ← Pesq(A, n-1, x);
`,
    },
    {
      id: 'pot', pos: 110, tipo: 'exercicio', tit: 'Potência xⁿ recursiva',
      fonte: 'Slides 01 · p. 224', prova: true,
      enunciado: 'Faça uma função que receba dois números inteiros x e n e que calcule recursivamente o valor da expressão xⁿ.',
      html: `<p>Faça ${c('Pot(x, n)')} para n ≥ 0, sem laço. A versão simples usa xⁿ = x · xⁿ⁻¹. Depois tente a versão por metades: com ${c('y ← Pot(x, n div 2)')}, xⁿ = y · y (n par) ou x · y · y (n ímpar).</p>`,
      codigo: `
Pot(x, n);
   Pot ← 1;

escreva(Pot(2, 10));
`,
      exige: ['Pot(x, n)'],
      testes: [
        { nome: 'expoente 0 e 1', f: t => { t.vale('Pot(7, 0)', 1); t.vale('Pot(5, 1)', 5); } },
        { nome: 'expoente par e ímpar', f: t => { t.vale('Pot(2, 10)', 1024); t.vale('Pot(3, 5)', 243); } },
        { nome: 'base negativa', f: t => { t.vale('Pot(-2, 3)', -8); t.vale('Pot(-2, 4)', 16); } },
        { nome: 'é recursiva', f: t => recursiva(t, 'Pot(2, 10)', 'Pot(2, 10) não chamou a si mesma: o enunciado pede recursão (sem laço)') },
      ],
      dicas: [
        `Versão simples: ${c('se n = 0')} então 1, senão ${c('x * Pot(x, n - 1)')}.`,
        `Na versão por metades, chame ${c('Pot(x, n div 2)')} uma vez só e guarde em y; chamar duas vezes desperdiça o ganho.`,
      ],
      solucao: `
Pot(x, n);
   se n = 0
   então  Pot ← 1
   senão  y ← Pot(x, n div 2);
          se resto(n, 2) = 0
          então  Pot ← y * y
          senão  Pot ← x * y * y;
`,
      notaSolucao: 'Versão simples: O(n). Versão por metades (acima): O(log₂ n).',
    },
    {
      id: 'maior', pos: 120, tipo: 'exercicio', tit: 'Maior elemento recursivo',
      fonte: 'Slides 01 · p. 224', prova: true,
      enunciado: 'Faça uma função que receba um vetor de inteiros e que encontre recursivamente o maior elemento do vetor.',
      html: `<p>Faça ${c('Maior(A, n)')} para n ≥ 1, sem laço: o maior dos n primeiros é o maior entre A[n-1] e o maior dos n−1 primeiros.</p>`,
      codigo: `
Maior(A, n);
   { n >= 1 }
   Maior ← A[0];

V ← CriaVetor(3, 9, 2, 7);
escreva(Maior(V, 4));
`,
      exige: ['Maior(A, n)'],
      testes: [
        { nome: 'vetor [3, 9, 2, 7]', f: t => { V4(t); t.vale('Maior(V, 4)', 9); } },
        { nome: 'um elemento', f: t => { t.def('A', t.vetor([5])); t.vale('Maior(A, 1)', 5); } },
        { nome: 'maior na primeira e na última posição', f: t => { t.def('A', t.vetor([10, 4, 6])); t.vale('Maior(A, 3)', 10); t.def('B', t.vetor([4, 6, 10])); t.vale('Maior(B, 3)', 10); } },
        { nome: 'só negativos', f: t => { t.def('A', t.vetor([-5, -2, -9])); t.vale('Maior(A, 3)', -2); } },
        { nome: 'olha só os n primeiros', f: t => { t.def('A', t.vetor([3, 9, 2, 7, 100])); t.vale('Maior(A, 4)', 9); } },
        { nome: 'é recursiva', f: t => { V4(t); recursiva(t, 'Maior(V, 4)', 'Maior(V, 4) não chamou a si mesma: o enunciado pede recursão (sem laço)'); } },
        { nome: 'não altera o n de quem chamou', f: t => { V4(t); t.def('k', 4); t.vale('Maior(V, k)', 9); t.igual(t.get('k'), 4, 'k depois de Maior(V, k) (Maior não deve mudar n: ele é passado por referência)'); } },
      ],
      dicas: [
        `Caso base: ${c('se n = 1')} então o maior é ${c('A[0]')}.`,
        `Caso recursivo: ${c('m ← Maior(A, n-1)')} e compare m com ${c('A[n-1]')}.`,
      ],
      solucao: `
Maior(A, n);
   se n = 1
   então  Maior ← A[0]
   senão  m ← Maior(A, n-1);
          se A[n-1] > m
          então  Maior ← A[n-1]
          senão  Maior ← m;
`,
    },
  ],
});
})(typeof window !== 'undefined' ? window : globalThis);
