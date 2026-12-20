/**
 * Security headers for the production site. They are applied in two places:
 * `src/start.ts` adds them to every rendered page and API response, and the
 * build (see `vite.config.ts`) writes them into the static-file rules.
 *
 * Notes on the content policy:
 * - scripts: the framework writes small inline scripts into each page to start
 *   the app, so inline scripts stay allowed. The only other origin is the visit
 *   counter.
 * - styles: components set inline styles, so inline styles stay allowed.
 * - everything else (fonts, images, API calls, the service worker) is same-origin.
 * - framing is limited to this site and jonbailey.xyz.
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://hits.jonbailey.xyz",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self' https://hits.jonbailey.xyz",
  "media-src 'self' blob:",
  "worker-src 'self'",
  "manifest-src 'self'",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self' https://jonbailey.xyz https://*.jonbailey.xyz",
  "upgrade-insecure-requests",
].join("; ");

export const SECURITY_HEADERS: Record<string, string> = {
  "Content-Security-Policy": CONTENT_SECURITY_POLICY,
  "Strict-Transport-Security": "max-age=31536000",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Permissions-Policy":
    "accelerometer=(), browsing-topics=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()",
};
