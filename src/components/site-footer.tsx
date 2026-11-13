import { ArrowUpRight } from "lucide-react";
import { siteURL } from "@/lib/site-navigation";

const groups = [
  {
    title: "浏览目录",
    links: [
      { label: "首页", href: "" },
      { label: "菜谱插画图鉴", href: "catalog/" },
      { label: "日常餐食搭配", href: "meals/" },
    ],
  },
  {
    title: "资料来源",
    links: [
      {
        label: "HowToCook 菜谱",
        href: "https://github.com/Anduin2017/HowToCook",
      },
      { label: "USDA FoodData Central", href: "https://fdc.nal.usda.gov/" },
      {
        label: "日本食品成分表",
        href: "https://www.mext.go.jp/a_menu/syokuhinseibun/",
      },
      {
        label: "韩国食物成分数据库",
        href: "https://www.nics.go.kr/food/kfi/fct/fctIntro/list",
      },
      {
        label: "麦当劳中国营养信息",
        href: "https://www.mcdonalds.com.cn/nutrition_calculator",
      },
    ],
  },
  {
    title: "开源与许可",
    links: [
      {
        label: "GitHub 仓库",
        href: "https://github.com/linzheng99/recipe-art-catalog",
      },
      { label: "来源与许可说明", href: "THIRD_PARTY_NOTICES.md" },
      { label: "插画复用授权", href: "licenses/PROJECT-REUSE.txt" },
      { label: "HowToCook 许可证", href: "licenses/HOWTOCOOK-LICENSE.txt" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="site-footer" id="source">
      <div className="wrap footer-grid">
        {groups.map(({ title, links }) => (
          <section className="footer-column" key={title}>
            <h2>{title}</h2>
            <ul>
              {links.map(({ label, href }) => {
                const external = href.startsWith("https://");
                return (
                  <li key={href}>
                    <a
                      href={external ? href : siteURL(href).href}
                      target={external ? "_blank" : undefined}
                      rel={external ? "noopener noreferrer" : undefined}
                    >
                      <span>{label}</span>
                      {external && <ArrowUpRight aria-hidden="true" />}
                    </a>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        <div className="footer-column footer-identity">
          <a className="footer-brand" href={siteURL().href} lang="en">
            Recipe Art
          </a>
          <p>菜谱插画、餐食搭配与营养参考。</p>
        </div>
      </div>
    </footer>
  );
}
