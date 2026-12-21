import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { TRECHOS, agenda, extrair, montarLinhas, quantosAte, realcar } from '../src/trechos.js';

const fonte = (arquivo) => readFileSync(new URL(`../src/${arquivo}`, import.meta.url), 'utf8');

test('todos os trechos existem e começam na definição', () => {
  for (const trecho of TRECHOS) {
    const linhas = extrair(fonte(trecho.arquivo), trecho.nome, trecho.linhas);
    const nome = trecho.nome.split('.').at(-1);
    assert.match(linhas[0].texto, new RegExp(`^(export )?(function )?${nome}\\(`), trecho.nome);
  }
});

test('os números de linha são os do arquivo', () => {
  const texto = fonte('cores.js').split(/\r?\n/);
  for (const { numero, texto: linha } of extrair(fonte('cores.js'), 'corPetala', 6)) {
    assert.equal(texto[numero - 1].trim(), linha.trim());
  }
});

test('método sai sem o recuo da classe e termina na chave certa', () => {
  const linhas = extrair(fonte('geometria.js'), 'Haste.ponto', 50);
  assert.equal(linhas[0].texto, 'ponto(s) {');
  assert.equal(linhas.at(-1).texto, '}');
  assert.equal(linhas.length, 3);
});

test('nome que não existe dá erro', () => {
  assert.throws(() => extrair(fonte('cores.js'), 'naoExiste', 3));
  assert.throws(() => extrair(fonte('cores.js'), 'Classe.metodo', 3));
});

test('realce separa palavras, números, textos e comentários', () => {
  const pedacos = realcar("  const x = this.f('a', 2); // fim");
  const tipo = (texto) => pedacos.find((p) => p.texto.includes(texto))?.tipo;
  assert.equal(tipo('const'), 'palavra');
  assert.equal(tipo('this'), 'this');
  assert.equal(tipo("'a'"), 'string');
  assert.equal(tipo('2'), 'numero');
  assert.equal(tipo('// fim'), 'comentario');
  assert.equal(pedacos.map((p) => p.texto).join(''), "  const x = this.f('a', 2); // fim");
  assert.equal(realcar('emitir(t, nuvem) {').find((p) => p.texto === 'emitir').tipo, 'definicao');
});

test('agenda é crescente e o recuo não gasta tempo', () => {
  const fontes = Object.fromEntries(TRECHOS.map((t) => [t.arquivo, fonte(t.arquivo)]));
  const linhas = montarLinhas(TRECHOS.slice(0, 2), fontes);
  const { tempos, posicoes, duracao } = agenda(linhas, 100);
  assert.equal(tempos.length, posicoes.length);
  assert.ok(tempos.every((x, i) => i === 0 || x >= tempos[i - 1]));
  assert.equal(tempos.at(-1), duracao);
  assert.equal(quantosAte(tempos, -1), 0);
  assert.equal(quantosAte(tempos, duracao + 1), tempos.length);
});
