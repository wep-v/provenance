import { TIERS, verifyCertificate } from "@/lib/provenance";

/**
 * GET /api/badge?c=<token> — an embeddable SVG badge for the certificate.
 * The token is verified server-side on every request; a tampered token
 * renders an INVALID badge, never a score.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("c") ?? "";
  const result = await verifyCertificate(token);

  const svg = result.ok
    ? validBadge(
        result.payload.score.human,
        result.payload.score.tier,
        result.payload.score.grade,
      )
    : invalidBadge();

  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}

const STYLE = {
  paper: "#f5f0e4",
  ink: "#1d1a13",
  inkSoft: "#5e5747",
  human: "#b03f1c",
  machine: "#36506b",
};

function validBadge(human: number, tierId: string, grade: string): string {
  const tier = TIERS.find((t) => t.id === tierId)?.label ?? tierId;
  const w = 250;
  const barX = 12;
  const barW = w - 24;
  const humanW = Math.round((human / 100) * barW);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="56" role="img" aria-label="Provenance: ${human}% human, ${tier}, attestation grade ${grade}">
  <rect width="${w}" height="56" fill="${STYLE.paper}" stroke="${STYLE.ink}" stroke-width="2"/>
  <text x="${barX}" y="20" font-family="Georgia, serif" font-size="15" font-weight="600" fill="${STYLE.ink}">${human}% human</text>
  <text x="${w - barX}" y="20" text-anchor="end" font-family="ui-monospace, monospace" font-size="9" letter-spacing="1.5" fill="${STYLE.inkSoft}">${escapeXml(tier.toUpperCase())} · ${escapeXml(grade)}</text>
  <rect x="${barX}" y="29" width="${barW}" height="8" fill="${STYLE.machine}"/>
  <rect x="${barX}" y="29" width="${humanW}" height="8" fill="${STYLE.human}"/>
  <rect x="${barX}" y="29" width="${barW}" height="8" fill="none" stroke="${STYLE.ink}" stroke-width="0.8"/>
  <text x="${barX}" y="49" font-family="ui-monospace, monospace" font-size="8" letter-spacing="1.2" fill="${STYLE.inkSoft}">PROVENANCE · SEAL VERIFIED · GRADE ${escapeXml(grade)}</text>
</svg>`;
}

function invalidBadge(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="250" height="56" role="img" aria-label="Provenance: invalid certificate">
  <rect width="250" height="56" fill="${STYLE.paper}" stroke="${STYLE.human}" stroke-width="2"/>
  <text x="12" y="24" font-family="Georgia, serif" font-size="15" font-weight="700" fill="${STYLE.human}">SEAL INVALID</text>
  <text x="12" y="42" font-family="ui-monospace, monospace" font-size="8" letter-spacing="1.2" fill="${STYLE.inkSoft}">PROVENANCE · CERTIFICATE FAILED VERIFICATION</text>
</svg>`;
}

function escapeXml(s: string): string {
  return s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
