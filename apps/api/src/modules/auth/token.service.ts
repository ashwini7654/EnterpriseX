import { createHmac, randomUUID, timingSafeEqual } from "crypto";
import { env } from "../../config/env";
import { ErpRoleKey } from "./rbac";

export interface AuthUserClaims {
  sub: string;
  email: string;
  role: ErpRoleKey;
  tenantId: string;
  branch: string;
  department: string;
  warehouses: string[];
  jti: string;
  iat: number;
  exp: number;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + "=".repeat(padLen), "base64").toString("utf8");
}

export function signJwt(
  payload: Omit<AuthUserClaims, "jti" | "iat" | "exp">,
  ttlSeconds = 3600
): { token: string; claims: AuthUserClaims } {
  const now = Math.floor(Date.now() / 1000);
  const claims: AuthUserClaims = {
    ...payload,
    jti: randomUUID(),
    iat: now,
    exp: now + ttlSeconds,
  };

  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = base64UrlEncode(JSON.stringify(claims));
  const signature = createHmac("sha256", env.JWT_SECRET)
    .update(`${header}.${body}`)
    .digest();

  return {
    token: `${header}.${body}.${base64UrlEncode(signature)}`,
    claims,
  };
}

export function verifyJwt(token: string): AuthUserClaims {
  const parts = token.split(".");
  if (parts.length !== 3) {
    throw new Error("Malformed JWT");
  }
  const [header, body, sig] = parts;
  const expectedSig = base64UrlEncode(
    createHmac("sha256", env.JWT_SECRET).update(`${header}.${body}`).digest()
  );

  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new Error("Invalid JWT signature");
  }

  const claims = JSON.parse(base64UrlDecode(body)) as AuthUserClaims;
  const now = Math.floor(Date.now() / 1000);
  if (claims.exp <= now) {
    throw new Error("JWT expired");
  }
  return claims;
}

class InMemoryTokenStore {
  private revokedJtis = new Set<string>();
  private refreshTokens = new Map<
    string,
    Omit<AuthUserClaims, "jti" | "iat" | "exp">
  >();

  revokeAccessToken(jti: string): void {
    this.revokedJtis.add(jti);
  }

  isAccessTokenRevoked(jti: string): boolean {
    return this.revokedJtis.has(jti);
  }

  issueSession(identity: Omit<AuthUserClaims, "jti" | "iat" | "exp">) {
    const { token: accessToken, claims } = signJwt(identity, 3600);
    const refreshToken = randomUUID();
    this.refreshTokens.set(refreshToken, identity);
    return {
      accessToken,
      refreshToken,
      expiresIn: 3600,
      user: claims,
    };
  }

  refreshSession(refreshToken: string) {
    const identity = this.refreshTokens.get(refreshToken);
    if (!identity) {
      return null;
    }
    this.refreshTokens.delete(refreshToken);
    return this.issueSession(identity);
  }

  logout(jti?: string, refreshToken?: string): void {
    if (jti) this.revokedJtis.add(jti);
    if (refreshToken) this.refreshTokens.delete(refreshToken);
  }
}

export const tokenStore = new InMemoryTokenStore();
