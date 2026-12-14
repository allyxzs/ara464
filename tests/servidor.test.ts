// servidor.test.ts — API JSON do bastidor em 127.0.0.1, porta efêmera.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { criarServidor } from "../src/servidor.ts";

let servidor: Server;
let base: string;

before(async () => {
  servidor = criarServidor();
  await new Promise<void>((resolve) => servidor.listen(0, "127.0.0.1", resolve));
  const endereco = servidor.address() as AddressInfo;
  base = `http://127.0.0.1:${endereco.port}`;
});

after(async () => {
  await new Promise<void>((resolve, reject) =>
    servidor.close((erro) => (erro ? reject(erro) : resolve())),
  );
});

test("GET / entrega o bastidor de bordado", async () => {
  const resposta = await fetch(`${base}/`);
  assert.equal(resposta.status, 200);
  assert.match(resposta.headers.get("content-type") ?? "", /text\/html/);
  const html = await resposta.text();
  assert.match(html, /ARA 464 ·<\/span> Laço/);
  assert.match(html, /bastidor/);
  assert.match(html, /bilro/);
  assert.doesNotMatch(html, /https?:\/\/(?!127\.0\.0\.1)/);
});

test("GET /api/saude", async () => {
  const resposta = await fetch(`${base}/api/saude`);
  assert.equal(resposta.status, 200);
  const dados = await resposta.json();
  assert.equal(dados.ok, true);
  assert.equal(dados.servico, "ara464-laco");
  assert.equal(dados.local, true);
});

test("GET /api/demo traz as âncoras do exemplo", async () => {
  const resposta = await fetch(`${base}/api/demo`);
  assert.equal(resposta.status, 200);
  const relatorio = await resposta.json();
  assert.equal(relatorio.nota, 41);
  assert.equal(relatorio.totais.padroes, 10);
  assert.equal(relatorio.totais.achados, 9);
  assert.equal(relatorio.totais.criticos, 2);
  assert.equal(relatorio.totais.seguros, 4);
});

test("POST /api/scan audita o retalho colado", async () => {
  const resposta = await fetch(`${base}/api/scan`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      arquivos: [
        {
          nome: "retalho.ts",
          conteudo: "const validaCep = /\\d{5}-\\d{3}/;\nconst OK = /^(?:[A-Z]{2})-\\d{4}$/;",
        },
      ],
    }),
  });
  assert.equal(resposta.status, 200);
  const relatorio = await resposta.json();
  assert.equal(relatorio.totais.padroes, 2);
  assert.equal(relatorio.totais.medios, 1);
  assert.equal(relatorio.totais.seguros, 1);
  assert.equal(
    relatorio.padroes[0].achados[0].tipo,
    "validacao-sem-ancora",
  );
});

test("POST /api/scan com corpo inválido é 400", async () => {
  const naoJson = await fetch(`${base}/api/scan`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "isto não é json",
  });
  assert.equal(naoJson.status, 400);
  assert.match((await naoJson.json()).erro, /JSON válido/);

  const semArquivos = await fetch(`${base}/api/scan`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ arquivos: [] }),
  });
  assert.equal(semArquivos.status, 400);

  const extensaoRuim = await fetch(`${base}/api/scan`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      arquivos: [{ nome: "folha.css", conteudo: ".a{color:red}" }],
    }),
  });
  assert.equal(extensaoRuim.status, 400);
  assert.match((await extensaoRuim.json()).erro, /extensão não suportada/);
});

test("rota desconhecida é 404 e método errado é 405", async () => {
  const naoExiste = await fetch(`${base}/api/bordado`);
  assert.equal(naoExiste.status, 404);
  assert.match((await naoExiste.json()).erro, /rota desconhecida/);

  const metodoErrado = await fetch(`${base}/api/scan`, { method: "GET" });
  assert.equal(metodoErrado.status, 405);
  assert.equal(metodoErrado.headers.get("allow"), "POST");

  const postNaPagina = await fetch(`${base}/`, { method: "POST" });
  assert.equal(postNaPagina.status, 405);
  assert.equal(postNaPagina.headers.get("allow"), "GET");

  const postNaSaude = await fetch(`${base}/api/saude`, { method: "POST" });
  assert.equal(postNaSaude.status, 405);
});
