import os

def abrir_jogo_steam():
    steam_link = "steam://rungameid/3401450"
    os.startfile(steam_link)  # Vai abrir o jogo via Steam

if __name__ == "__main__":
    abrir_jogo_steam()
