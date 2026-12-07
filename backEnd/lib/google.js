import crypto from 'node:crypto';

// Sign in with Google: OAuth 2.0 authorization code flow with PKCE (RFC 7636) and OpenID Connect.
// Env: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI (must match the URI registered
// in Google Cloud Console exactly).
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];

export const googleConfigured = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
const redirectUri = () =>
    process.env.GOOGLE_REDIRECT_URI || 'http://localhost:4000/api/v1/auth/google/callback';

// state protects against CSRF on the callback; the verifier binds the code to this browser (PKCE).
export function newAuthRequest() {
    const state = crypto.randomBytes(32).toString('base64url');
    const verifier = crypto.randomBytes(32).toString('base64url');
    const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
    const url = new URL(AUTH_URL);
    url.search = new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID,
        redirect_uri: redirectUri(),
        response_type: 'code',
        scope: 'openid email profile',
        state,
        code_challenge: challenge,
        code_challenge_method: 'S256',
        prompt: 'select_account',
    }).toString();
    return { url: url.toString(), state, verifier };
}

// Exchanges the authorization code for tokens and returns the ID token's claims.
// The ID token comes straight from Google's token endpoint over TLS, authenticated with our client
// secret, so per OpenID Connect Core 3.1.3.7 the TLS connection stands in for the signature check;
// the issuer, audience and expiry are still checked here.
export async function exchangeCode(code, verifier) {
    const res = await fetch(TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
            code,
            code_verifier: verifier,
            client_id: process.env.GOOGLE_CLIENT_ID,
            client_secret: process.env.GOOGLE_CLIENT_SECRET,
            redirect_uri: redirectUri(),
            grant_type: 'authorization_code',
        }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || typeof data?.id_token !== 'string') {
        throw new Error(`Google token exchange failed: ${data?.error ?? res.status}`);
    }

    const payload = data.id_token.split('.')[1];
    const claims = JSON.parse(Buffer.from(payload ?? '', 'base64url').toString('utf8'));
    if (!ISSUERS.includes(claims.iss)) throw new Error('Google ID token: wrong issuer');
    if (claims.aud !== process.env.GOOGLE_CLIENT_ID) throw new Error('Google ID token: wrong audience');
    if (typeof claims.exp !== 'number' || claims.exp * 1000 < Date.now()) throw new Error('Google ID token: expired');
    if (typeof claims.sub !== 'string' || !claims.sub) throw new Error('Google ID token: no subject');
    return claims;   // sub, email, email_verified, name, ...
}
