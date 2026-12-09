import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { getPage, pageForURL } from "@/lib/site-navigation";

const titles = {
  home: "Recipe Art Catalog · 菜谱插画图鉴",
  categories: "菜谱分类 · Recipe Art Catalog",
  catalog: "菜谱图鉴 · Recipe Art Catalog",
  meals: "日常餐食搭配 · Recipe Art Catalog",
};

export function useSiteNavigation(onBrowseCategory: () => void) {
  const [page, setPage] = useState(getPage);
  const focusMain = useRef(false);

  useEffect(() => {
    function followLink(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        !(event.target instanceof Element)
      )
        return;
      const link = event.target.closest<HTMLAnchorElement>("a[href]");
      if (
        !link ||
        (link.target && link.target !== "_self") ||
        link.hasAttribute("download")
      )
        return;
      const url = new URL(link.href);
      const next = pageForURL(url);
      const current = getPage();
      if (!next || url.hash || next === current) return;
      if (url.search && next !== "catalog") return;
      event.preventDefault();
      if (current === "categories" && next === "catalog") onBrowseCategory();
      window.history.pushState(null, "", url);
      focusMain.current = true;
      setPage(next);
    }
    const syncPage = () => setPage(getPage());
    document.addEventListener("click", followLink);
    window.addEventListener("popstate", syncPage);
    return () => {
      document.removeEventListener("click", followLink);
      window.removeEventListener("popstate", syncPage);
    };
  }, [onBrowseCategory]);

  useLayoutEffect(() => {
    document.title = titles[page];
    if (focusMain.current) {
      focusMain.current = false;
      document.getElementById("main")?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [page]);

  return page;
}
