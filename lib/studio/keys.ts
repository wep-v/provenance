import {
  createSigningKeypair,
  exportPrivateKey,
  importKeypair,
  type SigningKeypair,
  type SignatureAlg,
} from "@/lib/provenance";

const STORAGE_KEY = "provenance.keypair.v1";

interface StoredKeypair {
  alg: SignatureAlg;
  privateKey: string;
  publicKey: string;
}

/**
 * The creator's signing identity lives in their browser — Provenance never
 * holds the key. Created on first seal, reused afterwards.
 */
export async function getOrCreateKeypair(): Promise<SigningKeypair> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const stored = JSON.parse(raw) as StoredKeypair;
      return await importKeypair(stored.alg, stored.privateKey, stored.publicKey);
    }
  } catch {
    // Corrupt or non-importable — fall through and mint a fresh identity.
  }
  const keys = await createSigningKeypair();
  const stored: StoredKeypair = {
    alg: keys.alg,
    privateKey: await exportPrivateKey(keys.privateKey),
    publicKey: keys.publicKey,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  return keys;
}
