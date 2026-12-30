"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Part, PartSlot } from "@/lib/mockData";
import {
  SLOT_ANCHORS,
  getCoolerHeightScale,
  getGpuDimensions,
  getMoboDimensions,
  getRamSticks,
  isAioCooler,
} from "./partGeometry";

interface ComponentMeshProps {
  slot: PartSlot;
  part: Part;
  exploded: boolean;
  rgbMode: boolean;
  rgbColor: string;
  isFocused: boolean;
  hasCollision: boolean;
  onSelect: (slot: PartSlot) => void;
}

/**
 * Renders each PC component slot parametrically based on real part specs.
 * Supports smooth Exploded View lerping, Option 2 emissive + additive RGB glow,
 * click-to-focus raycasting, and red/amber collision highlight pulsing.
 */
export function ComponentMesh({
  slot,
  part,
  exploded,
  rgbMode,
  rgbColor,
  isFocused,
  hasCollision,
  onSelect,
}: ComponentMeshProps) {
  const groupRef = useRef<THREE.Group>(null);
  const pulseMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const anchor = SLOT_ANCHORS[slot];
  const targetPos = new THREE.Vector3(
    anchor.base[0] + (exploded ? anchor.explodedOffset[0] : 0),
    anchor.base[1] + (exploded ? anchor.explodedOffset[1] : 0),
    anchor.base[2] + (exploded ? anchor.explodedOffset[2] : 0)
  );

  useFrame(({ clock }, delta) => {
    const k = Math.min(1, delta * 6.5);
    if (groupRef.current) {
      groupRef.current.position.lerp(targetPos, k);
      const targetScale = isFocused ? 1.04 : 1;
      groupRef.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), k);
    }

    if (pulseMatRef.current) {
      if (hasCollision) {
        const pulse = 0.5 + 0.5 * Math.sin(clock.getElapsedTime() * 7);
        pulseMatRef.current.emissive.set("#ef4444");
        pulseMatRef.current.emissiveIntensity = 0.45 + pulse * 0.75;
      } else if (isFocused) {
        pulseMatRef.current.emissive.set("#22d3ee");
        pulseMatRef.current.emissiveIntensity = 0.35;
      } else {
        pulseMatRef.current.emissive.set("#000000");
        pulseMatRef.current.emissiveIntensity = 0;
      }
    }
  });

  const handleClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    onSelect(slot);
  };

  if (slot === "motherboard") {
    const { w, h } = getMoboDimensions(part);
    return (
      <group ref={groupRef} position={anchor.base} onClick={handleClick} name="slot-motherboard">
        {/* PCB */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[w, h, 0.05]} />
          <meshStandardMaterial ref={pulseMatRef} color="#111827" roughness={0.48} metalness={0.35} />
        </mesh>
        {/* VRM heatsinks */}
        <mesh position={[-w * 0.38, h * 0.2, 0.06]}>
          <boxGeometry args={[0.16, h * 0.42, 0.1]} />
          <meshStandardMaterial color="#334155" roughness={0.3} metalness={0.85} />
        </mesh>
        <mesh position={[-w * 0.05, h * 0.42, 0.055]}>
          <boxGeometry args={[w * 0.48, 0.12, 0.09]} />
          <meshStandardMaterial color="#334155" roughness={0.3} metalness={0.85} />
        </mesh>
        {/* Chipset heatsink */}
        <mesh position={[w * 0.22, -h * 0.28, 0.04]}>
          <boxGeometry args={[0.38, 0.32, 0.05]} />
          <meshStandardMaterial color="#1f2937" roughness={0.25} metalness={0.8} />
        </mesh>
      </group>
    );
  }

  if (slot === "cpu") {
    return (
      <group ref={groupRef} position={anchor.base} onClick={handleClick} name="slot-cpu">
        <mesh castShadow>
          <boxGeometry args={[0.32, 0.32, 0.06]} />
          <meshStandardMaterial ref={pulseMatRef} color="#94a3b8" roughness={0.22} metalness={0.92} />
        </mesh>
        {/* Subtle brand accent edge */}
        <mesh position={[0, 0, -0.02]}>
          <boxGeometry args={[0.35, 0.35, 0.02]} />
          <meshStandardMaterial color={part.brand === "AMD" ? "#ea580c" : "#0284c7"} roughness={0.5} />
        </mesh>
      </group>
    );
  }

  if (slot === "cooling") {
    const aio = isAioCooler(part);
    const heightScale = getCoolerHeightScale(part);
    if (aio) {
      return (
        <group ref={groupRef} position={anchor.base} onClick={handleClick} name="slot-cooling">
          {/* Circular AIO pump block */}
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.19, 0.21, 0.18, 28]} />
            <meshStandardMaterial ref={pulseMatRef} color="#0f172a" roughness={0.25} metalness={0.75} />
          </mesh>
          {/* Glowing infinity ring */}
          <mesh position={[0, 0, 0.095]}>
            <torusGeometry args={[0.13, 0.015, 12, 32]} />
            <meshStandardMaterial
              color={rgbMode ? rgbColor : "#475569"}
              emissive={rgbMode ? rgbColor : "#000000"}
              emissiveIntensity={rgbMode ? 2.4 : 0}
            />
          </mesh>
          {rgbMode && (
            <mesh position={[0, 0, 0.1]}>
              <circleGeometry args={[0.17, 24]} />
              <meshBasicMaterial
                color={rgbColor}
                transparent
                opacity={0.28}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </mesh>
          )}
          {/* Top-mounted 360mm radiator bar */}
          <mesh position={[0.28, 0.72, 0.22]} castShadow>
            <boxGeometry args={[1.38, 0.11, 0.42]} />
            <meshStandardMaterial color="#111827" roughness={0.5} metalness={0.65} />
          </mesh>
          {/* Coolant tubes */}
          <mesh position={[0.18, 0.38, 0.14]} rotation={[0, 0, -0.35]}>
            <cylinderGeometry args={[0.022, 0.022, 0.72, 10]} />
            <meshStandardMaterial color="#1e293b" roughness={0.65} />
          </mesh>
          <mesh position={[0.26, 0.35, 0.16]} rotation={[0, 0, -0.38]}>
            <cylinderGeometry args={[0.022, 0.022, 0.72, 10]} />
            <meshStandardMaterial color="#1e293b" roughness={0.65} />
          </mesh>
        </group>
      );
    }

    // Air tower cooler
    return (
      <group ref={groupRef} position={anchor.base} onClick={handleClick} name="slot-cooling">
        <mesh position={[0, 0, heightScale * 0.4]} castShadow>
          <boxGeometry args={[0.38, 0.46, heightScale]} />
          <meshStandardMaterial
            ref={pulseMatRef}
            color={String(part.specs?.color || "#1f2937")}
            roughness={0.35}
            metalness={0.82}
          />
        </mesh>
        {/* Fin stack accent */}
        <mesh position={[0.21, 0, heightScale * 0.4]}>
          <boxGeometry args={[0.05, 0.44, heightScale * 0.85]} />
          <meshStandardMaterial color="#0f172a" roughness={0.5} metalness={0.6} />
        </mesh>
      </group>
    );
  }

  if (slot === "ram") {
    const sticks = getRamSticks(part);
    const offsets = sticks === 4 ? [-0.11, -0.036, 0.036, 0.11] : [-0.045, 0.045];
    return (
      <group ref={groupRef} position={anchor.base} onClick={handleClick} name="slot-ram">
        {offsets.map((dx, i) => (
          <group key={i} position={[dx, 0, 0]}>
            <mesh castShadow>
              <boxGeometry args={[0.042, 0.48, 0.14]} />
              <meshStandardMaterial
                ref={i === 0 ? pulseMatRef : undefined}
                color="#1e293b"
                roughness={0.3}
                metalness={0.75}
              />
            </mesh>
            {/* RGB light bar */}
            <mesh position={[0, 0, 0.075]}>
              <boxGeometry args={[0.03, 0.44, 0.022]} />
              <meshStandardMaterial
                color={rgbMode ? rgbColor : "#475569"}
                emissive={rgbMode ? rgbColor : "#000000"}
                emissiveIntensity={rgbMode ? 2.6 : 0}
              />
            </mesh>
          </group>
        ))}
        {rgbMode && (
          <mesh position={[0, 0, 0.095]}>
            <planeGeometry args={[0.32, 0.56]} />
            <meshBasicMaterial
              color={rgbColor}
              transparent
              opacity={0.22}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        )}
      </group>
    );
  }

  if (slot === "gpu") {
    const { length, height, depth, color } = getGpuDimensions(part);
    return (
      <group ref={groupRef} position={anchor.base} onClick={handleClick} name="slot-gpu">
        {/* Main shroud */}
        <mesh position={[length * 0.15, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[length, height, depth]} />
          <meshStandardMaterial ref={pulseMatRef} color={color} roughness={0.28} metalness={0.72} />
        </mesh>
        {/* Backplate accent */}
        <mesh position={[length * 0.15, height / 2 + 0.012, 0]}>
          <boxGeometry args={[length - 0.04, 0.02, depth - 0.04]} />
          <meshStandardMaterial color="#334155" roughness={0.22} metalness={0.88} />
        </mesh>
        {/* Front RGB strip */}
        <mesh position={[length * 0.15, 0.02, depth / 2 + 0.01]}>
          <boxGeometry args={[length * 0.78, 0.035, 0.02]} />
          <meshStandardMaterial
            color={rgbMode ? rgbColor : "#475569"}
            emissive={rgbMode ? rgbColor : "#000000"}
            emissiveIntensity={rgbMode ? 2.5 : 0}
          />
        </mesh>
        {rgbMode && (
          <mesh position={[length * 0.15, 0.02, depth / 2 + 0.03]}>
            <planeGeometry args={[length * 0.85, 0.16]} />
            <meshBasicMaterial
              color={rgbColor}
              transparent
              opacity={0.24}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        )}
      </group>
    );
  }

  if (slot === "storage") {
    return (
      <group ref={groupRef} position={anchor.base} onClick={handleClick} name="slot-storage">
        {/* M.2 NVMe stick */}
        <mesh castShadow>
          <boxGeometry args={[0.42, 0.11, 0.03]} />
          <meshStandardMaterial ref={pulseMatRef} color="#0f172a" roughness={0.35} metalness={0.7} />
        </mesh>
        <mesh position={[0, 0, 0.018]}>
          <boxGeometry args={[0.36, 0.07, 0.01]} />
          <meshStandardMaterial color="#22d3ee" roughness={0.4} metalness={0.5} />
        </mesh>
      </group>
    );
  }

  // PSU
  return (
    <group ref={groupRef} position={anchor.base} onClick={handleClick} name="slot-psu">
      <mesh castShadow receiveShadow>
        <boxGeometry args={[0.78, 0.42, 0.7]} />
        <meshStandardMaterial ref={pulseMatRef} color="#111827" roughness={0.48} metalness={0.62} />
      </mesh>
      {/* Label strip */}
      <mesh position={[0, 0, 0.355]}>
        <boxGeometry args={[0.52, 0.14, 0.01]} />
        <meshStandardMaterial color="#334155" roughness={0.35} metalness={0.6} />
      </mesh>
    </group>
  );
}
