import { create } from "zustand";
import { PART_SLOTS, PARTS, PREBUILT_BUILDS, getPartById, type Part, type PartSlot } from "@/lib/mockData";

export type CameraPreset = "front34" | "sideWindow" | "motherboard" | "gpuCloseup" | "rearIO" | "reset";
export type Resolution = "1080p" | "1440p" | "4k";
export type UseCase = "gaming" | "workstation" | "creator";

export type SelectedPartsMap = Record<PartSlot, Part>;

function buildDefaultSelection(): SelectedPartsMap {
  const defaultBuild = PREBUILT_BUILDS[1]; // 1440p Value King
  const map = {} as SelectedPartsMap;
  for (const slot of PART_SLOTS) {
    const found =
      defaultBuild.parts.find((p) => p.type === slot) ||
      PARTS.find((p) => p.type === slot)!;
    map[slot] = found;
  }
  return map;
}

interface BuilderState {
  selectedParts: SelectedPartsMap;
  focusedSlot: PartSlot | null;
  activeDrawerSlot: PartSlot;

  // Visual modes
  exploded: boolean;
  sidePanelOpen: boolean;
  rgbMode: boolean;
  rgbColor: string;
  airflowOverlay: boolean;
  cameraPreset: CameraPreset;

  // Benchmark inputs
  resolution: Resolution;
  useCase: UseCase;

  // Actions
  setPart: (slot: PartSlot, part: Part) => void;
  loadBuildByPartIds: (partIds: Partial<Record<PartSlot, string>>) => void;
  loadPresetBuild: (buildId: string) => void;
  setFocusedSlot: (slot: PartSlot | null) => void;
  setActiveDrawerSlot: (slot: PartSlot) => void;
  toggleExploded: () => void;
  toggleSidePanel: () => void;
  toggleRgbMode: () => void;
  setRgbColor: (color: string) => void;
  toggleAirflow: () => void;
  setCameraPreset: (preset: CameraPreset) => void;
  setResolution: (res: Resolution) => void;
  setUseCase: (uc: UseCase) => void;
  resetVisualModes: () => void;
  serializeToQuery: () => string;
  hydrateFromSearchParams: (params: URLSearchParams) => void;
}

export const useBuilderStore = create<BuilderState>((set, get) => ({
  selectedParts: buildDefaultSelection(),
  focusedSlot: null,
  activeDrawerSlot: "gpu",

  exploded: false,
  sidePanelOpen: false,
  rgbMode: true,
  rgbColor: "#06b6d4",
  airflowOverlay: false,
  cameraPreset: "front34",

  resolution: "1440p",
  useCase: "gaming",

  setPart: (slot, part) =>
    set((state) => ({
      selectedParts: { ...state.selectedParts, [slot]: part },
    })),

  loadBuildByPartIds: (partIds) =>
    set((state) => {
      const next = { ...state.selectedParts };
      for (const slot of PART_SLOTS) {
        const part = getPartById(partIds[slot]);
        if (part && part.type === slot) {
          next[slot] = part;
        }
      }
      return { selectedParts: next };
    }),

  loadPresetBuild: (buildId) => {
    const build = PREBUILT_BUILDS.find((b) => b.id === buildId);
    if (!build) return;
    set((state) => {
      const next = { ...state.selectedParts };
      for (const part of build.parts) {
        next[part.type] = part;
      }
      return { selectedParts: next };
    });
  },

  setFocusedSlot: (slot) =>
    set((state) => ({
      focusedSlot: slot,
      activeDrawerSlot: slot ?? state.activeDrawerSlot,
    })),

  setActiveDrawerSlot: (slot) => set({ activeDrawerSlot: slot }),
  toggleExploded: () => set((s) => ({ exploded: !s.exploded })),
  toggleSidePanel: () => set((s) => ({ sidePanelOpen: !s.sidePanelOpen })),
  toggleRgbMode: () => set((s) => ({ rgbMode: !s.rgbMode })),
  setRgbColor: (color) => set({ rgbColor: color }),
  toggleAirflow: () => set((s) => ({ airflowOverlay: !s.airflowOverlay })),
  setCameraPreset: (preset) => set({ cameraPreset: preset }),
  setResolution: (resolution) => set({ resolution }),
  setUseCase: (useCase) => set({ useCase }),
  resetVisualModes: () =>
    set({
      exploded: false,
      sidePanelOpen: false,
      rgbMode: true,
      airflowOverlay: false,
      cameraPreset: "front34",
      focusedSlot: null,
    }),

  serializeToQuery: () => {
    const { selectedParts, resolution, useCase } = get();
    const params = new URLSearchParams();
    for (const slot of PART_SLOTS) {
      params.set(slot, selectedParts[slot].id);
    }
    params.set("res", resolution);
    params.set("use", useCase);
    return params.toString();
  },

  hydrateFromSearchParams: (params) => {
    const buildParam = params.get("build");
    if (buildParam) {
      get().loadPresetBuild(buildParam);
    }

    const preset = params.get("preset");
    if (preset === "gaming") get().loadPresetBuild("gaming-beast");
    else if (preset === "budget") get().loadPresetBuild("budget-starter");
    else if (preset === "workstation") get().loadPresetBuild("value-king");

    const ids: Partial<Record<PartSlot, string>> = {};
    let hasPartParam = false;
    for (const slot of PART_SLOTS) {
      const val = params.get(slot);
      if (val) {
        ids[slot] = val;
        hasPartParam = true;
      }
    }
    if (hasPartParam) {
      get().loadBuildByPartIds(ids);
    }

    const res = params.get("res");
    if (res === "1080p" || res === "1440p" || res === "4k") {
      set({ resolution: res });
    }
    const use = params.get("use");
    if (use === "gaming" || use === "workstation" || use === "creator") {
      set({ useCase: use });
    }
  },
}));
