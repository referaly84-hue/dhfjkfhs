import http from "node:http";
import https from "node:https";
import net from "node:net";
import tls from "node:tls";

const PORT = Number(process.env.PORT) || 3000;
const RAW_TARGET = (
  process.env.TARGET_URL ||
  process.env.BACKEND_URL ||
  process.env.VPS_URL ||
  ""
).trim().replace(/\/+$/, "");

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
    // Strip hop-by-hop headers managed by Node http
    if (lower === "connection" || lower === "keep-alive" || lower === "transfer-encoding") {
      continue;
    }
    if (lower === "location" && typeof v === "string" && targetUrl && publicHost) {
      const targetOrigin = targetUrl.origin;
      if (v.startsWith(targetOrigin)) {
        out[k] = `${publicProto}://${publicHost}${v.slice(targetOrigin.length)}`;
        continue;
      }
    }
    if (lower === "set-cookie" && targetUrl && publicHost) {
      const hostOnly = publicHost.split(":")[0];
      const arr = Array.isArray(v) ? v : [v];
      out[k] = arr.map((cookie) =>
        cookie.replace(/;\s*domain=[^;]+/gi, `; Domain=${hostOnly}`)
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
        "<p>Укажите переменную окружения <code>TARGET_URL</code> (например, <code>https://vps.example.com</code> или <code>http://IP:3000</code>) в настройках Layero.</p>" +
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
    ? `${req.headers["x-forwarded-for"]}, ${req.socket?.remoteAddress || ""}`.replace(/,\s*$/, "")
    : clientIp;
  if (clientIp) forwardHeaders["x-real-ip"] = clientIp;
  if (BRIDGE_SECRET) forwardHeaders["x-bridge-secret"] = BRIDGE_SECRET;

  const basePath = targetUrl.pathname === "/" ? "" : targetUrl.pathname.replace(/\/+$/, "");
  const reqPath = `${basePath}${req.url || "/"}`;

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

// Disable Node default 5-minute requestTimeout so SSE live match streams stay open indefinitely
server.requestTimeout = 0;
server.headersTimeout = 65_000;
server.keepAliveTimeout = 65_000;

// WebSocket / Upgrade tunnel support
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
    const headersLines = [`${req.method} ${req.url} HTTP/${req.httpVersion}`];
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      const k = req.rawHeaders[i];
      const v = req.rawHeaders[i + 1];
      if (k.toLowerCase() === "host") {
        headersLines.push(`Host: ${targetUrl.host}`);
      } else {
        headersLines.push(`${k}: ${v}`);
      }
    }
    if (publicHost) headersLines.push(`X-Forwarded-Host: ${publicHost}`);
    if (BRIDGE_SECRET) headersLines.push(`X-Bridge-Secret: ${BRIDGE_SECRET}`);
    upstreamSocket.write(headersLines.join("\r\n") + "\r\n\r\n");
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
  console.log(`[LayeroProxy] Слушает порт ${PORT} -> ${targetUrl ? targetUrl.origin : "TARGET_URL не задан"}`);
});
