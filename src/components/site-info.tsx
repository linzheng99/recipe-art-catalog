import { Copy, Download } from "lucide-react";
import { useCatalogStore } from "@/stores/catalog-store";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { siteURL } from "@/lib/site-navigation";
import { copyAddress } from "@/lib/clipboard";

const publishedRoot = "https://linzheng99.github.io/recipe-art-catalog/";
const downloads = [
  ["manifest-lite.json", "manifest-lite.json", "下载轻量图片目录"],
  [
    "nutrition/index-lite.json",
    "nutrition-index-lite.json",
    "下载轻量营养目录",
  ],
  ["meals/index.json", "meal-plans.json", "下载日常餐食搭配"],
  ["manifest.json", "manifest.json", "下载完整图片目录"],
  ["nutrition/index.json", "nutrition-index.json", "下载完整营养目录"],
];

const example = `const url = new URL('manifest-lite.json', '${publishedRoot}')
async function readJSON(url) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(\`HTTP \${response.status}\`)
  return response.json()
}
const catalog = await readJSON(url)
const dish = catalog.artworks.find(item => item.key === 'tomato-egg')
const imageURL = new URL(dish.variants['256'].path, url).href

const descriptor = catalog.nutrition_catalog
const nutritionURL = new URL(descriptor.lite?.path ?? descriptor.path, url)
const nutrition = await readJSON(nutritionURL)
if (nutrition.schema_version !== 1 || nutrition.version !== descriptor.version) {
  throw new Error('营养目录版本不匹配')
}
const recipe = nutrition.recipes.find(item => item.recipe_id === dish.recipe_ids[0])
// 使用前核对参考状态和适用做法。
const per100g = recipe?.nutrition?.per_100g`;

export function DataDialog() {
  const copied = useCatalogStore((state) => state.notice === "地址已复制");
  const manifest = new URL("manifest-lite.json", publishedRoot).href;
  return (
    <Dialog defaultOpen={window.location.hash === "#connect"}>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost">
          数据接入
        </Button>
      </DialogTrigger>
      <DialogContent className="site-dialog">
        <DialogTitle>数据接入</DialogTitle>
        <DialogDescription>
          通过公开 JSON 获取透明 WebP、菜谱营养参考和整餐搭配。
        </DialogDescription>
        <div className="grid min-w-0 gap-2">
          <h3 className="font-semibold">Mealora 服务端</h3>
          <p>
            将 <code>FOOD_ARTWORK_MANIFEST_URL</code> 指向轻量图片清单。营养配置
            <code> FOOD_NUTRITION_MANIFEST_URL</code>{" "}
            使用同一地址，省略时继承图片配置。 服务端从清单的{" "}
            <code>nutrition_catalog</code>{" "}
            找到营养索引，优先读取轻量版并校验摘要与版本。
          </p>
          <code className="manifest-url">{manifest}</code>
          <Button
            variant="outline"
            size="sm"
            className="justify-self-start"
            onClick={() => void copyAddress(manifest)}
          >
            <Copy aria-hidden="true" /> 复制清单地址
          </Button>
          {copied && <p role="status">地址已复制</p>}
        </div>
        <div className="grid min-w-0 gap-2">
          <h3 className="font-semibold">JavaScript 读取示例</h3>
          <pre
            className="common-prompt-text"
            tabIndex={0}
            aria-label="数据读取示例"
          >
            <code>{example}</code>
          </pre>
        </div>
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="JSON 目录下载"
        >
          {downloads.map(([path, filename, label]) => (
            <Button key={path} size="sm" variant="outline" asChild>
              <a href={siteURL(path).href} download={filename}>
                <Download aria-hidden="true" />
                {label}
              </a>
            </Button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
