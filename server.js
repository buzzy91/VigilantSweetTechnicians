"use strict";

const path = require("node:path");
const express = require("express");

const app = express();
const publicDirectory = path.join(__dirname, "public");
const port = Number(process.env.PORT) || 5000;

app.disable("x-powered-by");
app.use((request, response, next) => {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Referrer-Policy", "no-referrer");
  response.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'"
  );
  next();
});

app.get("/health", (_request, response) => {
  response.json({ status: "ok", service: "AuraRiseDefence Device Security Intelligence" });
});

app.use(express.static(publicDirectory, { index: "index.html" }));

app.use((request, response) => {
  response.status(404).send("Not found");
});

app.listen(port, "0.0.0.0", () => {
  console.log(`AuraRiseDefence is listening on 0.0.0.0:${port}`);
});
