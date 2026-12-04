// Deslizar a linha do hábito (toque): direita marca hoje, esquerda desmarca; gesto curto ou torto não faz nada.
import { check, run, step, until } from "./harness.mjs";

await run(3185, async ({ APP, rows, createUser, signedIn }) => {
  const A = await createUser("Teste Deslizar");
  const a = await signedIn(A);
  const space = (await rows("select id from spaces where kind='personal' and owner_id=$1", [A.id]))[0].id;
  await rows("insert into items (space_id, owner_id, kind, visibility, title) values ($1,$2,'habit','private','Alongar')", [space, A.id]);
  const marks = () => rows("select 1 from habit_checks where user_id=$1", [A.id]);

  const ctx = await a.context().browser().newContext({ hasTouch: true, viewport: { width: 390, height: 800 }, isMobile: true });
  await ctx.addCookies(await a.context().cookies());
  const m = await ctx.newPage();
  await m.goto(`${APP}/habitos`, { waitUntil: "networkidle" });
  const row = m.getByRole("button", { name: "Marcar hoje: Alongar" });
  await row.waitFor();
  const box = await row.boundingBox();
  const cdp = await ctx.newCDPSession(m);
  const y = box.y + box.height / 2;
  const swipe = async (fromX, dx, dy = 0) => {
    const pt = (x, yy) => [{ x, y: yy, id: 1 }];
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: pt(fromX, y) });
    for (const f of [0.25, 0.5, 0.75, 1]) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: pt(fromX + dx * f, y + dy * f) });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await m.waitForTimeout(600);
  };

  await swipe(120, 40);
  check((await marks()).length === 0, "gesto curto não marca");
  await swipe(120, 140, 90);
  check((await marks()).length === 0, "gesto torto não marca");
  await swipe(120, 150);
  await until(async () => (await marks()).length === 1, "deslizar para a direita marca hoje");
  await m.getByRole("button", { name: "Desmarcar hoje: Alongar" }).waitFor();
  step("deslizar para a direita marca o hábito de hoje");

  await swipe(260, -150);
  await until(async () => (await marks()).length === 0, "deslizar para a esquerda desmarca");
  step("deslizar para a esquerda desmarca");
  await ctx.close();
});
