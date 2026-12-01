import { expect, test } from "@playwright/test";
import { exampleCsv } from "../../src/data/import";
test("officer traces a signal, reviews evidence and monitors a saved intervention", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Prevention briefing", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Review evidence" }).click();
  await expect(
    page.getByRole("heading", { name: "Supporting evidence" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Consult assistant" }).click();
  await expect(page.getByRole("status")).toContainText(
    /taxonomy-v1|Validated against/,
  );
  await page.getByRole("button", { name: "Record officer review" }).click();
  await page.getByLabel("Review decision").selectOption("Revised");
  await page
    .getByLabel("Revised intervention")
    .selectOption("Field inspection first");
  await page.getByLabel("Intervention status").selectOption("Closed");
  await page.getByLabel("Effective date in pilot").fill("2026-11-18");
  await page.getByRole("button", { name: "Save review" }).click();
  await expect(page.getByRole("status")).toHaveText("Officer review saved.");
  await expect(page.getByText(/echoes in the seven days before/)).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Review decision")).toHaveValue("Revised");
  await page.getByRole("link", { name: "Impact and trust" }).click();
  await expect(page.getByText("1 closed / 1 actionable")).toBeVisible();
  await page.getByRole("button", { name: "Clear review decisions" }).click();
  await page.getByRole("button", { name: "Confirm clear" }).click();
  await expect(page.getByText("0 closed / 0 actionable")).toBeVisible();
  expect(errors).toEqual([]);
});
test("local imports are redacted, isolated from Gemini and cleared by reload", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/analysis")) requests.push(r.url());
  });
  await page.goto("/#explorer");
  await page.getByRole("button", { name: "Import CSV" }).click();
  await page
    .locator('input[type="file"]')
    .setInputFiles({
      name: "fixture.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        exampleCsv().replace("at the public tap", "at test@example.org"),
      ),
    });
  await expect(page.getByText("Local CSV", { exact: true })).toBeVisible();
  await expect(
    page.getByText(/Low water pressure at \[email removed\]/),
  ).toBeVisible();
  await page.getByRole("link", { name: "Grievance DNA" }).click();
  await page.getByRole("button", { name: /Low water pressure/ }).click();
  await expect(
    page.getByRole("button", { name: "Consult assistant" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Record officer review" }).click();
  await page.getByRole("button", { name: "Save review" }).click();
  expect(
    await page.evaluate(() => JSON.stringify(sessionStorage)),
  ).not.toContain("IMP-");
  await page.reload();
  await expect(page.getByText("Synthetic demo", { exact: true })).toBeVisible();
  expect(requests).toEqual([]);
});
test("district, chart and mobile navigation remain operable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByLabel("District scope").selectOption("Dewas");
  await page.getByLabel("Trend display period").selectOption("6");
  await page.getByText("Chart data", { exact: true }).click();
  await expect(
    page.getByRole("columnheader", { name: "Week of (UTC)" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("link", { name: "Resolution Echo" }).click();
  await page
    .getByRole("combobox", { name: "Recurrence window", exact: true })
    .selectOption("7");
  await expect(
    page.getByRole("heading", { name: "Closure-to-recurrence timeline" }),
  ).toBeVisible();
});
