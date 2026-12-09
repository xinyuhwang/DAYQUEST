// Punch card: check-in circles, mission stars, and the 5-day run bonus.
import { addDays, dayIn, suite } from "./lib.mjs";

await suite("punchcard", async (t) => {
  const { page, check, sql } = t;
  const uid = () => t.uid();
  const today = dayIn("America/New_York");
  const runBonus = () =>
    sql(`select coalesce(sum(amount),0) from public.xp_transactions where user_id='${uid()}' and reason like 'bonus:five_day_run%' and day='${today}'`);
  const cell = (day) =>
    page.getByRole("region", { name: "Punch card" }).getByRole("gridcell", {
      name: new RegExp(`^${new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "long", day: "numeric" })}(,|$)`),
    });
  // Early in a month, days a few back sit on the previous month's page.
  const labelOf = async (day) => {
    const card = page.getByRole("region", { name: "Punch card" });
    const earlier = day.slice(0, 7) < today.slice(0, 7);
    if (earlier) await card.getByRole("button", { name: "Previous month" }).click();
    const label = await cell(day).getAttribute("aria-label");
    if (earlier) await card.getByRole("button", { name: "Next month" }).click();
    return label;
  };
  const runText = () => page.getByRole("region", { name: "Punch card" }).locator("p[aria-live]").innerText();

  await t.signIn();
  await page.getByText("No missions yet").waitFor();

  // Pretend the account is 6 days old, with missions done on the last 4 days and one check-in.
  sql(`update public.profiles set created_at = now() - interval '6 days' where id='${uid()}'`);
  for (let i = 1; i <= 4; i++) {
    sql(`insert into public.tasks (user_id, title, est_minutes, planned_date, status, completed_at)
         values ('${uid()}', 'Past ${i}', 30, '${addDays(today, -i)}', 'done', now())`);
  }
  sql(`insert into public.daily_checkins (user_id, day, energy, focus, available_min, capacity_min, recommended_min)
       values ('${uid()}', '${addDays(today, -2)}', 3, 3, 240, 204, 163)`);
  await page.reload();
  await page.getByRole("region", { name: "Punch card" }).waitFor();

  const twoAgo = await labelOf(addDays(today, -2));
  check("a day with a check-in and a finished mission gets both marks", twoAgo.includes("checked in") && twoAgo.includes("mission completed"), twoAgo);
  const fiveAgo = await labelOf(addDays(today, -5));
  check("a quiet day since signup has no marks", !fiveAgo.includes("checked in") && !fiveAgo.includes("mission completed"), fiveAgo);
  check("run so far: 4 days through yesterday, one mission today earns the bonus",
    (await runText()) === "4-day run (through yesterday) · complete a mission today for +20 XP", await runText());
  await t.shot("1-before");

  await page.getByLabel("Mission", { exact: true }).fill("Today's mission");
  await page.getByRole("button", { name: "Add mission" }).click();
  await page.getByText("Today's mission").first().waitFor();
  await page.getByRole("checkbox", { name: /Mark done: Today's mission/ }).click();
  await page.getByText("+20 · 5-day run").waitFor({ timeout: 10000 });
  check("completing a mission on the 5th day in a row awards +20", runBonus() === "20");
  check("today gets a star and the run shows 5 days",
    (await labelOf(today)).includes("mission completed") && (await runText()).startsWith("5-day run · 5 more days"),
    await runText());
  await t.shot("2-run");

  await page.getByRole("checkbox", { name: /Mark not done: Today's mission/ }).click();
  await page.getByText("+20 · 5-day run").waitFor({ state: "detached", timeout: 10000 });
  check("un-checking takes the run bonus back", runBonus() === "0");

  const { page: mp } = await t.withContext({ viewport: { width: 390, height: 844 } });
  await mp.goto(t.APP);
  await mp.getByRole("region", { name: "Punch card" }).waitFor();
  await t.shot("3-mobile", mp);
  check("no horizontal scroll at 390px", !(await mp.evaluate(() => document.documentElement.scrollWidth > innerWidth)));
  check("no console or page errors", t.errors.length === 0, t.errors.join(" | "));
});
