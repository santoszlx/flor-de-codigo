// Painel de código na página: digita os trechos sem parar, em ciclo.

import { DIGITACAO } from './config.js';
import { TRECHOS, agenda, montarLinhas, quantosAte } from './trechos.js';

const MAX_NA_TELA = 80;
const escapar = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function htmlDaLinha(linha, caracteres, comCursor) {
  let resto = caracteres, html = '';
  for (const p of linha.pedacos) {
    if (resto <= 0) break;
    const parte = p.texto.slice(0, resto);
    resto -= parte.length;
    html += `<span class="t-${p.tipo}">${escapar(parte)}</span>`;
  }
  if (comCursor) html += '<span class="cursor"></span>';
  return `<span class="n">${linha.numero}</span><span class="c" style="--recuo:${linha.recuo + 2}ch">${html}</span>`;
}

export class PainelDeCodigo {
  constructor(lista) {
    this.lista = lista;
    this.reiniciar();
  }

  async carregar() {
    const arquivos = [...new Set(TRECHOS.map((t) => t.arquivo))];
    const textos = await Promise.all(arquivos.map(async (arquivo) => {
      const resposta = await fetch(new URL(arquivo, import.meta.url));
      return resposta.text();
    }));
    this.linhas = montarLinhas(TRECHOS, Object.fromEntries(arquivos.map((a, i) => [a, textos[i]])));
    Object.assign(this, agenda(this.linhas, DIGITACAO));
  }

  reiniciar() {
    this.lista.replaceChildren();
    this.elementos = new Map();
    this.prontas = 0;
    this.ultimo = '';
  }

  // Mostra o que já foi digitado até o instante t.
  atualizar(t) {
    if (!this.linhas) return;
    const ciclo = Math.floor(t / this.duracao);
    const n = quantosAte(this.tempos, t - ciclo * this.duracao);
    const [linha, feitos] = n ? this.posicoes[n - 1] : [0, 0];
    const atual = ciclo * this.linhas.length + linha;
    const chave = `${atual}:${feitos}`;
    if (chave === this.ultimo) return;
    if (atual < this.prontas) this.reiniciar();
    this.ultimo = chave;
    for (; this.prontas < atual; this.prontas++) {
      const modelo = this.linhas[this.prontas % this.linhas.length];
      this.elemento(this.prontas, modelo).innerHTML = htmlDaLinha(modelo, modelo.tamanho, false);
    }
    const modelo = this.linhas[atual % this.linhas.length];
    this.elemento(atual, modelo).innerHTML = htmlDaLinha(modelo, feitos, true);
    for (const [indice, el] of this.elementos) {
      if (indice > atual - MAX_NA_TELA) break;
      el.remove();
      this.elementos.delete(indice);
    }
    this.lista.scrollTop = this.lista.scrollHeight;
    this.lista.classList.toggle('rolou', this.lista.scrollTop > 0);
  }

  elemento(indice, modelo) {
    let el = this.elementos.get(indice);
    if (!el) {
      el = document.createElement('div');
      el.className = modelo.numero ? 'linha' : 'linha sem-numero';
      this.lista.append(el);
      this.elementos.set(indice, el);
    }
    return el;
  }
}
