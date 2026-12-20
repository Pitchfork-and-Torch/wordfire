import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { CampfireMark } from "@/components/campfire-mark";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Full-page message for dead ends: missing pages, missing stories,
 * bad room codes and unexpected errors. Always has a heading and a way out.
 */
export function StatusScreen({
  eyebrow,
  title,
  children,
  actions,
  dim = false,
}: {
  eyebrow: string;
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
  dim?: boolean;
}) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center px-6 pb-safe-10 pt-safe-10 text-center">
      <CampfireMark size={72} className={cn("mb-5", dim && "opacity-70 grayscale-[0.4]")} />
      <p className="mb-2 text-xs font-medium uppercase tracking-[0.2em] text-ember-glow">
        {eyebrow}
      </p>
      <h1 className="text-balance font-display text-3xl font-medium tracking-tight text-fg sm:text-4xl">
        {title}
      </h1>
      {children ? (
        <div className="mt-4 max-w-sm space-y-3 text-pretty text-base leading-relaxed text-fg-muted">
          {children}
        </div>
      ) : null}
      {actions ? <div className="mt-8 flex w-full max-w-xs flex-col gap-3">{actions}</div> : null}
    </div>
  );
}

/** Quiet placeholder while saved data loads. Announced politely, never a dead end. */
export function LoadingScreen({ label }: { label: string }) {
  return (
    <div
      className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center text-fg-muted"
      role="status"
    >
      <CampfireMark size={48} />
      <p>{label}</p>
    </div>
  );
}

export function NotFoundScreen() {
  return (
    <StatusScreen
      eyebrow="Page not found"
      title="The trail ends here"
      dim
      actions={
        <>
          <Button size="lg" asChild>
            <Link to="/">Back to the fire</Link>
          </Button>
          <Button size="lg" variant="secondary" asChild>
            <Link to="/archive">Story archive</Link>
          </Button>
        </>
      }
    >
      <p>
        There is no page at this address. The link may be mistyped, or the page may have moved.
      </p>
    </StatusScreen>
  );
}

export function ErrorScreen({ error, reset }: { error: unknown; reset?: () => void }) {
  const detail = error instanceof Error ? error.message : typeof error === "string" ? error : "";

  return (
    <StatusScreen
      eyebrow="Something went wrong"
      title="The fire sputtered"
      dim
      actions={
        <>
          {reset ? (
            <Button size="lg" onClick={reset}>
              Try again
            </Button>
          ) : null}
          {/* A full page load, so a broken screen cannot follow you home. */}
          <Button size="lg" variant="secondary" asChild>
            <a href="/">Back to the fire</a>
          </Button>
        </>
      }
    >
      <p>This page hit a problem it could not recover from.</p>
      <p>Your saved stories are still on this device.</p>
      {detail ? (
        <details className="text-left text-sm text-fg-subtle">
          <summary className="cursor-pointer text-center underline-offset-4 hover:underline">
            Technical details
          </summary>
          <p className="mt-2 break-words rounded-[var(--radius-sm)] border border-border bg-bg-elevated p-3 font-mono text-xs">
            {detail.slice(0, 400)}
          </p>
        </details>
      ) : null}
    </StatusScreen>
  );
}
