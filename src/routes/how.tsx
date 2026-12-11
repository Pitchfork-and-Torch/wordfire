import { createFileRoute } from "@tanstack/react-router";
import { HowToScreen } from "@/components/screens/how-to";

export const Route = createFileRoute("/how")({
  component: HowToScreen,
  head: () => ({
    meta: [
      { title: "How it works · Wordfire" },
      {
        name: "description",
        content:
          "How Wordfire works: one word at a time, on this device or a peer-to-peer remote circle. Optional AI friends on local play.",
      },
      { property: "og:url", content: "https://wordfire.jonbailey.xyz/how" },
      { property: "og:title", content: "How it works · Wordfire" },
      {
        property: "og:description",
        content:
          "How Wordfire works: one word at a time, on this device or a peer-to-peer remote circle. Optional AI friends on local play.",
      },
      { name: "twitter:title", content: "How it works · Wordfire" },
      {
        name: "twitter:description",
        content:
          "How Wordfire works: one word at a time, on this device or a peer-to-peer remote circle. Optional AI friends on local play.",
      },
    ],
    links: [{ rel: "canonical", href: "https://wordfire.jonbailey.xyz/how" }],
  }),
});
