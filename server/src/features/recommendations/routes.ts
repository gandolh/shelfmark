import { join } from "node:path";
import {
  importJobSchema,
  RECOMMENDATIONS_MAX,
  recommendationImportSchema,
  recommendationListSchema,
  refreshJobSchema,
  type RecommendationSource,
} from "@shelfmark/shared";
import type { FastifyPluginAsyncZod } from "@fastify/type-provider-zod";
import { z } from "zod";
import type { Db } from "../../db/open.js";
import { ApiError } from "../../lib/api-error.js";
import { coverCacheControl, sendImage, type CoverCache } from "../covers/index.js";
import { createCatalogCache } from "./cache.js";
import { createRecommendationCovers } from "./covers.js";
import { createImportJob, ImportBusy } from "./job.js";
import { createCatalog } from "./openlibrary.js";
import { keyParamsSchema, recommendationCoverQuerySchema } from "./schemas.js";
import { createModelEmbedder } from "./similar/embedder.js";
import { createRefreshJob, RefreshBusy } from "./similar/job.js";
import { createRecommendationStore } from "./store.js";

export interface RecommendationRoutesOptions {
  db: Db;
  fetch: typeof globalThis.fetch;
  config: { dataDir: string };
  coverCache: CoverCache;
}

export const recommendationRoutes: FastifyPluginAsyncZod<RecommendationRoutesOptions> = async (
  app,
  { db, fetch, config, coverCache },
) => {
  const store = createRecommendationStore(db);
  const catalog = createCatalog(createCatalogCache(db), { fetch });
  const job = createImportJob(catalog, store);
  const refresh = createRefreshJob({
    catalog,
    store,
    embedder: createModelEmbedder({ modelDir: join(config.dataDir, "models") }),
    log: (error) => app.log.error({ err: error }, "The Similar refresh failed"),
  });
  const covers = createRecommendationCovers({ cache: coverCache, fetch });
  covers.expire();
  covers.keepOnly(store.list(RECOMMENDATIONS_MAX));
  const warming = new AbortController();
  app.addHook("onClose", () => {
    refresh.stop();
    warming.abort();
  });

  const warmAfter = (settled: Promise<void>, saved: () => boolean, source: RecommendationSource) => {
    void settled
      .then(async () => {
        if (!saved()) return;
        const listed = store.list(RECOMMENDATIONS_MAX);
        covers.keepOnly(listed);
        await covers.warm(
          listed.filter((item) => item.source === source),
          warming.signal,
        );
      })
      .catch((error: unknown) => {
        if (!warming.signal.aborted) app.log.warn({ err: error }, "Warming the recommendation covers stopped");
      });
  };

  app.get("/api/recommendations", { schema: { response: { 200: recommendationListSchema } } }, () => {
    const recommendations = store.list(RECOMMENDATIONS_MAX);
    covers.keepOnly(recommendations);
    return { recommendations };
  });

  app.get(
    "/api/recommendations/:key/cover",
    { schema: { params: keyParamsSchema, querystring: recommendationCoverQuerySchema } },
    async (request, reply) => {
      const { key } = request.params;
      const coverUrl = store.coverUrl(key);
      if (coverUrl === null) throw new ApiError("not_found", "This recommendation has no cover.");
      const bytes = await covers.image(key, coverUrl, Number(request.query.w));
      if (bytes === null) throw new ApiError("not_found", "This recommendation's cover could not be fetched.");
      return sendImage(request, reply, { mime: "image/webp", bytes }, coverCacheControl(undefined));
    },
  );

  app.post(
    "/api/recommendations/import",
    { schema: { body: recommendationImportSchema, response: { 202: importJobSchema } } },
    (request, reply) => {
      try {
        job.start(request.body);
      } catch (error) {
        if (error instanceof ImportBusy) throw new ApiError("conflict", error.message);
        throw error;
      }
      warmAfter(job.settled(), () => job.state().state === "done", "claude");
      reply.code(202);
      return job.state();
    },
  );

  app.get("/api/recommendations/import", { schema: { response: { 200: importJobSchema } } }, () => job.state());

  app.post("/api/recommendations/refresh", { schema: { response: { 202: refreshJobSchema } } }, (_request, reply) => {
    try {
      refresh.start();
    } catch (error) {
      if (error instanceof RefreshBusy) throw new ApiError("conflict", error.message);
      throw error;
    }
    warmAfter(refresh.settled(), () => refresh.state().state === "done", "similar");
    reply.code(202);
    return refresh.state();
  });

  app.get("/api/recommendations/refresh", { schema: { response: { 200: refreshJobSchema } } }, () => refresh.state());

  app.post(
    "/api/recommendations/:key/dismiss",
    { schema: { params: keyParamsSchema, response: { 204: z.null() } } },
    (request, reply) => {
      if (!store.dismiss(request.params.key)) throw new ApiError("not_found", "There is no such recommendation.");
      covers.forget(request.params.key);
      reply.code(204);
      return null;
    },
  );
};
