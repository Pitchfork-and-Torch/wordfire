import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { OnlineRoomScreen } from "@/components/screens/online-room";
import {
  isMarkedHost,
  loadRemoteNick,
  normalizeRoomCode,
  saveRemoteNick,
} from "@/lib/multiplayer/room-code";
import { LoadingScreen, StatusScreen } from "@/components/screens/status";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/room/$code")({
  validateSearch: (search: Record<string, unknown>) => ({
    n: typeof search.n === "string" ? search.n.slice(0, 24) : undefined,
  }),
  component: RoomPage,
  head: ({ params }) => ({
    meta: [
      { title: `${normalizeRoomCode(params.code) ?? "Room"} · Wordfire` },
      { name: "robots", content: "noindex" },
    ],
  }),
});

function RoomPage() {
  const { code: raw } = Route.useParams();
  const search = Route.useSearch();
  const code = normalizeRoomCode(raw) ?? "";
  const fromLink = (search.n ?? "").trim();
  const [nick, setNick] = useState(fromLink);
  const [ready, setReady] = useState(Boolean(fromLink));
  // A nickname saved earlier in this tab is only readable in the browser,
  // so look for it after the page has loaded.
  const [checkedSaved, setCheckedSaved] = useState(Boolean(fromLink));

  useEffect(() => {
    if (checkedSaved) return;
    const saved = loadRemoteNick().trim();
    if (saved) {
      setNick(saved);
      setReady(true);
    }
    setCheckedSaved(true);
  }, [checkedSaved]);

  if (!code) {
    return (
      <StatusScreen
        eyebrow="Remote circle"
        title="That room code does not look right"
        dim
        actions={
          <>
            <Button size="lg" asChild>
              <Link to="/remote">Enter a code</Link>
            </Button>
            <Button size="lg" variant="secondary" asChild>
              <Link to="/">Back to the fire</Link>
            </Button>
          </>
        }
      >
        <p>
          Room codes look like EMBER-4K2D: letters, numbers and dashes only. Check the link, or ask
          the host to send it again.
        </p>
      </StatusScreen>
    );
  }

  if (!checkedSaved) return <LoadingScreen label="Finding the circle..." />;

  if (!ready) {
    return (
      <form
        className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-5 pb-safe-6 pt-safe-6"
        onSubmit={(e) => {
          e.preventDefault();
          const name = nick.trim();
          if (!name) return;
          saveRemoteNick(name);
          setReady(true);
        }}
      >
        <p className="mb-2 text-xs font-medium uppercase tracking-[0.2em] text-ember-glow">
          Remote circle
        </p>
        <h1 className="story-copy font-display text-3xl font-medium tracking-tight">Join {code}</h1>
        <label htmlFor="room-nickname" className="mt-3 text-sm text-fg-muted">
          Pick a nickname for this circle.
        </label>
        <Input
          id="room-nickname"
          className="mt-3"
          value={nick}
          onChange={(e) => setNick(e.target.value)}
          maxLength={24}
          placeholder="Nickname"
          autoComplete="nickname"
          autoCapitalize="words"
          enterKeyHint="go"
        />
        <Button type="submit" className="mt-4" size="lg" disabled={!nick.trim()}>
          Enter the circle
        </Button>
        <Button variant="ghost" className="mt-2" asChild>
          <Link to="/remote">Cancel</Link>
        </Button>
      </form>
    );
  }

  return (
    <OnlineRoomScreen
      code={code}
      nickname={nick.trim().slice(0, 24)}
      isCreator={isMarkedHost(code)}
    />
  );
}
