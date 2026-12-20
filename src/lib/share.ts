/**
 * Copy and share helpers that work in older browsers, inside installed
 * apps and on pages where the clipboard is blocked.
 */

function legacyCopy(text: string): boolean {
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.top = "0";
  area.style.left = "0";
  area.style.opacity = "0";
  document.body.appendChild(area);
  const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  area.select();
  area.setSelectionRange(0, text.length);
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  area.remove();
  previous?.focus({ preventScroll: true });
  return ok;
}

/** Resolves true when the text reached the clipboard. Never throws. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to the older method */
  }
  try {
    return legacyCopy(text);
  } catch {
    return false;
  }
}

export type ShareOutcome = "shared" | "copied" | "dismissed" | "failed";

/**
 * Opens the system share sheet when there is one, otherwise copies.
 * Closing the share sheet is a choice, not an error.
 */
export async function shareText(data: { title: string; text: string }): Promise<ShareOutcome> {
  if (typeof navigator.share === "function") {
    try {
      await navigator.share(data);
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "dismissed";
      /* the share sheet refused this content; copy instead */
    }
  }
  return (await copyText(data.text)) ? "copied" : "failed";
}
