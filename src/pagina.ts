// pagina.ts — o bastidor de bordado do ARA 464 Laço.
// Página única, 100% offline: linho com trama em CSS, fios e nós em
// SVG desenhado à mão, bilros de madeira nas bordas e alfinetes com
// cabeça de vidro marcando cada padrão. Sem CDN, sem fonte externa.

export const PAGINA = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ARA 464 · Laço — nenhum laço aperta o processo</title>
<style>
  :root{
    --linho:#f3ead8; --linho-claro:#faf3e0; --tinta:#4a3421;
    --tinta-suave:#7a5c38; --madeira:#8a5f36; --madeira-clara:#c9a06a;
    --critico:#b3402a; --alto:#d97b29; --medio:#d9a441;
    --baixo:#3e6d9c; --seguro:#4d7c5f;
  }
  *{box-sizing:border-box}
  body{
    margin:0; color:var(--tinta);
    font-family:Georgia,"Times New Roman",serif;
    background:
      repeating-linear-gradient(0deg, rgba(190,160,105,.14) 0 1px, transparent 1px 7px),
      repeating-linear-gradient(90deg, rgba(190,160,105,.14) 0 1px, transparent 1px 7px),
      var(--linho);
    padding:26px 18px 60px;
  }
  header{max-width:1060px;margin:0 auto 8px;text-align:center}
  h1{
    font-family:"Segoe Script","Brush Script MT",cursive;
    font-size:52px;margin:0;font-weight:600;color:var(--tinta);
  }
  h1 .numero{font-family:Georgia,serif;font-size:26px;letter-spacing:.35em;color:var(--critico)}
  .slogan{font-style:italic;color:var(--tinta-suave);font-size:18px;margin:2px 0 0}
  .nota-linha{margin:10px 0 0;font-size:16px}
  .nota-linha b{color:var(--critico);font-size:22px}
  main{
    max-width:1060px;margin:18px auto 0;display:grid;
    grid-template-columns:470px 1fr;gap:30px;align-items:start;
  }
  @media (max-width:920px){main{grid-template-columns:1fr}}
  /* ---------- bastidor ---------- */
  .bastidor-wrap{position:relative;width:470px;max-width:100%;margin:0 auto}
  .parafuso{
    position:absolute;left:50%;top:-16px;transform:translateX(-50%);
    width:30px;height:38px;background:linear-gradient(90deg,#8d8d8d,#c9c9c9,#8d8d8d);
    border:2px solid #6f6f6f;border-radius:5px;z-index:3;
  }
  .parafuso::before{
    content:"";position:absolute;left:50%;top:-24px;transform:translateX(-50%);
    width:22px;height:22px;border:5px solid #6f6f6f;border-radius:50%;
  }
  .bastidor{
    position:relative;width:440px;height:440px;max-width:94vw;aspect-ratio:1;
    margin:22px auto 0;border-radius:50%;
    border:16px solid var(--madeira);
    outline:3px dashed #a97a48;outline-offset:-11px;
    background:
      repeating-linear-gradient(0deg, rgba(190,160,105,.18) 0 1px, transparent 1px 18px),
      repeating-linear-gradient(90deg, rgba(190,160,105,.18) 0 1px, transparent 1px 18px),
      var(--linho-claro);
    box-shadow:0 14px 28px rgba(74,52,33,.28), inset 0 0 40px rgba(190,160,105,.35);
  }
  .bastidor svg{position:absolute;inset:0;width:100%;height:100%}
  .fio{fill:none;stroke-width:2.6;opacity:.55;transition:opacity .15s,stroke-width .15s}
  .no{fill:none;stroke-width:3.4;cursor:pointer;transition:stroke-width .15s}
  .alfinete{cursor:pointer}
  .alfinete .haste{stroke:#8d8d8d;stroke-width:2.4}
  .alfinete .cabeca{stroke:#fff;stroke-width:1.8;transition:r .15s}
  .destaque .fio{opacity:.14}
  .destaque .fio.aceso{opacity:1;stroke-width:4.4}
  .destaque .no{opacity:.25}
  .destaque .no.aceso{opacity:1;stroke-width:5.2}
  .legenda-no{
    font-family:Georgia,serif;font-size:12.5px;fill:#5d4630;text-anchor:middle;
  }
  /* bilros pendurados nas bordas */
  .bilro{position:absolute;top:120px;width:16px;height:150px;z-index:2}
  .bilro.esq{left:-6px}.bilro.dir{right:-6px}
  .bilro .corpo{
    position:absolute;left:3px;top:22px;width:10px;height:128px;border-radius:5px;
    background:linear-gradient(90deg,#a97a48,var(--madeira-clara),#a97a48);
    border:1.6px solid var(--madeira);
  }
  .bilro .cabeca-bilro{
    position:absolute;left:0;top:6px;width:16px;height:16px;border-radius:50%;
    background:#a97a48;border:1.6px solid var(--madeira);
  }
  .bilro .enrolado{
    position:absolute;left:1px;top:64px;width:14px;height:44px;border-radius:4px;
    background:repeating-linear-gradient(178deg, var(--cor-fio) 0 4px, rgba(0,0,0,.18) 4px 6px);
  }
  .bilro:nth-child(2){top:300px}
  /* ---------- etiquetas de tecido ---------- */
  .coluna h2{
    font-family:"Segoe Script","Brush Script MT",cursive;
    font-size:32px;margin:4px 0 6px;font-weight:600;
  }
  .filtros{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 16px}
  .filtro{
    font-family:Georgia,serif;font-size:14px;cursor:pointer;color:var(--tinta);
    background:var(--linho-claro);border:2px dashed var(--cor-fio,#b49b6d);
    padding:4px 13px;border-radius:3px;
  }
  .filtro[aria-pressed="true"]{background:var(--cor-fio,#b49b6d);color:#fff;border-style:solid}
  .etiqueta{
    position:relative;background:var(--linho-claro);
    border:2px dashed #b49b6d;border-left:10px solid var(--cor-fio);
    padding:12px 16px 12px 20px;margin:0 0 16px;
    box-shadow:2px 3px 0 rgba(74,52,33,.16);
    transform:rotate(-.35deg);
  }
  .etiqueta:nth-child(even){transform:rotate(.3deg)}
  .etiqueta.acesa{outline:3px solid var(--cor-fio);outline-offset:2px}
  .etiqueta .onde{font-size:13px;letter-spacing:.06em;color:var(--tinta-suave)}
  .etiqueta .risco{
    float:right;font-variant:small-caps;font-weight:bold;color:var(--cor-fio);
    border:2px solid var(--cor-fio);padding:0 8px;border-radius:3px;
    transform:rotate(2deg);background:rgba(255,255,255,.55);
  }
  .etiqueta code.padrao{
    display:block;font-family:"Courier New",monospace;font-size:15px;
    margin:6px 0;word-break:break-all;color:#33241a;
  }
  .etiqueta .contexto{
    font-family:"Courier New",monospace;font-size:12.5px;color:var(--tinta-suave);
    word-break:break-all;
  }
  .achado{margin:8px 0 0;font-size:15px;line-height:1.45}
  .achado .grav{font-variant:small-caps;font-weight:bold}
  .achado .sugestao{display:block;font-style:italic;color:var(--tinta-suave);font-size:14px}
  .medicao{margin:8px 0 0;font-size:13.5px;color:var(--tinta-suave)}
  .medicao b{color:var(--critico)}
  .seguro-msg{font-style:italic;color:var(--seguro);margin:6px 0 0}
  /* ---------- colar código ---------- */
  .colar{
    max-width:1060px;margin:34px auto 0;background:var(--linho-claro);
    border:2px dashed #b49b6d;padding:18px 22px;box-shadow:2px 3px 0 rgba(74,52,33,.16);
  }
  .colar h2{font-family:"Segoe Script","Brush Script MT",cursive;font-size:30px;margin:0 0 4px;font-weight:600}
  .colar p{margin:0 0 12px;color:var(--tinta-suave);font-style:italic}
  .colar label{font-size:14px}
  .colar select,.colar textarea{
    font-family:"Courier New",monospace;font-size:14px;color:var(--tinta);
    background:#fffdf4;border:1.6px solid #b49b6d;border-radius:3px;padding:7px 9px;
  }
  .colar textarea{width:100%;min-height:110px;margin-top:10px;resize:vertical}
  .colar button{
    margin-top:12px;font-family:Georgia,serif;font-size:16px;cursor:pointer;
    background:var(--critico);color:#fff;border:none;border-radius:3px;
    padding:9px 22px;box-shadow:2px 3px 0 rgba(74,52,33,.35);
  }
  .colar button:active{transform:translate(1px,2px);box-shadow:1px 1px 0 rgba(74,52,33,.35)}
  footer{
    max-width:1060px;margin:30px auto 0;text-align:center;
    color:var(--tinta-suave);font-style:italic;font-size:14px;
  }
  .oculto{display:none}
</style>
</head>
<body>
<header>
  <h1><span class="numero">ARA 464 ·</span> Laço</h1>
  <p class="slogan">Nenhum laço aperta o processo</p>
  <p class="nota-linha" id="resumo">passando a linha pela agulha…</p>
</header>

<main>
  <section class="bastidor-wrap" aria-label="Bastidor com um nó por padrão">
    <div class="parafuso" aria-hidden="true"></div>
    <div class="bilro esq" style="--cor-fio:var(--critico)" aria-hidden="true">
      <span class="cabeca-bilro"></span><span class="corpo"></span><span class="enrolado"></span>
    </div>
    <div class="bilro esq" style="--cor-fio:var(--baixo);top:300px" aria-hidden="true">
      <span class="cabeca-bilro"></span><span class="corpo"></span><span class="enrolado"></span>
    </div>
    <div class="bilro dir" style="--cor-fio:var(--medio)" aria-hidden="true">
      <span class="cabeca-bilro"></span><span class="corpo"></span><span class="enrolado"></span>
    </div>
    <div class="bilro dir" style="--cor-fio:var(--seguro);top:300px" aria-hidden="true">
      <span class="cabeca-bilro"></span><span class="corpo"></span><span class="enrolado"></span>
    </div>
    <div class="bastidor" id="bastidor">
      <svg id="desenho" viewBox="0 0 440 440" role="img"
           aria-label="Fios coloridos formando laços e nós; nó vermelho apertado é risco crítico"></svg>
    </div>
    <p style="text-align:center;font-style:italic;color:var(--tinta-suave)">
      passe o mouse num alfinete para acender o fio;<br>
      clique num nó para filtrar pelo risco dele.
    </p>
  </section>

  <section class="coluna">
    <h2>etiquetas do bordado</h2>
    <div class="filtros" id="filtros" role="group" aria-label="Filtrar por risco"></div>
    <div id="etiquetas"></div>
  </section>
</main>

<section class="colar">
  <h2>colar um retalho seu</h2>
  <p>cole código com regex e o Laço audita aqui mesmo, nesta máquina —
     nada é enviado a serviço nenhum.</p>
  <label>linguagem do retalho
    <select id="linguagem">
      <option value="retalho.ts">TypeScript / JavaScript</option>
      <option value="retalho.py">Python</option>
      <option value="retalho.yaml">YAML / config</option>
    </select>
  </label>
  <textarea id="retalho" spellcheck="false"
    placeholder="const EMAIL = /^([a-z]+)+@exemplo\\.com$/;"></textarea>
  <button id="auditar" type="button">passar pelo bastidor</button>
  <span id="erro-colar" role="alert" style="color:var(--critico);margin-left:12px"></span>
</section>

<footer>
  ARA 464 Laço · auditor local de expressões regulares · 127.0.0.1:4640 ·
  heurística + medição adversarial isolada, sem rede e sem executar o código auditado
</footer>

<script>
"use strict";
var CORES = {
  critico:"#b3402a", alto:"#d97b29", medio:"#d9a441",
  baixo:"#3e6d9c", seguro:"#4d7c5f"
};
var ROTULOS = {
  critico:"crítico", alto:"alto", medio:"médio", baixo:"baixo", seguro:"seguro"
};
var relatorioAtual = null;
var filtroAtual = "todos";

function esc(texto){
  return String(texto).replace(/&/g,"&amp;").replace(/</g,"&lt;")
    .replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

function desenharBastidor(relatorio){
  var svg = document.getElementById("desenho");
  var cx = 220, cy = 220;
  var partes = [];
  relatorio.padroes.forEach(function(p, i){
    var angulo = (i / Math.max(1, relatorio.padroes.length)) * Math.PI * 2 - Math.PI/2;
    var raio = 66 + (i % 3) * 44;
    var x = Math.round(cx + Math.cos(angulo) * raio);
    var y = Math.round(cy + Math.sin(angulo) * raio * 0.94);
    var cor = CORES[p.risco];
    var aperto = p.risco === "critico" ? 19 : p.risco === "alto" ? 15 : 11;
    var bx = Math.round(cx + Math.cos(angulo) * 196);
    var by = Math.round(cy + Math.sin(angulo) * 188);
    partes.push('<path class="fio" data-i="' + i + '" stroke="' + cor + '" d="M ' + bx + " " + by +
      " Q " + Math.round((bx+x)/2 + 22) + " " + Math.round((by+y)/2 - 28) + " " + x + " " + y + '"/>');
    partes.push('<ellipse class="no" data-i="' + i + '" data-risco="' + p.risco + '" cx="' + x + '" cy="' + y +
      '" rx="' + aperto + '" ry="' + Math.round(aperto*0.72) + '" stroke="' + cor + '">' +
      "<title>nó " + ROTULOS[p.risco] + " — clique para filtrar</title></ellipse>");
    partes.push('<g class="alfinete" data-i="' + i + '">' +
      '<line class="haste" x1="' + (x+12) + '" y1="' + (y-27) + '" x2="' + x + '" y2="' + y + '"/>' +
      '<circle class="cabeca" cx="' + (x+14) + '" cy="' + (y-31) + '" r="8" fill="' + cor + '"/>' +
      "<title>" + esc(p.arquivo) + ":" + p.linha + " — " + esc(p.padrao) + "</title></g>");
    partes.push('<text class="legenda-no" x="' + x + '" y="' + (y+38) + '">' +
      esc(p.arquivo.split(".").pop()) + ":" + p.linha + "</text>");
  });
  svg.innerHTML = partes.join("");
  var bastidor = document.getElementById("bastidor");
  svg.querySelectorAll(".alfinete").forEach(function(alfinete){
    alfinete.addEventListener("mouseenter", function(){
      acender(Number(alfinete.getAttribute("data-i")), true);
    });
    alfinete.addEventListener("mouseleave", function(){
      acender(Number(alfinete.getAttribute("data-i")), false);
    });
  });
  svg.querySelectorAll(".no").forEach(function(no){
    no.addEventListener("click", function(){
      var risco = no.getAttribute("data-risco");
      aplicarFiltro(filtroAtual === risco ? "todos" : risco);
    });
  });
  function acender(i, ligado){
    bastidor.classList.toggle("destaque", ligado);
    svg.querySelectorAll('[data-i="' + i + '"]').forEach(function(el){
      el.classList.toggle("aceso", ligado);
    });
    document.querySelectorAll(".etiqueta").forEach(function(et){
      et.classList.toggle("acesa", ligado && Number(et.getAttribute("data-i")) === i);
    });
  }
}

function desenharEtiquetas(relatorio){
  var caixa = document.getElementById("etiquetas");
  var visiveis = relatorio.padroes
    .map(function(p, i){ return {p:p, i:i}; })
    .filter(function(item){ return filtroAtual === "todos" || item.p.risco === filtroAtual; });
  if (visiveis.length === 0){
    caixa.innerHTML = '<p style="font-style:italic">nenhum nó com esse risco neste bordado.</p>';
    return;
  }
  caixa.innerHTML = visiveis.map(function(item){
    var p = item.p;
    var achados = p.achados.map(function(a){
      return '<p class="achado"><span class="grav" style="color:' + CORES[p.risco] + '">' +
        esc(a.gravidade) + " · " + esc(a.tipo) + "</span> — " + esc(a.mensagem) +
        '<span class="sugestao">ponto sugerido: ' + esc(a.sugestao) + "</span></p>";
    }).join("");
    var med = p.medicao || {};
    var medicao = "";
    if (med.tamanhos && med.tamanhos.length){
      medicao = '<p class="medicao">medição adversarial isolada: entradas de ' +
        med.tamanhos.join("/") + " caracteres repetidos" +
        (med.estourou
          ? " — <b>estourou o limite de " + med.limiteMs + " ms</b> (crescimento explosivo)"
          : " — crescimento " + esc(med.crescimento)) + "</p>";
    }
    return '<article class="etiqueta" data-i="' + item.i + '" style="--cor-fio:' + CORES[p.risco] + '">' +
      '<span class="risco">' + ROTULOS[p.risco] + "</span>" +
      '<span class="onde">' + esc(p.arquivo) + ":" + p.linha + " · " + esc(p.origem) + "</span>" +
      '<code class="padrao">/' + esc(p.padrao) + "/" + esc(p.flags) + "</code>" +
      '<span class="contexto">' + esc(p.contexto) + "</span>" +
      (achados || '<p class="seguro-msg">nó frouxo e bem dado: nenhum achado.</p>') +
      medicao + "</article>";
  }).join("");
}

function desenharFiltros(relatorio){
  var t = relatorio.totais;
  var opcoes = [
    ["todos", "todos os nós (" + t.padroes + ")", "#b49b6d"],
    ["critico", "críticos (" + t.criticos + ")", CORES.critico],
    ["alto", "altos (" + t.altos + ")", CORES.alto],
    ["medio", "médios (" + t.medios + ")", CORES.medio],
    ["baixo", "baixos (" + t.baixos + ")", CORES.baixo],
    ["seguro", "seguros (" + t.seguros + ")", CORES.seguro]
  ];
  document.getElementById("filtros").innerHTML = opcoes.map(function(o){
    return '<button type="button" class="filtro" data-risco="' + o[0] +
      '" style="--cor-fio:' + o[2] + '" aria-pressed="' + (filtroAtual === o[0]) + '">' +
      o[1] + "</button>";
  }).join("");
  document.querySelectorAll(".filtro").forEach(function(botao){
    botao.addEventListener("click", function(){
      aplicarFiltro(botao.getAttribute("data-risco"));
    });
  });
}

function aplicarFiltro(risco){
  filtroAtual = risco;
  if (relatorioAtual){
    desenharFiltros(relatorioAtual);
    desenharEtiquetas(relatorioAtual);
  }
}

function mostrar(relatorio, rotulo){
  relatorioAtual = relatorio;
  filtroAtual = "todos";
  var t = relatorio.totais;
  document.getElementById("resumo").innerHTML =
    esc(rotulo) + ": <b>nota " + relatorio.nota + "/100</b> · " + t.padroes +
    " padrões · " + t.achados + " achados · " + t.criticos + " nós críticos" +
    (t.estouraram ? " · " + t.estouraram + " estourou(aram) na medição" : "");
  desenharBastidor(relatorio);
  desenharFiltros(relatorio);
  desenharEtiquetas(relatorio);
}

fetch("/api/demo")
  .then(function(r){ return r.json(); })
  .then(function(relatorio){ mostrar(relatorio, "bordado de exemplo"); })
  .catch(function(){
    document.getElementById("resumo").textContent =
      "a linha escapou da agulha: /api/demo não respondeu.";
  });

document.getElementById("auditar").addEventListener("click", function(){
  var nome = document.getElementById("linguagem").value;
  var conteudo = document.getElementById("retalho").value;
  var erro = document.getElementById("erro-colar");
  erro.textContent = "";
  if (!conteudo.trim()){
    erro.textContent = "cole algum código primeiro.";
    return;
  }
  fetch("/api/scan", {
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify({arquivos:[{nome:nome, conteudo:conteudo}]})
  }).then(function(r){
    return r.json().then(function(dados){
      if (!r.ok) throw new Error(dados.erro || ("HTTP " + r.status));
      mostrar(dados, "seu retalho");
      document.getElementById("bastidor").scrollIntoView({behavior:"smooth"});
    });
  }).catch(function(e){ erro.textContent = e.message; });
});
</script>
</body>
</html>
`;
