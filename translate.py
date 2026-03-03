import sys
import io
import json
from deep_translator import GoogleTranslator

# Força o stdout como UTF-8 (corrige emojis e acentos no Windows)
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')


def translate_text(text, profile_name=None, config_path="public/config.json"):
    """ Traduz o texto usando os campos do perfil: base_lang_translation -> translation_lang """

    try:
        with open(config_path, "r", encoding="utf-8") as f:
            config = json.load(f)
    except FileNotFoundError:
        raise FileNotFoundError("[ERRO] Arquivo config.json não encontrado.")
    except json.JSONDecodeError:
        raise ValueError("[ERRO] Erro ao ler o config.json. Verifique a sintaxe.")

    # Usa perfil fornecido ou o default
    if not profile_name:
        profile_name = config.get("profile")
    if not profile_name:
        raise ValueError("[ERRO] Nenhum perfil definido no config.json.")

    if profile_name not in config:
        raise ValueError(f"[ERRO] Perfil '{profile_name}' não encontrado no config.json.")

    perfil = config[profile_name]

    # Pega idiomas do perfil
    source_lang = perfil.get("base_lang_translation")
    target_lang = perfil.get("translation_lang")

    if not source_lang or not target_lang:
        raise ValueError("[ERRO] Idiomas não definidos no perfil do config.json.")

    # Traduz
    translator = GoogleTranslator(source=source_lang, target=target_lang)
    return translator.translate(text)


def main():
    # Recebe o texto via stdin
    text = sys.stdin.read()
    if not text.strip():
        print("[AVISO] Nenhum texto fornecido para tradução.")
        sys.exit(1)

    # Pega perfil via argumento ou usa padrão
    profile_arg = None
    if len(sys.argv) > 1:
        profile_arg = sys.argv[1]

    try:
        translated = translate_text(text, profile_name=profile_arg)
        print(translated)
    except Exception as e:
        print(f"[ERRO] Erro ao traduzir: {e}")
        sys.exit(1)


if __name__ == "__main__":
    main()
