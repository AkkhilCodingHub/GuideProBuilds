import type { PartSlot } from "@/lib/mockData";

export interface CompatPart {
  type: string;
  name?: string;
  specs?: Record<string, any>;
  compatibility?: string[];
}

export interface CompatibilityResult {
  compatible: boolean;
  issues: string[];
  collisions: PartSlot[];
  estimatedWatts: number;
  recommendedPsuWatts: number;
}

function toNumber(val: unknown, fallback = 0): number {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string") {
    const parsed = parseFloat(val.replace(/[^\d.]/g, ""));
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

/**
 * Shared pure compatibility & physical clearance checker used both client-side
 * (instant 3D collision highlights) and server-side (POST /api/compatibility/check).
 */
export function checkBuildCompatibility(parts: CompatPart[]): CompatibilityResult {
  const issues: string[] = [];
  const collisions = new Set<PartSlot>();
  let compatible = true;

  const byType = (type: string) => parts.find((p) => p.type === type);
  const cpu = byType("cpu");
  const motherboard = byType("motherboard");
  const ram = byType("ram");
  const gpu = byType("gpu");
  const psu = byType("psu");
  const cooler = byType("cooling");
  const pcCase = byType("case");

  // CPU <-> Motherboard socket
  if (cpu && motherboard) {
    const cpuSocket = cpu.specs?.socket;
    const moboSocket = motherboard.specs?.socket;
    if (cpuSocket && moboSocket && cpuSocket !== moboSocket) {
      issues.push(`CPU socket (${cpuSocket}) does not match motherboard socket (${moboSocket}).`);
      collisions.add("cpu");
      collisions.add("motherboard");
      compatible = false;
    }
  }

  // RAM <-> Motherboard memory generation
  if (ram && motherboard) {
    const ramType = ram.specs?.memoryType || ram.specs?.type;
    const moboMem = motherboard.specs?.memoryType;
    if (ramType && moboMem && String(ramType).toUpperCase() !== String(moboMem).toUpperCase()) {
      issues.push(`RAM type (${ramType}) is incompatible with motherboard memory (${moboMem}).`);
      collisions.add("ram");
      collisions.add("motherboard");
      compatible = false;
    }
  }

  // CPU <-> Cooler socket
  if (cpu && cooler) {
    const cpuSocket = cpu.specs?.socket;
    const coolerCompat = cooler.compatibility || [];
    if (cpuSocket && coolerCompat.length > 0 && !coolerCompat.includes(String(cpuSocket))) {
      issues.push(`CPU cooler does not list support for ${cpuSocket} socket.`);
      collisions.add("cooling");
      collisions.add("cpu");
      compatible = false;
    }
  }

  // Motherboard form factor <-> Case clearance
  if (motherboard && pcCase) {
    const moboForm = String(motherboard.specs?.formFactor || "").trim();
    const supportedRaw = pcCase.specs?.supportedFormFactors;
    const supported =
      typeof supportedRaw === "string"
        ? supportedRaw.split(",").map((s) => s.trim().toUpperCase())
        : Array.isArray(supportedRaw)
          ? supportedRaw.map((s) => String(s).trim().toUpperCase())
          : [];
    if (moboForm && supported.length > 0 && !supported.includes(moboForm.toUpperCase())) {
      issues.push(`${moboForm} motherboard does not fit inside ${pcCase.name || "selected case"} (supports ${supported.join(", ")}).`);
      collisions.add("motherboard");
      collisions.add("case");
      compatible = false;
    }
  }

  // GPU length <-> Case clearance
  if (gpu && pcCase) {
    const gpuLen = toNumber(gpu.specs?.lengthMm);
    const maxGpuLen = toNumber(pcCase.specs?.maxGpuLengthMm);
    if (gpuLen > 0 && maxGpuLen > 0 && gpuLen > maxGpuLen) {
      issues.push(`GPU length (${gpuLen}mm) exceeds case clearance (${maxGpuLen}mm max).`);
      collisions.add("gpu");
      collisions.add("case");
      compatible = false;
    }
  }

  // Cooler height <-> Case clearance
  if (cooler && pcCase) {
    const coolerHeight = toNumber(cooler.specs?.heightMm);
    const maxCoolerHeight = toNumber(pcCase.specs?.maxCoolerHeightMm);
    if (coolerHeight > 0 && maxCoolerHeight > 0 && coolerHeight > maxCoolerHeight) {
      issues.push(`Cooler height (${coolerHeight}mm) exceeds case clearance (${maxCoolerHeight}mm max).`);
      collisions.add("cooling");
      collisions.add("case");
      compatible = false;
    }
  }

  // Estimated power & PSU headroom
  const cpuTdp = cpu ? toNumber(cpu.specs?.tdp, 125) : 0;
  const gpuTdp = gpu ? toNumber(gpu.specs?.tdp, 180) : 0;
  const baseSystem = 90;
  const estimatedWatts = Math.round(baseSystem + cpuTdp + gpuTdp);
  const recommendedPsuWatts = Math.ceil((estimatedWatts * 1.25) / 50) * 50;

  if (psu) {
    const psuWattage = toNumber(psu.specs?.wattage);
    if (psuWattage > 0 && estimatedWatts > psuWattage * 0.85) {
      issues.push(
        `PSU (${psuWattage}W) has tight headroom for ~${estimatedWatts}W peak draw. Recommended: ${recommendedPsuWatts}W+.`
      );
      collisions.add("psu");
    }
  }

  return {
    compatible,
    issues,
    collisions: Array.from(collisions),
    estimatedWatts,
    recommendedPsuWatts,
  };
}
