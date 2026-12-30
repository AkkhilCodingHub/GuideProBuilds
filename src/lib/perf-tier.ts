export type RenderMode = "3d" | "lite";

const STORAGE_KEY = "guidepro:render-mode";

interface NetworkInfo {
  saveData?: boolean;
  effectiveType?: string;
}

/**
 * Lightweight runtime detector deciding between Full 3D (Three.js + R3F)
 * and Lite Mode (fast 2D interactive schematic without downloading WebGL chunks).
 */
export function detectPreferredRenderMode(): RenderMode {
  if (typeof window === "undefined") return "lite";

  // Manual user override always wins
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "3d" || saved === "lite") return saved;
  } catch {
    // Ignore storage errors (e.g. private browsing)
  }

  // Respect reduced motion preference
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    return "lite";
  }

  // Narrow mobile viewports default to Lite for speed
  if (window.innerWidth < 768) {
    return "lite";
  }

  // Network saver / slow connection check
  const nav = navigator as Navigator & {
    connection?: NetworkInfo;
    deviceMemory?: number;
  };

  if (nav.connection?.saveData) return "lite";
  if (nav.connection?.effectiveType && ["slow-2g", "2g", "3g"].includes(nav.connection.effectiveType)) {
    return "lite";
  }

  // Low-spec hardware check
  if (typeof nav.deviceMemory === "number" && nav.deviceMemory <= 4) return "lite";
  if (typeof nav.hardwareConcurrency === "number" && nav.hardwareConcurrency <= 4) return "lite";

  return "3d";
}

export function saveRenderModePreference(mode: RenderMode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Ignore storage errors
  }
}
