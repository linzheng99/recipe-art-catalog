import { ArrowUpRight, Copy, Download, FileJson } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getCatalogURL } from "@/lib/catalog";
import { copyAddress } from "@/lib/clipboard";

export function SiteInfo() {
  const manifestURL = getCatalogURL().href;
  return (
    <>
      <section
        className="connect-section"
        id="connect"
        aria-labelledby="connect-title"
      >
        <div className="wrap connect-grid">
          <div>
            <p className="eyebrow">让插画走进你的项目</p>
            <h2 id="connect-title">
              下载轻量目录，
              <br />
              <span className="inline-block">连接整个图鉴。</span>
            </h2>
            <p className="section-description">
              稳定的菜品标识、明确的别称、带摘要的图片路径。轻量目录适合网站和应用接入，完整目录保留菜谱正文与生成记录。
            </p>
            <div
              className="catalog-downloads"
              role="group"
              aria-label="轻量 JSON 目录下载"
            >
              <div className="catalog-download">
                <Button asChild>
                  <a href="./manifest-lite.json" download="manifest-lite.json">
                    <Download aria-hidden="true" />
                    下载轻量图片目录
                  </a>
                </Button>
                <p>图片地址、菜品分类、搜索词及营养摘要。</p>
              </div>
              <div className="catalog-download">
                <Button variant="outline" asChild>
                  <a
                    href="./nutrition/index-lite.json"
                    download="nutrition-index-lite.json"
                  >
                    <Download aria-hidden="true" />
                    下载轻量营养目录
                  </a>
                </Button>
                <p>每100g营养、品牌每份参考、适用条件与来源。</p>
              </div>
            </div>
            <div
              className="catalog-full-downloads"
              role="group"
              aria-label="完整 JSON 目录下载"
            >
              <Button variant="link" size="sm" asChild>
                <a href="./meals/index.json" download="meal-plans.json">
                  <FileJson aria-hidden="true" />
                  下载日常餐食搭配
                </a>
              </Button>
              <Button variant="link" size="sm" asChild>
                <a href="./manifest.json" download="manifest.json">
                  <FileJson aria-hidden="true" />
                  下载完整图片目录
                </a>
              </Button>
              <Button variant="link" size="sm" asChild>
                <a
                  href="./nutrition/index.json"
                  download="nutrition-index.json"
                >
                  <FileJson aria-hidden="true" />
                  下载完整营养目录
                </a>
              </Button>
            </div>
          </div>
          <div className="code-panel">
            <div className="code-header">
              <span>轻量目录地址</span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void copyAddress(manifestURL)}
              >
                <Copy aria-hidden="true" />
                复制地址
              </Button>
            </div>
            <code className="manifest-url">{manifestURL}</code>
            <pre>
              <code>{`const manifestURL = '你的目录地址'
const catalog = await fetch(manifestURL)
  .then(response => response.json())
const dish = catalog.artworks[0]
const imageURL = new URL(
  dish.variants['256'].path, manifestURL
).href`}</code>
            </pre>
            <p>
              提供透明 WebP · 256 / 512 px · 菜谱正文通过 recipe_details.path
              按需读取
            </p>
          </div>
        </div>
      </section>
      <section
        className="source-section wrap"
        id="source"
        aria-labelledby="source-title"
      >
        <div>
          <p className="eyebrow">每一道菜，都有来处</p>
          <h2 id="source-title">灵感来自开源厨房。</h2>
        </div>
        <div className="source-copy">
          <p>
            菜谱目录与引用文字来自{" "}
            <a
              href="https://github.com/Anduin2017/HowToCook"
              target="_blank"
              rel="noopener noreferrer"
            >
              Anduin2017 / HowToCook
              <ArrowUpRight aria-hidden="true" />
            </a>
            ，遵循上游 Unlicense，并保留固定版本与逐篇来源。
            项目补充的菜谱单独保存，并在详情标明来源。
          </p>
          <p>
            Q 版插画由 AI
            独立生成，没有下载或重用上游照片。图像用于菜品示意，营养参考不代表具体一餐的实际摄入。
          </p>
          <p>
            任何人均可免费使用本项目插画和原创内容，包括个人或商业用途，允许修改和分发，无需另行申请。第三方内容遵循原有许可。
          </p>
          <div className="source-links">
            <a href="./licenses/PROJECT-REUSE.txt">
              查看复用授权
              <ArrowUpRight aria-hidden="true" />
            </a>
            <a href="./licenses/HOWTOCOOK-LICENSE.txt">
              查看上游许可证
              <ArrowUpRight aria-hidden="true" />
            </a>
            <a href="./THIRD_PARTY_NOTICES.md">
              来源与许可范围
              <ArrowUpRight aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
