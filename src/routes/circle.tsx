import { createFileRoute } from "@tanstack/react-router";
import { SetupScreen } from "@/components/screens/setup";

export const Route = createFileRoute("/circle")({
  component: SetupScreen,
  head: () => ({
    meta: [
      { title: "The circle · Wordfire" },
      {
        name: "description",
        content:
          "Gather a local Wordfire circle. Pass-and-play on one device, one word at a time. Optional AI friends can sit with you.",
      },
      { property: "og:url", content: "https://wordfire.jonbailey.xyz/circle" },
      { property: "og:title", content: "The circle · Wordfire" },
      {
        property: "og:description",
        content:
          "Gather a local Wordfire circle. Pass-and-play on one device, one word at a time. Optional AI friends can sit with you.",
      },
      { name: "twitter:title", content: "The circle · Wordfire" },
      {
        name: "twitter:description",
        content:
          "Gather a local Wordfire circle. Pass-and-play on one device, one word at a time. Optional AI friends can sit with you.",
      },
    ],
    links: [{ rel: "canonical", href: "https://wordfire.jonbailey.xyz/circle" }],
  }),
});
