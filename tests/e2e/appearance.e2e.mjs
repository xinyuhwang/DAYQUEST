// Unlockable variants (§11.3): level unlocks, the toast line, the Settings dot, accents, timer skins, kept unlocks.
import { suite } from "./lib.mjs";

/** Total XP needed to reach `level` (DESIGN.md §6.1). */
const xpFor = (level) => {
  let total = 0;
  for (let l = 1; l < level; l++) total += 100 + 25 * (l - 1) + 3 * (l - 1) ** 2;
  return total;
};

await suite("appearance", async (t) => {
  const { page, check, sql, APP } = t;
  const uid = t.uid;
  const ledgerSum = () => Number(sql(`select coalesce(sum(amount),0) from public.xp_transactions where user_id='${uid()}'`));
  /** Moves the user's XP total to `total` with a ledger adjustment (unlocks are recorded when a page next loads). */
  const setXp = (total, tag) =>
    sql(`insert into public.xp_transactions (user_id, amount, source_type, source_id, reason, day)
      values ('${uid()}', ${total - ledgerSum()}, 'adjustment', 'e2e', '${tag}', current_date)`);
  const unlocks = () => sql(`select string_agg(unlock_code, ',' order by unlock_code) from public.user_unlocks where user_id='${uid()}'`);
  const variants = () => sql(`select theme_variants::text from public.profiles where id='${uid()}'`);
  const htmlAccent = (p = page) => p.evaluate(() => document.documentElement.dataset.accent ?? null);
  const dot = () => page.getByTestId("unlock-dot").count();
  const option = (name) => page.getByRole("radio", { name });

  await t.signIn();
  await page.getByText("No missions yet").waitFor();
  check("a new account has no unlocks and no dot", unlocks() === "" && (await dot()) === 0);

  // Just below level 3, then a 30 XP mission crosses it.
  setXp(xpFor(3) - 10, "e2e#1");
  await page.getByRole("button", { name: "+ Add a mission" }).click().catch(() => {});
  await page.getByLabel("Mission", { exact: true }).fill("Tidy notes");
  await page.getByRole("button", { name: "30m", exact: true }).click();
  await page.getByRole("button", { name: "Add mission" }).click();
  await page.getByText("Tidy notes").waitFor();
  await page.getByRole("checkbox", { name: /Tidy notes/ }).click();
  const toast = page.getByRole("status").filter({ hasText: "Level 3!" });
  await toast.waitFor();
  check("the level-up toast names the unlock", (await toast.innerText()).includes("Unlocked: Sunlight accent"), await toast.innerText());
  check("the toast links to Settings", (await toast.getByRole("link", { name: "Choose in Settings" }).count()) === 1);
  check("reaching level 3 records the Sunlight unlock", unlocks() === "accent:sunlight", unlocks());
  await page.getByTestId("unlock-dot").waitFor();
  check("the Settings link gets a dot", (await dot()) === 1);
  await t.shot("1-toast");

  await page.getByRole("link", { name: /^Settings/ }).first().click();
  await page.getByRole("heading", { name: "Settings" }).waitFor();
  await page.getByText("Accent color").waitFor();
  const sunCard = page.locator("label").filter({ has: option("Sunlight") });
  check("Sunlight is open and tagged New", (await option("Sunlight").isEnabled()) && (await sunCard.getByText("New").isVisible()));
  check("Ocean is locked with its level", (await option("Ocean").isDisabled()) && (await page.getByText("🔒 Level 6").isVisible()));
  check("Indigo and Ring are chosen by default", (await option("Indigo").isChecked()) && (await option("Ring").isChecked()));
  await t.shot("2-settings");

  await sunCard.click();
  await page.waitForFunction(() => document.documentElement.dataset.accent === "sunlight");
  await page.waitForFunction(() => document.cookie.includes("dq-accent=sunlight"));
  for (let i = 0; i < 20 && !variants().includes("sunlight"); i++) await page.waitForTimeout(250);
  check("choosing Sunlight saves it and recolors the page", variants().includes('"accent": "sunlight"'), variants());
  const accentColor = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim());
  check("the accent token changes", accentColor === "#e8c869", accentColor);
  const ink = await page.evaluate(() => getComputedStyle(document.querySelector("a[href='/']")).color);
  check("accent text uses the deeper gold", ink === "rgb(134, 101, 20)", ink);

  // Reload: the head script sets the accent before React runs.
  await page.goto(`${APP}/settings`, { waitUntil: "commit" });
  await page.waitForLoadState("domcontentloaded");
  check("after a reload the accent is set before hydration", (await htmlAccent()) === "sunlight");
  await page.getByText("Accent color").waitFor();
  check("New tags are gone on the next visit", (await page.locator("label").filter({ has: option("Sunlight") }).getByText("New").count()) === 0);
  await page.goto(APP);
  await page.getByRole("heading", { name: "Today's missions", exact: true }).waitFor();
  check("visiting Settings clears the dot", (await dot()) === 0);

  // Jump to level 8: a timer skin, Ocean and the flip clock open up on the next load.
  setXp(xpFor(8), "e2e#2");
  await page.reload();
  await page.getByTestId("unlock-dot").waitFor();
  check("unlocks reached outside the app show on the next load", unlocks() === "accent:ocean,accent:sunlight,timer:bar,timer:flip", unlocks());
  await page.goto(`${APP}/settings`);
  await page.getByText("Timer style").waitFor();
  check("Flip clock is open, Hourglass locked", (await option("Flip clock").isEnabled()) && (await option("Hourglass").isDisabled()));
  await page.locator("label").filter({ has: option("Flip clock") }).click();
  for (let i = 0; i < 20 && !variants().includes("flip"); i++) await page.waitForTimeout(250);
  check("choosing a timer keeps the accent", variants().includes('"timer": "flip"') && variants().includes('"accent": "sunlight"'), variants());

  // The focus timer uses the chosen skin.
  await page.goto(APP);
  await page.getByRole("button", { name: "+ Add a mission" }).click().catch(() => {});
  await page.getByLabel("Mission", { exact: true }).fill("Read paper");
  await page.getByRole("button", { name: "30m", exact: true }).click();
  await page.getByRole("button", { name: "Add mission" }).click();
  await page.getByRole("button", { name: /^Focus on Read paper/ }).click();
  await page.getByRole("button", { name: "Start focus" }).click();
  await page.getByRole("timer").waitFor({ state: "attached" });
  const timerText = await page.getByRole("timer").textContent();
  check("the flip clock shows and still reads as a timer", /^\d\d:\d\d$/.test(timerText ?? "") && (await page.locator(".rounded-lg.bg-ink").count()) === 4, timerText);
  await t.shot("3-flip");
  await page.getByRole("button", { name: "End early" }).click();
  await page.getByRole("button", { name: "End session" }).click();
  await page.getByRole("link", { name: "Back to Today" }).first().waitFor();

  // A reversal that drops the level keeps what was unlocked.
  setXp(0, "e2e#3");
  await page.goto(`${APP}/settings`);
  await page.getByText("You're level 1.").waitFor();
  check("unlocks stay after the level drops", (await option("Ocean").isEnabled()) && (await option("Flip clock").isEnabled()));

  // Signing out drops the accent for whoever signs in next.
  await page.goto(APP);
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL((u) => u.pathname.startsWith("/sign-in"));
  await page.waitForFunction(() => !document.documentElement.dataset.accent);
  check("sign-out clears the accent", (await htmlAccent()) === null && !(await page.evaluate(() => document.cookie)).includes("dq-accent"));

  const { page: mp } = await t.withContext({ viewport: { width: 390, height: 844 } });
  await t.signIn(mp);
  await mp.goto(`${APP}/settings`);
  await mp.getByText("Timer style").waitFor();
  await t.shot("4-mobile", mp);
  check("no horizontal scroll at 390px", !(await mp.evaluate(() => document.documentElement.scrollWidth > innerWidth)));
  check("signing in again restores the saved accent", (await htmlAccent(mp)) === "sunlight");
  check("no console or page errors", t.errors.length === 0, t.errors.join(" | "));
});
