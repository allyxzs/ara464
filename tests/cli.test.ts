// cli.test.ts — comandos do bin/ara464 via processo filho.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = fileURLToPath(new URL("..", import.meta.url));
const BIN = join(RAIZ, "bin", "ara464");

function rodar(...args: string[]) {
  return spawnSync(BIN, args, { encoding: "utf-8", timeout: 60_000 });
}

test("--version e help", () => {
  const versao = rodar("--version");
  assert.equal(versao.status, 0);
  assert.match(versao.stdout, /ara464-laco 1\.0\.0/);
  for (const args of [["help"], ["--help"], []]) {
    const ajuda = rodar(...args);
    assert.equal(ajuda.status, 0, args.join(" "));
    assert.match(ajuda.stdout, /Nenhum laço aperta o processo/);
    assert.match(ajuda.stdout, /scan <pasta>/);
  }
});

test("demo sai 0 com as âncoras do exemplo", () => {
  const demo = rodar("demo");
  assert.equal(demo.status, 0, demo.stderr);
  assert.match(demo.stdout, /nota 41\/100 · 10 padrões em 3 arquivos · 9 achados/);
  assert.match(demo.stdout, /\[CRÍTICO\] cadastro\.ts:2/);
  assert.match(demo.stdout, /quantificador-aninhado/);
  assert.match(demo.stdout, /validacao-sem-ancora/);
});

test("demo --json é JSON válido com totais", () => {
  const demo = rodar("demo", "--json", "--sem-medicao");
  assert.equal(demo.status, 0, demo.stderr);
  const relatorio = JSON.parse(demo.stdout);
  assert.equal(relatorio.nota, 41);
  assert.equal(relatorio.totais.padroes, 10);
  assert.equal(relatorio.totais.criticos, 2);
});

test("scan da pasta exemplo sai 1 (nota abaixo de 70)", () => {
  const scan = rodar("scan", join(RAIZ, "exemplo"), "--sem-medicao");
  assert.equal(scan.status, 1, scan.stdout + scan.stderr);
  assert.match(scan.stdout, /10 padrões/);
});

test("scan de arquivo seguro sai 0; caminho ilegível sai 2", () => {
  const dir = mkdtempSync(join(tmpdir(), "ara464-cli-"));
  try {
    const arquivo = join(dir, "seguro.ts");
    writeFileSync(arquivo, "const CODIGO = /^(?:[A-Z]{2})-\\d{4}$/;\n");
    const scan = rodar("scan", arquivo, "--sem-medicao");
    assert.equal(scan.status, 0, scan.stdout + scan.stderr);
    assert.match(scan.stdout, /nota 100\/100/);

    const ilegivel = rodar("scan", join(dir, "nao-existe"));
    assert.equal(ilegivel.status, 2);
    assert.match(ilegivel.stderr, /não consegui ler/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("scan sem pasta e comando desconhecido saem 2", () => {
  assert.equal(rodar("scan").status, 2);
  const desconhecido = rodar("bordar");
  assert.equal(desconhecido.status, 2);
  assert.match(desconhecido.stderr, /comando desconhecido/);
});

test("grafico imprime o SVG determinístico com newline final", () => {
  const grafico = rodar("grafico");
  assert.equal(grafico.status, 0, grafico.stderr);
  assert.match(grafico.stdout, /^<svg /);
  assert.ok(grafico.stdout.endsWith("</svg>\n"));
  assert.match(grafico.stdout, /ARA 464 · Laço/);
});
