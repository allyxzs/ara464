// exemplo.ts — o bordado de demonstração, determinístico.
// Os três arquivos também vivem em exemplo/ com o mesmo conteúdo byte a
// byte (um teste confere): e-mail catastrófico, CEP sem âncora, padrão
// seguro, grupo inútil, alternação sobreposta e .* repetido.

import type { ArquivoFonte } from "./analisador.ts";

export const FONTES_EXEMPLO: ArquivoFonte[] = [
  { nome: "cadastro.ts", conteudo: "// Cadastro da loja — validações herdadas de um tutorial antigo.\nconst EMAIL = /^([a-zA-Z0-9_\\.\\-])+\\@(([a-zA-Z0-9\\-])+\\.)+([a-zA-Z0-9]{2,4})+$/;\nconst validaCep = /\\d{5}-\\d{3}/;\nconst CODIGO_SEGURO = /^(?:[A-Z]{2})-\\d{4}$/;\nconst URL_LOJA = /^(https?):\\/\\/(www\\.)?([a-z0-9-]+)\\.(com|net|org)$/;\nconst BUSCA = new RegExp(\"(a|aa)+$\");\n\nexport function conferir(email: string, cep: string): boolean {\n  return EMAIL.test(email) && validaCep.test(cep);\n}\nexport { CODIGO_SEGURO, URL_LOJA, BUSCA };\n" },
  { nome: "validacao.py", conteudo: "\"\"\"Validações do balcão — metade caprichada, metade no susto.\"\"\"\nimport re\n\nTELEFONE = re.compile(r\"^\\(\\d{2}\\)\\s9\\d{4}-\\d{4}$\")\nNOME = re.compile(r\"^[A-Za-zÀ-ÿ ]+$\")\nTOKEN = re.compile(r\"^[0-9]{6}$\")\n\n\ndef procurar_erro(linha):\n    return re.search(r\".*erro.*\", linha)\n" },
  { nome: "config.yaml", conteudo: "# Regras da vitrine\nloja:\n  slug-pattern: \"^[a-z0-9-]+$\"\n  moeda: BRL\n" },
];
