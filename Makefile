# Makefile do ARA 464 Laço — expressões regulares em TypeScript.
# Node 22+ com type stripping nativo: sem build, sem dependências.

.PHONY: build test demo grafico serve assets check clean

build:
	./bin/ara464 --version

test:
	node --test tests/*.test.ts

demo:
	./bin/ara464 demo

grafico:
	./bin/ara464 grafico > assets/grafico.svg

serve:
	./bin/ara464 serve

assets:
	python3 tools/gerar_assets.py

check: test
	./bin/ara464 grafico > /tmp/ara464-grafico-check.svg
	diff assets/grafico.svg /tmp/ara464-grafico-check.svg
	./bin/ara464 demo > /dev/null

clean:
	rm -rf node_modules dist
