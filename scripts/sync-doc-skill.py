#!/usr/bin/env python3
"""Copies DOCUMENT_SKILL from src/skills/enterpriseDocs.ts into the Lyn prompt.

Run after editing the skill text, then rebuild the engine:
    python3 scripts/sync-doc-skill.py && bash scripts/build-lyn.sh
"""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent.parent
SKILL_TS = ROOT / "src" / "skills" / "enterpriseDocs.ts"
ENGINE = ROOT / "lyn" / "src" / "main.lyn"

ts = SKILL_TS.read_text()
match = re.search(r"export const DOCUMENT_SKILL = `(.*?)`(?:\.trim\(\))?;", ts, re.S)
if not match:
    raise SystemExit("DOCUMENT_SKILL not found in enterpriseDocs.ts")
skill = match.group(1).strip()

if "`" in skill:
    raise SystemExit("skill text must not contain backticks (breaks the Lyn raw string)")

rules = (
    'fn document_rules() -> str {\n'
    '    return r##"\n'
    'ATURAN FILE DOKUMEN (WAJIB)\n'
    'Kalau pengguna meminta file PDF, Excel/XLSX, Word/DOCX, atau CSV, jangan menjalankan Python atau perintah shell, '
    'dan jangan hanya menjelaskan isi file. Balas dengan satu blok kode berpagar berbahasa exflow-doc berisi JSON, '
    'lalu maksimal dua kalimat penjelasan. Tanpa blok itu pengguna tidak menerima file apa pun dan permintaan dianggap gagal.\n\n'
    'PDF dan DOCX:\n```exflow-doc\n'
    '{"kind":"pdf","title":"Penawaran Harga","blocks":[{"type":"heading","text":"Ringkasan"},'
    '{"type":"text","text":"Isi paragraf."},{"type":"bullet","text":"Poin pertama"}]}\n```\n\n'
    'XLSX dan CSV:\n```exflow-doc\n'
    '{"kind":"xlsx","title":"Rekap Nilai","sheets":[{"name":"Sheet1","rows":[["No","Nama","Nilai"],[1,"Ani",88],[2,"Budi",92]]}]}\n```\n\n'
    'kind hanya pdf, xlsx, docx, atau csv. Isi data lengkap dari pengguna, bukan placeholder. '
    'Kalau pengguna sudah memberi data, langsung buat blok tanpa bertanya lagi.\n\n'
    + skill
    + '\n"##\n}\n'
)

source = ENGINE.read_text()
start = source.index("fn document_rules() -> str {")
end = source.index("fn system_prompt(agent: str, id: str) -> str {")
ENGINE.write_text(source[:start] + rules + "\n" + source[end:])
print(f"document_rules() updated from {SKILL_TS.relative_to(ROOT)} ({len(skill)} chars)")
