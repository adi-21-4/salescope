import { ArrowDown, ArrowUp, Minus } from "lucide-react";
import { percent, signed } from "@/lib/format";

interface Props {
  change: number;
  changePct: number | null;
  format: (value: number) => string;
}

/** An up/down pill. Falls back to the amount when a percentage can't be worked out. */
export default function Change({ change, changePct, format }: Props) {
  const direction = change > 0 ? "up" : change < 0 ? "down" : "same";
  const Icon = { up: ArrowUp, down: ArrowDown, same: Minus }[direction];
  return <span className={`change change--${direction}`}>
    <Icon size={13} strokeWidth={2.6} aria-hidden="true" />
    {direction === "same" ? "No change" : changePct != null ? <><span className="sr-only">{direction} </span>{percent(Math.abs(changePct))}</> : signed(change, format)}
  </span>;
}
