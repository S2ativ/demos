#!/usr/bin/env python3
"""Шрифты для сайта: скачивает с Google Fonts, оставляет кириллицу и латиницу, пишет woff2 и лицензию.
base/.venv/bin/python base/tools/fonts.py <сайт> <папка в google/fonts> <файл.ttf> <короткое имя> [ось=мин:макс ...]
Пример: fonts.py plusminus sofiasans "SofiaSans[wght].ttf" text wght=400:700
Нет знака рубля в шрифте - скрипт предупредит: подключи rub.woff2 (делается из Onest командой с именем rub)."""
import os, subprocess, sys, urllib.parse
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
site, fam, file, name, *axes = sys.argv[1:]
cache = os.path.join(ROOT, 'base', '.cache', 'fonts'); os.makedirs(cache, exist_ok=True)
out = os.path.join(ROOT, 'sites', site, 'fonts'); os.makedirs(out, exist_ok=True)
url = f'https://raw.githubusercontent.com/google/fonts/main/ofl/{fam}/'
src = os.path.join(cache, file)
def get(u, p):
    if not os.path.exists(p): subprocess.run(['curl', '-sfL', '-o', p, u], check=True)
get(url + urllib.parse.quote(file), src); get(url + 'OFL.txt', os.path.join(out, f'OFL-{fam}.txt'))
f = TTFont(src)
if axes: f = instancer.instantiateVariableFont(f, {a.split('=')[0]: tuple(map(float, a.split('=')[1].split(':'))) if ':' in a else float(a.split('=')[1]) for a in axes})
if 'gvar' in f:  # у некоторых шрифтов в таблице нет части знаков, и библиотека падает
    v = f['gvar'].variations; f['gvar'].variations = {g: (v[g] if g in v else []) for g in f.getGlyphOrder()}
cps = [0x20BD] if name == 'rub' else [*range(0x20, 0x7F), 0xA0, 0xAB, 0xB0, 0xB1, 0xB2, 0xB7, 0xBB, 0xD7, *range(0x401, 0x452), 0x2013, 0x2014, 0x2019, 0x201C, 0x201D, 0x201E, 0x2022, 0x2026, 0x2116, 0x2190, 0x2191, 0x2192, 0x2193, 0x20BD, 0x2212]
o = subset.Options(); o.flavor = 'woff2'; o.layout_features = ['kern', 'liga', 'locl', 'tnum', 'case', 'calt', 'mark', 'ccmp']
s = subset.Subsetter(o); s.populate(unicodes=cps); s.subset(f)
p = os.path.join(out, name + '.woff2'); f.flavor = 'woff2'; f.save(p)
print(p, os.path.getsize(p) // 1024, 'КБ', '' if 0x20BD in f.getBestCmap() else 'НЕТ ЗНАКА РУБЛЯ')
