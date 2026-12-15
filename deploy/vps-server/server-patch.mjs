import fs from "node:fs";
import path from "node:path";

const cwd = process.cwd();
const serverPath = path.join(cwd, "server.ts");
const pkgPath = path.join(cwd, "package.json");
const ramMb = Number(process.env.VPS_RAM_MB) || 2048;

if (!fs.existsSync(serverPath)) {
  console.error("Ошибка: server.ts не найден в текущей папке:", cwd);
  process.exit(1);
}

let serverSrc = fs.readFileSync(serverPath, "utf8");
let serverChanged = false;

// 1. Enable Express trust proxy so req.ip / req.protocol reflect real clients behind Layero
if (!serverSrc.includes('app.set("trust proxy"') && !serverSrc.includes("app.set('trust proxy'")) {
  const anchor = "var app = express();";
  if (serverSrc.includes(anchor)) {
    const bridgeSnippet = `var app = express();
app.set("trust proxy", true);
app.use((req, res, next) => {
  const bridgeSecret = String(process.env.BRIDGE_SECRET || "").trim();
  if (bridgeSecret && req.headers["x-bridge-secret"] !== bridgeSecret) {
    return res.status(403).send("Forbidden");
  }
  next();
});`;
    serverSrc = serverSrc.replace(anchor, bridgeSnippet);
    serverChanged = true;
    console.log("[server.ts] Добавлен trust proxy и проверка BRIDGE_SECRET");
  } else {
    console.warn("[server.ts] Не найдена строка 'var app = express();' — проверь вручную.");
  }
} else {
  console.log("[server.ts] trust proxy уже настроен.");
}

// 2. Disable Node 5-minute requestTimeout so SSE /api/live/:id stays open
if (!serverSrc.includes("httpServer.requestTimeout = 0")) {
  const listenAnchor = 'app.listen(PORT, "0.0.0.0", () => {';
  if (serverSrc.includes(listenAnchor)) {
    serverSrc = serverSrc.replace(
      listenAnchor,
      'const httpServer = app.listen(PORT, "0.0.0.0", () => {'
    );
    // Attach timeout settings right after the listen callback block
    const listenRegex = /(const httpServer = app\.listen\(PORT, "0\.0\.0\.0", \(\) => \{[\s\S]*?\n  \}\);)/;
    if (listenRegex.test(serverSrc)) {
      serverSrc = serverSrc.replace(
        listenRegex,
        `$1\n  httpServer.requestTimeout = 0;\n  httpServer.headersTimeout = 65000;\n  httpServer.keepAliveTimeout = 65000;`
      );
      serverChanged = true;
      console.log("[server.ts] Отключен requestTimeout для долгих SSE-трансляций /api/live/:id");
    }
  }
} else {
  console.log("[server.ts] httpServer.requestTimeout = 0 уже добавлен.");
}

if (serverChanged) {
  fs.writeFileSync(serverPath, serverSrc, "utf8");
}

// 3. Remove 128MB RAM cap from package.json start script on the VPS
if (fs.existsSync(pkgPath)) {
  const pkgRaw = fs.readFileSync(pkgPath, "utf8");
  const pkg = JSON.parse(pkgRaw);
  const oldStart = pkg?.scripts?.start || "";
  if (oldStart.includes("--max-old-space-size=128") || oldStart.includes("--optimize-for-size")) {
    pkg.scripts.start = `NODE_ENV=production node --max-old-space-size=${ramMb} server.js`;
    fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n", "utf8");
    console.log(`[package.json] Лимит памяти увеличен со 128 МБ до ${ramMb} МБ`);
  } else {
    console.log("[package.json] Скрипт start уже без 128MB-лимита.");
  }
}

console.log("Готово! Теперь выполни: npm install && npm run build");
