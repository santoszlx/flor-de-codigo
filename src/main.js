// Liga tudo: estado do app, laço de animação, controles e endereço compartilhável.

import { FLORES_PADRAO, MAX_FLORES } from './config.js';
import { sementeNova } from './aleatorio.js';
import { gerarBuque } from './buque.js';
import { Cena } from './cena.js';
import { PALETAS } from './cores.js';
import { Interacao } from './interacao.js';
import { clamp } from './matematica.js';
import { PainelDeCodigo } from './painelCodigo.js';
import { ligarControles } from './ui.js';

// O endereço guarda cor, número de flores e semente: dá para compartilhar o arranjo.
function lerEndereco() {
  const p = new URLSearchParams(location.hash.slice(1));
  const flores = Number(p.get('flores'));
  const semente = p.has('semente') ? Number(p.get('semente')) : NaN;
  return {
    cor: PALETAS[p.get('cor')] ? p.get('cor') : 'rosa',
    flores: Number.isInteger(flores) && flores > 0 ? clamp(flores, 1, MAX_FLORES) : FLORES_PADRAO,
    semente: Number.isInteger(semente) && semente >= 0 ? semente : sementeNova(),
  };
}

class App {
  constructor() {
    this.estado = lerEndereco();
    this.t = 0;
    this.pausado = false;
    this.anterior = null;
    this.detalhe = 1;
    this.lentidao = 0; // tempo médio de desenho de um quadro, em ms
    this.canvas = document.getElementById('tela');
    this.cena = new Cena(this.canvas);
    this.painel = new PainelDeCodigo(document.getElementById('linhas'));
    this.interacao = new Interacao(this.canvas,
      (x, y) => this.cena.faiscas.soltar(x, y, this.cena.escala));
    this.controles = ligarControles(this);
    this.montar();
    new ResizeObserver(() => this.redimensionar()).observe(this.canvas);
    this.redimensionar();
    this.painel.carregar().catch((erro) => {
      document.getElementById('linhas').textContent = `// não deu para ler o código: ${erro.message}`;
    });
    requestAnimationFrame((ms) => this.quadro(ms));
  }

  montar() {
    const { semente, flores, cor } = this.estado;
    const buque = gerarBuque(semente, flores, this.detalhe);
    buque.pintar(PALETAS[cor]);
    this.cena.usarBuque(buque, PALETAS[cor], semente);
    this.guardar();
  }

  guardar() {
    const { cor, flores, semente } = this.estado;
    history.replaceState(null, '', `#${new URLSearchParams({ cor, flores, semente })}`);
    this.controles.atualizar();
  }

  recomecar() {
    this.t = 0;
    this.painel.reiniciar();
  }

  novoArranjo() {
    this.estado.semente = sementeNova();
    this.montar();
    this.recomecar();
  }

  mudarFlores(quantas) {
    this.estado.flores = quantas;
    this.montar();
    this.recomecar();
  }

  mudarCor(cor) {
    this.estado.cor = cor;
    this.cena.buque.pintar(PALETAS[cor]);
    this.cena.paleta = PALETAS[cor];
    this.guardar();
  }

  alternarPausa() {
    this.pausado = !this.pausado;
    this.controles.atualizar();
  }

  // Se o aparelho não dá conta, refaz o buquê com menos pontos (mesmo arranjo).
  ajustarQualidade(ms) {
    this.medidos = (this.medidos || 0) + 1;
    if (this.medidos < 45) return; // os primeiros quadros são lentos em qualquer aparelho
    this.lentidao = this.lentidao ? 0.95 * this.lentidao + 0.05 * ms : ms;
    if (this.lentidao > 40 && this.detalhe > 0.5) {
      this.detalhe = Math.max(0.5, this.detalhe * 0.8);
      this.lentidao = 0;
      this.medidos = 0;
      this.montar();
    }
  }

  redimensionar() {
    const caixa = this.canvas.getBoundingClientRect();
    const densidade = Math.min(window.devicePixelRatio || 1, 2);
    const largura = Math.round(caixa.width * densidade), altura = Math.round(caixa.height * densidade);
    if (largura > 0 && altura > 0) this.cena.redimensionar(largura, altura);
  }

  quadro(ms) {
    const agora = ms / 1000;
    const dt = this.anterior === null ? 0 : clamp(agora - this.anterior, 0, 0.05);
    this.anterior = agora;
    if (!this.pausado) this.t += dt;
    this.interacao.atualizar(dt, agora);
    const inicio = performance.now();
    this.cena.desenhar(this.t, this.interacao, agora, dt);
    this.ajustarQualidade(performance.now() - inicio);
    this.painel.atualizar(this.t);
    requestAnimationFrame((proximo) => this.quadro(proximo));
  }
}

window.app = new App();
