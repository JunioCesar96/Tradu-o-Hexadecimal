# compress_blob.py
import gzip
import shutil
from pathlib import Path

INPUT_FILE = Path("game_pt-br.blob")   # arquivo traduzido
OUTPUT_FILE = Path("game_pt-br.blob.gz")  # arquivo comprimido

with open(INPUT_FILE, "rb") as f_in:
    with gzip.open(OUTPUT_FILE, "wb") as f_out:
        shutil.copyfileobj(f_in, f_out)

print(f"Arquivo comprimido salvo em: {OUTPUT_FILE}")
