import json
import sys
import time
from pathlib import Path
import io

# Força o stdout a ser UTF-8 (corrige erro com emojis no terminal do Windows)
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')


def gerar_diferencas(file_original, file_traduzido, file_saida, backup_dir: Path, profile: str):
    # Carregar os arquivos
    with open(file_original, "r", encoding="utf-8") as f:
        original = json.load(f)

    with open(file_traduzido, "r", encoding="utf-8") as f:
        traduzido = json.load(f)

    # Criar dicionário para lookup rápido pelo offset
    original_dict = {entry["offset"]: entry["text"] for entry in original}

    # Comparar e coletar apenas as mudanças
    changes = []
    for entry in traduzido:
        offset = entry["offset"]
        text = entry["text"]
        if offset not in original_dict or original_dict[offset] != text:
            changes.append(entry)

    # Salvar resultado
    with open(file_saida, "w", encoding="utf-8") as f:
        json.dump(changes, f, ensure_ascii=False, indent=2)

    # Backup do arquivo traduzido completo
    backup_dir.mkdir(parents=True, exist_ok=True)
    timestamp = time.strftime("%Y%m%d_%H%M%S")
    backup_file = backup_dir / f"backup_{profile}_{timestamp}.json"

    with open(backup_file, "w", encoding="utf-8") as f:
        json.dump(traduzido, f, ensure_ascii=False, indent=2)

    print(f"[OK] Arquivo de diferenças salvo em: {file_saida}")
    print(f"[OK] Backup salvo em: {backup_file}")

if __name__ == "__main__":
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

    # 🔹 Perfil padrão do config.json
    perfil_padrao = config.get("profile")
    if not perfil_padrao:
        print("[ERRO] Chave 'profile' não encontrada em config.json")
        sys.exit(1)

    # 🔹 Usar perfil padrão ou sobrescrever via argumento
    profile = perfil_padrao
    if len(sys.argv) > 1:
        profile = sys.argv[1]

    if profile not in config:
        print(f"[ERRO] Perfil '{profile}' não encontrado em config.json")
        sys.exit(1)

    cfg = config[profile]

    file_original = Path(cfg["string_output_json"])              # original extraído
    file_traduzido = Path(cfg["translated_strings_json"])        # tradução feita pelo usuário
    file_saida = Path(cfg["just_changes_output_json"])           # resultado: só mudanças
    backup_dir = Path("public/backup_traducao/")

    gerar_diferencas(file_original, file_traduzido, file_saida, backup_dir, profile)
