# ARA 464 · Laço

![Demonstração do ARA 464 Laço: bastidor de bordado de madeira com parafuso de aperto, linho com grade de ponto cruz, dez nós coloridos com alfinetes de cabeça de vidro, bilros nas bordas e etiqueta marcando nota 41/100, 10 padrões e 9 achados](assets/demo.gif)

<p align="center">
  <img src="assets/logo.svg" width="120" alt="Logo do ARA 464 Laço: bastidor com nó vermelho apertado e alfinete">
</p>

<p align="center"><strong>Nenhum laço aperta o processo.</strong></p>

O **Laço** é um auditor local de expressões regulares. Ele varre o seu
código na sua máquina — literais `/.../` e `new RegExp` em
TypeScript/JavaScript, `re.compile` e as funções `re.*` no Python,
chaves `pattern`/`regex` em YAML/TOML/INI/JSON — e aponta, com
arquivo:linha de evidência, os nós que podem apertar o processo:
quantificador aninhado, alternação sobreposta, `.*` ganancioso
repetido, validação sem âncora e companhia. Depois ele ainda testa
cada padrão contra entradas adversariais geradas localmente, num
processo filho isolado com limite de tempo, para ver se o laço aperta
de verdade. **Nada sai da máquina, não há rede, e o código auditado
nunca é executado** — só os padrões.

Faz parte da família **ARA 4xx**: ferramentas de dev locais e privadas,
cada número um agente especialista que roda na sua máquina, sem mandar
seu código pra nuvem.

![Print do bastidor do Laço com os dez nós do exemplo, bilros de madeira e a etiqueta do padrão que estourou a medição](assets/print.png)

## O que ele procura

| Achado | Gravidade | O nó |
| --- | --- | --- |
| `quantificador-aninhado` | crítica | grupo repetido contendo outro quantificador — `([a-z]+)+`, o ReDoS clássico |
| `alternacao-sobreposta` | crítica | grupo repetido cujos ramos aceitam o mesmo começo — `(a\|aa)+` |
| `guloso-repetido` | alta | dois ou mais `.*`/`.+` no mesmo padrão devolvendo caracteres um ao outro |
| `backreference-inexistente` | alta | `\2` referenciando um grupo que não existe |
| `padrao-invalido` | alta | o padrão nem compila |
| `validacao-sem-ancora` | média | parece validação (e-mail, CEP, CPF…) mas falta `^` ou `$`: lixo em volta também passa |
| `guloso-com-fecho` | média | `.*` ganancioso antes de um fecho literal engole até o último fecho |
| `precedencia-alternacao` | média | `^a\|b$` lê-se `(^a)\|(b$)`, não `^(a\|b)$` |
| `lookahead-quantificado` | média | repetir asserção de largura zero não avança a leitura |
| `grupo-captura-sem-referencia` | baixa | grupo de captura que ninguém referencia — `(?:...)` respira melhor |
| `classe-redundante` | baixa | `[0-9]` é exatamente `\d`; `[a-zA-Z]` com flag `i` é exagero |
| `classe-duplicada` | baixa | o mesmo caractere duas vezes na classe |
| `escape-suspeito` | baixa | ponto solto entre letras (`exemplo.com` aceita `exemploXcom`), `\.` dentro de classe, `\A` no JavaScript |

Cada padrão recebe pontos pelas gravidades (crítica 45, alta 30,
média 15, baixa 5) e um risco: **crítico** (≥45), **alto** (≥30),
**médio** (≥15), **baixo** (>0) ou **seguro** (0). A nota do relatório
vai de 0 a 100, descontando 20 por padrão crítico, 10 por alto, 5 por
médio e 2 por baixo. Se um padrão **estoura o limite da medição
adversarial**, o risco dele sobe para crítico na hora — o laço apertou
na prática, não só na teoria.

## A medição adversarial

Heurística sozinha é palpite; o Laço mede. Para cada padrão ele gera
entradas adversariais a partir do próprio padrão — o caractere que ele
mais aceita, repetido 16/24/32/40 vezes e terminado com um `!` que faz
a tentativa falhar no fim, que é onde o backtracking reparte a entrada
de todas as maneiras — e roda o padrão contra elas num **processo
filho isolado do próprio agente**, com limite de 1500 ms por padrão. O
relatório classifica o crescimento como `linear`, `superlinear`,
`explosivo` (estourou o limite) ou `inconclusivo`. No máximo 60
padrões são medidos por varredura, para o scan não virar bordado
eterno; `--sem-medicao` pula essa etapa e fica só na heurística.

## A demo, com os números de verdade

`bin/ara464 demo` audita o bordado de exemplo embutido (os mesmos
arquivos de [`exemplo/`](exemplo/)): um `cadastro.ts` com e-mail
catastrófico herdado de tutorial, CEP sem âncora, um padrão seguro,
uma URL cheia de grupo inútil e um `(a|aa)+$`; um `validacao.py` com
telefone e nome caprichados, token com classe redundante e um
`.*erro.*`; e um `config.yaml` com slug bem ancorado.

```
ARA 464 · Laço — bordado de exemplo
nota 41/100 · 10 padrões em 3 arquivos · 9 achados (2 críticos, 1 altos, 1 médios, 2 baixos, 4 seguros) · 1 estourou(aram) na medição adversarial

[CRÍTICO] cadastro.ts:2 (literal) /^([a-zA-Z0-9_\.\-])+\@(([a-zA-Z0-9\-])+\.)+([a-zA-Z0-9]{2,4})+$/
  - critica · quantificador-aninhado: grupo repetido contendo outro quantificador...
  - baixa · grupo-captura-sem-referencia: 4 grupo(s) de captura sem backreference
  - baixa · escape-suspeito: \. dentro de classe não precisa de escape

[MÉDIO] cadastro.ts:3 (literal) /\d{5}-\d{3}/
  - media · validacao-sem-ancora: parece validação, mas falta ^ no início e $ no fim

[CRÍTICO] cadastro.ts:6 (RegExp) /(a|aa)+$/
  - critica · alternacao-sobreposta: grupo repetido com alternação cujos ramos aceitam o mesmo começo
  medição adversarial: estourou o limite de 1500 ms — crescimento explosivo
```

Resumo da demo: **nota 41/100, 10 padrões, 9 achados, 2 críticos,
1 alto, 1 médio, 2 baixos, 4 seguros** — e o `(a|aa)+$` estourando os
1500 ms da medição com 40 caracteres repetidos. Os tempos exatos variam
com a máquina; as contagens e classificações, não.

![Gráfico determinístico do bordado de exemplo: bastidor com um nó por padrão, contagens por risco em ponto cruz e nota 41/100](assets/grafico.svg)

## Como rodar

Pré-requisito: **Node 22 ou mais novo** (o Laço é TypeScript com type
stripping nativo, zero dependências, sem etapa de build).

```sh
bin/ara464 demo                    # audita o exemplo embutido
bin/ara464 demo --json             # o mesmo, em JSON
bin/ara464 scan meu-projeto/       # audita a pasta, recursivo
bin/ara464 scan src/validacao.ts   # ou um arquivo só
bin/ara464 scan . --json           # relatório em JSON
bin/ara464 scan . --sem-medicao    # só heurística, sem teste adversarial
bin/ara464 serve                   # bastidor web em http://127.0.0.1:4640
bin/ara464 grafico                 # imprime assets/grafico.svg
bin/ara464 help                    # ajuda completa
```

O `scan` ignora `node_modules`, `.git`, `dist`, `build`, `coverage`,
`.next`, `vendor`, `__pycache__` e `.venv`, pula arquivos com mais de
2 MiB e aceita `.ts/.js/.jsx/.tsx/.mjs/.cjs/.mts/.cts`, `.py` e
`.yaml/.yml/.toml/.ini/.json`. Códigos de saída: `0` com nota de 70 ou
mais, `1` abaixo de 70 (dá para pendurar no CI), `2` uso incorreto ou
pasta ilegível.

## O bastidor web

`bin/ara464 serve` sobe o bastidor em **http://127.0.0.1:4640** — só
nesta máquina, página única 100% offline, sem CDN nem fonte externa:
linho com trama, aro de madeira com parafuso de aperto, bilros
pendurados nas bordas e um nó por padrão, com alfinete de cabeça de
vidro marcando cada um. Nó vermelho apertado é risco crítico; nó verde
frouxo é padrão seguro.

- **Passar o mouse num alfinete** acende o fio dele e a etiqueta
  correspondente, com a evidência (arquivo:linha, padrão, contexto,
  achados, sugestões e a medição).
- **Clicar num nó** filtra as etiquetas pelo risco dele; clicar de novo
  desfaz. Os botões de filtro fazem o mesmo.
- **Colar um retalho seu**: cole código TypeScript/JavaScript, Python
  ou YAML na caixa e o Laço audita na hora, sem sair da máquina.

### API JSON

| Rota | Método | O que faz |
| --- | --- | --- |
| `/` | GET | o bastidor (HTML) |
| `/api/saude` | GET | `{ ok, servico: "ara464-laco", versao, local: true }` |
| `/api/demo` | GET | relatório completo do exemplo embutido |
| `/api/scan` | POST | audita `{ arquivos: [{ nome, conteudo }] }` (até 200 arquivos, corpo até 1 MiB) |

Erros em JSON: `400` pedido inválido (JSON quebrado, lista vazia,
extensão não suportada), `404` rota desconhecida, `405` método errado
em rota conhecida (com cabeçalho `Allow`).

```sh
curl -s http://127.0.0.1:4640/api/saude
curl -s -X POST http://127.0.0.1:4640/api/scan \
  -H 'Content-Type: application/json' \
  -d '{"arquivos":[{"nome":"a.ts","conteudo":"const validaCep = /\\d{5}-\\d{3}/;"}]}'
```

## Testes

```sh
make test        # ou: node --test tests/*.test.ts
make demo        # a demonstração
make check       # testes + gráfico byte a byte + demo
make assets      # regenera print.png e demo.gif (PIL)
```

A suíte cobre extração (literal vs. divisão, comentários, strings,
`RegExp`, `re.*`, config), cada heurística, a medição isolada
(padrão seguro linear, `(a|aa)+` estourando o limite, padrão inválido
inconclusivo), os valores-âncora da demo, o `grafico.svg` byte a byte,
a CLI via processo filho e a API inteira (200/400/404/405).

## Estrutura

```
ara464/
├── bin/ara464            lançador (sh → node src/main.ts)
├── src/
│   ├── analisador.ts     extração, heurísticas e medição adversarial
│   ├── exemplo.ts        o bordado de demonstração embutido
│   ├── grafico.ts        SVG determinístico do exemplo
│   ├── pagina.ts         o bastidor de bordado (HTML/CSS/JS offline)
│   ├── servidor.ts       HTTP local + API JSON
│   └── main.ts           CLI demo/scan/serve/grafico/help
├── exemplo/              cadastro.ts, validacao.py, config.yaml
├── assets/               logo.svg, grafico.svg, demo.gif, print.png
├── tests/                analisador, CLI e servidor (node:test)
├── tools/gerar_assets.py print e GIF via PIL
├── Makefile · package.json · CHANGELOG.md · LICENSE
└── .github/workflows/ci.yml
```

## Limitações honestas

- É **heurística + medição local**, não prova formal de ReDoS. Um
  padrão pode ser perigoso sem disparar nenhuma regra, e outro pode
  disparar regra e ser inofensivo no seu contexto (entrada curta,
  origem confiável). O Laço aponta onde olhar; quem decide é você.
- A medição usa **uma família de entradas adversariais** (repetição +
  terminador que falha) e o motor de regex do Node. Padrões do Python
  são traduzidos para a sintaxe do JavaScript para medir — a
  classificação pode diferir do `re` de verdade, e construções sem
  equivalente viram `inconclusivo`.
- A extração é **textual**: regex montada por concatenação, vinda de
  variável ou de biblioteca não aparece; template literal com `${}`
  também não. Literais são distinguidos de divisão por contexto, o que
  acerta o uso comum, mas não é um parser completo da linguagem.
- "Parece validação" é inferido do nome/contexto e do formato do
  padrão; busca livre legítima pode ser marcada como sem âncora
  (`re.search`/`findall` são poupados).
- Grupo de captura sem backreference pode ser exatamente o que quem lê
  o resultado quer — por isso é só um achado baixo, um convite a
  conferir.

## Licença

MIT © 2026 allyxzs — veja [LICENSE](LICENSE).
