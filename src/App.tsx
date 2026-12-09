import { useEffect, useLayoutEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Hero } from "@/components/hero";
import { PromptDialog } from "@/components/prompt-dialog";
import { CatalogSection } from "@/components/catalog-section";
import { CategoryOverview } from "@/components/category-overview";
import { MealPlans } from "@/components/meal-plans";
import { DataDialog } from "@/components/site-info";
import { EnergyFormulaDialog } from "@/components/energy-formula-dialog";
import { SiteFooter } from "@/components/site-footer";
import { useCatalogStore } from "@/stores/catalog-store";
import { useTheme } from "@/hooks/use-theme";
import { useSiteNavigation } from "@/hooks/use-site-navigation";
import { siteURL } from "@/lib/site-navigation";

export function App() {
  const resetFilters = useCatalogStore((state) => state.resetFilters);
  const page = useSiteNavigation(resetFilters);
  const home = siteURL().href;
  const categories = siteURL("categories/").href;
  const catalog = siteURL("catalog/").href;
  const meals = siteURL("meals/").href;
  const load = useCatalogStore((state) => state.load);
  const notice = useCatalogStore((state) => state.notice);
  const notify = useCatalogStore((state) => state.notify);
  const { dark, toggle } = useTheme();
  useLayoutEffect(() => {
    if (page !== "catalog" && page !== "categories") return;
    if (useCatalogStore.getState().status !== "ready") void load();
  }, [load, page]);
  useLayoutEffect(() => {
    if (page !== "catalog") return;
    const { syncLocation } = useCatalogStore.getState();
    syncLocation();
    window.addEventListener("popstate", syncLocation);
    return () => window.removeEventListener("popstate", syncLocation);
  }, [page]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => notify(null), 3500);
    return () => window.clearTimeout(timer);
  }, [notice, notify]);
  return (
    <>
      <a className="skip-link" href="#main">
        跳到主要内容
      </a>
      <header className="site-masthead">
        <div className="site-header wrap">
          <nav aria-label="主导航">
            <a
              href={categories}
              aria-current={page === "categories" ? "page" : undefined}
            >
              菜谱分类
            </a>
            <a
              href={catalog}
              aria-current={page === "catalog" ? "page" : undefined}
            >
              插画图鉴
            </a>
            <a
              href={meals}
              aria-current={page === "meals" ? "page" : undefined}
            >
              餐食搭配
            </a>
          </nav>
          <a className="brand" href={home} aria-label="Recipe Art Catalog 首页">
            <span lang="en">Recipe Art</span>
          </a>
          <div className="header-tools">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={dark ? "浅色外观" : "深色外观"}
              title={dark ? "切换为浅色" : "切换为深色"}
              onClick={toggle}
            >
              {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
            </Button>
            <PromptDialog />
            <DataDialog />
            <EnergyFormulaDialog />
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1}>
        {page === "home" && <Hero />}
        {page === "categories" && <CategoryOverview />}
        {page === "catalog" && <CatalogSection />}
        {page === "meals" && <MealPlans />}
      </main>
      <SiteFooter />
      <div
        className="toast-region"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        <AnimatePresence>
          {notice && (
            <motion.p
              className="toast"
              key={notice}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
            >
              {notice}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
