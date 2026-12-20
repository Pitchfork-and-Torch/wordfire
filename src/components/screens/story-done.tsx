import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Check, Download, Flame, Home, RotateCcw, Share2 } from "lucide-react";
import { LoadingScreen, StatusScreen } from "@/components/screens/status";
import { Button } from "@/components/ui/button";
import { TitleField } from "@/components/ui/title-field";
import { StoryText } from "@/components/story-text";
import { useGameHydrated } from "@/lib/game/hydrate";
import {
  computeStoryStats,
  formatDuration,
  formatStoryMarkdown,
  formatStoryText,
  useGameStore,
} from "@/lib/game/store";
import { downloadStoryCard } from "@/lib/export/story-card";
import { copyText, shareText } from "@/lib/share";
import { toast } from "sonner";

export function StoryDoneScreen() {
  const navigate = useNavigate();
  const hydrated = useGameHydrated();
  const phase = useGameStore((s) => s.phase);
  const words = useGameStore((s) => s.words);
  const players = useGameStore((s) => s.players);
  const pendingTitle = useGameStore((s) => s.pendingTitle);
  const lastFinished = useGameStore((s) => s.lastFinished);
  const setPendingTitle = useGameStore((s) => s.setPendingTitle);
  const confirmFinish = useGameStore((s) => s.confirmFinish);
  const continueStory = useGameStore((s) => s.continueStory);
  const resetSession = useGameStore((s) => s.resetSession);
  const updateStoryTitle = useGameStore((s) => s.updateStoryTitle);
  const [savedId, setSavedId] = useState<string | null>(null);
  // What is being typed into the title field; null means "show the saved title".
  const [titleDraft, setTitleDraft] = useState<string | null>(null);

  useEffect(() => {
    if (!hydrated) return;
    if (phase === "playing" && words.length > 0 && !lastFinished) {
      void navigate({ to: "/play" });
      return;
    }
    if (phase === "idle" && !lastFinished && words.length === 0) {
      void navigate({ to: "/circle" });
    }
  }, [hydrated, phase, lastFinished, words.length, navigate]);

  useEffect(() => {
    if (!hydrated) return;
    if ((phase === "finished" || words.length > 0) && !lastFinished) {
      const story = confirmFinish();
      if (story) setSavedId(story.id);
    } else if (lastFinished) {
      setSavedId(lastFinished.id);
    }
  }, [hydrated, phase, lastFinished, words.length, confirmFinish]);

  const displayTitle = lastFinished?.title ?? pendingTitle;
  const displayWords = lastFinished?.words ?? words;
  const displayPlayers = lastFinished?.players ?? players;
  const stats =
    lastFinished?.stats ??
    (displayWords.length ? computeStoryStats(displayWords, lastFinished?.finishedAt) : null);

  const names = displayPlayers.map((p) => p.name);

  function commitTitle() {
    const next = (titleDraft ?? "").trim();
    setTitleDraft(null);
    if (!next) return;
    if (savedId) updateStoryTitle(savedId, next);
    else setPendingTitle(next);
  }

  async function share() {
    const title = displayTitle || "Untitled campfire";
    const outcome = await shareText({
      title,
      text: formatStoryMarkdown(title, displayWords, names),
    });
    if (outcome === "copied") toast.success("Story copied");
    else if (outcome === "failed") toast.error("Could not share the story");
  }

  async function copyPlain() {
    if (await copyText(formatStoryText(displayWords))) toast.success("Plain text copied");
    else toast.error("Could not copy");
  }

  async function exportCard() {
    try {
      await downloadStoryCard({
        title: displayTitle || "Untitled campfire",
        words: displayWords,
        players: names,
        seedLabel: lastFinished?.seedLabel,
      });
      toast.success("Card saved");
    } catch {
      toast.error("Could not export card");
    }
  }

  if (!hydrated) return <LoadingScreen label="Warming the embers..." />;

  if (displayWords.length === 0) {
    return (
      <StatusScreen
        eyebrow="Campfire"
        title="No finished story yet"
        actions={
          <>
            <Button size="lg" asChild>
              <Link to="/circle">Start a campfire</Link>
            </Button>
            <Button size="lg" variant="secondary" asChild>
              <Link to="/">Back to the fire</Link>
            </Button>
          </>
        }
      >
        <p>Finish a story around the fire and it will be waiting here.</p>
      </StatusScreen>
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-5 pb-safe-8 pt-safe-8 sm:px-6">
      <div className="mb-6 text-center">
        <h1 className="mb-2 text-xs font-medium uppercase tracking-[0.2em] text-ember-glow">
          <span className="sr-only">Story finished. </span>
          <span aria-hidden>Embers settle</span>
        </h1>
        <TitleField
          id="story-title"
          value={titleDraft ?? displayTitle}
          onChange={setTitleDraft}
          onCommit={commitTitle}
          className="text-center text-3xl sm:text-4xl"
        />
        <p className="mt-3 text-sm text-fg-muted">
          {stats
            ? `${stats.wordCount === 1 ? "1 part" : `${stats.wordCount} parts`} · ${
                stats.uniqueContributors === 1 ? "1 voice" : `${stats.uniqueContributors} voices`
              } · ${formatDuration(stats.durationMs)}`
            : `${displayWords.length} parts`}
        </p>
        <p className="story-copy mt-1 text-sm text-fg-subtle">{names.join(" · ")}</p>
        {lastFinished?.seedLabel ? (
          <p className="mt-1 text-xs text-ember-glow/90">Seed: {lastFinished.seedLabel}</p>
        ) : null}
        {savedId ? (
          <p className="mt-3 inline-flex items-center gap-1 text-xs text-success" role="status">
            <Check className="size-3.5" aria-hidden />
            Saved to archive
          </p>
        ) : null}
      </div>

      <article className="mb-8 flex-1 rounded-[var(--radius-2xl)] border border-border bg-bg-elevated p-6 shadow-[var(--shadow-card)] sm:p-10">
        <StoryText words={displayWords} large />
      </article>

      <section aria-label="Share this story" className="grid gap-2 sm:grid-cols-3">
        <Button onClick={share}>
          <Share2 className="size-4" />
          Share
        </Button>
        <Button variant="secondary" onClick={() => void copyPlain()}>
          Copy text
        </Button>
        <Button variant="secondary" onClick={exportCard}>
          <Download className="size-4" />
          Export card (PNG)
        </Button>
      </section>

      <section
        aria-label="What next"
        className="mt-6 grid gap-2 border-t border-border pt-6 sm:grid-cols-2"
      >
        <Button
          variant="outline"
          onClick={() => {
            continueStory();
            void navigate({ to: "/play" });
          }}
        >
          <Flame className="size-4" />
          Keep going
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            resetSession(true);
            void navigate({ to: "/circle" });
          }}
        >
          <RotateCcw className="size-4" />
          New story
        </Button>
        {savedId ? (
          <Button variant="ghost" className="text-fg-muted" asChild>
            <Link to="/archive/$storyId" params={{ storyId: savedId }}>
              Open in archive
            </Link>
          </Button>
        ) : null}
        <Button
          variant="ghost"
          className={savedId ? "text-fg-muted" : "text-fg-muted sm:col-span-2"}
          asChild
        >
          <Link to="/">
            <Home className="size-4" />
            Home
          </Link>
        </Button>
      </section>
    </div>
  );
}
