import type { ReactNode } from "react";
import { createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";
import { AuthProvider } from "@/lib/auth/provider";
import { AccessibilityShell } from "@/components/accessibility-shell";
import { AtmosphereShell } from "@/components/atmosphere/atmosphere-shell";
import { InstallHint } from "@/components/pwa/install-hint";
import { RegisterServiceWorker } from "@/components/pwa/register-sw";
import { RouteAnnouncer } from "@/components/route-announcer";
import { ErrorScreen, NotFoundScreen } from "@/components/screens/status";
import { PRE_PAINT_SCRIPT } from "@/lib/pre-paint";
import { APP_VERSION } from "@/lib/version";
import { Toaster } from "sonner";
import displayFont from "@fontsource-variable/fraunces/files/fraunces-latin-opsz-normal.woff2?url";
import bodyFont from "@fontsource-variable/source-sans-3/files/source-sans-3-latin-wght-normal.woff2?url";
import appCss from "../styles.css?url";

const SITE_URL = "https://wordfire.jonbailey.xyz";
const OG_IMAGE = `${SITE_URL}/og.jpg?v=${APP_VERSION}`;
const META_DESCRIPTION =
  "Peer-to-peer campfire storytelling. One word at a time. Pass-and-play on one device, or a remote WebRTC circle.";

export const Route = createRootRoute({
  head: ({ match }) => ({
    meta: [
      { charSet: "utf-8" },
      // An unknown address keeps the site metadata but gets its own title and stays out of search.
      ...(match._notFound
        ? [{ title: "Page not found · Wordfire" }, { name: "robots", content: "noindex" }]
        : []),
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1, viewport-fit=cover",
      },
      {
        name: "description",
        content: META_DESCRIPTION,
      },
      ...(match._notFound ? [] : [{ title: "Wordfire - Campfire storytelling" }]),
      { name: "theme-color", content: "#0c0a09" },
      { name: "color-scheme", content: "dark" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "application-name", content: "Wordfire" },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE_URL}/` },
      { property: "og:site_name", content: "Wordfire" },
      { property: "og:locale", content: "en_US" },
      { property: "og:title", content: "Wordfire - Campfire storytelling" },
      {
        property: "og:description",
        content: META_DESCRIPTION,
      },
      { property: "og:image", content: OG_IMAGE },
      { property: "og:image:secure_url", content: OG_IMAGE },
      { property: "og:image:type", content: "image/jpeg" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      {
        property: "og:image:alt",
        content: "Wordfire - peer-to-peer campfire storytelling",
      },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:site", content: "@suddenlyjon" },
      { name: "twitter:creator", content: "@suddenlyjon" },
      { name: "twitter:title", content: "Wordfire - Campfire storytelling" },
      {
        name: "twitter:description",
        content: META_DESCRIPTION,
      },
      { name: "twitter:image", content: OG_IMAGE },
      { name: "twitter:image:alt", content: "Wordfire - peer-to-peer campfire storytelling" },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: "Wordfire",
          url: `${SITE_URL}/`,
          description: META_DESCRIPTION,
          applicationCategory: "GameApplication",
          operatingSystem: "Web",
          softwareVersion: APP_VERSION,
          image: OG_IMAGE,
          author: { "@type": "Person", name: "Jon Bailey", url: "https://jonbailey.xyz/" },
        }),
      },
    ],
    links: [
      { rel: "alternate", type: "text/plain", href: `${SITE_URL}/llms.txt`, title: "llms.txt" },
      // The two fonts every screen uses, fetched alongside the stylesheet instead of after it.
      {
        rel: "preload",
        href: displayFont,
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous",
      },
      { rel: "preload", href: bodyFont, as: "font", type: "font/woff2", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "icon", href: "/favicon.ico", sizes: "32x32" },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "apple-touch-icon", href: `/apple-touch-icon.png?v=${APP_VERSION}`, sizes: "180x180" },
      { rel: "apple-touch-icon", href: `/icons/icon-512.png?v=${APP_VERSION}`, sizes: "512x512" },
    ],
  }),
  shellComponent: RootDocument,
  notFoundComponent: NotFoundScreen,
  errorComponent: ErrorScreen,
});

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="night" suppressHydrationWarning>
      <head>
        <HeadContent />
        <script dangerouslySetInnerHTML={{ __html: PRE_PAINT_SCRIPT }} />
      </head>
      <body className="min-h-dvh bg-bg text-fg antialiased">
        <a className="skip" href="#main">
          Skip to content
        </a>
        <noscript>
          <p className="noscript-note">
            Wordfire needs JavaScript to run. Turn it on in your browser settings, then reload this
            page.
          </p>
        </noscript>
        <AuthProvider>
          <AccessibilityShell>
            <AtmosphereShell>
              <main id="main" tabIndex={-1}>
                {children}
              </main>
              <RouteAnnouncer />
              <InstallHint />
              <RegisterServiceWorker />
            </AtmosphereShell>
          </AccessibilityShell>
          <Toaster
            theme="dark"
            position="top-center"
            offset={{ top: "calc(1rem + env(safe-area-inset-top, 0px))" }}
            mobileOffset={{ top: "calc(0.75rem + env(safe-area-inset-top, 0px))" }}
            toastOptions={{
              className: "!bg-bg-elevated !text-fg !border-border",
            }}
          />
        </AuthProvider>
        <script
          defer
          src="https://hits.jonbailey.xyz/c.js"
          data-site="wordfire"
          data-place="body"
        ></script>
        <Scripts />
      </body>
    </html>
  );
}
