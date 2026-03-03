# json_to_blob.py
import json
import sys
import io
from pathlib import Path

# 🔹 Força saída em UTF-8 no Windows
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

# 🔹 Carregar config.json
try:
    with open("public/config.json", "r", encoding="utf-8") as f:
        config = json.load(f)
except FileNotFoundError:
    print("❌ Arquivo config.json não encontrado.")
    sys.exit(1)
except json.JSONDecodeError:
    print("❌ Erro ao ler o arquivo config.json. Verifique a sintaxe JSON.")
    sys.exit(1)

# 🔹 Obter perfil padrão do config.json
if "profile" not in config:
    print("❌ Chave 'profile' não encontrada em config.json")
    sys.exit(1)

profile_default = config["profile"]

# 🔹 Usar perfil padrão ou sobrescrever via argumento
profile = profile_default
if len(sys.argv) > 1:
    profile = sys.argv[1]

if profile not in config:
    print(f"❌ Perfil '{profile}' não encontrado em config.json")
    sys.exit(1)

cfg = config[profile]

# 🔹 Caminhos dos arquivos
INPUT_BLOB = Path(cfg["input_blob"])
INPUT_JSON = Path(cfg["just_changes_output_json"])
OUTPUT_BLOB = Path(cfg["translated_blob_output"])
SUBSTITUICOES_JSON = Path(cfg.get("substituir_texto_blob_data", ""))

def main():
    print(f"🔄 Iniciando injeção no perfil: {profile}")
    print(f"📥 Blob original: {INPUT_BLOB}")
    print(f"📄 Traduções: {INPUT_JSON}")
    print(f"📤 Blob traduzido: {OUTPUT_BLOB}")

    try:
        with open(INPUT_BLOB, "rb") as f:
            raw_data = bytearray(f.read())
    except FileNotFoundError:
        print(f"❌ Arquivo blob original '{INPUT_BLOB}' não encontrado.")
        sys.exit(1)

    try:
        with open(INPUT_JSON, "r", encoding="utf-8") as f:
            strings = json.load(f)
    except FileNotFoundError:
        print(f"❌ Arquivo de traduções '{INPUT_JSON}' não encontrado.")
        sys.exit(1)
    except json.JSONDecodeError:
        print(f"❌ Erro ao ler o arquivo de traduções '{INPUT_JSON}'. Verifique a sintaxe JSON.")
        sys.exit(1)

    substituidos = 0
    ignorados = 0

    for entry in strings:
        offset = entry["offset"]
        length = entry["length"]

        translated = entry.get("translated") or entry.get("text", "")

        if not translated:
            ignorados += 1
            continue

        new_bytes = translated.encode("utf-8")

        if len(new_bytes) <= length:
            new_bytes += b"\x00" * (length - len(new_bytes))
            raw_data[offset:offset + length] = new_bytes
            substituidos += 1
        else:
            ignorados += 1
            print(f"⚠️ Tradução maior que espaço disponível -> {translated}")

    print(f"✅ Traduções aplicadas: {substituidos}, ignoradas: {ignorados}")

    # 🔹 Aplicar substituições extras do substituir_texto_blob_data
    if SUBSTITUICOES_JSON and SUBSTITUICOES_JSON.exists():
        try:
            with open(SUBSTITUICOES_JSON, "r", encoding="utf-8") as f:
                substituicoes_extras = json.load(f)
        except Exception as e:
            print(f"⚠️ Erro ao carregar substituições extras: {e}")
            substituicoes_extras = []

        extras_aplicadas = 0
        extras_ignoradas = 0

        for sub in substituicoes_extras:
            offset = sub["offset"]
            length = sub["length"]
            novo_texto = sub["novoTexto"]

            novo_bytes = novo_texto.encode("utf-8")

            if len(novo_bytes) <= length:
                raw_data[offset:offset + length] = novo_bytes.ljust(length, b"\x00")
                extras_aplicadas += 1
            else:
                extras_ignoradas += 1
                print(f"⚠️ Substituição extra ignorada (texto maior): {novo_texto}")

        print(f"✅ Substituições extras aplicadas: {extras_aplicadas}, ignoradas: {extras_ignoradas}")
    else:
        print("ℹ️ Nenhuma substituição extra encontrada ou configurada.")

    # 🔹 Salvar o blob final
    with open(OUTPUT_BLOB, "wb") as f:
        f.write(raw_data)

    print(f"🎉 Injeção final concluída. Arquivo salvo em: {OUTPUT_BLOB}")

if __name__ == "__main__":
    main()
