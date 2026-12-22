import { json, type Handle, type HandleServerError, type RequestEvent, type ServerInit } from "@sveltejs/kit";
import type { User } from "better-auth";
import { getSessionCookie } from "better-auth/cookies";
import { env } from "$env/dynamic/public";
import { parseUmamiWebsiteID } from "$lib/analyticsConfig";
import { parseErrorReportingConfig } from "$lib/errorReportingConfig";
import { auth } from "$lib/server/auth";
import { reportServerError, startServerErrorReporting } from "$lib/server/errorReporting";
import { startPlumDecay } from "$lib/server/plum/plum";
import { isBodyTooLarge } from "$lib/server/requestBody";
import { startVisitorCleanup } from "$lib/server/visitors/visits";

const loginPath = "/admin/login";

export const init: ServerInit = () => {
  startServerErrorReporting(parseErrorReportingConfig(env));
  // Throws on an ID that isn't a UUID, so a bad value stops the site at startup and not on every page
  parseUmamiWebsiteID(env);
  startVisitorCleanup();
  startPlumDecay();
};

/**
 * The path of the route that answers, such as `/admin/articles/[id]`, so an address with encoded letters, such as
 * `/%61dmin`, gives the same path as the plain one. An address with no route gives its own path.
 */
function routePath({ route, url }: RequestEvent): string {
  if (route.id === null) return url.pathname;
  // Layout groups, such as (admin), are in the route's ID but not in its address
  return route.id.replaceAll(/\/\([^)]+\)/g, "");
}

function isAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/") || pathname.startsWith("/api/admin/");
}

function redirectTo(location: string): Response {
  return new Response(null, { status: 303, headers: { location } });
}

async function findAdmin(request: Request): Promise<User | null> {
  if (!getSessionCookie(request)) return null;

  const session = await auth.api.getSession({ headers: request.headers });
  return session?.user ?? null;
}

/** Every admin page and admin API needs a signed-in session. Public pages and the login page don't, so they only take a small body */
export const handle: Handle = async ({ event, resolve }) => {
  event.locals.user = await findAdmin(event.request);
  const path = routePath(event);

  if (path === loginPath && event.locals.user) return redirectTo("/admin");

  if (path === loginPath || !isAdminPath(path)) {
    // The body is never read. Left open, the connection would wait for it and hold up the next request, or a stop
    if (isBodyTooLarge(event.request)) return new Response("That request is too large", { status: 413, headers: { connection: "close" } });
    return resolve(event);
  }

  if (event.locals.user) return resolve(event);

  if (path.startsWith("/api/")) {
    return new Response("Sign in first", { status: 401 });
  }
  // A form sent by the page's script gets an answer it can show, because it can't read the login page
  if (event.request.headers.get("x-sveltekit-action") === "true") {
    return json({ type: "error", error: { message: "Log in first" } }, { status: 401 });
  }
  return redirectTo(loginPath);
};

/**
 * Logs and reports errors the site did not expect. SvelteKit also calls this for a missing
 * page (404), which is not a fault, so only server errors (500 and above) are reported.
 * The route, such as `/articles/[slug]`, is reported instead of the address.
 */
export const handleError: HandleServerError = ({ error, event, status }) => {
  const request = { route: event.route.id ?? "unmatched", method: event.request.method };
  console.error("Unhandled error:", error, request);
  if (status >= 500) reportServerError(error, request);
};
