#!/bin/bash
cd "$(dirname "$0")" || exit 1
export PATH="/usr/local/bin:$HOME/.local/node/bin:$PATH"

if ! command -v node >/dev/null 2>&1; then
  echo "Нужен Node.js 22 или новее: https://nodejs.org"
  echo "Нажмите Enter, чтобы закрыть окно."
  read -r
  exit 1
fi

if [ ! -d node_modules ]; then
  echo "Первый запуск: устанавливаю зависимости..."
  npm install || {
    echo "Не удалось установить зависимости."
    read -r
    exit 1
  }
fi

npm start
echo
echo "Программа остановлена. Нажмите Enter, чтобы закрыть окно."
read -r
