// Monta o arranjo a partir de uma semente: hastes, folhas e lírios,
// com o momento em que cada parte aparece.

import { MAX_FLORES } from './config.js';
import { criarAleatorio } from './aleatorio.js';
import { Folha, Haste, Lirio, Nuvem } from './geometria.js';
import { TAU, clamp, escalar, normalizar, somar } from './matematica.js';

// Pontos de Bézier de um cabinho que sai da haste e termina na flor.
function pedunculo(inicio, centro, eixo, curva) {
  const e = normalizar(eixo);
  return [inicio, somar(inicio, curva), somar(centro, escalar(e, -0.9)), somar(centro, escalar(e, -0.05))];
}

export class Buque {
  constructor(partes, lirios) {
    this.partes = partes;
    this.lirios = lirios;
  }

  pintar(paleta) {
    for (const lirio of this.lirios) lirio.pintar(paleta);
  }

  emitir(t, nuvem) {
    for (const parte of this.partes) parte.emitir(t, nuvem);
  }

  // Caixa que contém as flores abertas, usada para enquadrar a câmera.
  limites() {
    const nuvem = new Nuvem();
    for (const lirio of this.lirios) lirio.emitir(60, nuvem);
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < nuvem.n; i++) {
      for (let q = 0; q < 3; q++) {
        const x = nuvem.dados[i * 12 + q];
        if (x < min[q]) min[q] = x;
        if (x > max[q]) max[q] = x;
      }
    }
    min[1] = Math.min(min[1], 0.4);
    return { min, max };
  }
}

// `detalhe` (0 a 1) diminui a quantidade de pontos em aparelhos mais lentos.
export function gerarBuque(semente, flores, detalhe = 1) {
  const sorte = criarAleatorio(semente);
  const quantas = clamp(Math.round(flores), 1, MAX_FLORES);
  const novaSemente = () => Math.floor(sorte.proximo() * 1e9);

  const principal = new Haste({
    pontos: [[0, -1.2, 0], [sorte.entre(0, 0.35), 2.2, 0.1],
      [sorte.entre(-0.45, 0), 4.8, 0], [sorte.entre(-0.3, 0.3), 7, 0.3]],
    raio: 0.09,
    cresce: [0.2, 2.5], detalhe,
  });
  const eixoTopo = [sorte.entre(-0.15, 0.15), 0.5, 0.86];
  const lirios = [new Lirio({
    centro: somar(principal.ponto(1), escalar(normalizar(eixoTopo), 0.05)),
    eixo: eixoTopo, comprimento: 2.9, giro: sorte.entre(0, TAU),
    surge: 2.1, abre: [3.6, 6.6], pinta: [4, 7], semente: novaSemente(), detalhe,
  })];
  const hastes = [principal];

  // As outras flores saem da haste principal, alternando os lados.
  const laterais = quantas - 1;
  const primeiroLado = sorte.proximo() < 0.5 ? -1 : 1;
  for (let i = 0; i < laterais; i++) {
    const lado = i % 2 === 0 ? primeiroLado : -primeiroLado;
    const s = 0.44 + (0.3 * (i + 0.5)) / laterais + sorte.entre(-0.03, 0.03);
    const botao = quantas >= 3 && i === laterais - 1;
    const inicio = principal.ponto(s);
    const longe = 1.5 + (1 - s) * 1.6 + sorte.entre(0, 0.4);
    const centro = [inicio[0] + lado * longe, inicio[1] + sorte.entre(0.6, 1.2), sorte.entre(0.3, 0.7)];
    const eixo = botao ? [lado * 0.55, 0.85, 0.1] : [lado * 0.78, sorte.entre(0.35, 0.6), 0.55];
    const brota = 0.2 + 2.3 * s - 0.4;
    hastes.push(new Haste({
      pontos: pedunculo(inicio, centro, eixo, [lado * 0.5, 0.55, 0.15]),
      raio: 0.06, cresce: [brota, brota + 1.1], detalhe,
    }));
    const abre = 4.1 + 0.45 * i;
    lirios.push(new Lirio({
      centro, eixo, comprimento: botao ? 2.3 : sorte.entre(2.3, 2.7), giro: sorte.entre(0, TAU),
      surge: brota + 0.8, abre: [abre, abre + 3], pinta: [abre + 0.4, abre + 3.3],
      abertura: botao ? 0.06 : 1, semente: novaSemente(), detalhe,
    }));
  }

  const capim = Array.from({ length: 9 }, (_, i) => new Folha({
    base: [sorte.entre(-0.25, 0.25), -1.2, sorte.entre(-0.25, 0.25)],
    direcao: (TAU * i) / 9 + sorte.entre(-0.3, 0.3),
    elevacao: sorte.entre(1.2, 1.45), queda: sorte.entre(0.6, 1.6),
    comprimento: sorte.entre(2.6, 4.4), largura: sorte.entre(0.13, 0.22),
    cresce: [0.05 + 0.13 * i, 1.4 + 0.13 * i], fase: sorte.entre(0, TAU), detalhe,
  }));
  const folhas = Array.from({ length: 8 }, (_, i) => {
    const s = 0.16 + 0.075 * i;
    return new Folha({
      base: principal.ponto(s), direcao: 2.4 * i + sorte.entre(0, 1),
      elevacao: sorte.entre(0.85, 1.15), queda: sorte.entre(1, 1.7),
      comprimento: sorte.entre(1.4, 2.3), largura: sorte.entre(0.15, 0.21),
      cresce: [0.3 + 2.2 * s, 1.5 + 2.2 * s], fase: sorte.entre(0, TAU), detalhe,
    });
  });

  return new Buque([...hastes, ...capim, ...folhas, ...lirios], lirios);
}
