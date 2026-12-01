import Papa from "papaparse";
import { z } from "zod";
import {
  DEPARTMENTS,
  DISTRICTS,
  LANGUAGES,
  LOCALITIES,
  STATUSES,
  DAY,
  type Report,
} from "../domain/model";
import { redact } from "../domain/privacy";
export const MAX_BYTES = 256 * 1024;
const timestamp = z.iso.datetime({ offset: true }).refine((s) => {
  const day = s.slice(0, 10);
  const date = new Date(day + "T00:00:00Z");
  return (
    Number.isFinite(+date) &&
    date.toISOString().startsWith(day) &&
    +date >= Date.UTC(2000, 0) &&
    +date < Date.UTC(2101, 0)
  );
}, "use a valid ISO timestamp between 2000 and 2100");
const schema = z
  .strictObject({
    id: z
      .string()
      .regex(
        /^(NV|IMP)-[0-9]{1,6}$/,
        "use a pseudonymous NV- or IMP- numeric ID",
      ),
    district: z.enum(DISTRICTS),
    locality: z.enum(LOCALITIES),
    language: z.enum(LANGUAGES),
    department: z.enum(DEPARTMENTS),
    text: z.string().trim().min(3).max(900).transform(redact),
    status: z.enum(STATUSES),
    createdAt: timestamp,
    resolvedAt: z.union([timestamp, z.literal("")]).transform((s) => s || null),
  })
  .superRefine((r, ctx) => {
    if (
      (r.status === "Open") !== (r.resolvedAt === null) ||
      (r.resolvedAt && Date.parse(r.resolvedAt) < Date.parse(r.createdAt))
    )
      ctx.addIssue({
        code: "custom",
        path: ["resolvedAt"],
        message:
          "open cases need an empty closure, resolved/reopened cases need a closure on or after filing",
      });
  });
export const columns = Object.keys(schema.shape);
export function importCsv(source: string): Report[] {
  if (new TextEncoder().encode(source).length > MAX_BYTES)
    throw new Error("File exceeds 256 KiB.");
  const parsed = Papa.parse<string[]>(source.replace(/^\uFEFF/, ""), {
    skipEmptyLines: "greedy",
    delimiter: ",",
  });
  if (parsed.errors.length)
    throw new Error(
      "Malformed CSV quoting. Check the row delimiters and quotation marks.",
    );
  const [header, ...rows] = parsed.data;
  if (
    header?.length !== columns.length ||
    !columns.every((key) => header.includes(key))
  )
    throw new Error("Required CSV columns: " + columns.join(", "));
  if (!rows.length || rows.length > 500)
    throw new Error("Import between 1 and 500 records.");
  const seen = new Set<string>();
  return rows.map((values, index) => {
    if (values.length !== header.length)
      throw new Error(
        "Row " + (index + 2) + " has an incorrect number of fields.",
      );
    const checked = schema.safeParse(
      Object.fromEntries(header.map((key, i) => [key, values[i]])),
    );
    if (!checked.success) {
      const error = checked.error.issues[0];
      throw new Error(
        "Row " +
          (index + 2) +
          ", " +
          error.path.join(".") +
          ": " +
          error.message,
      );
    }
    if (seen.has(checked.data.id))
      throw new Error("Duplicate report ID on row " + (index + 2) + ".");
    seen.add(checked.data.id);
    return checked.data;
  });
}
export function observation(records: Report[]) {
  const times = records.flatMap((r) => [
    Date.parse(r.createdAt),
    Date.parse(r.resolvedAt ?? r.createdAt),
  ]);
  const day = (t: number) => Math.floor(t / DAY) * DAY;
  return {
    start: day(Math.min(...times)),
    end: day(Math.max(...times)) + DAY - 1,
  };
}
export function exampleCsv() {
  return Papa.unparse(
    [
      columns,
      ...[
        [
          "IMP-1",
          "Indore",
          "Central zone",
          "English",
          "Urban water",
          "Low water pressure at the public tap",
          "Resolved",
          "2026-11-04T09:00:00Z",
          "2026-11-05T10:00:00Z",
        ],
        [
          "IMP-2",
          "Indore",
          "Central zone",
          "Hinglish",
          "Urban water",
          "Pressure kam hai at the public tap",
          "Open",
          "2026-11-08T09:00:00Z",
          "",
        ],
      ],
    ],
    { escapeFormulae: true },
  );
}
