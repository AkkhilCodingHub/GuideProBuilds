"use client";

import { motion } from "framer-motion";
import {
  Camera,
  Cpu,
  Layers,
  PanelLeftOpen,
  RotateCcw,
  Sparkles,
  Wind,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useBuilderStore, type CameraPreset } from "@/stores/useBuilderStore";
import type { RenderMode } from "@/lib/perf-tier";

interface ViewportHUDProps {
  renderMode: RenderMode;
  onToggleRenderMode: () => void;
  estimatedWatts: number;
  collisionCount: number;
}

const RGB_SWATCHES = ["#06b6d4", "#a855f7", "#22c55e", "#f43f5e", "#f59e0b", "#ffffff"];

const CAMERA_BUTTONS: { id: CameraPreset; label: string }[] = [
  { id: "front34", label: "Front 3/4" },
  { id: "sideWindow", label: "Side" },
  { id: "motherboard", label: "Mobo" },
  { id: "gpuCloseup", label: "GPU" },
  { id: "rearIO", label: "Rear I/O" },
];

export function ViewportHUD({
  renderMode,
  onToggleRenderMode,
  estimatedWatts,
  collisionCount,
}: ViewportHUDProps) {
  const exploded = useBuilderStore((s) => s.exploded);
  const sidePanelOpen = useBuilderStore((s) => s.sidePanelOpen);
  const rgbMode = useBuilderStore((s) => s.rgbMode);
  const rgbColor = useBuilderStore((s) => s.rgbColor);
  const airflowOverlay = useBuilderStore((s) => s.airflowOverlay);
  const cameraPreset = useBuilderStore((s) => s.cameraPreset);
  const toggleExploded = useBuilderStore((s) => s.toggleExploded);
  const toggleSidePanel = useBuilderStore((s) => s.toggleSidePanel);
  const toggleRgbMode = useBuilderStore((s) => s.toggleRgbMode);
  const setRgbColor = useBuilderStore((s) => s.setRgbColor);
  const toggleAirflow = useBuilderStore((s) => s.toggleAirflow);
  const setCameraPreset = useBuilderStore((s) => s.setCameraPreset);
  const setFocusedSlot = useBuilderStore((s) => s.setFocusedSlot);
  const resetVisualModes = useBuilderStore((s) => s.resetVisualModes);

  return (
    <>
      {/* Top-left status pills */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        className="pointer-events-none absolute top-3 left-3 z-10 flex flex-wrap items-center gap-2"
      >
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-white/15 bg-black/65 px-3 py-1 text-xs font-mono text-white backdrop-blur-md">
          <Zap className="h-3.5 w-3.5 text-cyan-400" />
          ~{estimatedWatts}W Est.
        </div>
        {collisionCount > 0 ? (
          <div className="pointer-events-auto rounded-full border border-red-500/40 bg-red-950/75 px-3 py-1 text-xs font-medium text-red-200 backdrop-blur-md">
            {collisionCount} clearance / compat issue{collisionCount > 1 ? "s" : ""}
          </div>
        ) : (
          <div className="pointer-events-auto rounded-full border border-emerald-500/30 bg-emerald-950/60 px-3 py-1 text-xs font-medium text-emerald-300 backdrop-blur-md">
            All slots clear
          </div>
        )}
      </motion.div>

      {/* Top-right 3D / Lite Mode toggle */}
      <div className="absolute top-3 right-3 z-10 flex items-center gap-2">
        <button
          onClick={onToggleRenderMode}
          className="flex items-center gap-1.5 rounded-full border border-white/15 bg-black/70 px-3 py-1.5 text-xs font-medium text-white/90 hover:border-cyan-400/50 hover:text-cyan-300 transition-colors backdrop-blur-md"
          title="Switch between Full 3D and lightweight 2D schematic"
        >
          <Cpu className="h-3.5 w-3.5" />
          {renderMode === "3d" ? "3D Mode" : "Lite Mode"}
        </button>
      </div>

      {/* Bottom control dock */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="absolute bottom-3 left-3 right-3 z-10 flex flex-col gap-2 pointer-events-none"
      >
        {/* Visual mode toggles */}
        <div className="pointer-events-auto mx-auto flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-black/70 p-1.5 backdrop-blur-xl shadow-xl">
          <Button
            size="sm"
            variant={exploded ? "default" : "ghost"}
            className="h-8 gap-1.5 text-xs"
            onClick={toggleExploded}
          >
            <Layers className="h-3.5 w-3.5" /> Exploded
          </Button>
          <Button
            size="sm"
            variant={sidePanelOpen ? "default" : "ghost"}
            className="h-8 gap-1.5 text-xs"
            onClick={toggleSidePanel}
          >
            <PanelLeftOpen className="h-3.5 w-3.5" />
            {sidePanelOpen ? "Close Glass" : "Open Glass"}
          </Button>
          <Button
            size="sm"
            variant={rgbMode ? "default" : "ghost"}
            className="h-8 gap-1.5 text-xs"
            onClick={toggleRgbMode}
          >
            <Sparkles className="h-3.5 w-3.5" /> RGB
          </Button>
          <Button
            size="sm"
            variant={airflowOverlay ? "default" : "ghost"}
            className="h-8 gap-1.5 text-xs"
            onClick={toggleAirflow}
          >
            <Wind className="h-3.5 w-3.5" /> Airflow
          </Button>

          {rgbMode && (
            <div className="flex items-center gap-1 px-1.5 border-l border-white/10">
              {RGB_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  onClick={() => setRgbColor(hex)}
                  aria-label={`Set RGB color ${hex}`}
                  className={`h-4 w-4 rounded-full border transition-transform ${
                    rgbColor === hex ? "scale-125 border-white" : "border-white/20 hover:scale-110"
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          )}

          <Button
            size="sm"
            variant="ghost"
            className="h-8 px-2 text-xs text-muted-foreground hover:text-white"
            onClick={resetVisualModes}
            title="Reset camera & visual modes"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
        </div>

        {/* Camera preset bar (3D mode only) */}
        {renderMode === "3d" && (
          <div className="pointer-events-auto mx-auto hidden sm:flex items-center gap-1 rounded-full border border-white/10 bg-black/60 px-2 py-1 backdrop-blur-md">
            <Camera className="h-3.5 w-3.5 text-muted-foreground mr-1" />
            {CAMERA_BUTTONS.map((btn) => (
              <button
                key={btn.id}
                onClick={() => {
                  setFocusedSlot(null);
                  setCameraPreset(btn.id);
                }}
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                  cameraPreset === btn.id
                    ? "bg-primary text-black"
                    : "text-white/75 hover:bg-white/10 hover:text-white"
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        )}
      </motion.div>
    </>
  );
}
