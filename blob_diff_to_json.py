import re
import json
from pathlib import Path
import sys

# 🔹 Carregar configurações do arquivo config.json
try:
    with open("public/config.json", "r", encoding="utf-8") as arquivo_config:
        configs = json.load(arquivo_config)
except FileNotFoundError:
    print("❌ Arquivo config.json não encontrado.")
    sys.exit(1)
except json.JSONDecodeError:
    print("❌ Erro ao ler o arquivo config.json. Verifique a sintaxe JSON.")
    sys.exit(1)

# 🔹 Usar o perfil padrão definido em config.json
if "profile" not in configs:
    print("❌ Chave 'profile' não encontrada em config.json")
    sys.exit(1)

perfil = configs["profile"]

if perfil not in configs:
    print(f"❌ Perfil '{perfil}' não encontrado em config.json")
    sys.exit(1)

arquivo_entrada = Path(configs[perfil]["input_blob"])
arquivo_saida = Path(configs[perfil]["diff_output_json"])

# Regex para validar string legível humana
# Aceita letras (ASCII e acentuadas), números, espaços e pontuação comum
legivel_regex = re.compile(r"^[\wÀ-ÿ ,.'’\-:;!?\"()]+$", re.UNICODE)

# 🔹 Ler dados brutos do arquivo .blob
try:
    with open(arquivo_entrada, "rb") as f:
        dados_brutos = f.read()
except FileNotFoundError:
    print(f"❌ Arquivo de entrada '{arquivo_entrada}' não encontrado.")
    sys.exit(1)

strings = []
buffer = []
offset_inicio = None

# 🔹 Percorrer bytes para identificar strings legíveis
for i, byte in enumerate(dados_brutos):
    if byte != 0:  # ignorar byte nulo
        if offset_inicio is None:
            offset_inicio = i
        buffer.append(byte)
    else:
        if buffer and len(buffer) >= 4:
            try:
                texto = bytes(buffer).decode("utf-8", errors="ignore").strip()
            except:
                texto = ""

            if texto:
                # Permitir palavras-chave técnicas mesmo que não passem no regex
                if texto.startswith("d.") or texto.startswith("noesis.Text."):
                    aceita = True
                else:
                    aceita = bool(legivel_regex.match(texto))

                if aceita:
                    strings.append({
                        "offset": offset_inicio,
                        "length": len(texto),
                        "text": texto,
                        "raw": texto
                    })

        buffer = []
        offset_inicio = None

# Captura final se o arquivo terminar sem byte nulo
if buffer and len(buffer) >= 4:
    try:
        texto = bytes(buffer).decode("utf-8", errors="ignore").strip()
    except:
        texto = ""

    if texto:
        if texto.startswith("d.") or texto.startswith("noesis.Text."):
            aceita = True
        else:
            aceita = bool(legivel_regex.match(texto))

        if aceita:
            strings.append({
                "offset": offset_inicio,
                "length": len(texto),
                "text": texto,
                "raw": texto
            })

# 🔹 Salvar resultado em JSON
with open(arquivo_saida, "w", encoding="utf-8") as f:
    json.dump(strings, f, ensure_ascii=False, indent=2)

print(f"✅ Extração concluída! {len(strings)} frases salvas em {arquivo_saida}")
