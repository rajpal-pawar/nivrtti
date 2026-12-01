export function verifySameOrigin(req: Request): Response | null {
  const origin = req.headers.get("origin");
  if (!origin) return null;
  try {
    const caller = new URL(origin);
    if (
      !["https:", "http:"].includes(caller.protocol) ||
      (caller.origin !== new URL(req.url).origin &&
        caller.host !== req.headers.get("host"))
    ) {
      return Response.json(
        { error: "Cross-origin request" },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
    }
    return null;
  } catch {
    return Response.json(
      { error: "Invalid origin" },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export function jsonError(status: number, error: string): Response {
  return Response.json(
    { error },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}
