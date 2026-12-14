// analisador.test.ts — extração, heurísticas e medição do Laço.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  analisarArquivos,
  auditarPadrao,
  caractereAdversarial,
  desescaparString,
  entradasAdversariais,
  extensaoSuportada,
  extrairPadroes,
  lerGrupos,
  medirPadrao,
  riscoDePontos,
  traduzirParaJs,
} from "../src/analisador.ts";
import type { ArquivoFonte, PadraoAnalisado } from "../src/analisador.ts";
import { FONTES_EXEMPLO } from "../src/exemplo.ts";
import { gerarGrafico } from "../src/grafico.ts";

function fonte(nome: string, conteudo: string): ArquivoFonte {
  return { nome, conteudo };
}

function tipos(p: PadraoAnalisado): string[] {
  return p.achados.map((a) => a.tipo);
}

function auditarUm(nome: string, conteudo: string): PadraoAnalisado {
  const relatorio = analisarArquivos([fonte(nome, conteudo)], { medir: false });
  assert.equal(relatorio.padroes.length, 1, conteudo);
  return relatorio.padroes[0];
}

test("extensões suportadas", () => {
  for (const nome of ["a.ts", "a.js", "a.tsx", "a.py", "a.yaml", "a.toml", "a.ini", "a.json"]) {
    assert.equal(extensaoSuportada(nome), true, nome);
  }
  for (const nome of ["a.css", "a.md", "sem-extensao", "a.rs"]) {
    assert.equal(extensaoSuportada(nome), false, nome);
  }
});

test("extrai literal JS com linha, flags e contexto, ignorando divisão e comentários", () => {
  const conteudo = [
    "const metade = total / 2 / outra;",
    "// const falso = /nao-e-regex/;",
    "const texto = 'tambem /nao/ e';",
    "const CEP = /^\\d{5}-\\d{3}$/g;",
    "if (/^ok$/.test(resposta)) seguir();",
  ].join("\n");
  const padroes = extrairPadroes(fonte("a.ts", conteudo));
  assert.equal(padroes.length, 2);
  assert.equal(padroes[0].linha, 4);
  assert.equal(padroes[0].padrao, "^\\d{5}-\\d{3}$");
  assert.equal(padroes[0].flags, "g");
  assert.match(padroes[0].contexto, /const CEP/);
  assert.equal(padroes[1].padrao, "^ok$");
});

test("extrai new RegExp com string e flags", () => {
  const p = auditarUm("a.ts", 'const r = new RegExp("^\\\\d+$", "i");');
  assert.equal(p.origem, "RegExp");
  assert.equal(p.padrao, "^\\d+$");
  assert.equal(p.flags, "i");
  assert.equal(p.risco, "seguro");
});

test("extrai re.compile e re.search do Python com flags", () => {
  const conteudo = [
    "import re",
    'TELEFONE = re.compile(r"^\\(\\d{2}\\)$", re.IGNORECASE)',
    'achou = re.search(r"erro \\d+", linha)',
  ].join("\n");
  const padroes = extrairPadroes(fonte("a.py", conteudo));
  assert.equal(padroes.length, 2);
  assert.equal(padroes[0].origem, "re.compile");
  assert.equal(padroes[0].flags, "i");
  assert.equal(padroes[1].origem, "re.funcao");
});

test("extrai chave pattern de YAML e JSON", () => {
  const yaml = extrairPadroes(fonte("a.yaml", 'loja:\n  slug-pattern: "^[a-z-]+$"\n'));
  assert.equal(yaml.length, 1);
  assert.equal(yaml[0].origem, "config");
  assert.equal(yaml[0].linha, 2);
  const json = extrairPadroes(fonte("a.json", '{ "pattern": "^\\\\d+$" }'));
  assert.equal(json.length, 1);
  assert.equal(json[0].padrao, "^\\d+$");
});

test("desescaparString preserva escapes de regex e resolve os de string", () => {
  assert.equal(desescaparString("\\\\d+\\\\.com"), "\\d+\\.com");
  assert.equal(desescaparString("a\\nb"), "a\nb");
  assert.equal(desescaparString("\\x41\\u0042"), "AB");
});

test("lerGrupos distingue captura, nomeado, não-captura e lookahead", () => {
  const grupos = lerGrupos("^(a)(?:b)(?<nome>c)(?=d)(e)+$");
  assert.equal(grupos.length, 5);
  assert.deepEqual(
    grupos.map((g) => [g.captura, g.nome, g.lookahead, g.quantificador]),
    [
      [true, null, false, ""],
      [false, null, false, ""],
      [true, "nome", false, ""],
      [false, null, true, ""],
      [true, null, false, "+"],
    ],
  );
});

test("quantificador aninhado é crítico", () => {
  const p = auditarUm("a.ts", "const r = /^([a-z]+)+$/;");
  assert.ok(tipos(p).includes("quantificador-aninhado"));
  assert.equal(p.risco, "critico");
});

test("alternação sobreposta em grupo repetido é crítica", () => {
  const p = auditarUm("a.ts", 'const r = new RegExp("(a|aa)+$");');
  assert.ok(tipos(p).includes("alternacao-sobreposta"));
  assert.equal(p.risco, "critico");
  const seguro = auditarUm("a.ts", "const r = /^(?:sim|nao)+$/;");
  assert.ok(!tipos(seguro).includes("alternacao-sobreposta"));
});

test(".* repetido é alto e .* com fecho é médio", () => {
  const repetido = auditarUm("a.py", 'import re\nre.search(r".*erro.*", linha)');
  assert.ok(tipos(repetido).includes("guloso-repetido"));
  assert.equal(repetido.risco, "alto");
  const fecho = auditarUm("a.ts", "const r = /<div>.*<\\/div>/s;");
  assert.ok(tipos(fecho).includes("guloso-com-fecho"));
});

test("grupo de captura sem referência é baixo; com backreference, não", () => {
  const inutil = auditarUm("a.ts", "const r = /^(https?):\\/\\/(www\\.)?exemplo\\.com$/;");
  assert.ok(tipos(inutil).includes("grupo-captura-sem-referencia"));
  assert.equal(inutil.risco, "baixo");
  const usado = auditarUm("a.ts", "const r = /^(a+) \\1$/;");
  assert.ok(!tipos(usado).includes("grupo-captura-sem-referencia"));
});

test("backreference inexistente é alta", () => {
  const p = auditarUm("a.ts", "const r = /^(a) \\2$/;");
  assert.ok(tipos(p).includes("backreference-inexistente"));
});

test("validação sem âncora é média; ancorada e busca livre, não", () => {
  const cep = auditarUm("a.ts", "const validaCep = /\\d{5}-\\d{3}/;");
  assert.ok(tipos(cep).includes("validacao-sem-ancora"));
  assert.equal(cep.risco, "medio");
  const ancorado = auditarUm("a.ts", "const validaCep = /^\\d{5}-\\d{3}$/;");
  assert.ok(!tipos(ancorado).includes("validacao-sem-ancora"));
  const busca = auditarUm("a.py", 'import re\nre.search(r"\\d{5}-\\d{3}", texto)');
  assert.ok(!tipos(busca).includes("validacao-sem-ancora"));
});

test("precedência de alternação ^a|b$ é média", () => {
  const p = auditarUm("a.ts", "const r = /^sim|nao$/;");
  assert.ok(tipos(p).includes("precedencia-alternacao"));
  const agrupado = auditarUm("a.ts", "const r = /^(?:sim|nao)$/;");
  assert.ok(!tipos(agrupado).includes("precedencia-alternacao"));
});

test("classe redundante e duplicada são baixas", () => {
  const digitos = auditarUm("a.py", 'import re\nTOKEN = re.compile(r"^[0-9]{6}$")');
  assert.ok(tipos(digitos).includes("classe-redundante"));
  const duplicada = auditarUm("a.ts", "const r = /^[aab]+$/;");
  assert.ok(tipos(duplicada).includes("classe-duplicada"));
});

test("escape suspeito: ponto solto, \\. em classe e \\A no JS", () => {
  const ponto = auditarUm("a.ts", "const r = /^exemplo.com$/;");
  assert.ok(tipos(ponto).includes("escape-suspeito"));
  const classe = auditarUm("a.ts", "const r = /^[a\\.b]+$/;");
  assert.ok(tipos(classe).includes("escape-suspeito"));
  const ancora = auditarUm("a.ts", "const r = /\\Aabc/;");
  assert.ok(tipos(ancora).includes("escape-suspeito"));
});

test("lookahead quantificado e padrão inválido", () => {
  const look = auditarUm("a.ts", "const r = /^(?=abc)+.*$/;");
  assert.ok(tipos(look).includes("lookahead-quantificado"));
  const invalido = auditarUm("a.ts", 'const r = new RegExp("([a-z]+");');
  assert.ok(tipos(invalido).includes("padrao-invalido"));
});

test("padrão seguro de verdade não tem achado nenhum", () => {
  const p = auditarUm("a.ts", "const r = /^(?:[A-Z]{2})-\\d{4}$/;");
  assert.deepEqual(p.achados, []);
  assert.equal(p.risco, "seguro");
  assert.equal(p.pontos, 0);
});

test("riscoDePontos nas fronteiras", () => {
  assert.equal(riscoDePontos(0), "seguro");
  assert.equal(riscoDePontos(5), "baixo");
  assert.equal(riscoDePontos(15), "medio");
  assert.equal(riscoDePontos(30), "alto");
  assert.equal(riscoDePontos(45), "critico");
});

test("traduzirParaJs converte sintaxe do Python", () => {
  const t = traduzirParaJs("(?P<nome>\\d+)\\Z", "ix");
  assert.equal(t.padrao, "(?<nome>\\d+)$");
  assert.equal(t.flags, "i");
});

test("entradas adversariais repetem o caractere do padrão e falham no fim", () => {
  assert.equal(caractereAdversarial("^\\d+$"), "5");
  assert.equal(caractereAdversarial("^[a-z]+$"), "a");
  const entradas = entradasAdversariais("^[a-z]+$", [4, 8]);
  assert.deepEqual(entradas, [
    { tamanho: 4, texto: "aaaa!" },
    { tamanho: 8, texto: "aaaaaaaa!" },
  ]);
});

test("medição isolada: padrão seguro é linear, (a|aa)+ estoura o limite", () => {
  const seguro = medirPadrao("^(?:[A-Z]{2})-\\d{4}$", "", 1500);
  assert.equal(seguro.estourou, false);
  assert.equal(seguro.crescimento, "linear");
  assert.deepEqual(seguro.tamanhos, [16, 24, 32, 40]);

  const explosivo = medirPadrao("(a|aa)+$", "", 1500);
  assert.equal(explosivo.estourou, true);
  assert.equal(explosivo.crescimento, "explosivo");
  assert.ok(explosivo.tamanhos.length < 4);
});

test("medição de padrão inválido é inconclusiva, sem travar", () => {
  const m = medirPadrao("([a-z]+", "", 1500);
  assert.equal(m.estourou, false);
  assert.equal(m.crescimento, "inconclusivo");
});

test("demo: valores-âncora determinísticos do bordado de exemplo", () => {
  const relatorio = analisarArquivos(FONTES_EXEMPLO, { medir: false });
  assert.deepEqual(relatorio.totais, {
    arquivos: 3,
    padroes: 10,
    achados: 9,
    criticos: 2,
    altos: 1,
    medios: 1,
    baixos: 2,
    seguros: 4,
    estouraram: 0,
  });
  assert.equal(relatorio.nota, 41);
  assert.deepEqual(relatorio.porTipo, {
    "quantificador-aninhado": 1,
    "grupo-captura-sem-referencia": 3,
    "escape-suspeito": 1,
    "validacao-sem-ancora": 1,
    "alternacao-sobreposta": 1,
    "classe-redundante": 1,
    "guloso-repetido": 1,
  });
  const email = relatorio.padroes[0];
  assert.equal(email.arquivo, "cadastro.ts");
  assert.equal(email.linha, 2);
  assert.equal(email.risco, "critico");
  assert.equal(email.pontos, 55);
});

test("exemplo embutido é byte a byte igual aos arquivos de exemplo/", () => {
  for (const fonteExemplo of FONTES_EXEMPLO) {
    const doDisco = readFileSync(
      new URL(`../exemplo/${fonteExemplo.nome}`, import.meta.url),
      "utf-8",
    );
    assert.equal(fonteExemplo.conteudo, doDisco, fonteExemplo.nome);
  }
});

test("grafico.svg é determinístico e igual ao arquivo em assets/", () => {
  const gerado = gerarGrafico();
  assert.equal(gerado, gerarGrafico());
  assert.ok(gerado.endsWith("\n"));
  const doDisco = readFileSync(
    new URL("../assets/grafico.svg", import.meta.url),
    "utf-8",
  );
  assert.equal(gerado, doDisco);
  assert.match(gerado, /nota 41\/100/);
  assert.match(gerado, /10 padrões · 9 achados/);
});

test("auditarPadrao devolve sugestão para cada achado", () => {
  const padroes = extrairPadroes(FONTES_EXEMPLO[0]);
  for (const p of padroes) {
    for (const achado of auditarPadrao(p)) {
      assert.ok(achado.sugestao.length > 10, achado.tipo);
      assert.ok(achado.mensagem.length > 10, achado.tipo);
    }
  }
});
