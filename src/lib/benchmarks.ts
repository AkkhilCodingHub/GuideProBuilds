import { z } from "zod";
import { generateText } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { connectToDatabase } from "@/lib/db";
import { BenchmarkCache } from "@/shared/schema";

export const benchmarkRequestSchema = z.object({
  cpu: z.string().min(1),
  gpu: z.string().min(1),
  ramGb: z.number().int().min(4).max(512),
  ramType: z.string().min(2).default("DDR5"),
  resolution: z.enum(["1080p", "1440p", "4k"]).default("1440p"),
  useCase: z.enum(["gaming", "workstation", "creator"]).default("gaming"),
  cpuTdp: z.number().optional(),
  gpuTdp: z.number().optional(),
  coolerType: z.enum(["air", "aio"]).optional(),
});

export type BenchmarkRequest = z.infer<typeof benchmarkRequestSchema>;

export type BenchmarkSourceTag =
  | "mongodb-cache"
  | "curated-baseline"
  | "ai-estimate"
  | "baseline-fallback";

export interface FpsTier {
  esports: number;
  aaaRaster: number;
  aaaRT: number;
}

export interface BenchmarkResponse {
  cacheKey: string;
  cached: boolean;
  updatedAt: string;
  confidence: "high" | "medium" | "low";
  sources: {
    fps: BenchmarkSourceTag;
    synthetic: BenchmarkSourceTag;
    bottleneck: BenchmarkSourceTag;
    power: BenchmarkSourceTag;
  };
  fps: {
    "1080p": FpsTier;
    "1440p": FpsTier;
    "4k": FpsTier;
  };
  synthetic: {
    cpuSingle: number;
    cpuMulti: number;
    gpuScore: number;
    productivityTier: "Entry" | "Mainstream" | "Prosumer" | "Workstation" | "Flagship";
  };
  bottleneck: {
    percent: number;
    type: "balanced" | "cpu-bound" | "gpu-bound";
    explanation: string;
  };
  power: {
    estimatedPeakWatts: number;
    recommendedPsuWatts: number;
    coolingAdequacy: "Optimal" | "Adequate" | "Consider Upgrade";
  };
}

interface CpuEntry {
  match: RegExp;
  single: number;
  multi: number;
  tdp: number;
}

interface GpuEntry {
  match: RegExp;
  score: number;
  tdp: number;
  rtFactor: number;
}

// Curated deterministic relative baseline dataset (normalized to modern desktop reference points)
const CPU_BASELINE: CpuEntry[] = [
  { match: /14900|13900/i, single: 2220, multi: 39500, tdp: 253 },
  { match: /7950x3d/i, single: 2110, multi: 36800, tdp: 120 },
  { match: /7800x3d/i, single: 2050, multi: 18500, tdp: 120 },
  { match: /14700|13700/i, single: 2100, multi: 30500, tdp: 253 },
  { match: /13600|14600/i, single: 2020, multi: 24100, tdp: 181 },
  { match: /7600/i, single: 1890, multi: 14800, tdp: 65 },
  { match: /5600/i, single: 1520, multi: 11400, tdp: 65 },
];

const GPU_BASELINE: GpuEntry[] = [
  { match: /4090/i, score: 35800, tdp: 450, rtFactor: 0.72 },
  { match: /4080/i, score: 28200, tdp: 320, rtFactor: 0.7 },
  { match: /4070\s*ti/i, score: 23400, tdp: 285, rtFactor: 0.68 },
  { match: /4070\s*super/i, score: 21400, tdp: 220, rtFactor: 0.67 },
  { match: /4070/i, score: 17900, tdp: 200, rtFactor: 0.66 },
  { match: /7800\s*xt/i, score: 19600, tdp: 263, rtFactor: 0.48 },
  { match: /7900\s*xtx/i, score: 29800, tdp: 355, rtFactor: 0.5 },
  { match: /4060\s*ti/i, score: 13800, tdp: 160, rtFactor: 0.63 },
  { match: /4060/i, score: 11100, tdp: 115, rtFactor: 0.6 },
];

function buildCacheKey(req: BenchmarkRequest): string {
  return [
    req.cpu.toLowerCase().trim(),
    req.gpu.toLowerCase().trim(),
    req.ramGb,
    req.ramType.toLowerCase().trim(),
    req.resolution,
    req.useCase,
  ].join("|");
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      }
    );
  });
}

function computeFromBaseline(req: BenchmarkRequest): {
  result: BenchmarkResponse;
  matchedBoth: boolean;
} {
  const cpuHit = CPU_BASELINE.find((c) => c.match.test(req.cpu));
  const gpuHit = GPU_BASELINE.find((g) => g.match.test(req.gpu));

  const cpu = cpuHit ?? { single: 1750, multi: 15000, tdp: req.cpuTdp ?? 125 };
  const gpu = gpuHit ?? { score: 14500, tdp: req.gpuTdp ?? 200, rtFactor: 0.58 };
  const matchedBoth = Boolean(cpuHit && gpuHit);

  const ramBonus = req.ramType.toUpperCase() === "DDR5" ? 1.05 : 1.0;
  const capBonus = req.ramGb >= 32 ? 1.03 : req.ramGb <= 12 ? 0.9 : 1.0;
  const cpuEff = cpu.single * ramBonus * capBonus;

  const gpuPerf = gpu.score / 100; // ~111..358
  const cpuFactor = cpuEff / 1900;

  const clampFps = (n: number) => Math.max(24, Math.min(480, Math.round(n)));

  const fps1080Esports = clampFps(Math.min(gpuPerf * 2.15, cpuFactor * 360));
  const fps1080Raster = clampFps(Math.min(gpuPerf * 0.62, cpuFactor * 165));
  const fps1080RT = clampFps(fps1080Raster * gpu.rtFactor);

  const fps1440Esports = clampFps(Math.min(gpuPerf * 1.65, cpuFactor * 315));
  const fps1440Raster = clampFps(gpuPerf * 0.45);
  const fps1440RT = clampFps(fps1440Raster * gpu.rtFactor);

  const fps4kEsports = clampFps(gpuPerf * 0.98);
  const fps4kRaster = clampFps(gpuPerf * 0.27);
  const fps4kRT = clampFps(fps4kRaster * gpu.rtFactor * 0.94);

  // Bottleneck estimation by resolution
  const gpuWeight = req.resolution === "1080p" ? 1.0 : req.resolution === "1440p" ? 1.32 : 1.75;
  const ratio = (cpuFactor * 1.15) / ((gpuPerf / 210) * (1 / gpuWeight));
  let type: BenchmarkResponse["bottleneck"]["type"] = "balanced";
  let percent = 4;
  let explanation = `Well-balanced pairing for ${req.resolution} ${req.useCase}. Neither component severely limits the other.`;

  if (ratio < 0.85) {
    type = "cpu-bound";
    percent = Math.min(35, Math.round((1 - ratio) * 45));
    explanation = `At ${req.resolution}, the CPU may limit peak frame rates in high-refresh games with this GPU. Consider stepping up to ${req.resolution === "1080p" ? "1440p" : "a faster CPU"}.`;
  } else if (ratio > 1.38) {
    type = "gpu-bound";
    percent = Math.min(30, Math.round((ratio - 1.2) * 28));
    explanation = `At ${req.resolution}, the GPU is the primary limiter — ideal for AAA visual quality and smooth frame pacing.`;
  }

  const combinedScore = cpu.multi * 0.45 + gpu.score * 0.55 + req.ramGb * 120;
  let productivityTier: BenchmarkResponse["synthetic"]["productivityTier"] = "Mainstream";
  if (combinedScore >= 36000) productivityTier = "Flagship";
  else if (combinedScore >= 26000) productivityTier = "Workstation";
  else if (combinedScore >= 19000) productivityTier = "Prosumer";
  else if (combinedScore < 13000) productivityTier = "Entry";

  const cpuTdp = req.cpuTdp ?? cpu.tdp;
  const gpuTdp = req.gpuTdp ?? gpu.tdp;
  const estimatedPeakWatts = Math.round(90 + cpuTdp + gpuTdp);
  const recommendedPsuWatts = Math.ceil((estimatedPeakWatts * 1.25) / 50) * 50;

  let coolingAdequacy: BenchmarkResponse["power"]["coolingAdequacy"] = "Optimal";
  if (cpuTdp >= 200 && req.coolerType === "air") coolingAdequacy = "Consider Upgrade";
  else if (cpuTdp >= 150 && req.coolerType === "air") coolingAdequacy = "Adequate";

  const srcTag: BenchmarkSourceTag = matchedBoth ? "curated-baseline" : "baseline-fallback";

  return {
    matchedBoth,
    result: {
      cacheKey: buildCacheKey(req),
      cached: false,
      updatedAt: new Date().toISOString(),
      confidence: matchedBoth ? "high" : "low",
      sources: {
        fps: srcTag,
        synthetic: srcTag,
        bottleneck: srcTag,
        power: "curated-baseline",
      },
      fps: {
        "1080p": { esports: fps1080Esports, aaaRaster: fps1080Raster, aaaRT: fps1080RT },
        "1440p": { esports: fps1440Esports, aaaRaster: fps1440Raster, aaaRT: fps1440RT },
        "4k": { esports: fps4kEsports, aaaRaster: fps4kRaster, aaaRT: fps4kRT },
      },
      synthetic: {
        cpuSingle: Math.round(cpu.single * ramBonus),
        cpuMulti: Math.round(cpu.multi * capBonus),
        gpuScore: Math.round(gpu.score),
        productivityTier,
      },
      bottleneck: { percent, type, explanation },
      power: { estimatedPeakWatts, recommendedPsuWatts, coolingAdequacy },
    },
  };
}

async function fetchGeminiEstimate(req: BenchmarkRequest): Promise<Partial<BenchmarkResponse> | null> {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!apiKey || apiKey === "your_gemini_api_key_here") return null;

  const google = createGoogleGenerativeAI({ apiKey });
  const model = google("gemini-1.5-flash");

  const prompt = `Estimate realistic PC gaming/workstation benchmarks for:
CPU: ${req.cpu}
GPU: ${req.gpu}
RAM: ${req.ramGb}GB ${req.ramType}
Target: ${req.resolution} ${req.useCase}

Return ONLY valid JSON with this shape:
{
  "fps": {
    "1080p": { "esports": number, "aaaRaster": number, "aaaRT": number },
    "1440p": { "esports": number, "aaaRaster": number, "aaaRT": number },
    "4k": { "esports": number, "aaaRaster": number, "aaaRT": number }
  },
  "synthetic": { "cpuSingle": number, "cpuMulti": number, "gpuScore": number },
  "bottleneck": { "percent": number, "type": "balanced" | "cpu-bound" | "gpu-bound", "explanation": string }
}`;

  const { text } = await generateText({ model, prompt });
  const cleaned = text.replace(/```json\n?|\n?```/g, "").trim();
  const parsed = JSON.parse(cleaned);
  return parsed;
}

export async function getAggregatedBenchmarks(req: BenchmarkRequest): Promise<BenchmarkResponse> {
  const cacheKey = buildCacheKey(req);

  // 1. Check MongoDB cache first (gracefully skipped if DB unavailable)
  const [cacheSettlement] = await Promise.allSettled([
    withTimeout(
      (async () => {
        await connectToDatabase();
        return BenchmarkCache.findOne({ cacheKey }).lean();
      })(),
      1500,
      "BenchmarkCache lookup"
    ),
  ]);

  if (cacheSettlement.status === "fulfilled" && cacheSettlement.value?.payload) {
    const cachedPayload = cacheSettlement.value.payload as BenchmarkResponse;
    return {
      ...cachedPayload,
      cached: true,
      sources: {
        fps: "mongodb-cache",
        synthetic: "mongodb-cache",
        bottleneck: "mongodb-cache",
        power: "mongodb-cache",
      },
    };
  }

  // 2. Deterministic baseline + optional Gemini AI estimate when SKU isn't in curated table
  const { result: baseline, matchedBoth } = computeFromBaseline(req);
  let finalResult: BenchmarkResponse = baseline;

  if (!matchedBoth) {
    const [aiSettlement] = await Promise.allSettled([
      withTimeout(fetchGeminiEstimate(req), 4500, "Gemini estimate"),
    ]);

    if (aiSettlement.status === "fulfilled" && aiSettlement.value?.fps) {
      finalResult = {
        ...baseline,
        confidence: "medium",
        fps: aiSettlement.value.fps,
        synthetic: {
          ...baseline.synthetic,
          ...(aiSettlement.value.synthetic ?? {}),
        },
        bottleneck: aiSettlement.value.bottleneck ?? baseline.bottleneck,
        sources: {
          fps: "ai-estimate",
          synthetic: "ai-estimate",
          bottleneck: "ai-estimate",
          power: baseline.sources.power,
        },
      };
    }
  }

  // Fire-and-forget cache write (never fail response if DB write fails)
  Promise.allSettled([
    withTimeout(
      (async () => {
        await connectToDatabase();
        await BenchmarkCache.findOneAndUpdate(
          { cacheKey },
          { cacheKey, payload: finalResult, updatedAt: new Date() },
          { upsert: true }
        );
      })(),
      1500,
      "BenchmarkCache write"
    ),
  ]).catch(() => undefined);

  return finalResult;
}
