import { createCsrfMiddleware, createMiddleware, createStart } from "@tanstack/react-start";
import { SECURITY_HEADERS } from "@/lib/security-headers";

/** Same protection the framework applies by default when no start file exists. */
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
});

/**
 * Adds the security headers to everything the server renders, including the
 * not-found page and API errors. Left off in development, where the content
 * policy would block the dev tooling.
 */
const securityHeadersMiddleware = createMiddleware().server(async ({ next }) => {
  const result = await next();
  if (import.meta.env.PROD) {
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      result.response.headers.set(name, value);
    }
  }
  return result;
});

export const startInstance = createStart(() => ({
  requestMiddleware: [securityHeadersMiddleware, csrfMiddleware],
}));
