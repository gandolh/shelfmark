import { configureAuth, getAuthClient, type AuthClient } from "../../vendor/ward/ward-auth-react.js";
import { API_BASE, onSignedOut } from "../api";
import { appBase } from "../base";
import { LIBRARY, matchRoute, pathFor, type Route } from "../router";

export const AUTH_BASE_PATH = `${API_BASE}/auth`;

configureAuth({ basePath: AUTH_BASE_PATH });

export function authClient(): AuthClient {
  return getAuthClient();
}

onSignedOut(() => {
  void authClient()
    .refresh()
    .catch(() => undefined);
});

let returnPath: string | null = null;

function returnRoute(): Route | null {
  const route = returnPath === null ? null : matchRoute(returnPath);
  return route !== null && route.name !== "login" ? route : null;
}

export function rememberReturnPath(pathname: string): void {
  const route = matchRoute(pathname);
  if (route !== null && route.name !== "login") returnPath = pathname;
}

export function afterSignIn(): Route {
  return returnRoute() ?? LIBRARY;
}

export function forgetReturnPath(): void {
  returnPath = null;
}

export function wardReturnTo(): string {
  const route = returnRoute();
  return route === null ? appBase() : pathFor(route);
}
