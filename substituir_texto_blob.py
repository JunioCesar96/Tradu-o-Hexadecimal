import sys
import json
from pathlib import Path
import io

# Forçar saída UTF-8 para evitar erros com caracteres especiais
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8')


def main():
    try:
        entrada = json.loads(sys.stdin.read())

        offset = int(entrada["offset"])
        length = int(entrada["length"])
        novo_texto = entrada["novoTexto"]

        # Verifica se novo_texto está vindo como bytes codificados
        if isinstance(novo_texto, bytes):
            novo_texto = novo_texto.decode("utf-8", errors="replace")

    except Exception as e:
        print(f"[ERRO] Entrada inválida: {e}", file=sys.stderr)
        sys.exit(1)

    # 🔹 Carrega o config.json
    try:
        with open("public/config.json", "r", encoding="utf-8") as f:
            configs = json.load(f)
    except Exception as e:
        print(f"[ERRO] Falha ao carregar config.json: {e}", file=sys.stderr)
        sys.exit(1)

    perfil = configs.get("profile")
    if not perfil or perfil not in configs:
        print(f"[ERRO] Perfil inválido: {perfil}", file=sys.stderr)
        sys.exit(1)

    config_perfil = configs[perfil]
    arquivo_blob = Path(config_perfil["translated_blob_output"])
    json_substituicoes = Path(config_perfil["substituir_texto_blob_data"])

    if not arquivo_blob.exists():
        print(f"[ERRO] Blob '{arquivo_blob}' não encontrado.", file=sys.stderr)
        sys.exit(1)

    # Codifica o novo texto para bytes
    novo_bytes = novo_texto.encode("utf-8")

    if len(novo_bytes) > length:
        print(f"[ERRO] Texto ({novo_bytes}) novo maior que o espaço disponível ({len(novo_bytes)} > {length})", file=sys.stderr)
        sys.exit(1)

    try:
        # 🔹 Lê e modifica o blob
        dados = bytearray(arquivo_blob.read_bytes())
        dados[offset:offset+length] = novo_bytes.ljust(length, b"\x00")

        with open(arquivo_blob, "wb") as f:
            f.write(dados)

        # 🔹 Atualiza ou cria o JSON de substituições
        substituicao = {
            "offset": offset,
            "length": length,
            "novoTexto": novo_texto
        }

        substituicoes = []
        if json_substituicoes.exists():
            try:
                with open(json_substituicoes, "r", encoding="utf-8") as f:
                    substituicoes = json.load(f)
            except Exception as e:
                print(f"[AVISO] Falha ao ler JSON existente, criando novo: {e}", file=sys.stderr)

        # Evita duplicatas (substituição no mesmo offset)
        substituicoes = [s for s in substituicoes if s["offset"] != offset]
        substituicoes.append(substituicao)

        with open(json_substituicoes, "w", encoding="utf-8") as f:
            json.dump(substituicoes, f, ensure_ascii=False, indent=2)

        print("✅ Substituição concluída e registrada.")
        sys.exit(0)

    except Exception as e:
        print(f"[ERRO] Falha ao modificar blob: {e}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
