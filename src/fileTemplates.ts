export interface BridgeConfig {
  layeroUrl: string;
  vpsTargetUrl: string;
  vpsDomain: string;
  bridgeSecret: string;
  vpsRamMb: number;
  insecureTls: boolean;
}

export interface GeneratedFile {
  id: string;
  group: "layero" | "vps" | "guide";
  path: string;
  filename: string;
  description: string;
  language: string;
  content: string;
}

function cleanUrl(raw: string, fallback: string): string {
  const trimmed = raw.trim().replace(/\/+$/, "");
  return trimmed || fallback;
}

export function buildGeneratedFiles(cfg: BridgeConfig): GeneratedFile[] {
  const layeroUrl = cleanUrl(cfg.layeroUrl, "https://your-app.layero.ru");
  const vpsTargetUrl = cleanUrl(cfg.vpsTargetUrl, "http://123.45.67.89:3000");
  const vpsDomain = cfg.vpsDomain.trim() || "origin.yourdomain.ru";
  const secret = cfg.bridgeSecret.trim();
  const ramMb = cfg.vpsRamMb || 2048;

  const proxyMjs = `import http from "node:http";
import https from "node:https";
import net from "node:net";
import tls from "node:tls";

const PORT = Number(process.env.PORT) || 3000;
const RAW_TARGET = (
  process.env.TARGET_URL ||
  process.env.BACKEND_URL ||
  process.env.VPS_URL ||
  ""
).trim().replace(/\\/+$/, "");

const BRIDGE_SECRET = (process.env.BRIDGE_SECRET || "").trim();
const INSECURE_TLS = process.env.TARGET_INSECURE_TLS === "1" || process.env.TARGET_INSECURE_TLS === "true";
const REQUEST_TIMEOUT_MS = Number(process.env.REQUEST_TIMEOUT_MS) || 120_000;

let targetUrl = null;
try {
  if (RAW_TARGET) targetUrl = new URL(RAW_TARGET);
} catch (err) {
  console.error("[LayeroProxy] Некорректный TARGET_URL:", RAW_TARGET, err?.message || err);
}

const isHttpsTarget = targetUrl?.protocol === "https:";

const httpAgent = new http.Agent({
  keepAlive: true,
  keepAliveMsecs: 15_000,
  maxSockets: 128,
  maxFreeSockets: 32,
});

const httpsAgent = new https.Agent({
  keepAlive: true,
  keepAliveMsecs: 15_000,
  maxSockets: 128,
  maxFreeSockets: 32,
  rejectUnauthorized: !INSECURE_TLS,
});

function getClientIp(req) {
  const xff = req.headers["x-forwarded-for"];
  if (typeof xff === "string" && xff.trim()) {
    return xff.split(",")[0].trim();
  }
  return req.socket?.remoteAddress || "";
}

function getPublicProto(req) {
  const xfp = req.headers["x-forwarded-proto"];
  if (typeof xfp === "string" && xfp.trim()) {
    return xfp.split(",")[0].trim();
  }
  return req.socket?.encrypted ? "https" : "http";
}

function isSseRequest(req) {
  const url = req.url || "";
  const accept = String(req.headers["accept"] || "");
  return url.startsWith("/api/live/") || accept.includes("text/event-stream");
}

function rewriteResponseHeaders(rawHeaders, publicHost, publicProto) {
  const out = {};
  for (const [k, v] of Object.entries(rawHeaders)) {
    if (v === undefined) continue;
    const lower = k.toLowerCase();
    if (lower === "connection" || lower === "keep-alive" || lower === "transfer-encoding") {
      continue;
    }
    if (lower === "location" && typeof v === "string" && targetUrl && publicHost) {
      const targetOrigin = targetUrl.origin;
      if (v.startsWith(targetOrigin)) {
        out[k] = \`\${publicProto}://\${publicHost}\${v.slice(targetOrigin.length)}\`;
        continue;
      }
    }
    if (lower === "set-cookie" && targetUrl && publicHost) {
      const hostOnly = publicHost.split(":")[0];
      const arr = Array.isArray(v) ? v : [v];
      out[k] = arr.map((cookie) =>
        cookie.replace(/;\\s*domain=[^;]+/gi, \`; Domain=\${hostOnly}\`)
      );
      continue;
    }
    out[k] = v;
  }
  return out;
}

const server = http.createServer((req, res) => {
  if (req.url === "/_proxy/health") {
    const body = JSON.stringify({
      ok: Boolean(targetUrl),
      mode: "layero-reverse-proxy",
      targetConfigured: Boolean(targetUrl),
      uptimeSec: Math.round(process.uptime()),
    });
    res.writeHead(targetUrl ? 200 : 503, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    });
    res.end(body);
    return;
  }

  if (!targetUrl) {
    res.writeHead(503, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    });
    res.end(
      "<!doctype html><meta charset=utf-8><title>Proxy Setup</title>" +
        "<body style='font-family:system-ui;padding:32px;max-width:560px;margin:auto'>" +
        "<h2>Layero Reverse Proxy запущен, но TARGET_URL не задан</h2>" +
        "<p>Укажите переменную окружения <code>TARGET_URL</code> в настройках Layero.</p>" +
        "</body>"
    );
    return;
  }

  const sse = isSseRequest(req);
  if (sse) {
    req.socket?.setTimeout(0);
    req.socket?.setNoDelay(true);
    res.socket?.setTimeout(0);
  }

  const publicHost = String(req.headers["x-forwarded-host"] || req.headers["host"] || "");
  const publicProto = getPublicProto(req);
  const clientIp = getClientIp(req);

  const forwardHeaders = { ...req.headers };
  forwardHeaders["host"] = targetUrl.host;
  forwardHeaders["x-forwarded-host"] = publicHost;
  forwardHeaders["x-forwarded-proto"] = publicProto;
  forwardHeaders["x-forwarded-for"] = req.headers["x-forwarded-for"]
    ? \`\${req.headers["x-forwarded-for"]}, \${req.socket?.remoteAddress || ""}\`.replace(/,\\s*$/, "")
    : clientIp;
  if (clientIp) forwardHeaders["x-real-ip"] = clientIp;
  if (BRIDGE_SECRET) forwardHeaders["x-bridge-secret"] = BRIDGE_SECRET;

  const basePath = targetUrl.pathname === "/" ? "" : targetUrl.pathname.replace(/\\/+$/, "");
  const reqPath = \`\${basePath}\${req.url || "/"}\`;

  const transport = isHttpsTarget ? https : http;
  const proxyReq = transport.request(
    {
      protocol: targetUrl.protocol,
      hostname: targetUrl.hostname,
      port: targetUrl.port || (isHttpsTarget ? 443 : 80),
      path: reqPath,
      method: req.method,
      headers: forwardHeaders,
      agent: isHttpsTarget ? httpsAgent : httpAgent,
      timeout: sse ? 0 : REQUEST_TIMEOUT_MS,
      rejectUnauthorized: !INSECURE_TLS,
    },
    (proxyRes) => {
      const contentType = String(proxyRes.headers["content-type"] || "");
      const isStream = sse || contentType.includes("text/event-stream");
      const outHeaders = rewriteResponseHeaders(proxyRes.headers, publicHost, publicProto);

      if (isStream) {
        outHeaders["cache-control"] = "no-cache, no-transform";
        outHeaders["x-accel-buffering"] = "no";
        proxyRes.socket?.setTimeout(0);
      }

      res.writeHead(proxyRes.statusCode || 502, outHeaders);
      if (isStream) {
        res.flushHeaders?.();
      }
      proxyRes.pipe(res);

      proxyRes.on("error", (err) => {
        console.error("[LayeroProxy] Upstream response error:", err?.message || err);
        if (!res.writableEnded) res.destroy();
      });
    }
  );

  if (sse) {
    proxyReq.setTimeout(0);
  } else {
    proxyReq.on("timeout", () => {
      proxyReq.destroy(new Error("Upstream request timeout"));
    });
  }

  proxyReq.on("error", (err) => {
    console.error("[LayeroProxy] Upstream error:", req.method, req.url, err?.message || err);
    if (res.headersSent) {
      if (!res.writableEnded) res.destroy();
      return;
    }
    const wantsJson =
      (req.url || "").startsWith("/api/") ||
      String(req.headers["accept"] || "").includes("application/json");
    if (wantsJson) {
      res.writeHead(502, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "Retry-After": "3",
      });
      res.end(JSON.stringify({ ok: 0, error: "Основной сервер временно недоступен, повторите через пару секунд." }));
    } else {
      res.writeHead(502, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Retry-After": "3",
      });
      res.end(
        "<!doctype html><meta charset=utf-8><meta http-equiv='refresh' content='3'>" +
          "<body style='font-family:system-ui;padding:32px;text-align:center'>" +
          "<h3>Сервер перезагружается…</h3><p>Страница обновится автоматически через 3 секунды.</p></body>"
      );
    }
  });

  req.on("aborted", () => {
    proxyReq.destroy();
  });

  res.on("close", () => {
    if (!res.writableEnded) {
      proxyReq.destroy();
    }
  });

  req.pipe(proxyReq);
});

server.requestTimeout = 0;
server.headersTimeout = 65_000;
server.keepAliveTimeout = 65_000;

server.on("upgrade", (req, clientSocket, head) => {
  if (!targetUrl) {
    clientSocket.destroy();
    return;
  }
  const targetPort = Number(targetUrl.port) || (isHttpsTarget ? 443 : 80);
  const upstreamSocket = isHttpsTarget
    ? tls.connect({
        host: targetUrl.hostname,
        port: targetPort,
        servername: targetUrl.hostname,
        rejectUnauthorized: !INSECURE_TLS,
      })
    : net.connect({
        host: targetUrl.hostname,
        port: targetPort,
      });

  upstreamSocket.on("connect", () => {
    const publicHost = String(req.headers["x-forwarded-host"] || req.headers["host"] || "");
    const headersLines = [\`\${req.method} \${req.url} HTTP/\${req.httpVersion}\`];
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      const k = req.rawHeaders[i];
      const v = req.rawHeaders[i + 1];
      if (k.toLowerCase() === "host") {
        headersLines.push(\`Host: \${targetUrl.host}\`);
      } else {
        headersLines.push(\`\${k}: \${v}\`);
      }
    }
    if (publicHost) headersLines.push(\`X-Forwarded-Host: \${publicHost}\`);
    if (BRIDGE_SECRET) headersLines.push(\`X-Bridge-Secret: \${BRIDGE_SECRET}\`);
    upstreamSocket.write(headersLines.join("\\r\\n") + "\\r\\n\\r\\n");
    if (head && head.length) upstreamSocket.write(head);
    upstreamSocket.pipe(clientSocket);
    clientSocket.pipe(upstreamSocket);
  });

  upstreamSocket.on("error", () => clientSocket.destroy());
  clientSocket.on("error", () => upstreamSocket.destroy());
});

process.on("uncaughtException", (err) => {
  console.error("[LayeroProxy] uncaughtException:", err);
});
process.on("unhandledRejection", (err) => {
  console.error("[LayeroProxy] unhandledRejection:", err);
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(\`[LayeroProxy] Слушает порт \${PORT} -> \${targetUrl ? targetUrl.origin : "TARGET_URL не задан"}\`);
});`;

  const layeroPkg = `{
  "name": "layero-reverse-proxy",
  "private": true,
  "version": "1.0.0",
  "type": "module",
  "description": "Lightweight reverse proxy on Layero forwarding all traffic & Adsgram S2S to dedicated VPS",
  "scripts": {
    "dev": "node proxy.mjs",
    "build": "echo 'Layero proxy ready (no build needed)'",
    "start": "NODE_ENV=production sh -c 'if command -v bun >/dev/null 2>&1; then exec bun proxy.mjs; else exec node --optimize-for-size --max-old-space-size=64 proxy.mjs; fi'"
  }
}`;

  const layeroEnv = `# Переменные окружения в панели Layero
TARGET_URL="${vpsTargetUrl}"
BRIDGE_SECRET="${secret}"
TARGET_INSECURE_TLS="${cfg.insecureTls ? "1" : "0"}"`;

  const serverPatch = `import fs from "node:fs";
import path from "node:path";

const cwd = process.cwd();
const serverPath = path.join(cwd, "server.ts");
const pkgPath = path.join(cwd, "package.json");
const ramMb = Number(process.env.VPS_RAM_MB) || ${ramMb};

if (!fs.existsSync(serverPath)) {
  console.error("Ошибка: server.ts не найден в текущей папке:", cwd);
  process.exit(1);
}

let serverSrc = fs.readFileSync(serverPath, "utf8");
let serverChanged = false;

if (!serverSrc.includes('app.set("trust proxy"') && !serverSrc.includes("app.set('trust proxy'")) {
  const anchor = "var app = express();";
  if (serverSrc.includes(anchor)) {
    const bridgeSnippet = \`var app = express();
app.set("trust proxy", true);
app.use((req, res, next) => {
  const bridgeSecret = String(process.env.BRIDGE_SECRET || "").trim();
  if (bridgeSecret && req.headers["x-bridge-secret"] !== bridgeSecret) {
    return res.status(403).send("Forbidden");
  }
  next();
});\`;
    serverSrc = serverSrc.replace(anchor, bridgeSnippet);
    serverChanged = true;
    console.log("[server.ts] Добавлен trust proxy и проверка BRIDGE_SECRET");
  }
}

if (!serverSrc.includes("httpServer.requestTimeout = 0")) {
  const listenAnchor = 'app.listen(PORT, "0.0.0.0", () => {';
  if (serverSrc.includes(listenAnchor)) {
    serverSrc = serverSrc.replace(
      listenAnchor,
      'const httpServer = app.listen(PORT, "0.0.0.0", () => {'
    );
    const listenRegex = /(const httpServer = app\\.listen\\(PORT, "0\\.0\\.0\\.0", \\(\\) => \\{[\\s\\S]*?\\n  \\}\\);)/;
    if (listenRegex.test(serverSrc)) {
      serverSrc = serverSrc.replace(
        listenRegex,
        \`$1\\n  httpServer.requestTimeout = 0;\\n  httpServer.headersTimeout = 65000;\\n  httpServer.keepAliveTimeout = 65000;\`
      );
      serverChanged = true;
      console.log("[server.ts] Отключен requestTimeout для долгих SSE-трансляций /api/live/:id");
    }
  }
}

if (serverChanged) {
  fs.writeFileSync(serverPath, serverSrc, "utf8");
}

if (fs.existsSync(pkgPath)) {
  const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
  const oldStart = pkg?.scripts?.start || "";
  if (oldStart.includes("--max-old-space-size=128") || oldStart.includes("--optimize-for-size")) {
    pkg.scripts.start = \`NODE_ENV=production node --max-old-space-size=\${ramMb} server.js\`;
    fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\\n", "utf8");
    console.log(\`[package.json] Лимит памяти увеличен со 128 МБ до \${ramMb} МБ\`);
  }
}

console.log("Готово! Теперь выполни: npm install && npm run build");`;

  const vpsEnv = `NODE_ENV=production
PORT=3000

# Текущий домен Layero — нужен для ссылок в Telegram-боте и S2S-рекламы Adsgram
APP_URL="${layeroUrl}"

# Строка подключения к PostgreSQL (оставь пустой, если база в secrets.json или data/db.json)
DATABASE_URL=""

# Общий секрет между Layero и VPS (должен совпадать с Layero)
BRIDGE_SECRET="${secret}"`;

  const ecosystem = `module.exports = {
  apps: [
    {
      name: "virt-rpl",
      script: "./server.js",
      node_args: "--max-old-space-size=${ramMb}",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "${Math.max(512, Math.round(ramMb * 0.9))}M",
      env: {
        NODE_ENV: "production",
        PORT: 3000
      }
    }
  ]
};`;

  const caddyfile = `${vpsDomain} {
    encode zstd gzip

    @sse path /api/live/*
    handle @sse {
        reverse_proxy 127.0.0.1:3000 {
            flush_interval -1
            header_up Host {upstream_hostport}
            header_up X-Real-IP {remote_host}
        }
    }

    handle {
        reverse_proxy 127.0.0.1:3000 {
            header_up X-Real-IP {remote_host}
        }
    }
}`;

  const nginxConf = `server {
    listen 80;
    server_name ${vpsDomain} _;

    client_max_body_size 10m;

    location /api/live/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Connection "";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        proxy_buffering off;
        proxy_cache off;
        chunked_transfer_encoding on;
        proxy_read_timeout 86400s;
        proxy_send_timeout 86400s;
    }

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 120s;
    }
}`;

  const setupVpsSh = `#!/usr/bin/env bash
set -euo pipefail

REPO_URL="https://github.com/referaly84-hue/qqwdcvhyya.git"
APP_DIR="/opt/virt-rpl"

sudo apt-get update -y
sudo apt-get install -y curl git build-essential ca-certificates
if ! command -v node >/dev/null 2>&1; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi

sudo npm install -g pm2

if [ ! -d "$APP_DIR" ]; then
  sudo mkdir -p "$APP_DIR"
  sudo chown -R "$USER":"$USER" "$APP_DIR"
  git clone "$REPO_URL" "$APP_DIR"
else
  cd "$APP_DIR" && git pull
fi

cd "$APP_DIR"
npm install
echo "Скопируй secrets.json, data/ (если без внешней БД), .env, server-patch.mjs и ecosystem.config.cjs в $APP_DIR"
echo "Затем выполни: node server-patch.mjs && npm run build && pm2 start ecosystem.config.cjs && pm2 save && pm2 startup"`;

  return [
    {
      id: "layero-proxy",
      group: "layero",
      path: "layero-proxy/proxy.mjs",
      filename: "proxy.mjs",
      description: "Лёгкий потоковый реверс-прокси для Layero (~15–20 МБ RAM, без зависимостей, с поддержкой SSE и Adsgram S2S).",
      language: "javascript",
      content: proxyMjs,
    },
    {
      id: "layero-pkg",
      group: "layero",
      path: "layero-proxy/package.json",
      filename: "package.json",
      description: "Минимальный package.json для Layero — сборка проходит мгновенно, без Vite и тяжёлых библиотек.",
      language: "json",
      content: layeroPkg,
    },
    {
      id: "layero-env",
      group: "layero",
      path: "layero-proxy/.env",
      filename: ".env",
      description: "Переменные окружения для Layero (TARGET_URL и BRIDGE_SECRET).",
      language: "dotenv",
      content: layeroEnv,
    },
    {
      id: "vps-patch",
      group: "vps",
      path: "vps-server/server-patch.mjs",
      filename: "server-patch.mjs",
      description: "Автопатч для твоего репозитория: включает trust proxy, убирает 128MB лимит RAM и 5-минутный обрыв SSE-матчей.",
      language: "javascript",
      content: serverPatch,
    },
    {
      id: "vps-env",
      group: "vps",
      path: "vps-server/.env",
      filename: ".env",
      description: "Файл окружения на новом VPS с твоим доменом Layero в APP_URL, чтобы реклама и бот не сломались.",
      language: "dotenv",
      content: vpsEnv,
    },
    {
      id: "vps-pm2",
      group: "vps",
      path: "vps-server/ecosystem.config.cjs",
      filename: "ecosystem.config.cjs",
      description: "Конфиг PM2 для автозапуска и выделения до " + ramMb + " МБ RAM под Node.js на VPS.",
      language: "javascript",
      content: ecosystem,
    },
    {
      id: "vps-caddy",
      group: "vps",
      path: "vps-server/Caddyfile",
      filename: "Caddyfile",
      description: "HTTPS-прокси Caddy на VPS (если подключишь технический поддомен, SSL выдаётся автоматически).",
      language: "caddyfile",
      content: caddyfile,
    },
    {
      id: "vps-nginx",
      group: "vps",
      path: "vps-server/nginx.conf",
      filename: "nginx.conf",
      description: "Альтернативный конфиг Nginx для VPS с отключенной буферизацией для /api/live/.",
      language: "nginx",
      content: nginxConf,
    },
    {
      id: "vps-setup",
      group: "vps",
      path: "vps-server/setup-vps.sh",
      filename: "setup-vps.sh",
      description: "Скрипт быстрой установки Node.js 22, PM2 и клонирования репозитория на Ubuntu/Debian VPS.",
      language: "bash",
      content: setupVpsSh,
    },
  ];
}
