/* Frank: módulo 2 (continuação). Aquecimentos com listas ligadas e os exercícios de listas
   ligadas simples do Slides 01. Junta-se ao módulo 2 de licoes.js (lição ponteiros, pos 10, e
   exercício busca, pos 40) pelo campo ordem; o campo pos decide a ordem dos itens. */
(function (raiz) {
'use strict';
const L = raiz.PseudoLicoes;
const { c } = L;

/* ---------- auxiliares dos testes ---------- */
const fmt = a => (a.length ? a.join(' → ') + ' → nil' : 'nil (lista vazia)');
const mv = v => (v === null ? 'nil' : v === true ? 'VERDADEIRO' : v === false ? 'FALSO'
  : typeof v === 'object' ? 'um ponteiro' : typeof v === 'string' ? `'${v}'` : String(v));
const mesmo = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
// a lista na variável nome continua com os valores vals (e com os mesmos nós, se nos0 vier)
function intacta(t, nome, vals, depois, nos0) {
  const obt = t.arr(nome);
  // se o ponteiro de fora ainda aponta para o mesmo primeiro nó, o estrago veio de religar os nós
  const religou = nos0 && nos0.length > 0 && t.get(nome) === nos0[0];
  const dica = religou
    ? `os campos prox dos nós de ${nome} foram alterados: a função não deve religar os nós da lista (para uma lista nova, crie nós com novo e copie os valores)`
    : 'Percorra com uma cópia do ponteiro (Q ← P): aqui, como no professor, mexer em P dentro da função mexe na variável de fora.';
  t.ok(mesmo(obt, vals), `depois de ${depois}, ${nome} deveria continuar ${fmt(vals)}, mas ficou ${fmt(obt)}. ` + dica);
  if (nos0) t.ok(mesmo(t.nos(nome), nos0), `depois de ${depois}, ${nome} tem os mesmos valores, mas os nós foram trocados: a função não deveria mexer na lista`);
}
// avalia expr e compara com esp, explicando o caso
function confere(t, expr, esp, caso) {
  const v = t.val(expr);
  t.ok(v === esp, `com ${caso}, ${expr} deveria dar ${mv(esp)}, mas deu ${mv(v)}`);
}
// a função do aluno chama a si mesma? (para exigir a versão recursiva ou a sem recursão)
function chamaASiMesma(t, nome) {
  const sub = t.ip && t.ip.subs && t.ip.subs.get(nome);
  if (!sub) return false;
  const vistos = new Set();
  const procura = o => {
    if (!o || typeof o !== 'object' || vistos.has(o)) return false;
    vistos.add(o);
    if (o.k === 'chamada' && o.nome === nome) return true;
    return Object.values(o).some(v => (Array.isArray(v) ? v.some(procura) : procura(v)));
  };
  return (sub.corpo || []).some(procura);
}
// t.lst, mas explicando o caso em que o último nó ficou sem o campo prox (faltou ...^.prox ← nil)
function lstNil(t, alvo, vals, msg) {
  try {
    t.lst(alvo, vals, msg);
  } catch (e) {
    if (e && typeof e.message === 'string' && e.message.includes('não tem o campo prox')) {
      t.ok(false, msg + ': o último nó ficou sem valor no campo prox. Faltou ...^.prox ← nil?');
    } else throw e;
  }
}

const INSORD = `
InsereOrdenado(P, x);
   novo(Q);
   Q^.info ← x;
   se (P = nil) OU (x <= P^.info)
   então  Q^.prox ← P;
          P ← Q;
   senão  R ← P;
          enquanto (R^.prox <> nil) E (R^.prox^.info < x)
          faça   R ← R^.prox;
          Q^.prox ← R^.prox;
          R^.prox ← Q;
`;

L.modulo({
  id: 'M2b', ordem: 2, tit: 'Ponteiros e listas ligadas',
  itens: [
    /* ===================== aquecimentos ===================== */
    {
      id: 'montalista', pos: 20, tipo: 'exercicio', tit: 'Aquecimento: montar uma lista com novo',
      html: `
<p>Escreva ${c('MontaLista(a, b, c)')}, que cria três nós com ${c('novo')} e devolve um ponteiro para a lista ${c('a → b → c → nil')}. Fica mais fácil criar os nós de trás para frente (primeiro o do c), e não esqueça o ${c('nil')} no ${c('prox')} do último.</p>`,
      codigo: `
MontaLista(a, b, c)
   { crie os três nós com novo e devolva o ponteiro para o primeiro }
   MontaLista ← nil

L ← MontaLista(10, 20, 30)
escreva(L)
`,
      exige: ['MontaLista(a, b, c)'],
      testes: [
        { nome: 'monta 10 → 20 → 30', f: t => {
          lstNil(t, t.val('MontaLista(10, 20, 30)'), [10, 20, 30], 'MontaLista(10, 20, 30)');
        } },
        { nome: 'usa os parâmetros na ordem certa', f: t => {
          lstNil(t, t.val('MontaLista(7, 3, 9)'), [7, 3, 9], 'MontaLista(7, 3, 9)');
        } },
        { nome: 'cria exatamente 3 nós', f: t => {
          t.zera();
          t.val('MontaLista(1, 2, 3)');
          t.igual(t.novos(), 3, 'número de novo(...) executados por MontaLista(1, 2, 3)');
        } },
      ],
      dicas: [
        `Crie o nó do c primeiro: ${c('novo(Q); Q^.info ← c; Q^.prox ← nil')}. Depois o do b, apontando para Q, e por fim o do a.`,
        `${c('novo(R); R^.info ← b; R^.prox ← Q')}, depois ${c('novo(S); S^.info ← a; S^.prox ← R')}, e termine com ${c('MontaLista ← S')}.`,
      ],
      solucao: `
MontaLista(a, b, c);
   novo(Q);
   Q^.info ← c;
   Q^.prox ← nil;
   novo(R);
   R^.info ← b;
   R^.prox ← Q;
   novo(S);
   S^.info ← a;
   S^.prox ← R;
   MontaLista ← S;
`,
    },
    {
      id: 'conta', pos: 25, tipo: 'exercicio', tit: 'Aquecimento: contar os nós',
      html: `
<p>Escreva ${c('Conta(P)')}, que devolve quantos nós a lista P tem (0 se ${c('P = nil')}). É o percurso que aparece em quase todo exercício: ${c('Q ← P')} e um ${c('enquanto Q <> nil')} que avança com ${c('Q ← Q^.prox')}.</p>`,
      codigo: `
Conta(P)
   { devolva o número de nós da lista P }
   Conta ← 0

L ← CriaLista(12, 20, 43)
escreva(Conta(L))
escreva(L)
`,
      exige: ['Conta(P)'],
      testes: [
        { nome: 'lista com 3 nós', f: t => { t.def('L', t.lista([12, 20, 43])); confere(t, 'Conta(L)', 3, 'L = 12 → 20 → 43 → nil'); } },
        { nome: 'lista com 1 nó', f: t => { t.def('L', t.lista([5])); confere(t, 'Conta(L)', 1, 'L = 5 → nil'); } },
        { nome: 'lista vazia', f: t => { t.def('L', null); confere(t, 'Conta(L)', 0, 'L = nil'); } },
        { nome: 'não estraga a lista', f: t => {
          t.def('L', t.lista([5, 6, 7, 8]));
          const n0 = t.nos('L');
          t.val('Conta(L)');
          intacta(t, 'L', [5, 6, 7, 8], 'Conta(L)', n0);
        } },
      ],
      dicas: [
        `Use um contador: ${c('n ← 0')} antes do laço e ${c('n ← n + 1')} para cada nó visitado.`,
        `Ande com Q, não com P. No fim, ${c('Conta ← n')}.`,
      ],
      solucao: `
Conta(P);
   n ← 0;
   Q ← P;
   enquanto Q <> nil faça
      n ← n + 1;
      Q ← Q^.prox;
   Conta ← n;
`,
    },
    {
      id: 'insereinicio', pos: 30, tipo: 'exercicio', tit: 'Aquecimento: inserir no início',
      html: `
<p>Escreva ${c('InsereInicio(P, x)')}, que cria um nó com x e o coloca antes do primeiro nó de P. Como P é passado por referência, a função muda P para apontar para o nó novo; funciona do mesmo jeito com a lista vazia.</p>`,
      codigo: `
InsereInicio(P, x)
   { crie um nó com x e coloque-o no começo de P }
   Q ← P

L ← CriaLista(20, 43)
InsereInicio(L, 12)
escreva(L)
`,
      exige: ['InsereInicio(P, x)'],
      testes: [
        { nome: 'insere numa lista com 2 nós', f: t => {
          t.def('L', t.lista([20, 43]));
          t.exec('InsereInicio(L, 12)');
          lstNil(t, 'L', [12, 20, 43], 'depois de InsereInicio(L, 12) com L = 20 → 43 → nil, L');
        } },
        { nome: 'lista vazia', f: t => {
          t.def('L', null);
          t.exec('InsereInicio(L, 5)');
          lstNil(t, 'L', [5], 'depois de InsereInicio(L, 5) com L = nil, L');
        } },
        { nome: 'várias inserções seguidas', f: t => {
          t.def('L', null);
          t.exec('InsereInicio(L, 3)');
          t.exec('InsereInicio(L, 2)');
          t.exec('InsereInicio(L, 1)');
          lstNil(t, 'L', [1, 2, 3], 'começando com L = nil e inserindo 3, 2 e 1, L');
        } },
        { nome: 'cria só um nó e reaproveita os antigos', f: t => {
          t.def('L', t.lista([20, 43]));
          const n0 = t.nos('L');
          t.zera();
          t.exec('InsereInicio(L, 12)');
          t.igual(t.novos(), 1, 'número de novo(...) em InsereInicio');
          const n = t.nos('L');
          t.ok(n[1] === n0[0] && n[2] === n0[1], 'o nó novo deveria apontar para o antigo primeiro nó (Q^.prox ← P), sem copiar a lista');
        } },
      ],
      dicas: [
        `Três passos: ${c('novo(Q)')}, preencher ${c('Q^.info')} e ${c('Q^.prox')}, e mudar o começo da lista.`,
        `A ordem importa: primeiro ${c('Q^.prox ← P')} (o nó novo aponta para o antigo primeiro), depois ${c('P ← Q')}. Invertendo, o nó aponta para ele mesmo.`,
      ],
      solucao: `
InsereInicio(P, x);
   novo(Q);
   Q^.info ← x;
   Q^.prox ← P;
   P ← Q;
`,
    },
    {
      id: 'inserefim', pos: 35, tipo: 'exercicio', tit: 'Aquecimento: inserir no fim',
      html: `
<p>Escreva ${c('InsereFim(P, x)')}, que coloca um nó com x depois do último nó de P. Dois cuidados: se a lista estiver vazia, o nó novo vira o primeiro (P muda); e o ${c('prox')} do nó novo precisa ser ${c('nil')}.</p>`,
      codigo: `
InsereFim(P, x)
   { ache o último nó de P e pendure nele um nó com x }
   Q ← P

L ← CriaLista(12, 20)
InsereFim(L, 43)
escreva(L)
`,
      exige: ['InsereFim(P, x)'],
      testes: [
        { nome: 'insere numa lista com 2 nós', f: t => {
          t.def('L', t.lista([12, 20]));
          t.exec('InsereFim(L, 43)');
          lstNil(t, 'L', [12, 20, 43], 'depois de InsereFim(L, 43) com L = 12 → 20 → nil, L');
        } },
        { nome: 'lista com 1 nó', f: t => {
          t.def('L', t.lista([7]));
          t.exec('InsereFim(L, 8)');
          lstNil(t, 'L', [7, 8], 'depois de InsereFim(L, 8) com L = 7 → nil, L');
        } },
        { nome: 'lista vazia', f: t => {
          t.def('L', null);
          t.exec('InsereFim(L, 5)');
          lstNil(t, 'L', [5], 'depois de InsereFim(L, 5) com L = nil, L');
        } },
        { nome: 'várias inserções a partir da lista vazia', f: t => {
          t.def('L', null);
          t.exec('InsereFim(L, 1)');
          t.exec('InsereFim(L, 2)');
          t.exec('InsereFim(L, 3)');
          lstNil(t, 'L', [1, 2, 3], 'começando com L = nil e inserindo 1, 2 e 3 no fim, L');
        } },
        { nome: 'cria só um nó e não troca o primeiro', f: t => {
          t.def('L', t.lista([12, 20]));
          const n0 = t.nos('L');
          t.zera();
          t.exec('InsereFim(L, 43)');
          t.igual(t.novos(), 1, 'número de novo(...) em InsereFim');
          t.ok(t.nos('L')[0] === n0[0], 'L deveria continuar apontando para o mesmo primeiro nó: só a lista vazia muda P');
        } },
      ],
      dicas: [
        `Crie o nó antes de tudo (${c('novo(Q); Q^.info ← x; Q^.prox ← nil')}) e trate à parte o caso ${c('P = nil')}.`,
        `Para achar o último, ande com R a partir de P enquanto ${c('R^.prox <> nil')}. Com ${c('enquanto R <> nil')} você passa do último e R termina nil. Depois, ${c('R^.prox ← Q')}.`,
      ],
      solucao: `
InsereFim(P, x);
   novo(Q);
   Q^.info ← x;
   Q^.prox ← nil;
   se P = nil
   então  P ← Q
   senão  R ← P;
          enquanto R^.prox <> nil
          faça   R ← R^.prox;
          R^.prox ← Q;
`,
    },

    /* ===================== exercícios do Slides 01 ===================== */
    {
      id: 'insord', pos: 50, tipo: 'exercicio', tit: 'Inserção ordenada',
      fonte: 'Slides 01 · p. 215', prova: true,
      enunciado: 'Faça uma função que receba uma lista ligada P ordenada e um elemento x. Esta função deve inserir o elemento x na lista P. A lista P deve continuar ordenada após a inserção de x.',
      html: `
<p>Implemente ${c('InsereOrdenado(P, x)')}: crie um nó com x e encaixe-o antes do primeiro valor maior ou igual a x. Se x entra no começo (ou a lista está vazia), P muda; senão, ache o nó R que fica <b>antes</b> do lugar e ligue o nó novo depois dele.</p>`,
      codigo: `
InsereOrdenado(P, x)
   { insira x mantendo a lista P em ordem crescente }
   Q ← P

L ← CriaLista(12, 20, 43, 73)
InsereOrdenado(L, 30)
escreva(L)
`,
      exige: ['InsereOrdenado(P, x)'],
      testes: [
        { nome: 'insere no meio', f: t => {
          t.def('L', t.lista([12, 20, 43, 73]));
          t.exec('InsereOrdenado(L, 30)');
          t.lst('L', [12, 20, 30, 43, 73], 'depois de InsereOrdenado(L, 30) com L = 12 → 20 → 43 → 73 → nil, L');
        } },
        { nome: 'insere no começo (menor que todos)', f: t => {
          t.def('L', t.lista([12, 20, 43]));
          t.exec('InsereOrdenado(L, 5)');
          t.lst('L', [5, 12, 20, 43], 'depois de InsereOrdenado(L, 5) com L = 12 → 20 → 43 → nil, L');
        } },
        { nome: 'insere no fim (maior que todos)', f: t => {
          t.def('L', t.lista([12, 20, 43]));
          t.exec('InsereOrdenado(L, 99)');
          t.lst('L', [12, 20, 43, 99], 'depois de InsereOrdenado(L, 99) com L = 12 → 20 → 43 → nil, L');
        } },
        { nome: 'lista vazia', f: t => {
          t.def('L', null);
          t.exec('InsereOrdenado(L, 7)');
          t.lst('L', [7], 'depois de InsereOrdenado(L, 7) com L = nil, L');
        } },
        { nome: 'valor que já está na lista', f: t => {
          t.def('L', t.lista([10, 20, 30]));
          t.exec('InsereOrdenado(L, 20)');
          t.lst('L', [10, 20, 20, 30], 'depois de InsereOrdenado(L, 20) com L = 10 → 20 → 30 → nil, L');
        } },
        { nome: 'monta uma lista do zero, um nó por inserção', f: t => {
          t.def('L', null);
          for (const v of [43, 12, 73, 20, 30]) {
            t.zera();
            t.exec(`InsereOrdenado(L, ${v})`);
            t.igual(t.novos(), 1, `número de novo(...) em InsereOrdenado(L, ${v})`);
          }
          t.lst('L', [12, 20, 30, 43, 73], 'começando com L = nil e inserindo 43, 12, 73, 20 e 30, L');
        } },
      ],
      dicas: [
        `Comece criando o nó (${c('novo(Q); Q^.info ← x')}). Depois separe dois casos: x entra no começo, quando ${c('(P = nil) OU (x <= P^.info)')}, ou entra depois de algum nó.`,
        `No segundo caso, pare R no nó <b>anterior</b> à posição: ${c('enquanto (R^.prox <> nil) E (R^.prox^.info < x)')}. Olhando ${c('R^.prox')}, você consegue ligar o nó novo sem perder o resto.`,
        `Para encaixar: primeiro ${c('Q^.prox ← R^.prox')}, depois ${c('R^.prox ← Q')}.`,
      ],
      solucao: INSORD,
    },
    {
      id: 'remove', pos: 52, tipo: 'exercicio', tit: 'Remover um elemento da lista',
      fonte: 'Slides 01 · p. 218', prova: true,
      enunciado: 'Faça uma função que remova um elemento x de uma lista ligada P, caso x esteja nesta lista. (Assuma que a lista ligada P não tenha elementos repetidos.)',
      html: `
<p>Implemente ${c('RemoveElemento(P, x)')}: se x estiver na lista, desligue o nó que o contém e devolva-o à memória com ${c('dispose')}; se não estiver, a lista fica igual. Remover o primeiro nó muda P; para remover os outros, você precisa parar no nó <b>anterior</b>.</p>`,
      codigo: `
RemoveElemento(P, x)
   { tire x da lista P (se estiver) e libere o nó com dispose }
   Q ← P

L ← CriaLista(12, 20, 43, 73)
RemoveElemento(L, 43)
escreva(L)
`,
      exige: ['RemoveElemento(P, x)'],
      testes: [
        { nome: 'remove do meio', f: t => {
          t.def('L', t.lista([12, 20, 43, 73]));
          t.exec('RemoveElemento(L, 43)');
          t.lst('L', [12, 20, 73], 'depois de RemoveElemento(L, 43) com L = 12 → 20 → 43 → 73 → nil, L');
        } },
        { nome: 'remove o primeiro', f: t => {
          t.def('L', t.lista([12, 20, 43]));
          const n0 = t.nos('L');
          t.zera();
          t.exec('RemoveElemento(L, 12)');
          t.lst('L', [20, 43], 'depois de RemoveElemento(L, 12) com L = 12 → 20 → 43 → nil, L');
          t.igual(t.liberados(), 1, 'número de dispose em RemoveElemento(L, 12) (remover o primeiro também devolve o nó com dispose)');
          t.ok(n0[0].liberado, 'o nó liberado com dispose deveria ser o que tinha o 12');
        } },
        { nome: 'remove o último', f: t => {
          t.def('L', t.lista([12, 20, 43]));
          t.exec('RemoveElemento(L, 43)');
          t.lst('L', [12, 20], 'depois de RemoveElemento(L, 43) com L = 12 → 20 → 43 → nil, L');
        } },
        { nome: 'lista com um só nó', f: t => {
          t.def('L', t.lista([5]));
          t.zera();
          t.exec('RemoveElemento(L, 5)');
          t.lst('L', [], 'depois de RemoveElemento(L, 5) com L = 5 → nil, L');
          t.igual(t.liberados(), 1, 'número de dispose em RemoveElemento(L, 5) com L = 5 → nil');
        } },
        { nome: 'x não está na lista / lista vazia', f: t => {
          t.def('L', t.lista([12, 20]));
          t.zera();
          t.exec('RemoveElemento(L, 99)');
          t.lst('L', [12, 20], 'depois de RemoveElemento(L, 99) com L = 12 → 20 → nil (99 não está), L');
          t.igual(t.liberados(), 0, 'número de dispose quando x não está na lista');
          t.def('L', null);
          t.exec('RemoveElemento(L, 5)');
          t.lst('L', [], 'depois de RemoveElemento(L, 5) com L = nil, L');
        } },
        { nome: 'devolve o nó removido com dispose', f: t => {
          t.def('L', t.lista([1, 2, 3]));
          const n0 = t.nos('L');
          t.zera();
          t.exec('RemoveElemento(L, 2)');
          t.igual(t.liberados(), 1, 'número de dispose em RemoveElemento(L, 2)');
          t.ok(n0[1].liberado, 'o nó liberado com dispose deveria ser o que tinha o 2');
        } },
      ],
      dicas: [
        `Primeiro confira ${c('P <> nil')}. Se ${c('P^.info = x')}, guarde o nó em Q, faça ${c('P ← P^.prox')} e depois ${c('dispose(Q)')}.`,
        `Senão, ande com R enquanto ${c('(R^.prox <> nil) E (R^.prox^.info <> x)')}. Se o laço parar com ${c('R^.prox <> nil')}, o nó a remover é ${c('R^.prox')}.`,
        `Para desligar: ${c('Q ← R^.prox; R^.prox ← Q^.prox; dispose(Q)')}, nessa ordem (depois do dispose, ${c('Q^')} não pode mais ser lido).`,
      ],
      solucao: `
RemoveElemento(P, x);
   se P <> nil
   então  se P^.info = x
          então  Q ← P;
                 P ← P^.prox;
                 dispose(Q);
          senão  R ← P;
                 enquanto (R^.prox <> nil) E (R^.prox^.info <> x)
                 faça   R ← R^.prox;
                 se R^.prox <> nil
                 então  Q ← R^.prox;
                        R^.prox ← Q^.prox;
                        dispose(Q);
`,
    },
    {
      id: 'somalista', pos: 54, tipo: 'exercicio', tit: 'Soma recursiva de uma lista ligada',
      fonte: 'Slides 01 · p. 222', prova: true,
      enunciado: 'Faça uma função que receba uma lista ligada que armazena números inteiros e que calcule recursivamente a soma de todos os elementos desta lista ligada.',
      html: `
<p>Implemente a função recursiva ${c('SomaL(P)')}, que devolve a soma dos valores da lista, sem laço. Dois casos: a lista vazia soma 0; uma lista não vazia soma ${c('P^.info')} mais a soma do resto (${c('P^.prox')}).</p>`,
      codigo: `
SomaL(P)
   { devolva a soma dos elementos de P, recursivamente }
   SomaL ← 0

L ← CriaLista(12, 20, 43)
escreva(SomaL(L))
`,
      exige: ['SomaL(P)'],
      testes: [
        { nome: 'lista com 3 nós', f: t => { t.def('L', t.lista([12, 20, 43])); confere(t, 'SomaL(L)', 75, 'L = 12 → 20 → 43 → nil'); } },
        { nome: 'lista vazia', f: t => { t.def('L', null); confere(t, 'SomaL(L)', 0, 'L = nil'); } },
        { nome: 'lista com 1 nó', f: t => { t.def('L', t.lista([7])); confere(t, 'SomaL(L)', 7, 'L = 7 → nil'); } },
        { nome: 'com negativos', f: t => { t.def('L', t.lista([5, -8, 3, -2])); confere(t, 'SomaL(L)', -2, 'L = 5 → -8 → 3 → -2 → nil'); } },
        { nome: 'não estraga a lista', f: t => {
          t.def('L', t.lista([1, 2, 3]));
          const n0 = t.nos('L');
          t.val('SomaL(L)');
          intacta(t, 'L', [1, 2, 3], 'SomaL(L)', n0);
        } },
        { nome: 'é recursiva (sem laço)', f: t => {
          t.ok(chamaASiMesma(t, 'SomaL'), 'SomaL precisa ser recursiva (o enunciado pede): sem laço, faça SomaL ← P^.info + SomaL(P^.prox)');
        } },
      ],
      dicas: [
        `Caso base: ${c('se P = nil então SomaL ← 0')}.`,
        `Caso geral: ${c('SomaL ← P^.info + SomaL(P^.prox)')}. A chamada resolve o resto da lista; você só soma o primeiro valor.`,
      ],
      solucao: `
SomaL(P);
   se P = nil
   então  SomaL ← 0
   senão  SomaL ← P^.info + SomaL(P^.prox);
`,
    },
    {
      id: 'imprinvrec', pos: 56, tipo: 'exercicio', tit: 'Imprimir a lista ao contrário (recursivo)',
      fonte: 'Slides 01 · p. 225', prova: true,
      enunciado: 'Faça uma função que receba uma lista ligada e que escreva/imprima seus elementos na ordem inversa. (a) Escreva uma função iterativa. (b) Escreva uma função recursiva.',
      html: `
<p>Parte (b), a recursiva (é a mais curta, por isso vem primeiro). Implemente ${c('ImpInvRec(P)')}, que <b>escreve</b> os valores do último para o primeiro, com um ${c('escreva')} por valor, sem mudar a lista. A ideia: imprima o resto da lista ao contrário e só depois o primeiro.</p>`,
      codigo: `
ImpInvRec(P)
   { escreva os elementos de P do último para o primeiro }
   Q ← P

L ← CriaLista(12, 20, 43)
ImpInvRec(L)
`,
      exige: ['ImpInvRec(P)'],
      testes: [
        { nome: 'lista com 3 nós', f: t => { t.def('L', t.lista([12, 20, 43])); t.escreve('ImpInvRec(L)', '43 20 12'); } },
        { nome: 'lista com 1 nó', f: t => { t.def('L', t.lista([5])); t.escreve('ImpInvRec(L)', '5'); } },
        { nome: 'lista vazia não escreve nada', f: t => { t.def('L', null); t.escreve('ImpInvRec(L)', ''); } },
        { nome: 'lista com 6 nós', f: t => { t.def('L', t.lista([1, 2, 3, 4, 5, 6])); t.escreve('ImpInvRec(L)', '6 5 4 3 2 1'); } },
        { nome: 'não estraga a lista', f: t => {
          t.def('L', t.lista([1, 2, 3]));
          const n0 = t.nos('L');
          t.exec('ImpInvRec(L)');
          intacta(t, 'L', [1, 2, 3], 'ImpInvRec(L)', n0);
        } },
        { nome: 'é recursiva', f: t => {
          t.ok(chamaASiMesma(t, 'ImpInvRec'), 'ImpInvRec precisa ser recursiva: chame ImpInvRec(P^.prox) antes de escreva(P^.info)');
        } },
      ],
      dicas: [
        `Caso base: lista vazia, não escreve nada. Então todo o trabalho fica dentro de ${c('se P <> nil então ...')}.`,
        `Chame ${c('ImpInvRec(P^.prox)')} <b>antes</b> de ${c('escreva(P^.info)')}. Com a ordem trocada, você imprime a lista na ordem normal.`,
      ],
      solucao: `
ImpInvRec(P);
   se P <> nil
   então  ImpInvRec(P^.prox);
          escreva(P^.info);
`,
    },
    {
      id: 'imprinv', pos: 58, tipo: 'exercicio', tit: 'Imprimir a lista ao contrário (iterativo)',
      fonte: 'Slides 01 · p. 225', prova: true,
      enunciado: 'Faça uma função que receba uma lista ligada e que escreva/imprima seus elementos na ordem inversa. (a) Escreva uma função iterativa. (b) Escreva uma função recursiva.',
      bib: ['pilha'],
      html: `
<p>Parte (a): ${c('ImpInvIter(P)')}, sem recursão, escrevendo um valor por ${c('escreva')}. Uma solução iterativa simples usa uma pilha: percorra a lista empilhando os valores e depois desempilhe escrevendo. As operações ${c('InicializaPilha')}, ${c('Empilha')}, ${c('Desempilha')} e ${c('PilhaVazia')} já estão carregadas neste exercício (a pilha é vista em detalhe no Slides 02).</p>`,
      codigo: `
ImpInvIter(P)
   { sem recursão: empilhe os valores numa pilha S e depois desempilhe }
   Q ← P

L ← CriaLista(12, 20, 43)
ImpInvIter(L)
`,
      exige: ['ImpInvIter(P)'],
      testes: [
        { nome: 'lista com 3 nós', f: t => { t.def('L', t.lista([12, 20, 43])); t.escreve('ImpInvIter(L)', '43 20 12'); } },
        { nome: 'lista com 1 nó', f: t => { t.def('L', t.lista([5])); t.escreve('ImpInvIter(L)', '5'); } },
        { nome: 'lista vazia não escreve nada', f: t => { t.def('L', null); t.escreve('ImpInvIter(L)', ''); } },
        { nome: 'lista com 6 nós', f: t => { t.def('L', t.lista([1, 2, 3, 4, 5, 6])); t.escreve('ImpInvIter(L)', '6 5 4 3 2 1'); } },
        { nome: 'não estraga a lista', f: t => {
          t.def('L', t.lista([1, 2, 3]));
          const n0 = t.nos('L');
          t.exec('ImpInvIter(L)');
          intacta(t, 'L', [1, 2, 3], 'ImpInvIter(L)', n0);
        } },
        { nome: 'sem recursão', f: t => {
          t.ok(!chamaASiMesma(t, 'ImpInvIter'), 'ImpInvIter chama a si mesma: a parte (a) pede a versão iterativa (sem recursão), com uma pilha');
        } },
      ],
      dicas: [
        `Primeiro laço: ${c('InicializaPilha(S)')}, ${c('Q ← P')} e, enquanto ${c('Q <> nil')}, ${c('Empilha(S, Q^.info)')} e avance Q.`,
        `Segundo laço: enquanto ${c('NÃO PilhaVazia(S)')}, ${c('Desempilha(S, x)')} e ${c('escreva(x)')}. O último empilhado é o primeiro a sair, e é isso que inverte a ordem.`,
      ],
      solucao: `
ImpInvIter(P);
   InicializaPilha(S);
   Q ← P;
   enquanto Q <> nil faça
      Empilha(S, Q^.info);
      Q ← Q^.prox;
   enquanto NÃO PilhaVazia(S) faça
      Desempilha(S, x);
      escreva(x);
`,
    },
    {
      id: 'inverte', pos: 60, tipo: 'exercicio', tit: 'Inverter a lista criando uma nova',
      fonte: 'Slides 01 · p. 225', prova: true,
      enunciado: 'Faça uma função que receba uma lista ligada e que inverta seus elementos. (a) Criando uma nova lista ligada. (b) Transferindo os elementos da lista de entrada para a lista nova. A lista de entrada seria, então, esvaziada.',
      html: `
<p>Parte (a): a função ${c('InverteCopia(P)')} devolve um ponteiro para uma lista <b>nova</b> (nós criados com ${c('novo')}) com os valores de P em ordem inversa; P não muda. Truque: percorra P e insira cada valor no <b>começo</b> da lista nova.</p>`,
      codigo: `
InverteCopia(P)
   { devolva uma lista nova com os elementos de P em ordem inversa }
   InverteCopia ← nil

L ← CriaLista(12, 20, 43)
N ← InverteCopia(L)
escreva(N)
escreva(L)
`,
      exige: ['InverteCopia(P)'],
      testes: [
        { nome: 'inverte 12 → 20 → 43', f: t => {
          t.def('L', t.lista([12, 20, 43]));
          t.lst(t.val('InverteCopia(L)'), [43, 20, 12], 'com L = 12 → 20 → 43 → nil, a lista devolvida por InverteCopia(L)');
        } },
        { nome: 'L continua igual', f: t => {
          t.def('L', t.lista([1, 2, 3, 4]));
          const n0 = t.nos('L');
          t.val('InverteCopia(L)');
          intacta(t, 'L', [1, 2, 3, 4], 'InverteCopia(L)', n0);
        } },
        { nome: 'a lista devolvida é nova', f: t => {
          t.def('L', t.lista([1, 2, 3]));
          const n0 = t.nos('L');
          t.zera();
          const r = t.val('InverteCopia(L)');
          t.igual(t.novos(), 3, 'número de novo(...) em InverteCopia(L) com 3 nós');
          t.ok(t.nos(r).every(n => !n0.includes(n)), 'a lista devolvida usa nós de L: crie nós novos com novo e copie os valores');
        } },
        { nome: 'lista vazia', f: t => { t.def('L', null); confere(t, 'InverteCopia(L)', null, 'L = nil'); } },
        { nome: 'lista com 1 nó', f: t => {
          t.def('L', t.lista([5]));
          const r = t.val('InverteCopia(L)');
          t.lst(r, [5], 'com L = 5 → nil, a lista devolvida por InverteCopia(L)');
          t.ok(r !== t.get('L'), 'com um nó só, InverteCopia(L) devolveu o próprio nó de L em vez de um nó novo');
        } },
      ],
      dicas: [
        `Comece com ${c('N ← nil')} (a lista nova, vazia) e percorra P com Q.`,
        `Para cada nó de P: ${c('novo(R); R^.info ← Q^.info; R^.prox ← N; N ← R')}. Inserir sempre no começo inverte a ordem. No fim, ${c('InverteCopia ← N')}.`,
      ],
      solucao: `
InverteCopia(P);
   N ← nil;
   Q ← P;
   enquanto Q <> nil faça
      novo(R);
      R^.info ← Q^.info;
      R^.prox ← N;
      N ← R;
      Q ← Q^.prox;
   InverteCopia ← N;
`,
    },
    {
      id: 'invertetransf', pos: 62, tipo: 'exercicio', tit: 'Inverter a lista transferindo os nós',
      fonte: 'Slides 01 · p. 225', prova: true,
      enunciado: 'Faça uma função que receba uma lista ligada e que inverta seus elementos. (a) Criando uma nova lista ligada. (b) Transferindo os elementos da lista de entrada para a lista nova. A lista de entrada seria, então, esvaziada.',
      html: `
<p>Parte (b): ${c('InverteTransf(P)')} inverte religando os próprios nós, sem ${c('novo')} e sem ${c('dispose')}. Tire os nós do começo de P um por um (P vai se esvaziando) e coloque cada um no começo de uma lista Q; no fim, P passa a apontar para Q, a lista invertida.</p>`,
      codigo: `
InverteTransf(P)
   { inverta P religando os nós (sem novo e sem dispose) }
   Q ← P

L ← CriaLista(12, 20, 43)
InverteTransf(L)
escreva(L)
`,
      exige: ['InverteTransf(P)'],
      testes: [
        { nome: 'inverte 12 → 20 → 43 → 73', f: t => {
          t.def('L', t.lista([12, 20, 43, 73]));
          t.exec('InverteTransf(L)');
          t.lst('L', [73, 43, 20, 12], 'depois de InverteTransf(L) com L = 12 → 20 → 43 → 73 → nil, L');
        } },
        { nome: 'lista com 2 nós', f: t => {
          t.def('L', t.lista([1, 2]));
          t.exec('InverteTransf(L)');
          t.lst('L', [2, 1], 'depois de InverteTransf(L) com L = 1 → 2 → nil, L');
        } },
        { nome: 'lista com 1 nó', f: t => {
          t.def('L', t.lista([5]));
          t.exec('InverteTransf(L)');
          t.lst('L', [5], 'depois de InverteTransf(L) com L = 5 → nil, L');
        } },
        { nome: 'lista vazia', f: t => {
          t.def('L', null);
          t.exec('InverteTransf(L)');
          t.lst('L', [], 'depois de InverteTransf(L) com L = nil, L');
        } },
        { nome: 'usa os mesmos nós (sem novo nem dispose)', f: t => {
          t.def('L', t.lista([1, 2, 3]));
          const n0 = t.nos('L');
          t.zera();
          t.exec('InverteTransf(L)');
          t.igual(t.novos(), 0, 'número de novo(...) em InverteTransf');
          t.igual(t.liberados(), 0, 'número de dispose em InverteTransf');
          t.ok(mesmo(t.nos('L'), [...n0].reverse()), 'L deveria ser formada pelos mesmos nós de antes, na ordem inversa');
        } },
      ],
      dicas: [
        `Q é a lista invertida e começa em ${c('nil')}. A cada passo, tire o primeiro nó de P: ${c('R ← P; P ← P^.prox')}.`,
        `Ponha R no começo de Q: ${c('R^.prox ← Q; Q ← R')}. Avance P <b>antes</b> de mudar ${c('R^.prox')}, senão você perde o resto da lista.`,
        `Quando P ficar ${c('nil')}, todos os nós estão em Q: termine com ${c('P ← Q')}.`,
      ],
      solucao: `
InverteTransf(P);
   Q ← nil;
   enquanto P <> nil faça
      R ← P;
      P ← P^.prox;
      R^.prox ← Q;
      Q ← R;
   P ← Q;
`,
    },
    {
      id: 'ordenada', pos: 64, tipo: 'exercicio', tit: 'Verificar se a lista está ordenada',
      fonte: 'Slides 01 · p. 226', prova: true,
      enunciado: 'Faça uma função que receba uma lista ligada P e que devolva VERDADEIRO se P estiver ordenada em ordem crescente, e FALSO, caso contrário.',
      html: `
<p>Implemente ${c('Ordenada(P)')}, que devolve ${c('VERDADEIRO')} ou ${c('FALSO')} (escritos por extenso). Basta comparar cada nó com o seguinte. Vizinhos iguais são permitidos (${c('1 → 2 → 2 → 5')} está ordenada), e a lista vazia ou com um nó também conta como ordenada.</p>`,
      codigo: `
Ordenada(P)
   { VERDADEIRO se P está em ordem crescente, FALSO senão }
   Ordenada ← FALSO

L ← CriaLista(12, 20, 43)
escreva(Ordenada(L))
`,
      exige: ['Ordenada(P)'],
      testes: [
        { nome: 'lista ordenada', f: t => { t.def('L', t.lista([12, 20, 43, 73])); confere(t, 'Ordenada(L)', true, 'L = 12 → 20 → 43 → 73 → nil'); } },
        { nome: 'fora de ordem no fim e no começo', f: t => {
          t.def('L', t.lista([1, 2, 3, 5, 4]));
          confere(t, 'Ordenada(L)', false, 'L = 1 → 2 → 3 → 5 → 4 → nil');
          t.def('L', t.lista([2, 1, 3]));
          confere(t, 'Ordenada(L)', false, 'L = 2 → 1 → 3 → nil');
        } },
        { nome: 'valores repetidos vizinhos', f: t => { t.def('L', t.lista([1, 2, 2, 5])); confere(t, 'Ordenada(L)', true, 'L = 1 → 2 → 2 → 5 → nil'); } },
        { nome: 'lista vazia e lista com 1 nó', f: t => {
          t.def('L', null);
          confere(t, 'Ordenada(L)', true, 'L = nil');
          t.def('L', t.lista([7]));
          confere(t, 'Ordenada(L)', true, 'L = 7 → nil');
        } },
        { nome: 'não estraga a lista', f: t => {
          t.def('L', t.lista([1, 2, 3]));
          const n0 = t.nos('L');
          t.val('Ordenada(L)');
          intacta(t, 'L', [1, 2, 3], 'Ordenada(L)', n0);
        } },
      ],
      dicas: [
        `Comece com ${c('Ordenada ← VERDADEIRO')}. Se a lista não for vazia, ande com R enquanto houver próximo e ${c('R^.info <= R^.prox^.info')}.`,
        `Quando o laço para, veja o motivo: se ${c('R^.prox = nil')}, chegou ao fim sem achar problema; senão, achou um par fora de ordem e a resposta é ${c('FALSO')}.`,
      ],
      solucao: `
Ordenada(P);
   Ordenada ← VERDADEIRO;
   se P <> nil
   então  R ← P;
          enquanto (R^.prox <> nil) E (R^.info <= R^.prox^.info)
          faça   R ← R^.prox;
          se R^.prox <> nil
          então  Ordenada ← FALSO;
`,
    },
    {
      id: 'ordena', pos: 66, tipo: 'exercicio', tit: 'Ordenar uma lista com InsereOrdenado',
      fonte: 'Slides 01 · p. 226', prova: true,
      enunciado: 'Faça uma função que receba uma lista ligada arbitrária e que devolva esta lista em ordem crescente. (Dica: utilize a função InsereOrdenado, vista anteriormente.)',
      html: `
<p>Implemente ${c('OrdenaLista(P)')}: no fim, P deve apontar para uma lista com os mesmos valores em ordem crescente. Use o ${c('InsereOrdenado')} do slide, que já está no código inicial: tire os valores de P um a um e insira cada um numa lista N que começa vazia.</p>`,
      codigo: INSORD + `
OrdenaLista(P)
   { deixe P em ordem crescente usando InsereOrdenado }
   Q ← P

L ← CriaLista(43, 12, 73, 20)
OrdenaLista(L)
escreva(L)
`,
      exige: ['OrdenaLista(P)', 'InsereOrdenado(P, x)'],
      testes: [
        { nome: 'ordena 43 12 73 20', f: t => {
          t.def('L', t.lista([43, 12, 73, 20]));
          t.exec('OrdenaLista(L)');
          t.lst('L', [12, 20, 43, 73], 'depois de OrdenaLista(L) com L = 43 → 12 → 73 → 20 → nil, L');
        } },
        { nome: 'com valores repetidos', f: t => {
          t.def('L', t.lista([5, 1, 5, 3, 1]));
          t.exec('OrdenaLista(L)');
          t.lst('L', [1, 1, 3, 5, 5], 'depois de OrdenaLista(L) com L = 5 → 1 → 5 → 3 → 1 → nil, L');
        } },
        { nome: 'já ordenada e ao contrário', f: t => {
          t.def('L', t.lista([1, 2, 3]));
          t.exec('OrdenaLista(L)');
          t.lst('L', [1, 2, 3], 'depois de OrdenaLista(L) com L = 1 → 2 → 3 → nil, L');
          t.def('L', t.lista([4, 3, 2, 1]));
          t.exec('OrdenaLista(L)');
          t.lst('L', [1, 2, 3, 4], 'depois de OrdenaLista(L) com L = 4 → 3 → 2 → 1 → nil, L');
        } },
        { nome: 'lista vazia e lista com 1 nó', f: t => {
          t.def('L', null);
          t.exec('OrdenaLista(L)');
          t.lst('L', [], 'depois de OrdenaLista(L) com L = nil, L');
          t.def('L', t.lista([7]));
          t.exec('OrdenaLista(L)');
          t.lst('L', [7], 'depois de OrdenaLista(L) com L = 7 → nil, L');
        } },
      ],
      dicas: [
        `Comece com ${c('N ← nil')}. Enquanto ${c('P <> nil')}: guarde o primeiro nó em Q, avance P e chame ${c('InsereOrdenado(N, Q^.info)')}.`,
        `O nó Q não é mais usado depois disso: devolva-o com ${c('dispose(Q)')}. Quando P acabar, ${c('P ← N')}.`,
      ],
      solucao: INSORD + `
OrdenaLista(P);
   N ← nil;
   enquanto P <> nil faça
      Q ← P;
      P ← P^.prox;
      InsereOrdenado(N, Q^.info);
      dispose(Q);
   P ← N;
`,
    },
    {
      id: 'negativos', pos: 68, tipo: 'exercicio', tit: 'Remover todos os negativos',
      fonte: 'Slides 01 · p. 227', prova: true,
      enunciado: 'Faça uma função que receba uma lista ligada que armazena números inteiros e que remova desta lista todos os números negativos.',
      html: `
<p>Implemente ${c('RemoveNeg(P)')}: tire da lista todos os nós com valor menor que zero, liberando cada um com ${c('dispose')} (o zero fica). O começo pode ter vários negativos seguidos, e aí P muda. No resto, remova olhando sempre ${c('R^.prox')} e só avance R quando o próximo não for removido.</p>`,
      codigo: `
RemoveNeg(P)
   { remova de P todos os números negativos, com dispose }
   Q ← P

L ← CriaLista(5, -3, 8, -1, -7, 2)
RemoveNeg(L)
escreva(L)
`,
      exige: ['RemoveNeg(P)'],
      testes: [
        { nome: 'negativos no meio (inclusive seguidos)', f: t => {
          t.def('L', t.lista([5, -3, 8, -1, -7, 2]));
          t.exec('RemoveNeg(L)');
          t.lst('L', [5, 8, 2], 'depois de RemoveNeg(L) com L = 5 → -3 → 8 → -1 → -7 → 2 → nil, L');
        } },
        { nome: 'negativos no começo', f: t => {
          t.def('L', t.lista([-4, -2, 6, -1, 9]));
          t.zera();
          t.exec('RemoveNeg(L)');
          t.lst('L', [6, 9], 'depois de RemoveNeg(L) com L = -4 → -2 → 6 → -1 → 9 → nil, L');
          t.igual(t.liberados(), 3, 'número de dispose em RemoveNeg(L) com L = -4 → -2 → 6 → -1 → 9 → nil (os negativos do começo também são liberados)');
        } },
        { nome: 'negativo no fim', f: t => {
          t.def('L', t.lista([1, 2, -3]));
          t.exec('RemoveNeg(L)');
          t.lst('L', [1, 2], 'depois de RemoveNeg(L) com L = 1 → 2 → -3 → nil, L');
        } },
        { nome: 'só negativos e lista vazia', f: t => {
          t.def('L', t.lista([-1, -2, -3]));
          t.zera();
          t.exec('RemoveNeg(L)');
          t.lst('L', [], 'depois de RemoveNeg(L) com L = -1 → -2 → -3 → nil, L');
          t.igual(t.liberados(), 3, 'número de dispose em RemoveNeg(L) com L = -1 → -2 → -3 → nil');
          t.def('L', null);
          t.exec('RemoveNeg(L)');
          t.lst('L', [], 'depois de RemoveNeg(L) com L = nil, L');
        } },
        { nome: 'sem negativos (o zero fica)', f: t => {
          t.def('L', t.lista([0, 4, 7]));
          t.zera();
          t.exec('RemoveNeg(L)');
          t.lst('L', [0, 4, 7], 'depois de RemoveNeg(L) com L = 0 → 4 → 7 → nil, L');
          t.igual(t.liberados(), 0, 'número de dispose numa lista sem negativos');
        } },
        { nome: 'libera os nós removidos com dispose', f: t => {
          t.def('L', t.lista([5, -3, 8, -1, -7, 2]));
          t.zera();
          t.exec('RemoveNeg(L)');
          t.igual(t.liberados(), 3, 'número de dispose em RemoveNeg(L) com 3 negativos');
        } },
      ],
      dicas: [
        `Primeiro limpe o começo: ${c('enquanto (P <> nil) E (P^.info < 0)')}, tire o primeiro nó (${c('Q ← P; P ← P^.prox; dispose(Q)')}).`,
        `Depois, se sobrou lista, o primeiro nó com certeza fica. Ande com R a partir de P e examine ${c('R^.prox^.info')} enquanto ${c('R^.prox <> nil')}.`,
        `Se ${c('R^.prox')} é negativo, desligue-o (${c('Q ← R^.prox; R^.prox ← Q^.prox; dispose(Q)')}) e <b>não</b> avance R, porque o novo ${c('R^.prox')} também pode ser negativo; senão, ${c('R ← R^.prox')}.`,
      ],
      solucao: `
RemoveNeg(P);
   enquanto (P <> nil) E (P^.info < 0) faça
      Q ← P;
      P ← P^.prox;
      dispose(Q);
   se P <> nil
   então  R ← P;
          enquanto R^.prox <> nil faça
             se R^.prox^.info < 0
             então  Q ← R^.prox;
                    R^.prox ← Q^.prox;
                    dispose(Q);
             senão  R ← R^.prox;
`,
    },
    {
      id: 'pares', pos: 70, tipo: 'exercicio', tit: 'Pares antes dos ímpares',
      fonte: 'Slides 01 · p. 227', prova: true,
      enunciado: 'Faça uma função que receba uma lista ligada P que armazena números inteiros e que devolva uma outra lista ligada P2 que contenha os elementos de P de modo que todos os números pares de P antecedam todos os números ímpares de P na nova lista.',
      html: `
<p>Implemente a função ${c('ParesImpares(P)')}, que devolve uma lista <b>nova</b> P2 (nós criados com ${c('novo')}) com os valores de P, todos os pares antes de todos os ímpares; P não muda. A ordem dentro dos pares e dentro dos ímpares é livre: os testes só olham os valores e a separação.</p>`,
      codigo: `
ParesImpares(P)
   { devolva uma lista nova: primeiro os pares de P, depois os ímpares }
   ParesImpares ← nil

L ← CriaLista(3, 8, 5, 2, 7, 4)
P2 ← ParesImpares(L)
escreva(P2)
`,
      exige: ['ParesImpares(P)'],
      testes: (() => {
        const checa = (t, vals) => {
          t.def('L', t.lista(vals));
          const r = t.arr(t.val('ParesImpares(L)'));
          const ord = a => [...a].sort((x, y) => x - y);
          t.ok(mesmo(ord(r), ord(vals)), `com L = ${fmt(vals)}, ParesImpares(L) deveria devolver os mesmos valores de L (em outra ordem), mas devolveu ${fmt(r)}`);
          const i = r.findIndex(v => v % 2 !== 0);
          t.ok(i < 0 || r.slice(i).every(v => v % 2 !== 0), `com L = ${fmt(vals)}, os pares deveriam vir antes de todos os ímpares, mas ParesImpares(L) devolveu ${fmt(r)}`);
        };
        return [
          { nome: 'mistura de pares e ímpares (o zero é par)', f: t => checa(t, [3, 8, 5, 0, 7, 4]) },
          { nome: 'começa com par e termina com ímpar', f: t => checa(t, [2, 1, 4, 3]) },
          { nome: 'só pares e só ímpares', f: t => { checa(t, [2, 4, 6]); checa(t, [1, 3, 5]); } },
          { nome: 'com negativos', f: t => checa(t, [4, -3, 2, 5, -8]) },
          { nome: 'lista vazia', f: t => { t.def('L', null); confere(t, 'ParesImpares(L)', null, 'L = nil'); } },
          { nome: 'L não muda e P2 é uma lista nova', f: t => {
            t.def('L', t.lista([3, 8, 5, 2]));
            const n0 = t.nos('L');
            t.zera();
            const r = t.val('ParesImpares(L)');
            intacta(t, 'L', [3, 8, 5, 2], 'ParesImpares(L)', n0);
            t.igual(t.novos() - t.liberados(), 4, 'nós novos que sobram (novo menos dispose) em ParesImpares(L) com 4 nós');
            t.ok(t.nos(r).every(n => !n0.includes(n)), 'a lista devolvida usa nós de L: P2 deve ser outra lista, com nós novos');
          } },
        ];
      })(),
      dicas: [
        `Monte duas listas enquanto percorre P: uma só de pares e outra só de ímpares. Um número é par quando ${c('resto(x, 2) = 0')}. Não teste o ímpar com ${c('resto(x, 2) = 1')}: com negativos, ${c('resto(-3, 2)')} vale -1.`,
        `O jeito mais curto: para cada valor, crie um nó e insira no começo da lista certa. No fim, ache o último nó dos pares e ligue-o ao primeiro dos ímpares (cuidado se não houver nenhum par).`,
        `Para manter a ordem original, guarde também o fim de cada lista (${c('IniP')}/${c('FimP')} e ${c('IniI')}/${c('FimI')}) e insira no fim; a ligação final vira ${c('FimP^.prox ← IniI')}.`,
      ],
      solucao: `
ParesImpares(P);
   IniP ← nil;
   FimP ← nil;
   IniI ← nil;
   FimI ← nil;
   Q ← P;
   enquanto Q <> nil faça
      novo(N);
      N^.info ← Q^.info;
      N^.prox ← nil;
      se resto(Q^.info, 2) = 0
      então  se IniP = nil
             então  IniP ← N
             senão  FimP^.prox ← N;
             FimP ← N;
      senão  se IniI = nil
             então  IniI ← N
             senão  FimI^.prox ← N;
             FimI ← N;
      Q ← Q^.prox;
   se IniP = nil
   então  ParesImpares ← IniI
   senão  FimP^.prox ← IniI;
          ParesImpares ← IniP;
`,
    },
    {
      id: 'repetidos', pos: 72, tipo: 'exercicio', tit: 'Elementos repetidos',
      fonte: 'Slides 01 · p. 228', prova: true,
      enunciado: 'Faça uma função que receba uma lista ligada P e que verifique se esta lista contém elementos repetidos.',
      html: `
<p>Implemente ${c('Repetidos(P)')}, que devolve ${c('VERDADEIRO')} se algum valor aparece mais de uma vez em P e ${c('FALSO')} caso contrário. Compare cada nó com todos os que vêm <b>depois</b> dele: são dois laços, um dentro do outro.</p>`,
      codigo: `
Repetidos(P)
   { VERDADEIRO se algum valor aparece duas vezes em P }
   Repetidos ← FALSO

L ← CriaLista(12, 20, 43, 20)
escreva(Repetidos(L))
`,
      exige: ['Repetidos(P)'],
      testes: [
        { nome: 'com um valor repetido', f: t => { t.def('L', t.lista([12, 20, 43, 20])); confere(t, 'Repetidos(L)', true, 'L = 12 → 20 → 43 → 20 → nil'); } },
        { nome: 'repetido nas pontas e vizinhos', f: t => {
          t.def('L', t.lista([7, 1, 2, 3, 7]));
          confere(t, 'Repetidos(L)', true, 'L = 7 → 1 → 2 → 3 → 7 → nil');
          t.def('L', t.lista([1, 1]));
          confere(t, 'Repetidos(L)', true, 'L = 1 → 1 → nil');
        } },
        { nome: 'sem repetidos', f: t => { t.def('L', t.lista([12, 20, 43, 73])); confere(t, 'Repetidos(L)', false, 'L = 12 → 20 → 43 → 73 → nil'); } },
        { nome: 'lista vazia e lista com 1 nó', f: t => {
          t.def('L', null);
          confere(t, 'Repetidos(L)', false, 'L = nil');
          t.def('L', t.lista([5]));
          confere(t, 'Repetidos(L)', false, 'L = 5 → nil');
        } },
        { nome: 'não estraga a lista', f: t => {
          t.def('L', t.lista([1, 2, 1]));
          const n0 = t.nos('L');
          t.val('Repetidos(L)');
          intacta(t, 'L', [1, 2, 1], 'Repetidos(L)', n0);
        } },
      ],
      dicas: [
        `Laço de fora: R percorre a lista. Laço de dentro: S começa em ${c('R^.prox')} e vai até o fim, comparando ${c('S^.info')} com ${c('R^.info')}.`,
        `Comece com ${c('Repetidos ← FALSO')} e troque para ${c('VERDADEIRO')} quando achar um par igual. Começar S em ${c('R')} (e não em ${c('R^.prox')}) faria todo nó "repetir" com ele mesmo.`,
      ],
      solucao: `
Repetidos(P);
   Repetidos ← FALSO;
   R ← P;
   enquanto R <> nil faça
      S ← R^.prox;
      enquanto S <> nil faça
         se S^.info = R^.info
         então  Repetidos ← VERDADEIRO;
         S ← S^.prox;
      R ← R^.prox;
`,
    },
    {
      id: 'concat', pos: 74, tipo: 'exercicio', tit: 'Concatenar duas listas',
      fonte: 'Slides 01 · p. 228', prova: true,
      enunciado: 'Faça uma função que receba duas listas ligadas P1 e P2 e que realize a concatenação destas duas listas. (A lista ligada P2 deve ser concatenada no final da lista ligada P1.)',
      html: `
<p>Implemente ${c('Concatena(P1, P2)')}: ligue o último nó de P1 ao primeiro de P2, sem criar nós. O resultado fica em P1; se P1 estiver vazia, ela passa a ser a própria P2.</p>`,
      codigo: `
Concatena(P1, P2)
   { pendure a lista P2 no fim da lista P1 }
   Q ← P1

A ← CriaLista(1, 2, 3)
B ← CriaLista(4, 5)
Concatena(A, B)
escreva(A)
`,
      exige: ['Concatena(P1, P2)'],
      testes: [
        { nome: 'duas listas com nós', f: t => {
          t.def('A', t.lista([1, 2, 3]));
          t.def('B', t.lista([4, 5]));
          t.exec('Concatena(A, B)');
          t.lst('A', [1, 2, 3, 4, 5], 'depois de Concatena(A, B) com A = 1 → 2 → 3 → nil e B = 4 → 5 → nil, A');
        } },
        { nome: 'P1 com um nó', f: t => {
          t.def('A', t.lista([9]));
          t.def('B', t.lista([8, 7]));
          t.exec('Concatena(A, B)');
          t.lst('A', [9, 8, 7], 'depois de Concatena(A, B) com A = 9 → nil e B = 8 → 7 → nil, A');
        } },
        { nome: 'P1 vazia', f: t => {
          t.def('A', null);
          t.def('B', t.lista([4, 5]));
          t.exec('Concatena(A, B)');
          t.lst('A', [4, 5], 'depois de Concatena(A, B) com A = nil e B = 4 → 5 → nil, A');
        } },
        { nome: 'P2 vazia e as duas vazias', f: t => {
          t.def('A', t.lista([1, 2]));
          t.def('B', null);
          t.exec('Concatena(A, B)');
          t.lst('A', [1, 2], 'depois de Concatena(A, B) com A = 1 → 2 → nil e B = nil, A');
          t.def('A', null);
          t.def('B', null);
          t.exec('Concatena(A, B)');
          t.lst('A', [], 'depois de Concatena(A, B) com A = nil e B = nil, A');
        } },
        { nome: 'liga os nós sem copiar', f: t => {
          t.def('A', t.lista([1, 2]));
          t.def('B', t.lista([3, 4]));
          const nb = t.nos('B');
          t.zera();
          t.exec('Concatena(A, B)');
          t.igual(t.novos(), 0, 'número de novo(...) em Concatena');
          t.ok(t.nos('A')[2] === nb[0], 'o último nó de A deveria apontar para o primeiro nó de B (R^.prox ← P2), sem copiar B');
        } },
      ],
      dicas: [
        `Trate primeiro o caso especial: ${c('se P1 = nil então P1 ← P2')}.`,
        `Senão, ande com R até o último nó de P1 (enquanto ${c('R^.prox <> nil')}) e faça ${c('R^.prox ← P2')}.`,
      ],
      solucao: `
Concatena(P1, P2);
   se P1 = nil
   então  P1 ← P2
   senão  R ← P1;
          enquanto R^.prox <> nil
          faça   R ← R^.prox;
          R^.prox ← P2;
`,
    },
    {
      id: 'merge', pos: 76, tipo: 'exercicio', tit: 'Intercalar listas ordenadas alocando P3',
      fonte: 'Slides 01 · p. 229', prova: true,
      enunciado: 'Faça uma função que receba duas listas ligadas P1 e P2 ordenadas em ordem crescente e que gere uma única lista ligada ordenada P3. (a) Sem destruir P1 e P2, alocando os novos elementos para P3. (b) Sem usar novo e dispose, somente transferindo os elementos de P1 e P2 para P3. Ao final, P1 e P2 serão duas listas vazias.',
      html: `
<p>Parte (a): ${c('IntercalaCopia(P1, P2, P3)')} monta em P3 uma lista nova e ordenada com todos os valores de P1 e P2, criando os nós com ${c('novo')}; P1 e P2 não mudam. Ande com um ponteiro em cada lista e copie sempre o menor dos dois valores para o fim de P3; quando uma lista acabar, copie o que sobrou da outra.</p>`,
      codigo: `
IntercalaCopia(P1, P2, P3)
   { P3 recebe uma lista nova com os valores de P1 e P2 em ordem crescente }
   P3 ← nil

A ← CriaLista(1, 4, 9)
B ← CriaLista(2, 3, 10, 12)
IntercalaCopia(A, B, C)
escreva(C)
`,
      exige: ['IntercalaCopia(P1, P2, P3)'],
      testes: (() => {
        const roda = (t, a, b, esp) => {
          t.def('A', t.lista(a));
          t.def('B', t.lista(b));
          t.def('C', t.lista([99]));
          t.exec('IntercalaCopia(A, B, C)');
          t.lst('C', esp, `depois de IntercalaCopia(A, B, C) com A = ${fmt(a)} e B = ${fmt(b)} (C começou valendo 99 → nil, sobra de antes: comece com P3 ← nil), C`);
        };
        return [
          { nome: 'intercala 1 4 9 com 2 3 10 12', f: t => roda(t, [1, 4, 9], [2, 3, 10, 12], [1, 2, 3, 4, 9, 10, 12]) },
          { nome: 'valores iguais nas duas listas', f: t => roda(t, [1, 3, 5], [1, 3, 6], [1, 1, 3, 3, 5, 6]) },
          { nome: 'uma lista vazia e as duas vazias', f: t => {
            roda(t, [], [2, 5], [2, 5]);
            roda(t, [2, 5], [], [2, 5]);
            roda(t, [], [], []);
          } },
          { nome: 'não mexe em P1 e P2', f: t => {
            t.def('A', t.lista([1, 4, 9]));
            t.def('B', t.lista([2, 3]));
            t.def('C', null);
            const na = t.nos('A'), nb = t.nos('B');
            t.exec('IntercalaCopia(A, B, C)');
            intacta(t, 'A', [1, 4, 9], 'IntercalaCopia(A, B, C)', na);
            intacta(t, 'B', [2, 3], 'IntercalaCopia(A, B, C)', nb);
          } },
          { nome: 'cria um nó novo para cada valor', f: t => {
            t.def('A', t.lista([1, 4]));
            t.def('B', t.lista([2, 3, 5]));
            t.def('C', null);
            const velhos = [...t.nos('A'), ...t.nos('B')];
            t.zera();
            t.exec('IntercalaCopia(A, B, C)');
            t.igual(t.novos() - t.liberados(), 5, 'nós novos que sobram (novo menos dispose) para intercalar 2 + 3 valores');
            t.ok(t.nos('C').every(n => !velhos.includes(n)), 'C usa nós de A ou de B: na parte (a), copie os valores para nós novos');
          } },
        ];
      })(),
      dicas: [
        `Percorra com ${c('Q1 ← P1')} e ${c('Q2 ← P2')}. Para inserir no fim de P3 sem procurar o último toda vez, guarde um ponteiro F para o último nó de P3. Comece com ${c('P3 ← nil')}.`,
        `Enquanto ${c('(Q1 <> nil) E (Q2 <> nil)')}: copie o menor entre ${c('Q1^.info')} e ${c('Q2^.info')} e avance só aquele ponteiro. Depois, um laço para a sobra de Q1 e outro para a de Q2 (só um deles roda).`,
        `Um procedimento auxiliar evita repetir código: ${c('PoeNoFim(P3, F, x)')} cria o nó, liga-o depois de F (ou em P3, se vazia) e faz ${c('F ← N')}.`,
      ],
      solucao: `
PoeNoFim(P3, F, x);
   novo(N);
   N^.info ← x;
   N^.prox ← nil;
   se P3 = nil
   então  P3 ← N
   senão  F^.prox ← N;
   F ← N;

IntercalaCopia(P1, P2, P3);
   P3 ← nil;
   F ← nil;
   Q1 ← P1;
   Q2 ← P2;
   enquanto (Q1 <> nil) E (Q2 <> nil) faça
      se Q1^.info <= Q2^.info
      então  PoeNoFim(P3, F, Q1^.info);
             Q1 ← Q1^.prox;
      senão  PoeNoFim(P3, F, Q2^.info);
             Q2 ← Q2^.prox;
   enquanto Q1 <> nil faça
      PoeNoFim(P3, F, Q1^.info);
      Q1 ← Q1^.prox;
   enquanto Q2 <> nil faça
      PoeNoFim(P3, F, Q2^.info);
      Q2 ← Q2^.prox;
`,
    },
    {
      id: 'mergetransf', pos: 78, tipo: 'exercicio', tit: 'Intercalar listas ordenadas transferindo os nós',
      fonte: 'Slides 01 · p. 229', prova: true,
      enunciado: 'Faça uma função que receba duas listas ligadas P1 e P2 ordenadas em ordem crescente e que gere uma única lista ligada ordenada P3. (a) Sem destruir P1 e P2, alocando os novos elementos para P3. (b) Sem usar novo e dispose, somente transferindo os elementos de P1 e P2 para P3. Ao final, P1 e P2 serão duas listas vazias.',
      html: `
<p>Parte (b): ${c('Intercala(P1, P2, P3)')} faz o mesmo sem ${c('novo')} e sem ${c('dispose')}: os próprios nós de P1 e P2 são religados para formar P3, e no fim P1 e P2 valem ${c('nil')}. A cada passo, tire o primeiro nó da lista que tem o menor valor e pendure-o no fim de P3.</p>`,
      codigo: `
Intercala(P1, P2, P3)
   { transfira os nós de P1 e P2 para P3, em ordem; P1 e P2 terminam nil }
   P3 ← nil

A ← CriaLista(1, 4, 9)
B ← CriaLista(2, 3, 10, 12)
Intercala(A, B, C)
escreva(C)
escreva(A, B)
`,
      exige: ['Intercala(P1, P2, P3)'],
      testes: (() => {
        const roda = (t, a, b, esp) => {
          t.def('A', t.lista(a));
          t.def('B', t.lista(b));
          t.def('C', t.lista([99]));
          t.exec('Intercala(A, B, C)');
          const caso = `depois de Intercala(A, B, C) com A = ${fmt(a)} e B = ${fmt(b)}`;
          t.lst('C', esp, caso + ' (C começou valendo 99 → nil, sobra de antes: comece com P3 ← nil), C');
          t.ok(t.get('A') === null && t.get('B') === null, `${caso}, A e B deveriam ficar nil (as listas de entrada são esvaziadas)`);
        };
        return [
          { nome: 'intercala 1 4 9 com 2 3 10 12', f: t => roda(t, [1, 4, 9], [2, 3, 10, 12], [1, 2, 3, 4, 9, 10, 12]) },
          { nome: 'valores iguais e P2 acaba antes', f: t => roda(t, [1, 3, 5, 7, 9], [3, 4], [1, 3, 3, 4, 5, 7, 9]) },
          { nome: 'uma lista vazia', f: t => { roda(t, [], [2, 5], [2, 5]); roda(t, [2, 5], [], [2, 5]); } },
          { nome: 'as duas vazias', f: t => roda(t, [], [], []) },
          { nome: 'usa os mesmos nós (sem novo nem dispose)', f: t => {
            t.def('A', t.lista([1, 4]));
            t.def('B', t.lista([2, 3, 5]));
            t.def('C', null);
            const [a1, a4] = t.nos('A'), [b2, b3, b5] = t.nos('B');
            t.zera();
            t.exec('Intercala(A, B, C)');
            t.igual(t.novos(), 0, 'número de novo(...) em Intercala');
            t.igual(t.liberados(), 0, 'número de dispose em Intercala');
            t.ok(mesmo(t.nos('C'), [a1, b2, b3, a4, b5]), 'C deveria ser formada pelos próprios nós de A e B, religados em ordem');
          } },
        ];
      })(),
      dicas: [
        `Use F para o último nó de P3 (começando ${c('P3 ← nil; F ← nil')}). A cada passo: se ${c('P1^.info <= P2^.info')}, ${c('Q ← P1; P1 ← P1^.prox')}; senão, o mesmo com P2.`,
        `Pendure Q no fim: ${c('Q^.prox ← nil')}; se P3 está vazia, ${c('P3 ← Q')}, senão ${c('F^.prox ← Q')}; depois ${c('F ← Q')}.`,
        `Quando uma lista acaba, a sobra da outra já está ligada e em ordem: basta ${c('F^.prox ← sobra')} (ou ${c('P3 ← sobra')}, se P3 ainda está vazia). No fim, ${c('P1 ← nil; P2 ← nil')}.`,
      ],
      solucao: `
Intercala(P1, P2, P3);
   P3 ← nil;
   F ← nil;
   enquanto (P1 <> nil) E (P2 <> nil) faça
      se P1^.info <= P2^.info
      então  Q ← P1;
             P1 ← P1^.prox;
      senão  Q ← P2;
             P2 ← P2^.prox;
      Q^.prox ← nil;
      se P3 = nil
      então  P3 ← Q
      senão  F^.prox ← Q;
      F ← Q;
   se P1 <> nil
   então  R ← P1
   senão  R ← P2;
   se P3 = nil
   então  P3 ← R
   senão  F^.prox ← R;
   P1 ← nil;
   P2 ← nil;
`,
    },
  ],
});
})(typeof window !== 'undefined' ? window : globalThis);
