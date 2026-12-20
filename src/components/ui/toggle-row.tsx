import { useId } from "react";
import { cn } from "@/lib/utils";

/** A labelled on/off switch. The whole row is a tap target; the switch itself takes keyboard focus. */
export function ToggleRow({
  label,
  checked,
  onChange,
  className,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  className?: string;
}) {
  const labelId = useId();
  return (
    <div
      className={cn(
        "flex min-h-11 cursor-pointer items-center justify-between gap-3 text-sm",
        className,
      )}
      onClick={() => onChange(!checked)}
    >
      <span id={labelId}>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        onClick={(e) => {
          e.stopPropagation();
          onChange(!checked);
        }}
        className={cn(
          "relative h-7 w-12 shrink-0 rounded-full border transition-colors duration-150",
          checked ? "border-ember/60 bg-ember/35" : "border-border-strong bg-bg-muted",
        )}
      >
        <span
          className={cn(
            "absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-fg shadow-sm transition-transform duration-150 ease-out",
            checked && "translate-x-5",
          )}
        />
      </button>
    </div>
  );
}
