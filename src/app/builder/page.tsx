"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ListChecks,
  Loader2,
  Search,
  Share2,
  ShoppingCart,
  Sparkles,
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import { PART_SLOTS, PARTS, SLOT_LABELS, type PartSlot } from "@/lib/mockData";
import { checkBuildCompatibility } from "@/lib/compatibility";
import {
  detectPreferredRenderMode,
  saveRenderModePreference,
  type RenderMode,
} from "@/lib/perf-tier";
import { useBuilderStore } from "@/stores/useBuilderStore";
import { ViewportHUD } from "@/components/builder3d/ViewportHUD";
import { LiteBuilderView } from "@/components/builder3d/LiteBuilderView";
import { BenchmarkPanel } from "@/components/builder/BenchmarkPanel";

// Lazy-loaded strictly when Full 3D Mode is active (skipped in Lite Mode)
const PCScene = dynamic(() => import("@/components/builder3d/PCScene"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-[#06090f] text-sm text-muted-foreground gap-2">
      <Loader2 className="h-4 w-4 animate-spin text-primary" /> Loading 3D Viewport...
    </div>
  ),
});

function BuilderStudioInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const selectedParts = useBuilderStore((s) => s.selectedParts);
  const activeDrawerSlot = useBuilderStore((s) => s.activeDrawerSlot);
  const setPart = useBuilderStore((s) => s.setPart);
  const setActiveDrawerSlot = useBuilderStore((s) => s.setActiveDrawerSlot);
  const setFocusedSlot = useBuilderStore((s) => s.setFocusedSlot);
  const serializeToQuery = useBuilderStore((s) => s.serializeToQuery);
  const hydrateFromSearchParams = useBuilderStore((s) => s.hydrateFromSearchParams);
  const loadPresetBuild = useBuilderStore((s) => s.loadPresetBuild);

  const [renderMode, setRenderMode] = useState<RenderMode>("lite");
  const [searchQuery, setSearchQuery] = useState("");
  const [aiDialogOpen, setAiDialogOpen] = useState(false);
  const [aiBudget, setAiBudget] = useState(150000);
  const [aiUseCase, setAiUseCase] = useState<"gaming" | "workstation" | "streaming">("gaming");

  // Detect optimal render mode on mount
  useEffect(() => {
    setRenderMode(detectPreferredRenderMode());
  }, []);

  // Hydrate build from URL params on mount / navigation
  useEffect(() => {
    if (searchParams && searchParams.toString().length > 0) {
      hydrateFromSearchParams(new URLSearchParams(searchParams.toString()));
    }
  }, [searchParams, hydrateFromSearchParams]);

  const toggleRenderMode = () => {
    const next: RenderMode = renderMode === "3d" ? "lite" : "3d";
    setRenderMode(next);
    saveRenderModePreference(next);
  };

  const partsList = useMemo(() => PART_SLOTS.map((slot) => selectedParts[slot]), [selectedParts]);

  const compat = useMemo(() => checkBuildCompatibility(partsList), [partsList]);

  const totalPrice = useMemo(
    () => partsList.reduce((sum, part) => sum + part.price, 0),
    [partsList]
  );

  const drawerParts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return PARTS.filter(
      (p) =>
        p.type === activeDrawerSlot &&
        (!q || p.name.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q))
    );
  }, [activeDrawerSlot, searchQuery]);

  const handleShare = async () => {
    const url = `${window.location.origin}/builder?${serializeToQuery()}`;
    window.history.replaceState(null, "", `/builder?${serializeToQuery()}`);
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: "Share link copied", description: "Your exact 3D build URL is in your clipboard." });
    } catch {
      toast({ title: "URL updated", description: "Copy the address bar link to share this build." });
    }
  };

  const addToCartMutation = useMutation({
    mutationFn: async () => {
      // Attempt to add parts to backend cart; always navigate cleanly to /checkout
      const res = await fetch("/api/parts/browse?limit=50");
      if (res.ok) {
        const data = await res.json();
        const dbParts: Array<{ _id: string; name: string }> = data.parts || [];
        for (const p of partsList) {
          const match = dbParts.find((dp) => dp.name.toLowerCase() === p.name.toLowerCase());
          if (match) {
            await fetch("/api/cart/add", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ partId: match._id, quantity: 1 }),
            });
          }
        }
      }
    },
    onSuccess: () => {
      toast({
        title: "Build queued for request",
        description: "Redirecting to manual PC build request checkout.",
      });
      router.push("/checkout");
    },
    onError: () => {
      router.push("/checkout");
    },
  });

  const aiRecommendMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          budget: Math.round(aiBudget / 100),
          useCase: aiUseCase,
          performance: aiBudget >= 250000 ? "high" : aiBudget >= 100000 ? "mid" : "entry",
        }),
      });
      if (!res.ok) throw new Error("AI recommendation failed");
      return res.json();
    },
    onSuccess: () => {
      // Align studio preset to the requested budget tier for immediate visual update
      if (aiBudget >= 240000) loadPresetBuild("gaming-beast");
      else if (aiBudget >= 100000) loadPresetBuild("value-king");
      else loadPresetBuild("budget-starter");
      setAiDialogOpen(false);
      toast({
        title: "AI build applied",
        description: `Loaded a balanced ${aiUseCase} build targeting ₹${aiBudget.toLocaleString("en-IN")}.`,
      });
    },
    onError: () => {
      if (aiBudget >= 240000) loadPresetBuild("gaming-beast");
      else if (aiBudget >= 100000) loadPresetBuild("value-king");
      else loadPresetBuild("budget-starter");
      setAiDialogOpen(false);
      toast({
        title: "Preset applied",
        description: "AI API unavailable — loaded the closest balanced preset instead.",
      });
    },
  });

  return (
    <div className="min-h-screen bg-transparent flex flex-col">
      <Navbar />

      <main className="flex-1 container mx-auto max-w-screen-2xl px-4 md:px-6 py-6 space-y-6 relative z-10">
        {/* Studio Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-heading font-bold tracking-tight">
              Interactive 3D PC Builder
            </h1>
            <p className="text-sm text-muted-foreground">
              Click any part in the case or drawer to swap in real time with live clearance &amp; benchmark analysis.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Dialog open={aiDialogOpen} onOpenChange={setAiDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm" className="gap-1.5">
                  <Sparkles className="h-4 w-4 text-primary" /> AI Quick Build
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>AI Quick Build Assistant</DialogTitle>
                  <DialogDescription>
                    Pick your target use case and INR budget to instantly populate the 3D builder.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-5 py-2">
                  <div className="flex gap-2">
                    {(["gaming", "workstation", "streaming"] as const).map((uc) => (
                      <Button
                        key={uc}
                        size="sm"
                        variant={aiUseCase === uc ? "default" : "outline"}
                        className="capitalize flex-1"
                        onClick={() => setAiUseCase(uc)}
                      >
                        {uc}
                      </Button>
                    ))}
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Target Budget</span>
                      <span className="font-mono font-bold text-primary">
                        ₹{aiBudget.toLocaleString("en-IN")}
                      </span>
                    </div>
                    <Slider
                      value={[aiBudget]}
                      min={50000}
                      max={400000}
                      step={5000}
                      onValueChange={(v) => setAiBudget(v[0])}
                    />
                  </div>
                  <Button
                    className="w-full"
                    disabled={aiRecommendMutation.isPending}
                    onClick={() => aiRecommendMutation.mutate()}
                  >
                    {aiRecommendMutation.isPending && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Apply Build to 3D Studio
                  </Button>
                </div>
              </DialogContent>
            </Dialog>

            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <Link href="/builder/prebuilt">
                <ListChecks className="h-4 w-4" /> Pre-builts
              </Link>
            </Button>

            <Button variant="outline" size="sm" className="gap-1.5" onClick={handleShare}>
              <Share2 className="h-4 w-4" /> Share
            </Button>
          </div>
        </div>

        {/* Main Studio Grid: Viewport + Part Picker Drawer */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Viewport */}
          <div className="lg:col-span-8 flex flex-col gap-4">
            <div className="relative h-[440px] sm:h-[520px] lg:h-[560px] w-full overflow-hidden rounded-2xl border border-white/10 bg-[#05080d] shadow-2xl">
              <ViewportHUD
                renderMode={renderMode}
                onToggleRenderMode={toggleRenderMode}
                estimatedWatts={compat.estimatedWatts}
                collisionCount={compat.issues.length}
              />

              {renderMode === "3d" ? (
                <PCScene
                  collisions={compat.collisions}
                  estimatedWatts={compat.estimatedWatts}
                  onWebGLError={() => {
                    setRenderMode("lite");
                    toast({
                      title: "Switched to Lite Mode",
                      description: "WebGL context was unavailable, falling back to the 2D schematic.",
                    });
                  }}
                />
              ) : (
                <LiteBuilderView collisions={compat.collisions} />
              )}
            </div>

            {/* Live Compatibility Status Banner */}
            {compat.issues.length > 0 ? (
              <div className="rounded-xl border border-red-500/40 bg-red-950/30 p-3.5 text-sm space-y-1.5">
                <div className="flex items-center gap-2 font-semibold text-red-300">
                  <AlertTriangle className="h-4 w-4" /> Compatibility &amp; Clearance Warnings
                </div>
                <ul className="list-disc list-inside text-xs text-red-200/90 space-y-0.5">
                  {compat.issues.map((issue, idx) => (
                    <li key={idx}>{issue}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 px-4 py-2.5 text-xs text-emerald-300 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-medium">
                  <CheckCircle2 className="h-4 w-4" /> All 8 components are compatible with proper physical clearance.
                </span>
                <span className="font-mono text-emerald-200">
                  Rec. PSU: {compat.recommendedPsuWatts}W+
                </span>
              </div>
            )}
          </div>

          {/* Right Side Part Swap Drawer */}
          <Card className="lg:col-span-4 flex flex-col border-white/10 bg-card/80 backdrop-blur-xl max-h-[680px]">
            <CardHeader className="pb-3 border-b border-white/10">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-heading">Swap Components</CardTitle>
                <span className="font-mono text-lg font-bold text-primary">
                  ₹{totalPrice.toLocaleString("en-IN")}
                </span>
              </div>

              {/* 8-Slot Selector Pills */}
              <div className="flex flex-wrap gap-1.5 pt-2">
                {PART_SLOTS.map((slot) => {
                  const isActive = activeDrawerSlot === slot;
                  const hasIssue = compat.collisions.includes(slot);
                  return (
                    <button
                      key={slot}
                      onClick={() => {
                        setActiveDrawerSlot(slot);
                        setFocusedSlot(slot);
                      }}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-medium border transition-colors ${
                        hasIssue
                          ? "border-red-500/60 bg-red-950/50 text-red-200"
                          : isActive
                            ? "border-primary bg-primary text-black"
                            : "border-white/10 bg-white/5 text-muted-foreground hover:text-white"
                      }`}
                    >
                      {slot === "cooling"
                        ? "Cooler"
                        : slot === "motherboard"
                          ? "Mobo"
                          : slot === "storage"
                            ? "SSD"
                            : slot === "psu"
                              ? "PSU"
                              : slot === "ram"
                                ? "RAM"
                                : slot === "gpu"
                                  ? "GPU"
                                  : slot === "cpu"
                                    ? "CPU"
                                    : "Case"}
                    </button>
                  );
                })}
              </div>

              <div className="relative pt-2">
                <Search className="absolute left-3 top-[19px] h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search ${SLOT_LABELS[activeDrawerSlot]}...`}
                  className="pl-8 h-8 text-xs bg-black/40 border-white/10"
                />
              </div>
            </CardHeader>

            <CardContent className="flex-1 overflow-y-auto p-3 space-y-2">
              {drawerParts.map((part) => {
                const selected = selectedParts[activeDrawerSlot].id === part.id;
                return (
                  <button
                    key={part.id}
                    onClick={() => setPart(activeDrawerSlot, part)}
                    className={`w-full text-left rounded-xl border p-3 transition-all ${
                      selected
                        ? "border-primary bg-primary/10"
                        : "border-white/10 bg-black/30 hover:border-white/25 hover:bg-white/5"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                          {part.name}
                          {selected && <Check className="h-3.5 w-3.5 text-primary shrink-0" />}
                        </div>
                        <p className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5">
                          {part.description}
                        </p>
                      </div>
                      <span className="font-mono text-xs font-bold text-primary shrink-0">
                        ₹{part.price.toLocaleString("en-IN")}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1 mt-2">
                      {Object.entries(part.specs)
                        .slice(0, 4)
                        .map(([k, v]) => (
                          <Badge
                            key={k}
                            variant="secondary"
                            className="text-[10px] px-1.5 py-0 h-4 bg-white/5"
                          >
                            {k}: {String(v)}
                          </Badge>
                        ))}
                    </div>
                  </button>
                );
              })}
              {drawerParts.length === 0 && (
                <div className="py-8 text-center text-xs text-muted-foreground">
                  No matching parts found.
                </div>
              )}
            </CardContent>

            <div className="p-3 border-t border-white/10 space-y-2 bg-black/20">
              <Button
                className="w-full h-10 gap-2 font-semibold"
                disabled={addToCartMutation.isPending}
                onClick={() => addToCartMutation.mutate()}
              >
                {addToCartMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ShoppingCart className="h-4 w-4" />
                )}
                Request Build (₹{totalPrice.toLocaleString("en-IN")})
              </Button>
            </div>
          </Card>
        </div>

        {/* Multi-Source Live Benchmark Panel */}
        <BenchmarkPanel />
      </main>

      <Footer />
    </div>
  );
}

export default function Builder() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground gap-2">
          <Loader2 className="h-4 w-4 animate-spin text-primary" /> Loading PC Builder...
        </div>
      }
    >
      <BuilderStudioInner />
    </Suspense>
  );
}
