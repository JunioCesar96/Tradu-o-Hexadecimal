import sys
import json
import re
from pathlib import Path

def main():
    # Lê o texto do stdin
    texto = sys.stdin.read().strip()
    print(f"[DEBUG] Texto recebido: {repr(texto)}", file=sys.stderr)

    if not texto:
        print(json.dumps(None))
        sys.exit(0)

    # Carregar config
    try:
        with open("public/config.json", "r", encoding="utf-8") as f:
            configs = json.load(f)
    except Exception as e:
        print(f"[ERRO] Falha ao carregar config.json: {e}", file=sys.stderr)
        print(json.dumps(None))
        sys.exit(1)

    perfil = configs.get("profile")
    if not perfil or perfil not in configs:
        print(f"[ERRO] Perfil '{perfil}' não encontrado nas configurações.", file=sys.stderr)
        print(json.dumps(None))
        sys.exit(1)

    arquivo_blob = Path(configs[perfil]["input_blob"])
    if not arquivo_blob.exists():
        print(f"[ERRO] Arquivo '{arquivo_blob}' não encontrado.", file=sys.stderr)
        print(json.dumps(None))
        sys.exit(1)

    dados_brutos = arquivo_blob.read_bytes()

    def decodificar_com_tentativa(bytes_data):
        try:
            return bytes_data.decode("latin-1", errors="replace")
        except Exception as e:
            print(f"[DEBUG] Erro ao tentar decodificar com UTF-8: {e}", file=sys.stderr)
            return bytes_data.decode("utf-8", errors="replace")

    def extrair_strings_legiveis(buffer):
        strings = []
        buffer_temp = []
        offset_inicio = None

        for i, b in enumerate(buffer):
            if b != 0:
                if offset_inicio is None:
                    offset_inicio = i
                buffer_temp.append(b)
            else:
                if len(buffer_temp) >= 4:
                    texto_ = decodificar_com_tentativa(bytes(buffer_temp)).strip()
                    if texto_:
                        strings.append((offset_inicio, texto_))
                buffer_temp = []
                offset_inicio = None

        if len(buffer_temp) >= 4:
            texto_ = decodificar_com_tentativa(bytes(buffer_temp)).strip()
            if texto_:
                strings.append((offset_inicio, texto_))

        return strings

    strings_legiveis = extrair_strings_legiveis(dados_brutos)

    print("[DEBUG] Strings extraídas:", file=sys.stderr)
    for offset, s in strings_legiveis:
        print(f"  [OFFSET {offset}] {repr(s)}", file=sys.stderr)

    regex = re.compile(re.escape(texto), re.IGNORECASE)

    resultados = []

    # Buscar em todas as strings legíveis
    for offset, s in strings_legiveis:
        if regex.search(s):
            resultados.append({
                "offset": offset,
                "length": len(s),
                "text": s
            })

    # Se encontrou resultados nas strings legíveis, retorna todos
    if resultados:
        print(json.dumps(resultados, ensure_ascii=False))
        sys.exit(0)

    # Caso contrário, busca por sequência de bytes
    print("[DEBUG] Iniciando fallback: busca por bytes brutos", file=sys.stderr)
    possiveis_codificacoes = []
    try:
        possiveis_codificacoes.append(texto.encode("utf-8"))
    except:
        pass
    try:
        possiveis_codificacoes.append(texto.encode("latin-1"))
    except:
        pass

    for sequencia_bytes in possiveis_codificacoes:
        start = 0
        while True:
            pos = dados_brutos.find(sequencia_bytes, start)
            if pos == -1:
                break
            try:
                texto_reconstruido = sequencia_bytes.decode("utf-8")
            except:
                texto_reconstruido = sequencia_bytes.decode("latin-1", errors="replace")

            resultados.append({
                "offset": pos,
                "length": len(sequencia_bytes),
                "text": texto_reconstruido
            })
            start = pos + 1  # continua buscando a partir da próxima posição

    if resultados:
        print(json.dumps(resultados, ensure_ascii=False))
        sys.exit(0)

    # Nenhum texto encontrado
    print(json.dumps(None))
    sys.exit(0)

if __name__ == "__main__":
    main()
