import type { Service } from "../domain/model";
// Authored separately from the generator. Only the Trust view and evaluation tests consume labels.
export const holdout: ReadonlyArray<readonly [string, Service]> = [
  ["Pipe phat gaya after yesterday's repair", "Water supply"],
  ["नल पर कम दबाव फिर से है", "Water supply"],
  ["Weak flow at midday across the square", "Water supply"],
  ["Tap runs dry every noon", "Water supply"],
  ["Kooda teen din se pada hai", "Sanitation"],
  ["नाला बंद होने से पानी भर गया", "Sanitation"],
  ["Missed pickup on two scheduled rounds", "Sanitation"],
  ["Bijli kat gayi for the second evening", "Electricity"],
  ["आज दोबारा बत्ती गुल हुई", "Electricity"],
  ["Power outage during school hours", "Electricity"],
  ["Sadak tut gayi near the crossing", "Roads"],
  ["गड्ढे बढ़ रहे हैं", "Roads"],
  ["Road damage after last week's rain", "Roads"],
  ["Pension ruki for a second cycle", "Social welfare"],
  ["पेंशन का भुगतान अटका", "Social welfare"],
  ["Pension pending since the last cycle", "Social welfare"],
  ["Where can I find a form?", "Unmapped"],
  ["कार्यालय का समय बताएं", "Unmapped"],
  ["Office kab khulega?", "Unmapped"],
];
