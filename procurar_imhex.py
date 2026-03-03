import sys
import json
from pathlib import Path

# Caminho absoluto para o executável do ImHex (não está sendo usado aqui, mas mantido)
IMHEX_PATH = r"C:\Program Files\ImHex\imhex.exe"

def main():
    texto = sys.stdin.read().strip()
    print(f"[DEBUG] Texto recebido: {repr(texto)}", file=sys.stderr)

    if not texto:
        print(json.dumps(None))
        sys.exit(0)

    # Carrega config.json
    try:
        with open("public/config.json", "r", encoding="utf-8") as f:
            configs = json.load(f)
    except Exception as e:
        print(f"[ERRO] Falha ao carregar config.json: {e}", file=sys.stderr)
        print(json.dumps(None))
        sys.exit(1)

    perfil = configs.get("profile")
    if not perfil or perfil not in configs:
        print(f"[ERRO] Perfil '{perfil}' inválido.", file=sys.stderr)
        print(json.dumps(None))
        sys.exit(1)

    blob_path = Path(configs[perfil]["input_blob"])
    if not blob_path.exists():
        print(f"[ERRO] Arquivo blob '{blob_path}' não encontrado.", file=sys.stderr)
        print(json.dumps(None))
        sys.exit(1)

    dados = blob_path.read_bytes()

    # Codificações para testar
    codificacoes = ["utf-8", "latin-1", "windows-1252"]
    texto_bytes = None
    nome_codec = None

    for codec in codificacoes:
        try:
            tb = texto.encode(codec)
            if tb in dados:
                texto_bytes = tb
                nome_codec = codec
                break
        except Exception:
            continue

    if not texto_bytes or nome_codec is None:
        print(f"[ERRO] Texto não encontrado em nenhuma codificação testada.", file=sys.stderr)
        print(json.dumps(None))
        sys.exit(1)

    resultados = []
    start = 0
    while True:
        offset = dados.find(texto_bytes, start)
        if offset == -1:
            break

        try:
            texto_decodificado = texto_bytes.decode(nome_codec)
        except Exception as e:
            print(f"[DEBUG] Erro ao decodificar com {nome_codec}: {e}", file=sys.stderr)
            texto_decodificado = texto_bytes.decode(nome_codec, errors="replace")

        resultados.append({
            "offset": offset,
            "length": len(texto_decodificado),
            "text": texto_decodificado
        })

        start = offset + 1  # continua buscando após o offset atual

    if resultados:
        print(json.dumps(resultados, ensure_ascii=False))
    else:
        print(json.dumps(None))

    sys.exit(0)

if __name__ == "__main__":
    main()
