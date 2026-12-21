// Mouse e toque: arrastar gira a flor; tocar solta uma onda de luz pelas pétalas.

import { clamp } from './matematica.js';

const LIMIAR_ARRASTO = 6; // pixels de movimento antes de virar arrasto

export class Interacao {
  constructor(elemento, aoTocar) {
    Object.assign(this, { elemento, aoTocar });
    this.giro = 0;
    this.inclinacao = 0;
    this.velocidade = [0, 0];
    this.ondas = [];
    this.cursor = { x: 0, y: 0, ativo: false };
    this.apertado = null;
    this.ultimoToque = -Infinity;
    elemento.addEventListener('pointerdown', (e) => this.apertar(e));
    elemento.addEventListener('pointermove', (e) => this.mover(e));
    elemento.addEventListener('pointerup', (e) => this.soltar(e));
    elemento.addEventListener('pointercancel', () => { this.apertado = null; });
    elemento.addEventListener('pointerleave', () => { this.cursor.ativo = false; });
  }

  // Posição do evento em pixels do canvas (já com a densidade da tela).
  posicao(e) {
    const caixa = this.elemento.getBoundingClientRect();
    const escala = this.elemento.width / caixa.width;
    return [(e.clientX - caixa.left) * escala, (e.clientY - caixa.top) * escala];
  }

  apertar(e) {
    this.elemento.setPointerCapture(e.pointerId);
    this.apertado = { inicio: this.posicao(e), ultimo: [e.clientX, e.clientY], arrastando: false };
    this.velocidade = [0, 0];
  }

  mover(e) {
    const [x, y] = this.posicao(e);
    this.cursor = { x, y, ativo: e.pointerType === 'mouse' };
    const a = this.apertado;
    if (!a) return;
    const dx = e.clientX - a.ultimo[0], dy = e.clientY - a.ultimo[1];
    if (!a.arrastando && Math.hypot(x - a.inicio[0], y - a.inicio[1]) < LIMIAR_ARRASTO) return;
    a.arrastando = true;
    a.ultimo = [e.clientX, e.clientY];
    this.velocidade = [dx * 0.008, dy * 0.004];
    this.girar(...this.velocidade);
  }

  soltar(e) {
    const a = this.apertado;
    this.apertado = null;
    this.ultimoToque = performance.now() / 1000;
    if (!a || a.arrastando) return;
    const [x, y] = this.posicao(e);
    this.ondas.push({ x, y, inicio: performance.now() / 1000 });
    this.aoTocar(x, y);
  }

  girar(dGiro, dInclinacao) {
    this.giro += dGiro;
    this.inclinacao = clamp(this.inclinacao + dInclinacao, -0.45, 0.45);
  }

  // Inércia depois de soltar e volta suave para a posição original.
  atualizar(dt, agora) {
    this.ondas = this.ondas.filter((o) => agora - o.inicio < 1.3);
    if (this.apertado) return;
    const freio = Math.exp(-4 * dt);
    this.velocidade = this.velocidade.map((v) => v * freio);
    this.girar(...this.velocidade);
    if (agora - this.ultimoToque > 1.5) {
      const volta = 1 - Math.exp(-0.9 * dt);
      this.giro -= this.giro * volta;
      this.inclinacao -= this.inclinacao * volta;
    }
  }
}
