import type { Service } from "./model";

export type SubtypeRule = {
  id: string;
  label: string;
  markers: readonly string[];
};

export type IssueDefinition = {
  key: string;
  service: Service;
  title: string;
  responsibleRole: string;
  terms: readonly string[];
  subtypes: readonly SubtypeRule[];
  hypothesis: string;
  verify: string;
  action: string;
};

export const issues: readonly IssueDefinition[] = [
  {
    key: "pressure",
    service: "Water supply",
    title: "Low water pressure",
    responsibleRole: "Assistant Engineer, Urban Water Distribution",
    terms: [
      "low water pressure",
      "weak flow",
      "slow tap",
      "low pressure",
      "trickle in tap",
      "दबाव कम",
      "कम दबाव",
      "पानी धीमा",
      "पानी कम आ",
      "paani dheere",
      "pressure kam",
      "pani kam",
      "paani kam",
    ],
    subtypes: [
      {
        id: "pressure-supply-cycle",
        label: "Low tail-end supply pressure",
        markers: [
          "morning",
          "evening",
          "supply",
          "pressure",
          "weak flow",
          "slow tap",
          "दबाव",
          "धीमा",
          "सुबह",
          "subah",
        ],
      },
      {
        id: "pressure-handpump",
        label: "Handpump or borewell yield drop",
        markers: ["handpump", "borewell", "हैंडपंप", "बोरवेल"],
      },
      {
        id: "pressure-tank-valve",
        label: "Overhead tank or valve scheduling fault",
        markers: ["overhead tank", "valve", "टंकी", "वाल्व", "tank"],
      },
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
    responsibleRole: "Maintenance Supervisor, Water Pipeline Unit",
    terms: [
      "water leak",
      "pipe leak",
      "burst pipe",
      "leaking pipe",
      "broken water line",
      "पाइप लीक",
      "पाइप फट",
      "रिसाव",
      "पाइपलाइन टूट",
      "pipe phat",
      "pipe leakage",
      "paani beh",
      "pani leak",
    ],
    subtypes: [
      {
        id: "leak-main-joint",
        label: "Distribution joint or main leakage",
        markers: [
          "pipe",
          "joint",
          "burst",
          "main",
          "पाइप",
          "रिसाव",
          "फट",
          "phat",
          "leakage",
        ],
      },
      {
        id: "leak-valve-chamber",
        label: "Valve chamber seepage",
        markers: ["valve", "chamber", "meter", "वाल्व", "मीटर"],
      },
    ],
    hypothesis: "A recurrent joint leak may be surviving temporary repairs.",
    verify: "Check repair locations and joint inspection records.",
    action: "Schedule a joint inspection and post-repair pressure check.",
  },
  {
    key: "waste",
    service: "Sanitation",
    title: "Missed waste collection",
    responsibleRole: "Sanitary Inspector, Solid Waste Circle",
    terms: [
      "waste collection",
      "missed pickup",
      "garbage pile",
      "garbage not collected",
      "trash uncollected",
      "कचरा",
      "कूड़ा",
      "सफाई वाहन",
      "kachra",
      "kooda",
      "kuda",
    ],
    subtypes: [
      {
        id: "waste-route-skip",
        label: "Door-to-door collection vehicle skip",
        markers: [
          "vehicle",
          "round",
          "missed",
          "pickup",
          "गाड़ी",
          "वाहन",
          "gaadi",
          "nahi aayi",
        ],
      },
      {
        id: "waste-bin-overflow",
        label: "Community bin or secondary point overflow",
        markers: ["pile", "bin", "dump", "ढेर", "कचरा घर", "overflow"],
      },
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
    responsibleRole: "Drainage & Desilting Officer, Municipal Sanitation",
    terms: [
      "blocked drain",
      "drain overflow",
      "choked drain",
      "sewer overflow",
      "नाली",
      "नाला",
      "जलभराव",
      "nali",
      "naali",
      "naala",
    ],
    subtypes: [
      {
        id: "drain-surface-choke",
        label: "Lane drain blockage or silt accumulation",
        markers: [
          "drain",
          "blocked",
          "spilling",
          "lane",
          "नाली",
          "नाला",
          "nali",
          "naali",
          "सड़क पर",
        ],
      },
      {
        id: "drain-manhole-sewer",
        label: "Sewer manhole backflow",
        markers: ["manhole", "sewer", "gutter", "मेनहोल", "सीवर"],
      },
    ],
    hypothesis:
      "A shared outlet may remain obstructed after surface clearance.",
    verify: "Inspect downstream outlets and desilting logs.",
    action: "Clear the connected outlet and inspect it after the next rain.",
  },
  {
    key: "power",
    service: "Electricity",
    title: "Power interruptions",
    responsibleRole: "Feeder Operations Engineer, Power Distribution",
    terms: [
      "power cut",
      "power outage",
      "electricity outage",
      "blackout",
      "transformer",
      "voltage outage",
      "voltage fluctuation",
      "streetlight",
      "street light",
      "बिजली कट",
      "बत्ती गुल",
      "बिजली नहीं",
      "बिजली गुल",
      "ट्रांसफार्मर",
      "स्ट्रीट लाइट",
      "bijli band",
      "bijli kat",
      "bijli nahi",
      "light gayi",
    ],
    subtypes: [
      {
        id: "power-feeder-cut",
        label: "Feeder trip or scheduled outage",
        markers: [
          "power cut",
          "outage",
          "supply",
          "evening",
          "feeder",
          "बिजली कट",
          "बत्ती गुल",
          "bijli band",
          "bijli kat",
        ],
      },
      {
        id: "power-transformer-fault",
        label: "Distribution transformer or phase fault",
        markers: [
          "transformer",
          "voltage",
          "spark",
          "ट्रांसफार्मर",
          "वोल्टेज",
          "डीपी",
        ],
      },
      {
        id: "power-streetlight",
        label: "Public streetlight circuit outage",
        markers: ["streetlight", "street light", "pole light", "स्ट्रीट लाइट"],
      },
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
    responsibleRole: "Sub-Divisional Officer, Public Works",
    terms: [
      "pothole",
      "road damage",
      "broken road",
      "damaged road",
      "गड्ढ",
      "सड़क टूट",
      "सड़क खराब",
      "gaddha",
      "gaddhe",
      "sadak tut",
      "sadak kharab",
    ],
    subtypes: [
      {
        id: "road-pothole-patch",
        label: "Pothole or failed surface patch",
        markers: ["pothole", "patch", "गड्ढ", "gaddha", "gaddhe", "tut"],
      },
      {
        id: "road-culvert-shoulder",
        label: "Culvert or road shoulder collapse",
        markers: ["culvert", "bridge", "shoulder", "पुलिया", "किनारा"],
      },
    ],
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
    responsibleRole: "District Social Security & Disbursement Officer",
    terms: [
      "pension delayed",
      "pension payment",
      "pension pending",
      "pension not received",
      "पेंशन",
      "pension ruki",
      "pension nahi",
      "pension pending",
    ],
    subtypes: [
      {
        id: "benefit-batch-disbursement",
        label: "Monthly disbursement batch delay",
        markers: [
          "payment",
          "late",
          "pending",
          "cycle",
          "माह",
          "नहीं मिली",
          "ruki",
          "nahi mili",
        ],
      },
      {
        id: "benefit-ekyc-hold",
        label: "Beneficiary KYC or bank verification hold",
        markers: ["kyc", "aadhaar", "account", "bank", "केवाईसी", "खाता"],
      },
    ],
    hypothesis:
      "A batch reconciliation delay may be affecting scheduled disbursements.",
    verify:
      "Compare aggregate release and reconciliation dates for the payment cycle.",
    action:
      "Review pending batches and check clearance in the following cycle.",
  },
] as const;

type ConceptRule = {
  concept: string;
  markers: readonly string[];
};

const CONCEPT_RULES: readonly ConceptRule[] = [
  {
    concept: "water_pressure",
    markers: [
      "low water pressure",
      "low pressure",
      "weak flow",
      "slow tap",
      "दबाव कम",
      "कम दबाव",
      "पानी धीमा",
      "pressure kam",
      "paani dheere",
      "pani kam",
    ],
  },
  {
    concept: "pipe_leak",
    markers: [
      "pipe leak",
      "water leak",
      "burst pipe",
      "pipe leakage",
      "पाइप में रिसाव",
      "पाइप लीक",
      "पाइप फट",
      "रिसाव",
      "pipe phat",
    ],
  },
  {
    concept: "waste_missed",
    markers: [
      "waste collection",
      "missed pickup",
      "garbage pile",
      "कचरा वाहन",
      "कचरा",
      "कूड़ा",
      "kachra gaadi",
      "kachra",
      "kooda",
    ],
  },
  {
    concept: "drain_blocked",
    markers: [
      "blocked drain",
      "drain overflow",
      "choked drain",
      "नाली का पानी",
      "नाली",
      "नाला",
      "naali",
      "nali",
    ],
  },
  {
    concept: "power_outage",
    markers: [
      "power cut",
      "power outage",
      "electricity outage",
      "बिजली कट",
      "बत्ती गुल",
      "bijli band",
      "bijli kat",
    ],
  },
  {
    concept: "road_defect",
    markers: [
      "pothole",
      "road damage",
      "broken road",
      "गड्ढ",
      "सड़क टूट",
      "gaddha",
      "gaddhe",
      "sadak tut",
    ],
  },
  {
    concept: "pension_delay",
    markers: [
      "pension payment",
      "pension pending",
      "pension delayed",
      "पेंशन",
      "pension ruki",
      "pension nahi",
    ],
  },
  {
    concept: "time_morning",
    markers: ["morning", "सुबह", "subah"],
  },
  {
    concept: "time_evening",
    markers: ["evening", "शाम", "shaam"],
  },
  {
    concept: "asset_public_tap",
    markers: ["tap", "नल", "nal"],
  },
  {
    concept: "asset_main_pipe",
    markers: ["main pipe", "pipeline", "पाइप", "pipe"],
  },
  {
    concept: "asset_collection_vehicle",
    markers: ["round", "vehicle", "गाड़ी", "वाहन", "gaadi"],
  },
  {
    concept: "asset_lane_drain",
    markers: ["lane", "road", "सड़क", "sadak"],
  },
  {
    concept: "asset_feeder_supply",
    markers: ["supply", "feeder", "आपूर्ति"],
  },
  {
    concept: "asset_transformer",
    markers: ["transformer", "ट्रांसफार्मर", "voltage", "वोल्टेज"],
  },
  {
    concept: "asset_handpump",
    markers: ["handpump", "हैंडपंप", "borewell", "बोरवेल"],
  },
  {
    concept: "asset_streetlight",
    markers: ["streetlight", "street light", "स्ट्रीट लाइट"],
  },
  {
    concept: "asset_manhole",
    markers: ["manhole", "मेनहोल", "sewer", "सीवर"],
  },
  {
    concept: "cue_community_hall",
    markers: ["community hall", "सामुदायिक भवन"],
  },
  {
    concept: "cue_public_square",
    markers: ["public square", "सार्वजनिक चौक", "chowk"],
  },
  {
    concept: "cue_market",
    markers: ["market", "बाज़ार", "बाजार", "bazaar"],
  },
  {
    concept: "cue_bus_stand",
    markers: ["bus stand", "बस स्टैंड"],
  },
  {
    concept: "cue_school",
    markers: ["school", "स्कूल", "विद्यालय"],
  },
  {
    concept: "cue_hospital",
    markers: ["hospital", "clinic", "अस्पताल"],
  },
];

const ASSET_CONCEPTS = [
  "asset_public_tap",
  "asset_main_pipe",
  "asset_collection_vehicle",
  "asset_lane_drain",
  "asset_feeder_supply",
  "asset_transformer",
  "asset_handpump",
  "asset_streetlight",
  "asset_manhole",
] as const;

const LANDMARK_CONCEPTS = [
  "cue_community_hall",
  "cue_public_square",
  "cue_market",
  "cue_bus_stand",
  "cue_school",
  "cue_hospital",
] as const;

export function normalize(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesTerm(normalized: string, term: string): boolean {
  if (!normalized || !term) return false;
  if (term.includes(" ")) {
    return normalized.includes(term);
  }
  const hasLatin = /[a-z0-9]/.test(term);
  if (hasLatin) {
    return new RegExp(`(?:^|\\s)${escapeRegex(term)}(?:\\s|$)`).test(
      normalized,
    );
  }
  // Allow common Devanagari inflection suffixes (e.g. गड्ढ -> गड्ढा/गड्ढे)
  return new RegExp(`(?:^|\\s)${escapeRegex(term)}`, "u").test(normalized);
}

export function extractConcepts(normalized: string): string[] {
  const matched: string[] = [];
  for (const rule of CONCEPT_RULES) {
    if (rule.markers.some((marker) => matchesTerm(normalized, marker))) {
      matched.push(rule.concept);
    }
  }
  return matched;
}

export type ClassificationConfidence = "High" | "Medium" | "Low";

export type Classification = {
  issue: IssueDefinition;
  subtypeId: string;
  subtypeLabel: string;
  confidence: ClassificationConfidence;
  matchedTerms: string[];
  concepts: string[];
  assets: string[];
  locationCues: string[];
  ambiguous: boolean;
};

function scoreIssue(normalized: string, issue: IssueDefinition) {
  const matchedTerms = issue.terms.filter((term) =>
    matchesTerm(normalized, term),
  );
  const score = matchedTerms.reduce(
    (sum, term) => sum + (term.includes(" ") ? 2 : 1),
    0,
  );
  return { issue, matchedTerms, score };
}

function resolveSubtype(
  normalized: string,
  issue: IssueDefinition,
): SubtypeRule {
  let best = issue.subtypes[0];
  let bestHits = 0;
  for (const subtype of issue.subtypes) {
    const hits = subtype.markers.filter((m) =>
      matchesTerm(normalized, m),
    ).length;
    if (hits > bestHits) {
      bestHits = hits;
      best = subtype;
    }
  }
  return best;
}

export function classifyDetailed(normalized: string): {
  classification?: Classification;
  concepts: string[];
  assets: string[];
  locationCues: string[];
  ambiguous: boolean;
} {
  const concepts = extractConcepts(normalized);
  const assets = concepts.filter((c) =>
    (ASSET_CONCEPTS as readonly string[]).includes(c),
  );
  const locationCues = concepts.filter((c) =>
    (LANDMARK_CONCEPTS as readonly string[]).includes(c),
  );

  const ranked = issues
    .map((issue) => scoreIssue(normalized, issue))
    .sort((a, b) => b.score - a.score);

  const top = ranked[0];
  const second = ranked[1];
  const ambiguous =
    top.score > 0 &&
    second.score > 0 &&
    (top.score === second.score ||
      (second.score >= 2 && top.issue.service !== second.issue.service));

  if (!top.score || ambiguous) {
    return {
      classification: undefined,
      concepts,
      assets,
      locationCues,
      ambiguous,
    };
  }

  const subtype = resolveSubtype(normalized, top.issue);
  const margin = top.score - second.score;
  const confidence: ClassificationConfidence =
    top.score >= 2 && margin >= 2
      ? "High"
      : top.score >= 2 || margin >= 1
        ? "Medium"
        : "Low";

  return {
    classification: {
      issue: top.issue,
      subtypeId: subtype.id,
      subtypeLabel: subtype.label,
      confidence,
      matchedTerms: top.matchedTerms,
      concepts,
      assets,
      locationCues,
      ambiguous: false,
    },
    concepts,
    assets,
    locationCues,
    ambiguous: false,
  };
}

export function classify(normalized: string): IssueDefinition | undefined {
  return classifyDetailed(normalized).classification?.issue;
}
