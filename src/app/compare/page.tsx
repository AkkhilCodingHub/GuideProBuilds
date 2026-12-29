"use client";

import { Suspense, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PART_SLOTS, PREBUILT_BUILDS, getPartById, type Build, type Part } from "@/lib/mockData";
import { Box, Check, Minus } from "lucide-react";

function buildQuery(parts: Part[]) {
  const params = new URLSearchParams();
  for (const p of parts) params.set(p.type, p.id);
  return params.toString();
}

function CompareInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const customBuild = useMemo<Build | null>(() => {
    if (!searchParams?.get("custom")) return null;
    const parts = PART_SLOTS.map((slot) => getPartById(searchParams.get(slot) || undefined)).filter(
      (p): p is Part => Boolean(p)
    );
    if (parts.length === 0) return null;
    return {
      id: "custom",
      name: "Your 3D Custom Build",
      category: "gaming",
      description: "Live build sent from the Interactive 3D PC Builder.",
      totalPrice: parts.reduce((sum, p) => sum + p.price, 0),
      parts,
    };
  }, [searchParams]);

  const build1 = customBuild ?? PREBUILT_BUILDS[0];
  const build2 = PREBUILT_BUILDS[1];

  const getPartName = (b: Build, type: Part["type"]) =>
    b.parts.find((p) => p.type === type)?.name || "—";

  const is4KCapable = (b: Build) => {
    const gpu = getPartName(b, "gpu");
    return /4090|4080|7900/i.test(gpu);
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />

      <main className="flex-1 py-12 container mx-auto px-4 md:px-8">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-heading font-bold mb-4">Compare Builds</h1>
          <p className="text-muted-foreground">
            Compare your custom 3D configuration against our reference performance tiers.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto">
          <div className="hidden md:flex flex-col gap-4 pt-24">
            {["Price", "CPU", "GPU", "Cooler", "RAM", "Storage", "4K Gaming"].map((label) => (
              <div key={label} className="h-12 flex items-center font-bold text-muted-foreground">
                {label}
              </div>
            ))}
          </div>

          {[
            { build: build1, badge: customBuild ? "Custom 3D" : "Enthusiast", primary: true },
            { build: build2, badge: "Mid-Range", primary: false },
          ].map(({ build, badge, primary }) => (
            <Card
              key={build.id}
              className={
                primary
                  ? "border-primary/50 shadow-lg shadow-primary/5 relative overflow-hidden"
                  : "border-border/50"
              }
            >
              {primary && <div className="absolute top-0 left-0 w-full h-1 bg-primary" />}
              <CardHeader className="pb-2">
                <Badge variant={primary ? "default" : "outline"} className="w-fit mb-2">
                  {badge}
                </Badge>
                <CardTitle className="text-2xl">{build.name}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4 text-sm">
                <div className="h-12 flex items-center text-2xl font-bold font-mono text-primary border-b border-border/50 md:border-none">
                  ₹{build.totalPrice.toLocaleString("en-IN")}
                </div>
                {(["cpu", "gpu", "cooling", "ram", "storage"] as Part["type"][]).map((type) => (
                  <div
                    key={type}
                    className="h-12 flex items-center border-b border-border/50 md:border-none truncate"
                  >
                    <span className="md:hidden font-bold mr-2 uppercase">{type}:</span>
                    <span className="truncate">{getPartName(build, type)}</span>
                  </div>
                ))}
                <div className="h-12 flex items-center gap-2 border-b border-border/50 md:border-none">
                  <span className="md:hidden font-bold text-foreground mr-2">4K Gaming:</span>
                  {is4KCapable(build) ? (
                    <span className="text-emerald-400 flex items-center gap-1.5">
                      <Check className="h-5 w-5" /> Excellent
                    </span>
                  ) : (
                    <span className="text-amber-400 flex items-center gap-1.5">
                      <Minus className="h-5 w-5" /> Playable (1440p Sweet Spot)
                    </span>
                  )}
                </div>
                <Button
                  className="mt-6 w-full gap-1.5"
                  variant={primary ? "default" : "outline"}
                  onClick={() => router.push(`/builder?${buildQuery(build.parts)}`)}
                >
                  <Box className="h-4 w-4" /> Customize in 3D
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}

export default function Compare() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <CompareInner />
    </Suspense>
  );
}
