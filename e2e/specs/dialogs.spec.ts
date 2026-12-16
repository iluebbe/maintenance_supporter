/**
 * User story: the panel's central dialogs, by real clicks and keystrokes, on
 * a desktop (1400 px) and on a phone (390 px): the projects `desktop-1400`
 * and `phone-390` of playwright.config.ts.
 *
 *   - the create button and its menu, the object dialog (type a name, save);
 *   - the task dialog: the start screen, the rule rows, a name, save;
 *   - the complete dialog from a task's row, Home Assistant's toast, Undo.
 *
 * What a click did is read back over the WebSocket API. Every dialog has to
 * fit the window: a page that scrolls sideways fails the test.
 */
import { test, expect, type Page } from "@playwright/test";
import { ws, gotoPanel, seedObject, seedTask, getObject, deleteAllObjects } from "../helpers";

const OVERDUE = { schedule_type: "time_based", interval_days: 30, last_performed: "2024-01-01" };

const panel = (page: Page) => page.locator("maintenance-supporter-panel");

/** The create button's menu (Home Assistant's dropdown), one item picked. */
async function create(page: Page, item: RegExp): Promise<void> {
  const entry = panel(page).locator(".ms-fab-wrapper ha-dropdown-item").filter({ hasText: item }).first();
  await expect(async () => {
    if (!(await entry.isVisible().catch(() => false))) await panel(page).locator(".ms-fab-wrapper .ms-fab").click();
    await expect(entry).toBeVisible({ timeout: 3000 });
  }).toPass({ timeout: 30_000 });
  await entry.click();
}

async function fitsTheWindow(page: Page, what: string): Promise<void> {
  const { scroll, width } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: window.innerWidth }));
  expect(scroll, `${what}: the page scrolls sideways`).toBeLessThanOrEqual(width + 1);
}

/** A dialog's box inside the window, left and right. */
async function insideTheWindow(page: Page, selector: string, what: string): Promise<void> {
  const box = await page.locator(selector).first().boundingBox();
  const width = page.viewportSize()!.width;
  expect(box, `${what}: no box`).not.toBeNull();
  expect(box!.x, `${what}: starts left of the window`).toBeGreaterThanOrEqual(-1);
  expect(box!.x + box!.width, `${what}: ends right of the window`).toBeLessThanOrEqual(width + 1);
}

/** The panel hears of objects made or deleted over the API a moment later.
 *  A dialog opened before that offers the objects of the test before: wait
 *  until the panel's own list is the expected one. */
async function panelKnows(page: Page, names: string[]): Promise<void> {
  await expect
    .poll(() => page.evaluate(() => {
      const stack: any[] = [document.documentElement];
      let n = 0;
      while (stack.length && n < 16000) {
        const el = stack.pop(); n++; if (!el) continue;
        if (el.tagName?.toLowerCase() === "maintenance-supporter-panel") {
          return ((el as any)._objects || []).map((o: any) => o.object?.name ?? o.name).sort();
        }
        if (el.shadowRoot) stack.push(el.shadowRoot);
        const k = el.children; if (k) for (const c of k) stack.push(c);
      }
      return null;
    }), { timeout: 15_000 })
    .toEqual([...names].sort());
}

const objectNames = async (page: Page) =>
  ((await ws<{ objects?: any[] }>(page, { type: "maintenance_supporter/objects" })).objects || []).map((o: any) => o.object?.name ?? o.name);

test.describe("The central dialogs (panel)", () => {
  test.beforeEach(async ({ page }) => {
    await gotoPanel(page);
    await deleteAllObjects(page);
  });

  test("the create menu opens the object dialog; a typed name is saved", async ({ page }) => {
    await panelKnows(page, []);
    await create(page, /New Object/i);
    const dialog = page.locator("maintenance-object-dialog");
    const name = dialog.locator("ms-textfield").first().locator("input");
    await expect(name).toBeVisible();
    await insideTheWindow(page, "maintenance-object-dialog .content", "object dialog");
    await name.click();
    await page.keyboard.type("Garden Shed");
    await dialog.locator("ha-button", { hasText: /save/i }).click();
    await expect.poll(() => objectNames(page), { timeout: 10_000 }).toContain("Garden Shed");
    await expect(name).toBeHidden();
    await fitsTheWindow(page, "after the object dialog");
  });

  test("a new task: the start screen, the rule rows, a name, save", async ({ page }) => {
    // An object without tasks is not on the dashboard (a list of tasks).
    const entry = await seedObject(page, "Dishwasher");
    await panelKnows(page, ["Dishwasher"]);

    await create(page, /New Maintenance Task/i);
    const dialog = page.locator("maintenance-task-dialog");
    await expect(dialog.locator(".chooser")).toBeVisible();
    await insideTheWindow(page, "maintenance-task-dialog .chooser", "start screen");
    await dialog.locator(".chooser-scratch").click();

    // The rows of the task's rules; a new task starts on its name.
    await expect(dialog.locator(".rule-row").first()).toBeVisible();
    const name = dialog.locator('.rules-sidebar ms-textfield[label="Task name"] input');
    await expect(name).toBeVisible();
    await name.click();
    await page.keyboard.type("Clean the filter");

    // The schedule row opens its section next to (desktop) or below (phone) the rows.
    await dialog.locator('.rule-row[data-row="schedule"] .rule-main').click();
    await expect(dialog.locator(".rules-sidebar .schedule-section")).toBeVisible();
    await insideTheWindow(page, "maintenance-task-dialog .rules-sidebar", "schedule section");

    const save = dialog.locator(".dialog-actions ha-button").filter({ hasText: /save/i }).last();
    await save.scrollIntoViewIfNeeded();
    await save.click();
    await expect
      .poll(async () => ((await getObject(page, entry)).tasks || []).map((t: any) => t.name), { timeout: 10_000 })
      .toContain("Clean the filter");
    await expect(dialog.locator(".rule-row")).toHaveCount(0);
    await fitsTheWindow(page, "after the task dialog");
  });

  test("completing from the row: the dialog, Home Assistant's toast, Undo", async ({ page }) => {
    const entry = await seedObject(page, "Water Softener");
    await seedTask(page, entry, { name: "Add salt", ...OVERDUE });
    await expect(page.getByText("Add salt").first()).toBeVisible();
    const taskId = (await getObject(page, entry)).tasks.find((t: any) => t.name === "Add salt").id;
    const completions = async () =>
      ((await getObject(page, entry)).tasks.find((t: any) => t.id === taskId).history || []).filter((h: any) => h.type === "completed").length;

    await panel(page)
      .locator(".task-row:not(.virt-sizer)")
      .filter({ hasText: "Add salt" })
      .locator('.row-actions ha-button[variant="success"]')
      .click();
    const dialog = page.locator("maintenance-complete-dialog");
    const confirm = dialog.locator(".dialog-actions ha-button").last();
    await expect(confirm).toBeVisible();
    await insideTheWindow(page, "maintenance-complete-dialog .content", "complete dialog");
    // The seeded "last performed" is a completion of its own in the history.
    const before = await completions();
    await confirm.click();
    await expect.poll(completions, { timeout: 10_000 }).toBe(before + 1);

    // The panel draws no toast of its own: the message and its Undo are
    // Home Assistant's.
    const undo = page.locator("notification-manager ha-toast ha-button").first();
    await expect(undo).toBeVisible();
    await expect(panel(page).locator(".toast")).toHaveCount(0);
    await undo.click();
    await expect.poll(completions, { timeout: 10_000 }).toBe(before);
    await fitsTheWindow(page, "after the complete dialog");
  });
});
