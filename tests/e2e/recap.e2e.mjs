// Monthly recap (v1): a quiet first month, then a seeded month with every section, month navigation and bad months.
import { dayIn, suite } from "./lib.mjs";

await suite("recap", async (t) => {
  const { page, check, sql } = t;
  const uid = () => t.uid();
  const today = dayIn("America/New_York");
  const thisMonth = today.slice(0, 7);
  const [y, m] = thisMonth.split("-").map(Number);
  const prev = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
  const prevName = new Date(`${prev}-15T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "long" });
  const thisName = new Date(`${thisMonth}-15T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "long" });
  const tile = (label) => page.getByRole("region", { name: "Overview" }).locator("div", { hasText: label }).locator("span").first().innerText();
  const section = (name) => page.getByRole("region", { name });

  await t.signIn();
  await page.getByText("No missions yet").waitFor();
  await page.getByRole("link", { name: "Recap" }).click();
  await page.getByRole("heading", { name: `Your ${thisName} so far` }).waitFor();
  check("a brand-new account opens this month, so far", true);
  check("an empty month reads as a fresh start, not a failure",
    await page.getByText("This chapter is just getting started").isVisible() && (await tile("Missions completed")) === "0");
  check("no highlights or charts without data", (await section("Highlights").count()) === 0 && (await section("Weekly rhythm").count()) === 0);
  await t.shot("1-quiet");

  // Seed last month: the account is 70 days old (so all of last month counts), 5 missions, 2 focus sessions, 2 check-ins.
  sql(`update public.profiles set created_at = now() - interval '70 days' where id='${uid()}'`);
  const missions = [
    ["03", "Outline literature review", "research", "normal", "medium", 30, 30],
    ["04", "Run baseline experiments", "research", "important", "medium", 60, 30],
    ["05", "Yoga session", "wellness", "normal", "easy", 30, 30],
    ["10", "Defend thesis chapter", "research", "critical", "hard", 90, 52],
    ["12", "Read two ML papers", "learning", "normal", "medium", 60, 30],
  ];
  for (const [d, title, category, importance, difficulty, minutes, xp] of missions) {
    const id = sql(`insert into public.tasks (user_id, title, category, importance, difficulty, est_minutes, planned_date, status, completed_at)
      values ('${uid()}', '${title}', '${category}', '${importance}', '${difficulty}', ${minutes}, '${prev}-${d}', 'done', '${prev}-${d}T18:00:00Z') returning id`).split("\n")[0];
    sql(`insert into public.xp_transactions (user_id, amount, source_type, source_id, reason, day)
      values ('${uid()}', ${xp}, 'task', '${id}', 'task_completed#1', '${prev}-${d}')`);
  }
  const session = (d, title, minutes) =>
    sql(`insert into public.focus_sessions (user_id, task_id, planned_min, started_at, ended_at, outcome)
      select '${uid()}', id, ${minutes}, '${prev}-${d}T15:00:00Z', '${prev}-${d}T15:00:00Z'::timestamptz + interval '${minutes} minutes', 'completed'
      from public.tasks where user_id='${uid()}' and title='${title}'`);
  session("04", "Run baseline experiments", 25);
  session("12", "Read two ML papers", 50);
  sql(`insert into public.daily_checkins (user_id, day, energy, focus, available_min, capacity_min, recommended_min) values
    ('${uid()}', '${prev}-04', 2, 3, 240, 163, 130), ('${uid()}', '${prev}-06', 3, 3, 240, 204, 163)`);

  await page.goto(`${t.APP}/recap`);
  await page.getByRole("heading", { name: `Your ${prevName} Adventure` }).waitFor();
  check("after a month ends, /recap opens it", true);
  check("overview: 5 missions, 1h 15m focus, 172 XP, 6 of all days",
    (await tile("Missions completed")) === "5" && (await tile("Focus time")) === "1h 15m" && (await tile("XP earned")) === "172" &&
      (await tile("Days showed up")) === "6",
    [await tile("Missions completed"), await tile("Focus time"), await tile("XP earned"), await tile("Days showed up")].join(" / "));
  check("hero shows the level gained this month", await page.getByText(/^Level 1 → 2/).isVisible());
  const highlights = await section("Highlights").innerText();
  check("highlights: toughest mission, best week, most focused day, low energy, longest run",
    highlights.includes("Defend thesis chapter · Hard, Critical") && highlights.includes("Week 1") && highlights.includes("3 missions completed") &&
      highlights.includes("50m of focus") && highlights.includes("1 day that started with low energy") && highlights.includes("3 days in a row"),
    highlights);
  const grid = section("Consistency");
  const label = async (d) =>
    grid.getByRole("gridcell", { name: new RegExp(`^${prevName} ${Number(d)}(,|$)`) }).getAttribute("aria-label");
  check("consistency grid: blue circle and star on the low-energy day, circle only on the check-in day",
    (await label("04")).includes("checked in") && (await label("04")).includes("mission completed") &&
      (await label("06")).includes("checked in") && !(await label("06")).includes("mission completed"));
  const rhythm = await section("Weekly rhythm").innerText();
  check("weekly rhythm shows missions and focus time per week", rhythm.includes("Missions completed") && rhythm.includes("Focus time") && rhythm.includes("Week 2"));
  const categories = await section("Where your effort went").innerText();
  check("categories: Research first, with planned and focused time kept apart",
    categories.indexOf("Research") < categories.indexOf("Learning") && categories.includes("3 missions · 3h planned · 25m focused"), categories);
  check("ends with the next chapter", await page.getByRole("link", { name: "Start next chapter →" }).isVisible());
  await t.shot("2-month");

  await page.getByRole("link", { name: "Next month" }).click();
  await page.getByRole("heading", { name: `Your ${thisName} so far` }).waitFor();
  check("› goes to this month; there's no month after it", (await page.getByRole("link", { name: "Next month" }).count()) === 0);
  await page.getByRole("link", { name: "Previous month" }).click();
  await page.getByRole("heading", { name: `Your ${prevName} Adventure` }).waitFor();
  check("‹ goes back", true);

  // Streamed pages answer 200 and render the not-found page in place.
  const missing = page.getByRole("heading", { name: "This page wandered off" });
  await page.goto(`${t.APP}/recap?month=2000-01`);
  await missing.waitFor();
  check("a month before signup shows the not-found page", true);
  await page.goto(`${t.APP}/recap?month=nonsense`);
  await missing.waitFor();
  check("a malformed month shows the not-found page", true);

  const { page: mp } = await t.withContext({ viewport: { width: 390, height: 844 } });
  await mp.goto(`${t.APP}/recap?month=${prev}`);
  await mp.getByRole("heading", { name: `Your ${prevName} Adventure` }).waitFor();
  await t.shot("3-mobile", mp);
  check("no horizontal scroll at 390px", !(await mp.evaluate(() => document.documentElement.scrollWidth > innerWidth)));
  check("no console or page errors", t.errors.length === 0, t.errors.join(" | "));
}, { ignoreConsole: ["status of 404"] }); // the not-found visits are deliberate
