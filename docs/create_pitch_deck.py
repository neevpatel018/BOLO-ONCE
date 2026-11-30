from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor, Color, white
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_LEFT, TA_CENTER
from reportlab.lib import colors
from reportlab.lib.units import inch
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "Bolo-Once-Pitch-Deck.pdf"
W, H = 960, 540
BG = HexColor("#F5F4EF")
INK = HexColor("#172622")
GREEN = HexColor("#25463D")
MINT = HexColor("#DCE9E1")
GOLD = HexColor("#D89B42")
MUTED = HexColor("#66736D")
LINE = HexColor("#D8DED8")
RED = HexColor("#A74738")
PALE_RED = HexColor("#F5E6E2")
WHITE = colors.white

font_regular = "/usr/share/fonts/truetype/lato/Lato-Regular.ttf"
font_bold = "/usr/share/fonts/truetype/lato/Lato-Bold.ttf"
font_italic = "/usr/share/fonts/truetype/lato/Lato-Italic.ttf"
pdfmetrics.registerFont(TTFont("Lato", font_regular))
pdfmetrics.registerFont(TTFont("Lato-Bold", font_bold))
pdfmetrics.registerFont(TTFont("Lato-Italic", font_italic))

styles = {
    "title": ParagraphStyle("title", fontName="Lato-Bold", fontSize=30, leading=34, textColor=INK, spaceAfter=8),
    "subtitle": ParagraphStyle("subtitle", fontName="Lato", fontSize=15, leading=20, textColor=MUTED),
    "body": ParagraphStyle("body", fontName="Lato", fontSize=13, leading=18, textColor=INK),
    "small": ParagraphStyle("small", fontName="Lato", fontSize=10, leading=14, textColor=MUTED),
    "cardtitle": ParagraphStyle("cardtitle", fontName="Lato-Bold", fontSize=15, leading=18, textColor=INK),
    "cardbody": ParagraphStyle("cardbody", fontName="Lato", fontSize=11.5, leading=15.5, textColor=INK),
    "whitebody": ParagraphStyle("whitebody", fontName="Lato", fontSize=14, leading=20, textColor=WHITE),
    "whitesmall": ParagraphStyle("whitesmall", fontName="Lato", fontSize=10, leading=14, textColor=HexColor("#D9E5DE")),
}

c = canvas.Canvas(str(OUT), pagesize=(W, H), pageCompression=1)
c.setTitle("Bolo-Once — Speak Once. Record Once.")
c.setAuthor("Bolo-Once prototype team")
c.setSubject("Round 2 pitch deck: Gujarati-first voice documentation prototype for ASHA newborn home visits")


def para(text, x, y_top, w, style="body", max_h=200):
    p = Paragraph(text, styles[style])
    pw, ph = p.wrap(w, max_h)
    p.drawOn(c, x, y_top - ph)
    return ph


def rect(x, y, w, h, fill, radius=14, stroke=None, sw=1):
    c.setLineWidth(sw)
    c.setFillColor(fill)
    if stroke:
        c.setStrokeColor(stroke)
        c.roundRect(x, y, w, h, radius, fill=1, stroke=1)
    else:
        c.roundRect(x, y, w, h, radius, fill=1, stroke=0)


def label(text, x, y, color=GREEN):
    c.setFillColor(color)
    c.setFont("Lato-Bold", 9)
    c.drawString(x, y, text.upper())


def pill(text, x, y, fill=MINT, text_color=GREEN, width=None):
    c.setFont("Lato-Bold", 9)
    tw = pdfmetrics.stringWidth(text, "Lato-Bold", 9)
    width = width or tw + 22
    c.setFillColor(fill)
    c.roundRect(x, y, width, 23, 11, fill=1, stroke=0)
    c.setFillColor(text_color)
    c.drawString(x + 11, y + 7, text)
    return width


def header(kicker, title, subtitle=None):
    c.setFillColor(BG); c.rect(0, 0, W, H, fill=1, stroke=0)
    label(kicker, 56, 494, GOLD)
    title_h = para(title, 56, 466, 850, "title", 90)
    if subtitle:
        para(subtitle, 58, 466 - title_h - 10, 830, "subtitle", 48)


def footer(n, source=None):
    c.setStrokeColor(LINE); c.setLineWidth(0.7); c.line(56, 35, 904, 35)
    c.setFillColor(MUTED); c.setFont("Lato", 8)
    c.drawString(56, 20, "BOLO-ONCE  •  ROUND 2 PROTOTYPE  •  GUJARAT-FIRST")
    if source:
        c.drawRightString(860, 20, source[:78])
    c.setFont("Lato-Bold", 9); c.drawRightString(904, 20, f"{n:02d}")


def card(x, y, w, h, title, body, accent=GREEN, fill=WHITE):
    rect(x, y, w, h, fill, 12, LINE)
    c.setFillColor(accent); c.roundRect(x, y+h-6, w, 6, 3, fill=1, stroke=0)
    para(title, x+18, y+h-22, w-36, "cardtitle", 42)
    para(body, x+18, y+h-66, w-36, "cardbody", h-80)

# Slide 1 — Cover
c.setFillColor(GREEN); c.rect(0, 0, W, H, fill=1, stroke=0)
c.setFillColor(GOLD); c.circle(830, 415, 155, fill=1, stroke=0)
c.setFillColor(HexColor("#315B4D")); c.circle(830, 415, 125, fill=1, stroke=0)
c.setFillColor(HexColor("#426F5D")); c.circle(830, 415, 92, fill=1, stroke=0)
label("HEALTHCARE ACCESS  /  GUJARAT", 62, 476, HexColor("#E6B96D"))
c.setFillColor(WHITE); c.setFont("Lato-Bold", 54); c.drawString(60, 386, "Bolo-Once")
c.setFillColor(HexColor("#DCE9E1")); c.setFont("Lato", 25); c.drawString(62, 343, "Speak Once. Record Once.")
para("A Gujarati-first voice documentation assistant for ASHA newborn home visits.", 64, 290, 560, "whitebody", 72)
pill("ROUND 2 WORKING PROTOTYPE", 62, 176, fill=HexColor("#E6B96D"), text_color=INK)
c.setFillColor(HexColor("#DCE9E1")); c.setFont("Lato", 12)
c.drawString(64, 116, "One spoken narration → structured draft → worker confirmation")
c.drawString(64, 91, "Fictional demo data  •  No government-system write access  •  No diagnosis")
c.setFillColor(WHITE); c.setFont("Lato-Bold", 17); c.drawCentredString(830, 416, "બોલો")
c.setFont("Lato-Bold", 34); c.drawCentredString(830, 372, "1×")
c.setFillColor(HexColor("#DCE9E1")); c.setFont("Lato", 9); c.drawCentredString(830, 330, "VOICE → RECORD")
footer(1)
c.showPage()

# Slide 2 — Problem and why now
header("01  /  PROBLEM", "ASHA home visits need structured records", "Workers record observations, measurements, counselling and follow-up after a household visit.")
card(56, 220, 260, 152, "The work is recurring", "Newborn home visits follow scheduled contacts. The 2026 SSBSK guideline specifies healthy-newborn visits on Days 3, 7, 14 and 42; at-risk newborns have more frequent follow-up.")
card(350, 220, 260, 152, "The form is detailed", "The official Shaishav reporting format includes a child profile, visit checks, temperature, danger signs, weight, feeding adequacy, referral information and counselling prompts.", accent=GOLD)
card(644, 220, 260, 152, "The friction is real", "Studies of ASHA work have reported register and digital-entry burdens. The exact overlap and time cost at a Gujarat pilot site still needs field validation.", accent=RED)
rect(56, 92, 848, 92, MINT, 14)
para("Our hypothesis", 78, 162, 160, "cardtitle")
para("If an ASHA can narrate a completed visit in Gujarati, a voice-first assistant may reduce the effort of starting and structuring the draft — while keeping the worker responsible for every final field.", 78, 133, 800, "body", 65)
footer(2, "Source: SSBSK Operational Guidelines, 6 Aug 2026")
c.showPage()

# Slide 3 — Who and market
header("02  /  USERS & MARKET", "Start with ASHAs in Gujarat — not every health worker in India", "The first user is an ASHA worker who records newborn home visits in a Gujarati-speaking setting.")
rect(56, 168, 340, 218, GREEN, 16)
c.setFillColor(HexColor("#E6B96D")); c.setFont("Lato-Bold", 46); c.drawString(82, 304, "44,850")
para("ASHAs in position in Gujarat as of March 2025", 84, 272, 265, "whitebody", 48)
para("Source: Rajya Sabha Unstarred Question 1247, answered 10 February 2026; Annexure-I (NHM MIS).", 84, 206, 265, "whitesmall", 54)
card(430, 270, 474, 116, "Initial user segment", "Gujarati-speaking ASHA workers who conduct newborn home visits and use the current government visit-record workflow.")
card(430, 130, 474, 116, "Market-size discipline", "44,850 is the wider Gujarat ASHA workforce, not the number who handle this exact form or would adopt Bolo-Once. The serviceable and obtainable market remain to be measured.", accent=GOLD)
footer(3, "Source: Rajya Sabha, Q.1247 (10 Feb 2026)")
c.showPage()

# Slide 4 — Solution
header("03  /  SOLUTION", "One narration becomes a reviewed structured draft", "Bolo-Once is an assistive documentation layer. It does not replace Shaishav or submit a government record.")
steps = [
    (56, "01", "Select", "Open a fictional newborn profile and choose the visit date/type."),
    (228, "02", "Speak", "Narrate the completed visit naturally in Gujarati, including common English terms."),
    (400, "03", "Structure", "On-device ASR produces text; transparent rules suggest selected form fields."),
    (572, "04", "Clarify", "The app identifies missing fields and asks a targeted Gujarati follow-up."),
    (744, "05", "Confirm", "Read back critical values; the worker corrects and explicitly confirms before saving."),
]
for x, n, t, b in steps:
    rect(x, 224, 152, 154, WHITE, 12, LINE)
    pill(n, x+16, 339, fill=MINT)
    para(t, x+16, 316, 120, "cardtitle", 30)
    para(b, x+16, 281, 120, "cardbody", 95)
    if x != 744:
        c.setStrokeColor(GOLD); c.setLineWidth(2); c.line(x+154, 300, x+168, 300)
rect(56, 92, 848, 86, MINT, 12)
para("The output", 76, 157, 120, "cardtitle")
para("A worker-confirmed draft record with an internal reference, visible field values and a human-review flag when a danger sign is reported.", 76, 129, 790, "body", 52)
footer(4, "Source: SSBSK Annexure 3, Forms 1 and 3")
c.showPage()

# Slide 5 — What the prototype demonstrates
header("04  /  WORKING PROTOTYPE", "One complete flow, from microphone to saved draft", "The current build is intentionally limited to a selected subset of the newborn Form 3 workflow.")
left = [
    ("Input", "Record a short Gujarati clip in the browser; ASR runs locally."),
    ("Review", "Edit the transcript; review suggested Form 3 fields and measurements."),
    ("Follow-up", "Ask a Gujarati clarification; record and append a second clip."),
]
for i,(t,b) in enumerate(left):
    y=290-i*96
    rect(56,y,390,84,WHITE,12,LINE)
    c.setFillColor([GREEN,GOLD,RED][i]); c.roundRect(56,y+78,390,6,3,fill=1,stroke=0)
    para(t,74,y+64,350,"cardtitle",28)
    para(b,74,y+38,350,"cardbody",42)
rect(485, 98, 419, 288, WHITE, 14, LINE)
label("DEMO RECORD — FICTIONAL BENEFICIARY", 507, 355, GOLD)
for i,(a,b) in enumerate([
    ("Beneficiary", "BO-DEMO-2048"),
    ("Visit", "Newborn · Day 14"),
    ("Fields", "Temperature · Weight · Feeding · Danger signs"),
    ("Confirmation", "Worker reviews and confirms"),
    ("Save status", "Local draft / demo API"),
]):
    y=318-i*39
    c.setFillColor(MUTED); c.setFont("Lato-Bold", 9); c.drawString(507,y,a.upper())
    c.setFillColor(INK); c.setFont("Lato", 11); c.drawString(507,y-16,b)
rect(56, 54, 848, 26, PALE_RED, 8)
para("Not included: authentication, encrypted PHI storage, full SSBSK form coverage or official Shaishav/JANANI integration.", 70, 72, 820, "small", 22)
footer(5)
c.showPage()

# Slide 6 — Tech architecture
header("05  /  TECHNICAL ARCHITECTURE", "Local Gujarati speech with human review", "No paid speech API or secret key is required for the prototype.")
boxes = [
    (56, 270, 180, 92, "Browser UI", "React-free static JS · microphone · form review"),
    (270, 270, 180, 92, "Shruti Gujarati", "~29.7 MB ASR model · browser WebAssembly"),
    (484, 270, 180, 92, "Field rules", "Gujarati phrase hints · number suggestions · validation"),
    (698, 270, 206, 92, "Worker check", "Readback · edit · explicit confirmation"),
]
for x,y,w,h,t,b in boxes:
    rect(x,y,w,h,WHITE,12,LINE)
    para(t,x+15,y+h-17,w-30,"cardtitle",30)
    para(b,x+15,y+h-52,w-30,"cardbody",47)
for x in [238,452,666]:
    c.setStrokeColor(GOLD); c.setLineWidth(2); c.line(x,316,x+28,316)
rect(270, 115, 394, 92, MINT, 12)
para("FastAPI + SQLite demo service", 290, 181, 350, "cardtitle")
para("Saves confirmed synthetic records; no connection to health-system databases.", 290, 151, 350, "cardbody", 50)
rect(698, 115, 206, 92, MINT, 12)
para("Offline queue", 716, 181, 170, "cardtitle")
para("Local browser draft; retry demo sync when online.", 716, 151, 170, "cardbody", 48)
c.setStrokeColor(GREEN); c.setLineWidth(1.4); c.line(574,270,574,225); c.line(574,225,465,225); c.line(465,225,465,207)
c.setStrokeColor(GREEN); c.line(801,270,801,225); c.line(801,225,801,207)
footer(6, "Dependencies: Shruti Gujarati + Cactus/needle WebAssembly")
c.showPage()

# Slide 7 — Dependencies, risks, costs
header("06  /  DEPENDENCIES & COSTS", "No API keys; clear dependency risks", "After first use, the model and runtime can be reused from browser cache.")
card(56, 238, 260, 140, "Speech model", "Shruti Gujarati, ~29.7 MB; Apache-2.0 per upstream. First-use download from Hugging Face. Published model notes numbers as words and Gujarati noise/live-mic validation gaps.", accent=GOLD)
card(350, 238, 260, 140, "Runtime assets", "Cactus/needle WebAssembly JavaScript and WASM are fetched from a pinned public GitHub commit and cached. Upstream availability or URL changes are a risk.")
card(644, 238, 260, 140, "Browser speech output", "Readback uses a system Gujarati TTS voice when available. Otherwise the readback is visible. No external paid TTS API is required.", accent=RED)
rect(56, 104, 848, 98, MINT, 13)
para("Prototype cash cost", 78, 175, 220, "cardtitle")
para("₹0 in paid speech/LLM API fees for this build. Excludes developer time, devices, internet and any future hosting/partner costs.", 78, 146, 760, "body", 48)
footer(7, "Model limitations: Shruti Gujarati upstream documentation")
c.showPage()

# Slide 8 — Safety
header("07  /  SAFETY & PRIVACY", "A documentation assistant — not a clinical decision system", "Newborn records and danger signs require a higher bar for accuracy, consent and human oversight.")
card(56, 236, 260, 142, "Fictional data only", "The visible child and mother are synthetic. Browser localStorage is not encrypted. The prototype is not approved for real patient data.", accent=RED)
card(350, 236, 260, 142, "No diagnosis", "The app records worker-reported observations. A selected danger sign creates a human-review flag; the app does not diagnose or recommend treatment.", accent=GOLD)
card(644, 236, 260, 142, "No official submission", "No Shaishav, JANANI, ABHA or U-WIN write access. Any future integration needs written authorization, security review and approved interfaces.")
rect(56, 102, 848, 94, PALE_RED, 12)
para("Non-negotiable rule", 78, 169, 220, "cardtitle")
para("Every extracted field is a suggestion. The ASHA worker must review and confirm it. A reported danger sign must be handled through the current approved SSBSK referral pathway by qualified staff.", 78, 139, 790, "body", 62)
footer(8, "Source: SSBSK 2026 newborn danger-sign/referral fields")
c.showPage()

# Slide 9 — Launch plan
header("08  /  GO-TO-MARKET", "Pilot through the people who already support ASHAs", "Start with one Gujarat district / block after securing a local health-system or implementation partner.")
card(56, 264, 260, 122, "Phase 1 · Listen", "Interview 8–10 ASHAs and 2–3 ASHA facilitators / ANMs. Observe one real, non-sensitive reporting workflow; map where voice can save steps.")
card(350, 264, 260, 122, "Phase 2 · Co-design", "Review the exact Form 3 fields with an ANM / CHO and district programme team. Test Gujarati dialects, measurements and correction behaviour with synthetic cases.", accent=GOLD)
card(644, 264, 260, 122, "Phase 3 · Approved pilot", "Only after permissions: pilot with one sub-centre or PHC, measure time and accuracy, and pursue an authorised system integration if approved.", accent=RED)
rect(56, 112, 848, 104, MINT, 13)
para("First access channels", 78, 188, 250, "cardtitle")
para("ASHA facilitators · ANMs / CHOs · PHC medical officers · District NHM / SSBSK programme teams · Public-health NGOs and implementation partners", 78, 158, 790, "body", 58)
footer(9)
c.showPage()

# Slide 10 — Metrics and next steps
header("09  /  VALIDATION", "Prove that voice makes documentation easier", "A working demo is the beginning of validation, not proof of impact.")
metrics = [
    ("Time", "Median time to prepare a confirmed visit draft vs. the current workflow."),
    ("Completeness", "Percentage of required fields completed and confirmed."),
    ("Accuracy", "Exactness of critical fields: identity, date, temperature, weight and danger-sign status."),
    ("Recovery", "How often workers correct ASR or reject a suggestion; success after a second attempt."),
    ("Usability", "Task completion without facilitator help; willingness to use again."),
]
positions = [(56,252),(350,252),(644,252),(203,110),(497,110)]
for i,((t,b),(x,y)) in enumerate(zip(metrics,positions)):
    card(x,y,258,118,t,b,accent=[GREEN,GOLD,RED][i%3])
rect(56, 57, 848, 35, MINT, 10)
para("Next milestone", 74, 82, 150, "cardtitle", 24)
para("Run supervised synthetic-data tests with ASHAs; benchmark Gujarati dialect and noisy-room transcription before proposing deployment.", 225, 82, 655, "small", 26)
footer(10)
c.showPage()

# Slide 11 — References
header("10  /  REFERENCES", "Evidence and dependencies behind this prototype", "All claims below are bounded to the cited source; no user interview or deployment result is claimed.")
refs = [
    ("1. Government of India / NHM", "Samagra Shishu Bal Swasthya Karyakram Operational Guidelines, 6 Aug 2026. Annexure 3: Shaishav App Reporting Format; Section 1 (ASHA home visits), Forms 1 and 3. <link href='https://www.nhm.gov.in/New-Update-2025-26/Guidelines/SSBSK/SSBSK_Operational%20Guidline_Final_06-08-2026.pdf' color='#25463D'>Official PDF</link>"),
    ("2. Rajya Sabha / MoHFW", "Unstarred Question 1247, answered 10 Feb 2026. Annexure-I: 44,850 Gujarat ASHAs in position as of March 2025. <link href='https://sansad.in/getFile/annex/270/AU1247_DHfPgL.pdf?source=pqars' color='#25463D'>Official parliamentary PDF</link>"),
    ("3. Udgam Labs", "Shruti Gujarati model card, released 4 Nov 2026. On-device Gujarati + English ASR, ~29.7 MB. Published metrics and limitations are developer-reported. <link href='https://udgamlabs.com/models/shruti/gujarati' color='#25463D'>Model page</link> · <link href='https://github.com/udgamlabs/shruti' color='#25463D'>GitHub</link>"),
]
y=386
for title, body in refs:
    para(title, 60, y, 820, "cardtitle", 28)
    ph=para(body, 60, y-25, 825, "cardbody", 58)
    y -= 48 + max(ph,28) + 18
rect(56, 79, 848, 44, PALE_RED, 9)
para("Prototype only: real-world use requires worker validation, security controls and formal health-system approval. Full source notes are in README.md.", 72, 108, 810, "small", 35)
footer(11)
c.showPage()

c.save()
print(OUT)
