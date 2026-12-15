#!/usr/bin/env bash
set -euo pipefail

# Автоустановка проекта Вирт РПЛ на чистый Ubuntu/Debian VPS
REPO_URL="https://github.com/referaly84-hue/qqwdcvhyya.git"
APP_DIR="/opt/virt-rpl"

echo "=== 1. Обновление системы и установка Node.js 22 + git ==="
sudo apt-get update -y
sudo apt-get install -y curl git build-essential ca-certificates
if ! command -v node >/dev/null 2>&1; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi

echo "=== 2. Установка PM2 ==="
sudo npm install -g pm2

echo "=== 3. Клонирование репозитория ==="
if [ ! -d "$APP_DIR" ]; then
  sudo mkdir -p "$APP_DIR"
  sudo chown -R "$USER":"$USER" "$APP_DIR"
  git clone "$REPO_URL" "$APP_DIR"
else
  cd "$APP_DIR" && git pull
fi

cd "$APP_DIR"
echo "=== 4. Установка зависимостей ==="
npm install

echo "=== 5. Сборка проекта ==="
echo "НЕ ЗАБУДЬ перед запуском:"
echo "  1) Скопировать свои secrets.json и (если без внешней БД) папку data/ в $APP_DIR"
echo "  2) Создать $APP_DIR/.env (из .env.example) и указать APP_URL=https://ТВОЙ-ДОМЕН-LAYERO"
echo "  3) Запустить: node server-patch.mjs && npm run build"
echo "  4) Запустить через PM2: pm2 start ecosystem.config.cjs && pm2 save && pm2 startup"
