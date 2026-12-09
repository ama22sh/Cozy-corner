/**
 * Checks a Google ID token (from Sign in with Google in the Android app):
 * signed by Google's current keys, issued by Google, meant for our app
 * (audience = our Web OAuth client id) and not expired.
 *
 * GOOGLE_CLIENT_IDS: our Web client id (comma-separated if there are more).
 * Without it, Google sign-in answers 503.
 */
import { createRemoteJWKSet, jwtVerify } from "jose";

const GOOGLE_KEYS = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const ISSUERS = ["https://accounts.google.com", "accounts.google.com"];

export type GoogleIdentity = { sub: string; email: string | null; name: string | null };

const audiences = () =>
  (process.env.GOOGLE_CLIENT_IDS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

/** Development only: "dev-google:<id>" stands in for a real token, so the flow can be tried without a phone. */
const DEV_PREFIX = "dev-google:";
const devTokensAllowed = () => process.env.NODE_ENV !== "production";

export function googleEnabled(): boolean {
  return audiences().length > 0 || devTokensAllowed();
}

/** The person behind the token, or null if it isn't a valid token for this app. */
export async function verifyGoogleIdToken(idToken: string): Promise<GoogleIdentity | null> {
  if (devTokensAllowed() && idToken.startsWith(DEV_PREFIX)) {
    const id = idToken.slice(DEV_PREFIX.length).replace(/[^a-z0-9]/gi, "").slice(0, 40);
    return id ? { sub: `dev-${id}`, email: `${id}@gmail.test`, name: id } : null;
  }
  const aud = audiences();
  if (!aud.length) return null;
  try {
    const { payload } = await jwtVerify(idToken, GOOGLE_KEYS, { issuer: ISSUERS, audience: aud, clockTolerance: 30 });
    if (typeof payload.sub !== "string" || !payload.sub) return null;
    const email = typeof payload.email === "string" && payload.email_verified === true ? payload.email.toLowerCase() : null;
    const name = typeof payload.given_name === "string" ? payload.given_name : typeof payload.name === "string" ? payload.name : null;
    return { sub: payload.sub, email, name };
  } catch {
    return null;
  }
}
