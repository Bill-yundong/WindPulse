'use client';

import { useState, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import {
  WindTurbineState,
  AerodynamicLoad,
  BladeDeformation,
  AeroLoadPredictionParams,
  FaultEvent,
  FaultType,
  FaultSeverity,
} from '@/types';
import {
  predictAeroLoad,
  calculateBladeDeformation,
  calculatePowerOutput,
  calculateRotationSpeed,
} from '@/lib/aeroCalculator';
import { indexeddb } from '@/lib/indexeddb';
import { RealTimeMetrics } from '@/components/ui/RealTimeMetrics';
import { StressChart } from '@/components/ui/StressChart';
import { FaultHistory } from '@/components/ui/FaultHistory';
import { ControlPanel } from '@/components/ui/ControlPanel';

const WindTurbineScene = dynamic(
  () => import('@/components/three/WindTurbineScene'),
  { ssr: false }
);

const TURBINE_ID = 'WT-001';

const DEFAULT_AIRFOIL_DATA = {
  chordLength: 3.5,
  spanLength: 40,
  twistDistribution: [12, 10, 8, 6, 4, 2, 0],
  thicknessDistribution: [0.35, 0.3, 0.25, 0.2, 0.15, 0.1, 0.08],
};

const BLADE_MATERIAL = {
  elasticModulus: 210e9,
  momentOfInertia: 0.0025,
  torsionalRigidity: 5e8,
  bladeLength: 40,
};

export default function Home() {
  const [windSpeed, setWindSpeed] = useState(10);
  const [pitchAngle, setPitchAngle] = useState(2);
  const [isSimulating, setIsSimulating] = useState(false);

  const [turbineState, setTurbineState] = useState<WindTurbineState | null>(null);
  const [aeroLoad, setAeroLoad] = useState<AerodynamicLoad | null>(null);
  const [deformations, setDeformations] = useState<BladeDeformation[]>([]);

  const [systemStatus, setSystemStatus] = useState<'initializing' | 'ready' | 'error'>('initializing');

  useEffect(() => {
    const seedSampleData = async () => {
      try {
        const existingFaults = await indexeddb.getFaultEvents(TURBINE_ID, 1);

        if (existingFaults.length === 0) {
          const sampleFault: FaultEvent = {
            id: 'fault-001',
            turbineId: TURBINE_ID,
            timestamp: Date.now() - 86400000 * 3,
            faultType: FaultType.VIBRATION_ANOMALY,
            severity: FaultSeverity.LOW,
            description: '检测到齿轮箱轻微振动异常，建议监测',
            sensorData: [
              {
                id: 'sensor-001',
                sensorId: 'vib-01',
                sensorType: 'vibration',
                value: 2.5,
                unit: 'mm/s',
                timestamp: Date.now() - 86400000 * 3,
              },
            ],
            progression: [
              {
                timestamp: Date.now() - 86400000 * 3,
                stage: 1,
                damagePercentage: 0.05,
                remainingUsefulLife: 8760,
              },
            ],
          };

          await indexeddb.saveFaultEvent(sampleFault);

          const criticalFault: FaultEvent = {
            id: 'fault-002',
            turbineId: TURBINE_ID,
            timestamp: Date.now() - 86400000,
            faultType: FaultType.BLADE_CRACK,
            severity: FaultSeverity.MEDIUM,
            description: '叶片1号检测到表面裂纹信号，需进一步检查',
            sensorData: [
              {
                id: 'sensor-002',
                sensorId: 'ae-01',
                sensorType: 'acoustic_emission',
                value: 156,
                unit: 'dB',
                timestamp: Date.now() - 86400000,
              },
            ],
            progression: [
              {
                timestamp: Date.now() - 86400000,
                stage: 2,
                damagePercentage: 0.15,
                remainingUsefulLife: 2160,
              },
              {
                timestamp: Date.now() - 43200000,
                stage: 2,
                damagePercentage: 0.18,
                remainingUsefulLife: 1800,
              },
            ],
          };

          await indexeddb.saveFaultEvent(criticalFault);
        }
      } catch (error) {
        console.log('Sample data seeding skipped:', error);
      }
    };

    const initSystem = async () => {
      try {
        await indexeddb.init();
        setSystemStatus('ready');

        const params: AeroLoadPredictionParams = {
          windSpeed: 10,
          pitchAngle: 2,
          yawAngle: 0,
          atmosphericDensity: 1.225,
          airfoilData: DEFAULT_AIRFOIL_DATA,
        };

        await new Promise(resolve => setTimeout(resolve, 100));

        const load = predictAeroLoad(params);
        setAeroLoad(load);

        const bladeDeformations: BladeDeformation[] = [];
        const loadVariations = [1.0, 0.95, 1.05];

        for (let i = 0; i < 3; i++) {
          const variationFactor = loadVariations[i];
          const variedLoad = {
            ...load,
            normalForce: load.normalForce * variationFactor,
            tangentialForce: load.tangentialForce * variationFactor,
          };

          const deformation = calculateBladeDeformation({
            aeroLoad: variedLoad,
            bladeLength: BLADE_MATERIAL.bladeLength,
            elasticModulus: BLADE_MATERIAL.elasticModulus,
            momentOfInertia: BLADE_MATERIAL.momentOfInertia,
            torsionalRigidity: BLADE_MATERIAL.torsionalRigidity,
            bladeId: i,
          });

          bladeDeformations.push(deformation);
        }

        setDeformations(bladeDeformations);

        const rotationSpeed = calculateRotationSpeed(params.windSpeed);
        const powerOutput = calculatePowerOutput(params.windSpeed);

        const newState: WindTurbineState = {
          id: `${TURBINE_ID}-${Date.now()}`,
          timestamp: Date.now(),
          windSpeed: params.windSpeed,
          rotationSpeed: rotationSpeed,
          powerOutput: powerOutput,
          bladeAngles: [params.pitchAngle, params.pitchAngle, params.pitchAngle],
          deformationData: bladeDeformations,
        };

        setTurbineState(newState);
        await indexeddb.saveTurbineState(newState, TURBINE_ID);

        await seedSampleData();
      } catch (error) {
        console.error('System initialization failed:', error);
        setSystemStatus('error');
      }
    };

    initSystem();

    return () => {
      indexeddb.close();
    };
  }, []);

  const runSimulation = useCallback(async (params: AeroLoadPredictionParams) => {
    setIsSimulating(true);

    try {
      await new Promise(resolve => setTimeout(resolve, 300));

      const load = predictAeroLoad(params);
      setAeroLoad(load);

      const bladeDeformations: BladeDeformation[] = [];
      const loadVariations = [1.0, 0.95, 1.05];

      for (let i = 0; i < 3; i++) {
        const variationFactor = loadVariations[i];
        const variedLoad = {
          ...load,
          normalForce: load.normalForce * variationFactor,
          tangentialForce: load.tangentialForce * variationFactor,
        };

        const deformation = calculateBladeDeformation({
          aeroLoad: variedLoad,
          bladeLength: BLADE_MATERIAL.bladeLength,
          elasticModulus: BLADE_MATERIAL.elasticModulus,
          momentOfInertia: BLADE_MATERIAL.momentOfInertia,
          torsionalRigidity: BLADE_MATERIAL.torsionalRigidity,
          bladeId: i,
        });

        bladeDeformations.push(deformation);
      }

      setDeformations(bladeDeformations);

      const rotationSpeed = calculateRotationSpeed(params.windSpeed);
      const powerOutput = calculatePowerOutput(params.windSpeed);

      const newState: WindTurbineState = {
        id: `${TURBINE_ID}-${Date.now()}`,
        timestamp: Date.now(),
        windSpeed: params.windSpeed,
        rotationSpeed: rotationSpeed,
        powerOutput: powerOutput,
        bladeAngles: [params.pitchAngle, params.pitchAngle, params.pitchAngle],
        deformationData: bladeDeformations,
      };

      setTurbineState(newState);

      await indexeddb.saveTurbineState(newState, TURBINE_ID);

    } catch (error) {
      console.error('Simulation failed:', error);
    } finally {
      setIsSimulating(false);
    }
  }, []);

  const handleWindSpeedChange = useCallback((value: number) => {
    setWindSpeed(value);
  }, []);

  const handlePitchAngleChange = useCallback((value: number) => {
    setPitchAngle(value);
  }, []);

  const handleRunSimulation = useCallback((params: AeroLoadPredictionParams) => {
    runSimulation(params);
  }, [runSimulation]);

  const stressPointsArray = deformations.map(d => d.stressDistribution);

  if (systemStatus === 'initializing') {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-400">正在初始化 WindPulse 系统...</p>
        </div>
      </div>
    );
  }

  if (systemStatus === 'error') {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-500 text-5xl mb-4">⚠️</div>
          <p className="text-red-400 mb-2">系统初始化失败</p>
          <p className="text-gray-500 text-sm">请刷新页面重试</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <header className="bg-gray-900/80 backdrop-blur-md border-b border-gray-800 px-6 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-lg flex items-center justify-center">
              <span className="text-xl font-bold">W</span>
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">WindPulse</h1>
              <p className="text-xs text-gray-500">风力发电机组气动弹性分析系统</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div className="status-indicator pulse-green"></div>
              <span className="text-sm text-gray-400">系统正常</span>
            </div>
            <div className="text-sm text-gray-500">
              风机: <span className="text-gray-300 font-mono">{TURBINE_ID}</span>
            </div>
          </div>
        </div>
      </header>

      <main className="p-4">
        <div className="grid grid-cols-12 gap-4">
          <div className="col-span-8 row-span-2">
            <div className="glass-panel h-full min-h-[600px] overflow-hidden">
              <div className="p-3 border-b border-gray-700">
                <h3 className="text-sm font-semibold text-gray-300">3D 可视化视图</h3>
              </div>
              <div className="h-[calc(100%-48px)]">
                <WindTurbineScene
                  turbineState={turbineState || undefined}
                  bladeDeformations={deformations.length > 0 ? deformations : undefined}
                />
              </div>
            </div>
          </div>

          <div className="col-span-4">
            <ControlPanel
              windSpeed={windSpeed}
              pitchAngle={pitchAngle}
              onWindSpeedChange={handleWindSpeedChange}
              onPitchAngleChange={handlePitchAngleChange}
              onRunSimulation={handleRunSimulation}
              isSimulating={isSimulating}
            />
          </div>

          <div className="col-span-4">
            <RealTimeMetrics
              turbineState={turbineState || undefined}
              aeroLoad={aeroLoad || undefined}
              deformations={deformations.length > 0 ? deformations : undefined}
            />
          </div>

          <div className="col-span-8">
            {stressPointsArray.length > 0 && (
              <StressChart stressPointsArray={stressPointsArray} />
            )}
          </div>

          <div className="col-span-4">
            <FaultHistory turbineId={TURBINE_ID} />
          </div>
        </div>
      </main>

      <footer className="border-t border-gray-800 px-6 py-3 mt-4">
        <div className="flex items-center justify-between text-xs text-gray-600">
          <span>WindPulse v1.0.0 | 气动弹性分析系统</span>
          <span>基于 Next.js + WebGL + Web Worker + IndexedDB</span>
        </div>
      </footer>
    </div>
  );
}
