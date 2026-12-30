"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Activity, ArrowRight, Flame, Gauge, Loader2, ShieldCheck, Zap } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useBuilderStore, type Resolution } from "@/stores/useBuilderStore";
import type { BenchmarkResponse, BenchmarkSourceTag } from "@/lib/benchmarks";

const SOURCE_LABELS: Record<BenchmarkSourceTag, string> = {
  "mongodb-cache": "Cached",
  "curated-baseline": "Verified Baseline",
  "ai-estimate": "AI Estimate",
  "baseline-fallback": "Fallback Baseline",
};

export function BenchmarkPanel() {
  const router = useRouter();
  const selectedParts = useBuilderStore((s) => s.selectedParts);
  const resolution = useBuilderStore((s) => s.resolution);
  const useCase = useBuilderStore((s) => s.useCase);
  const setResolution = useBuilderStore((s) => s.setResolution);
  const serializeToQuery = useBuilderStore((s) => s.serializeToQuery);

  const cpu = selectedParts.cpu;
  const gpu = selectedParts.gpu;
  const ram = selectedParts.ram;
  const cooler = selectedParts.cooling;

  const ramGb = Number(ram.specs?.capacityGb) || 16;
  const ramType = String(ram.specs?.memoryType || "DDR5");

  // Debounce benchmark fetches so rapid clicking doesn't spam the API
  const [debouncedKey, setDebouncedKey] = useState(() =>
    `${cpu.id}|${gpu.id}|${ram.id}|${resolution}|${useCase}`
  );

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedKey(`${cpu.id}|${gpu.id}|${ram.id}|${resolution}|${useCase}`);
    }, 280);
    return () => clearTimeout(t);
  }, [cpu.id, gpu.id, ram.id, resolution, useCase]);

  const { data, isFetching, isError } = useQuery<BenchmarkResponse>({
    queryKey: ["/api/benchmarks", debouncedKey],
    queryFn: async () => {
      const res = await fetch("/api/benchmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cpu: cpu.name,
          gpu: gpu.name,
          ramGb,
          ramType,
          resolution,
          useCase,
          cpuTdp: Number(cpu.specs?.tdp) || undefined,
          gpuTdp: Number(gpu.specs?.tdp) || undefined,
          coolerType: cooler.specs?.coolerType === "aio" ? "aio" : "air",
        }),
      });
      if (!res.ok) throw new Error("Benchmark fetch failed");
      return res.json();
    },
    staleTime: 1000 * 60 * 5,
  });

  const fpsTier = data?.fps[resolution];

  const bar = (label: string, value: number, max: number, accent: string) => {
    const pct = Math.min(100, Math.round((value / max) * 100));
    return (
      <div className="space-y-1">
        <div className="flex justify-between text-xs">
          <span className="text-muted-foreground">{label}</span>
          <span className="font-mono font-bold text-foreground">{value} FPS</span>
        </div>
        <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${accent}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    );
  };

  return (
    <Card className="border-white/10 bg-card/70 backdrop-blur-xl">
      <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-primary" />
          <CardTitle className="text-base font-heading">Live Benchmarks</CardTitle>
          {data && (
            <Badge variant="outline" className="text-[10px] border-primary/40 text-primary">
              {SOURCE_LABELS[data.sources.fps]}
              {data.cached ? " • TTL" : ""}
            </Badge>
          )}
          {isFetching && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
        </div>

        <div className="flex items-center gap-1 rounded-full bg-black/40 p-0.5 border border-white/10">
          {(["1080p", "1440p", "4k"] as Resolution[]).map((res) => (
            <button
              key={res}
              onClick={() => setResolution(res)}
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                resolution === res
                  ? "bg-primary text-black"
                  : "text-muted-foreground hover:text-white"
              }`}
            >
              {res.toUpperCase()}
            </button>
          ))}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {isError && (
          <p className="text-xs text-red-400">Could not load benchmarks right now. Try swapping a part.</p>
        )}

        {data && fpsTier && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {bar("Esports (Valorant / CS2)", fpsTier.esports, 360, "bg-cyan-400")}
              {bar("AAA Raster (Ultra)", fpsTier.aaaRaster, 180, "bg-emerald-400")}
              {bar("AAA Ray Tracing", fpsTier.aaaRT, 140, "bg-violet-400")}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
              <div className="rounded-lg border border-white/10 bg-black/30 p-2.5">
                <div className="text-[10px] uppercase text-muted-foreground">CPU Single</div>
                <div className="font-mono text-sm font-bold">{data.synthetic.cpuSingle}</div>
              </div>
              <div className="rounded-lg border border-white/10 bg-black/30 p-2.5">
                <div className="text-[10px] uppercase text-muted-foreground">CPU Multi</div>
                <div className="font-mono text-sm font-bold">{data.synthetic.cpuMulti.toLocaleString()}</div>
              </div>
              <div className="rounded-lg border border-white/10 bg-black/30 p-2.5">
                <div className="text-[10px] uppercase text-muted-foreground">GPU Score</div>
                <div className="font-mono text-sm font-bold">{data.synthetic.gpuScore.toLocaleString()}</div>
              </div>
              <div className="rounded-lg border border-white/10 bg-black/30 p-2.5">
                <div className="text-[10px] uppercase text-muted-foreground">Productivity</div>
                <div className="text-sm font-bold text-primary">{data.synthetic.productivityTier}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border border-white/10 bg-black/30 p-3 space-y-1">
                <div className="flex items-center justify-between font-medium">
                  <span className="flex items-center gap-1.5">
                    <Gauge className="h-3.5 w-3.5 text-primary" />
                    Bottleneck ({data.bottleneck.type})
                  </span>
                  <span className="font-mono font-bold text-amber-300">{data.bottleneck.percent}%</span>
                </div>
                <p className="text-muted-foreground leading-relaxed">{data.bottleneck.explanation}</p>
              </div>

              <div className="rounded-lg border border-white/10 bg-black/30 p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <Zap className="h-3.5 w-3.5 text-cyan-400" /> Peak Power
                  </span>
                  <span className="font-mono font-bold">{data.power.estimatedPeakWatts}W</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" /> Rec. PSU
                  </span>
                  <span className="font-mono font-bold">{data.power.recommendedPsuWatts}W+</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <Flame className="h-3.5 w-3.5 text-orange-400" /> Cooling
                  </span>
                  <span className="font-medium">{data.power.coolingAdequacy}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-muted-foreground">
              <span>
                Sources: FPS ({SOURCE_LABELS[data.sources.fps]}), Synthetic (
                {SOURCE_LABELS[data.sources.synthetic]}), Power ({SOURCE_LABELS[data.sources.power]}) •
                Confidence: {data.confidence}
              </span>
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs gap-1"
                onClick={() => router.push(`/compare?custom=1&${serializeToQuery()}`)}
              >
                Send to /compare <ArrowRight className="h-3 w-3" />
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
