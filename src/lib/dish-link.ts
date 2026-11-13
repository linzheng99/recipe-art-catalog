export function getDishURL(key: string, currentURL = window.location.href) {
  const url = new URL("./", currentURL);
  url.searchParams.set("dish", key);
  return url.href;
}
