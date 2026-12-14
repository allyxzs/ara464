# Changelog — ARA 464 · Laço

## 1.0.0 — 2026-12-14

- Primeira versão do auditor local de expressões regulares.
- Extração de literais `/.../` e `new RegExp` (JS/TS), `re.compile` e
  funções `re.*` (Python) e chaves `pattern`/`regex` de config
  (YAML/TOML/INI/JSON), sempre com arquivo:linha de evidência.
- Heurísticas: quantificador aninhado, alternação sobreposta,
  `.*` ganancioso repetido ou com fecho, grupo de captura sem
  referência, backreference inexistente, validação sem âncora,
  precedência de alternação, classe redundante/duplicada, escape
  suspeito, ponto solto, lookahead quantificado e padrão inválido.
- Medição adversarial de cada padrão em processo filho isolado, com
  entradas geradas localmente e limite de tempo; o código auditado
  nunca é executado e nada sai da máquina.
- CLI `demo`/`scan`/`serve`/`grafico`/`help`, API JSON em
  `127.0.0.1:4640` e bastidor de bordado interativo (alfinetes,
  nós por risco, bilros e etiquetas de tecido), 100% offline.
- TypeScript no Node 22+ com type stripping nativo, zero dependências.
