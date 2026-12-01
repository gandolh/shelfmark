import closeWithGrace from "close-with-grace";
import { buildApp } from "./app.js";
import { startCip } from "./features/lookup/index.js";
import { ConfigError, loadConfig, loadEnvFile, resolveDataDir, type Config } from "./config.js";

const envFile = loadEnvFile();

let config: Config;
try {
  config = loadConfig();
} catch (err) {
  if (!(err instanceof ConfigError)) throw err;
  console.error(`Shelfmark cannot start:\n${err.message}`);
  process.exit(1);
}

const dataDir = resolveDataDir(config.dataDir);

const app = await buildApp(
  { ...config, dataDir },
  {
    logger: true,
    server: {
      trustProxy: ["loopback", ...config.trustedProxies],
      connectionTimeout: 130_000,
      requestTimeout: 30_000,
      keepAliveTimeout: 125_000,
    },
  },
);
app.log.info(envFile === undefined ? "no .env: settings from the environment" : `settings from ${envFile}`);

startCip(app, { ...config, dataDir });

closeWithGrace({ delay: 10_000, logger: app.log }, async ({ signal, err }) => {
  if (err) app.log.error({ err }, "closing after an uncaught error");
  else app.log.info(`closing on ${signal ?? "request"}`);
  await app.close();
});

try {
  await app.listen({ host: config.host, port: config.port });
} catch (err) {
  app.log.error({ err }, `Shelfmark cannot listen on ${config.host}:${config.port}`);
  process.exit(1);
}
