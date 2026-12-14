// analisador.ts — núcleo do ARA 464 Laço.
//
// Varre arquivos locais de código/config, extrai expressões regulares
// (literais JS/TS, new RegExp, re.compile e amigas no Python, chaves
// pattern/regex em YAML/TOML/INI/JSON) e audita cada padrão:
//
//   - quantificadores aninhados e alternação sobreposta (ReDoS clássico)
//   - .* ganancioso repetido ou engolindo o próprio fecho
//   - grupos de captura que ninguém referencia
//   - validação sem âncora (^...$)
//   - classes redundantes ([0-9] em vez de \d, caractere duplicado)
//   - escapes suspeitos e ponto solto onde devia ser \.
//   - precedência de alternação (^a|b$) e padrão que nem compila
//
// Além da heurística, cada padrão é testado contra entradas
// adversariais geradas aqui, num processo filho isolado do próprio
// agente, com limite de tempo: o código auditado nunca é executado,
// só o padrão. Nada sai da máquina; não há rede.

import { spawnSync } from "node:child_process";

export interface ArquivoFonte {
  nome: string;
  conteudo: string;
}

export type Origem =
  | "literal"
  | "RegExp"
  | "re.compile"
  | "re.funcao"
  | "config";

export type Gravidade = "critica" | "alta" | "media" | "baixa";
export type Risco = "critico" | "alto" | "medio" | "baixo" | "seguro";

export interface Achado {
  tipo: string;
  gravidade: Gravidade;
  mensagem: string;
  sugestao: string;
}

export interface Medicao {
  tamanhos: number[];
  temposMs: number[];
  estourou: boolean;
  limiteMs: number;
  crescimento: "linear" | "superlinear" | "explosivo" | "inconclusivo";
}

export interface PadraoAnalisado {
  arquivo: string;
  linha: number;
  coluna: number;
  origem: Origem;
  padrao: string;
  flags: string;
  contexto: string;
  achados: Achado[];
  pontos: number;
  risco: Risco;
  medicao: Medicao;
}

export interface Relatorio {
  padroes: PadraoAnalisado[];
  totais: {
    arquivos: number;
    padroes: number;
    achados: number;
    criticos: number;
    altos: number;
    medios: number;
    baixos: number;
    seguros: number;
    estouraram: number;
  };
  porTipo: Record<string, number>;
  nota: number;
}

export interface OpcoesAnalise {
  medir?: boolean;
  limiteMs?: number;
  maxMedidos?: number;
}

const EXTENSOES = new Set([
  ".js", ".ts", ".jsx", ".tsx", ".mjs", ".cjs", ".mts", ".cts",
  ".py", ".yaml", ".yml", ".toml", ".ini", ".json",
]);

export function extensaoSuportada(nome: string): boolean {
  const i = nome.lastIndexOf(".");
  return i >= 0 && EXTENSOES.has(nome.slice(i).toLowerCase());
}

export function formatarNumero(n: number): string {
  return n.toLocaleString("pt-BR", {
    minimumFractionDigits: Number.isInteger(n) ? 0 : 1,
    maximumFractionDigits: 1,
  });
}

// ---------------------------------------------------------------------
// Extração
// ---------------------------------------------------------------------

interface Extraido {
  indice: number;
  origem: Origem;
  padrao: string;
  flags: string;
}

function linhaColuna(conteudo: string, indice: number): { linha: number; coluna: number } {
  let linha = 1;
  let inicio = 0;
  for (let i = 0; i < indice && i < conteudo.length; i++) {
    if (conteudo[i] === "\n") {
      linha++;
      inicio = i + 1;
    }
  }
  return { linha, coluna: indice - inicio + 1 };
}

function contextoDaLinha(conteudo: string, indice: number): string {
  const inicio = conteudo.lastIndexOf("\n", indice - 1) + 1;
  let fim = conteudo.indexOf("\n", indice);
  if (fim < 0) fim = conteudo.length;
  const texto = conteudo.slice(inicio, fim).trim();
  return texto.length > 140 ? texto.slice(0, 137) + "…" : texto;
}

/** Desfaz os escapes de uma string literal comum ('...' ou "..."). */
export function desescaparString(bruta: string): string {
  let saida = "";
  for (let i = 0; i < bruta.length; i++) {
    const c = bruta[i];
    if (c !== "\\" || i + 1 >= bruta.length) {
      saida += c;
      continue;
    }
    const e = bruta[++i];
    switch (e) {
      case "n": saida += "\n"; break;
      case "t": saida += "\t"; break;
      case "r": saida += "\r"; break;
      case "f": saida += "\f"; break;
      case "v": saida += "\v"; break;
      case "0": saida += "\0"; break;
      case "x": {
        const hex = bruta.slice(i + 1, i + 3);
        if (/^[0-9a-fA-F]{2}$/.test(hex)) {
          saida += String.fromCharCode(parseInt(hex, 16));
          i += 2;
        } else saida += "x";
        break;
      }
      case "u": {
        const hex = bruta.slice(i + 1, i + 5);
        if (/^[0-9a-fA-F]{4}$/.test(hex)) {
          saida += String.fromCharCode(parseInt(hex, 16));
          i += 4;
        } else saida += "u";
        break;
      }
      case "\\": saida += "\\"; break;
      case "'": saida += "'"; break;
      case '"': saida += '"'; break;
      case "`": saida += "`"; break;
      case "/": saida += "/"; break;
      // Em string de regex, \d \w \s \. etc. atravessam intactos:
      // quem escreveu "\\d" no fonte quer o padrão \d.
      default: saida += "\\" + e;
    }
  }
  return saida;
}

/** Lê uma string literal a partir da aspa; devolve conteúdo e fim. */
function lerString(
  texto: string,
  inicio: number,
): { bruta: string; fim: number } | null {
  const aspa = texto[inicio];
  if (aspa !== "'" && aspa !== '"' && aspa !== "`") return null;
  let i = inicio + 1;
  let bruta = "";
  while (i < texto.length) {
    const c = texto[i];
    if (c === "\\") {
      bruta += texto.slice(i, i + 2);
      i += 2;
      continue;
    }
    if (c === aspa) return { bruta, fim: i + 1 };
    if (c === "\n" && aspa !== "`") return null;
    if (aspa === "`" && c === "$" && texto[i + 1] === "{") return null;
    bruta += c;
    i++;
  }
  return null;
}

const PALAVRAS_ANTES_DE_REGEX = new Set([
  "return", "case", "typeof", "in", "of", "new", "do", "else",
  "yield", "await", "void", "delete", "instanceof",
]);

/** Literais /.../flags em JS/TS, pulando strings e comentários. */
function extrairLiteraisJs(conteudo: string): Extraido[] {
  const achados: Extraido[] = [];
  let i = 0;
  let anteriorSignificativo = "";
  let palavraAnterior = "";
  while (i < conteudo.length) {
    const c = conteudo[i];
    const prox = conteudo[i + 1] ?? "";
    if (c === "/" && prox === "/") {
      const fim = conteudo.indexOf("\n", i);
      i = fim < 0 ? conteudo.length : fim;
      continue;
    }
    if (c === "/" && prox === "*") {
      const fim = conteudo.indexOf("*/", i + 2);
      i = fim < 0 ? conteudo.length : fim + 2;
      continue;
    }
    if (c === "'" || c === '"' || c === "`") {
      const lida = lerString(conteudo, i);
      if (lida) {
        i = lida.fim;
        anteriorSignificativo = c;
        palavraAnterior = "";
        continue;
      }
      i++;
      continue;
    }
    if (/[A-Za-z_$]/.test(c)) {
      let j = i;
      while (j < conteudo.length && /[\w$]/.test(conteudo[j])) j++;
      palavraAnterior = conteudo.slice(i, j);
      anteriorSignificativo = "w";
      i = j;
      continue;
    }
    if (c === "/") {
      const podeSerRegex =
        anteriorSignificativo === "" ||
        "=(:,[!&|?{};+-*%<>^~".includes(anteriorSignificativo) ||
        PALAVRAS_ANTES_DE_REGEX.has(palavraAnterior);
      if (podeSerRegex) {
        let j = i + 1;
        let emClasse = false;
        let fechou = false;
        while (j < conteudo.length) {
          const d = conteudo[j];
          if (d === "\\") { j += 2; continue; }
          if (d === "\n") break;
          if (d === "[") emClasse = true;
          else if (d === "]") emClasse = false;
          else if (d === "/" && !emClasse) { fechou = true; break; }
          j++;
        }
        if (fechou && j > i + 1) {
          let k = j + 1;
          while (k < conteudo.length && /[a-z]/.test(conteudo[k])) k++;
          const padrao = conteudo.slice(i + 1, j);
          const flags = conteudo.slice(j + 1, k);
          try {
            new RegExp(padrao, flags.replace(/[^dgimsuvy]/g, ""));
            achados.push({ indice: i, origem: "literal", padrao, flags });
            i = k;
            anteriorSignificativo = "/";
            palavraAnterior = "";
            continue;
          } catch {
            // Não compila: provavelmente divisão disfarçada; segue.
          }
        }
      }
      anteriorSignificativo = "/";
      palavraAnterior = "";
      i++;
      continue;
    }
    if (!/\s/.test(c)) {
      anteriorSignificativo = c;
      if (!/[\w$]/.test(c)) palavraAnterior = "";
    }
    i++;
  }
  return achados;
}

/** new RegExp("...", "flags") / RegExp('...') em JS/TS. */
function extrairConstrutorJs(conteudo: string): Extraido[] {
  const achados: Extraido[] = [];
  const re = /\bRegExp\s*\(\s*/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(conteudo)) !== null) {
    const pos = m.index + m[0].length;
    const lida = lerString(conteudo, pos);
    if (!lida) continue;
    let flags = "";
    let resto = conteudo.slice(lida.fim, lida.fim + 40);
    const virgula = /^\s*,\s*/.exec(resto);
    if (virgula) {
      const f = lerString(conteudo, lida.fim + virgula[0].length);
      if (f) flags = desescaparString(f.bruta);
    }
    resto = "";
    achados.push({
      indice: m.index,
      origem: "RegExp",
      padrao: desescaparString(lida.bruta),
      flags,
    });
  }
  return achados;
}

const FLAGS_PYTHON: Record<string, string> = {
  IGNORECASE: "i", I: "i",
  MULTILINE: "m", M: "m",
  DOTALL: "s", S: "s",
  VERBOSE: "x", X: "x",
  ASCII: "a", A: "a",
};

/** re.compile / re.search / re.match / ... no Python (strings cruas ou não). */
function extrairPython(conteudo: string): Extraido[] {
  const achados: Extraido[] = [];
  const re = /\bre\.(compile|search|match|fullmatch|sub|findall|finditer|split)\s*\(\s*(r|rb|br)?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(conteudo)) !== null) {
    const pos = m.index + m[0].length;
    const crua = (m[2] ?? "").includes("r");
    // Aspas triplas primeiro.
    let bruta: string | null = null;
    let fim = pos;
    const tripla = conteudo.slice(pos, pos + 3);
    if (tripla === '"""' || tripla === "'''") {
      const fecha = conteudo.indexOf(tripla, pos + 3);
      if (fecha < 0) continue;
      bruta = conteudo.slice(pos + 3, fecha);
      fim = fecha + 3;
    } else {
      const lida = lerString(conteudo, pos);
      if (!lida) continue;
      bruta = lida.bruta;
      fim = lida.fim;
    }
    const trecho = conteudo.slice(fim, fim + 120);
    let flags = "";
    for (const nome of Object.keys(FLAGS_PYTHON)) {
      if (new RegExp(`re\\.${nome}\\b`).test(trecho)) {
        const f = FLAGS_PYTHON[nome];
        if (!flags.includes(f)) flags += f;
      }
    }
    achados.push({
      indice: m.index,
      origem: m[1] === "compile" ? "re.compile" : "re.funcao",
      padrao: crua ? bruta : desescaparString(bruta),
      flags,
    });
  }
  return achados;
}

/** Chaves pattern/regex/padrao em YAML/TOML/INI/JSON. */
function extrairConfig(conteudo: string): Extraido[] {
  const achados: Extraido[] = [];
  const linhas = conteudo.split("\n");
  let deslocamento = 0;
  for (const linha of linhas) {
    const m = /"?([\w.-]*(?:pattern|regex|padrao|expressao)[\w.-]*)"?\s*[:=]\s*/i.exec(linha);
    if (m) {
      const resto = linha.slice(m.index + m[0].length);
      let padrao: string | null = null;
      const lida = lerString(resto, 0);
      if (lida) {
        padrao = desescaparString(lida.bruta);
      } else {
        const token = /^[^\s#,}\]]+/.exec(resto);
        if (token && /[\\^$.*+?[\]()]/.test(token[0])) padrao = token[0];
      }
      if (padrao) {
        achados.push({
          indice: deslocamento + m.index + m[0].length,
          origem: "config",
          padrao,
          flags: "",
        });
      }
    }
    deslocamento += linha.length + 1;
  }
  return achados;
}

export function extrairPadroes(fonte: ArquivoFonte): PadraoAnalisado[] {
  const nome = fonte.nome.toLowerCase();
  let extraidos: Extraido[] = [];
  if (/\.(js|ts|jsx|tsx|mjs|cjs|mts|cts)$/.test(nome)) {
    extraidos = [
      ...extrairLiteraisJs(fonte.conteudo),
      ...extrairConstrutorJs(fonte.conteudo),
    ];
  } else if (nome.endsWith(".py")) {
    extraidos = extrairPython(fonte.conteudo);
  } else if (/\.(yaml|yml|toml|ini|json)$/.test(nome)) {
    extraidos = extrairConfig(fonte.conteudo);
  }
  extraidos.sort((a, b) => a.indice - b.indice);
  return extraidos.map((e) => {
    const { linha, coluna } = linhaColuna(fonte.conteudo, e.indice);
    return {
      arquivo: fonte.nome,
      linha,
      coluna,
      origem: e.origem,
      padrao: e.padrao,
      flags: e.flags,
      contexto: contextoDaLinha(fonte.conteudo, e.indice),
      achados: [],
      pontos: 0,
      risco: "seguro" as Risco,
      medicao: {
        tamanhos: [],
        temposMs: [],
        estourou: false,
        limiteMs: 0,
        crescimento: "inconclusivo" as const,
      },
    };
  });
}

// ---------------------------------------------------------------------
// Leitura estrutural do padrão
// ---------------------------------------------------------------------

interface Grupo {
  inicio: number;
  fim: number; // índice do ')'
  conteudo: string;
  captura: boolean;
  nome: string | null;
  quantificador: string; // "", "+", "*", "?", "{n,m}" (+ lazy opcional)
  lookahead: boolean;
}

function quantificadorApos(padrao: string, pos: number): string {
  const c = padrao[pos] ?? "";
  if (c === "+" || c === "*" || c === "?") {
    return c + (padrao[pos + 1] === "?" ? "?" : "");
  }
  if (c === "{") {
    const m = /^\{\d+(?:,\d*)?\}\??/.exec(padrao.slice(pos));
    if (m) return m[0];
  }
  return "";
}

function quantificadorRepete(q: string): boolean {
  if (q.startsWith("+") || q.startsWith("*")) return true;
  const m = /^\{(\d+)(?:,(\d*))?\}/.exec(q);
  if (!m) return false;
  if (m[2] === "") return true; // {n,}
  if (m[2] !== undefined) return Number(m[2]) > 1;
  return Number(m[1]) > 1;
}

export function lerGrupos(padrao: string): Grupo[] {
  const grupos: Grupo[] = [];
  const pilha: { inicio: number; captura: boolean; nome: string | null; lookahead: boolean; corpoInicio: number }[] = [];
  let emClasse = false;
  for (let i = 0; i < padrao.length; i++) {
    const c = padrao[i];
    if (c === "\\") { i++; continue; }
    if (emClasse) {
      if (c === "]") emClasse = false;
      continue;
    }
    if (c === "[") { emClasse = true; continue; }
    if (c === "(") {
      let captura = true;
      let nome: string | null = null;
      let lookahead = false;
      let corpoInicio = i + 1;
      const resto = padrao.slice(i);
      let m: RegExpExecArray | null;
      if ((m = /^\(\?P<([^>]+)>/.exec(resto)) || (m = /^\(\?<([^>]+)>/.exec(resto))) {
        nome = m[1];
        corpoInicio = i + m[0].length;
      } else if (/^\(\?[=!]/.test(resto) || /^\(\?<[=!]/.test(resto)) {
        captura = false;
        lookahead = true;
        corpoInicio = i + (resto.startsWith("(?<") ? 4 : 3);
      } else if ((m = /^\(\?[a-zA-Z-]*:/.exec(resto))) {
        captura = false;
        corpoInicio = i + m[0].length;
      } else if (/^\(\?#/.test(resto)) {
        const fecha = padrao.indexOf(")", i);
        i = fecha < 0 ? padrao.length : fecha;
        continue;
      }
      pilha.push({ inicio: i, captura, nome, lookahead, corpoInicio });
      continue;
    }
    if (c === ")") {
      const aberto = pilha.pop();
      if (!aberto) continue;
      grupos.push({
        inicio: aberto.inicio,
        fim: i,
        conteudo: padrao.slice(aberto.corpoInicio, i),
        captura: aberto.captura,
        nome: aberto.nome,
        quantificador: quantificadorApos(padrao, i + 1),
        lookahead: aberto.lookahead,
      });
    }
  }
  return grupos.sort((a, b) => a.inicio - b.inicio);
}

/** Há quantificador que repete dentro do trecho (fora de classes)? */
function contemQuantificadorQueRepete(trecho: string): boolean {
  let emClasse = false;
  for (let i = 0; i < trecho.length; i++) {
    const c = trecho[i];
    if (c === "\\") { i++; continue; }
    if (emClasse) {
      if (c === "]") emClasse = false;
      continue;
    }
    if (c === "[") { emClasse = true; continue; }
    if (c === "+" || c === "*") return true;
    if (c === "{" && quantificadorRepete(quantificadorApos(trecho, i))) return true;
  }
  return false;
}

/** Divide nos '|' de nível zero do trecho. */
function dividirAlternacao(trecho: string): string[] {
  const partes: string[] = [];
  let profundidade = 0;
  let emClasse = false;
  let inicio = 0;
  for (let i = 0; i < trecho.length; i++) {
    const c = trecho[i];
    if (c === "\\") { i++; continue; }
    if (emClasse) {
      if (c === "]") emClasse = false;
      continue;
    }
    if (c === "[") emClasse = true;
    else if (c === "(") profundidade++;
    else if (c === ")") profundidade--;
    else if (c === "|" && profundidade === 0) {
      partes.push(trecho.slice(inicio, i));
      inicio = i + 1;
    }
  }
  partes.push(trecho.slice(inicio));
  return partes;
}

/** Assinatura do primeiro átomo de um ramo: o que ele aceita primeiro. */
function primeiroAtomo(ramo: string): string {
  if (ramo.startsWith("^")) ramo = ramo.slice(1);
  if (ramo === "") return "vazio";
  const c = ramo[0];
  if (c === "\\") return ramo.slice(0, 2);
  if (c === "[") {
    const fecha = ramo.indexOf("]");
    return fecha > 0 ? ramo.slice(0, fecha + 1) : "[";
  }
  if (c === "(") return "(";
  return c;
}

function atomosSeSobrepoem(a: string, b: string): boolean {
  if (a === b) return true;
  if (a === "." || b === ".") return true;
  const classe = (s: string) => (s.startsWith("[") ? s.slice(1, -1) : null);
  const ca = classe(a);
  const cb = classe(b);
  const expande = (s: string): Set<string> => {
    const conjunto = new Set<string>();
    for (let i = 0; i < s.length; i++) {
      if (s[i + 1] === "-" && i + 2 < s.length) {
        const de = s.charCodeAt(i);
        const ate = s.charCodeAt(i + 2);
        for (let k = de; k <= Math.min(ate, de + 64); k++) {
          conjunto.add(String.fromCharCode(k));
        }
        i += 2;
      } else conjunto.add(s[i]);
    }
    return conjunto;
  };
  if (ca !== null && cb !== null) {
    const ea = expande(ca.replace(/^\^/, ""));
    for (const ch of expande(cb.replace(/^\^/, ""))) {
      if (ea.has(ch)) return true;
    }
    return ca.startsWith("^") || cb.startsWith("^");
  }
  if (ca !== null && b.length === 1) return expande(ca.replace(/^\^/, "")).has(b);
  if (cb !== null && a.length === 1) return expande(cb.replace(/^\^/, "")).has(a);
  if (a === "\\d" && /[0-9]/.test(b)) return true;
  if (b === "\\d" && /[0-9]/.test(a)) return true;
  if (a === "\\w" && /[\w]/.test(b)) return true;
  if (b === "\\w" && /[\w]/.test(a)) return true;
  return false;
}

interface ClasseLida {
  inicio: number;
  conteudo: string;
}

function lerClasses(padrao: string): ClasseLida[] {
  const classes: ClasseLida[] = [];
  for (let i = 0; i < padrao.length; i++) {
    const c = padrao[i];
    if (c === "\\") { i++; continue; }
    if (c !== "[") continue;
    let j = i + 1;
    if (padrao[j] === "^") j++;
    if (padrao[j] === "]") j++;
    while (j < padrao.length && padrao[j] !== "]") {
      if (padrao[j] === "\\") j++;
      j++;
    }
    if (j < padrao.length) {
      classes.push({ inicio: i, conteudo: padrao.slice(i + 1, j) });
      i = j;
    }
  }
  return classes;
}

/** Traduz sintaxe Python o bastante para o RegExp do Node medir. */
export function traduzirParaJs(padrao: string, flags: string): { padrao: string; flags: string } {
  let p = padrao
    .replace(/\(\?P<([^>]+)>/g, "(?<$1>")
    .replace(/\(\?P=([^)]+)\)/g, "\\k<$1>")
    .replace(/\\Z/g, "$")
    .replace(/\\A/g, "^");
  let f = flags.replace(/[^dgimsuvy]/g, "");
  const inline = /^\(\?([a-zA-Z]+)\)/.exec(p);
  if (inline) {
    for (const letra of inline[1]) {
      if ("ims".includes(letra) && !f.includes(letra)) f += letra;
    }
    p = p.slice(inline[0].length);
  }
  p = p.replace(/\(\?[a-zA-Z]+:/g, "(?:");
  return { padrao: p, flags: f };
}

// ---------------------------------------------------------------------
// Heurísticas
// ---------------------------------------------------------------------

const PONTOS: Record<Gravidade, number> = {
  critica: 45,
  alta: 30,
  media: 15,
  baixa: 5,
};

export function auditarPadrao(p: PadraoAnalisado): Achado[] {
  const achados: Achado[] = [];
  const padrao = p.padrao;
  const grupos = lerGrupos(padrao);

  // Compila?
  const traduzido = traduzirParaJs(padrao, p.flags);
  try {
    new RegExp(traduzido.padrao, traduzido.flags);
  } catch (erro) {
    achados.push({
      tipo: "padrao-invalido",
      gravidade: "alta",
      mensagem: `o padrão não compila: ${(erro as Error).message}`,
      sugestao: "corrija a sintaxe antes de qualquer outra análise",
    });
  }

  // Quantificadores aninhados e alternação sobreposta em grupo repetido.
  let aninhado = false;
  let sobreposta = false;
  for (const g of grupos) {
    if (!quantificadorRepete(g.quantificador)) continue;
    if (contemQuantificadorQueRepete(g.conteudo)) aninhado = true;
    const ramos = dividirAlternacao(g.conteudo);
    if (ramos.length > 1) {
      for (let a = 0; a < ramos.length; a++) {
        for (let b = a + 1; b < ramos.length; b++) {
          const ra = ramos[a];
          const rb = ramos[b];
          const umPrefixoDoOutro =
            (ra !== "" && rb.startsWith(ra)) || (rb !== "" && ra.startsWith(rb));
          const umAceitaVazio = /[?*]$/.test(ra) || /[?*]$/.test(rb) || ra === "" || rb === "";
          if (
            umPrefixoDoOutro ||
            umAceitaVazio ||
            atomosSeSobrepoem(primeiroAtomo(ra), primeiroAtomo(rb))
          ) {
            sobreposta = true;
          }
        }
      }
    }
  }
  if (aninhado) {
    achados.push({
      tipo: "quantificador-aninhado",
      gravidade: "critica",
      mensagem: "grupo repetido contendo outro quantificador: o motor pode repartir a entrada de infinitas maneiras (backtracking catastrófico)",
      sugestao: "achate o grupo (ex.: ([a-z]+)+ vira [a-z]+) ou use classe negada única",
    });
  }
  if (sobreposta) {
    achados.push({
      tipo: "alternacao-sobreposta",
      gravidade: "critica",
      mensagem: "grupo repetido com alternação cujos ramos aceitam o mesmo começo: cada caractere tem mais de um caminho",
      sugestao: "torne os ramos mutuamente exclusivos ou tire a repetição do grupo",
    });
  }

  // .* / .+ ganancioso repetido ou engolindo o fecho.
  const gulosos = [...padrao.matchAll(/(?<!\\)\.[*+]/g)].length;
  if (gulosos >= 2) {
    achados.push({
      tipo: "guloso-repetido",
      gravidade: "alta",
      mensagem: `${gulosos} ocorrências de .* ou .+ no mesmo padrão: cada uma pode devolver caracteres para a outra`,
      sugestao: "troque por classe negada ([^x]*) ou quantificador preguiçoso com fecho claro",
    });
  } else if (gulosos === 1 && /\.[*+][^?].*[A-Za-z0-9<]/.test(padrao)) {
    achados.push({
      tipo: "guloso-com-fecho",
      gravidade: "media",
      mensagem: ".* ganancioso antes de um fecho literal: ele engole até o último fecho e volta devagar",
      sugestao: "use .*? preguiçoso ou [^<]* com a classe do fecho",
    });
  }

  // Grupos de captura sem referência.
  const capturas = grupos.filter((g) => g.captura);
  const referencias = new Set<string>();
  for (const m of padrao.matchAll(/\\([1-9])/g)) referencias.add(m[1]);
  for (const m of padrao.matchAll(/\\k<([^>]+)>/g)) referencias.add(m[1]);
  const semUso = capturas.filter(
    (g, idx) => !referencias.has(String(idx + 1)) && !(g.nome && referencias.has(g.nome)),
  );
  if (semUso.length > 0 && referencias.size < capturas.length) {
    achados.push({
      tipo: "grupo-captura-sem-referencia",
      gravidade: "baixa",
      mensagem: `${semUso.length} grupo(s) de captura sem backreference no padrão`,
      sugestao: "se o grupo é só agrupamento, use (?:...) e deixe a captura para quem lê o resultado",
    });
  }
  for (const ref of referencias) {
    if (/^[1-9]$/.test(ref) && Number(ref) > capturas.length) {
      achados.push({
        tipo: "backreference-inexistente",
        gravidade: "alta",
        mensagem: `\\${ref} referencia um grupo que não existe (${capturas.length} grupo(s) no padrão)`,
        sugestao: "corrija o número da backreference ou crie o grupo",
      });
    }
  }

  // Validação sem âncora.
  const pareceValidacao =
    /valid|email|e-mail|cpf|cnpj|cep|telefone|celular|senha|usuario|slug|codigo|token|placa/i.test(p.contexto) ||
    padrao.includes("@") ||
    /\\d\{\d/.test(padrao);
  const buscaLivre = p.origem === "re.funcao" && /re\.(search|findall|finditer|split)/.test(p.contexto);
  if (pareceValidacao && !buscaLivre) {
    const temInicio = /^\^/.test(padrao) || /^\\A/.test(padrao) || /^\(\?:\^/.test(padrao);
    const temFim = /\$$/.test(padrao) || /\\[zZ]$/.test(padrao);
    if (!temInicio || !temFim) {
      const faltam = [!temInicio ? "^ no início" : "", !temFim ? "$ no fim" : ""]
        .filter(Boolean)
        .join(" e ");
      achados.push({
        tipo: "validacao-sem-ancora",
        gravidade: "media",
        mensagem: `parece validação, mas falta ${faltam}: lixo antes/depois também passa`,
        sugestao: "ancore com ^...$ (ou use fullmatch) se a intenção é validar a string inteira",
      });
    }
  }

  // Precedência de alternação com âncoras: ^a|b$
  const ramosTopo = dividirAlternacao(padrao);
  if (ramosTopo.length > 1 && (/^\^/.test(padrao) || /\$$/.test(padrao))) {
    const primeiroAncorado = /^\^/.test(ramosTopo[0]);
    const ultimoAncorado = /\$$/.test(ramosTopo[ramosTopo.length - 1]);
    if (primeiroAncorado !== ultimoAncorado || (primeiroAncorado && ultimoAncorado)) {
      achados.push({
        tipo: "precedencia-alternacao",
        gravidade: "media",
        mensagem: "^a|b$ ancora só as pontas: lê-se (^a)|(b$), não ^(a|b)$",
        sugestao: "agrupe a alternação: ^(?:a|b)$",
      });
    }
  }

  // Classes redundantes / duplicadas.
  for (const classe of lerClasses(padrao)) {
    const conteudo = classe.conteudo;
    const normalizada = conteudo.replace(/^\^/, "");
    const equivalencias: [RegExp, string][] = [
      [/^(0-9|\\d)$/, "\\d"],
      [/^(a-zA-Z0-9_|\\w)$/, "\\w"],
      [/^( \\t\\n\\r\\f\\v|\\s)$/, "\\s"],
    ];
    for (const [re, atalho] of equivalencias) {
      if (re.test(normalizada)) {
        achados.push({
          tipo: "classe-redundante",
          gravidade: "baixa",
          mensagem: `[${conteudo}] é exatamente ${atalho}`,
          sugestao: `troque [${conteudo}] por ${atalho} e o padrão respira`,
        });
      }
    }
    const simples = normalizada.replace(/\\./g, "").replace(/[a-z]-[a-z]|[A-Z]-[A-Z]|[0-9]-[0-9]/g, "");
    const vistos = new Set<string>();
    let duplicado = "";
    for (const ch of simples) {
      if (vistos.has(ch)) duplicado = ch;
      vistos.add(ch);
    }
    if (duplicado) {
      achados.push({
        tipo: "classe-duplicada",
        gravidade: "baixa",
        mensagem: `'${duplicado}' aparece duas vezes em [${conteudo}]`,
        sugestao: "remova a repetição da classe",
      });
    }
    if (p.flags.includes("i") && /a-z/.test(conteudo) && /A-Z/.test(conteudo)) {
      achados.push({
        tipo: "classe-redundante",
        gravidade: "baixa",
        mensagem: `[${conteudo}] lista minúsculas e maiúsculas com a flag i ligada`,
        sugestao: "com i, basta um dos intervalos",
      });
    }
  }

  // Escapes suspeitos e ponto solto.
  let emClasse = false;
  const escapesSuspeitos = new Set<string>();
  for (let i = 0; i < padrao.length; i++) {
    const c = padrao[i];
    if (c === "\\") {
      const e = padrao[i + 1] ?? "";
      if (emClasse && (e === "." || e === "+" || e === "*" || e === "(" || e === ")")) {
        escapesSuspeitos.add(`\\${e} dentro de classe não precisa de escape`);
      }
      if (!emClasse && (e === "A" || e === "z") && p.origem !== "re.compile" && p.origem !== "re.funcao") {
        escapesSuspeitos.add(`\\${e} é âncora do Python; no JavaScript vira a letra '${e}'`);
      }
      if (/^[a-zA-Z]$/.test(e) && !"dDwWsSbBfnrtv0xuUkpPAGzZ".includes(e) && !emClasse) {
        escapesSuspeitos.add(`\\${e} não é escape conhecido; em modo unicode isso é erro`);
      }
      i++;
      continue;
    }
    if (c === "[") emClasse = true;
    else if (c === "]") emClasse = false;
    else if (!emClasse && c === ".") {
      const antes = padrao[i - 1] ?? "";
      const depois = padrao[i + 1] ?? "";
      if (/[A-Za-z0-9]/.test(antes) && /[A-Za-z0-9]/.test(depois)) {
        escapesSuspeitos.add("ponto solto entre letras/números aceita qualquer caractere (ex.: exemploXcom)");
      }
    }
    if (!emClasse && (c === "^" || c === "$") && (padrao[i + 1] === "+" || padrao[i + 1] === "*")) {
      escapesSuspeitos.add(`quantificador depois de âncora '${c}' não faz sentido`);
    }
  }
  for (const mensagem of escapesSuspeitos) {
    achados.push({
      tipo: "escape-suspeito",
      gravidade: "baixa",
      mensagem,
      sugestao: "revise o escape: ponto literal é \\., âncora é ^/$ e classe dispensa a maioria dos escapes",
    });
  }

  // Lookahead quantificado.
  for (const g of grupos) {
    if (g.lookahead && quantificadorRepete(g.quantificador)) {
      achados.push({
        tipo: "lookahead-quantificado",
        gravidade: "media",
        mensagem: "lookahead com quantificador: repetir uma asserção de largura zero não avança a leitura",
        sugestao: "remova o quantificador do lookahead",
      });
      break;
    }
  }

  return achados;
}

// ---------------------------------------------------------------------
// Medição adversarial em processo isolado
// ---------------------------------------------------------------------

const SCRIPT_MEDICAO = `
let dados = "";
process.stdin.on("data", (d) => { dados += d; });
process.stdin.on("end", () => {
  const { padrao, flags, entradas } = JSON.parse(dados);
  let re;
  try { re = new RegExp(padrao, flags); }
  catch (e) { console.log(JSON.stringify({ erro: String(e && e.message || e) })); return; }
  for (const entrada of entradas) {
    const t0 = performance.now();
    re.lastIndex = 0;
    re.test(entrada.texto);
    const ms = performance.now() - t0;
    console.log(JSON.stringify({ tamanho: entrada.tamanho, ms }));
  }
});
`;

/** Caractere de repetição adversarial derivado do próprio padrão. */
export function caractereAdversarial(padrao: string): string {
  if (/\\d|\[0-9\]/.test(padrao)) return "5";
  const classe = /\[([^\]]+)\]/.exec(padrao);
  if (classe) {
    const m = /([A-Za-z])-[A-Za-z]/.exec(classe[1]);
    if (m) return m[1];
    const letra = /[A-Za-z]/.exec(classe[1]);
    if (letra) return letra[0];
  }
  const literal = /[A-Za-z]/.exec(padrao.replace(/\\./g, ""));
  return literal ? literal[0] : "a";
}

export function entradasAdversariais(
  padrao: string,
  tamanhos: number[] = [16, 24, 32, 40],
): { tamanho: number; texto: string }[] {
  const ch = caractereAdversarial(padrao);
  // Repetição longa + terminador que faz a tentativa falhar no fim:
  // é aí que o backtracking reparte a entrada de todas as maneiras.
  return tamanhos.map((tamanho) => ({
    tamanho,
    texto: ch.repeat(tamanho) + "!",
  }));
}

export function medirPadrao(
  padrao: string,
  flags: string,
  limiteMs = 1500,
  tamanhos: number[] = [16, 24, 32, 40],
): Medicao {
  const traduzido = traduzirParaJs(padrao, flags);
  const entradas = entradasAdversariais(padrao, tamanhos);
  const resultado = spawnSync(process.execPath, ["-e", SCRIPT_MEDICAO], {
    input: JSON.stringify({ padrao: traduzido.padrao, flags: traduzido.flags, entradas }),
    encoding: "utf-8",
    timeout: limiteMs,
    maxBuffer: 1024 * 1024,
  });
  const tempos: { tamanho: number; ms: number }[] = [];
  let erroCompilacao = false;
  for (const linha of (resultado.stdout ?? "").split("\n")) {
    if (!linha.trim()) continue;
    try {
      const obj = JSON.parse(linha) as { tamanho?: number; ms?: number; erro?: string };
      if (obj.erro) erroCompilacao = true;
      else if (typeof obj.tamanho === "number" && typeof obj.ms === "number") {
        tempos.push({ tamanho: obj.tamanho, ms: obj.ms });
      }
    } catch {
      // linha parcial de processo morto pelo limite: ignora
    }
  }
  const estourou =
    !erroCompilacao &&
    tempos.length < entradas.length &&
    (resultado.error !== undefined || resultado.signal !== null);
  let crescimento: Medicao["crescimento"] = "inconclusivo";
  if (estourou) crescimento = "explosivo";
  else if (tempos.length >= 2) {
    const primeiro = Math.max(tempos[0].ms, 0.01);
    const ultimo = tempos[tempos.length - 1].ms;
    crescimento = ultimo > 20 && ultimo / primeiro > 8 ? "superlinear" : "linear";
  }
  return {
    tamanhos: tempos.map((t) => t.tamanho),
    temposMs: tempos.map((t) => Math.round(t.ms * 100) / 100),
    estourou,
    limiteMs,
    crescimento,
  };
}

// ---------------------------------------------------------------------
// Relatório
// ---------------------------------------------------------------------

export function riscoDePontos(pontos: number): Risco {
  if (pontos >= 45) return "critico";
  if (pontos >= 30) return "alto";
  if (pontos >= 15) return "medio";
  if (pontos > 0) return "baixo";
  return "seguro";
}

export function analisarArquivos(
  fontes: ArquivoFonte[],
  opcoes: OpcoesAnalise = {},
): Relatorio {
  const medir = opcoes.medir ?? true;
  const limiteMs = opcoes.limiteMs ?? 1500;
  const maxMedidos = opcoes.maxMedidos ?? 60;
  const padroes: PadraoAnalisado[] = [];
  for (const fonte of fontes) {
    if (!extensaoSuportada(fonte.nome)) continue;
    padroes.push(...extrairPadroes(fonte));
  }
  let medidos = 0;
  for (const p of padroes) {
    p.achados = auditarPadrao(p);
    p.pontos = Math.min(
      100,
      p.achados.reduce((soma, a) => soma + PONTOS[a.gravidade], 0),
    );
    p.risco = riscoDePontos(p.pontos);
    if (medir && medidos < maxMedidos) {
      p.medicao = medirPadrao(p.padrao, p.flags, limiteMs);
      medidos++;
      // Estourar o limite confirma o laço: sobe o risco na hora.
      if (p.medicao.estourou && p.risco !== "critico") {
        p.pontos = Math.max(p.pontos, 45);
        p.risco = "critico";
      }
    }
  }
  const conta = (risco: Risco) => padroes.filter((p) => p.risco === risco).length;
  const porTipo: Record<string, number> = {};
  for (const p of padroes) {
    for (const a of p.achados) porTipo[a.tipo] = (porTipo[a.tipo] ?? 0) + 1;
  }
  const criticos = conta("critico");
  const altos = conta("alto");
  const medios = conta("medio");
  const baixos = conta("baixo");
  const nota = Math.max(
    0,
    Math.min(100, 100 - criticos * 20 - altos * 10 - medios * 5 - baixos * 2),
  );
  return {
    padroes,
    totais: {
      arquivos: fontes.filter((f) => extensaoSuportada(f.nome)).length,
      padroes: padroes.length,
      achados: padroes.reduce((s, p) => s + p.achados.length, 0),
      criticos,
      altos,
      medios,
      baixos,
      seguros: conta("seguro"),
      estouraram: padroes.filter((p) => p.medicao.estourou).length,
    },
    porTipo,
    nota,
  };
}
