'use client';

import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import Blade3D from './Blade3D';
import { BladeDeformation } from '@/types';

interface RotorAssemblyProps {
  rotationSpeed: number;
  bladeLength: number;
  bladeDeformations?: BladeDeformation[];
  isAnimating?: boolean;
}

export function RotorAssembly({ 
  rotationSpeed, 
  bladeLength, 
  bladeDeformations,
  isAnimating = true 
}: RotorAssemblyProps) {
  const rotorRef = useRef<THREE.Group>(null);
  const angleRef = useRef(0);

  const bladeAngles = useMemo(() => [0, 120, 240], []);

  useFrame((_, delta) => {
    if (rotorRef.current && isAnimating) {
      const rotationPerSecond = (rotationSpeed / 60) * 2 * Math.PI;
      angleRef.current += rotationPerSecond * delta;
      rotorRef.current.rotation.z = angleRef.current;
    }
  });

  const hubGeometry = useMemo(() => {
    return new THREE.CylinderGeometry(1.5, 1.5, 3, 16);
  }, []);

  const hubMaterial = useMemo(() => {
    return new THREE.MeshPhongMaterial({
      color: 0x666666,
      shininess: 60,
      specular: 0x111111,
    });
  }, []);

  const nacelleGeometry = useMemo(() => {
    return new THREE.BoxGeometry(6, 4, 8);
  }, []);

  const nacelleMaterial = useMemo(() => {
    return new THREE.MeshPhongMaterial({
      color: 0x555555,
      shininess: 40,
    });
  }, []);

  return (
    <group>
      <mesh 
        geometry={nacelleGeometry} 
        material={nacelleMaterial}
        position={[-2, 0, 0]}
      />
      
      <group ref={rotorRef} position={[1, 0, 0]}>
        <mesh 
          geometry={hubGeometry} 
          material={hubMaterial}
          rotation={[Math.PI / 2, 0, 0]}
        />
        
        {bladeAngles.map((angle, index) => (
          <group key={index} rotation={[0, 0, angle * (Math.PI / 180)]}>
            <Blade3D
              bladeId={index}
              length={bladeLength}
              deformation={bladeDeformations?.[index]}
              stressPoints={bladeDeformations?.[index]?.stressDistribution}
            />
          </group>
        ))}
      </group>
    </group>
  );
}

export default RotorAssembly;
