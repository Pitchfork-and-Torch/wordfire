import { createFileRoute } from "@tanstack/react-router";
import { HomeScreen } from "@/components/screens/home";

export const Route = createFileRoute("/")({
  component: HomeScreen,
  head: () => ({
    meta: [
      { title: "Wordfire - Campfire storytelling" },
      { property: "og:url", content: "https://wordfire.jonbailey.xyz/" },
    ],
    links: [{ rel: "canonical", href: "https://wordfire.jonbailey.xyz/" }],
  }),
});
