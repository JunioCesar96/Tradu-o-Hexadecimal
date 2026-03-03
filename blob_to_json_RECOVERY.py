import re
import json
from pathlib import Path

input_file = Path("public/del.blob")
output_file = Path("public/game_strings_pt-br.json")

with open(input_file, "rb") as f:
    raw_data = f.read()

# Regex: inclui também bytes UTF-8 estendidos (0x80–0xFF)
matches = list(re.finditer(rb"[\x20-\x7E\x80-\xFF]{4,}", raw_data))

strings = []
for match in matches:
    s = match.group().decode("utf-8", errors="ignore").strip()
    if not s:
        continue

    # Ignorar palavras-chave técnicas
    if s.startswith("d."):
        continue
    if s.startswith("noesis.Text."):
        continue

    if s.startswith("["):
        continue


    if s.startswith("*"):
        continue


    if s.startswith("%[bind]"):
        continue
    
    if s.startswith("c."):
        continue

    # Heurística: só considerar frases com pelo menos 3 palavras
    if len(s.split()) < 3:
        continue

    strings.append({
        "offset": match.start(),
        "length": len(s),
        "text": s,
        "raw": s
    })

# Salvar JSON final
with open(output_file, "w", encoding="utf-8") as f:
    json.dump(strings, f, ensure_ascii=False, indent=2)

print(f"✅ Extração concluída! {len(strings)} strings salvas em {output_file}")
