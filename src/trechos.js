// Parte do painel de código que não depende da página: achar funções no
// código-fonte, separar as cores de cada pedaço e marcar quando cada letra aparece.

export const TRECHOS = [
  { arquivo: 'geometria.js', nome: 'Folha.emitir', linhas: 12 },
  { arquivo: 'geometria.js', nome: 'Lirio.emitir', linhas: 16 },
  { arquivo: 'cores.js', nome: 'corPetala', linhas: 14 },
  { arquivo: 'geometria.js', nome: 'Lirio.linhaDaPetala', linhas: 16 },
  { arquivo: 'atmosfera.js', nome: 'Fumaca.campo', linhas: 15 },
  { arquivo: 'cena.js', nome: 'Cena.desenhar', linhas: 16 },
  { arquivo: 'cena.js', nome: 'Cena.projetar', linhas: 16 },
  { arquivo: 'buque.js', nome: 'gerarBuque', linhas: 14 },
  { arquivo: 'interacao.js', nome: 'Interacao.soltar', linhas: 10 },
];

const PALAVRAS = new Set(('const let var function return for if else while do of in new class '
  + 'extends import export from break continue switch case default throw try catch finally '
  + 'typeof instanceof async await yield static').split(' '));
const CONSTANTES = new Set(['null', 'true', 'false', 'undefined', 'Infinity', 'NaN']);
const TOKEN = /(\/\/.*$)|('(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`)|(\b\d+\.?\d*(?:e[-+]?\d+)?\b|\.\d+\b)|([A-Za-z_$][\w$]*)|(\s+|.)/g;
const TIPOS = ['comentario', 'texto', 'numero', 'nome', 'outro'];

// Tira textos entre aspas e comentários, para contar chaves sem se enganar.
const soCodigo = (linha) => linha
  .replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g, '""')
  .replace(/\/\/.*$/, '');

// Índice da linha que fecha o bloco aberto na linha `inicio`.
function fimDoBloco(linhas, inicio) {
  let nivel = 0, abriu = false;
  for (let k = inicio; k < linhas.length; k++) {
    for (const c of soCodigo(linhas[k])) {
      if (c === '{') { nivel++; abriu = true; }
      if (c === '}') nivel--;
    }
    if (abriu && nivel <= 0) return k;
  }
  return linhas.length - 1;
}

const recuo = (linha) => linha.length - linha.trimStart().length;

// Acha uma função (ou "Classe.metodo") e devolve [{ numero, texto }] com o número real da linha.
export function extrair(fonte, nome, maxLinhas) {
  const linhas = fonte.split(/\r?\n/);
  const partes = nome.split('.');
  let inicio = 0, fim = linhas.length - 1;
  if (partes.length === 2) {
    const classe = new RegExp(`^\\s*(export\\s+)?class\\s+${partes[0]}\\b`);
    inicio = linhas.findIndex((l) => classe.test(l));
    if (inicio < 0) throw new Error(`não achei a classe ${partes[0]}`);
    fim = fimDoBloco(linhas, inicio);
  }
  const funcao = new RegExp(`^\\s*(export\\s+)?(async\\s+)?(function\\s+)?${partes.at(-1)}\\s*\\(`);
  const achada = linhas.findIndex((l, k) => k >= inicio && k <= fim && funcao.test(l));
  if (achada < 0) throw new Error(`não achei ${nome}`);
  const margem = recuo(linhas[achada]);
  return linhas.slice(achada, fimDoBloco(linhas, achada) + 1).slice(0, maxLinhas)
    .map((texto, k) => ({ numero: achada + k + 1, texto: texto.slice(Math.min(margem, recuo(texto))) }));
}

// Separa a linha em pedaços { texto, tipo } para colorir.
export function realcar(linha) {
  const pedacos = [];
  const definicao = /^\s*(?:async\s+)?([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{\s*$/.exec(linha);
  let anterior = '', primeiro = true;
  for (const m of linha.matchAll(TOKEN)) {
    let tipo = TIPOS[m.slice(1).findIndex((g) => g !== undefined)];
    const texto = m[0];
    if (tipo === 'nome') {
      if (PALAVRAS.has(texto)) tipo = 'palavra';
      else if (CONSTANTES.has(texto)) tipo = 'constante';
      else if (texto === 'this') tipo = 'this';
      else if (anterior === 'function' || anterior === 'class') tipo = 'definicao';
      else if (primeiro && definicao && definicao[1] === texto) tipo = 'definicao';
      else tipo = 'texto';
      anterior = texto;
      primeiro = false;
    } else if (tipo === 'outro') {
      tipo = 'texto';
      if (texto.trim()) { anterior = ''; primeiro = false; }
    } else {
      tipo = tipo === 'texto' ? 'string' : tipo;
      primeiro = false;
    }
    const ultimo = pedacos.at(-1);
    if (ultimo && ultimo.tipo === tipo) ultimo.texto += texto;
    else pedacos.push({ texto, tipo });
  }
  return pedacos;
}

// Todas as linhas do painel: cabeçalho com o arquivo, código e uma linha em branco.
export function montarLinhas(trechos, fontes) {
  const linhas = [];
  for (const trecho of trechos) {
    linhas.push({ numero: '', pedacos: realcar(`// ${trecho.arquivo}`), pausa: 6 });
    for (const { numero, texto } of extrair(fontes[trecho.arquivo], trecho.nome, trecho.linhas)) {
      linhas.push({ numero: String(numero), pedacos: realcar(texto), pausa: 2.5 });
    }
    linhas.push({ numero: '', pedacos: [], pausa: 12 });
  }
  return linhas.map((l) => {
    const texto = l.pedacos.map((p) => p.texto).join('');
    return { ...l, tamanho: texto.length, recuo: texto.length - texto.trimStart().length };
  });
}

// Quando cada caractere aparece, em segundos. O recuo entra de uma vez, como num editor.
export function agenda(linhas, porSegundo) {
  const tempos = [], posicoes = [];
  let relogio = 0;
  linhas.forEach((linha, i) => {
    const texto = linha.pedacos.map((p) => p.texto).join('');
    const espacos = texto.length - texto.trimStart().length;
    for (let j = 0; j < texto.length; j++) {
      if (j >= espacos) relogio += 1 / porSegundo;
      tempos.push(relogio);
      posicoes.push([i, j + 1]);
    }
    relogio += linha.pausa / porSegundo;
    tempos.push(relogio);
    posicoes.push([i + 1, 0]);
  });
  return { tempos, posicoes, duracao: relogio };
}

// Primeiro índice com tempos[i] > t (busca binária).
export function quantosAte(tempos, t) {
  let a = 0, b = tempos.length;
  while (a < b) {
    const m = (a + b) >> 1;
    if (tempos[m] <= t) a = m + 1;
    else b = m;
  }
  return a;
}
