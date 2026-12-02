export const TOPO_EXPLORER_DRAWER_WIDTH_KEY = "ocs-topo-explorer-drawer-width";
export const TOPO_PF_SIDEBAR_WIDTH_KEY = "ocs-pf-topo-sidebar-width";

export function readStoredDrawerWidth(key: string, fallback: string): string {
  if (typeof sessionStorage === "undefined") {
    return fallback;
  }
  const stored = sessionStorage.getItem(key);
  return stored?.trim() ? stored : fallback;
}

export function storeDrawerWidth(key: string, widthPx: number): void {
  if (typeof sessionStorage === "undefined") {
    return;
  }
  sessionStorage.setItem(key, `${Math.round(widthPx)}px`);
}