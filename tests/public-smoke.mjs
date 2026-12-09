import { chromium } from "@playwright/test";
const base = (process.env.ILUSTRE_URL || "https://agenciailustre.disneymjr.workers.dev").replace(/\/$/, "");
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const response = await page.goto(base);
  if (response.status() !== 200) throw Error("Site unavailable");
  await page.getByRole("heading", { name: "O extraordinário nasce da criatividade.", exact: true }).waitFor();
  await page.evaluate(() => document.fonts.ready.then(() => {}));
  if (!(await page.evaluate(() => document.fonts.check('750 24px "Montserrat Variable"'))))
    throw Error("Montserrat failed to load");
  if (await page.getByRole("button", { name: "Ouvir trilha" }).count()) throw Error("Unexpected play button");
  await page.screenshot({
    path: "test-results/public-site.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  if (
    !(await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ))
  )
    throw Error("Mobile overflow");
  await page.goto(base + "/portal");
  await page.getByRole("button", { name: "Entrar no meu espaço" }).waitFor();
  const health = await page.request.get(base + "/api/health");
  if (health.status() !== 200) throw Error("API unavailable");
  const protectedResponse = await page.request.get(
    base + "/api/records/clients",
  );
  if (protectedResponse.status() !== 401)
    throw Error("Anonymous access must be blocked");
  const slots = await page.request.get(base + "/api/scheduling/slots");
  if (slots.status() !== 200 || !Array.isArray((await slots.json()).slots))
    throw Error("Scheduling unavailable");
  for (const path of ["/api/meetings", "/api/editorial", "/api/documents"])
    if ((await page.request.get(base + path)).status() !== 401)
      throw Error("Planning access must be protected");
  if (errors.length) throw Error(errors.join("\n"));
  console.log(
    "Public smoke passed: site, mobile layout, portal, health and anonymous access protection. No production records created.",
  );
} finally {
  await browser.close();
}
