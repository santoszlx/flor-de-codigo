// Botões, painel de ajustes, atalhos de teclado e a dica de interação.

import { MAX_FLORES } from './config.js';
import { PALETAS } from './cores.js';

const $ = (id) => document.getElementById(id);

export function ligarControles(app) {
  const ajustes = $('ajustes'), abrirAjustes = $('abrir-ajustes'), pausar = $('pausar');

  const mostrarAjustes = (abrir = ajustes.hidden) => {
    ajustes.hidden = !abrir;
    abrirAjustes.setAttribute('aria-expanded', String(abrir));
  };
  const telaCheia = () => (document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen());

  $('recomecar').addEventListener('click', () => app.recomecar());
  pausar.addEventListener('click', () => app.alternarPausa());
  $('novo').addEventListener('click', () => app.novoArranjo());
  $('novo-ajustes').addEventListener('click', () => app.novoArranjo());
  abrirAjustes.addEventListener('click', () => mostrarAjustes());
  if (document.fullscreenEnabled) $('tela-cheia').addEventListener('click', telaCheia);
  else $('tela-cheia').hidden = true;

  // Uma bolinha por paleta.
  const cores = $('cores');
  for (const [chave, paleta] of Object.entries(PALETAS)) {
    const botao = document.createElement('button');
    botao.className = 'amostra';
    botao.type = 'button';
    botao.dataset.cor = chave;
    botao.style.setProperty('--cor', paleta.amostra);
    botao.setAttribute('aria-label', paleta.nome);
    botao.title = paleta.nome;
    botao.addEventListener('click', () => app.mudarCor(chave));
    cores.append(botao);
  }

  const flores = $('flores'), valor = $('flores-valor');
  flores.max = String(MAX_FLORES);
  flores.addEventListener('input', () => { valor.textContent = flores.value; });
  flores.addEventListener('change', () => app.mudarFlores(Number(flores.value)));

  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey) return;
    const tecla = e.key.toLowerCase();
    if (tecla === ' ') { e.preventDefault(); app.alternarPausa(); }
    else if (tecla === 'r') app.recomecar();
    else if (tecla === 'n') app.novoArranjo();
    else if (tecla === 'f' && document.fullscreenEnabled) telaCheia();
    else if (tecla === 'c') mostrarAjustes();
    else if (tecla === 'escape') mostrarAjustes(false);
  });

  // A dica some no primeiro toque ou depois de alguns segundos.
  const dica = $('dica');
  const esconderDica = () => dica.classList.add('some');
  setTimeout(esconderDica, 7000);
  app.canvas.addEventListener('pointerdown', esconderDica, { once: true });

  return {
    // Deixa os controles iguais ao estado atual do app.
    atualizar() {
      pausar.classList.toggle('pausado', app.pausado);
      pausar.setAttribute('aria-label', app.pausado ? 'Continuar (espaço)' : 'Pausar (espaço)');
      pausar.title = pausar.getAttribute('aria-label');
      for (const botao of cores.children) {
        botao.setAttribute('aria-pressed', String(botao.dataset.cor === app.estado.cor));
      }
      flores.value = String(app.estado.flores);
      valor.textContent = flores.value;
    },
  };
}
