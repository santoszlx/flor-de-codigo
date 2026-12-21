import assert from 'node:assert/strict';
import { test } from 'node:test';

import { gerarBuque } from '../src/buque.js';
import { PALETAS } from '../src/cores.js';
import { Folha, Haste, Lirio, Nuvem } from '../src/geometria.js';

function lirio(extra = {}) {
  const flor = new Lirio({
    centro: [0, 0, 0], eixo: [0, 1, 0], comprimento: 2, giro: 0,
    surge: 0, abre: [1, 2], pinta: [1, 2], ...extra,
  });
  flor.pintar(PALETAS.rosa);
  return flor;
}

// Maior distância de um ponto ao eixo vertical.
function abertura(nuvem) {
  let maior = 0;
  for (let i = 0; i < nuvem.n; i++) {
    maior = Math.max(maior, Math.hypot(nuvem.dados[i * 12], nuvem.dados[i * 12 + 2]));
  }
  return maior;
}

test('a nuvem cresce sozinha quando enche', () => {
  const nuvem = new Nuvem(2);
  for (let i = 0; i < 10; i++) nuvem.ponto(i, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0);
  assert.equal(nuvem.n, 10);
  assert.equal(nuvem.dados[9 * 12], 9);
});

test('o lírio só aparece depois de surgir', () => {
  const nuvem = new Nuvem();
  lirio({ surge: 3 }).emitir(1, nuvem);
  assert.equal(nuvem.n, 0);
});

test('o botão fica fechado e a flor aberta se espalha', () => {
  const botao = new Nuvem(), aberta = new Nuvem();
  const flor = lirio();
  flor.emitir(0.9, botao);
  flor.emitir(5, aberta);
  assert.ok(botao.n > 1000 && aberta.n > 1000);
  assert.ok(abertura(botao) < abertura(aberta) * 0.6);
});

test('haste cresce de baixo para cima', () => {
  const haste = new Haste({ pontos: [[0, 0, 0], [0, 1, 0], [0, 2, 0], [0, 3, 0]], raio: 0.1, cresce: [0, 1] });
  const altura = (t) => {
    const nuvem = new Nuvem();
    haste.emitir(t, nuvem);
    let maior = -Infinity;
    for (let i = 0; i < nuvem.n; i++) maior = Math.max(maior, nuvem.dados[i * 12 + 1]);
    return maior;
  };
  assert.ok(altura(0.5) < altura(1));
  assert.ok(Math.abs(altura(1) - 3) < 0.15);
});

test('folha vazia antes de crescer', () => {
  const folha = new Folha({ base: [0, 0, 0], direcao: 0, elevacao: 1.2, queda: 1, comprimento: 2, largura: 0.2, cresce: [1, 2] });
  const antes = new Nuvem(), depois = new Nuvem();
  folha.emitir(0.5, antes);
  folha.emitir(2, depois);
  assert.equal(antes.n, 0);
  assert.ok(depois.n > 0);
});

test('o buquê respeita o número de flores e a semente', () => {
  for (const flores of [1, 3, 5]) assert.equal(gerarBuque(7, flores).lirios.length, flores);
  assert.equal(gerarBuque(7, 99).lirios.length, 5);
  const a = gerarBuque(11, 3).lirios.map((l) => l.centro);
  const b = gerarBuque(11, 3).lirios.map((l) => l.centro);
  assert.deepEqual(a, b);
});

test('menos detalhe gera menos pontos', () => {
  const contar = (detalhe) => {
    const buque = gerarBuque(5, 3, detalhe);
    buque.pintar(PALETAS.amarelo);
    const nuvem = new Nuvem();
    buque.emitir(10, nuvem);
    return nuvem.n;
  };
  assert.ok(contar(0.5) < contar(1) * 0.6);
});

test('limites do buquê aberto têm tamanho de verdade', () => {
  const buque = gerarBuque(3, 3);
  buque.pintar(PALETAS.rosa);
  const { min, max } = buque.limites();
  assert.ok(max[0] - min[0] > 3);
  assert.ok(max[1] - min[1] > 3);
});
