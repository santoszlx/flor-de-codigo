import unittest

import numpy as np

from flor_de_codigo.config import Config
from flor_de_codigo.painel_codigo import (PACOTE, TRECHOS, PainelDeCodigo, agenda,
                                          extrair, montar_linhas, quebrar, realcar)


class TestTrechos(unittest.TestCase):
    def test_todos_os_trechos_existem(self):
        for trecho in TRECHOS:
            linhas = extrair(PACOTE / trecho.arquivo, trecho.nome, trecho.max_linhas)
            self.assertTrue(linhas[0][1].startswith("def "), trecho)

    def test_numeros_de_linha_sao_os_do_arquivo(self):
        arquivo = (PACOTE / "cores.py").read_text(encoding="utf-8").splitlines()
        for numero, texto in extrair(PACOTE / "cores.py", "cor_petala", 5):
            self.assertEqual(arquivo[numero - 1].strip(), texto.strip())

    def test_metodo_sai_sem_o_recuo_da_classe(self):
        numero, texto = extrair(PACOTE / "geometria.py", "Lirio.petala", 1)[0]
        self.assertTrue(texto.startswith("def petala("))

    def test_nome_inexistente(self):
        with self.assertRaises(ValueError):
            extrair(PACOTE / "cores.py", "nao_existe", 3)


class TestRealceEQuebra(unittest.TestCase):
    def test_realce_basico(self):
        chars, tipos = realcar("def f(x): return None  # fim")
        self.assertEqual(len(chars), len(tipos))
        self.assertEqual(tipos[0], "palavra")
        self.assertEqual(tipos[4], "definicao")
        self.assertEqual(tipos["".join(chars).index("None")], "constante")
        self.assertEqual(tipos[-1], "comentario")

    def test_quebra_respeita_a_largura(self):
        chars, tipos = realcar("    valor = funcao(primeiro, segundo, terceiro, quarto, quinto)")
        linhas = quebrar("10", chars, tipos, 30)
        self.assertGreater(len(linhas), 1)
        self.assertEqual(linhas[0].numero, "10")
        self.assertTrue(all(linha.numero == "" for linha in linhas[1:]))
        self.assertTrue(all(len(linha.chars) <= 30 for linha in linhas))

    def test_agenda_termina_no_fim(self):
        linhas = montar_linhas(TRECHOS[:2], PACOTE, 70)
        tempos, posicoes = agenda(linhas, 0.5, 10.0)
        self.assertTrue(np.all(np.diff(tempos) >= 0))
        self.assertAlmostEqual(tempos[-1], 10.0)
        self.assertEqual(len(tempos), len(posicoes))


class TestPainel(unittest.TestCase):
    def test_desenha_no_tamanho_certo_e_digita(self):
        config = Config().escalada(0.5)
        painel = PainelDeCodigo(config)
        inicio, fim = painel.desenhar(0.0), painel.desenhar(config.duracao)
        self.assertEqual(inicio.shape, (config.altura_codigo, config.largura, 3))
        self.assertGreater(fim.sum(), inicio.sum())
        linha, _ = painel.progresso(config.duracao)
        self.assertEqual(linha, len(painel.linhas) - 1)


if __name__ == "__main__":
    unittest.main()
