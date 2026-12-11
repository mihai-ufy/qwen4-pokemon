import { typeColor, typeTextColor } from "../types";

interface TypeBadgeProps {
  type: string;
  size?: "sm" | "md";
}

/** Pill badge filled with the official Pokémon type color. */
export default function TypeBadge(props: TypeBadgeProps) {
  return (
    <span
      class={`type-badge type-badge--${props.size ?? "md"}`}
      style={{ background: typeColor(props.type), color: typeTextColor(props.type) }}
    >
      {props.type}
    </span>
  );
}