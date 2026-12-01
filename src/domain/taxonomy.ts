import type { Service } from "./model";

type Issue = {
  key: string;
  service: Service;
  title: string;
  terms: string[];
  hypothesis: string;
  verify: string;
  action: string;
};
export const issues: Issue[] = [
  {
    key: "pressure",
    service: "Water supply",
    title: "Low water pressure",
    terms: [
      "low water pressure",
      "weak flow",
      "slow tap",
      "low pressure",
      "दबाव कम",
      "कम दबाव",
      "पानी धीमा",
      "paani dheere",
      "pressure kam",
      "pani kam",
    ],
    hypothesis:
      "Uneven distribution or a valve setting may be reducing pressure during supply hours.",
    verify: "Compare zone pressure logs with scheduled valve changes.",
    action:
      "Measure pressure at public distribution points across two supply cycles.",
  },
  {
    key: "leak",
    service: "Water supply",
    title: "Pipeline leakage",
    terms: [
      "water leak",
      "pipe leak",
      "burst pipe",
      "पाइप लीक",
      "पाइप फट",
      "रिसाव",
      "pipe phat",
      "pipe leakage",
    ],
    hypothesis: "A recurrent joint leak may be surviving temporary repairs.",
    verify: "Check repair locations and joint inspection records.",
    action: "Schedule a joint inspection and post-repair pressure check.",
  },
  {
    key: "waste",
    service: "Sanitation",
    title: "Missed waste collection",
    terms: [
      "waste collection",
      "missed pickup",
      "garbage pile",
      "कचरा",
      "कूड़ा",
      "kachra",
      "kooda",
    ],
    hypothesis:
      "A collection round may be repeatedly missing part of the zone.",
    verify:
      "Compare collection rosters with vehicle attendance for missed days.",
    action:
      "Trial a backup collection round and verify completion with a spot check.",
  },
  {
    key: "drain",
    service: "Sanitation",
    title: "Blocked drainage",
    terms: ["blocked drain", "drain overflow", "नाली", "नाला", "nali", "naali"],
    hypothesis:
      "A shared outlet may remain obstructed after surface clearance.",
    verify: "Inspect downstream outlets and desilting logs.",
    action: "Clear the connected outlet and inspect it after the next rain.",
  },
  {
    key: "power",
    service: "Electricity",
    title: "Power interruptions",
    terms: [
      "power cut",
      "power outage",
      "electricity outage",
      "बिजली कट",
      "बत्ती गुल",
      "bijli band",
      "bijli kat",
    ],
    hypothesis:
      "Repeated feeder interruptions may explain the return of outage reports.",
    verify: "Match complaint times against feeder interruption logs.",
    action: "Inspect the affected feeder and schedule load monitoring.",
  },
  {
    key: "road",
    service: "Roads",
    title: "Recurring road damage",
    terms: ["pothole", "road damage", "गड्ढ", "सड़क टूट", "gaddha", "sadak tut"],
    hypothesis:
      "Water ingress or a failing patch may be reopening road defects.",
    verify: "Review patch history and drainage conditions in the zone.",
    action:
      "Inspect patch depth and drainage before the next resurfacing round.",
  },
  {
    key: "benefit",
    service: "Social welfare",
    title: "Delayed pension payments",
    terms: [
      "pension delayed",
      "pension payment",
      "pension pending",
      "पेंशन",
      "pension ruki",
      "pension nahi",
    ],
    hypothesis:
      "A batch reconciliation delay may be affecting scheduled disbursements.",
    verify:
      "Compare aggregate release and reconciliation dates for the payment cycle.",
    action:
      "Review pending batches and check clearance in the following cycle.",
  },
];
export function normalize(text: string) {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}
export function classify(normalized: string) {
  const scores = issues
    .map((issue) => ({
      issue,
      score: issue.terms.reduce(
        (sum, term) => sum + Number(normalized.includes(term)),
        0,
      ),
    }))
    .sort((a, b) => b.score - a.score);
  return scores[0].score && scores[0].score > scores[1].score
    ? scores[0].issue
    : undefined;
}
