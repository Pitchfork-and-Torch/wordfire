import { useEffect, useLayoutEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * An editable story title that reads like a heading. Long titles wrap
 * onto more lines instead of being cut off, and Enter saves.
 */
export function TitleField({
  id,
  value,
  onChange,
  onCommit,
  label = "Story title",
  maxLength = 80,
  className,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  onCommit: () => void;
  label?: string;
  maxLength?: number;
  className?: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => observer.disconnect();
  }, [value]);

  return (
    <textarea
      ref={ref}
      id={id}
      rows={1}
      value={value}
      maxLength={maxLength}
      aria-label={label}
      title="Rename this story"
      autoComplete="off"
      enterKeyHint="done"
      onChange={(e) => onChange(e.target.value.replace(/[\r\n]+/g, " "))}
      onBlur={onCommit}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
      className={cn(
        "story-copy block w-full resize-none overflow-hidden rounded-[var(--radius-sm)] border border-transparent bg-transparent px-2 py-1 font-display font-medium leading-tight tracking-tight text-fg transition-[border-color,background-color] duration-150 placeholder:text-fg-subtle hover:border-border-strong focus-visible:border-ember/50 focus-visible:bg-bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color-mix(in_oklab,var(--color-ember)_30%,transparent)]",
        className,
      )}
    />
  );
}
