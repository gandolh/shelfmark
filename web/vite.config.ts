import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import basicSsl from "@vitejs/plugin-basic-ssl";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, type Plugin, type ProxyOptions } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import { themeBoot } from "./vendor/theme/theme-vite.js";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const OCR_CORES = ["relaxedsimd-lstm", "simd-lstm", "lstm"] as const;

function ocrAssets(): Plugin {
  const require = createRequire(import.meta.url);
  const tesseract = require.resolve("tesseract.js/package.json");
  const core = dirname(createRequire(tesseract).resolve("tesseract.js-core/package.json"));
  const read = (path: string) => readFileSync(path);
  const hashOf = (buffers: Buffer[]) => {
    const hash = createHash("sha256");
    for (const buffer of buffers) hash.update(buffer);
    return hash.digest("hex").slice(0, 10);
  };

  const workerJs = Buffer.from(
    read(resolve(dirname(tesseract), "dist/worker.min.js"))
      .toString("utf8")
      .replace(/\n\/\/# sourceMappingURL=\S+\s*$/, "\n"),
  );
  const engine: [string, Buffer][] = [
    ["worker.min.js", workerJs],
    ["worker.min.js.LICENSE.txt", read(resolve(dirname(tesseract), "dist/worker.min.js.LICENSE.txt"))],
    ...OCR_CORES.flatMap((name) => [
      [`tesseract-core-${name}.js`, read(resolve(core, `tesseract-core-${name}.js`))] as [string, Buffer],
      [`tesseract-core-${name}.wasm`, read(resolve(core, `tesseract-core-${name}.wasm`))] as [string, Buffer],
    ]),
  ];
  const ronPath = require.resolve("@tesseract.js-data/ron/4.0.0_best_int/ron.traineddata.gz");
  const lang: [string, Buffer][] = [[basename(ronPath), read(ronPath)]];

  const engineDir = `ocr/tesseract-${hashOf(engine.map(([, buffer]) => buffer))}/`;
  const langDir = `ocr/ron-${hashOf(lang.map(([, buffer]) => buffer))}/`;
  const files = new Map<string, Buffer>([
    ...engine.map(([name, buffer]) => [engineDir + name, buffer] as const),
    ...lang.map(([name, buffer]) => [langDir + name, buffer] as const),
  ]);
  const size = (dir: string, name: string) => {
    const file = files.get(dir + name);
    if (!file) throw new Error(`missing OCR asset ${dir + name}`);
    return file.length;
  };
  const manifest = {
    engine: engineDir,
    lang: langDir,
    bytes: {
      worker: size(engineDir, "worker.min.js"),
      cores: Object.fromEntries(
        OCR_CORES.map((name) => [
          name,
          { js: size(engineDir, `tesseract-core-${name}.js`), wasm: size(engineDir, `tesseract-core-${name}.wasm`) },
        ]),
      ),
      ron: size(langDir, "ron.traineddata.gz"),
    },
  };
  const TYPES: Record<string, string> = {
    js: "text/javascript",
    wasm: "application/wasm",
    gz: "application/gzip",
    txt: "text/plain",
  };

  let base = "/";
  return {
    name: "shelfmark-ocr-assets",
    config: () => ({ define: { __SHELFMARK_OCR__: JSON.stringify(manifest) } }),
    configResolved(config) {
      base = config.base;
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? "").split("?")[0] ?? "";
        const file = path.startsWith(base) ? files.get(path.slice(base.length)) : undefined;
        if (!file) return next();
        res.setHeader("Content-Type", TYPES[path.split(".").at(-1) ?? ""] ?? "application/octet-stream");
        res.setHeader("Content-Length", file.length);
        res.end(file);
      });
    },
    generateBundle() {
      for (const [fileName, source] of files) this.emitFile({ type: "asset", fileName, source });
    },
  };
}

function devProxy(env: Record<string, string>, https: boolean): Record<string, ProxyOptions> {
  const publicOrigin = env.PUBLIC_ORIGIN || "http://localhost:5176";
  const scheme = https ? "https" : "http";
  return {
    "/shelfmark-api": {
      target: `http://127.0.0.1:${env.PORT || 8808}`,
      rewrite: (url) => url.replace(/^\/shelfmark-api/, ""),
      configure: (proxy) => {
        proxy.on("proxyReq", (proxyReq, req) => {
          const { origin, host = req.headers[":authority"] } = req.headers;
          if (typeof origin === "string" && typeof host === "string" && origin === `${scheme}://${host}`) {
            proxyReq.setHeader("origin", publicOrigin);
          }
        });
      },
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, REPO_ROOT, "");
  const rawBase = process.env.SHELFMARK_BASE ?? env.SHELFMARK_BASE ?? "/shelfmark/";
  const base = rawBase.endsWith("/") ? rawBase : `${rawBase}/`;
  const https = process.env.SHELFMARK_HTTPS === "1";

  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      ocrAssets(),
      themeBoot({ app: "shelfmark" }),
      ...(https ? [basicSsl()] : []),
      VitePWA({
        strategies: "injectManifest",
        srcDir: "src",
        filename: "sw.ts",
        registerType: "prompt",
        injectRegister: false,
        includeManifestIcons: false,
        manifest: {
          id: base,
          name: "Shelfmark",
          short_name: "Shelfmark",
          description: "A catalog of the physical books at home.",
          lang: "en",
          display: "standalone",
          scope: base,
          start_url: base,
          theme_color: "#F5F5F3",
          background_color: "#F5F5F3",
          icons: [
            { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
            { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
            { src: "icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
          ],
        },
        injectManifest: {
          rollupFormat: "iife",
          globPatterns: ["**/*.{js,css,html,png,svg,ico,wasm}"],
          globIgnores: ["ocr/**"],
        },
      }),
    ],
    optimizeDeps: { include: ["barcode-detector/ponyfill"] },
    server: {
      port: 5176,
      strictPort: true,
      ...(https ? { host: "0.0.0.0" } : {}),
      proxy: devProxy(env, https),
    },
    preview: { port: 4176, strictPort: true, proxy: devProxy(env, https) },
  };
});
