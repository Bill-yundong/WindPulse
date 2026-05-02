'use client';

import { useState } from 'react';
import { AeroLoadPredictionParams } from '@/types';

interface ControlPanelProps {
  windSpeed: number;
  pitchAngle: number;
  onWindSpeedChange: (value: number) => void;
  onPitchAngleChange: (value: number) => void;
  onRunSimulation: (params: AeroLoadPredictionParams) => void;
  isSimulating: boolean;
}

export function ControlPanel({
  windSpeed,
  pitchAngle,
  onWindSpeedChange,
  onPitchAngleChange,
  onRunSimulation,
  isSimulating,
}: ControlPanelProps) {
  const [yawAngle, setYawAngle] = useState(0);

  const handleRunSimulation = () => {
    const params: AeroLoadPredictionParams = {
      windSpeed,
      pitchAngle,
      yawAngle,
      atmosphericDensity: 1.225,
      airfoilData: {
        chordLength: 3.5,
        spanLength: 40,
        twistDistribution: [12, 10, 8, 6, 4, 2, 0],
        thicknessDistribution: [0.35, 0.3, 0.25, 0.2, 0.15, 0.1, 0.08],
      },
    };
    onRunSimulation(params);
  };

  return (
    <div className="glass-panel p-4">
      <h3 className="text-lg font-semibold text-white border-b border-gray-700 pb-2 mb-4">
        控制面板
      </h3>

      <div className="space-y-4">
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm text-gray-400">风速</label>
            <span className="text-sm font-mono text-white">{windSpeed.toFixed(1)} m/s</span>
          </div>
          <input
            type="range"
            min="0"
            max="30"
            step="0.5"
            value={windSpeed}
            onChange={(e) => onWindSpeedChange(parseFloat(e.target.value))}
            className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
          />
          <div className="flex justify-between text-xs text-gray-600 mt-1">
            <span>0</span>
            <span>15</span>
            <span>30 m/s</span>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm text-gray-400">桨距角</label>
            <span className="text-sm font-mono text-white">{pitchAngle.toFixed(1)}°</span>
          </div>
          <input
            type="range"
            min="-10"
            max="30"
            step="0.5"
            value={pitchAngle}
            onChange={(e) => onPitchAngleChange(parseFloat(e.target.value))}
            className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-yellow-500"
          />
          <div className="flex justify-between text-xs text-gray-600 mt-1">
            <span>-10°</span>
            <span>10°</span>
            <span>30°</span>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm text-gray-400">偏航角</label>
            <span className="text-sm font-mono text-white">{yawAngle.toFixed(1)}°</span>
          </div>
          <input
            type="range"
            min="-30"
            max="30"
            step="0.5"
            value={yawAngle}
            onChange={(e) => setYawAngle(parseFloat(e.target.value))}
            className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-green-500"
          />
          <div className="flex justify-between text-xs text-gray-600 mt-1">
            <span>-30°</span>
            <span>0°</span>
            <span>30°</span>
          </div>
        </div>

        <div className="pt-2">
          <button
            onClick={handleRunSimulation}
            disabled={isSimulating}
            className={`w-full py-2 px-4 rounded-lg font-medium transition-all ${
              isSimulating
                ? 'bg-gray-700 text-gray-500 cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-500 text-white'
            }`}
          >
            {isSimulating ? (
              <span className="flex items-center justify-center gap-2">
                <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></span>
                模拟计算中...
              </span>
            ) : (
              '运行气动载荷模拟'
            )}
          </button>
        </div>

        <div className="pt-2 border-t border-gray-700">
          <p className="text-xs text-gray-500">
            提示: 调整参数后点击&quot;运行气动载荷模拟&quot;按钮，系统将在 Web Worker 中异步执行计算。
          </p>
        </div>
      </div>
    </div>
  );
}

export default ControlPanel;
