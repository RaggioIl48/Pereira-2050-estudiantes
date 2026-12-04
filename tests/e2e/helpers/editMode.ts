import type { Page } from "@playwright/test";

/**
 * The app opens in view mode; specs that change the city switch to edit mode first. The store is
 * imported through the URL the app itself loaded (Vite adds a version query), so both share one
 * instance, as the plaza specs do.
 */
export async function enterEditMode(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    performance.getEntriesByType("resource").some((r) => r.name.includes("/src/state/editorStore")));
  await page.evaluate(async () => {
    const url = performance.getEntriesByType("resource").map((r) => r.name)
      .find((u) => u.includes("/src/state/editorStore"))!;
    const { useEditorStore } = await import(/* @vite-ignore */ url);
    useEditorStore.getState().setEditMode(true);
  });
}
