// Required morning setup: review → plan → check in → your plan, then Today. Focus waits; Tomorrow, Recap and Settings don't.
import { suite } from "./lib.mjs";

await suite("setup", async (t) => {
  const { page, check, sql } = t;
  const uid = () => t.uid();
  const userDay = (offset) =>
    `(select (now() at time zone p.timezone - make_interval(hours => coalesce(p.day_rollover_hour, 4)))::date + ${offset} from public.profiles p where p.id='${uid()}')`;
  const current = () => page.locator("ol[aria-label='Setup steps'] li[aria-current=step]").innerText();
  const orderOfToday = () =>
    sql(`select string_agg(title, ',' order by sort_order) from public.tasks where user_id='${uid()}' and planned_date=${userDay(0)} and status <> 'carried_over'`);
  async function add(title, minutes, importance, difficulty, category) {
    await page.getByLabel("Mission", { exact: true }).fill(title);
    await page.getByRole("button", { name: `${minutes}m`, exact: true }).click();
    await page.getByRole("button", { name: importance, exact: true }).click();
    await page.getByRole("button", { name: difficulty, exact: true }).click();
    await page.getByLabel("Category").selectOption({ label: category });
    await page.getByRole("button", { name: "Add mission" }).click();
    await page.getByText(title).first().waitFor();
  }

  await t.signIn(page, t.email, { setup: true });
  await page.getByRole("heading", { name: "Plan today's missions" }).waitFor();
  check("a new account opens on the Plan step (nothing to review)", (await current()).includes("Plan"));
  check("the setup can't be skipped", (await page.getByText(/skip/i).count()) === 0);
  check("Done planning needs at least one mission", await page.getByRole("button", { name: "Done planning →" }).isDisabled());

  // Unfinished missions from yesterday: the setup now starts with Review.
  sql(`insert into public.tasks (user_id, title, category, importance, difficulty, est_minutes, planned_date, status) values
    ('${uid()}', 'Draft methods section', 'research', 'normal', 'hard', 90, ${userDay(-1)}, 'planned'),
    ('${uid()}', 'Water the plants', 'wellness', 'optional', 'easy', 15, ${userDay(-1)}, 'planned')`);
  await page.goto(t.APP);
  await page.getByRole("heading", { name: "Review unfinished missions" }).waitFor();
  check("with unfinished missions, the setup starts at Review", (await current()).includes("Review"));
  await t.shot("1-review");

  await page.getByRole("link", { name: "Tomorrow" }).click();
  await page.getByText("0 missions planned for tomorrow").waitFor();
  check("Tomorrow stays open during the setup", true);
  await page.goto(`${t.APP}/recap`);
  await page.getByRole("heading", { name: /^Your .* so far$/ }).waitFor();
  await page.goto(`${t.APP}/settings`);
  await page.getByRole("heading", { name: "Settings" }).waitFor();
  check("Recap and Settings stay open during the setup", true);
  await page.goto(`${t.APP}/focus`);
  await page.getByRole("heading", { name: "Finish your morning setup first" }).waitFor();
  check("Focus mode waits for the setup", true);

  await page.goto(t.APP);
  await page.getByRole("button", { name: "Bring 1 into today" }).click();
  await page.getByRole("heading", { name: "Plan today's missions" }).waitFor();
  check("bringing a mission over moves on to Plan, with it in today's list", await page.getByText("Draft methods section").isVisible());
  check("the Optional one left behind can still be reviewed", await page.getByRole("button", { name: "← Back to review" }).isVisible());

  await add("Inbox zero", 60, "Normal", "Easy", "Admin");
  await add("Read attention paper", 60, "Normal", "Medium", "Learning");
  await t.shot("2-plan");
  await page.getByRole("button", { name: "Done planning →" }).click();
  await page.getByRole("heading", { name: "How are you starting the day?" }).waitFor();
  await page.getByRole("button", { name: "Low", exact: true }).first().click();
  await page.getByRole("button", { name: "Scattered", exact: true }).click();
  await page.locator("input[type=range]").fill("120");
  await page.getByRole("button", { name: "Check in", exact: true }).click();
  await page.getByRole("heading", { name: "Here's your plan for today" }).waitFor();
  check("after checking in, Your plan is the last step", (await current()).includes("Your plan"));

  // Low/Scattered, 2h → 76m capacity, 61m recommended: 34m deep, 27m light.
  const fit = () => page.getByTestId("suggest-fit").innerText();
  check("Does it fit: 3h 30m planned against 1h 1m is over by 2h 29m, with no mission picked for you",
    (await fit()).includes("Over by 2h 29m") && (await fit()).includes("You decide what can wait"), await fit());
  check("Hard Research counts as deep work, and too much of it is named",
    (await page.getByTestId("suggest-deep").innerText()) === "You planned 1h 30m of deep work, 56m more than that.",
    await page.getByTestId("suggest-deep").innerText());

  const before = orderOfToday();
  const titles = before.split(",");
  const last = titles.at(-1);
  await page.getByRole("button", { name: `Move ${last} up` }).click();
  await page.waitForFunction(
    ([q]) => document.querySelectorAll("[aria-label='Your order'] li")[1]?.textContent?.includes(q),
    [last],
  );
  await page.waitForTimeout(500);
  const expected = [titles[0], last, titles[1]].join(",");
  check("↑ moves a mission up, and the order is saved", orderOfToday() === expected, `${before} → ${orderOfToday()}`);

  await page.getByRole("button", { name: "Move Inbox zero to tomorrow" }).click();
  await page.waitForFunction(() => !document.querySelector("[aria-label='Your order']")?.textContent?.includes("Inbox zero"));
  check("Move to tomorrow takes it off today and the fit updates (over by 1h 29m)",
    (await fit()).includes("Over by 1h 29m") &&
      sql(`select count(*) from public.tasks where user_id='${uid()}' and title='Inbox zero' and planned_date=${userDay(1)}`) === "1",
    await fit());
  await t.shot("3-your-plan");

  await page.getByRole("button", { name: "Start my day →" }).click();
  await page.getByRole("heading", { name: "Today's missions", exact: true }).waitFor();
  check("Start my day opens the normal Today page", await page.getByRole("button", { name: "Re-check in" }).isVisible());
  check("the capacity card names deep work beyond what focus supports",
    (await page.getByTestId("capacity-deep-over").innerText()) === "1h 30m of deep work planned; with Scattered focus about 34m is realistic.",
    await page.getByTestId("capacity-deep-over").innerText());
  await page.getByRole("link", { name: "Your plan" }).click();
  await page.getByRole("heading", { name: "Here's your plan for today" }).waitFor();
  check("Your plan stays reachable from Today", true);

  await page.goto(`${t.APP}/focus`);
  await page.getByRole("heading", { name: "No focus session running" }).waitFor();
  check("after the setup, focus mode opens", true);

  const { page: mp } = await t.withContext({ viewport: { width: 390, height: 844 } });
  await mp.goto(`${t.APP}/?step=suggest`);
  await mp.getByRole("heading", { name: "Here's your plan for today" }).waitFor();
  await t.shot("4-mobile", mp);
  check("no horizontal scroll at 390px", !(await mp.evaluate(() => document.documentElement.scrollWidth > innerWidth)));
  check("no console or page errors", t.errors.length === 0, t.errors.join(" | "));
});
