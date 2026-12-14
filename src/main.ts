// main.ts — CLI do ARA 464 Laço.
//
//   bin/ara464 demo             audita o bordado de exemplo embutido
//   bin/ara464 scan <pasta>     audita os regex da pasta (recursivo)
//   bin/ara464 serve [porta]    bastidor web em 127.0.0.1:4640
//   bin/ara464 grafico          imprime o SVG determinístico
//   bin/ara464 help             esta ajuda
//
// Tudo local: nenhum arquivo sai da máquina, o código auditado nunca
// é executado — só os padrões, em processo isolado com limite.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { analisarArquivos, extensaoSuportada } from "./analisador.ts";
import type { ArquivoFonte, Relatorio, Risco } from "./analisador.ts";
import { FONTES_EXEMPLO } from "./exemplo.ts";
import { gerarGrafico } from "./grafico.ts";
import { servir, PORTA_PADRAO } from "./servidor.ts";

export const VERSAO = "1.0.0";
const PASTAS_IGNORADAS = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  "coverage",
  ".next",
  "vendor",
  "__pycache__",
  ".venv",
]);
const LIMITE_ARQUIVO = 2 * 1024 * 1024;

const AJUDA = `ARA 464 · Laço ${VERSAO}
Nenhum laço aperta o processo.

Auditor local de expressões regulares (TypeScript no Node 22+, zero
dependências): extrai literais /.../, new RegExp, re.compile e chaves
pattern de config, aponta quantificador aninhado, alternação
sobreposta, .* ganancioso repetido, grupo de captura sem referência,
validação sem âncora, classe redundante e escape suspeito — e testa
cada padrão contra entradas adversariais num processo isolado com
limite de tempo. Nada é enviado a serviço nenhum e o código auditado
nunca é executado.

Uso:
  bin/ara464 demo              audita o bordado de exemplo embutido
  bin/ara464 demo --json       o mesmo, em JSON
  bin/ara464 scan <pasta>      audita os .ts/.js, .py e configs da
                               pasta (recursivo; aceita um arquivo)
  bin/ara464 scan <pasta> --json
                               o mesmo, em JSON
  bin/ara464 scan <pasta> --sem-medicao
                               só a heurística, sem o teste adversarial
  bin/ara464 serve [porta]     bastidor web em http://127.0.0.1:${PORTA_PADRAO}
  bin/ara464 grafico           imprime assets/grafico.svg (determinístico)
  bin/ara464 help              esta ajuda
  bin/ara464 --version         versão

Códigos de saída do scan: 0 com nota de 70 ou mais,
1 abaixo de 70, 2 uso incorreto ou pasta ilegível.
`;

export function coletarFontes(caminho: string): ArquivoFonte[] {
  const raiz = resolve(caminho);
  const fontes: ArquivoFonte[] = [];
  const info = statSync(raiz);
  if (info.isFile()) {
    if (!extensaoSuportada(raiz)) {
      throw new Error(
        `extensão não suportada: ${caminho} (use .ts/.js, .py ou .yaml/.toml/.ini/.json)`,
      );
    }
    fontes.push({
      nome: caminho.split("/").pop() ?? caminho,
      conteudo: readFileSync(raiz, "utf-8"),
    });
    return fontes;
  }
  function varrer(dir: string): void {
    const entradas = readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    for (const entrada of entradas) {
      const filho = join(dir, entrada.name);
      if (entrada.isDirectory()) {
        if (!PASTAS_IGNORADAS.has(entrada.name)) varrer(filho);
      } else if (entrada.isFile() && extensaoSuportada(entrada.name)) {
        try {
          if (statSync(filho).size > LIMITE_ARQUIVO) continue;
          fontes.push({
            nome: relative(raiz, filho),
            conteudo: readFileSync(filho, "utf-8"),
          });
        } catch {
          // Arquivo ilegível no meio da varredura não derruba o bordado.
        }
      }
    }
  }
  varrer(raiz);
  return fontes;
}

const ROTULO_RISCO: Record<Risco, string> = {
  critico: "CRÍTICO",
  alto: "ALTO",
  medio: "MÉDIO",
  baixo: "BAIXO",
  seguro: "SEGURO",
};

export function formatarRelatorio(relatorio: Relatorio, titulo: string): string {
  const t = relatorio.totais;
  const linhas: string[] = [];
  linhas.push(`ARA 464 · Laço — ${titulo}`);
  linhas.push(
    `nota ${relatorio.nota}/100 · ${t.padroes} padrões em ${t.arquivos} arquivos · ` +
      `${t.achados} achados (${t.criticos} críticos, ${t.altos} altos, ` +
      `${t.medios} médios, ${t.baixos} baixos, ${t.seguros} seguros)` +
      (t.estouraram > 0
        ? ` · ${t.estouraram} estourou(aram) na medição adversarial`
        : ""),
  );
  linhas.push("");
  for (const p of relatorio.padroes) {
    linhas.push(
      `[${ROTULO_RISCO[p.risco]}] ${p.arquivo}:${p.linha} (${p.origem}) /${p.padrao}/${p.flags}`,
    );
    linhas.push(`  ${p.contexto}`);
    for (const a of p.achados) {
      linhas.push(`  - ${a.gravidade} · ${a.tipo}: ${a.mensagem}`);
      linhas.push(`    ponto sugerido: ${a.sugestao}`);
    }
    if (p.achados.length === 0) {
      linhas.push("  nó frouxo e bem dado: nenhum achado.");
    }
    if (p.medicao.tamanhos.length > 0) {
      linhas.push(
        p.medicao.estourou
          ? `  medição adversarial: estourou o limite de ${p.medicao.limiteMs} ms ` +
              `(entradas de ${p.medicao.tamanhos.join("/")} caracteres) — crescimento explosivo`
          : `  medição adversarial: crescimento ${p.medicao.crescimento} ` +
              `(entradas de ${p.medicao.tamanhos.join("/")} caracteres)`,
      );
    }
    linhas.push("");
  }
  if (t.padroes === 0) {
    linhas.push("Nenhum padrão encontrado: tecido liso, sem um fio de regex.");
  }
  return linhas.join("\n").trimEnd() + "\n";
}

export function executar(argv: string[]): number {
  const [comando, ...resto] = argv;
  const json = resto.includes("--json");
  const semMedicao = resto.includes("--sem-medicao");
  const posicionais = resto.filter((a) => !a.startsWith("--"));

  switch (comando) {
    case undefined:
    case "help":
    case "--help":
    case "-h":
      process.stdout.write(AJUDA);
      return 0;
    case "--version":
    case "-v":
    case "version":
      process.stdout.write(`ara464-laco ${VERSAO}\n`);
      return 0;
    case "demo": {
      const relatorio = analisarArquivos(FONTES_EXEMPLO, { medir: !semMedicao });
      process.stdout.write(
        json
          ? JSON.stringify(relatorio, null, 2) + "\n"
          : formatarRelatorio(relatorio, "bordado de exemplo"),
      );
      return 0;
    }
    case "scan": {
      const caminho = posicionais[0];
      if (!caminho) {
        process.stderr.write("uso: bin/ara464 scan <pasta> [--json] [--sem-medicao]\n");
        return 2;
      }
      let fontes: ArquivoFonte[];
      try {
        fontes = coletarFontes(caminho);
      } catch (erro) {
        process.stderr.write(`não consegui ler ${caminho}: ${(erro as Error).message}\n`);
        return 2;
      }
      const relatorio = analisarArquivos(fontes, { medir: !semMedicao });
      process.stdout.write(
        json
          ? JSON.stringify(relatorio, null, 2) + "\n"
          : formatarRelatorio(relatorio, `scan de ${caminho}`),
      );
      return relatorio.nota >= 70 ? 0 : 1;
    }
    case "serve": {
      const porta = posicionais[0] ? Number(posicionais[0]) : PORTA_PADRAO;
      if (!Number.isInteger(porta) || porta < 1 || porta > 65535) {
        process.stderr.write(`porta inválida: ${posicionais[0]}\n`);
        return 2;
      }
      servir(porta);
      return 0;
    }
    case "grafico":
      process.stdout.write(gerarGrafico());
      return 0;
    default:
      process.stderr.write(`comando desconhecido: ${comando}\n\n${AJUDA}`);
      return 2;
  }
}

const executadoDireto =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (executadoDireto) {
  process.exitCode = executar(process.argv.slice(2));
}
