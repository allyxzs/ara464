"""Validações do balcão — metade caprichada, metade no susto."""
import re

TELEFONE = re.compile(r"^\(\d{2}\)\s9\d{4}-\d{4}$")
NOME = re.compile(r"^[A-Za-zÀ-ÿ ]+$")
TOKEN = re.compile(r"^[0-9]{6}$")


def procurar_erro(linha):
    return re.search(r".*erro.*", linha)
