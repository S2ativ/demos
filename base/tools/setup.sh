#!/bin/sh
# Готовит инструменты в новом контейнере: node-пакеты и python для фото и шрифтов.
set -e
cd "$(dirname "$0")/.."
npm install --no-audit --no-fund --silent
[ -d .venv ] || python3 -m venv .venv
.venv/bin/pip install -q -r tools/requirements.txt
echo "Готово"
