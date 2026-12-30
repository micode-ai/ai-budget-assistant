"""Regenerate public/fonts/*.woff2 from the installed @expo-google-fonts/montserrat.

The web app used the package's .ttf files: 1.33 MB, served without compression, and the first
screen waited for them. Same glyphs, same metrics, only the container differs (ABA-1112).
Needs `pip install fonttools brotli`. Run from anywhere.
"""
from pathlib import Path

from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[3]
SRC = ROOT / 'node_modules/@expo-google-fonts/montserrat'
OUT = ROOT / 'apps/mobile/public/fonts'

for weight in ('400Regular', '500Medium', '600SemiBold', '700Bold'):
    font = TTFont(SRC / weight / f'Montserrat_{weight}.ttf', recalcTimestamp=False)
    font.flavor = 'woff2'
    target = OUT / f'Montserrat_{weight}.woff2'
    font.save(target)
    print(target.name, target.stat().st_size)
