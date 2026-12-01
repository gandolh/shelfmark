import type { FastifyInstance, FastifyRequest } from "fastify";
import { sendError } from "../errors.js";

const SAFE_METHODS: ReadonlySet<string> = new Set(["GET", "HEAD", "OPTIONS"]);

export function crossOriginWrite(request: FastifyRequest, publicOrigin: string): boolean {
  if (SAFE_METHODS.has(request.method)) return false;
  const fetchSite = request.headers["sec-fetch-site"];
  if (fetchSite !== undefined && fetchSite !== "" && fetchSite !== "same-origin") return true;
  const origin = request.headers.origin;
  return origin !== undefined && origin !== "" && origin !== publicOrigin;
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
