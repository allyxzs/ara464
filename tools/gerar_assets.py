#!/usr/bin/env python3
"""Gera assets/print.png e assets/demo.gif (820x460) do ARA 464 Laço.

Desenha o bastidor de bordado do exemplo com PIL: aro de madeira com
parafuso de aperto, linho com trama e grade de ponto cruz, um nó por
padrão da demo (10 nós: 2 críticos vermelhos apertados, 1 alto,
1 médio, 2 baixos, 4 seguros), alfinetes de cabeça de vidro, bilros
de madeira nas bordas e a etiqueta com as contas reais (nota 41/100,
9 achados). No GIF o fio vermelho aperta o nó crítico e o alfinete
balança. Determinístico.
"""

import math
import os

from PIL import Image, ImageDraw, ImageFont

LARGURA, ALTURA = 820, 460
RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
FONTES = "/usr/share/fonts/truetype/dejavu"

LINHO = (243, 234, 216)
LINHO_CLARO = (250, 243, 224)
TRAMA = (233, 220, 191)
GRADE = (231, 217, 184)
MADEIRA = (138, 95, 54)
MADEIRA_CLARA = (201, 160, 106)
MADEIRA_ESCURA = (109, 74, 38)
TINTA = (74, 52, 33)
TINTA_SUAVE = (122, 92, 56)
CRITICO = (179, 64, 42)
ALTO = (217, 123, 41)
MEDIO = (217, 164, 65)
BAIXO = (62, 109, 156)
SEGURO = (77, 124, 95)

# (arquivo:linha, cor do risco, aperto do nó) — a demo de verdade.
NOS = [
    ("ts:2", CRITICO, 17),
    ("ts:3", MEDIO, 10),
    ("ts:4", SEGURO, 10),
    ("ts:5", BAIXO, 10),
    ("ts:6", CRITICO, 17),
    ("py:4", SEGURO, 10),
    ("py:5", SEGURO, 10),
    ("py:6", BAIXO, 10),
    ("py:10", ALTO, 13),
    ("yaml:3", SEGURO, 10),
]


def fonte(nome, tamanho):
    return ImageFont.truetype(os.path.join(FONTES, nome), tamanho)


def linho(d):
    d.rectangle([0, 0, LARGURA, ALTURA], fill=LINHO)
    for x in range(0, LARGURA, 7):
        d.line([x, 0, x, ALTURA], fill=TRAMA, width=1)
    for y in range(0, ALTURA, 7):
        d.line([0, y, LARGURA, y], fill=(238, 226, 200), width=1)


def bilro(d, x, y, cor):
    """Bilro de madeira com fio enrolado, pendurado na borda."""
    d.ellipse([x - 9, y - 52, x + 9, y - 34], fill=(169, 122, 72),
              outline=MADEIRA_ESCURA, width=2)
    d.rounded_rectangle([x - 6, y - 38, x + 6, y + 52], radius=6,
                        fill=MADEIRA_CLARA, outline=MADEIRA_ESCURA, width=2)
    for volta in range(-3, 4):
        yy = y + volta * 7
        d.line([x - 7, yy, x + 7, yy + 4], fill=cor, width=4)
    d.line([x + 7, y + 24, x + 26, y + 38], fill=cor, width=3)


def bastidor(d, cx, cy, r):
    # Parafuso de aperto no topo.
    d.ellipse([cx - 12, cy - r - 46, cx + 12, cy - r - 22],
              outline=(111, 111, 111), width=5)
    d.rounded_rectangle([cx - 14, cy - r - 30, cx + 14, cy - r + 6],
                        radius=4, fill=(185, 185, 185),
                        outline=(111, 111, 111), width=2)
    for i in range(-2, 3):
        d.line([cx + i * 6, cy - r - 28, cx + i * 6, cy - r + 4],
               fill=(140, 140, 140), width=2)
    # Aro de madeira e tecido esticado.
    d.ellipse([cx - r - 14, cy - r - 14, cx + r + 14, cy + r + 14],
              fill=MADEIRA)
    d.ellipse([cx - r - 14, cy - r - 14, cx + r + 14, cy + r + 14],
              outline=MADEIRA_ESCURA, width=3)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=LINHO_CLARO,
              outline=MADEIRA_ESCURA, width=2)
    # Veios da madeira no aro.
    for angulo in range(0, 360, 24):
        a = math.radians(angulo)
        x0, y0 = cx + math.cos(a) * (r + 4), cy + math.sin(a) * (r + 4)
        x1, y1 = cx + math.cos(a + 0.16) * (r + 10), cy + math.sin(a + 0.16) * (r + 10)
        d.line([x0, y0, x1, y1], fill=MADEIRA_CLARA, width=2)
    # Grade de ponto cruz.
    for gx in range(cx - r + 18, cx + r - 8, 18):
        d.line([gx, cy - r + 16, gx, cy + r - 16], fill=GRADE, width=1)
    for gy in range(cy - r + 18, cy + r - 8, 18):
        d.line([cx - r + 16, gy, cx + r - 16, gy], fill=GRADE, width=1)


def fio_curvo(d, p0, p1, controle, cor, largura=3):
    pontos = []
    for passo in range(25):
        t = passo / 24
        x = (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * controle[0] + t ** 2 * p1[0]
        y = (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * controle[1] + t ** 2 * p1[1]
        pontos.append((x, y))
    d.line(pontos, fill=cor, width=largura, joint="curve")


def no_e_alfinete(d, x, y, cor, aperto, balanco=0.0):
    # Laço do nó: duas voltas de fio, mais apertadas no risco alto.
    d.ellipse([x - aperto, y - aperto * 0.72, x + aperto, y + aperto * 0.72],
              outline=cor, width=4)
    d.ellipse([x - aperto * 0.55, y - aperto * 0.4,
               x + aperto * 0.55, y + aperto * 0.4],
              outline=cor, width=3)
    # Alfinete com cabeça de vidro, balançando no GIF.
    dx = math.sin(balanco) * 5
    d.line([x + 11 + dx, y - 24, x, y], fill=(141, 141, 141), width=3)
    d.ellipse([x + 5 + dx, y - 34, x + 19 + dx, y - 20], fill=cor,
              outline=(255, 255, 255), width=2)
    d.ellipse([x + 8 + dx, y - 32, x + 12 + dx, y - 28],
              fill=(255, 255, 255))


def etiqueta(d, x, y, largura, altura, cor):
    d.rectangle([x + 4, y + 5, x + largura + 4, y + altura + 5],
                fill=(214, 196, 160))
    d.rectangle([x, y, x + largura, y + altura], fill=LINHO_CLARO,
                outline=(180, 155, 109), width=2)
    # Costura tracejada na borda.
    for px in range(x + 6, x + largura - 6, 12):
        d.line([px, y + 6, px + 6, y + 6], fill=(180, 155, 109), width=2)
        d.line([px, y + altura - 6, px + 6, y + altura - 6],
               fill=(180, 155, 109), width=2)
    d.rectangle([x, y, x + 10, y + altura], fill=cor)


def desenhar(quadro=0, total_quadros=1):
    img = Image.new("RGB", (LARGURA, ALTURA), LINHO)
    d = ImageDraw.Draw(img)
    linho(d)

    titulo = fonte("DejaVuSerif-Bold.ttf", 30)
    subtitulo = fonte("DejaVuSerif-Italic.ttf", 16)
    rotulo = fonte("DejaVuSerif.ttf", 14)
    rotulo_menor = fonte("DejaVuSerif.ttf", 12)
    mono = fonte("DejaVuSansMono.ttf", 13)

    d.text((36, 22), "ARA 464 · Laço", font=titulo, fill=TINTA)
    d.text((36, 60), "Nenhum laço aperta o processo",
           font=subtitulo, fill=TINTA_SUAVE)
    d.text((784, 24), "nota 41/100", font=fonte("DejaVuSerif-Bold.ttf", 24),
           fill=CRITICO, anchor="ra")
    d.text((784, 58), "10 padrões · 9 achados", font=rotulo,
           fill=TINTA_SUAVE, anchor="ra")

    cx, cy, r = 248, 272, 142
    bastidor(d, cx, cy, r)

    # O fio vermelho aperta o primeiro nó ao longo do GIF.
    progresso = quadro / max(1, total_quadros - 1) if total_quadros > 1 else 0.5
    aperto_extra = math.sin(progresso * math.pi) * 5

    for i, (nome, cor, aperto) in enumerate(NOS):
        angulo = (i / len(NOS)) * math.pi * 2 - math.pi / 2
        raio = 52 + (i % 3) * 34
        x = cx + math.cos(angulo) * raio
        y = cy + math.sin(angulo) * raio * 0.92
        # O fio vem da borda do aro até o alfinete, como na renda de bilro.
        borda = (cx + math.cos(angulo) * (r - 6),
                 cy + math.sin(angulo) * (r - 6) * 0.96)
        controle = ((borda[0] + x) / 2 + 18, (borda[1] + y) / 2 - 22)
        fio_curvo(d, borda, (x, y), controle, cor, largura=3)
        aperto_atual = aperto - (aperto_extra if i == 0 else 0)
        balanco = progresso * math.pi * 2 + i if total_quadros > 1 else 0
        no_e_alfinete(d, x, y, cor, max(8, aperto_atual), balanco)
        d.text((x, y + 26), nome, font=rotulo_menor, fill=(93, 70, 48),
               anchor="ma")

    bilro(d, 58, 196, CRITICO)
    bilro(d, 58, 348, BAIXO)
    bilro(d, 440, 196, MEDIO)
    bilro(d, 440, 348, SEGURO)

    # Etiquetas com as contas reais da demo.
    x0 = 492
    d.text((x0, 104), "nós por risco", font=fonte("DejaVuSerif-Bold.ttf", 18),
           fill=TINTA)
    contagens = [
        ("2 críticos", CRITICO), ("1 alto", ALTO), ("1 médio", MEDIO),
        ("2 baixos", BAIXO), ("4 seguros", SEGURO),
    ]
    for i, (texto, cor) in enumerate(contagens):
        y = 138 + i * 34
        # Ponto cruz: X na cor do risco.
        d.line([x0, y, x0 + 16, y + 16], fill=cor, width=4)
        d.line([x0 + 16, y, x0, y + 16], fill=cor, width=4)
        d.text((x0 + 28, y), texto, font=rotulo, fill=TINTA)

    etiqueta(d, x0, 322, 292, 104, CRITICO)
    d.text((x0 + 22, 334), "cadastro.ts:6  (a|aa)+$",
           font=mono, fill=TINTA)
    d.text((x0 + 22, 358), "alternação sobreposta:",
           font=rotulo, fill=TINTA_SUAVE)
    d.text((x0 + 22, 380), "estourou 1500 ms na medição",
           font=rotulo, fill=CRITICO)
    d.text((x0 + 22, 402), "adversarial isolada",
           font=rotulo, fill=TINTA_SUAVE)

    return img


def main():
    os.makedirs(os.path.join(RAIZ, "assets"), exist_ok=True)
    print_png = desenhar(quadro=12, total_quadros=24)
    print_png.save(os.path.join(RAIZ, "assets", "print.png"))

    quadros = [desenhar(quadro=i, total_quadros=24) for i in range(24)]
    quadros[0].save(
        os.path.join(RAIZ, "assets", "demo.gif"),
        save_all=True,
        append_images=quadros[1:],
        duration=90,
        loop=0,
    )
    print("assets/print.png e assets/demo.gif gerados (820x460)")


if __name__ == "__main__":
    main()
