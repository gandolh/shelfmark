import { serializerCompiler, validatorCompiler } from "@fastify/type-provider-zod";
import Fastify, { type FastifyInstance, type FastifyServerOptions } from "fastify";
import type { Config } from "./config.js";
import { databasePath, openDb, type Db } from "./db/open.js";
import { auth } from "./plugins/auth/index.js";
import { errors } from "./plugins/errors.js";
import { jsonBodyParser } from "./plugins/json-body.js";
import { backupRoutes } from "./features/backup/index.js";
import { bookRoutes, createBookStore, type BookStore } from "./features/books/index.js";
import { coverCachePath, coverRoutes, openCoverCache, type CoverCache } from "./features/covers/index.js";
import { healthRoutes } from "./features/health/index.js";
import {
  cipDatabasePath,
  lookupRoutes,
  netConnection,
  openCipStore,
  type CipStore,
  type Connect,
} from "./features/lookup/index.js";
import { recommendationRoutes } from "./features/recommendations/index.js";
import { viewRoutes } from "./features/views/index.js";

export interface FeatureContext {
  config: Config;
  db: Db;
  books: BookStore;
  fetch: typeof globalThis.fetch;
  connect: Connect;
  cip: CipStore;
  coverCache: CoverCache;
}

export type Feature = (app: FastifyInstance, ctx: FeatureContext) => PromiseLike<unknown>;

const FEATURES: Feature[] = [
  (app) => app.register(healthRoutes),
  (app, ctx) => app.register(bookRoutes, ctx),
  (app, ctx) => app.register(lookupRoutes, ctx),
  (app, ctx) => app.register(coverRoutes, ctx),
  (app, ctx) => app.register(backupRoutes, ctx),
  (app, ctx) => app.register(viewRoutes, ctx),
  (app, ctx) => app.register(recommendationRoutes, ctx),
];

export type ServerOptions = Pick<
  FastifyServerOptions,
  "trustProxy" | "connectionTimeout" | "requestTimeout" | "keepAliveTimeout"
>;

export interface BuildAppOptions {
  logger?: FastifyServerOptions["logger"];
  server?: ServerOptions;
  fetch?: typeof globalThis.fetch;
  connect?: Connect;
}

export async function buildApp(config: Config, options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const app = Fastify({ ...options.server, logger: options.logger ?? false });

  const db = openDb(databasePath(config.dataDir), { readingsTo: config.readingsTo });
  const cip = openCipStore(cipDatabasePath(config.dataDir));
  const coverCache = openCoverCache(coverCachePath(config.dataDir));
  app.addHook("onClose", async () => {
    db.close();
    cip.close();
    coverCache.close();
  });

  await app.register(errors);
  await app.register(jsonBodyParser);
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  const fetch = options.fetch ?? globalThis.fetch;
  await app.register(auth, { config, db, fetch });

  const ctx: FeatureContext = {
    config,
    db,
    books: createBookStore(db),
    fetch,
    connect: options.connect ?? netConnection,
    cip,
    coverCache,
  };
  for (const feature of FEATURES) await feature(app, ctx);

  return app;
}
