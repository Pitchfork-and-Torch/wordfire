import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  BookCheck,
  Bot,
  Copy,
  CornerDownLeft,
  SkipForward,
  Sparkles,
  Undo2,
} from "lucide-react";
import { LoadingScreen } from "@/components/screens/status";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StoryText } from "@/components/story-text";
import { TurnTimer } from "@/components/turn-timer";
import { CampfireScene } from "@/components/atmosphere/campfire-scene";
import { SoundToggle } from "@/components/atmosphere/sound-toggle";
import { requestSpark } from "@/lib/ai/spark-client";
import { useGameHydrated } from "@/lib/game/hydrate";
import { isAiPlayer, PLAYER_COLORS, useGameStore } from "@/lib/game/store";
import { playWordChime } from "@/lib/immersion/ambient-audio";
import { formatLiveTally, formatStoryText } from "@/lib/game/engine";
import { copyText } from "@/lib/share";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { toast } from "sonner";

export function PlayScreen() {
  const navigate = useNavigate();
  const hydrated = useGameHydrated();
  const players = useGameStore((s) => s.players);
  const words = useGameStore((s) => s.words);
  const turnIndex = useGameStore((s) => s.turnIndex);
  const phase = useGameStore((s) => s.phase);
  const rules = useGameStore((s) => s.rules);
  const addContribution = useGameStore((s) => s.addContribution);
  const endSentence = useGameStore((s) => s.endSentence);
  const skipTurn = useGameStore((s) => s.skipTurn);
  const undoLast = useGameStore((s) => s.undoLast);
  const beginFinish = useGameStore((s) => s.beginFinish);
  const seenOnboarding = useGameStore((s) => s.settings.seenOnboarding);
  const markOnboardingSeen = useGameStore((s) => s.markOnboardingSeen);
  const theme = useGameStore((s) => s.settings.immersion?.theme ?? "night");
  const soundEnabled = useGameStore((s) => s.settings.immersion?.soundEnabled ?? false);
  const soundVolume = useGameStore((s) => s.settings.immersion?.soundVolume ?? 0.35);
  const reducedMotionSetting = useGameStore((s) => s.settings.accessibility.reducedMotion);
  const reducedMotion = useReducedMotion();

  const [draft, setDraft] = useState("");
  const [firePulse, setFirePulse] = useState(0);
  const [aiThinking, setAiThinking] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const storyEndRef = useRef<HTMLDivElement>(null);
  const aiBusy = useRef(false);
  const current = players[turnIndex % Math.max(players.length, 1)];
  const currentIsAi = isAiPlayer(current);
  const hasAi = players.some((p) => p.kind === "ai");

  useEffect(() => {
    if (!hydrated) return;
    if (phase === "finished") {
      void navigate({ to: "/done" });
      return;
    }
    if (phase !== "playing" || players.length < 2) {
      void navigate({ to: "/circle" });
    }
  }, [hydrated, phase, players.length, navigate]);

  useEffect(() => {
    if (currentIsAi) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 80);
    return () => window.clearTimeout(t);
  }, [turnIndex, currentIsAi]);

  useEffect(() => {
    storyEndRef.current?.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
      block: "nearest",
    });
  }, [words.length, reducedMotion]);

  useEffect(() => {
    if (!hydrated) return;
    if (!seenOnboarding && phase === "playing") {
      toast.message(
        hasAi
          ? "Humans and AI friends take turns."
          : "Pass the device after each turn.",
        {
          description: hasAi
            ? "When an AI's turn comes, they speak on their own."
            : "One contribution, then hand it on.",
          duration: 4500,
        },
      );
      markOnboardingSeen();
    }
  }, [hydrated, seenOnboarding, phase, markOnboardingSeen, hasAi]);

  const celebrateWord = useCallback(() => {
    setFirePulse((n) => n + 1);
    try {
      navigator.vibrate?.(12);
    } catch {
      /* ignore */
    }
    if (soundEnabled && !reducedMotionSetting) {
      playWordChime(soundVolume);
    }
  }, [soundEnabled, reducedMotionSetting, soundVolume]);

  // Auto-play AI turns
  useEffect(() => {
    if (!hydrated || phase !== "playing" || !current || !currentIsAi) {
      setAiThinking(false);
      return;
    }
    if (aiBusy.current) return;

    let cancelled = false;
    aiBusy.current = true;
    setAiThinking(true);

    const delay = reducedMotion ? 200 : 550 + Math.random() * 700;

    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const snap = useGameStore.getState();
          const actor = snap.players[snap.turnIndex % snap.players.length];
          if (!actor || actor.kind !== "ai" || actor.id !== current.id) return;

          const { text } = await requestSpark({
            words: snap.words,
            rules: snap.rules,
            personaId: actor.aiPersona,
            playerName: actor.name,
          });
          if (cancelled) return;

          const result = useGameStore.getState().addContribution(text);
          if (!result.ok) {
            // rare sanitize miss - skip to avoid stalling
            useGameStore.getState().skipTurn();
            toast.message(`${actor.name} paused`, { description: result.reason });
          } else {
            celebrateWord();
          }
        } catch {
          if (!cancelled) {
            useGameStore.getState().skipTurn();
            toast.message("AI friend needed a moment - turn passed.");
          }
        } finally {
          if (!cancelled) {
            setAiThinking(false);
            aiBusy.current = false;
          }
        }
      })();
    }, delay);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      // Don't clear aiBusy if a request is in flight that will finish;
      // only reset if we cancel before the request starts meaningfully
      aiBusy.current = false;
      setAiThinking(false);
    };
    // `current` is a fresh object after every store update; its id is what matters here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    hydrated,
    phase,
    current?.id,
    currentIsAi,
    turnIndex,
    words.length,
    reducedMotion,
    celebrateWord,
  ]);

  const onTimerExpire = useCallback(() => {
    if (isAiPlayer(useGameStore.getState().players[useGameStore.getState().turnIndex])) {
      return; // AI handles its own pace
    }
    toast.message("Time's up - turn passed.");
    skipTurn();
  }, [skipTurn]);

  function submit(e?: React.FormEvent) {
    e?.preventDefault();
    if (currentIsAi || aiThinking) return;
    if (!draft.trim()) return;
    const result = addContribution(draft);
    if (!result.ok) {
      toast.error(result.reason);
      return;
    }
    celebrateWord();
    setDraft("");
  }

  function submitWithPeriod() {
    if (currentIsAi || aiThinking) return;
    const base = draft.trim().replace(/[.!?...]+$/, "");
    if (!base) {
      toast.message(
        rules.mode === "word"
          ? "Type a word, then close with . ! or ?"
          : "Type your phrase, then close with . ! or ?",
      );
      return;
    }
    const result = addContribution(`${base}.`);
    if (!result.ok) {
      toast.error(result.reason);
      return;
    }
    celebrateWord();
    setDraft("");
  }

  function onFinish() {
    if (words.length < 3) {
      toast.message("A few more words first - let the story warm up.");
      return;
    }
    beginFinish();
    void navigate({ to: "/done" });
  }

  if (!hydrated || !current || players.length < 2 || phase !== "playing") {
    return <LoadingScreen label="Gathering the circle..." />;
  }

  const accent = PLAYER_COLORS[current.colorIndex % PLAYER_COLORS.length];
  const placeholder = currentIsAi
    ? `${current.name} is thinking...`
    : rules.mode === "word"
      ? `${current.name}'s word...`
      : `${current.name}'s phrase (≤${rules.maxTokens})...`;
  const busy = currentIsAi || aiThinking;

  async function copyStory() {
    if (await copyText(formatStoryText(words))) toast.success("Copied the fire so far");
    else toast.error("Could not copy");
  }

  return (
    <div
      className="relative mx-auto flex h-dvh min-h-[21rem] w-full max-w-2xl flex-col px-4 pt-safe-3 sm:px-6 sm:pt-safe-5"
      data-immersive
    >
      <h1 className="sr-only">Campfire</h1>
      <CampfireScene
        theme={theme}
        pulse={firePulse}
        reducedMotion={reducedMotion}
        compact
        className="scene-fade absolute inset-x-0 top-[env(safe-area-inset-top,0px)] h-32 sm:h-36"
      />

      <header className="relative z-10 mb-2 flex shrink-0 items-center justify-between gap-2 sm:mb-3">
        <Button variant="ghost" size="icon" asChild aria-label="Leave to home">
          <Link to="/">
            <ArrowLeft className="size-5" />
          </Link>
        </Button>
        <div className="flex items-center">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Copy the story so far"
            disabled={words.length === 0}
            onClick={() => void copyStory()}
          >
            <Copy className="size-4" />
          </Button>
          <SoundToggle />
          <Button
            variant="ghost"
            className="px-3 text-fg-muted"
            onClick={onFinish}
            disabled={words.length === 0 || aiThinking}
          >
            <BookCheck className="size-4" />
            Finish
          </Button>
        </div>
      </header>

      <div
        className="relative z-10 mb-3 flex shrink-0 items-center gap-3 rounded-[var(--radius-xl)] border px-4 py-3 short:mb-2 short:py-1.5"
        style={{
          borderColor: `color-mix(in oklab, ${accent} 45%, transparent)`,
          background: `color-mix(in oklab, ${accent} 10%, var(--color-bg-elevated))`,
        }}
      >
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-ember-fg short:h-8 short:w-8"
          style={{ backgroundColor: accent }}
          aria-hidden
        >
          {currentIsAi ? <Bot className="size-5" /> : current.name.slice(0, 1).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1" role="status" aria-live="polite">
          <p className="text-xs font-medium uppercase tracking-wider text-fg-muted">
            {currentIsAi ? (aiThinking ? "AI friend thinking" : "AI friend") : "Your turn"}
          </p>
          <p className="truncate font-display text-lg font-medium leading-tight tracking-tight">
            {current.name}
          </p>
        </div>
        {!currentIsAi && rules.turnTimerSeconds > 0 ? (
          <TurnTimer onExpire={onTimerExpire} />
        ) : (
          <Sparkles
            className={`size-4 shrink-0 ${currentIsAi && aiThinking && !reducedMotion ? "animate-pulse" : ""}`}
            style={{ color: accent }}
            aria-hidden
          />
        )}
      </div>

      <section
        className="relative z-10 mb-3 flex min-h-24 flex-1 flex-col overflow-hidden rounded-[var(--radius-2xl)] border border-border bg-bg-elevated/95 shadow-[var(--shadow-card)] short:mb-2"
        aria-label="Story"
      >
        <div className="flex shrink-0 items-baseline justify-between gap-3 px-5 pt-4 sm:px-8 sm:pt-6 short:pt-2.5">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-fg-subtle">
            The story so far
          </p>
          <p className="shrink-0 text-xs tabular-nums text-fg-muted">{formatLiveTally(words)}</p>
        </div>
        <div
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4 pt-3 sm:px-8 short:pt-1.5"
          tabIndex={0}
          role="group"
          aria-label="Story text"
        >
          <StoryText words={words} large animateLast={!reducedMotion} />
          <div ref={storyEndRef} className="h-2" aria-hidden />
        </div>
        <ul
          className="flex shrink-0 gap-2 overflow-x-auto border-t border-border px-5 py-2.5 sm:flex-wrap sm:px-8 short:hidden"
          aria-label="Players in turn order"
        >
          {players.map((p) => (
            <li
              key={p.id}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${
                p.id === current.id
                  ? "border-border-strong bg-bg-subtle text-fg"
                  : "border-border text-fg-muted"
              }`}
              aria-current={p.id === current.id ? "true" : undefined}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{
                  backgroundColor: PLAYER_COLORS[p.colorIndex % PLAYER_COLORS.length],
                }}
                aria-hidden
              />
              {p.kind === "ai" ? <Bot className="size-3 opacity-70" aria-hidden /> : null}
              {p.name}
            </li>
          ))}
        </ul>
      </section>

      <div className="relative z-10 shrink-0 pb-safe-3 sm:pb-safe-5 short:pb-safe-2">
        <form onSubmit={submit} className="flex flex-col gap-2.5 short:gap-2">
          <div className="flex gap-2">
            <Input
              ref={inputRef}
              value={draft}
              onChange={(e) =>
                setDraft(rules.mode === "word" ? e.target.value.replace(/\s/g, "") : e.target.value)
              }
              placeholder={placeholder}
              maxLength={rules.maxLength}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="send"
              disabled={busy}
              aria-label={rules.mode === "word" ? "Your word" : "Your phrase"}
              className="font-medium"
            />
            <Button
              type="submit"
              size="lg"
              className="shrink-0 px-4"
              disabled={busy || !draft.trim()}
              aria-label="Say it"
            >
              <CornerDownLeft className="size-4" />
              <span className="hidden sm:inline">Say it</span>
            </Button>
          </div>
          <div
            className={`grid gap-2 ${
              rules.allowPunctuation ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2"
            }`}
          >
            {rules.allowPunctuation ? (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  className="h-11 px-3 short:h-10"
                  onClick={endSentence}
                  disabled={
                    busy || words.length === 0 || Boolean(words[words.length - 1]?.endsSentence)
                  }
                >
                  End sentence
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  className="h-11 px-3 short:h-10"
                  onClick={submitWithPeriod}
                  disabled={busy}
                >
                  + period
                </Button>
              </>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              className="h-11 px-3 short:h-10"
              onClick={() => {
                skipTurn();
                toast.message("Turn skipped");
              }}
              disabled={aiThinking}
              aria-label="Skip turn"
            >
              <SkipForward className="size-4" />
              Skip
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="h-11 px-3 short:h-10"
              onClick={() => {
                if (words.length === 0) return;
                if (!undoLast()) return;
                toast.message("Last part undone");
              }}
              disabled={
                words.length === 0 ||
                aiThinking ||
                words[words.length - 1]?.playerId === "seed"
              }
              aria-label="Undo last contribution"
            >
              <Undo2 className="size-4" />
              Undo
            </Button>
          </div>
          <p className="text-center text-xs text-fg-subtle short:hidden">
            {currentIsAi
              ? `${current.name} speaks next - sit tight by the fire.`
              : hasAi
                ? "Your turn. AI friends play themselves when it's theirs."
                : rules.mode === "word"
                  ? "One word. Pass the device after you speak."
                  : `Up to ${rules.maxTokens} words. Pass the device after you speak.`}
          </p>
        </form>
      </div>
    </div>
  );
}
