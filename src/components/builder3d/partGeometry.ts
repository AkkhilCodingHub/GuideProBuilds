import type { Part, PartSlot } from "@/lib/mockData";
import type { CameraPreset } from "@/stores/useBuilderStore";

export type Vec3 = [number, number, number];

export interface CameraTarget {
  position: Vec3;
  target: Vec3;
}

export const CAMERA_PRESETS: Record<CameraPreset, CameraTarget> = {
  front34: { position: [3.6, 1.5, 3.8], target: [0, 0.1, 0] },
  sideWindow: { position: [0.2, 0.25, 4.4], target: [0, 0.1, 0] },
  motherboard: { position: [-0.25, 0.45, 2.5], target: [-0.35, 0.3, -0.3] },
  gpuCloseup: { position: [0.9, -0.3, 2.2], target: [0.1, -0.28, -0.15] },
  rearIO: { position: [-3.9, 0.8, 1.8], target: [-0.8, 0.15, -0.15] },
  reset: { position: [3.6, 1.5, 3.8], target: [0, 0.1, 0] },
};

export const SLOT_CAMERA_TARGET: Record<PartSlot, CameraTarget> = {
  case: CAMERA_PRESETS.front34,
  motherboard: CAMERA_PRESETS.motherboard,
  cpu: { position: [-0.25, 0.55, 2.0], target: [-0.38, 0.48, -0.38] },
  cooling: { position: [0.1, 0.72, 2.25], target: [-0.35, 0.52, -0.2] },
  ram: { position: [0.35, 0.55, 2.05], target: [0.12, 0.48, -0.3] },
  gpu: CAMERA_PRESETS.gpuCloseup,
  storage: { position: [0.15, 0.05, 2.1], target: [-0.1, -0.05, -0.35] },
  psu: { position: [0.6, -1.0, 2.8], target: [-0.35, -0.95, -0.2] },
};

/**
 * Base anchor positions inside the mid-tower chassis (centered at origin).
 * Exploded view offsets slide parts cleanly outward along X/Y/Z axes.
 */
export const SLOT_ANCHORS: Record<PartSlot, { base: Vec3; explodedOffset: Vec3 }> = {
  case: { base: [0, 0, 0], explodedOffset: [0, 0, -0.4] },
  motherboard: { base: [-0.3, 0.15, -0.48], explodedOffset: [-0.9, 0.15, -0.45] },
  cpu: { base: [-0.36, 0.46, -0.4], explodedOffset: [-0.9, 0.45, 0.15] },
  cooling: { base: [-0.36, 0.46, -0.22], explodedOffset: [-0.6, 1.15, 0.65] },
  ram: { base: [0.12, 0.48, -0.36], explodedOffset: [0.45, 0.65, 0.65] },
  gpu: { base: [-0.08, -0.25, -0.18], explodedOffset: [0.65, -0.15, 1.2] },
  storage: { base: [-0.12, -0.02, -0.41], explodedOffset: [-0.1, 0.0, 0.9] },
  psu: { base: [-0.35, -0.92, -0.15], explodedOffset: [-1.1, -1.25, 0.5] },
};

export function getCaseDimensions(pcCase: Part): { w: number; h: number; d: number; color: string } {
  const form = String(pcCase.specs?.formFactor || "ATX").toUpperCase();
  const color = String(pcCase.specs?.color || "#101620");
  if (form === "MATX") return { w: 2.1, h: 2.25, d: 1.38, color };
  if (form === "ITX") return { w: 1.85, h: 1.95, d: 1.25, color };
  return { w: 2.3, h: 2.55, d: 1.5, color };
}

export function getMoboDimensions(mobo: Part): { w: number; h: number } {
  const form = String(mobo.specs?.formFactor || "ATX").toUpperCase();
  if (form === "MATX") return { w: 1.15, h: 1.18 };
  if (form === "ITX") return { w: 0.92, h: 0.92 };
  return { w: 1.28, h: 1.52 };
}

export function getGpuDimensions(gpu: Part): { length: number; height: number; depth: number; color: string } {
  const lengthMm = Number(gpu.specs?.lengthMm) || 280;
  const slots = Number(gpu.specs?.slots) || 2.5;
  const length = Math.max(0.82, Math.min(1.82, lengthMm / 205));
  const height = Math.max(0.24, Math.min(0.46, slots * 0.115));
  const color = String(gpu.specs?.color || "#1e293b");
  return { length, height, depth: 0.54, color };
}

export function getRamSticks(ram: Part): number {
  const sticks = Number(ram.specs?.sticks);
  return sticks === 4 ? 4 : 2;
}

export function isAioCooler(cooler: Part): boolean {
  return String(cooler.specs?.coolerType || "").toLowerCase() === "aio";
}

export function getCoolerHeightScale(cooler: Part): number {
  const mm = Number(cooler.specs?.heightMm) || 155;
  return Math.max(0.25, Math.min(0.65, mm / 310));
}
