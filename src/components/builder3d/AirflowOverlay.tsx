"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

interface AirflowOverlayProps {
  visible: boolean;
  estimatedWatts: number;
  isAio: boolean;
}

function FlowArrow({
  start,
  direction,
  color,
  phaseOffset,
  speed = 1.4,
}: {
  start: [number, number, number];
  direction: [number, number, number];
  color: string;
  phaseOffset: number;
  speed?: number;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const dirVec = new THREE.Vector3(...direction).normalize();
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirVec);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const t = ((clock.getElapsedTime() * speed + phaseOffset) % 1);
    const travel = (t - 0.5) * 0.72;
    groupRef.current.position.set(
      start[0] + dirVec.x * travel,
      start[1] + dirVec.y * travel,
      start[2] + dirVec.z * travel
    );
    const pulse = Math.sin(t * Math.PI);
    groupRef.current.scale.setScalar(0.75 + pulse * 0.35);
  });

  return (
    <group ref={groupRef} quaternion={quat}>
      <mesh position={[0, -0.09, 0]}>
        <cylinderGeometry args={[0.018, 0.018, 0.18, 8]} />
        <meshBasicMaterial color={color} transparent opacity={0.85} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.05, 0]}>
        <coneGeometry args={[0.05, 0.12, 10]} />
        <meshBasicMaterial color={color} transparent opacity={0.95} depthWrite={false} />
      </mesh>
    </group>
  );
}

/**
 * Color-coded directional intake (cyan) / exhaust (amber-red) airflow overlay
 * plus thermal zone glow scaled by estimated wattage and cooler type.
 */
export function AirflowOverlay({ visible, estimatedWatts, isAio }: AirflowOverlayProps) {
  if (!visible) return null;

  const heatFactor = Math.min(1, Math.max(0.25, (estimatedWatts - 220) / 480));
  const exhaustColor = heatFactor > 0.65 ? "#f97316" : "#fbbf24";
  const thermalGlowOpacity = 0.12 + heatFactor * 0.18;

  return (
    <group name="airflow-overlay">
      {/* Front cool intake arrows */}
      <FlowArrow start={[1.05, 0.55, 0]} direction={[-1, 0, 0]} color="#22d3ee" phaseOffset={0.0} />
      <FlowArrow start={[1.05, 0.05, 0]} direction={[-1, 0, 0]} color="#22d3ee" phaseOffset={0.33} />
      <FlowArrow start={[1.05, -0.45, 0]} direction={[-1, 0, 0]} color="#38bdf8" phaseOffset={0.66} />

      {/* Top exhaust arrows */}
      <FlowArrow start={[-0.35, 1.38, 0]} direction={[0, 1, 0]} color={isAio ? "#fb923c" : exhaustColor} phaseOffset={0.1} />
      <FlowArrow start={[0.25, 1.38, 0]} direction={[0, 1, 0]} color={exhaustColor} phaseOffset={0.5} />

      {/* Rear exhaust arrow */}
      <FlowArrow start={[-1.25, 0.42, -0.05]} direction={[-1, 0, 0]} color="#ef4444" phaseOffset={0.25} speed={1.65} />

      {/* Subtle thermal zone halos around CPU & GPU */}
      <mesh position={[-0.36, 0.46, -0.22]}>
        <sphereGeometry args={[0.38, 20, 20]} />
        <meshBasicMaterial
          color={isAio ? "#fbbf24" : "#f97316"}
          transparent
          opacity={thermalGlowOpacity}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[-0.08, -0.25, -0.15]}>
        <sphereGeometry args={[0.45, 20, 20]} />
        <meshBasicMaterial
          color={heatFactor > 0.6 ? "#ef4444" : "#f97316"}
          transparent
          opacity={thermalGlowOpacity * 1.1}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
