import { Image } from "@raycast/api";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { resolveProviderIcon } from "./icons";

export const MAGPIE_CONFIG_DIR = path.join(os.homedir(), ".config", "magpie");
export const MAGPIE_CACHE_DIR = path.join(os.homedir(), ".cache", "magpie");

const PROVIDERS_STATE_PATH = path.join(
  MAGPIE_CACHE_DIR,
  "providers-state.json",
);
const PROVIDERS_CONFIG_PATH = path.join(MAGPIE_CONFIG_DIR, "providers.json");
const QUOTAS_PATH = path.join(MAGPIE_CONFIG_DIR, "quotas.json");

interface ProviderLogin {
  user?: string;
  active?: boolean;
  on?: boolean;
}

interface ProviderStateEntry {
  id: string;
  name?: string;
  icon?: string;
  off?: boolean;
  ready?: boolean;
  key?: { set?: boolean };
  account?: {
    user?: string;
    logins?: ProviderLogin[];
  };
}

interface ProvidersStateFile {
  providers?: {
    providers?: ProviderStateEntry[];
  };
}

interface ProvidersConfigFile {
  providers?: Array<{
    id: string;
    name?: string;
    icon?: string;
    off?: boolean;
  }>;
}

interface QuotaWindow {
  name?: string;
  used?: number;
  resetsAt?: string;
  aside?: boolean;
}

interface QuotaRecord {
  at?: string;
  quota?: {
    provider?: string;
    name?: string;
    icon?: string;
    user?: string;
    windows?: QuotaWindow[];
    balance?: string;
    readAt?: string;
  };
}

export interface ProviderQuotaItem {
  id: string;
  name: string;
  icon: Image.ImageLike;
  fraction?: number;
  value: string;
  isStale: boolean;
}

export interface MagpieSnapshot {
  items: ProviderQuotaItem[];
  hasConfigDir: boolean;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function readJsonFile<T>(filePath: string): T | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, "utf8");
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function normalizeIdentity(value?: string): string {
  return (value ?? "").trim().toLowerCase();
}

function pickQuotaRecord(
  providerId: string,
  activeUser: string | undefined,
  quotas: Record<string, QuotaRecord> | null,
): QuotaRecord | null {
  if (!quotas) return null;

  const prefix = `${providerId}/`;
  const candidates: Array<{ key: string; record: QuotaRecord }> = [];

  for (const [key, record] of Object.entries(quotas)) {
    if (!record?.quota) continue;
    if (key.startsWith(prefix) || record.quota.provider === providerId) {
      candidates.push({ key, record });
    }
  }

  if (candidates.length === 0) return null;

  // Prefer the currently active account for multi-account providers.
  const targetUser = normalizeIdentity(activeUser);
  if (targetUser) {
    const activeMatch = candidates.find(({ key, record }) => {
      const keySuffix = key.startsWith(prefix) ? key.slice(prefix.length) : "";
      return (
        normalizeIdentity(record.quota?.user) === targetUser ||
        normalizeIdentity(keySuffix) === targetUser
      );
    });
    if (activeMatch) return activeMatch.record;
  }

  // Fallback: take the most recently updated entry.
  candidates.sort((a, b) => {
    const timeA = a.record.at ?? a.record.quota?.readAt ?? "";
    const timeB = b.record.at ?? b.record.quota?.readAt ?? "";
    return timeB.localeCompare(timeA);
  });

  return candidates[0].record;
}

function computeRemaining(
  windows: QuotaWindow[] | undefined,
  nowMs: number,
): {
  fraction?: number;
  value: string;
  isStale: boolean;
} {
  const valid = (windows ?? []).filter(
    (w): w is QuotaWindow & { used: number } =>
      typeof w.used === "number" && Number.isFinite(w.used),
  );

  if (valid.length === 0) {
    return { fraction: undefined, value: "—", isStale: false };
  }

  // Primary windows are those without `aside: true` (e.g., Total credits, 5 hours, 7 days).
  const primary = valid.filter((w) => !w.aside);
  const pool = primary.length > 0 ? primary : valid;

  const isExpired = (w: QuotaWindow): boolean => {
    if (!w.resetsAt) return false;
    const resetMs = Date.parse(w.resetsAt);
    return Number.isFinite(resetMs) && resetMs < nowMs;
  };

  const nonExpired = pool.filter((w) => !isExpired(w));
  const activePool = nonExpired.length > 0 ? nonExpired : pool;

  // Pick the bottleneck window (highest used => lowest remaining).
  let chosen = activePool[0];
  for (const w of activePool) {
    if (w.used > chosen.used) {
      chosen = w;
    }
  }

  const remainingPct = clamp(100 - chosen.used, 0, 100);
  const stale = isExpired(chosen);

  return {
    fraction: remainingPct / 100,
    value: `${Math.round(remainingPct)}%`,
    isStale: stale,
  };
}

export function loadMagpieQuotas(): MagpieSnapshot {
  const hasConfigDir = fs.existsSync(MAGPIE_CONFIG_DIR);
  if (!hasConfigDir) {
    return { items: [], hasConfigDir: false };
  }

  const stateFile = readJsonFile<ProvidersStateFile>(PROVIDERS_STATE_PATH);
  const configFile = readJsonFile<ProvidersConfigFile>(PROVIDERS_CONFIG_PATH);
  const quotasFile = readJsonFile<Record<string, QuotaRecord>>(QUOTAS_PATH);

  const nowMs = Date.now();
  const stateProviders = stateFile?.providers?.providers;

  type NormalizedProvider = {
    id: string;
    name: string;
    iconKey?: string;
    activeUser?: string;
  };

  const connected: NormalizedProvider[] = [];

  if (Array.isArray(stateProviders) && stateProviders.length > 0) {
    for (const p of stateProviders) {
      if (!p.id || p.off === true || p.ready === false) continue;
      const activeLogin = p.account?.logins?.find((l) => l.active)?.user;
      connected.push({
        id: p.id,
        name: p.name?.trim() || p.id,
        iconKey: p.icon,
        activeUser: activeLogin || p.account?.user,
      });
    }
  } else if (Array.isArray(configFile?.providers)) {
    for (const p of configFile.providers) {
      if (!p.id || p.off === true) continue;
      connected.push({
        id: p.id,
        name: p.name?.trim() || p.id,
        iconKey: p.icon,
      });
    }
  }

  const items: ProviderQuotaItem[] = connected.slice(0, 12).map((provider) => {
    const quotaRecord = pickQuotaRecord(
      provider.id,
      provider.activeUser,
      quotasFile,
    );
    const quota = quotaRecord?.quota;
    const displayName = provider.name || quota?.name || provider.id;
    const iconKey = provider.iconKey || quota?.icon;
    const { fraction, value, isStale } = computeRemaining(
      quota?.windows,
      nowMs,
    );

    return {
      id: provider.id,
      name: displayName,
      icon: resolveProviderIcon(iconKey, provider.id),
      fraction,
      value,
      isStale,
    };
  });

  return { items, hasConfigDir: true };
}
