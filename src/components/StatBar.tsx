import { STAT_LABELS } from "../types";

interface StatBarProps {
  stat: string;
  value: number;
  max?: number;
}

/** Horizontal base-stat bar with a value-tinted gradient fill (low stats are
 *  red, high stats green). The fill animates in when the modal opens. */
export default function StatBar(props: StatBarProps) {
  const label = () => STAT_LABELS[props.stat] ?? props.stat;
  const max = () => props.max ?? 180;
  const pct = () => Math.min(100, Math.round((props.value / max()) * 100));
  // Map the stat value onto a red (0°) → yellow (60°) → green (120°) hue.
  const hue = () => Math.round((Math.min(props.value, max()) / max()) * 120);
  const fill = () =>
    `linear-gradient(90deg, hsl(${hue()} 68% 42%), hsl(${hue()} 78% 54%))`;

  return (
    <div class="stat-bar">
      <span class="stat-bar__label">{label()}</span>
      <div
        class="stat-bar__track"
        role="meter"
        aria-label={label()}
        aria-valuenow={props.value}
        aria-valuemin={0}
        aria-valuemax={max()}
      >
        <div class="stat-bar__fill" style={{ width: `${pct()}%`, background: fill() }} />
      </div>
      <span class="stat-bar__value">{props.value}</span>
    </div>
  );
}