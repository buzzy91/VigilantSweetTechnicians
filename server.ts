import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import { clerkMiddleware, getAuth } from "@clerk/express";
import { publishableKeyFromHost } from "@clerk/shared/keys";
import { createServer as createHttpServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer as createViteServer } from "vite";
import {
  CLERK_PROXY_PATH,
  clerkProxyMiddleware,
  getClerkProxyHost,
} from "./server/middlewares/clerkProxyMiddleware.ts";

const rootDirectory = path.dirname(fileURLToPath(import.meta.url));
const publicDirectory = path.join(rootDirectory, "public");
const distDirectory = path.join(rootDirectory, "dist");
const port = Number(process.env.PORT) || 5000;
const isProduction = process.env.NODE_ENV === "production";

const app = express();
app.disable("x-powered-by");

app.use((_request, response, next) => {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Referrer-Policy", "no-referrer");
  response.setHeader(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      `script-src 'self' ${isProduction ? "" : "'unsafe-inline'"} https://*.clerk.accounts.dev https://*.protect.clerk.com https://challenges.cloudflare.com`,
      "worker-src 'self' blob:",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob: https://img.clerk.com https://images.clerk.dev",
      "connect-src 'self' https://*.clerk.accounts.dev https://*.protect.clerk.com:* https://challenges.cloudflare.com https://clerk-telemetry.com ws: wss:",
      "frame-src 'self' https://*.clerk.accounts.dev https://challenges.cloudflare.com",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self' https:",
    ].join("; "),
  );
  next();
});

// Clerk's production proxy must be mounted before body parsers.
app.use(CLERK_PROXY_PATH, clerkProxyMiddleware());
app.use(cors({ credentials: true, origin: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
  clerkMiddleware((request) => ({
    publishableKey: publishableKeyFromHost(
      getClerkProxyHost(request) ?? "",
      process.env.CLERK_PUBLISHABLE_KEY,
    ),
  })),
);

app.get("/health", (_request, response) => {
  response.json({
    status: "ok",
    service: "AuraRise Cyber Defense Device Security Intelligence",
  });
});

const requireAuth = (request: Request, response: Response, next: NextFunction) => {
  const auth = getAuth(request);
  const userId = auth?.sessionClaims?.userId || auth?.userId;
  if (!userId) return response.redirect("/");
  next();
};

app.get("/index.html", (_request, response) => response.redirect("/"));
app.get("/dashboard-content.html", requireAuth, (_request, response) => {
  response.sendFile(path.join(publicDirectory, "index.html"));
});

// Only assets are public. Serving the entire directory also exposes encoded index.html paths.
for (const asset of ["app.js", "styles.css", "favicon.svg", "logo.svg"]) {
  app.get(`/${asset}`, (_request, response) => {
    response.sendFile(path.join(publicDirectory, asset));
  });
}

// Vite must not expose the protected HTML through its source-file or directory routes.
app.use((request, response, next) => {
  let pathname = request.path;
  try {
    for (let pass = 0; pass < 3; pass++) {
      const decoded = decodeURIComponent(pathname);
      if (decoded === pathname) break;
      pathname = decoded;
    }
  } catch {
    return response.status(400).send("Invalid path");
  }
  if (/(^|\/)public(?:\/|$)/.test(pathname.replace(/\\/g, "/"))) {
    return response.status(404).send("Not found");
  }
  next();
});

const httpServer = createHttpServer(app);

if (isProduction) {
  app.use(express.static(distDirectory, { index: false }));
  app.use((request, response, next) => {
    if (request.method !== "GET" || request.path.startsWith("/api/")) return next();
    response.sendFile(path.join(distDirectory, "index.html"), (error) => {
      if (error) next(error);
    });
  });
} else {
  const vite = await createViteServer({
    configFile: path.join(rootDirectory, "vite.config.ts"),
    server: {
      middlewareMode: { server: httpServer },
      ws: { server: httpServer },
      allowedHosts: true,
    },
    appType: "spa",
  });
  app.use(vite.middlewares);
}

httpServer.listen(port, "0.0.0.0", () => {
  console.log(`AuraRise Cyber Defense is listening on 0.0.0.0:${port}`);
});
