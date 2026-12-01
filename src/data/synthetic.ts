import {
  DAY,
  DEPARTMENTS,
  DISTRICTS,
  LANGUAGES,
  LOCALITIES,
  iso,
  type Report,
} from "../domain/model";
// A fixed twelve-week observation period keeps the public brief reproducible.
export const START = Date.UTC(2026, 8, 7);
export const END = START + 84 * DAY - 1;
const scenarios = [
  [
    "The morning tap has low water pressure",
    "सुबह नल में पानी का दबाव कम है",
    "Subah supply ka pressure kam hai",
  ],
  [
    "A pipe leak is flooding the roadside",
    "सार्वजनिक पाइप में रिसाव है",
    "Main pipe leakage se sadak geeli hai",
  ],
  [
    "Waste collection missed our round",
    "कचरा वाहन आज भी नहीं आया",
    "Aaj phir kachra gaadi nahi aayi",
  ],
  [
    "The blocked drain is spilling into the lane",
    "नाली का पानी सड़क पर बह रहा है",
    "Naali ka paani sadak par aa raha hai",
  ],
  [
    "A power cut interrupted the evening supply",
    "शाम को बिजली कट गई",
    "Shaam ko bijli band ho gayi",
  ],
  [
    "A pothole has opened along the main road",
    "मुख्य सड़क पर गड्ढा बन गया है",
    "Main road par gaddha ban gaya hai",
  ],
  [
    "The monthly pension payment is late",
    "इस माह पेंशन नहीं मिली",
    "Is mahine pension nahi mili",
  ],
  [
    "Please share the service desk opening hours",
    "सहायता केंद्र कब खुलता है",
    "Help desk kab khulta hai",
  ],
];
const contexts = [
  [
    "near the community hall",
    "at the public square",
    "beside the market",
    "near the bus stand",
  ],
  ["सामुदायिक भवन के पास", "सार्वजनिक चौक पर", "बाज़ार के पास", "बस स्टैंड के पास"],
  [
    "community hall ke paas",
    "chowk par",
    "bazaar ke paas",
    "bus stand ke paas",
  ],
];
const dept = [0, 0, 1, 1, 2, 3, 4, 4];
export function synthetic(seed = 181): Report[] {
  let state = seed >>> 0;
  const rand = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const draw = (n: number) => Math.floor(rand() * n);
  const result: Report[] = [];
  for (let i = 0; i < 384; i++) {
    const id = "NV-" + String(1001 + i);
    if (i > 0 && i % 16 === 0) {
      const prior = result[i - 1];
      result.push({
        ...prior,
        id,
        createdAt: iso(Date.parse(prior.createdAt) + 60_000),
        text:
          prior.text +
          (i % 32
            ? ""
            : { English: " again", Hindi: " पुनः", Hinglish: " phir" }[
                prior.language
              ]),
      });
      continue;
    }
    const spike = i >= 366;
    const week = spike ? 11 : draw(12);
    const district = spike ? 0 : draw(5);
    const issue = spike
      ? 0
      : rand() < 0.48
        ? [0, 2, 4, 5, 6][district]
        : draw(8);
    const zone = spike || rand() < 0.65 ? 1 : draw(5);
    const language = draw(3);
    const time =
      START +
      (week * 7 + draw(7)) * DAY +
      (7 + draw(14)) * 3_600_000 +
      draw(60) * 60_000;
    const closed = time + (1 + draw(4)) * DAY;
    const status =
      closed > END || rand() < 0.29
        ? "Open"
        : rand() < 0.15
          ? "Reopened"
          : "Resolved";
    result.push({
      id,
      text: scenarios[issue][language] + " · " + contexts[language][draw(4)],
      district: DISTRICTS[district],
      locality: LOCALITIES[zone],
      language: LANGUAGES[language],
      department: DEPARTMENTS[dept[issue]],
      status,
      createdAt: iso(time),
      resolvedAt: status === "Open" ? null : iso(closed),
    });
  }
  return result.sort(
    (a, b) =>
      a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
  );
}
