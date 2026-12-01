export function jsonError(status: number, error: string): Response {
  return Response.json(
    { error },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export function verifySameOrigin(req: Request): Response | null {
  const origin = req.headers.get("origin");
  if (!origin) return null;
  try {
    const caller = new URL(origin);
    const requestOrigin = new URL(req.url).origin;
    const host = req.headers.get("host")?.trim();
    const forwardedHost = req.headers
      .get("x-forwarded-host")
      ?.split(",")[0]
      ?.trim();
    const matchesHost =
      caller.origin === requestOrigin ||
      (Boolean(host) && caller.host === host) ||
      (Boolean(forwardedHost) && caller.host === forwardedHost);

    if (!["https:", "http:"].includes(caller.protocol) || !matchesHost) {
      return jsonError(403, "Cross-origin request");
    }
    return null;
  } catch {
    return jsonError(403, "Invalid origin");
  }
}
