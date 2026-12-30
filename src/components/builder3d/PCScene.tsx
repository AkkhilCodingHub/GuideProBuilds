"use client";

import { Component, Suspense, useEffect, useRef, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { PART_SLOTS, type PartSlot } from "@/lib/mockData";
import { useBuilderStore } from "@/stores/useBuilderStore";
import { PCChassis } from "./PCChassis";
import { ComponentMesh } from "./ComponentMesh";
import { AirflowOverlay } from "./AirflowOverlay";
import { CAMERA_PRESETS, SLOT_CAMERA_TARGET, isAioCooler } from "./partGeometry";

interface PCSceneProps {
  collisions: PartSlot[];
  estimatedWatts: number;
  onWebGLError: () => void;
}

class SceneErrorBoundary extends Component<
  { children: ReactNode; onError: () => void },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.hasError ? null : this.props.children;
  }
}

function CameraRig({
  controlsRef,
}: {
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
}) {
  const { camera } = useThree();
  const cameraPreset = useBuilderStore((s) => s.cameraPreset);
  const focusedSlot = useBuilderStore((s) => s.focusedSlot);
  const isLerpingRef = useRef(true);
  const targetPos = useRef(new THREE.Vector3(...CAMERA_PRESETS.front34.position));
  const targetLook = useRef(new THREE.Vector3(...CAMERA_PRESETS.front34.target));

  useEffect(() => {
    const chosen = focusedSlot ? SLOT_CAMERA_TARGET[focusedSlot] : CAMERA_PRESETS[cameraPreset];
    targetPos.current.set(...chosen.position);
    targetLook.current.set(...chosen.target);
    isLerpingRef.current = true;
  }, [cameraPreset, focusedSlot]);

  useFrame((_, delta) => {
    if (!isLerpingRef.current) return;
    const k = Math.min(1, delta * 5.2);
    camera.position.lerp(targetPos.current, k);
    if (controlsRef.current) {
      controlsRef.current.target.lerp(targetLook.current, k);
      controlsRef.current.update();
    }
    if (camera.position.distanceTo(targetPos.current) < 0.03) {
      isLerpingRef.current = false;
    }
  });

  return null;
}

function SceneContents({
  collisions,
  estimatedWatts,
}: {
  collisions: PartSlot[];
  estimatedWatts: number;
}) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const selectedParts = useBuilderStore((s) => s.selectedParts);
  const exploded = useBuilderStore((s) => s.exploded);
  const sidePanelOpen = useBuilderStore((s) => s.sidePanelOpen);
  const rgbMode = useBuilderStore((s) => s.rgbMode);
  const rgbColor = useBuilderStore((s) => s.rgbColor);
  const airflowOverlay = useBuilderStore((s) => s.airflowOverlay);
  const focusedSlot = useBuilderStore((s) => s.focusedSlot);
  const setFocusedSlot = useBuilderStore((s) => s.setFocusedSlot);

  const componentSlots = PART_SLOTS.filter((s) => s !== "case");

  return (
    <>
      <color attach="background" args={[rgbMode ? "#04070c" : "#0b111c"]} />

      {/* Studio / RGB Showcase Lighting */}
      <ambientLight intensity={rgbMode ? 0.28 : 0.65} />
      <directionalLight
        position={[4.5, 6, 4.5]}
        intensity={rgbMode ? 0.9 : 1.8}
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
      <directionalLight position={[-4, 2, -3]} intensity={rgbMode ? 0.35 : 0.75} color="#cbd5e1" />

      {/* Option 2 dynamic colored point lights inside the chassis */}
      {rgbMode && (
        <>
          <pointLight position={[0.25, 0.35, 0.5]} color={rgbColor} intensity={3.2} distance={4.5} decay={2} />
          <pointLight position={[-0.25, -0.25, 0.6]} color={rgbColor} intensity={1.8} distance={3.5} decay={2} />
        </>
      )}

      <Environment preset="city" environmentIntensity={rgbMode ? 0.35 : 0.85} />

      <group position={[0, 0.1, 0]}>
        <PCChassis
          pcCase={selectedParts.case}
          exploded={exploded}
          sidePanelOpen={sidePanelOpen}
          rgbMode={rgbMode}
          rgbColor={rgbColor}
          hasCollision={collisions.includes("case")}
          onSelect={() => setFocusedSlot("case")}
        />

        {componentSlots.map((slot) => (
          <ComponentMesh
            key={slot}
            slot={slot}
            part={selectedParts[slot]}
            exploded={exploded}
            rgbMode={rgbMode}
            rgbColor={rgbColor}
            isFocused={focusedSlot === slot}
            hasCollision={collisions.includes(slot)}
            onSelect={(s) => setFocusedSlot(s)}
          />
        ))}

        <AirflowOverlay
          visible={airflowOverlay}
          estimatedWatts={estimatedWatts}
          isAio={isAioCooler(selectedParts.cooling)}
        />
      </group>

      <ContactShadows
        position={[0, -1.28, 0]}
        opacity={0.55}
        scale={7}
        blur={2.4}
        far={3}
        color="#000000"
      />

      <OrbitControls
        ref={controlsRef}
        enableDamping
        dampingFactor={0.07}
        minDistance={1.5}
        maxDistance={8}
        maxPolarAngle={Math.PI * 0.58}
        makeDefault
      />
      <CameraRig controlsRef={controlsRef} />
    </>
  );
}

export default function PCScene({ collisions, estimatedWatts, onWebGLError }: PCSceneProps) {
  return (
    <SceneErrorBoundary onError={onWebGLError}>
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: CAMERA_PRESETS.front34.position, fov: 38, near: 0.1, far: 50 }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener("webglcontextlost", (e) => {
            e.preventDefault();
            onWebGLError();
          });
        }}
        className="w-full h-full"
      >
        <Suspense fallback={null}>
          <SceneContents collisions={collisions} estimatedWatts={estimatedWatts} />
        </Suspense>
      </Canvas>
    </SceneErrorBoundary>
  );
}
