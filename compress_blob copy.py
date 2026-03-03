# compress_blob.py
import gzip
import shutil
import json
import sys
from pathlib import Path
import io

# Força o stdout a ser UTF-8 (corrige erro com emojis no terminal do Windows)
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

# 🔹 Carregar config.json
try:
    with open("public/config.json", "r", encoding="utf-8") as f:
        config = json.load(f)
except FileNotFoundError:
    print("[ERRO] Arquivo config.json não encontrado.")
    sys.exit(1)
except json.JSONDecodeError:
    print("[ERRO] Erro ao ler o arquivo config.json. Verifique a sintaxe JSON.")
    sys.exit(1)

# 🔹 Obter perfil padrão do config.json
if "profile" not in config:
    print("[ERRO] Chave 'profile' não encontrada em config.json")
    sys.exit(1)

profile = config["profile"]

if profile not in config:
    print(f"[ERRO] Perfil '{profile}' não encontrado em config.json")
    sys.exit(1)

INPUT_FILE = Path(config[profile]["translated_blob_output"])
OUTPUT_FILE = Path(config[profile]["compressed_output_blob"])

# 🔹 Compactar o arquivo
try:
    with open(INPUT_FILE, "rb") as f_in:
        with gzip.open(OUTPUT_FILE, "wb") as f_out:
            shutil.copyfileobj(f_in, f_out)
except FileNotFoundError:
    print(f"[ERRO] Arquivo de entrada '{INPUT_FILE}' não encontrado.")
    sys.exit(1)

print(f"[OK] Arquivo comprimido salvo em: {OUTPUT_FILE}")
