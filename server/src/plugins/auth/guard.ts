import type { FastifyInstance, FastifyRequest } from "fastify";
import { sameOrigin } from "../../../vendor/ward/ward-auth.js";
import { sendError } from "../errors.js";

const SAFE_METHODS: ReadonlySet<string> = new Set(["GET", "HEAD", "OPTIONS"]);

export function crossOriginWrite(request: FastifyRequest, publicOrigin: string): boolean {
  return !SAFE_METHODS.has(request.method) && !sameOrigin(request, publicOrigin);
}

export interface OriginGuardOptions {
  publicOrigin: string;
  authRoutePrefix: string;
}

export function registerOriginGuard(app: FastifyInstance, { publicOrigin, authRoutePrefix }: OriginGuardOptions): void {
  app.addHook("onRequest", async (request, reply) => {
    if ((request.routeOptions.url ?? "").startsWith(`${authRoutePrefix}/`)) return;
    if (!crossOriginWrite(request, publicOrigin)) return;
    request.log.warn({ method: request.method, url: request.url }, "cross-origin write refused");
    return sendError(reply, "forbidden", "Shelfmark only accepts changes from its own pages.");
  });
}
