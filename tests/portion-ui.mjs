import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const { PNG } = await import(process.env.PNG_MODULE || "pngjs");
const out = "work/portion-qa";
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
const errors = [];
page.on("pageerror", error => errors.push(error.message));
await page.route("https://js.puter.com/**", route => route.fulfill({ body: "", contentType: "application/javascript" }));
const button = name => page.getByRole("button", { name, exact: true });
const waitCut = () => page.getByRole("region", { name: "Delete portion controls" }).waitFor({ state: "hidden", timeout: 30000 });
async function canvasCheck(name) {
  const bytes = await page.locator(".canvasFrame canvas").screenshot({ path: `${out}/${name}-canvas.png` });
  const png = PNG.sync.read(bytes);
  let orange = 0;
  for (let i = 0; i < png.data.length; i += 4) {
    if (png.data[i] > 120 && png.data[i] > png.data[i + 1] * 1.3 && png.data[i + 1] > png.data[i + 2] * 1.2) orange++;
  }
  assert.ok(orange > 150, `visible model pixels for ${name}: ${orange}`);
  return bytes;
}

try {
  await page.goto(process.env.PREVIEW_URL || "http://127.0.0.1:5173/");
  await page.getByRole("tab", { name: "CAD", exact: true }).click();
  await button("Add part").click();
  console.log("Added CAD model");
  await canvasCheck("original");
  await button("Delete portion").click();
  console.log("Opened cutting box");
  await page.screenshot({ path: `${out}/desktop-preview.png`, fullPage: true });
  const beforeDrag = await page.locator("canvas").first().screenshot();
  const rect = await page.locator(".canvasFrame canvas").boundingBox();
  await page.mouse.move(rect.x + 40, rect.y + 40);
  await page.mouse.down();
  await page.mouse.move(rect.x + 110, rect.y + 75, { steps: 8 });
  await page.mouse.up();
  assert.notDeepEqual(await page.locator("canvas").first().screenshot(), beforeDrag, "orbit remains interactive while cutting");
  await button("Apply cut").click();
  await waitCut();
  console.log("Applied cut");
  assert.match(await page.locator(".modelRow.active").innerText(), /15\.0 mm x 30\.0 mm x 20\.0 mm/);
  await canvasCheck("cut");
  await page.screenshot({ path: `${out}/desktop-result.png`, fullPage: true });
  // Exported geometry is the actual cut, not only the visual preview.
  const downloadEvent = page.waitForEvent("download");
  await button("STL").click();
  const download = await downloadEvent;
  await download.saveAs(`${out}/cut.stl`);
  const stl = await readFile(`${out}/cut.stl`);
  let minX = Infinity, maxX = -Infinity;
  for (let face = 0; face < stl.readUInt32LE(80); face++) {
    for (let corner = 0; corner < 3; corner++) {
      const x = stl.readFloatLE(84 + face * 50 + 12 + corner * 12);
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    }
  }
  assert.ok(Math.abs(maxX - minX - 15) < 0.001);
  await button("Undo last cut").click();
  console.log("Restored model");
  assert.match(await page.locator(".modelRow.active").innerText(), /30\.0 mm x 30\.0 mm x 20\.0 mm/);
  assert.equal(await button("Apply size").isEnabled(), true, "undo restores parametric CAD");
  await button("Delete portion").click();
  await page.getByRole("spinbutton", { name: "Cut center x", exact: true }).fill("100");
  await button("Apply cut").click();
  await page.getByRole("alert").filter({ hasText: "does not overlap" }).waitFor();
  await button("Cancel").click();
  assert.match(await page.locator(".modelRow.active").innerText(), /30\.0 mm x 30\.0 mm x 20\.0 mm/);

  await page.getByRole("tab", { name: "AI CAD", exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await button("Delete portion").click();
  await canvasCheck("mobile");
  await page.screenshot({ path: `${out}/mobile-preview.png`, fullPage: true });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "mobile has no horizontal overflow");
  const controls = page.getByRole("region", { name: "Delete portion controls" });
  for (const input of await controls.locator("input, button").all()) {
    const bounds = await input.boundingBox();
    assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= 391, "cut controls fit mobile viewport");
  }
  await button("Cancel").click();
  assert.equal(errors.length, 0, errors.join("\n"));
  console.log("UI checks passed: apply, undo, cancel, error recovery, actual STL export, orbit, AI mode, desktop/mobile screenshots and nonblank canvas.");
} catch (error) {
  console.error("Browser errors:", errors);
  await page.screenshot({ path: `${out}/failure.png`, fullPage: true }).catch(() => {});
  throw error;
} finally {
  await browser.close();
}
