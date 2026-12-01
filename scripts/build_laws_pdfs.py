"""Create clearly identified PDF copies of two Prefeitura news articles.

The six other legal references retain their downloaded source PDFs.
"""

from datetime import date
from html import escape
from pathlib import Path
import re

from lxml import html
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer


ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "REFERENCIAS_BAIXADAS" / "02_LEIS_E_FONTES"
OUTPUT = ROOT / "site-territorio-paulo-freire" / "dist" / "assets" / "leis-e-fontes"
ITEMS = [
    (
        "07_plano_gestao_rds_tupe/plano_gestao_rds_tupe.html",
        "07_pagina_prefeitura_plano_gestao_rds_tupe.pdf",
        "https://www.manaus.am.gov.br/noticia/sustentabilidade/plano-de-gestao-define-novas-regras-de-uso-da-rds-do-tupe-para-as-comunidades-tradicionais/",
    ),
    (
        "08_mapas_tematicos_manaus/mapas_tematicos_manaus.html",
        "08_pagina_prefeitura_mapas_tematicos_manaus.pdf",
        "https://www.manaus.am.gov.br/noticia/planejamento-urbano/mapas-tematicos-de-manaus-sao-atualizados-e-tem-versao-digital-disponivel-pela-prefeitura/",
    ),
]


def clean(value):
    return re.sub(r"\s+", " ", value).strip()


def footer(canvas, doc):
    canvas.setFont("Arial", 8)
    canvas.setFillColor(colors.HexColor("#60716b"))
    canvas.drawRightString(A4[0] - 18 * mm, 14 * mm, str(doc.page))


def build(relative_source, filename, url):
    tree = html.fromstring((SOURCE / relative_source).read_text(encoding="utf-8"))
    heading = tree.xpath("//main//h1[contains(@class,'post-title')]")
    content = tree.xpath("//main//div[contains(concat(' ',normalize-space(@class),' '),' content ')]")
    if not heading or not content:
        raise ValueError(f"Article structure not found: {relative_source}")
    title = clean(heading[0].text_content())
    paragraphs = [clean(node.text_content()) for node in content[0].xpath(".//p|.//h2|.//h3|.//li")]
    paragraphs = [p for p in paragraphs if p]
    if sum(map(len, paragraphs)) < 500:
        raise ValueError(f"Article text unexpectedly short: {relative_source}")

    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(name="ArticleTitle", fontName="Arial-Bold", fontSize=17, leading=22,
                              textColor=colors.HexColor("#173e36"), spaceAfter=12))
    styles.add(ParagraphStyle(name="ArticleBody", fontName="Arial", fontSize=10.5, leading=16,
                              spaceAfter=9))
    styles.add(ParagraphStyle(name="ArticleMeta", fontName="Arial", fontSize=8.5, leading=12,
                              textColor=colors.HexColor("#536b62"), spaceAfter=9))
    styles.add(ParagraphStyle(name="ArticleNotice", fontName="Arial-Bold", fontSize=9, leading=13,
                              textColor=colors.HexColor("#754b19"), spaceAfter=12))
    story = [
        Paragraph(escape(title), styles["ArticleTitle"]),
        Paragraph("Prefeitura de Manaus · cópia em PDF do texto da página oficial", styles["ArticleMeta"]),
        Paragraph("Esta cópia reproduz o texto da notícia citada. Não é o documento técnico original nem o conjunto de mapas.", styles["ArticleNotice"]),
    ]
    for paragraph in paragraphs:
        story.append(Paragraph(escape(paragraph), styles["ArticleBody"]))
    story += [Spacer(1, 4 * mm), Paragraph("Fonte oficial: " + escape(url), styles["ArticleMeta"]) ]
    target = OUTPUT / filename
    SimpleDocTemplate(str(target), pagesize=A4, rightMargin=18 * mm, leftMargin=18 * mm,
                      topMargin=19 * mm, bottomMargin=20 * mm, title=title,
                      author="Prefeitura de Manaus (texto da notícia); cópia para consulta no Atlas Territorial").build(story, onFirstPage=footer, onLaterPages=footer)
    print(f"{filename}: {len(paragraphs)} parágrafos, {target.stat().st_size} bytes")


if __name__ == "__main__":
    pdfmetrics.registerFont(TTFont("Arial", r"C:\Windows\Fonts\arial.ttf"))
    pdfmetrics.registerFont(TTFont("Arial-Bold", r"C:\Windows\Fonts\arialbd.ttf"))
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for item in ITEMS:
        build(*item)
