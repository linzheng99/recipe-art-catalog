import { createHash } from "node:crypto";
import { readFile, appendFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";

const digest = (data) => createHash("sha256").update(data).digest("hex");
const marker = "manifest-lite.integrity.json";

async function check(read, expected) {
  const entry = JSON.parse(await read(marker));
  assert.equal(entry.path, "manifest-lite.json");
  if (expected) assert.equal(entry.sha256, expected, "站点仍在分发旧目录");
  async function verify({ path, bytes, sha256 }) {
    assert.match(path, /^[a-z0-9-]+(?:\/[a-z0-9-]+)*[.a-z0-9-]*\.json$/);
    const body = await read(path);
    assert.equal(body.length, bytes, path);
    assert.equal(digest(body), sha256, path);
    return JSON.parse(body);
  }
  const lite = await verify(entry);
  assert.equal(lite.schema_version, 1);
  assert.equal(lite.version, lite.versions.catalog);
  assert.match(lite.version, /^[a-f0-9]{16}$/);
  // 上传前检查所有声明的资源，部署后只确认公开入口对应这次构建。
  if (!expected) {
    for (const ref of Object.values(lite.resources)) await verify(ref);
  }
  console.log("目录校验通过", lite.version, entry.sha256);
  if (!expected && process.env.GITHUB_OUTPUT) {
    await appendFile(
      process.env.GITHUB_OUTPUT,
      "digest=" + entry.sha256 + "\n",
    );
  }
}

const [site, expected] = process.argv.slice(2);
if (!site) await check((path) => readFile("dist/" + path));
else {
  assert.match(expected, /^[a-f0-9]{64}$/);
  for (let attempt = 1; ; attempt++) {
    try {
      await check(async (path) => {
        const url = new URL(path, site.replace(/\/?$/, "/"));
        url.searchParams.set("release", expected);
        const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
        assert.ok(res.ok, path + " HTTP " + res.status);
        return Buffer.from(await res.arrayBuffer());
      }, expected);
      break;
    } catch (error) {
      if (attempt === 8) throw error;
      await delay(15000);
    }
  }
}
