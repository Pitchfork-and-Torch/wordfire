import { Link } from "@tanstack/react-router";
import { Archive, BookOpen, Flame, Radio, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CampfireScene } from "@/components/atmosphere/campfire-scene";
import { SoundToggle } from "@/components/atmosphere/sound-toggle";
import { useGameStore } from "@/lib/game/store";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { APP_VERSION } from "@/lib/version";

export function HomeScreen() {
  const archive = useGameStore((s) => s.archive);
  const players = useGameStore((s) => s.players);
  const phase = useGameStore((s) => s.phase);
  const theme = useGameStore((s) => s.settings.immersion?.theme ?? "night");
  const reducedMotion = useReducedMotion();
  const hasResume = phase === "playing" && players.length >= 2;

  return (
    <div className="hearth-glow page-with-counter relative flex min-h-dvh flex-col">
      <header className="flex items-center justify-end gap-1 px-3 pt-safe-3">
        <SoundToggle />
        <Button variant="ghost" size="icon" asChild aria-label="Settings">
          <Link to="/settings">
            <Settings2 className="size-5" />
          </Link>
        </Button>
      </header>

      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-end px-5 pb-6 pt-2 sm:justify-center sm:px-6 short:max-w-4xl short:flex-row short:items-center short:justify-center short:gap-10 short:pb-2 short:pt-0">
        <div className="mb-8 flex min-h-0 flex-1 flex-col items-center justify-end text-center sm:flex-none short:mb-0 short:flex-1">
          <CampfireScene
            theme={theme}
            reducedMotion={reducedMotion}
            className="scene-fade max-h-56 min-h-28 w-full flex-1 sm:h-48 sm:flex-none short:h-24"
          />
          <p className="mb-3 mt-2 text-balance text-[0.6875rem] font-medium uppercase tracking-[0.2em] text-ember-glow/90 sm:text-xs sm:tracking-[0.22em] short:tracking-[0.14em]">
            <span className="whitespace-nowrap">Ember Circle ·</span>{" "}
            <span className="whitespace-nowrap">peer-to-peer ·</span>{" "}
            <span className="whitespace-nowrap">one word at a time</span>
          </p>
          <h1 className="font-display text-5xl font-medium tracking-tight text-fg sm:text-6xl short:text-4xl">
            Wordfire
          </h1>
          <p className="mt-4 max-w-sm text-balance text-base leading-relaxed text-fg-muted short:mt-2 short:text-sm">
            One word at a time. Grammar is implied - the story belongs to everyone in the circle.
          </p>
        </div>

        <nav
          className="flex flex-col gap-3 short:w-full short:max-w-sm short:flex-1"
          aria-label="Main"
        >
          {hasResume ? (
            <Button size="lg" className="h-13 w-full text-base" asChild>
              <Link to="/play">
                <Flame className="size-4" />
                Resume campfire
              </Link>
            </Button>
          ) : null}
          <Button
            size="lg"
            className={hasResume ? "w-full" : "h-13 w-full text-base"}
            variant={hasResume ? "secondary" : "default"}
            asChild
          >
            <Link to="/circle">
              <Flame className="size-4" />
              {players.length >= 2 ? "This device" : "Start on this device"}
            </Link>
          </Button>
          <Button size="lg" variant="secondary" className="w-full" asChild>
            <Link to="/remote">
              <Radio className="size-4" />
              Remote circle
            </Link>
          </Button>
          <Button size="lg" variant="secondary" className="relative w-full" asChild>
            <Link to="/archive">
              <Archive className="size-4" />
              Story archive
              {archive.length > 0 ? (
                <span className="absolute right-4 rounded-full bg-bg-muted px-2 py-0.5 text-xs tabular-nums text-fg-muted">
                  {archive.length}
                  <span className="sr-only"> saved</span>
                </span>
              ) : null}
            </Link>
          </Button>
          <Button size="lg" variant="ghost" className="w-full" asChild>
            <Link to="/how">
              <BookOpen className="size-4" />
              How it works
            </Link>
          </Button>
        </nav>
      </div>

      <div className="mx-auto w-full max-w-lg px-5 pb-safe-5 text-center text-xs leading-relaxed text-fg-subtle sm:px-6 short:max-w-4xl">
        {players.length > 0 ? (
          <p className="story-copy mb-2 text-sm">
            Last local circle: {players.map((p) => p.name).join(", ")}
          </p>
        ) : null}
        <p>
          {APP_VERSION} · guest-first · stories stay in this browser unless you share or add an AI
          friend
        </p>
      </div>
    </div>
  );
}
