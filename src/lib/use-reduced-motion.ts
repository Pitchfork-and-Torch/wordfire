import { useSyncExternalStore } from "react";
import { useGameStore } from "@/lib/game/store";

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void): () => void {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function systemPrefersReducedMotion(): boolean {
  return typeof window !== "undefined" && Boolean(window.matchMedia?.(QUERY).matches);
}

/** True when either the in-app switch or the device setting asks for less motion. */
export function useReducedMotion(): boolean {
  const inApp = useGameStore((s) => s.settings.accessibility.reducedMotion);
  const system = useSyncExternalStore(subscribe, systemPrefersReducedMotion, () => false);
  return inApp || system;
}
