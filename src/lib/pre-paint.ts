import { STORAGE_KEY } from "@/lib/game/persisted";

const THEMES = ["night", "forest", "cabin", "space", "minimal"];

/**
 * Runs in the document head before the first paint. It reads the saved theme and
 * accessibility choices so a returning visitor never sees the default look flash by.
 * Anything unreadable is ignored; the app applies the same settings once it loads.
 */
export const PRE_PAINT_SCRIPT = `(function(){try{var s=JSON.parse(localStorage.getItem(${JSON.stringify(
  STORAGE_KEY,
)})||"null");var c=s&&s.state&&s.state.settings;if(!c)return;var d=document.documentElement;var t=c.immersion&&c.immersion.theme;if(${JSON.stringify(
  THEMES,
)}.indexOf(t)>-1)d.setAttribute("data-theme",t);var a=c.accessibility||{};if(a.largeText===true)d.classList.add("text-large");if(a.highContrast===true)d.classList.add("contrast-high");if(a.reducedMotion===true)d.classList.add("motion-reduce-pref")}catch(e){}})();`;
