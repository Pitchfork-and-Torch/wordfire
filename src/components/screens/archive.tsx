import { useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, BookOpen, Search, Share2, Star, Trash2 } from "lucide-react";
import { LoadingScreen, StatusScreen } from "@/components/screens/status";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { TitleField } from "@/components/ui/title-field";
import { StoryText } from "@/components/story-text";
import { useGameHydrated } from "@/lib/game/hydrate";
import { formatStoryMarkdown, formatStoryText, useGameStore } from "@/lib/game/store";
import type { FinishedStory } from "@/lib/game/types";
import { copyText, shareText } from "@/lib/share";
import { toast } from "sonner";

function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function partsLabel(count: number): string {
  return count === 1 ? "1 part" : `${count} parts`;
}

export function ArchiveListScreen() {
  const hydrated = useGameHydrated();
  const archive = useGameStore((s) => s.archive);
  const clearArchive = useGameStore((s) => s.clearArchive);
  const [query, setQuery] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const filtered = useMemo(() => {
    let list = archive;
    if (favoritesOnly) list = list.filter((s) => s.favorite);
    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (s) =>
          s.title.toLowerCase().includes(q) ||
          s.players.some((p) => p.name.toLowerCase().includes(q)) ||
          formatStoryText(s.words).toLowerCase().includes(q),
      );
    }
    return list;
  }, [archive, query, favoritesOnly]);

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col px-5 pb-safe-6 pt-safe-6 sm:px-6">
      <header className="mb-6 flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild aria-label="Back to home">
          <Link to="/">
            <ArrowLeft className="size-5" />
          </Link>
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl font-medium tracking-tight">Archive</h1>
          <p className="text-sm text-fg-muted">Stories this circle has told</p>
        </div>
        {archive.length > 0 ? (
          <ConfirmDialog
            trigger={
              <Button variant="ghost" size="sm" className="h-11 text-fg-muted">
                Clear
              </Button>
            }
            title="Clear the whole archive?"
            description={`This removes ${
              archive.length === 1 ? "the 1 story" : `all ${archive.length} stories`
            } saved on this device. It cannot be undone.`}
            confirmLabel="Clear archive"
            onConfirm={() => {
              clearArchive();
              toast.message("Archive cleared");
            }}
          />
        ) : null}
      </header>

      {archive.length > 0 ? (
        <div className="mb-4 flex gap-2">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-subtle"
              aria-hidden
            />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search titles, names, words..."
              className="pl-10"
              aria-label="Search archive"
              enterKeyHint="search"
            />
          </div>
          <Button
            type="button"
            variant={favoritesOnly ? "default" : "secondary"}
            size="icon"
            aria-pressed={favoritesOnly}
            aria-label="Favorites only"
            className="h-12 w-12 shrink-0"
            onClick={() => setFavoritesOnly((v) => !v)}
          >
            <Star className={favoritesOnly ? "size-4 fill-current" : "size-4"} />
          </Button>
        </div>
      ) : null}

      {!hydrated ? (
        // Saved stories load a moment after the page; show nothing rather than "empty".
        <div className="flex-1" aria-hidden />
      ) : archive.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-[var(--radius-xl)] border border-dashed border-border-strong px-6 py-16 text-center">
          <BookOpen className="mb-3 size-8 text-fg-subtle" aria-hidden />
          <h2 className="font-display text-xl font-medium tracking-tight">No stories yet</h2>
          <p className="mt-2 max-w-xs text-sm leading-relaxed text-fg-muted">
            Finished stories land here. Light a fire and tell one.
          </p>
          <Button className="mt-6" asChild>
            <Link to="/circle">Start a campfire</Link>
          </Button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-12 text-center" role="status">
          <p className="text-sm text-fg-muted">
            {favoritesOnly && !query.trim() ? "No favorites yet." : "No stories match."}
          </p>
          <Button
            variant="ghost"
            size="sm"
            className="mt-3 h-11"
            onClick={() => {
              setQuery("");
              setFavoritesOnly(false);
            }}
          >
            Show all stories
          </Button>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {filtered.map((story) => (
            <li key={story.id}>
              <Link
                to="/archive/$storyId"
                params={{ storyId: story.id }}
                className="block w-full rounded-[var(--radius-lg)] border border-border bg-bg-elevated px-4 py-4 text-left transition-[border-color,background-color] duration-150 hover:border-border-strong hover:bg-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember/40"
              >
                <div className="flex items-start gap-2">
                  <p className="story-copy min-w-0 flex-1 font-display text-lg font-medium leading-snug tracking-tight text-fg line-clamp-2">
                    {story.title}
                  </p>
                  {story.favorite ? (
                    <>
                      <Star className="mt-1 size-4 shrink-0 fill-ember text-ember" aria-hidden />
                      <span className="sr-only">Favorite</span>
                    </>
                  ) : null}
                </div>
                <p className="story-copy mt-1.5 line-clamp-2 text-sm leading-relaxed text-fg-muted">
                  {formatStoryText(story.words)}
                </p>
                <p className="story-copy mt-2 text-xs text-fg-subtle">
                  {partsLabel(story.wordCount)} · {story.players.map((p) => p.name).join(", ")} ·{" "}
                  {formatDate(story.finishedAt)}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ArchiveDetailScreen({ storyId }: { storyId: string }) {
  const hydrated = useGameHydrated();
  const story = useGameStore((s) => s.archive.find((a) => a.id === storyId));

  // Stories live in this browser, so wait for them to load before saying one is missing.
  if (!hydrated) return <LoadingScreen label="Opening the archive..." />;

  if (!story) {
    return (
      <StatusScreen
        eyebrow="Archive"
        title="That story is not on this device"
        dim
        actions={
          <>
            <Button size="lg" asChild>
              <Link to="/archive">Open the archive</Link>
            </Button>
            <Button size="lg" variant="secondary" asChild>
              <Link to="/">Back to the fire</Link>
            </Button>
          </>
        }
      >
        <p>
          Stories are saved only in the browser where they were told. If this one was told on
          another phone or computer, open it there.
        </p>
      </StatusScreen>
    );
  }

  return <StoryDetail key={story.id} story={story} />;
}

function StoryDetail({ story }: { story: FinishedStory }) {
  const navigate = useNavigate();
  const deleteStory = useGameStore((s) => s.deleteStory);
  const toggleFavorite = useGameStore((s) => s.toggleFavorite);
  const updateStoryTitle = useGameStore((s) => s.updateStoryTitle);
  const [title, setTitle] = useState(story.title);
  const names = story.players.map((p) => p.name);

  function commitTitle() {
    const next = title.trim();
    if (!next) {
      setTitle(story.title);
      return;
    }
    setTitle(next);
    if (next !== story.title) updateStoryTitle(story.id, next);
  }

  async function share() {
    const outcome = await shareText({
      title: story.title,
      text: formatStoryMarkdown(story.title, story.words, names),
    });
    if (outcome === "copied") toast.success("Story copied");
    else if (outcome === "failed") toast.error("Could not share the story");
  }

  async function copy(text: string, done: string) {
    if (await copyText(text)) toast.success(done);
    else toast.error("Could not copy");
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-5 pb-safe-6 pt-safe-6 sm:px-6">
      <header className="mb-6">
        <div className="flex items-center justify-between gap-2">
          <Button variant="ghost" size="icon" asChild aria-label="Back to archive">
            <Link to="/archive">
              <ArrowLeft className="size-5" />
            </Link>
          </Button>
          <div className="flex items-center">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => toggleFavorite(story.id)}
              aria-label="Favorite"
              aria-pressed={Boolean(story.favorite)}
            >
              <Star
                className={story.favorite ? "size-4 fill-ember text-ember" : "size-4 text-fg-muted"}
              />
            </Button>
            <ConfirmDialog
              trigger={
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-fg-muted hover:text-danger"
                  aria-label="Delete story"
                >
                  <Trash2 className="size-4" />
                </Button>
              }
              title="Delete this story?"
              description={`"${story.title}" will be removed from this device. It cannot be undone.`}
              confirmLabel="Delete story"
              onConfirm={() => {
                deleteStory(story.id);
                toast.message("Story deleted");
                void navigate({ to: "/archive", replace: true });
              }}
            />
          </div>
        </div>
        <div className="mt-3">
          <h1 className="sr-only">{story.title}</h1>
          <TitleField
            value={title}
            onChange={setTitle}
            onCommit={commitTitle}
            className="-mx-2 w-[calc(100%+1rem)] text-2xl sm:text-3xl"
          />
          <p className="mt-1 text-sm text-fg-muted">
            {partsLabel(story.wordCount)} · {formatDate(story.finishedAt)}
            {story.seedLabel ? ` · ${story.seedLabel}` : ""}
          </p>
        </div>
      </header>
      <article className="mb-6 rounded-[var(--radius-2xl)] border border-border bg-bg-elevated p-6 shadow-[var(--shadow-card)] sm:p-10">
        <StoryText words={story.words} large />
        <p className="story-copy mt-6 border-t border-border pt-4 text-sm text-fg-muted">
          Told by {names.join(" · ")}
        </p>
      </article>
      <div className="grid gap-2 sm:grid-cols-3">
        <Button onClick={share}>
          <Share2 className="size-4" />
          Share
        </Button>
        <Button
          variant="secondary"
          onClick={() => void copy(formatStoryText(story.words), "Story copied")}
        >
          Copy text
        </Button>
        <Button
          variant="secondary"
          onClick={() =>
            void copy(formatStoryMarkdown(story.title, story.words, names), "Markdown copied")
          }
        >
          Copy Markdown
        </Button>
      </div>
    </div>
  );
}
