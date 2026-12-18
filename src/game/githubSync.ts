import { executeCustomContentLua, GAT_RP_MUSE_CUSTOM_CONTENT_LUA } from './gatRpMuseImport';

export const GITHUB_SOURCES = [
  {
    id: 'gat_rp_muse',
    label: 'Tgood91/gat-rp-muse',
    file: 'resources/custom/custom_content.lua',
    repoUrl: 'https://github.com/Tgood91/gat-rp-muse/blob/main/resources/custom/custom_content.lua',
    rawUrl: 'https://raw.githubusercontent.com/Tgood91/gat-rp-muse/main/resources/custom/custom_content.lua',
  },
  {
    id: 'tanazolab_weapons',
    label: 'Tgood91/Tanazolab',
    file: 'calgary-gta/WEAPONS-SPECS.md',
    repoUrl: 'https://github.com/Tgood91/Tanazolab/blob/main/calgary-gta/WEAPONS-SPECS.md',
    rawUrl: 'https://raw.githubusercontent.com/Tgood91/Tanazolab/main/calgary-gta/WEAPONS-SPECS.md',
  },
] as const;

export type GitHubSyncState = 'idle' | 'syncing' | 'synced' | 'offline_snapshot';

export interface GitHubSyncReport {
  state: GitHubSyncState;
  lastCheckedAt: string | null;
  gatRpMuseOk: boolean;
  tanazolabOk: boolean;
  message: string;
  customContentLua: string | null;
  vendorCount: number;
  vehicleCount: number;
  firearmCount: number;
  weaponsSpecLines: number;
}

const SYNC_CACHE_KEY = 'calgary_gta_github_sync_v1';

export function loadCachedGitHubSync(): GitHubSyncReport {
  const baseline = executeCustomContentLua(GAT_RP_MUSE_CUSTOM_CONTENT_LUA);
  try {
    const raw = localStorage.getItem(SYNC_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as GitHubSyncReport;
      if (parsed && typeof parsed.message === 'string') {
        return parsed;
      }
    }
  } catch {
    // ignore corrupted cache
  }
  return {
    state: 'offline_snapshot',
    lastCheckedAt: null,
    gatRpMuseOk: false,
    tanazolabOk: false,
    message: 'Bundled snapshot active (tap Sync to check GitHub)',
    customContentLua: null,
    vendorCount: baseline.vendors.length,
    vehicleCount: baseline.vehicles.length,
    firearmCount: baseline.firearms.length,
    weaponsSpecLines: 0,
  };
}

function saveSyncCache(report: GitHubSyncReport): void {
  try {
    localStorage.setItem(SYNC_CACHE_KEY, JSON.stringify(report));
  } catch {
    // ignore quota errors
  }
}

async function fetchRawWithTimeout(url: string, timeoutMs = 4500): Promise<string | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const text = await res.text();
    if (!text || text.trim().length < 20) return null;
    return text;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Attempts a key-free client-side fetch against raw.githubusercontent.com for both
 * upstream Calgary GTA repositories. If private, rate-limited, or offline, cleanly
 * keeps the bundled offline snapshot with zero console errors or broken state.
 */
export async function syncUpstreamGitHub(): Promise<GitHubSyncReport> {
  const [luaText, weaponsMd] = await Promise.all([
    fetchRawWithTimeout(GITHUB_SOURCES[0].rawUrl),
    fetchRawWithTimeout(GITHUB_SOURCES[1].rawUrl),
  ]);

  const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const gatOk = Boolean(luaText && luaText.includes('addVendor'));
  const tanOk = Boolean(weaponsMd && weaponsMd.toLowerCase().includes('glizzy'));

  const luaToParse = gatOk && luaText ? luaText : GAT_RP_MUSE_CUSTOM_CONTENT_LUA;
  const parsed = executeCustomContentLua(luaToParse);

  let state: GitHubSyncState = 'offline_snapshot';
  let message = 'Upstream private/offline — keeping bundled snapshot';
  if (gatOk && tanOk) {
    state = 'synced';
    message = 'Both GitHub repos synced live';
  } else if (gatOk) {
    state = 'synced';
    message = 'gat-rp-muse synced live (local WEAPONS-SPECS active)';
  } else if (tanOk) {
    state = 'synced';
    message = 'Tanazolab WEAPONS-SPECS synced (local Lua active)';
  }

  const report: GitHubSyncReport = {
    state,
    lastCheckedAt: nowStr,
    gatRpMuseOk: gatOk,
    tanazolabOk: tanOk,
    message,
    customContentLua: gatOk && luaText ? luaText : null,
    vendorCount: parsed.vendors.length,
    vehicleCount: parsed.vehicles.length,
    firearmCount: parsed.firearms.length,
    weaponsSpecLines: tanOk && weaponsMd ? weaponsMd.split('\n').length : 0,
  };

  saveSyncCache(report);
  return report;
}
