// Internal research access only. Never publish exchange data merely because a feed works.
export function cryptoResearchEnabled(env: { VERCEL_ENV?: string; NODE_ENV?: string }) {
  return env.VERCEL_ENV === "preview" || (!env.VERCEL_ENV && env.NODE_ENV === "development");
}
export async function verifyResearchAdmin(auth: string | null, apiBase: string, request: typeof fetch = fetch): Promise<200 | 401 | 403 | 503> {
  if (!auth || !/^Bearer [A-Za-z0-9._~-]{1,8192}$/.test(auth)) return 401;
  if (!apiBase) return 503;
  try {
    const r = await request(apiBase.replace(/\/+$/, "") + "/api/v1/auth/me", {headers:{Authorization:auth,Accept:"application/json"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
    if (r.status === 401 || r.status === 403) return r.status;
    if (!r.ok) return 503;
    const body = await r.json();
    const profile = body?.profile ?? body;
    return profile?.role === "admin" && profile?.status === "active" ? 200 : 403;
  } catch { return 503; }
}
