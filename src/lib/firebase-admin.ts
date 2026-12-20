import { createVerify } from 'node:crypto';
import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

const CLOCK_SKEW_SECONDS = 5;

export interface VerifiedFirebaseToken {
  uid: string;
  sub: string;
  aud: string;
  iss: string;
  exp: number;
  iat: number;
  auth_time?: number;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
  [key: string]: unknown;
}

let cachedCerts: Record<string, string> | null = null;
let certsExpiresAtMs = 0;

function base64UrlToBuffer(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4;
  const padded = pad === 0 ? normalized : normalized + '='.repeat(4 - pad);
  return Buffer.from(padded, 'base64');
}

function decodeBase64UrlJson<T>(segment: string): T {
  const text = base64UrlToBuffer(segment).toString('utf8');
  return JSON.parse(text) as T;
}

function parseMaxAgeSeconds(cacheControl: string | null): number {
  if (!cacheControl) return 3600;
  const match = /max-age=(\d+)/i.exec(cacheControl);
  const parsed = match ? Number(match[1]) : 3600;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 3600;
}

async function fetchGooglePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && cachedCerts && now < certsExpiresAtMs) {
    return cachedCerts;
  }

  const res = await fetch(GOOGLE_CERTS_URL, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Unable to fetch Google public certificates (HTTP ${res.status}).`);
  }
  const certs = (await res.json()) as Record<string, string>;
  const maxAgeSec = parseMaxAgeSeconds(res.headers.get('cache-control'));
  cachedCerts = certs;
  certsExpiresAtMs = now + maxAgeSec * 1000;
  return certs;
}

/**
 * Cryptographically verifies a Firebase ID token against Google's X.509 public
 * certificates per https://firebase.google.com/docs/auth/admin/verify-id-tokens
 * using only Node's built-in `node:crypto` (no `jwks-rsa` / `jose` runtime issues).
 */
export function verifyFirebaseIdTokenWithCerts(
  token: string,
  certs: Record<string, string>,
  projectId: string,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): VerifiedFirebaseToken {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed token.');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerB64);
  if (header.alg !== 'RS256') {
    throw new Error('Unsupported token algorithm.');
  }
  if (!header.kid || typeof header.kid !== 'string') {
    throw new Error('Token is missing key identifier (kid).');
  }

  const certPem = certs[header.kid];
  if (!certPem) {
    const err = new Error('Unknown signing key identifier.');
    (err as { code?: string }).code = 'UNKNOWN_KID';
    throw err;
  }

  const verifier = createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signature = base64UrlToBuffer(signatureB64);
  if (!verifier.verify(certPem, signature)) {
    throw new Error('Invalid token signature.');
  }

  const payload = decodeBase64UrlJson<Record<string, unknown>>(payloadB64);
  const expectedIssuer = `https://securetoken.google.com/${projectId}`;

  if (payload['aud'] !== projectId) {
    throw new Error('Invalid token audience.');
  }
  if (payload['iss'] !== expectedIssuer) {
    throw new Error('Invalid token issuer.');
  }
  if (typeof payload['sub'] !== 'string' || payload['sub'].length === 0 || payload['sub'].length > 128) {
    throw new Error('Invalid token subject.');
  }

  const exp = payload['exp'];
  const iat = payload['iat'];
  if (typeof exp !== 'number' || !Number.isFinite(exp) || exp + CLOCK_SKEW_SECONDS <= nowSeconds) {
    throw new Error('Token has expired.');
  }
  if (typeof iat !== 'number' || !Number.isFinite(iat) || iat - CLOCK_SKEW_SECONDS > nowSeconds) {
    throw new Error('Token issued-at time is invalid.');
  }

  const authTime = payload['auth_time'];
  if (authTime !== undefined && (typeof authTime !== 'number' || authTime - CLOCK_SKEW_SECONDS > nowSeconds)) {
    throw new Error('Token auth_time is invalid.');
  }

  return {
    ...payload,
    uid: payload['sub'],
    sub: payload['sub'],
    aud: projectId,
    iss: expectedIssuer,
    exp,
    iat,
    email: typeof payload['email'] === 'string' ? payload['email'] : undefined,
    email_verified: typeof payload['email_verified'] === 'boolean' ? payload['email_verified'] : undefined,
    name: typeof payload['name'] === 'string' ? payload['name'] : undefined,
    picture: typeof payload['picture'] === 'string' ? payload['picture'] : undefined,
  };
}

export const adminAuth = {
  async verifyIdToken(token: string): Promise<VerifiedFirebaseToken> {
    const certs = await fetchGooglePublicCerts(false);
    try {
      return verifyFirebaseIdTokenWithCerts(token, certs, firebaseConfig.projectId);
    } catch (error) {
      if ((error as { code?: string })?.code === 'UNKNOWN_KID') {
        const refreshed = await fetchGooglePublicCerts(true);
        return verifyFirebaseIdTokenWithCerts(token, refreshed, firebaseConfig.projectId);
      }
      throw error;
    }
  },
};
