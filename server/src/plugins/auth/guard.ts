import type { FastifyInstance, FastifyRequest } from "fastify";
import { PERSON_HEADER } from "@shelfmark/shared";
import { readCookie, sameOrigin, type Accounts } from "../../../vendor/ward/ward-auth.js";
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

export interface SignOutGuardOptions extends OriginGuardOptions {
  accounts: Accounts;
  cookieName: string;
}

/** A sign-out that names its person ends no session of somebody else. It asks only the database, so Ward can be down. */
export function registerSignOutGuard(
  app: FastifyInstance,
  { accounts, cookieName, publicOrigin, authRoutePrefix }: SignOutGuardOptions,
): void {
  app.addHook("onRequest", async (request, reply) => {
    const person = request.headers[PERSON_HEADER];
    if (person === undefined || request.routeOptions.url !== `${authRoutePrefix}/logout`) return;
    // The route refuses this one itself.
    if (crossOriginWrite(request, publicOrigin)) return;
    const session = await accounts.resolveSession(readCookie(request.headers.cookie, cookieName));
    if (session === undefined || session.user.id === person) return;
    return sendError(reply, "conflict", "Somebody else is signed in in this browser.");
  });
}
