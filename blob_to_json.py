# blob_to_json.py
import re
import json
import sys
from pathlib import Path
import io

# Força o stdout a ser UTF-8 (corrige erro com emojis no terminal do Windows)
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

# 🔹 Carregar configurações do arquivo config.json
try:
    with open("public/config.json", "r", encoding="utf-8") as arquivo_config:
        configuracoes = json.load(arquivo_config)
except FileNotFoundError:
    print("[ERROR] Arquivo config.json não encontrado.")
    sys.exit(1)
except json.JSONDecodeError:
    print("[ERROR] Erro ao ler o arquivo config.json. Verifique a sintaxe JSON.")
    sys.exit(1)

# 🔹 Obter perfil padrão definido em config.json
if "profile" not in configuracoes:
    print("[ERROR] Chave 'profile' não encontrada em config.json")
    sys.exit(1)

perfil = configuracoes["profile"]

if perfil not in configuracoes:
    print(f"[ERROR] Perfil '{perfil}' não encontrado em config.json")
    sys.exit(1)

arquivo_entrada = Path(configuracoes[perfil]["input_blob"])
arquivo_saida = Path(configuracoes[perfil]["string_output_json"])

# 🔹 Ler blob binário
try:
    with open(arquivo_entrada, "rb") as f:
        dados_brutos = f.read()
except FileNotFoundError:
    print(f"[ERROR] Arquivo de entrada '{arquivo_entrada}' não encontrado.")
    sys.exit(1)

# 🔹 Regex para localizar sequências de texto visível (4+ caracteres ASCII/extended)
matches = list(re.finditer(rb"[\x20-\x7E\x80-\xFF]{4,}", dados_brutos))

strings = []
for match in matches:
    s = match.group().decode("utf-8", errors="ignore").strip()
    if not s:
        continue

    # 🔸 Ignorar strings técnicas ou inúteis
    if s.startswith(("d.", "noesis.Text.", "[", "*", "%[bind]", "c.")):
        continue

    if len(s.split()) < 3:
        continue

    strings.append({
        "offset": match.start(),
        "length": len(s),
        "text": s,
        "raw": s
    })

# 🔹 Salvar JSON
with open(arquivo_saida, "w", encoding="utf-8") as f:
    json.dump(strings, f, ensure_ascii=False, indent=2)

# 🔹 Salvar JSON translated_strings_json
with open(Path(configuracoes[perfil]["translated_strings_json"]), "w", encoding="utf-8") as f:
    json.dump(strings, f, ensure_ascii=False, indent=2)

print(f"[OK] Extração concluída! {len(strings)} strings salvas em {arquivo_saida}")
