/* Frank: lições e exercícios. Este arquivo define os auxiliares e os módulos 0 a 2.
   Os outros arquivos licoes-*.js acrescentam módulos com PseudoLicoes.modulo({...}). */
(function (raiz) {
'use strict';
const L = raiz.PseudoLicoes = raiz.PseudoLicoes || { modulos: [] };

const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
// tira as linhas vazias das pontas e a indentação comum (a indentação relativa continua)
function limpa(s) {
  if (s == null) return s;
  const linhas = String(s).replace(/\r/g, '').replace(/\t/g, '    ').split('\n');
  while (linhas.length && !linhas[0].trim()) linhas.shift();
  while (linhas.length && !linhas[linhas.length - 1].trim()) linhas.pop();
  if (!linhas.length) return '';
  const ind = Math.min(...linhas.filter(l => l.trim()).map(l => l.match(/^ */)[0].length));
  return linhas.map(l => l.slice(Math.min(ind, l.match(/^ */)[0].length)).replace(/\s+$/, '')).join('\n') + '\n';
}
L.esc = esc;
L.limpa = limpa;
// bloco de pseudocódigo dentro do html (ganha o botão "abrir no editor")
L.cod = (s, titulo) => `<pre class="cod"${titulo ? ` data-titulo="${esc(titulo)}"` : ''}>${esc(limpa(s).replace(/\n$/, ''))}</pre>`;
// bloco com um erro de propósito (mostrado em vermelho)
L.codErrado = (s, titulo) => `<pre class="cod errado"${titulo ? ` data-titulo="${esc(titulo)}"` : ''}>${esc(limpa(s).replace(/\n$/, ''))}</pre>`;
// código no meio do texto
L.c = s => `<code>${esc(s)}</code>`;
// registra um módulo (normaliza o código inicial e a solução)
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

const { cod, codErrado, c } = L;

/* =====================================================================
   MÓDULO 0: comece aqui
   ===================================================================== */
L.modulo({
  id: 'M0', ordem: 0, tit: 'Comece aqui',
  itens: [
    {
      id: 'amb', tipo: 'licao', tit: 'Como usar este ambiente',
      html: `
<p><b>Frank</b> é a linguagem do pseudocódigo dos slides do Prof. Franklin, e este é um ambiente para escrever e <b>executar</b> programas nela, do jeito que aparecem nos slides: ${c('←')}, ${c('se … então … senão')}, ${c('enquanto … faça')}, ${c('novo(Q)')}, ${c('Q^.prox')}, ${c('dispose(Q)')}. A ideia é a mesma do sgleam: você escreve no editor à direita, executa, vê o resultado e testa.</p>
<h3>Os botões</h3>
<ul>
  <li><b>▶ Executar</b> (Ctrl+Enter): roda o programa inteiro. O que for escrito com ${c('escreva')} aparece na aba <b>Saída</b>.</li>
  <li><b>⏭ Passo a passo</b> (F10): roda uma linha por vez. A linha atual fica destacada e a aba <b>Memória</b> desenha as variáveis, os nós e as setas dos ponteiros. É o melhor jeito de entender listas ligadas.</li>
  <li><b>✓ Testar</b> (Ctrl+Shift+Enter): nos exercícios, roda testes automáticos na sua função e mostra o que deu certo e o que falhou.</li>
</ul>
<p>Na aba Saída também há um <b>console</b>: depois de executar, digite uma expressão (por exemplo ${c('x + 1')} ou ${c('Busca(L, 20)')}) e aperte Enter para ver o valor.</p>
<h3>O primeiro programa</h3>
<p>Clique em <b>Abrir no editor</b> e depois em ▶ Executar. Em seguida, use o ⏭ Passo a passo e observe a aba Memória.</p>
${cod(`
{ Meu primeiro programa: comentários ficam entre chaves }
nome ← 'Estruturas de Dados'
escreva('Olá,', nome)
x ← 7
y ← 2
escreva(x + y, x div y, resto(x, y))
`)}
<h3>Digitando os símbolos</h3>
<p>Você não precisa achar o ${c('←')} no teclado: digite ${c('<-')} e o editor troca sozinho. Os botões acima do editor também inserem ${c('←')}, ${c('^')}, ${c('<>')}, ${c('nil')} e ${c('∅')}. A tecla Tab indenta 3 espaços, e o Enter já mantém o alinhamento do bloco.</p>
<h3>Como as lições estão organizadas</h3>
<p>Primeiro vêm os fundamentos (variáveis, ${c('se')}, laços, funções, vetores, recursão, registros e ponteiros). No meio deles aparecem os exercícios do fim dos slides, marcados com <span class="selo-prova">cai na prova</span>. Cada um traz o enunciado do professor, testes automáticos, dicas e uma solução comentada para conferir depois de tentar.</p>
<p>Seu código fica salvo neste navegador, separado por exercício.</p>`,
      codigo: `
{ Meu primeiro programa: comentários ficam entre chaves }
nome ← 'Estruturas de Dados'
escreva('Olá,', nome)
x ← 7
y ← 2
escreva(x + y, x div y, resto(x, y))
`,
    },
  ],
});

/* =====================================================================
   MÓDULO 2 (amostra inicial): ponteiros e listas ligadas
   ===================================================================== */
const TPNO = `
tipo TpNó = registro
               início
                  info : inteiro;
                  prox : ^TpNó;
               fim;
`;

L.modulo({
  id: 'M2', ordem: 2, tit: 'Ponteiros e listas ligadas',
  itens: [
    {
      id: 'ponteiros', pos: 10, tipo: 'licao', tit: 'Ponteiros, novo e dispose',
      fonte: 'Slides 01',
      html: `
<p>Uma <b>lista ligada</b> é feita de nós espalhados pela memória. Cada nó guarda um valor (${c('info')}) e um ponteiro para o próximo nó (${c('prox')}). Nos slides, o tipo do nó é declarado assim:</p>
${cod(TPNO)}
<p>${c('^TpNó')} quer dizer "ponteiro para um TpNó". Um ponteiro ou aponta para um nó ou vale ${c('nil')} (não aponta para nada).</p>
<h3>As quatro operações com ponteiros</h3>
<ul>
  <li>${c('novo(Q)')} cria um nó novo na memória e faz ${c('Q')} apontar para ele.</li>
  <li>${c('Q^')} é o nó apontado por Q. Então ${c('Q^.info')} é o campo info desse nó e ${c('Q^.prox')} é o ponteiro guardado nele.</li>
  <li>${c('P ← Q')} copia o <b>ponteiro</b>: P passa a apontar para o mesmo nó que Q. Nenhum nó é copiado.</li>
  <li>${c('dispose(Q)')} devolve o nó à memória livre. Depois disso, ${c('Q^')} não pode mais ser usado.</li>
</ul>
<p>Rode o exemplo abaixo no ⏭ Passo a passo e acompanhe a aba Memória: ela desenha cada nó como uma caixa ${c('[info | prox]')} e cada ponteiro como uma seta.</p>
${cod(TPNO + `
novo(P)
P^.info ← 43
P^.prox ← nil

novo(Q)
Q^.info ← 20
Q^.prox ← P      { o nó do 20 aponta para o nó do 43 }
P ← Q            { agora P é o começo da lista: 20 → 43 }

escreva(P)
escreva(P^.info, P^.prox^.info)
`)}
<h3>Erros comuns (o ambiente avisa)</h3>
<ul>
  <li>Usar ${c('Q^.info')} quando Q vale ${c('nil')}: não existe nó para ler.</li>
  <li>Esquecer o ${c('^')}: ${c('Q.info')} está errado, porque Q é um ponteiro, não um registro.</li>
  <li>Criar um nó com ${c('novo')} e não preencher o ${c('prox')}: ao percorrer a lista, o ${c('prox')} sem valor dá erro.</li>
  <li>Usar o nó depois do ${c('dispose')} (ponteiro pendente).</li>
</ul>
${codErrado(`
P ← nil
escreva(P^.info)   { erro: P é nil }
`)}
<p>Para não precisar montar toda lista à mão, o ambiente tem a função ${c('CriaLista(12, 20, 43)')}, que devolve um ponteiro para a lista ${c('12 → 20 → 43 → nil')}. Ela não é sintaxe do professor: é só um atalho para testar suas funções.</p>`,
      codigo: TPNO + `
novo(P)
P^.info ← 43
P^.prox ← nil

novo(Q)
Q^.info ← 20
Q^.prox ← P
P ← Q

escreva(P)
`,
    },
    {
      id: 'busca', pos: 40, tipo: 'exercicio', tit: 'Busca em lista ligada',
      fonte: 'Slides 01 · p. 212', prova: true,
      enunciado: 'Faça uma função que receba uma lista ligada P e um elemento x e que verifique se x está nesta lista. A função deve devolver um ponteiro para a variável dinâmica que contenha x, ou nil se x não estiver na lista P.',
      html: `
<p>Percorra a lista com um ponteiro auxiliar Q, começando em P, até achar x ou até a lista acabar. No fim, devolva Q: ele aponta para o nó com x ou vale ${c('nil')}.</p>
<p>Lembre que a função devolve o resultado atribuindo ao próprio nome: ${c('Busca ← Q')}.</p>`,
      codigo: `
Busca(P, x)
   { devolva um ponteiro para o nó que contém x, ou nil }
   Busca ← nil

L ← CriaLista(12, 20, 43, 73)
R ← Busca(L, 43)
escreva(R)
`,
      exige: ['Busca(P, x)'],
      testes: [
        { nome: 'acha um elemento do meio', f: t => {
          t.def('L', t.lista([12, 20, 43, 73]));
          const r = t.val('Busca(L, 43)');
          t.ok(r !== null, 'Busca(L, 43) devolveu nil, mas 43 está na lista 12 → 20 → 43 → 73');
          t.ok(t.nos('L')[2] === r, 'Busca(L, 43) deveria devolver o ponteiro para o nó que tem 43 (o terceiro nó)');
        } },
        { nome: 'acha o primeiro e o último', f: t => {
          t.def('L', t.lista([12, 20, 43, 73]));
          t.ok(t.val('Busca(L, 12)') === t.nos('L')[0], 'Busca(L, 12) deveria devolver o primeiro nó');
          t.ok(t.val('Busca(L, 73)') === t.nos('L')[3], 'Busca(L, 73) deveria devolver o último nó');
        } },
        { nome: 'devolve nil quando x não está', f: t => {
          t.def('L', t.lista([12, 20, 43]));
          t.vale('Busca(L, 99)', null);
        } },
        { nome: 'lista vazia', f: t => { t.def('L', null); t.vale('Busca(L, 5)', null); } },
        { nome: 'não estraga a lista', f: t => {
          t.def('L', t.lista([1, 2, 3]));
          t.val('Busca(L, 3)');
          t.lst('L', [1, 2, 3], 'depois da busca, L');
        } },
      ],
      dicas: [
        `Comece com ${c('Q ← P')} e avance com ${c('Q ← Q^.prox')}. Não ande com o próprio P: neste ambiente (como no professor) a variável passada para a função é a mesma do lado de fora.`,
        `A condição do laço tem duas partes: a lista não acabou ${c('(Q <> nil)')} e ainda não achou ${c('(Q^.info <> x)')}. A ordem importa: com Q = nil, o E para no primeiro teste e não lê ${c('Q^.info')}.`,
      ],
      solucao: `
Busca(P, x);
   Q ← P;
   enquanto (Q <> nil) E (Q^.info <> x)
   faça   Q ← Q^.prox;
   Busca ← Q;
`,
    },
  ],
});

})(typeof window !== 'undefined' ? window : globalThis);
