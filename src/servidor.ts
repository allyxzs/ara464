// servidor.ts — HTTP local do ARA 464 Laço, só em 127.0.0.1.
// API JSON: GET /api/saude, GET /api/demo, POST /api/scan.
// Erros em JSON com 400 (pedido inválido), 404 (rota desconhecida)
// e 405 (método errado em rota conhecida). Nada é gravado em disco.

import { createServer } from "node:http";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import { analisarArquivos, extensaoSuportada } from "./analisador.ts";
import type { ArquivoFonte } from "./analisador.ts";
import { FONTES_EXEMPLO } from "./exemplo.ts";
import { PAGINA } from "./pagina.ts";

export const PORTA_PADRAO = 4640;
export const LIMITE_CORPO = 1024 * 1024;
export const LIMITE_ARQUIVOS = 200;

function responderJson(res: ServerResponse, status: number, dados: unknown): void {
  const corpo = JSON.stringify(dados);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(corpo),
    "Cache-Control": "no-store",
  });
  res.end(corpo);
}

function responderErro(res: ServerResponse, status: number, mensagem: string): void {
  responderJson(res, status, { erro: mensagem });
}

function lerCorpo(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const partes: Buffer[] = [];
    let total = 0;
    req.on("data", (parte: Buffer) => {
      total += parte.length;
      if (total > LIMITE_CORPO) {
        reject(new Error("corpo maior que 1 MiB"));
        req.destroy();
        return;
      }
      partes.push(parte);
    });
    req.on("end", () => resolve(Buffer.concat(partes).toString("utf-8")));
    req.on("error", reject);
  });
}

function validarArquivos(dados: unknown): ArquivoFonte[] | string {
  if (typeof dados !== "object" || dados === null) {
    return "esperado um objeto JSON com a lista 'arquivos'";
  }
  const arquivos = (dados as { arquivos?: unknown }).arquivos;
  if (!Array.isArray(arquivos) || arquivos.length === 0) {
    return "'arquivos' deve ser uma lista com pelo menos um arquivo";
  }
  if (arquivos.length > LIMITE_ARQUIVOS) {
    return `no máximo ${LIMITE_ARQUIVOS} arquivos por passagem pelo bastidor`;
  }
  const fontes: ArquivoFonte[] = [];
  for (const item of arquivos) {
    if (typeof item !== "object" || item === null) {
      return "cada arquivo deve ser um objeto {nome, conteudo}";
    }
    const { nome, conteudo } = item as { nome?: unknown; conteudo?: unknown };
    if (typeof nome !== "string" || nome.trim() === "") {
      return "cada arquivo precisa de 'nome' (texto não vazio)";
    }
    if (typeof conteudo !== "string") {
      return `o arquivo ${nome} precisa de 'conteudo' (texto)`;
    }
    if (!extensaoSuportada(nome)) {
      return `extensão não suportada em ${nome}: use .ts/.js, .py ou .yaml/.toml/.ini/.json`;
    }
    fontes.push({ nome: nome.trim(), conteudo });
  }
  return fontes;
}

export function criarServidor(): Server {
  return createServer((req, res) => {
    void (async () => {
      try {
        const url = new URL(req.url ?? "/", "http://127.0.0.1");
        const caminho = url.pathname;
        const metodo = req.method ?? "GET";

        if (caminho === "/") {
          if (metodo !== "GET") {
            res.setHeader("Allow", "GET");
            responderErro(res, 405, "o bastidor só aceita GET na página");
            return;
          }
          res.writeHead(200, {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store",
          });
          res.end(PAGINA);
          return;
        }
        if (caminho === "/api/saude") {
          if (metodo !== "GET") {
            res.setHeader("Allow", "GET");
            responderErro(res, 405, "/api/saude só aceita GET");
            return;
          }
          responderJson(res, 200, {
            ok: true,
            servico: "ara464-laco",
            versao: "1.0.0",
            local: true,
          });
          return;
        }
        if (caminho === "/api/demo") {
          if (metodo !== "GET") {
            res.setHeader("Allow", "GET");
            responderErro(res, 405, "/api/demo só aceita GET");
            return;
          }
          responderJson(res, 200, analisarArquivos(FONTES_EXEMPLO));
          return;
        }
        if (caminho === "/api/scan") {
          if (metodo !== "POST") {
            res.setHeader("Allow", "POST");
            responderErro(res, 405, "/api/scan só aceita POST");
            return;
          }
          let bruto: string;
          try {
            bruto = await lerCorpo(req);
          } catch {
            responderErro(res, 400, "corpo do pedido ilegível ou maior que 1 MiB");
            return;
          }
          let dados: unknown;
          try {
            dados = JSON.parse(bruto);
          } catch {
            responderErro(res, 400, "o corpo não é JSON válido");
            return;
          }
          const fontes = validarArquivos(dados);
          if (typeof fontes === "string") {
            responderErro(res, 400, fontes);
            return;
          }
          responderJson(res, 200, analisarArquivos(fontes));
          return;
        }
        responderErro(res, 404, `rota desconhecida: ${caminho}`);
      } catch {
        responderErro(res, 400, "pedido inválido");
      }
    })();
  });
}

export function servir(porta: number): Server {
  const servidor = criarServidor();
  servidor.listen(porta, "127.0.0.1", () => {
    console.log(`ARA 464 · Laço bordando em http://127.0.0.1:${porta}`);
    console.log("Só nesta máquina. Ctrl+C para guardar o bastidor.");
  });
  return servidor;
}
