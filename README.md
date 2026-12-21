# Flor de Código

Um lírio desenhado com caracteres de texto que nasce, cresce e desabrocha no navegador. Ao lado (ou embaixo, no celular), o próprio código que desenha a flor vai aparecendo, digitado letra por letra.

**Abrir o app:** https://santoszlx.github.io/flor-de-codigo/

![O lírio aberto em caracteres, com o código sendo digitado ao lado](docs/tela.jpg)

## O que dá para fazer

- **Assistir:** o capim e a haste crescem, três botões brancos acendem, o contorno das pétalas é desenhado e a cor corre da base até a ponta. Depois a flor fica balançando.
- **Girar:** arraste com o mouse ou o dedo para ver a flor de outro ângulo. Quando você solta, ela volta devagar.
- **Tocar:** um clique ou toque solta uma onda de luz que empurra as pétalas e espalha faíscas. No computador, as pétalas também brilham perto do cursor.
- **Personalizar:** seis cores (rosa, branco, amarelo, laranja, lilás e vermelho), de 1 a 5 flores e um botão de novo arranjo, que sorteia outra composição.
- **Controles:** recomeçar, pausar e tela cheia.

| Tecla | Ação |
|---|---|
| Espaço | pausa ou continua |
| R | recomeça |
| N | novo arranjo |
| C | abre a personalização |
| F | tela cheia |

O endereço guarda a cor, o número de flores e a semente do arranjo, por exemplo `#cor=lilas&flores=4&semente=77`. Copiando o link, outra pessoa vê a mesma flor.

## Como funciona

Não há imagens nem modelos 3D prontos. A cada quadro, o JavaScript calcula tudo:

1. **Geometria** (`geometria.js`): cada pétala é uma superfície em (u, v) que vira centenas de pontos. O valor `bloom` leva a pétala da forma de botão, fechada em volta do eixo, até aberta, com a ponta virada para fora. Folhas, hastes e estames usam a mesma ideia.
2. **Arranjo** (`buque.js`): a partir de uma semente, sorteia onde ficam as flores, os cabinhos e as folhas, e quando cada um aparece.
3. **Cor** (`cores.js`): degradê da borda clara ao miolo escuro, nervura central, garganta esverdeada e pintas, em seis paletas.
4. **Projeção** (`cena.js`, `render.js`): os pontos giram, recebem luz e são projetados em perspectiva num z-buffer com 2 × 2 amostras por célula. Cada célula vira um caractere da rampa ` .,:;-=+*#%@`; quanto mais clara, mais cheio o caractere. Um desfoque por cima dá o brilho.
5. **Atmosfera** (`atmosfera.js`): véus de fumaça feitos de senoides, estrelas de quatro pontas e as faíscas do toque.
6. **Painel de código** (`trechos.js`, `painelCodigo.js`): o app lê os próprios arquivos, acha as funções pelo nome, guarda o número real de cada linha e digita tudo com realce de sintaxe.

Se o aparelho não consegue manter o ritmo, o app refaz o mesmo arranjo com menos pontos.

## Rodar no computador

Os módulos JavaScript não abrem direto do arquivo (`file://`), então é preciso um servidor local. Qualquer um serve, por exemplo:

```bash
python -m http.server 8731
```

Depois abra http://localhost:8731.

Os testes usam o executor do próprio Node (versão 22 ou mais nova):

```bash
npm test
```

## Estrutura

```
index.html          página e controles
estilo.css          layout (em pé ou lado a lado) e cores do código
src/
├── main.js         estado do app, laço de animação, endereço compartilhável
├── ui.js           botões, personalização e atalhos
├── interacao.js    arrastar para girar, toque com onda de luz
├── config.js       tempos da animação e limites
├── matematica.js   smoothstep, vetores, rotação, curvas de Bézier
├── aleatorio.js    números aleatórios com semente
├── cores.js        paletas e cor das pétalas e folhas
├── geometria.js    Folha, Haste e Lirio como nuvens de pontos
├── buque.js        arranjo sorteado a partir da semente
├── atmosfera.js    fumaça, estrelas e faíscas
├── render.js       câmera, z-buffer, caracteres e desfoque
├── cena.js         junta tudo em um quadro
├── trechos.js      acha funções no código, realce e tempo da digitação
└── painelCodigo.js mostra o código sendo digitado
tests/              testes com node:test
```

## Licença

MIT
