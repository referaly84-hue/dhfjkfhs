# Схема работы «Через Layero на свой VPS» (без потери рекламы Adsgram)

## Как это устроено
1. **Layero (внешний домен)** остаётся точкой входа для Telegram Mini App и Adsgram.
   На Layero больше не крутится тяжёлый сервер, база и симуляция матчей — там запущен только лёгкий реверс-прокси (`layero-proxy/proxy.mjs`, ~15–20 МБ RAM, 0 зависимостей).
2. **Твой новый VPS** крутит весь основной проект (`server.ts` → `server.js`, фронтенд `dist/`, PostgreSQL / `data/`, ИИ-симуляцию, Telegram-бота и проверку Adsgram S2S).
3. **Почему реклама Adsgram не слетит:**
   - Telegram открывает Mini App по старому URL Layero (`window.location.origin` не меняется).
   - Adsgram проверяет домен Mini App — он остаётся тем же самым доменом Layero.
   - S2S Reward callback от серверов Adsgram приходит на `https://твой-домен.layero/api/ads/sdk-reward`, а `proxy.mjs` мгновенно пробрасывает его на твой VPS.

---

## Шаг 1. Подготовь и запусти свой новый VPS
1. Загрузи код на VPS:
   ```bash
   bash setup-vps.sh
   ```
   *(или вручную `git clone https://github.com/referaly84-hue/qqwdcvhyya.git /opt/virt-rpl`)*
2. Перенеси секреты и данные со старого сервера на VPS:
   - `secrets.json` (ключи Gemini, `tgToken`, `databaseUrl` и т.д.) → в `/opt/virt-rpl/secrets.json`
   - Если данные хранятся локально в файлах (а не во внешнем PostgreSQL), перенеси папку `data/` и `club_codes.json`.
   - Если используешь локальный PostgreSQL на VPS — перенеси дамп `pg_dump` → `pg_restore` и обнови `databaseUrl` / `DATABASE_URL`.
3. Скопируй `vps-server/server-patch.mjs`, `vps-server/ecosystem.config.cjs` в `/opt/virt-rpl/`.
4. Создай `/opt/virt-rpl/.env` (на основе `vps-server/.env.example`) и обязательно впиши туда свой домен Layero:
   ```env
   NODE_ENV=production
   PORT=3000
   APP_URL=https://твой-домен-на-layero
   ```
5. Примени патч (включает `trust proxy`, снимает лимит 128 МБ RAM и отключает 5-минутный таймаут для SSE-трансляций `/api/live/:id`), собери и запусти сервер:
   ```bash
   cd /opt/virt-rpl
   node server-patch.mjs
   npm run build
   pm2 start ecosystem.config.cjs
   pm2 save
   pm2 startup
   ```
6. **Рекомендуется для HTTPS между Layero и VPS:**
   Если у тебя есть любой запасной/технический домен или поддомен (например `origin.mydomain.ru`), направь его A-запись на IP нового VPS и подними Caddy (`vps-server/Caddyfile`) или Nginx (`vps-server/nginx.conf`). Тогда `TARGET_URL` на Layero будет `https://origin.mydomain.ru`.
   Если домена пока нет — открой порт (или используй `http://IP_ТВОЕГО_VPS:3000`), а позже подключишь домен.

---

## Шаг 2. Переключи Layero в режим лёгкого прокси
> ⚠️ На Layero код проекта заменяется на два файла из папки `layero-proxy/`.
> Обязательно сначала убедись, что VPS уже отвечает (например `curl http://IP_VPS:3000/api/state`).

1. В отдельном репозитории/деплое для Layero оставь только:
   - `proxy.mjs` (из `layero-proxy/proxy.mjs`)
   - `package.json` (из `layero-proxy/package.json`)
2. В настройках переменных окружения (Env) на Layero добавь:
   - `TARGET_URL` = `http://IP_ТВОЕГО_VPS:3000` (или `https://origin.mydomain.ru`)
   - `BRIDGE_SECRET` = такой же ключ, как на VPS (необязательно, но защищает VPS от прямых запросов в обход Layero)
3. Задеплой Layero заново. Сборка пройдёт за секунду, потребление памяти упадёт до ~20 МБ.

---

## Шаг 3. Проверка после переключения
1. Открой `https://твой-домен-на-layero/_proxy/health` — должно вернуть `{"ok":true,"mode":"layero-reverse-proxy",...}`.
2. Открой сам сайт в браузере и в Telegram Mini App — всё должно грузиться моментально с нового VPS.
3. Проверь лайв-матч (`/api/live/:id`) и тестовый просмотр рекламы Adsgram (и S2S-лог в админке).

---

## Когда захочешь полностью уйти с Layero
1. Привяжи свой основной домен к VPS (через Caddy или Nginx + SSL).
2. Поменяй `APP_URL` в `.env` и `siteUrl` в админке на новый домен.
3. В `@BotFather` смени Web App URL на новый домен, а в кабинете Adsgram добавь/обнови площадку на новый домен.
4. После этого Layero можно будет спокойно отключить.
