import { canonicalize } from "./canonical";
import { computeSealedScore } from "./score";
import type {
  CertificatePayload,
  Manifest,
  SignatureAlg,
  VerifyResult,
} from "./types";

const TOKEN_PREFIX = "PRV1";

/* ---------------------------------------------------------------- *
 * Encoding helpers (browser + Node safe — no Buffer)
 * ---------------------------------------------------------------- */

function bytesToB64url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64urlToBytes(s: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]+$/.test(s)) throw new Error("invalid base64url");
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/");
  const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const utf8 = {
  encode: (s: string) => new TextEncoder().encode(s),
  decode: (b: Uint8Array) => new TextDecoder().decode(b),
};

/** base64url SHA-256 of UTF-8 content. */
export async function hashContent(content: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", utf8.encode(content) as BufferSource);
  return bytesToB64url(new Uint8Array(digest));
}

/* ---------------------------------------------------------------- *
 * Keys — Ed25519 preferred, ECDSA P-256 fallback for older browsers
 * ---------------------------------------------------------------- */

export interface SigningKeypair {
  alg: SignatureAlg;
  privateKey: CryptoKey;
  /** base64url-encoded public key (raw for Ed25519, spki for ES256). */
  publicKey: string;
}

const ES256_PARAMS: EcdsaParams & EcKeyImportParams = {
  name: "ECDSA",
  namedCurve: "P-256",
  hash: "SHA-256",
};

export async function createSigningKeypair(): Promise<SigningKeypair> {
  try {
    const pair = (await crypto.subtle.generateKey("Ed25519", true, [
      "sign",
      "verify",
    ])) as CryptoKeyPair;
    const raw = await crypto.subtle.exportKey("raw", pair.publicKey);
    return {
      alg: "Ed25519",
      privateKey: pair.privateKey,
      publicKey: bytesToB64url(new Uint8Array(raw)),
    };
  } catch {
    const pair = await crypto.subtle.generateKey(ES256_PARAMS, true, [
      "sign",
      "verify",
    ]);
    const spki = await crypto.subtle.exportKey("spki", pair.publicKey);
    return {
      alg: "ES256",
      privateKey: pair.privateKey,
      publicKey: bytesToB64url(new Uint8Array(spki)),
    };
  }
}

/** Export a private key so the Studio can persist it (e.g. localStorage). */
export async function exportPrivateKey(key: CryptoKey): Promise<string> {
  const pkcs8 = await crypto.subtle.exportKey("pkcs8", key);
  return bytesToB64url(new Uint8Array(pkcs8));
}

export async function importKeypair(
  alg: SignatureAlg,
  privateKeyB64: string,
  publicKeyB64: string,
): Promise<SigningKeypair> {
  const privateKey = await crypto.subtle.importKey(
    "pkcs8",
    b64urlToBytes(privateKeyB64) as BufferSource,
    alg === "Ed25519" ? "Ed25519" : ES256_PARAMS,
    true,
    ["sign"],
  );
  return { alg, privateKey, publicKey: publicKeyB64 };
}

async function importPublicKey(
  alg: SignatureAlg,
  publicKeyB64: string,
): Promise<CryptoKey> {
  const bytes = b64urlToBytes(publicKeyB64) as BufferSource;
  return alg === "Ed25519"
    ? crypto.subtle.importKey("raw", bytes, "Ed25519", true, ["verify"])
    : crypto.subtle.importKey("spki", bytes, ES256_PARAMS, true, ["verify"]);
}

/** Human-readable key fingerprint: first 16 hex chars of SHA-256, grouped. */
export async function fingerprintKey(publicKeyB64: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    b64urlToBytes(publicKeyB64) as BufferSource,
  );
  const hex = [...new Uint8Array(digest).slice(0, 8)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
  return hex.match(/.{4}/g)!.join("-");
}

/* ---------------------------------------------------------------- *
 * Issue & verify
 * ---------------------------------------------------------------- */

export async function issueCertificate(
  manifest: Manifest,
  keys: SigningKeypair,
  issuedAt: string = new Date().toISOString(),
): Promise<string> {
  const payload: CertificatePayload = {
    manifest,
    score: computeSealedScore(manifest.phases, manifest.evidence),
    issued: { at: issuedAt, alg: keys.alg, publicKey: keys.publicKey },
  };
  const payloadBytes = utf8.encode(canonicalize(payload));
  const signature = await crypto.subtle.sign(
    keys.alg === "Ed25519" ? "Ed25519" : ES256_PARAMS,
    keys.privateKey,
    payloadBytes as BufferSource,
  );
  return [
    TOKEN_PREFIX,
    bytesToB64url(payloadBytes),
    bytesToB64url(new Uint8Array(signature)),
  ].join(".");
}

/** Decode without verifying. Returns null on any structural problem. */
export function decodeToken(
  token: string,
): { payload: CertificatePayload; payloadB64: string; signatureB64: string } | null {
  const parts = token.trim().split(".");
  if (parts.length !== 3 || parts[0] !== TOKEN_PREFIX) return null;
  try {
    const payload = JSON.parse(
      utf8.decode(b64urlToBytes(parts[1])),
    ) as CertificatePayload;
    if (payload?.manifest?.version !== 1) return null;
    if (!payload.issued?.publicKey || !payload.score || !payload.manifest.phases)
      return null;
    return { payload, payloadB64: parts[1], signatureB64: parts[2] };
  } catch {
    return null;
  }
}

export async function verifyCertificate(
  token: string,
  content?: string,
): Promise<VerifyResult> {
  const trimmed = token.trim();
  const prefix = trimmed.split(".")[0];
  if (prefix?.startsWith("PRV") && prefix !== TOKEN_PREFIX) {
    return {
      ok: false,
      reason: "unsupported-version",
      detail: `This certificate uses format "${prefix}", which this verifier does not support.`,
    };
  }

  const decoded = decodeToken(trimmed);
  if (!decoded) {
    return {
      ok: false,
      reason: "malformed",
      detail:
        "This is not a readable Provenance certificate. Check that the full token was copied.",
    };
  }
  const { payload, payloadB64, signatureB64 } = decoded;

  // 1. Signature over the exact payload bytes.
  let signatureValid = false;
  try {
    const key = await importPublicKey(payload.issued.alg, payload.issued.publicKey);
    signatureValid = await crypto.subtle.verify(
      payload.issued.alg === "Ed25519" ? "Ed25519" : ES256_PARAMS,
      key,
      b64urlToBytes(signatureB64) as BufferSource,
      b64urlToBytes(payloadB64) as BufferSource,
    );
  } catch {
    signatureValid = false;
  }
  if (!signatureValid) {
    return {
      ok: false,
      reason: "bad-signature",
      detail:
        "The signature does not match the certificate contents. The record was altered after it was sealed, or it was not sealed by the key it claims.",
    };
  }

  // Certificates sealed before coverage/grades lack the newer score fields;
  // give them an honest "old format" answer instead of "forged".
  if (
    typeof payload.score.declaredHuman !== "number" ||
    typeof payload.score.coverageRatio !== "number" ||
    !payload.score.grade
  ) {
    return {
      ok: false,
      reason: "unsupported-version",
      detail:
        "This certificate was sealed by an earlier pre-release format without coverage accounting. Ask the sender to re-seal the work.",
    };
  }

  // 2. The sealed score must equal what the manifest actually computes —
  //    a signer can't claim a higher human share, a better coverage ratio,
  //    or a stronger grade than its own declarations and evidence support.
  let recomputed;
  try {
    recomputed = computeSealedScore(payload.manifest.phases, payload.manifest.evidence);
  } catch {
    return {
      ok: false,
      reason: "score-mismatch",
      detail: "The certificate's phase declarations are invalid.",
    };
  }
  if (
    recomputed.human !== payload.score.human ||
    recomputed.ai !== payload.score.ai ||
    recomputed.tier !== payload.score.tier ||
    recomputed.declaredHuman !== payload.score.declaredHuman ||
    recomputed.coverageRatio !== payload.score.coverageRatio ||
    recomputed.grade !== payload.score.grade
  ) {
    return {
      ok: false,
      reason: "score-mismatch",
      detail:
        "The sealed score does not match the sealed declarations and evidence. The score or grade was inflated.",
    };
  }

  // 3. Optional content binding.
  if (content !== undefined) {
    const hash = await hashContent(content);
    if (hash !== payload.manifest.work.contentHash) {
      return {
        ok: false,
        reason: "content-mismatch",
        detail:
          "The supplied content is not the content this certificate was sealed over.",
      };
    }
  }

  return {
    ok: true,
    payload,
    keyFingerprint: await fingerprintKey(payload.issued.publicKey),
  };
}
