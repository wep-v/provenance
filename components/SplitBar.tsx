/** The human/AI split rendered as a single divided rule. */
export function SplitBar({
  human,
  height = 10,
  showLegend = true,
}: {
  human: number;
  height?: number;
  showLegend?: boolean;
}) {
  return (
    <div>
      <div
        className="flex w-full overflow-hidden border border-ink/60"
        style={{ height }}
        role="img"
        aria-label={`${human}% human, ${100 - human}% AI`}
      >
        <div
          className="bg-human"
          style={{ width: `${human}%`, transition: "width 0.6s cubic-bezier(0.22,1,0.36,1)" }}
        />
        <div className="flex-1 bg-machine" />
      </div>
      {showLegend && (
        <div className="mt-1.5 flex justify-between font-mono text-[11px] text-ink-soft">
          <span>
            <span className="mr-1.5 inline-block h-2 w-2 bg-human align-baseline" />
            HUMAN {human}
          </span>
          <span>
            AI {100 - human}
            <span className="ml-1.5 inline-block h-2 w-2 bg-machine align-baseline" />
          </span>
        </div>
      )}
    </div>
  );
}
