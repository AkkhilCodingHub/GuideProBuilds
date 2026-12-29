"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Part } from "@/lib/mockData";
import { getCaseDimensions } from "./partGeometry";

interface PCChassisProps {
  pcCase: Part;
  exploded: boolean;
  sidePanelOpen: boolean;
  rgbMode: boolean;
  rgbColor: string;
  hasCollision: boolean;
  onSelect: () => void;
}

function CaseFan({
  position,
  rotation = [0, 0, 0],
  rgbMode,
  rgbColor,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  rgbMode: boolean;
  rgbColor: string;
}) {
  const bladesRef = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (bladesRef.current) bladesRef.current.rotation.z -= delta * 5.2;
  });

  return (
    <group position={position} rotation={rotation}>
      {/* Frame */}
      <mesh>
        <boxGeometry args={[0.42, 0.42, 0.08]} />
        <meshStandardMaterial color="#0f172a" roughness={0.6} metalness={0.4} />
      </mesh>
      {/* RGB ring (Option 2: crisp emissive + additive halo) */}
      <mesh position={[0, 0, 0.044]}>
        <torusGeometry args={[0.17, 0.016, 12, 32]} />
        <meshStandardMaterial
          color={rgbMode ? rgbColor : "#334155"}
          emissive={rgbMode ? rgbColor : "#000000"}
          emissiveIntensity={rgbMode ? 2.1 : 0}
          roughness={0.2}
        />
      </mesh>
      {rgbMode && (
        <mesh position={[0, 0, 0.048]}>
          <ringGeometry args={[0.12, 0.22, 28]} />
          <meshBasicMaterial
            color={rgbColor}
            transparent
            opacity={0.22}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
      {/* Spinning blades */}
      <group ref={bladesRef} position={[0, 0, 0.015]}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh key={i} rotation={[0, 0, (i * Math.PI) / 3]} position={[0, 0, 0]}>
            <boxGeometry args={[0.045, 0.28, 0.015]} />
            <meshStandardMaterial color="#334155" roughness={0.35} metalness={0.5} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/**
 * Procedural mid-tower chassis with removable tempered glass side panel,
 * PSU shroud, rear I/O cutout, mesh front fans, and collision pulse feedback.
 */
export function PCChassis({
  pcCase,
  exploded,
  sidePanelOpen,
  rgbMode,
  rgbColor,
  hasCollision,
  onSelect,
}: PCChassisProps) {
  const glassRef = useRef<THREE.Mesh>(null);
  const topPanelRef = useRef<THREE.Mesh>(null);
  const frontPanelRef = useRef<THREE.Mesh>(null);
  const frameRef = useRef<THREE.MeshStandardMaterial>(null);

  const { w, h, d, color } = getCaseDimensions(pcCase);
  const t = 0.06;

  useFrame(({ clock }, delta) => {
    const k = Math.min(1, delta * 6);
    // Tempered glass slides forward & fades cleanly when opened or exploded
    if (glassRef.current) {
      const targetZ = sidePanelOpen || exploded ? d / 2 + 1.05 : d / 2;
      const targetX = sidePanelOpen ? 0.55 : 0;
      glassRef.current.position.z = THREE.MathUtils.lerp(glassRef.current.position.z, targetZ, k);
      glassRef.current.position.x = THREE.MathUtils.lerp(glassRef.current.position.x, targetX, k);
      const mat = glassRef.current.material as THREE.MeshPhysicalMaterial;
      const targetOpacity = sidePanelOpen ? 0.06 : exploded ? 0.14 : 0.22;
      mat.opacity = THREE.MathUtils.lerp(mat.opacity, targetOpacity, k);
    }

    if (topPanelRef.current) {
      topPanelRef.current.position.y = THREE.MathUtils.lerp(
        topPanelRef.current.position.y,
        exploded ? h / 2 + 0.55 : h / 2,
        k
      );
    }

    if (frontPanelRef.current) {
      frontPanelRef.current.position.x = THREE.MathUtils.lerp(
        frontPanelRef.current.position.x,
        exploded ? w / 2 + 0.65 : w / 2,
        k
      );
    }

    if (frameRef.current) {
      if (hasCollision) {
        const pulse = 0.5 + 0.5 * Math.sin(clock.getElapsedTime() * 6);
        frameRef.current.emissive.set("#ef4444");
        frameRef.current.emissiveIntensity = 0.25 + pulse * 0.45;
      } else {
        frameRef.current.emissive.set("#000000");
        frameRef.current.emissiveIntensity = 0;
      }
    }
  });

  const baseColor = color;
  const interiorColor = color === "#d8dee6" ? "#1e2430" : "#0a0e14";

  return (
    <group
      name="pc-chassis"
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* Back wall / motherboard tray */}
      <mesh position={[0, 0, -d / 2]} receiveShadow castShadow>
        <boxGeometry args={[w, h, t]} />
        <meshStandardMaterial ref={frameRef} color={baseColor} roughness={0.42} metalness={0.62} />
      </mesh>

      {/* Interior dark tray backing */}
      <mesh position={[-0.08, 0.15, -d / 2 + 0.045]} receiveShadow>
        <boxGeometry args={[w - 0.32, h - 0.42, 0.02]} />
        <meshStandardMaterial color={interiorColor} roughness={0.65} metalness={0.35} />
      </mesh>

      {/* Bottom floor */}
      <mesh position={[0, -h / 2, 0]} receiveShadow castShadow>
        <boxGeometry args={[w, t, d]} />
        <meshStandardMaterial color={baseColor} roughness={0.42} metalness={0.6} />
      </mesh>

      {/* PSU Shroud */}
      <mesh position={[0, -h / 2 + 0.38, -0.05]} receiveShadow>
        <boxGeometry args={[w - 0.1, 0.05, d - 0.14]} />
        <meshStandardMaterial color={interiorColor} roughness={0.5} metalness={0.55} />
      </mesh>

      {/* Top panel (animates up in Exploded View) */}
      <mesh ref={topPanelRef} position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, t, d]} />
        <meshStandardMaterial color={baseColor} roughness={0.42} metalness={0.6} />
      </mesh>

      {/* Rear wall */}
      <mesh position={[-w / 2, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[t, h, d]} />
        <meshStandardMaterial color={baseColor} roughness={0.45} metalness={0.58} />
      </mesh>

      {/* Rear I/O shield accent */}
      <mesh position={[-w / 2 - 0.032, 0.45, -0.25]}>
        <boxGeometry args={[0.02, 0.65, 0.24]} />
        <meshStandardMaterial color="#334155" roughness={0.3} metalness={0.8} />
      </mesh>

      {/* Front mesh panel (animates right in Exploded View) */}
      <mesh ref={frontPanelRef} position={[w / 2, 0, 0]} castShadow>
        <boxGeometry args={[0.06, h, d]} />
        <meshStandardMaterial color={baseColor} roughness={0.55} metalness={0.45} wireframe={false} transparent opacity={0.42} />
      </mesh>

      {/* Tempered glass side panel */}
      <mesh ref={glassRef} position={[0, 0, d / 2]}>
        <boxGeometry args={[w - 0.08, h - 0.08, 0.025]} />
        <meshPhysicalMaterial
          color="#a5f3fc"
          transparent
          opacity={0.22}
          roughness={0.08}
          metalness={0.1}
          reflectivity={0.85}
          clearcoat={1}
          depthWrite={false}
        />
      </mesh>

      {/* Front intake fans */}
      <CaseFan position={[w / 2 - 0.14, 0.62, 0]} rotation={[0, Math.PI / 2, 0]} rgbMode={rgbMode} rgbColor={rgbColor} />
      <CaseFan position={[w / 2 - 0.14, 0.1, 0]} rotation={[0, Math.PI / 2, 0]} rgbMode={rgbMode} rgbColor={rgbColor} />
      <CaseFan position={[w / 2 - 0.14, -0.42, 0]} rotation={[0, Math.PI / 2, 0]} rgbMode={rgbMode} rgbColor={rgbColor} />

      {/* Rear exhaust fan */}
      <CaseFan position={[-w / 2 + 0.12, 0.48, -0.05]} rotation={[0, -Math.PI / 2, 0]} rgbMode={rgbMode} rgbColor={rgbColor} />

      {/* Feet */}
      {[
        [-w / 2 + 0.22, -h / 2 - 0.06, d / 2 - 0.22],
        [w / 2 - 0.22, -h / 2 - 0.06, d / 2 - 0.22],
        [-w / 2 + 0.22, -h / 2 - 0.06, -d / 2 + 0.22],
        [w / 2 - 0.22, -h / 2 - 0.06, -d / 2 + 0.22],
      ].map((pos, idx) => (
        <mesh key={idx} position={pos as [number, number, number]} castShadow>
          <cylinderGeometry args={[0.1, 0.11, 0.08, 16]} />
          <meshStandardMaterial color="#0b0f14" roughness={0.7} metalness={0.3} />
        </mesh>
      ))}
    </group>
  );
}
