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

# 🔹 Obter perfil
profile = config.get("profile")
if not profile or profile not in config:
    print(f"[ERRO] Perfil '{profile}' inválido ou ausente em config.json")
    sys.exit(1)

# 🔹 Caminhos do perfil
profile_data = config[profile]

input_file = Path(profile_data["translated_blob_output"])

# Usa apenas o nome do arquivo .gz e combina com o save_path
compressed_filename = Path(profile_data["compressed_output_blob"]).name
save_path = Path(profile_data["save_path"])
output_file = save_path / compressed_filename

# 🔹 Garante que o diretório de destino existe
output_file.parent.mkdir(parents=True, exist_ok=True)

# 🔹 Compactar o arquivo
try:
    with open(input_file, "rb") as f_in:
        with gzip.open(output_file, "wb") as f_out:
            shutil.copyfileobj(f_in, f_out)
except FileNotFoundError:
    print(f"[ERRO] Arquivo de entrada '{input_file}' não encontrado.")
    sys.exit(1)

print(f"[OK] Arquivo comprimido salvo em: {output_file}")
