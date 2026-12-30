import assert from "node:assert/strict";
export async function checkGroups(page, initiallyCollapsed = true) {
  const root = page.locator(".test-sections");
  const groups = root.locator(":scope > details:not([hidden])");
  await groups.first().waitFor();
  const total = await groups.count();
  const expanded = root.locator(":scope > details[open]:not([hidden])");
  if (initiallyCollapsed) assert.equal(await expanded.count(), 0);
  await root.getByRole("button", { name: "Collapse All" }).click();
  assert.equal(await expanded.count(), 0);
  const heading = groups.first().locator(":scope > summary");
  await heading.click();
  assert.equal(await expanded.count(), 1);
  await heading.press("Enter");
  assert.equal(await expanded.count(), 0);
  await root.getByRole("button", { name: "Expand All" }).click();
  assert.equal(await expanded.count(), total);
}
