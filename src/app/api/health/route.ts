export function GET() {
  return Response.json({
    status: "ok",
    service: "nivrtti",
    dataset: "synthetic-v1",
  });
}
