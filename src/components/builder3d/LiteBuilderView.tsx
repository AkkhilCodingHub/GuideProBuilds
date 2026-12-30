"use client";

import { AlertTriangle, CheckCircle2, Wind } from "lucide-react";
import type { PartSlot } from "@/lib/mockData";
import { SLOT_LABELS } from "@/lib/mockData";
import { useBuilderStore } from "@/stores/useBuilderStore";

interface LiteBuilderViewProps {
  collisions: PartSlot[];
}

/**
 * Zero-WebGL interactive 2D chassis schematic rendered in Lite Mode
 * (mobile, slow networks, low-spec devices, or manual toggle).
 */
export function LiteBuilderView({ collisions }: LiteBuilderViewProps) {
  const selectedParts = useBuilderStore((s) => s.selectedParts);
  const activeDrawerSlot = useBuilderStore((s) => s.activeDrawerSlot);
  const setFocusedSlot = useBuilderStore((s) => s.setFocusedSlot);
  const exploded = useBuilderStore((s) => s.exploded);
  const rgbMode = useBuilderStore((s) => s.rgbMode);
  const rgbColor = useBuilderStore((s) => s.rgbColor);
  const airflowOverlay = useBuilderStore((s) => s.airflowOverlay);

  const slotCard = (slot: PartSlot, className: string) => {
    const part = selectedParts[slot];
    const hasErr = collisions.includes(slot);
    const active = activeDrawerSlot === slot;
    return (
      <button
        key={slot}
        onClick={() => setFocusedSlot(slot)}
        className={`relative text-left rounded-xl border p-3 transition-all duration-300 ${className} ${
          hasErr
            ? "border-red-500/70 bg-red-950/40"
            : active
              ? "border-primary bg-primary/10 shadow-[0_0_20px_rgba(6,182,212,0.2)]"
              : "border-white/15 bg-white/5 hover:border-white/35"
        }`}
        style={
          rgbMode && !hasErr && active
            ? { boxShadow: `0 0 22px ${rgbColor}44`, borderColor: rgbColor }
            : undefined
        }
      >
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            {SLOT_LABELS[slot]}
          </span>
          {hasErr ? (
            <AlertTriangle className="h-3.5 w-3.5 text-red-400 shrink-0" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400/80 shrink-0" />
          )}
        </div>
        <div className="text-xs font-semibold text-white line-clamp-1">{part.name}</div>
        <div className="text-[11px] font-mono text-primary mt-0.5">
          ₹{part.price.toLocaleString("en-IN")}
        </div>
      </button>
    );
  };

  return (
    <div
      className="relative flex h-full w-full items-center justify-center overflow-hidden p-4 pb-24 sm:p-8 sm:pb-24"
      style={{
        background: rgbMode
          ? `radial-gradient(circle at 50% 40%, ${rgbColor}1f, #05080d 70%)`
          : "linear-gradient(145deg, #0b111c, #070b12)",
      }}
    >
      {/* 2D Chassis Outline */}
      <div
        className={`relative w-full max-w-xl rounded-2xl border-2 border-dashed border-white/15 p-4 transition-all duration-500 ${
          exploded ? "scale-[0.96]" : ""
        }`}
      >
        {airflowOverlay && (
          <div className="mb-3 flex items-center justify-between rounded-lg border border-cyan-500/25 bg-cyan-950/30 px-3 py-1.5 text-[11px] text-cyan-300">
            <span className="flex items-center gap-1.5">
              <Wind className="h-3.5 w-3.5" /> Front Intake → Cool Air
            </span>
            <span className="text-orange-300">Top & Rear Exhaust → Hot Air</span>
          </div>
        )}

        <div className={`grid grid-cols-2 sm:grid-cols-4 transition-all duration-500 ${exploded ? "gap-4" : "gap-2.5"}`}>
          {slotCard("case", "col-span-2 sm:col-span-4")}
          {slotCard("motherboard", "col-span-2 sm:col-span-2")}
          {slotCard("cpu", "col-span-1")}
          {slotCard("cooling", "col-span-1")}
          {slotCard("ram", "col-span-1 sm:col-span-2")}
          {slotCard("storage", "col-span-1 sm:col-span-2")}
          {slotCard("gpu", "col-span-2 sm:col-span-3")}
          {slotCard("psu", "col-span-2 sm:col-span-1")}
        </div>
      </div>
    </div>
  );
}
