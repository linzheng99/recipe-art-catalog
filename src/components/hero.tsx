import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { siteURL } from "@/lib/site-navigation";

export function Hero() {
  const small = siteURL(
    "assets/landing/platter.7b1b10068242127a.560.webp",
  ).href;
  const large = siteURL(
    "assets/landing/platter.dcc1a0eabbad309e.1080.webp",
  ).href;
  return (
    <section className="landing-hero" aria-labelledby="hero-title">
      <div className="wrap landing-stage">
        <div className="landing-copy">
          <h1 id="hero-title">
            好好吃饭，<span>尽兴生活。</span>
          </h1>
          <p>
            日常吃得均衡，也给喜欢的美味留个位置。今天可以是三文鱼和时蔬，偶尔也来一口汉堡和薯条。来图鉴找一道想做的菜，或挑一套适合今天的搭配。
          </p>
          <div className="landing-actions">
            <Button className="landing-cta" asChild>
              <a href={siteURL("catalog/").href}>
                浏览菜谱 <ArrowUpRight aria-hidden="true" />
              </a>
            </Button>
            <Button className="landing-cta" variant="outline" asChild>
              <a href={siteURL("meals/").href}>查看餐食搭配</a>
            </Button>
          </div>
        </div>
        <img
          className="landing-art"
          src={large}
          srcSet={`${small} 560w, ${large} 1080w`}
          sizes="(max-width: 700px) 92vw, (max-width: 1280px) 53vw, 680px"
          alt="Q 版拼盘，摆着三文鱼、时蔬、米饭和一份迷你汉堡薯条"
          width={1080}
          height={720}
          fetchPriority="high"
        />
      </div>
    </section>
  );
}
