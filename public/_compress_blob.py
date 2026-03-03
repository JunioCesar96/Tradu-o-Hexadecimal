import json
import gzip
import shutil
from pathlib import Path

# Carregar o config.json
with open("public/config.json", "r", encoding="utf-8") as f:
    config = json.load(f)

profile = config.get("profile")
if not profile or profile not in config:
    raise ValueError(f"Perfil '{profile}' não encontrado em config.json.")

profile_config = config[profile]
save_path = Path(profile_config["save_path"])

# Definir caminhos de entrada e saída
input_file = Path(profile_config["translated_blob_output"])
output_filename = Path(profile_config["compressed_output_blob"]).name
output_file = save_path / output_filename

# Garante que o diretório existe
output_file.parent.mkdir(parents=True, exist_ok=True)

# Compressão
with open(input_file, "rb") as f_in:
    with gzip.open(output_file, "wb") as f_out:
        shutil.copyfileobj(f_in, f_out)

print(f"✅ Arquivo comprimido salvo em: {output_file}")
