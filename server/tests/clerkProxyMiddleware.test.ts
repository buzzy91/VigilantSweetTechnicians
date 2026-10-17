import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer, type Server } from "node:http";
import test from "node:test";
import express from "express";
import httpProxy from "http-proxy";
import { CLERK_PROXY_PATH, clerkProxyMiddleware } from "../middlewares/clerkProxyMiddleware.ts";

async function listen(server: Server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert(address && typeof address !== "string");
  return `http://127.0.0.1:${address.port}`;
}

test("Clerk proxy preserves requests, response framing, and failures without glob dependencies", async (t) => {
  // Only synthetic credentials are used, confined to this test process.
  process.env.NODE_ENV = "production";
  process.env.CLERK_SECRET_KEY = "synthetic-test-key";
  const upstream = createServer(async (req, res) => {
    if (req.url === "/empty") {
      res.writeHead(204).end();
    } else if (req.url === "/redirect") {
      res.writeHead(302, { location: "/destination", "set-cookie": ["a=1", "b=2"] }).end();
    } else if (req.url === "/fixed") {
      res.writeHead(200, { "content-length": "5" }).end("hello");
    } else {
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(Buffer.from(chunk));
      res.setHeader("content-type", "application/json");
      res.write(JSON.stringify({
        path: req.url,
        method: req.method,
        body: Buffer.concat(chunks).toString("hex"),
        proxyUrl: req.headers["clerk-proxy-url"],
        secret: req.headers["clerk-secret-key"],
        clientIp: req.headers["x-forwarded-for"],
        host: req.headers.host,
      }));
      res.end();
    }
  });
  const target = await listen(upstream);
  t.after(() => upstream.close());
  const createProxy = httpProxy.createProxyServer;
  t.mock.method(httpProxy, "createProxyServer", (options: httpProxy.ServerOptions) => {
    assert.equal(options.target, "https://frontend-api.clerk.dev");
    return createProxy({ ...options, target });
  });
  const app = express();
  app.use(CLERK_PROXY_PATH, clerkProxyMiddleware());
  const server = createServer(app);
  const base = await listen(server);
  t.after(() => server.close());

  const response = await fetch(`${base}${CLERK_PROXY_PATH}/v1/client?value=%7Ba,b%7D`, {
    method: "POST",
    headers: {
      "x-forwarded-proto": "https",
      "x-forwarded-host": "app.example.test, internal.test",
      "x-forwarded-for": "192.0.2.1, 192.0.2.2",
    },
    body: new Uint8Array([0, 1, 254, 255]),
  });
  const text = await response.text();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-length"), String(Buffer.byteLength(text)));
  assert.equal(response.headers.get("transfer-encoding"), null);
  assert.deepEqual(JSON.parse(text), {
    path: "/v1/client?value=%7Ba,b%7D",
    method: "POST",
    body: "0001feff",
    proxyUrl: "https://app.example.test/api/__clerk",
    secret: "synthetic-test-key",
    clientIp: "192.0.2.1",
    host: new URL(target).host,
  });

  const fixed = await fetch(`${base}${CLERK_PROXY_PATH}/fixed`);
  assert.equal(await fixed.text(), "hello");
  assert.equal(fixed.headers.get("content-length"), "5");
  const head = await fetch(`${base}${CLERK_PROXY_PATH}/fixed`, { method: "HEAD" });
  assert.equal(await head.text(), "");
  assert.equal(head.headers.get("content-length"), "5");
  const empty = await fetch(`${base}${CLERK_PROXY_PATH}/empty`);
  assert.equal(empty.status, 204);
  assert.equal(await empty.text(), "");
  const redirect = await fetch(`${base}${CLERK_PROXY_PATH}/redirect`, { redirect: "manual" });
  assert.equal(redirect.status, 302);
  assert.equal(redirect.headers.get("location"), "/destination");
  assert.deepEqual(redirect.headers.getSetCookie(), ["a=1", "b=2"]);
  await redirect.text();

  await new Promise<void>((resolve) => upstream.close(() => resolve()));
  const failure = await fetch(`${base}${CLERK_PROXY_PATH}/unavailable`);
  assert.equal(failure.status, 502);
  assert.equal(await failure.text(), "");

  process.env.NODE_ENV = "development";
  const developmentApp = express();
  developmentApp.use(CLERK_PROXY_PATH, clerkProxyMiddleware());
  developmentApp.use((_req, res) => res.status(418).end());
  const developmentServer = createServer(developmentApp);
  const developmentBase = await listen(developmentServer);
  t.after(() => developmentServer.close());
  assert.equal((await fetch(`${developmentBase}${CLERK_PROXY_PATH}/client`)).status, 418);
});
