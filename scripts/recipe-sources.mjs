import { readFile } from "node:fs/promises";
import path from "node:path";

const wikibooksRevision =
  /^https:\/\/en\.wikibooks\.org\/w\/index\.php\?title=Cookbook:[A-Za-z0-9_,()%-]+&oldid=[1-9]\d*$/;

// 上游快照保持原样；项目新增菜谱使用独立来源及稳定ID。
export async function loadRecipeSources(root) {
  const upstream = JSON.parse(
    await readFile(path.join(root, "catalog/howtocook.json"), "utf8"),
  );
  let project;
  try {
    project = JSON.parse(
      await readFile(path.join(root, "catalog/project-recipes.json"), "utf8"),
    );
  } catch (error) {
    if (error.code === "ENOENT") return upstream;
    throw error;
  }
  const ids = new Set(upstream.recipes.map((recipe) => recipe.id));
  if (project.schema_version !== 1 || !Array.isArray(project.recipes))
    throw new Error("项目菜谱来源schema错误");
  for (const recipe of project.recipes) {
    if (
      !/^catalog-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(recipe.id) ||
      ids.has(recipe.id) ||
      recipe.origin !== "project" ||
      !recipe.name ||
      !recipe.category ||
      !recipe.version ||
      (recipe.entry_type !== undefined &&
        recipe.entry_type !== "generic_food") ||
      (recipe.preparation !== undefined &&
        !["boiled", "blanched", "steamed"].includes(recipe.preparation)) ||
      !/^sources\/recipes\/[a-z0-9-]+\.md$/.test(recipe.path) ||
      !/^[a-f0-9]{40}$/.test(recipe.blob_sha) ||
      (recipe.license === "CC-BY-SA-4.0"
        ? !wikibooksRevision.test(recipe.source_url)
        : recipe.license !== undefined ||
          !/^https:\/\/github\.com\/linzheng99\/recipe-art-catalog\/blob\//.test(
            recipe.source_url,
          ))
    )
      throw new Error("项目菜谱来源缺失、重复或路径不合法");
    ids.add(recipe.id);
  }
  return {
    ...upstream,
    additional_sources: [
      { name: project.source, license: project.license },
      ...(project.recipes.some((recipe) => recipe.license === "CC-BY-SA-4.0")
        ? [
            {
              name: "Wikibooks Cookbook",
              license: "CC-BY-SA-4.0",
              license_url: "https://creativecommons.org/licenses/by-sa/4.0/",
            },
          ]
        : []),
    ],
    recipes: [...upstream.recipes, ...project.recipes],
  };
}
