'use client';

import { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Sky, Environment } from '@react-three/drei';
import * as THREE from 'three';
import RotorAssembly from './RotorAssembly';
import Tower from './Tower';
import { WindTurbineState, BladeDeformation } from '@/types';

interface WindTurbineSceneProps {
  turbineState?: WindTurbineState;
  bladeDeformations?: BladeDeformation[];
  onSceneReady?: () => void;
}

function Ground() {
  const groundRef = useRef<THREE.Mesh>(null);
  
  const geometry = new THREE.PlaneGeometry(200, 200);
  const material = new THREE.MeshStandardMaterial({
    color: 0x2d4a2d,
    roughness: 0.9,
  });

  return (
    <mesh
      ref={groundRef}
      geometry={geometry}
      material={material}
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, -0.1, 0]}
      receiveShadow
    />
  );
}

function WindIndicator({ windSpeed }: { windSpeed: number }) {
  const arrowRef = useRef<THREE.ArrowHelper>(null);
  const [windDirection] = useState(new THREE.Vector3(-1, 0, 0));
  
  useFrame(() => {
    if (arrowRef.current) {
      const intensity = Math.min(windSpeed / 15, 1);
      arrowRef.current.setColor(new THREE.Color().setHSL(0.6, 1, 0.3 + intensity * 0.4));
      arrowRef.current.setLength(3 + windSpeed * 0.3, 0.5, 0.3);
    }
  });

  return (
    <group position={[15, 5, 0]}>
      <arrowHelper
        ref={arrowRef}
        args={[
          windDirection.normalize(),
          new THREE.Vector3(0, 0, 0),
          5,
          0x66ccff,
          0.5,
          0.3,
        ]}
      />
    </group>
  );
}

function SceneContent({ turbineState, bladeDeformations }: Omit<WindTurbineSceneProps, 'onSceneReady'>) {
  const towerHeight = 80;
  const bladeLength = 40;

  return (
    <>
      <color attach="background" args={['#1a1a2e']} />
      
      <Sky 
        sunPosition={[100, 50, 100]} 
        turbidity={0.5}
        rayleigh={0.5}
      />
      
      <ambientLight intensity={0.4} />
      <directionalLight
        position={[50, 100, 50]}
        intensity={1.2}
        castShadow
        shadow-mapSize={[2048, 2048]}
      />
      
      <pointLight position={[-30, 50, -30]} intensity={0.3} color={0xffaa44} />

      <group>
        <Tower height={towerHeight} />
        
        <group position={[0, towerHeight + 3, 0]}>
          <RotorAssembly
            rotationSpeed={turbineState?.rotationSpeed ?? 12}
            bladeLength={bladeLength}
            bladeDeformations={bladeDeformations}
          />
        </group>
      </group>

      <Ground />

      {turbineState && <WindIndicator windSpeed={turbineState.windSpeed} />}

      <OrbitControls
        enableDamping
        dampingFactor={0.05}
        minDistance={20}
        maxDistance={200}
        maxPolarAngle={Math.PI / 2 - 0.1}
        target={[0, towerHeight / 2, 0]}
      />
    </>
  );
}

export function WindTurbineScene({ 
  turbineState, 
  bladeDeformations,
  onSceneReady 
}: WindTurbineSceneProps) {
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
    if (onSceneReady) {
      onSceneReady();
    }
  }, [onSceneReady]);

  if (!isClient) {
    return (
      <div className="w-full h-full bg-gray-900 flex items-center justify-center">
        <div className="text-gray-400">初始化 3D 场景...</div>
      </div>
    );
  }

  return (
    <Canvas
      shadows
      camera={{ position: [60, 60, 60], fov: 50 }}
      gl={{ antialias: true, alpha: false }}
    >
      <SceneContent 
        turbineState={turbineState} 
        bladeDeformations={bladeDeformations}
      />
    </Canvas>
  );
}

export default WindTurbineScene;
