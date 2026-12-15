// Morning check-in (as the setup's third step): validation, capacity wording, the plan, the report, overload, re-check-ins and the XP target.
import { suite } from "./lib.mjs";

await suite("checkin", async (t) => {
  const { page, check, sql } = t;
  const capacity = page.locator("section", { has: page.getByText("Today's capacity") });
  const preview = () => page.locator("form p[aria-live=polite]").innerText();
  const target = () => sql(`select xp_target from public.daily_plans where user_id='${t.uid()}' order by created_at desc limit 1`);
  const bonus = () => sql(`select coalesce(sum(amount),0) from public.xp_transactions where user_id='${t.uid()}' and reason like 'bonus:xp_target%'`);
  const used = () => page.getByTestId("capacity-used").innerText();
  const rate = async (energy, focus) => {
    await page.getByRole("button", { name: energy, exact: true }).first().click();
    await page.getByRole("button", { name: focus, exact: true }).first().click();
  };
  async function add(title, minutes, importance, difficulty) {
    if (!(await page.getByLabel("Mission", { exact: true }).count())) await page.getByRole("button", { name: "+ Add a mission" }).click();
    await page.getByLabel("Mission", { exact: true }).fill(title);
    await page.getByRole("button", { name: `${minutes}m`, exact: true }).click();
    await page.getByRole("button", { name: importance, exact: true }).click();
    await page.getByRole("button", { name: difficulty, exact: true }).click();
    await page.getByRole("button", { name: "Add mission" }).click();
    await page.getByText(title).waitFor();
  }
  async function checkIn({ energy, focus, mood, minutes, submit }) {
    await rate(energy, focus);
    if (mood) await page.getByRole("button", { name: new RegExp(mood) }).click();
    await page.locator("input[type=range]").fill(String(minutes));
    await page.getByRole("button", { name: submit }).click();
    if (submit === "Check in") {
      await page.getByRole("heading", { name: "Here's your plan for today" }).waitFor();
      await t.shot("2b-plan");
      const fit = await page.getByTestId("suggest-fit").innerText();
      const deep = await page.getByTestId("suggest-deep").innerText();
      const sessions = await page.getByRole("region", { name: "Focus sessions" }).innerText();
      check("the plan after checking in: fits with 13m to spare, 36m more deep work than Steady supports, 6 sessions",
        fit.includes("Your plan fits, with 13m to spare") && deep === "You planned 2h 30m of deep work, 36m more than that." &&
          sessions.includes("About 6 focus sessions of 25 min: 5 deep, 1 light."),
        [fit, deep, sessions].join(" | "));
      await page.getByRole("button", { name: "Start my day →" }).click();
    }
    await page.getByRole("button", { name: "Re-check in" }).waitFor();
    await page.waitForTimeout(500);
  }

  await t.signIn(page, t.email, { setup: true });
  await page.getByRole("heading", { name: "Plan today's missions" }).waitFor();
  await add("Finish PhD application revisions", 90, "Critical", "Hard");
  await add("Tidy reading notes", 60, "Optional", "Medium");
  check("planning shows the running total", await page.getByText("2 missions · 2h 30m planned").isVisible());
  await t.shot("1-plan");

  await page.getByRole("button", { name: "Done planning →" }).click();
  await page.getByRole("heading", { name: "How are you starting the day?" }).waitFor();
  await page.getByRole("button", { name: "Check in", exact: true }).click();
  await page.locator("p[role=alert]").first().waitFor();
  check("submitting empty shows energy and focus errors", (await page.locator("p[role=alert]").count()) === 2);

  // The preview accounts for every minute of the time given (§7.3).
  await page.locator("input[type=range]").fill("240");
  await rate("Okay", "Steady");
  check("Okay/Steady, 4h: work + buffer + set aside, with the reason",
    (await preview()) === "Of your 4h: about 2h 43m of focused work (6 sessions), 41m of buffer for the unexpected, and 36m set aside because your energy is Okay.",
    await preview());
  await rate("Good", "Steady");
  check("Good/Steady: nothing set aside",
    (await preview()) === "Of your 4h: about 3h 12m of focused work (7 sessions) and 48m of buffer for the unexpected.", await preview());
  await rate("Low", "Foggy");
  check("Low/Foggy: both reasons named", (await preview()).endsWith("set aside because your energy is Low and focus is Foggy."), await preview());
  await t.shot("2-form");

  await checkIn({ energy: "Okay", focus: "Steady", mood: "Calm", minutes: 240, submit: "Check in" });
  const card = await capacity.innerText();
  check("report: 2h 43m, 6 sessions, balanced", card.includes("2h 43m") && card.includes("6 sessions") && card.includes("Balanced day"));
  check("report explains the set-aside time", card.includes("Set aside") && card.includes("36m of your 4h is set aside because your energy is Okay."));
  check("snapshot saved and target is 160",
    sql(`select capacity_min||'/'||recommended_min||'/'||mood from public.daily_checkins where user_id='${t.uid()}'`) === "204/163/calm" && target() === "160");
  check("XP card shows the target", (await page.getByText("0 / 160 XP").count()) === 1);
  check("nothing used yet", (await used()) === "0m used · 2h 43m left of 2h 43m", await used());
  await t.shot("3-report");

  await add("Write lab report", 60, "Normal", "Medium");
  await page.getByRole("button", { name: "Cancel" }).click();
  const over = await capacity.innerText();
  check("210m planned → over capacity, suggests the Optional mission",
    over.includes("Over capacity") && over.includes("Optional mission") && over.includes("47m more"));

  await page.getByRole("checkbox", { name: /Finish PhD/ }).click();
  await page.getByText("52 / 160 XP").waitFor();
  await t.shot("3b-used");
  check("finishing a 90m mission uses 90m of the capacity", (await used()) === "1h 30m used · 1h 13m left of 2h 43m", await used());
  const legend = await capacity.locator("dl").innerText();
  check("a Deep Work mission comes out of deep work only: 24m of 1h 54m left, light work untouched",
    legend.includes("24m left of 1h 54m") && legend.includes("49m left of 49m"), legend);
  const left = await capacity.innerText();
  check("what's left is compared with the capacity left: 2h vs 1h 13m",
    left.includes("Over capacity") && left.includes("2h of missions left, 47m more than the capacity you have left"), left);
  await page.getByRole("checkbox", { name: /Finish PhD/ }).click();
  await page.getByText("0 / 160 XP").waitFor();
  check("un-ticking gives the time back", (await used()) === "0m used · 2h 43m left of 2h 43m", await used());
  await page.getByRole("checkbox", { name: /Finish PhD/ }).click();
  await page.getByText("52 / 160 XP").waitFor();
  await page.getByRole("button", { name: "Re-check in" }).click();
  await checkIn({ energy: "Drained", focus: "Foggy", minutes: 60, submit: "Update my plan" });
  check("re-check-in lowers the target to 52 + 20 = 72", target() === "72", target());
  check("both snapshots kept", sql(`select count(*) from public.daily_checkins where user_id='${t.uid()}'`) === "2");
  check("a re-check-in starts the used time over", (await used()).startsWith("0m used"), await used());
  await page.getByRole("checkbox", { name: /Tidy reading/ }).click();
  await page.getByText("76 / 72 XP").waitFor();
  check("going past the smaller recommendation is flagged", /^1h used · \d+m past the recommendation/.test(await used()), await used());
  check("deep work past its share says it came out of light work",
    (await page.getByTestId("capacity-spill").innerText()).startsWith("Deep work went 13m past its share"), await page.getByTestId("capacity-spill").innerText());
  await page.waitForTimeout(800);
  check("reaching the lowered target awards +20", bonus() === "20", bonus());
  await page.reload();
  await page.getByRole("button", { name: "Re-check in" }).click();
  await checkIn({ energy: "Vibrant", focus: "Clear", minutes: 600, submit: "Update my plan" });
  check("feeling better doesn't raise the target", target() === "72", target());
  await page.getByRole("checkbox", { name: /Tidy reading/ }).click();
  await page.getByText("52 / 72 XP").waitFor();
  await page.waitForTimeout(800);
  check("un-checking below the target reverses the bonus", bonus() === "0", bonus());

  const { page: mp } = await t.withContext({ viewport: { width: 390, height: 844 } });
  await mp.goto(t.APP);
  await mp.getByRole("button", { name: "Re-check in" }).click();
  await t.shot("4-mobile-form", mp);
  check("no horizontal scroll at 390px", !(await mp.evaluate(() => document.documentElement.scrollWidth > innerWidth)));
  check("no console or page errors", t.errors.length === 0, t.errors.join(" | "));
});
