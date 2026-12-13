import { siteURL } from "@/lib/site-navigation";
import type { Artwork } from "./catalog-types";
export function getManifestURL() {
  return siteURL("manifest.json");
}

export function getCatalogURL() {
  return siteURL("manifest-lite.json");
}

export function imageURL(
  item: Artwork,
  size: "256" | "512",
  manifestURL = getManifestURL(),
) {
  const variant = item.variants?.[size];
  if (
    !variant ||
    !/^assets\/food-artwork\/[a-z0-9-]+\.[a-f0-9]{16}\.(256|512)\.webp$/.test(
      variant.path,
    )
  ) {
    throw new Error("Invalid image path");
  }
  return new URL(variant.path, manifestURL).href;
}

export function safeExternalURL(value: string | undefined, hostname?: string) {
  try {
    const url = new URL(value ?? "");
    return url.protocol === "https:" && (!hostname || url.hostname === hostname)
      ? url.href
      : null;
  } catch {
    return null;
  }
}
