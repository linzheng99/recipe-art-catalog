import { ChefHat, ExternalLink } from "lucide-react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Button } from "@/components/ui/button";
import { safeExternalURL } from "@/lib/catalog";
import type { ReferenceRecipe } from "@/lib/catalog";

function RecipeMarkdown({
  text,
  sourceURL,
}: {
  text: string;
  sourceURL: string;
}) {
  return (
    <div className="recipe-markdown">
      <Markdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        disallowedElements={["img"]}
        urlTransform={(value) => {
          try {
            return safeExternalURL(new URL(value, sourceURL).href) ?? "";
          } catch {
            return "";
          }
        }}
        components={{
          a: ({ href, children }) =>
            href ? (
              <a href={href} target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            ) : (
              <span>{children}</span>
            ),
          h1: ({ children }) => <h5>{children}</h5>,
          h2: ({ children }) => <h5>{children}</h5>,
          h3: ({ children }) => <h5>{children}</h5>,
          h4: ({ children }) => <h6>{children}</h6>,
          table: ({ children }) => (
            <div
              className="recipe-table-scroll"
              tabIndex={0}
              aria-label="菜谱原文表格"
            >
              <table>{children}</table>
            </div>
          ),
        }}
      >
        {text}
      </Markdown>
    </div>
  );
}

const sectionNames: Record<string, string> = {
  必备原料和工具: "食材与工具",
  计算: "用量参考",
  操作: "制作步骤",
  附加内容: "烹饪提示",
};

export function RecipeDetails({
  recipes,
  loading = false,
  error = false,
  onRetry,
}: {
  recipes: ReferenceRecipe[];
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
}) {
  return (
    <div className="recipe-details">
      {loading && <p role="status">正在加载菜谱…</p>}
      {error && (
        <div className="mb-6 space-y-3" role="alert">
          <p>菜谱暂时没有加载成功，可以重试或查看原菜谱。</p>
          <Button variant="outline" onClick={onRetry}>
            重新加载菜谱
          </Button>
        </div>
      )}
      {recipes.map((recipe) => {
        const details = recipe.details;
        const wikibooks = recipe.license === "CC-BY-SA-4.0";
        const url = safeExternalURL(
          recipe.url,
          wikibooks ? "en.wikibooks.org" : "github.com",
        );
        const label = `recipe-${recipe.id}`;
        const stars = details?.difficulty?.match(/^★+$/)?.[0];
        const sourceName = wikibooks
          ? "Wikibooks 中文改编 · CC BY-SA 4.0"
          : recipe.entry_type === "generic_food"
            ? "项目整理食品参考"
            : recipe.origin === "project"
              ? "项目整理菜谱"
              : "HowToCook 原菜谱";
        return (
          <section
            key={recipe.id}
            className="recipe-content"
            aria-labelledby={label}
          >
            <div className="recipe-heading">
              <div>
                <p className="eyebrow">{sourceName}</p>
                <h3 id={label}>{recipe.name}</h3>
              </div>
              {url && (
                <Button variant="outline" size="sm" asChild>
                  <a href={url} target="_blank" rel="noopener noreferrer">
                    {recipe.entry_type === "generic_food"
                      ? "查看食品资料"
                      : "查看原菜谱"}
                    <ExternalLink aria-hidden="true" />
                  </a>
                </Button>
              )}
            </div>
            {details ? (
              <>
                {recipe.entry_type !== "generic_food" && (
                  <div className="recipe-difficulty">
                    <ChefHat aria-hidden="true" />
                    <span>烹饪难度</span>
                    <strong
                      aria-label={
                        stars
                          ? `${recipe.origin === "project" ? "项目" : "HowToCook"} 预估难度：${stars.length} 星`
                          : undefined
                      }
                    >
                      {details.difficulty ?? "原文未标注"}
                    </strong>
                    <span className="recipe-meta-note">原文预估</span>
                  </div>
                )}
                {details.introduction && (
                  <div className="recipe-introduction">
                    <RecipeMarkdown
                      text={details.introduction}
                      sourceURL={recipe.url}
                    />
                  </div>
                )}
                <div className="recipe-sections">
                  {details.sections.map((section, index) => (
                    <section
                      className={`recipe-block${["必备原料和工具", "计算"].includes(section.heading) ? " recipe-preparation" : ""}`}
                      key={`${section.heading}-${index}`}
                    >
                      <h4>
                        {sectionNames[section.heading] ?? section.heading}
                      </h4>
                      <RecipeMarkdown
                        text={section.markdown}
                        sourceURL={recipe.url}
                      />
                    </section>
                  ))}
                </div>
              </>
            ) : !loading && !error ? (
              <p className="recipe-missing">
                本站暂未收录这篇菜谱正文，可通过原菜谱链接查看。
              </p>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
