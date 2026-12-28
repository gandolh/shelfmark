import type { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";
import { createWardClient, wardAuth } from "../../../vendor/ward/ward-auth.js";
import { AUTH_ROUTE_PREFIX, type Config } from "../../config.js";
import type { Db } from "../../db/open.js";
import { OWNER_ROLE, openAccounts } from "./accounts.js";
import { registerOriginGuard, registerSignOutGuard } from "./guard.js";

export interface AuthOptions {
  config: Config;
  db: Db;
  fetch: typeof globalThis.fetch;
}

const SESSION_COOKIE = "shelfmark_session";

const PUBLIC_ROUTES: readonly string[] = ["GET /api/health"];

const signIn: FastifyPluginAsync<AuthOptions> = async (app, { config, db, fetch }) => {
  const accounts = openAccounts(db);
  const ward = config.ward && (await createWardClient({ ...config.ward, fetch }));
  if (ward === undefined) {
    app.log.info("WARD_OIDC_ISSUER is not set: local accounts only, no Sign in with Ward.");
  } else if (new URL(ward.redirectUri).origin !== config.publicOrigin) {
    app.log.warn(
      `WARD_OIDC_REDIRECT_URI is not on PUBLIC_ORIGIN (${config.publicOrigin}): Sign in with Ward will not work.`,
    );
  }

  await app.register(wardAuth, {
    accounts,
    cookieName: SESSION_COOKIE,
    cookiePath: config.apiPrefix,
    publicOrigin: config.publicOrigin,
    routePrefix: AUTH_ROUTE_PREFIX,
    publicRoutes: PUBLIC_ROUTES,
    trustedProxies: config.trustedProxies,
    ...(ward && {
      ward: {
        client: ward,
        loginPath: `${config.webBase}login`,
        settingsPath: config.webBase,
        afterSignInPath: config.webBase,
        roleFor: () => OWNER_ROLE,
      },
    }),
  });
  const origins = { publicOrigin: config.publicOrigin, authRoutePrefix: AUTH_ROUTE_PREFIX };
  registerOriginGuard(app, origins);
  registerSignOutGuard(app, { ...origins, accounts, cookieName: SESSION_COOKIE });
};

export const auth = fp(signIn, { name: "auth" });
