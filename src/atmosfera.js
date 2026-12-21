// Fumaça que ondula atrás da flor, estrelinhas que piscam e faíscas do toque.

import { criarAleatorio } from './aleatorio.js';
import { TAU, smoothstep } from './matematica.js';

export class Fumaca {
  constructor(semente) {
    const sorte = criarAleatorio(semente + 11);
    const posicoes = [
      ...Array.from({ length: 5 }, () => sorte.entre(0.02, 0.3)),
      ...Array.from({ length: 5 }, () => sorte.entre(0.7, 0.98)),
      ...Array.from({ length: 2 }, () => sorte.entre(0.3, 0.7)),
    ];
    this.fios = posicoes.map((x0) => ({
      x0,
      amp: sorte.entre(0.03, 0.08),   // quanto ondula para os lados
      freq: sorte.entre(1.2, 2.6),    // quantas ondas cabem na altura
      vel: sorte.entre(0.35, 0.8),
      larg: sorte.entre(0.018, 0.045), // espessura do véu
      fase: sorte.entre(0, TAU),
      peso: sorte.entre(0.5, 1),
    }));
  }

  // Densidade (0 a 1) de cada célula de uma grade colunas x linhas.
  campo(t, colunas, linhas, saida) {
    saida.fill(0);
    const entrada = smoothstep(1.8, 3.8, t);
    if (entrada <= 0) return saida;
    for (const f of this.fios) {
      for (let y = 0; y < linhas; y++) {
        const Y = y / (linhas - 1), subida = TAU * f.freq * Y;
        const centro = f.x0 + f.amp * (Math.sin(subida + f.vel * t + f.fase)
          + 0.5 * Math.sin(2.3 * subida - 0.7 * f.vel * t));
        const pulso = f.peso * (0.55 + 0.45 * Math.sin(7 * Y - 0.9 * t + f.fase));
        const x0 = Math.max(0, Math.floor((centro - 4 * f.larg) * (colunas - 1)));
        const x1 = Math.min(colunas - 1, Math.ceil((centro + 4 * f.larg) * (colunas - 1)));
        for (let x = x0; x <= x1; x++) {
          const d = Math.abs(x / (colunas - 1) - centro);
          const veu = Math.exp(-((d / f.larg) ** 2));
          const borda = Math.exp(-(((d - f.larg) / (0.3 * f.larg)) ** 2));
          saida[y * colunas + x] += pulso * (0.45 * veu + 0.55 * borda);
        }
      }
    }
    for (let i = 0; i < saida.length; i++) saida[i] = Math.min(1, 0.75 * saida[i]) ** 1.6 * entrada;
    return saida;
  }
}

let sprite = null;

// Estrela de quatro pontas desenhada uma vez e reaproveitada.
function spriteEstrela() {
  if (sprite) return sprite;
  const lado = 64, meio = lado / 2, tela = document.createElement('canvas');
  tela.width = tela.height = lado;
  const ctx = tela.getContext('2d');
  const img = ctx.createImageData(lado, lado);
  for (let y = 0; y < lado; y++) {
    for (let x = 0; x < lado; x++) {
      const dx = (x - meio + 0.5) / 4, dy = (y - meio + 0.5) / 4;
      const braco = (a, b) => Math.exp(-Math.abs(a) / 2.6) * Math.exp(-((b / 0.35) ** 2));
      const v = Math.min(1, braco(dx, dy) + braco(dy, dx) + Math.exp(-(dx * dx + dy * dy) / 0.8));
      const o = (y * lado + x) * 4;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = 255;
      img.data[o + 3] = 255 * v;
    }
  }
  ctx.putImageData(img, 0, 0);
  sprite = tela;
  return sprite;
}

export class Estrelas {
  constructor(semente, quantidade = 24) {
    const sorte = criarAleatorio(semente + 23);
    this.lista = Array.from({ length: quantidade }, () => ({
      x: sorte.entre(0.04, 0.96), y: sorte.entre(0.04, 0.9),
      surge: sorte.entre(4.8, 8), periodo: sorte.entre(1.1, 2.8),
      fase: sorte.entre(0, TAU), tamanho: sorte.entre(5, 13),
    }));
  }

  desenhar(ctx, t, largura, altura, escala) {
    const imagem = spriteEstrela();
    for (const e of this.lista) {
      const pisca = (0.5 + 0.5 * Math.sin((TAU * t) / e.periodo + e.fase)) ** 3;
      const k = smoothstep(e.surge, e.surge + 0.6, t) * pisca;
      if (k < 0.02) continue;
      const lado = e.tamanho * escala * 4;
      ctx.globalAlpha = Math.min(1, 1.4 * k);
      ctx.drawImage(imagem, e.x * largura - lado / 2, e.y * altura - lado / 2, lado, lado);
    }
    ctx.globalAlpha = 1;
  }
}

// Faíscas que saem do ponto tocado e se apagam em pouco mais de um segundo.
export class Faiscas {
  constructor() {
    this.lista = [];
  }

  soltar(x, y, escala) {
    for (let i = 0; i < 14; i++) {
      const angulo = Math.random() * TAU, velocidade = (80 + Math.random() * 220) * escala;
      this.lista.push({
        x, y, vx: Math.cos(angulo) * velocidade, vy: Math.sin(angulo) * velocidade,
        vida: 0, duracao: 0.8 + Math.random() * 0.7, tamanho: (6 + Math.random() * 10) * escala,
      });
    }
  }

  desenhar(ctx, dt) {
    const imagem = spriteEstrela();
    this.lista = this.lista.filter((f) => (f.vida += dt) < f.duracao);
    for (const f of this.lista) {
      const freio = Math.exp(-2.5 * dt);
      f.vx *= freio;
      f.vy = f.vy * freio + 40 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      const k = 1 - f.vida / f.duracao, lado = f.tamanho * (0.6 + 0.4 * k) * 3;
      ctx.globalAlpha = k * k;
      ctx.drawImage(imagem, f.x - lado / 2, f.y - lado / 2, lado, lado);
    }
    ctx.globalAlpha = 1;
  }
}
