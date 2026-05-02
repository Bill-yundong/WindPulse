'use client';

import { useMemo } from 'react';
import * as THREE from 'three';

interface TowerProps {
  height: number;
  topDiameter?: number;
  bottomDiameter?: number;
}

export function Tower({ 
  height, 
  topDiameter = 2.5, 
  bottomDiameter = 4.0 
}: TowerProps) {
  const geometry = useMemo(() => {
    return new THREE.CylinderGeometry(
      topDiameter / 2,
      bottomDiameter / 2,
      height,
      24,
      1,
      false
    );
  }, [height, topDiameter, bottomDiameter]);

  const material = useMemo(() => {
    return new THREE.MeshPhongMaterial({
      color: 0xaaaaaa,
      shininess: 20,
      flatShading: false,
    });
  }, []);

  const platformGeometry = useMemo(() => {
    return new THREE.CylinderGeometry(4.5, 4.5, 0.5, 24);
  }, []);

  const platformMaterial = useMemo(() => {
    return new THREE.MeshPhongMaterial({
      color: 0x888888,
      shininess: 30,
    });
  }, []);

  return (
    <group>
      <mesh
        geometry={geometry}
        material={material}
        position={[0, height / 2, 0]}
      />
      
      <mesh
        geometry={platformGeometry}
        material={platformMaterial}
        position={[0, height, 0]}
      />
    </group>
  );
}

export default Tower;
