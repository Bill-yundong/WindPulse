'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BladeDeformation, StressPoint } from '@/types';

interface Blade3DProps {
  bladeId: number;
  length: number;
  rotation?: number;
  deformation?: BladeDeformation;
  stressPoints?: StressPoint[];
}

function generateAirfoilShape(chord: number, thickness: number, twist: number): THREE.Shape {
  const shape = new THREE.Shape();
  
  const halfThickness = thickness * 0.5;
  const halfChord = chord * 0.5;
  
  shape.moveTo(-halfChord, 0);
  
  const numPoints = 20;
  
  for (let i = 1; i <= numPoints; i++) {
    const t = i / numPoints;
    const xPos = -halfChord + chord * t;
    const yNaca = 0.2969 * Math.sqrt(t) - 0.126 * t - 0.3516 * t * t + 0.2843 * t * t * t - 0.1015 * t * t * t * t;
    const yUpper = halfThickness * yNaca;
    
    shape.lineTo(xPos, yUpper);
  }
  
  shape.lineTo(halfChord, 0);
  
  for (let i = numPoints - 1; i >= 0; i--) {
    const t = i / numPoints;
    const xPos = -halfChord + chord * t;
    const yNaca = 0.2969 * Math.sqrt(t) - 0.126 * t - 0.3516 * t * t + 0.2843 * t * t * t - 0.1015 * t * t * t * t;
    const yLower = -halfThickness * yNaca;
    
    shape.lineTo(xPos, yLower);
  }
  
  return shape;
}

export function Blade3D({ bladeId, length, rotation = 0, deformation, stressPoints }: Blade3DProps) {
  const meshRef = useRef<THREE.Mesh>(null);

  const { geometry, material } = useMemo(() => {
    const numSections = 30;
    const baseChord = 3.5;
    const baseThickness = 0.35;
    const baseTwist = 12;

    const extrudeSettings: THREE.ExtrudeGeometryOptions = {
      steps: numSections,
      depth: length,
      bevelEnabled: false,
    };

    const baseShape = generateAirfoilShape(baseChord, baseThickness, baseTwist);
    const geometry = new THREE.ExtrudeGeometry(baseShape, extrudeSettings);

    const positions = geometry.attributes.position;
    const colors = new Float32Array(positions.count * 3);

    for (let i = 0; i < positions.count; i++) {
      const z = positions.getZ(i);
      const t = z / length;
      
      const taperRatio = 1 - 0.8 * t;
      const scale = taperRatio;
      
      const x = positions.getX(i);
      const y = positions.getY(i);
      
      positions.setX(i, x * scale);
      positions.setY(i, y * scale);
      
      let stressRatio = 0.3;
      if (stressPoints && stressPoints.length > 0) {
        const closestPoint = stressPoints.reduce((prev, curr) => 
          Math.abs(curr.position - t) < Math.abs(prev.position - t) ? curr : prev
        );
        stressRatio = Math.min(Math.abs(closestPoint.stressValue) / 300e6, 1);
      }
      
      const color = new THREE.Color();
      if (stressRatio < 0.5) {
        color.setHSL(0.6, 1, 0.3 + stressRatio * 0.4);
      } else if (stressRatio < 0.8) {
        color.setHSL(0.15, 1, 0.5);
      } else {
        color.setHSL(0, 1, 0.5 + (stressRatio - 0.8) * 1.25);
      }
      
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }

    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.computeVertexNormals();

    const material = new THREE.MeshPhongMaterial({
      vertexColors: true,
      shininess: 100,
      side: THREE.DoubleSide,
    });

    return { geometry, material };
  }, [length, stressPoints]);

  useFrame(() => {
    if (meshRef.current && deformation) {
      const bendAngle = deformation.rootBending * 0.1;
      meshRef.current.rotation.x = bendAngle;
      meshRef.current.rotation.z = deformation.torsionalAngle * 0.01;
      
      const tipDeflection = deformation.tipDeflection * 0.001;
      meshRef.current.position.y = tipDeflection;
    }
  });

  return (
    <group>
      <mesh
        ref={meshRef}
        geometry={geometry}
        material={material}
        rotation={[Math.PI / 2, 0, rotation * (Math.PI / 180)]}
        position={[0, 0, 0]}
      />
      
      {deformation && (
        <lineSegments>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              count={2}
              array={new Float32Array([
                0, 0, 0, 0, deformation.tipDeflection * 0.001, length,
              ])}
              itemSize={3}
            />
          </bufferGeometry>
          <lineBasicMaterial color={0xff6666} opacity={0.5} transparent />
        </lineSegments>
      )}
    </group>
  );
}

export default Blade3D;
