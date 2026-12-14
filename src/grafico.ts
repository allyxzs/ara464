// grafico.ts — SVG determinístico do bordado de exemplo (820x460).
// Mesma entrada, mesmos bytes: o CI regenera e compara com o arquivo.
// Só entram contagens da heurística; tempos de medição ficam fora.

import { analisarArquivos } from "./analisador.ts";
import type { Risco } from "./analisador.ts";
import { FONTES_EXEMPLO } from "./exemplo.ts";

const COR_RISCO: Record<Risco, string> = {
  critico: "#b3402a",
  alto: "#d97b29",
  medio: "#d9a441",
  baixo: "#3e6d9c",
  seguro: "#4d7c5f",
};

function escapar(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function gerarGrafico(): string {
  const relatorio = analisarArquivos(FONTES_EXEMPLO, { medir: false });
  const t = relatorio.totais;
  const partes: string[] = [];
  partes.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="820" height="460" viewBox="0 0 820 460" role="img" aria-label="Bastidor do exemplo: ${t.padroes} padrões, ${t.achados} achados, nota ${relatorio.nota} de 100">`,
  );
  // Linho com trama.
  partes.push(`<rect width="820" height="460" fill="#f3ead8"/>`);
  for (let x = 0; x < 820; x += 7) {
    partes.push(`<line x1="${x}" y1="0" x2="${x}" y2="460" stroke="#e9dcbf" stroke-width="1"/>`);
  }
  for (let y = 0; y < 460; y += 7) {
    partes.push(`<line x1="0" y1="${y}" x2="820" y2="${y}" stroke="#eee2c8" stroke-width="1"/>`);
  }
  partes.push(
    `<text x="36" y="46" font-family="Georgia, serif" font-size="28" font-weight="bold" fill="#4a3421">ARA 464 · Laço</text>`,
  );
  partes.push(
    `<text x="36" y="70" font-family="Georgia, serif" font-size="15" font-style="italic" fill="#7a5c38">Nenhum laço aperta o processo — o bordado de exemplo</text>`,
  );
  partes.push(
    `<text x="784" y="46" text-anchor="end" font-family="Georgia, serif" font-size="22" font-weight="bold" fill="#b3402a">nota ${relatorio.nota}/100</text>`,
  );
  partes.push(
    `<text x="784" y="70" text-anchor="end" font-family="Georgia, serif" font-size="14" fill="#7a5c38">${t.padroes} padrões · ${t.achados} achados</text>`,
  );

  // Bastidor de madeira: dois aros e o parafuso de aperto.
  const cx = 238;
  const cy = 262;
  const r = 150;
  partes.push(`<circle cx="${cx}" cy="${cy}" r="${r + 13}" fill="none" stroke="#8a5f36" stroke-width="13"/>`);
  partes.push(`<circle cx="${cx}" cy="${cy}" r="${r + 13}" fill="none" stroke="#a97a48" stroke-width="4" stroke-dasharray="3 9"/>`);
  partes.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="#faf3e0" stroke="#6d4a26" stroke-width="2"/>`);
  partes.push(`<rect x="${cx - 13}" y="${cy - r - 44}" width="26" height="34" rx="4" fill="#9c9c9c" stroke="#6f6f6f" stroke-width="2"/>`);
  partes.push(`<circle cx="${cx}" cy="${cy - r - 48}" r="10" fill="none" stroke="#6f6f6f" stroke-width="4"/>`);
  // Grade de ponto cruz dentro do bastidor.
  for (let gx = cx - r + 18; gx < cx + r - 8; gx += 18) {
    partes.push(`<line x1="${gx}" y1="${cy - r + 14}" x2="${gx}" y2="${cy + r - 14}" stroke="#e7d9b8" stroke-width="1"/>`);
  }
  for (let gy = cy - r + 18; gy < cy + r - 8; gy += 18) {
    partes.push(`<line x1="${cx - r + 14}" y1="${gy}" x2="${cx + r - 14}" y2="${gy}" stroke="#e7d9b8" stroke-width="1"/>`);
  }

  // Um nó por padrão, em espiral: nó apertado e vermelho = risco alto.
  relatorio.padroes.forEach((p, i) => {
    const angulo = (i / relatorio.padroes.length) * Math.PI * 2 - Math.PI / 2;
    const raio = 52 + (i % 3) * 34;
    const x = Math.round(cx + Math.cos(angulo) * raio);
    const y = Math.round(cy + Math.sin(angulo) * raio * 0.92);
    const cor = COR_RISCO[p.risco];
    const aperto = p.risco === "critico" ? 15 : p.risco === "alto" ? 12 : 9;
    // O fio vem da borda do aro até o alfinete, como na renda de bilro.
    const bx = Math.round(cx + Math.cos(angulo) * (r - 6));
    const by = Math.round(cy + Math.sin(angulo) * (r - 6) * 0.96);
    partes.push(
      `<path d="M ${bx} ${by} Q ${Math.round((bx + x) / 2 + 18)} ${Math.round((by + y) / 2 - 22)} ${x} ${y}" fill="none" stroke="${cor}" stroke-width="2.4" opacity="0.75"/>`,
    );
    partes.push(
      `<path d="M ${x - aperto} ${y} a ${aperto} ${Math.round(aperto * 0.72)} 0 1 1 ${aperto * 2} 0 a ${aperto} ${Math.round(aperto * 0.72)} 0 1 1 ${-aperto * 2} 0" fill="none" stroke="${cor}" stroke-width="3"/>`,
    );
    // Alfinete com cabeça de vidro.
    partes.push(`<line x1="${x + 9}" y1="${y - 20}" x2="${x}" y2="${y}" stroke="#8d8d8d" stroke-width="2"/>`);
    partes.push(`<circle cx="${x + 11}" cy="${y - 23}" r="6" fill="${cor}" stroke="#ffffff" stroke-width="1.6"/>`);
    partes.push(
      `<text x="${x}" y="${y + 30}" text-anchor="middle" font-family="Georgia, serif" font-size="11.5" fill="#5d4630">${escapar(p.arquivo.split(".").pop() ?? "")}:${p.linha}</text>`,
    );
  });

  // Bilros de madeira nas bordas.
  for (const [bx, by, cor] of [
    [52, 150, "#b3402a"], [52, 250, "#3e6d9c"], [52, 350, "#4d7c5f"],
    [424, 150, "#d9a441"], [424, 250, "#b3402a"], [424, 350, "#3e6d9c"],
  ] as [number, number, string][]) {
    partes.push(`<rect x="${bx - 5}" y="${by - 42}" width="10" height="84" rx="5" fill="#c9a06a" stroke="#8a5f36" stroke-width="1.6"/>`);
    partes.push(`<circle cx="${bx}" cy="${by - 46}" r="8" fill="#a97a48" stroke="#8a5f36" stroke-width="1.6"/>`);
    for (let volta = -3; volta <= 3; volta++) {
      partes.push(`<line x1="${bx - 6}" y1="${by + volta * 6}" x2="${bx + 6}" y2="${by + volta * 6 + 3}" stroke="${cor}" stroke-width="3"/>`);
    }
    partes.push(`<path d="M ${bx + 6} ${by + 18} q 30 12 44 -6" fill="none" stroke="${cor}" stroke-width="2"/>`);
  }

  // Legenda bordada à direita: contagens por risco.
  const linhas: [string, number, Risco][] = [
    ["críticos", t.criticos, "critico"],
    ["altos", t.altos, "alto"],
    ["médios", t.medios, "medio"],
    ["baixos", t.baixos, "baixo"],
    ["seguros", t.seguros, "seguro"],
  ];
  partes.push(
    `<text x="486" y="128" font-family="Georgia, serif" font-size="17" font-weight="bold" fill="#4a3421">nós por risco</text>`,
  );
  linhas.forEach(([rotulo, valor, risco], i) => {
    const y = 158 + i * 40;
    const cor = COR_RISCO[risco];
    // Ponto cruz: um X por unidade, no mínimo um contorno.
    if (valor === 0) {
      partes.push(`<rect x="486" y="${y - 13}" width="16" height="16" fill="none" stroke="#cbb98f" stroke-width="1.6" stroke-dasharray="3 3"/>`);
    }
    for (let k = 0; k < valor; k++) {
      const x = 486 + k * 24;
      partes.push(`<path d="M ${x} ${y - 13} l 16 16 M ${x + 16} ${y - 13} l -16 16" stroke="${cor}" stroke-width="3.4" stroke-linecap="round"/>`);
    }
    partes.push(
      `<text x="612" y="${y}" font-family="Georgia, serif" font-size="15" fill="#5d4630">${valor} ${rotulo}</text>`,
    );
  });
  partes.push(
    `<text x="486" y="392" font-family="Georgia, serif" font-size="13.5" font-style="italic" fill="#7a5c38">nó apertado, processo apertado:</text>`,
  );
  partes.push(
    `<text x="486" y="414" font-family="Georgia, serif" font-size="13.5" font-style="italic" fill="#7a5c38">quantificador aninhado e alternação</text>`,
  );
  partes.push(
    `<text x="486" y="436" font-family="Georgia, serif" font-size="13.5" font-style="italic" fill="#7a5c38">sobreposta são os nós vermelhos.</text>`,
  );

  partes.push(`</svg>`);
  return partes.join("\n") + "\n";
}
