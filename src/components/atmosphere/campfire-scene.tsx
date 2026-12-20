import { useEffect, useRef } from "react";
import type { AtmosphereTheme } from "@/lib/game/types";
import { FLAME_PALETTES } from "@/lib/immersion/themes";
import { cn } from "@/lib/utils";

type Ember = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  drift: number;
};

type Star = { x: number; y: number; r: number; a: number; tw: number };

/** Below this height there is no room for a fire, so nothing is drawn. */
const MIN_HEIGHT = 36;

/**
 * Canvas campfire: flames, glow, rising embers.
 * `pulse` increments when a word is added for a gentle flare.
 * The fire is sized from its box, so it keeps its shape at any width.
 * `compact` draws a small flame near the top of the box (the play header).
 */
export function CampfireScene({
  theme,
  pulse = 0,
  reducedMotion = false,
  className,
  compact = false,
}: {
  theme: AtmosphereTheme;
  pulse?: number;
  reducedMotion?: boolean;
  className?: string;
  compact?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boost = useRef(0);
  const targetBoost = useRef(0);
  const lastPulse = useRef(pulse);

  useEffect(() => {
    if (pulse === lastPulse.current) return;
    lastPulse.current = pulse;
    targetBoost.current = Math.min(1, targetBoost.current + 0.85);
  }, [pulse]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const palette = FLAME_PALETTES[theme] ?? FLAME_PALETTES.night;
    const softGlow = palette.glow.replace(/[\d.]+\)$/, "0.1)");
    let raf = 0;
    let w = 0;
    let h = 0;
    let last = 0;
    let clock = 0;
    const embers: Ember[] = [];
    const stars: Star[] = [];

    function resize() {
      const rect = (canvas!.parentElement ?? canvas!).getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, Math.floor(rect.width));
      h = Math.max(1, Math.floor(rect.height));
      canvas!.width = Math.floor(w * dpr);
      canvas!.height = Math.floor(h * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

      stars.length = 0;
      if (theme === "space" || theme === "night" || theme === "forest") {
        const count = Math.round((theme === "space" ? 44 : 16) * Math.min(1, (w * h) / 60000));
        for (let i = 0; i < count; i++) {
          stars.push({
            x: Math.random() * w,
            y: Math.random() * h * 0.6,
            r: Math.random() * 1.1 + 0.3,
            a: Math.random() * 0.55 + 0.2,
            tw: Math.random() * Math.PI * 2,
          });
        }
      }
      if (reducedMotion) draw(0);
    }

    function geometry() {
      const flare = boost.current;
      const unit = Math.min(h, w * 0.6);
      const flameH = unit * (compact ? 0.34 : 0.5) * (1 + flare * 0.22);
      return {
        cx: w * 0.5,
        baseY: h * (compact ? 0.47 : 0.76),
        flameH,
        flameW: flameH * 0.34 * (1 + flare * 0.12),
        flare,
      };
    }

    function spawnEmber() {
      const { cx, baseY, flameH, flameW, flare } = geometry();
      const speed = flameH * (0.35 + Math.random() * 0.6 + flare * 0.5);
      embers.push({
        x: cx + (Math.random() - 0.5) * flameW * 1.4,
        y: baseY - flameH * (0.25 + Math.random() * 0.35),
        vx: (Math.random() - 0.5) * flameH * 0.22,
        vy: -speed,
        age: 0,
        life: 0.9 + Math.random() * 1.3,
        size: Math.max(0.8, flameH * (0.012 + Math.random() * 0.016)),
        drift: Math.random() * Math.PI * 2,
      });
    }

    function drawFlame(
      cx: number,
      cy: number,
      rw: number,
      rh: number,
      color: string,
      wobble: number,
      phase: number,
    ) {
      ctx!.save();
      ctx!.translate(cx, cy);
      ctx!.scale(1 + Math.sin(phase) * 0.04, 1 + Math.cos(phase * 1.3) * 0.06);
      const fill = ctx!.createRadialGradient(0, -rh * 0.2, 0, 0, 0, rh);
      fill.addColorStop(0, color);
      fill.addColorStop(0.55, color);
      fill.addColorStop(1, "transparent");
      ctx!.fillStyle = fill;
      ctx!.beginPath();
      ctx!.moveTo(0, -rh);
      ctx!.bezierCurveTo(rw + wobble, -rh * 0.4, rw * 0.9, rh * 0.2, 0, rh * 0.35);
      ctx!.bezierCurveTo(-rw * 0.9, rh * 0.2, -rw - wobble, -rh * 0.4, 0, -rh);
      ctx!.fill();
      ctx!.restore();
    }

    function draw(dt: number) {
      clock += dt;
      const t = clock;
      boost.current += (targetBoost.current - boost.current) * Math.min(1, dt * 5);
      targetBoost.current *= Math.pow(0.09, dt);

      ctx!.clearRect(0, 0, w, h);
      if (h < MIN_HEIGHT) return;

      const wash =
        theme === "space"
          ? "rgba(20, 24, 48, 0.5)"
          : theme === "forest"
            ? "rgba(20, 40, 28, 0.35)"
            : theme === "cabin"
              ? "rgba(40, 24, 12, 0.25)"
              : null;
      if (wash) {
        const sky = ctx!.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, wash);
        sky.addColorStop(1, "transparent");
        ctx!.fillStyle = sky;
        ctx!.fillRect(0, 0, w, h);
      }

      for (const s of stars) {
        const alpha = reducedMotion ? s.a : s.a * (0.65 + 0.35 * Math.sin(t * 1.5 + s.tw));
        ctx!.beginPath();
        ctx!.fillStyle = `rgba(255,255,255,${alpha})`;
        ctx!.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx!.fill();
      }

      const { cx, baseY, flameH, flameW, flare } = geometry();

      // Warm air around the flame.
      const haloY = baseY - flameH * 0.45;
      const haloR = flameH * 1.5 * (1 + flare * 0.2);
      const halo = ctx!.createRadialGradient(cx, haloY, 0, cx, haloY, haloR);
      halo.addColorStop(0, palette.glow);
      halo.addColorStop(0.45, softGlow);
      halo.addColorStop(1, "transparent");
      ctx!.fillStyle = halo;
      ctx!.fillRect(0, 0, w, h);

      // Light pooled on the ground: a wide, flat ellipse.
      ctx!.save();
      ctx!.translate(cx, baseY);
      ctx!.scale(1, 0.3);
      const poolR = flameH * 1.7 * (1 + flare * 0.2);
      const pool = ctx!.createRadialGradient(0, 0, 0, 0, 0, poolR);
      pool.addColorStop(0, palette.glow);
      pool.addColorStop(1, "transparent");
      ctx!.fillStyle = pool;
      ctx!.beginPath();
      ctx!.arc(0, 0, poolR, 0, Math.PI * 2);
      ctx!.fill();
      ctx!.restore();

      // Two crossed logs.
      const logLength = flameH * 0.95;
      const logThick = Math.max(3, flameH * 0.085);
      ctx!.fillStyle = palette.log;
      for (const tilt of [-0.22, 0.22]) {
        ctx!.save();
        ctx!.translate(cx, baseY);
        ctx!.rotate(tilt);
        ctx!.beginPath();
        if (typeof ctx!.roundRect === "function") {
          ctx!.roundRect(-logLength / 2, -logThick / 2, logLength, logThick, logThick / 2);
        } else {
          ctx!.rect(-logLength / 2, -logThick / 2, logLength, logThick);
        }
        ctx!.fill();
        ctx!.restore();
      }

      const phase = reducedMotion ? 0 : t * 3;
      const sway = reducedMotion ? 0 : flameH * 0.05;
      const lean = reducedMotion ? 0 : flameH * 0.03;
      drawFlame(
        cx,
        baseY - flameH * 0.35,
        flameW * 1.15,
        flameH * 0.75,
        palette.outer,
        Math.sin(phase) * sway,
        phase,
      );
      drawFlame(
        cx - lean,
        baseY - flameH * 0.4,
        flameW * 0.8,
        flameH * 0.62,
        palette.mid,
        Math.sin(phase + 1) * sway * 0.8,
        phase + 0.7,
      );
      drawFlame(
        cx + lean * 0.5,
        baseY - flameH * 0.45,
        flameW * 0.45,
        flameH * 0.48,
        palette.core,
        Math.sin(phase + 2) * sway * 0.5,
        phase + 1.4,
      );

      if (reducedMotion) return;

      // Embers: a steady trickle, with a burst when a word lands.
      const perSecond = 9 + flare * 40;
      if (Math.random() < perSecond * dt && embers.length < 90) spawnEmber();

      for (let i = embers.length - 1; i >= 0; i--) {
        const e = embers[i]!;
        e.age += dt;
        const life = e.age / e.life;
        if (life >= 1) {
          embers.splice(i, 1);
          continue;
        }
        e.x += (e.vx + Math.sin(t * 2 + e.drift) * flameH * 0.1) * dt;
        e.y += e.vy * dt;
        e.vy *= Math.pow(0.75, dt);
        ctx!.beginPath();
        ctx!.fillStyle = palette.ember;
        ctx!.globalAlpha = (1 - life) * 0.9;
        ctx!.arc(e.x, e.y, e.size * (1 - life * 0.5), 0, Math.PI * 2);
        ctx!.fill();
        ctx!.globalAlpha = 1;
      }
    }

    function frame(now: number) {
      // A long gap means the tab was in the background; do not fast-forward.
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      draw(dt);
      raf = requestAnimationFrame(frame);
    }

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas.parentElement ?? canvas);
    // With reduced motion the fire is a still picture, redrawn only on resize.
    if (!reducedMotion) raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [theme, reducedMotion, compact]);

  return (
    <div className={cn("pointer-events-none relative overflow-hidden", className)} aria-hidden>
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
