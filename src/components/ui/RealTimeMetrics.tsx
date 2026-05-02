'use client';

import { WindTurbineState, AerodynamicLoad, BladeDeformation } from '@/types';

interface RealTimeMetricsProps {
  turbineState?: WindTurbineState;
  aeroLoad?: AerodynamicLoad;
  deformations?: BladeDeformation[];
}

export function RealTimeMetrics({ turbineState, aeroLoad, deformations }: RealTimeMetricsProps) {
  const formatValue = (value: number, unit: string, decimals: number = 2) => {
    return `${value.toFixed(decimals)} ${unit}`;
  };

  const calculateKineticEnergy = () => {
    if (!turbineState) return 0;
    const I = 1e6;
    const omega = (turbineState.rotationSpeed * 2 * Math.PI) / 60;
    return 0.5 * I * omega * omega;
  };

  const kineticEnergy = calculateKineticEnergy();

  const getStatusColor = (value: number, thresholds: [number, number]) => {
    if (value > thresholds[1]) return 'text-red-400 bg-red-900/30';
    if (value > thresholds[0]) return 'text-yellow-400 bg-yellow-900/30';
    return 'text-green-400 bg-green-900/30';
  };

  return (
    <div className="glass-panel p-4 space-y-4">
      <h3 className="text-lg font-semibold text-white border-b border-gray-700 pb-2">
        实时参数监控
      </h3>
      
      <div className="grid grid-cols-2 gap-3">
        <div className={`p-3 rounded-lg ${getStatusColor(turbineState?.windSpeed || 0, [12, 20])}`}>
          <div className="text-xs text-gray-400 mb-1">风速</div>
          <div className="text-2xl font-bold">
            {turbineState ? formatValue(turbineState.windSpeed, 'm/s') : '--'}
          </div>
        </div>

        <div className={`p-3 rounded-lg ${getStatusColor(turbineState?.rotationSpeed || 0, [15, 20])}`}>
          <div className="text-xs text-gray-400 mb-1">转速</div>
          <div className="text-2xl font-bold">
            {turbineState ? formatValue(turbineState.rotationSpeed, 'RPM', 1) : '--'}
          </div>
        </div>

        <div className="p-3 rounded-lg bg-blue-900/30">
          <div className="text-xs text-gray-400 mb-1">动能</div>
          <div className="text-2xl font-bold text-blue-400">
            {turbineState ? formatValue(kineticEnergy / 1000, 'kJ', 1) : '--'}
          </div>
        </div>

        <div className="p-3 rounded-lg bg-emerald-900/30">
          <div className="text-xs text-gray-400 mb-1">发电功率</div>
          <div className="text-2xl font-bold text-emerald-400">
            {turbineState ? formatValue(turbineState.powerOutput / 1000, 'MW', 2) : '--'}
          </div>
        </div>
      </div>

      {aeroLoad && (
        <div className="border-t border-gray-700 pt-4">
          <h4 className="text-sm font-semibold text-gray-300 mb-3">气动载荷参数</h4>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">升力系数:</span>
              <span className="text-white font-mono">{aeroLoad.liftCoefficient.toFixed(4)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">阻力系数:</span>
              <span className="text-white font-mono">{aeroLoad.dragCoefficient.toFixed(4)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">法向力:</span>
              <span className="text-white font-mono">{(aeroLoad.normalForce / 1000).toFixed(1)} kN</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">切向力:</span>
              <span className="text-white font-mono">{(aeroLoad.tangentialForce / 1000).toFixed(1)} kN</span>
            </div>
          </div>
        </div>
      )}

      {deformations && deformations.length > 0 && (
        <div className="border-t border-gray-700 pt-4">
          <h4 className="text-sm font-semibold text-gray-300 mb-3">叶片变形状态</h4>
          <div className="space-y-2">
            {deformations.map((def, idx) => (
              <div key={idx} className="p-2 bg-gray-800/50 rounded-lg">
                <div className="text-xs text-gray-400 mb-1">叶片 {idx + 1}</div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="text-center">
                    <div className="text-gray-500">根部弯曲</div>
                    <div className="text-white font-mono">{(def.rootBending * 1000).toFixed(2)} mrad</div>
                  </div>
                  <div className="text-center">
                    <div className="text-gray-500">叶尖挠度</div>
                    <div className="text-white font-mono">{def.tipDeflection.toFixed(2)} m</div>
                  </div>
                  <div className="text-center">
                    <div className="text-gray-500">扭转角</div>
                    <div className="text-white font-mono">{(def.torsionalAngle * 180 / Math.PI).toFixed(2)}°</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default RealTimeMetrics;
