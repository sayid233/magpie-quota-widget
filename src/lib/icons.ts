import { Color, Icon, Image, environment } from "@raycast/api";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const MAGPIE_ICONS_DIR = path.join(os.homedir(), ".config", "magpie", "icons");
const BUNDLED_PROVIDERS_DIR = path.join(environment.assetsPath, "providers");

const iconCache = new Map<string, Image.ImageLike>();

function isMonochromeSvg(filePath: string): boolean {
  try {
    const content = fs.readFileSync(filePath, "utf8");
    return (
      content.includes('fill="#FFFFFF"') &&
      !content.includes("<linearGradient") &&
      !content.includes("<radialGradient")
    );
  } catch {
    return false;
  }
}

function findBundledAsset(
  iconName: string,
): { relative: string; fullPath: string; isSvg: boolean } | null {
  const candidates = [
    `${iconName}.svg`,
    `${iconName}.png`,
    `${iconName}-color.svg`,
    `${iconName}-color.png`,
  ];

  for (const filename of candidates) {
    const fullPath = path.join(BUNDLED_PROVIDERS_DIR, filename);
    if (fs.existsSync(fullPath)) {
      return {
        relative: `providers/${filename}`,
        fullPath,
        isSvg: filename.endsWith(".svg"),
      };
    }
  }
  return null;
}

export function resolveProviderIcon(
  iconKey?: string,
  providerId?: string,
): Image.ImageLike {
  const cacheKey = `${iconKey ?? ""}|${providerId ?? ""}`;
  const cached = iconCache.get(cacheKey);
  if (cached) return cached;

  const trimmed = (iconKey ?? "").trim();

  // 1. Magpie custom cached icon: "file:<hash>.<ext>"
  if (trimmed.startsWith("file:")) {
    const filename = path.basename(trimmed.slice(5));
    const localPath = path.join(MAGPIE_ICONS_DIR, filename);
    if (fs.existsSync(localPath)) {
      const img: Image.ImageLike = {
        source: localPath,
        fallback: Icon.Plug,
      };
      iconCache.set(cacheKey, img);
      return img;
    }
  }

  // 2. Bundled Magpie provider icons in assets/providers/
  const lookupKeys = [trimmed, (providerId ?? "").trim()].filter(Boolean);
  for (const key of lookupKeys) {
    const found = findBundledAsset(key);
    if (found) {
      const img: Image.ImageLike =
        found.isSvg && isMonochromeSvg(found.fullPath)
          ? {
              source: found.relative,
              tintColor: Color.PrimaryText,
              fallback: Icon.Plug,
            }
          : {
              source: found.relative,
              fallback: Icon.Plug,
            };
      iconCache.set(cacheKey, img);
      return img;
    }
  }

  // 3. Remote fallback for future unknown LobeHub-style icon names
  if (trimmed && !trimmed.startsWith("file:")) {
    const img: Image.ImageLike = {
      source: `https://unpkg.com/@lobehub/icons-static-png@latest/dark/${encodeURIComponent(trimmed)}.png`,
      fallback: Icon.Plug,
    };
    iconCache.set(cacheKey, img);
    return img;
  }

  const fallback: Image.ImageLike = Icon.Plug;
  iconCache.set(cacheKey, fallback);
  return fallback;
}
