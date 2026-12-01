import { expect, test } from "@playwright/test";
import { exampleCsv } from "../../src/data/import";

test("officer traces a signal, consults contextual assistant, reviews echo, geography, ledger and audit", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Prevention briefing", exact: true }),
  ).toBeVisible();

  // Review evidence & Grievance DNA
  await page.getByRole("button", { name: "Review evidence" }).click();
  await expect(
    page.getByRole("heading", { name: "Supporting evidence" }),
  ).toBeVisible();
  await expect(page.getByText("Grievance DNA signature")).toBeVisible();

  // Consult assistant & test contextual question action
  await page.getByRole("button", { name: "Consult assistant" }).click();
  await expect(page.getByRole("status")).toContainText(
    /taxonomy-v2|Validated against|unconfigured/,
  );
  await page
    .getByRole("button", { name: "Why is this issue recurring?" })
    .click();
  await expect(page.getByRole("status")).toContainText(/REQ-/);

  // Record officer review & track intervention
  await page.getByRole("button", { name: "Record officer review" }).click();
  await page.getByLabel("Review decision").selectOption("Revised");
  await page
    .getByLabel("Revised intervention")
    .selectOption("Field inspection first");
  await page.getByLabel("Intervention status").selectOption("Closed");
  await page.getByLabel("Effective date in pilot").fill("2026-11-18");
  await page
    .getByLabel(/Follow-up observation/)
    .fill("Verified valve pressure reading at ward junction.");
  await page.getByRole("button", { name: "Save review" }).click();
  await expect(page.getByRole("status")).toHaveText("Officer review saved.");
  await expect(page.getByText(/echoes in the seven days before/)).toBeVisible();
  await expect(page.getByText(/Revision history/)).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("Review decision")).toHaveValue("Revised");

  // Inspect Geographic intelligence & interactive district selection
  await page.getByRole("link", { name: "Geographic intelligence" }).click();
  await expect(
    page.getByRole("heading", { name: "Geographic intelligence", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: /^Bhopal:/ }).click();
  await expect(
    page.getByRole("button", { name: "Scope workspace to Bhopal" }),
  ).toBeVisible();

  // Inspect Resolution Echo workflow
  await page.getByRole("link", { name: "Resolution Echo" }).click();
  await expect(
    page.getByRole("heading", { name: "Closure-to-recurrence timeline" }),
  ).toBeVisible();
  await expect(
    page.getByLabel("Resolution Echo prevention sequence"),
  ).toBeVisible();

  // Inspect Impact and trust + before/after + audit table + clear
  await page.getByRole("link", { name: "Impact and trust" }).click();
  await expect(page.getByText("1 closed / 1 actionable")).toBeVisible();
  await expect(page.getByText("Model & privacy audit trail")).toBeVisible();
  await expect(page.getByText("REQ-").first()).toBeVisible();

  await page.getByRole("button", { name: "Clear review decisions" }).click();
  await page.getByRole("button", { name: "Confirm clear" }).click();
  await expect(page.getByText("0 closed / 0 actionable")).toBeVisible();
  expect(errors).toEqual([]);
});

test("local CSV and consented fictional voice demo stay isolated from LLM analysis", async ({
  page,
}) => {
  const analysisRequests: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/analysis")) analysisRequests.push(r.url());
  });

  // Mock /api/transcribe deterministically for fictional demo audio check
  await page.route("**/api/transcribe", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        text: "Low water pressure near market square contact [number removed]",
        redacted: true,
        provider: "Groq",
        model: "whisper-large-v3-turbo",
        language: "auto",
        disclaimer: "Fictional demo transcription.",
      }),
    });
  });

  await page.goto("/#explorer");

  // Consented voice demo workflow
  await page.getByRole("button", { name: "Voice demo" }).click();
  const audioInput = page.locator('input[type="file"]');
  await expect(audioInput).toBeDisabled();

  await page
    .getByLabel(/explicitly consent to sending it to Groq/)
    .check();
  await expect(audioInput).toBeEnabled();

  const wavHeader = Buffer.alloc(64);
  wavHeader.write("RIFF", 0);
  wavHeader.write("WAVE", 8);
  await audioInput.setInputFiles({
    name: "sample.wav",
    mimeType: "audio/wav",
    buffer: wavHeader,
  });

  await expect(
    page.getByLabel(/Reviewed transcript/),
  ).toHaveValue(/Low water pressure near market square/);
  await page
    .getByRole("button", { name: "Add reviewed record to local view" })
    .click();
  await expect(page.getByText("Local audio demo")).toBeVisible();

  // CSV import workflow
  await page.getByRole("button", { name: "Import CSV" }).click();
  await page.locator('input[type="file"]').setInputFiles({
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
  expect(analysisRequests).toEqual([]);
});

test("responsive layouts and core structural accessibility across viewports", async ({
  page,
}) => {
  for (const width of [390, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow, `Horizontal overflow at ${width}px`).toBe(false);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByLabel("District scope").selectOption("Dewas");
  await page.getByLabel("Trend display period").selectOption("6");
  await page.getByText("Chart data", { exact: true }).click();
  await expect(
    page.getByRole("columnheader", { name: "Week of (UTC)" }),
  ).toBeVisible();

  // Verify semantic landmarks and heading count across all 7 views
  const views = [
    "briefing",
    "explorer",
    "dna",
    "echo",
    "geography",
    "ledger",
    "trust",
  ];
  for (const v of views) {
    await page.goto(`/#${v}`);
    const check = await page.evaluate(() => ({
      h1Count: document.querySelectorAll("h1").length,
      mainCount: document.querySelectorAll("main").length,
      navCount: document.querySelectorAll("nav").length,
    }));
    expect(check).toEqual({ h1Count: 1, mainCount: 1, navCount: 1 });
  }

  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("link", { name: "Resolution Echo" }).click();
  await page
    .getByRole("combobox", { name: "Recurrence window", exact: true })
    .selectOption("7");
  await expect(
    page.getByRole("heading", { name: "Closure-to-recurrence timeline" }),
  ).toBeVisible();
});
