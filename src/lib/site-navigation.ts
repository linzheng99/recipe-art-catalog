const entryPage =
  typeof document === "undefined"
    ? undefined
    : document.documentElement.dataset.page;

// 站点根目录在入口加载时确定，切换路由后图片和 JSON 仍从同一目录读取。
const siteRoot =
  typeof document === "undefined"
    ? undefined
    : new URL(
        entryPage && entryPage !== "home" ? "../" : "./",
        window.location.href,
      );

const paths = {
  home: "",
  categories: "categories/",
  catalog: "catalog/",
  meals: "meals/",
} as const;

export type SitePage = keyof typeof paths;

export function siteURL(path = "") {
  return new URL(path, siteRoot ?? new URL("./", window.location.href));
}

export function pageForURL(url: URL): SitePage | undefined {
  for (const page of Object.keys(paths) as SitePage[]) {
    const route = siteURL(paths[page]);
    if (
      url.origin === route.origin &&
      (url.pathname === route.pathname ||
        url.pathname === route.pathname + "index.html")
    )
      return page;
  }
}

export function getPage(): SitePage {
  return typeof window === "undefined"
    ? "home"
    : (pageForURL(new URL(window.location.href)) ?? "home");
}

export function normalizeLegacyPage() {
  if (getPage() !== "home") return;
  const current = new URL(location.href);
  const hasDish = current.searchParams.has("dish");
  const section = current.hash;
  if (!hasDish && section !== "#catalog" && section !== "#meals") return;

  const target = siteURL(
    hasDish || section === "#catalog" ? "catalog/" : "meals/",
  );
  target.search = current.search;
  window.history.replaceState(null, "", target);
}
