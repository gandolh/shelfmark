import type { FastifyPluginAsyncZod } from "@fastify/type-provider-zod";
import { healthSchema } from "./schemas.js";

export const healthRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get("/api/health", { schema: { response: { 200: healthSchema } } }, async () => ({ ok: true as const }));
};
