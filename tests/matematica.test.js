import assert from 'node:assert/strict';
import { test } from 'node:test';

import { criarAleatorio } from '../src/aleatorio.js';
import {
  aplicar, bezier, integrarCurva, mix, multiplicar, normalizar, rotacao, smoothstep, spike,
} from '../src/matematica.js';

const perto = (a, b, erro = 1e-9) => assert.ok(Math.abs(a - b) < erro, `${a} != ${b}`);

test('smoothstep vai de 0 a 1 e aceita intervalo invertido', () => {
  assert.deepEqual([-1, 0, 0.5, 1, 2].map((x) => smoothstep(0, 1, x)), [0, 0, 0.5, 1, 1]);
  assert.equal(smoothstep(1, 0, 0), 1);
  assert.equal(smoothstep(1, 0, 1), 0);
});

test('mix, spike e normalizar', () => {
  assert.equal(mix(2, 4, 0.5), 3);
  perto(spike(0.5, 2), 0.25);
  assert.equal(spike(1.5, 8), 1);
  assert.deepEqual(normalizar([3, 4, 0]), [0.6, 0.8, 0]);
});

test('rotação de 90° em z leva x para y e é ortogonal', () => {
  const r = rotacao([0, 0, 1], Math.PI / 2);
  const v = aplicar(r, [1, 0, 0]);
  perto(v[0], 0);
  perto(v[1], 1);
  const identidade = multiplicar(r, rotacao([0, 0, 1], -Math.PI / 2));
  identidade.forEach((x, i) => perto(x, i % 4 === 0 ? 1 : 0));
});

test('bezier passa pelas pontas', () => {
  const p = [[0, 0, 0], [1, 2, 0], [2, 2, 0], [3, 0, 0]];
  assert.deepEqual(bezier(...p, 0), p[0]);
  assert.deepEqual(bezier(...p, 1), p[3]);
});

test('integrarCurva anda reto na direção do ângulo', () => {
  const r = new Float64Array(50), h = new Float64Array(50);
  integrarCurva(new Float64Array(50), 2, r, h);
  perto(r[49], 2);
  perto(h[49], 0);
  integrarCurva(new Float64Array(50).fill(Math.PI / 2), 2, r, h);
  perto(h[49], 2);
});

test('aleatório com a mesma semente repete a sequência', () => {
  const a = criarAleatorio(42), b = criarAleatorio(42), c = criarAleatorio(43);
  const sa = Array.from({ length: 5 }, a.proximo);
  assert.deepEqual(sa, Array.from({ length: 5 }, b.proximo));
  assert.notDeepEqual(sa, Array.from({ length: 5 }, c.proximo));
  assert.ok(sa.every((x) => x >= 0 && x < 1));
});
