import { expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { createMealLoader } from "@/lib/meal-catalog";

const base = new URL("https://example.test/repo/manifest-lite.json");
const read = (path: string) =>
  readFileSync(new URL("../../public/" + path, import.meta.url), "utf8");
const manifest = JSON.parse(read("manifest-lite.json"));
const bytes = read("meals/index.json");
it("合并并发，版本切换不用旧结果，失败可重试", async () => {
  const load = createMealLoader();
  const request = vi.fn(async () => new Response(bytes));
  vi.stubGlobal("fetch", request);
  const [a, b] = await Promise.all([
    load(base, manifest),
    load(base, manifest),
  ]);
  expect(a).toBe(b);
  expect(request).toHaveBeenCalledTimes(1);
  const next = { ...manifest, version: "next" };
  request.mockResolvedValueOnce(new Response(bytes + " "));
  await expect(load(base, next)).rejects.toThrow(/sha256/);
  expect(await load(base, next)).not.toBe(a);
  expect(request).toHaveBeenCalledTimes(3);
  const mismatch = {
    ...manifest,
    nutrition_catalog: { version: "0000000000000000" },
  };
  await expect(load(base, mismatch)).rejects.toThrow(/nutrition_version/);
  expect(request).toHaveBeenCalledTimes(3);
});
it("独立访问仅在描述 404 时读取旧版，不接受损坏的描述", async () => {
  const load = createMealLoader();
  const request = vi.fn(async () => new Response(bytes));
  vi.stubGlobal("fetch", request);
  request.mockResolvedValueOnce(Response.json({ path: "other" }));
  await expect(load(base, null)).rejects.toThrow(/path/);
  expect(request).toHaveBeenCalledTimes(1);
  request.mockResolvedValueOnce(new Response(null, { status: 404 }));
  expect((await load(base, null)).version).toBe(manifest.meal_catalog.version);
  expect(request).toHaveBeenCalledTimes(3);
});
