import { TIERS, type TierId } from "@/lib/provenance";

/**
 * The notary seal: a circular stamp whose ring splits between the human
 * share (vermillion) and the machine share (steel), with the score at center.
 */
export function ScoreSeal({
  human,
  tier,
  size = 280,
  spin = true,
}: {
  human: number;
  tier: TierId;
  size?: number;
  spin?: boolean;
}) {
  const tierLabel = TIERS.find((t) => t.id === tier)?.label ?? tier;
  const r = 100;
  const arcR = 79;
  const c = 2 * Math.PI * arcR;
  const humanLen = (human / 100) * c;

  return (
    <svg
      viewBox="-110 -110 220 220"
      width={size}
      height={size}
      role="img"
      aria-label={`${human} percent human — ${tierLabel}`}
    >
      <defs>
        <path
          id="seal-text-arc"
          d={`M 0 ${-r + 11} A ${r - 11} ${r - 11} 0 1 1 -0.01 ${-r + 11}`}
          fill="none"
        />
      </defs>

      {/* Serrated outer edge */}
      <circle
        r={r}
        fill="none"
        stroke="var(--ink)"
        strokeWidth="5"
        strokeDasharray="2.5 3.78"
        opacity="0.85"
      />
      <circle r={r - 5.5} fill="var(--paper-raised)" stroke="var(--ink)" strokeWidth="1.2" />

      {/* Rotating circumferential text */}
      <g className={spin ? "spin-slow" : undefined}>
        <text
          fontSize="10.2"
          letterSpacing="2.6"
          fill="var(--ink-soft)"
          fontFamily="var(--font-archivo)"
          fontWeight="600"
        >
          <textPath href="#seal-text-arc" startOffset="0">
            HUMAN SHARE · CERTIFIED PROVENANCE · HUMAN SHARE · CERTIFIED PROVENANCE ·
          </textPath>
        </text>
      </g>

      <circle r={arcR + 7.5} fill="none" stroke="var(--line-strong)" strokeWidth="0.8" />

      {/* Split ring: machine underlay, human overlay from 12 o'clock */}
      <circle r={arcR} fill="none" stroke="var(--machine)" strokeWidth="7" opacity="0.92" />
      <circle
        r={arcR}
        fill="none"
        stroke="var(--human)"
        strokeWidth="7"
        strokeDasharray={`${humanLen} ${c - humanLen}`}
        transform="rotate(-90)"
        style={{ transition: "stroke-dasharray 0.6s cubic-bezier(0.22,1,0.36,1)" }}
      />

      <circle r={arcR - 7.5} fill="none" stroke="var(--line-strong)" strokeWidth="0.8" />

      {/* Center figures */}
      <text
        y="8"
        textAnchor="middle"
        fontSize="58"
        fontFamily="var(--font-fraunces)"
        fontWeight="560"
        fill="var(--ink)"
      >
        {human}
        <tspan fontSize="26" dy="-22" dx="1">
          %
        </tspan>
      </text>
      <text
        y="30"
        textAnchor="middle"
        fontSize="10.5"
        letterSpacing="3.4"
        fontWeight="600"
        fontFamily="var(--font-archivo)"
        fill="var(--ink-soft)"
      >
        HUMAN
      </text>
      <line x1="-26" y1="40" x2="26" y2="40" stroke="var(--line-strong)" strokeWidth="0.8" />
      <text
        y="56"
        textAnchor="middle"
        fontSize="12.5"
        fontFamily="var(--font-fraunces)"
        fontStyle="italic"
        fill="var(--human)"
      >
        {tierLabel}
      </text>
    </svg>
  );
}
