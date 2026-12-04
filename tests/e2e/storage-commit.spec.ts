import { test, expect } from "@playwright/test";

test("a transaction aborted after put success cannot report a saved city", async ({ page }) => {
  await page.goto("/?demo");
  const result = await page.evaluate(async () => {
    const modulePath = "/src/persistence/autosave.ts";
    const { createIndexedDbStore } = await import(modulePath);
    const store = createIndexedDbStore("commit-test");
    await store.set("city", "original");
    const originalPut = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args: Parameters<IDBObjectStore["put"]>) {
      const request = originalPut.apply(this, args);
      const transaction = this.transaction;
      request.addEventListener("success", () => transaction.abort());
      return request;
    };
    let outcome = "resolved";
    try { await store.set("city", "replacement"); } catch { outcome = "rejected"; }
    finally { IDBObjectStore.prototype.put = originalPut; }
    return { outcome, value: await store.get("city") };
  });
  expect(result).toEqual({ outcome: "rejected", value: "original" });
});
