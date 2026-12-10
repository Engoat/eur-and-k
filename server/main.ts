import { serve } from "@hono/node-server";
import { getConnInfo } from "@hono/node-server/conninfo";
import { serveStatic } from "@hono/node-server/serve-static";
import { existsSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { Hono } from "hono";
import { createApp } from "./app.ts";
import { adminConfigured } from "./auth.ts";
import { openDb } from "./db.ts";

const production = process.env.NODE_ENV === "production";
const port = Number(process.env.PORT ?? 3000);
const dataDir = resolve(process.env.DATA_DIR ?? "./data");
const photoDir = join(dataDir, "photos");
const db = openDb(join(dataDir, "boutique.db"));

const api = createApp({
  db,
  photoDir,
  production,
  clientIp: c => {
    // Behind a host's proxy the real address is the first X-Forwarded-For entry.
    const forwarded = production ? c.req.header("x-forwarded-for")?.split(",")[0]?.trim() : undefined;
    return forwarded || getConnInfo(c).remote.address || "inconnu";
  },
});

const root = new Hono();
const photoRoot = relative(process.cwd(), photoDir) || ".";
root.use(
  "/photos/*",
  serveStatic({
    root: photoRoot,
    rewriteRequestPath: p => p.replace(/^\/photos/, ""),
    onFound: (_p, c) => c.header("Cache-Control", "public, max-age=604800, immutable"),
  }),
);
root.route("/", api);

if (production) {
  const dist = resolve("dist");
  if (!existsSync(join(dist, "index.html"))) {
    console.error("Le site n’est pas compilé : lance « npm run build » avant « npm start ».");
    process.exit(1);
  }
  root.use(
    "/assets/*",
    serveStatic({ root: "dist", onFound: (_p, c) => c.header("Cache-Control", "public, max-age=31536000, immutable") }),
  );
  root.use("*", serveStatic({ root: "dist" }));
  const shell = readFileSync(join(dist, "index.html"), "utf8");
  root.get("*", c => c.html(shell));
}

serve({ fetch: root.fetch, port, hostname: process.env.HOST ?? (production ? "0.0.0.0" : "127.0.0.1") }, info => {
  console.log(`Eur and K : serveur prêt sur http://localhost:${info.port}`);
  if (!adminConfigured(db)) {
    console.log("Aucun mot de passe admin : lance « npm run mot-de-passe » pour en choisir un.");
  }
});
