import path from "node:path";
import { readdir, readFile } from "node:fs/promises";
import { MEXT_DATASET } from "./nutrition-composition.mjs";
import { KRDA_DATASET } from "./nutrition-krda.mjs";
import { readJSON, sha256 } from "./nutrition-usda.mjs";
import { foodReferenceKey, ensure } from "./nutrition-model.mjs";
export async function readNutritionInput(root) {
  const document = await readJSON(
    path.join(root, "catalog/nutrition/profiles.json"),
  );
  const assessments = await readJSON(
    path.join(root, "catalog/nutrition/assessments.json"),
  );
  const checkpoints = path.join(root, "sources/nutrition/checkpoints");
  const batches = await Promise.all(
    (await readdir(checkpoints))
      .filter((name) => /^batch-\d{3}\.json$/.test(name))
      .sort()
      .map((name) => readJSON(path.join(checkpoints, name))),
  );
  ensure(
    document.schema_version === 1 && assessments.schema_version === 1,
    "营养源数据schema错误",
  );
  const ids = [
    ...new Set(
      document.profiles
        .filter((profile) => profile.review.status === "approved")
        .flatMap((profile) =>
          profile.method === "usda_direct"
            ? [foodReferenceKey(profile.food)]
            : profile.ingredients.map((ingredient) =>
                foodReferenceKey(ingredient.food),
              ),
        ),
    ),
  ];
  const snapshots = new Map(
    await Promise.all(
      ids.map(async (id) => [
        id,
        await readJSON(
          typeof id === "number"
            ? path.join(root, "sources/nutrition/usda", `${id}.json`)
            : path.join(root, "sources/nutrition", ...id.split(":")) + ".json",
        ),
      ]),
    ),
  );
  for (const dataset of [MEXT_DATASET, KRDA_DATASET]) {
    if (
      !ids.some(
        (id) => typeof id === "string" && id.startsWith(`${dataset.provider}:`),
      )
    )
      continue;
    const digest = sha256(
      await readFile(path.join(root, dataset.dataset_path)),
    );
    ensure(
      [...snapshots.values()]
        .filter((item) => item.provider === dataset.provider)
        .every((item) => item.dataset_sha256 === digest),
      `${dataset.provider}官方原表文件与食品快照来源摘要不一致`,
    );
  }
  return {
    profiles: document.profiles,
    assessments: assessments.recipes,
    snapshots,
    jobs: batches.flatMap((batch) =>
      Object.values(batch.jobs).map((job) => ({
        ...job,
        batch_id: batch.batch,
      })),
    ),
  };
}
