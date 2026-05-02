'use client';

import { useEffect, useState } from 'react';
import { FaultEvent, FaultSeverity } from '@/types';
import { indexeddb } from '@/lib/indexeddb';

interface FaultHistoryProps {
  turbineId: string;
}

const severityConfig: Record<FaultSeverity, { color: string; label: string; bgColor: string }> = {
  [FaultSeverity.LOW]: { color: 'text-green-400', label: '低', bgColor: 'bg-green-900/30' },
  [FaultSeverity.MEDIUM]: { color: 'text-yellow-400', label: '中', bgColor: 'bg-yellow-900/30' },
  [FaultSeverity.HIGH]: { color: 'text-orange-400', label: '高', bgColor: 'bg-orange-900/30' },
  [FaultSeverity.CRITICAL]: { color: 'text-red-400', label: '危急', bgColor: 'bg-red-900/30' },
};

const faultTypeLabels: Record<string, string> = {
  blade_crack: '叶片裂纹',
  bearing_failure: '轴承故障',
  gearbox_wear: '齿轮箱磨损',
  aerodynamic_stall: '气动失速',
  vibration_anomaly: '振动异常',
};

export function FaultHistory({ turbineId }: FaultHistoryProps) {
  const [faults, setFaults] = useState<FaultEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadFaults();
  }, [turbineId]);

  const loadFaults = async () => {
    setLoading(true);
    try {
      await indexeddb.init();
      const data = await indexeddb.getFaultEvents(turbineId, 20);
      setFaults(data);
    } catch (error) {
      console.error('Failed to load faults:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleString('zh-CN');
  };

  return (
    <div className="glass-panel p-4">
      <div className="flex items-center justify-between border-b border-gray-700 pb-2 mb-4">
        <h3 className="text-lg font-semibold text-white">故障历史记录</h3>
        <button 
          onClick={loadFaults}
          className="text-xs text-blue-400 hover:text-blue-300"
        >
          刷新
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
        </div>
      ) : faults.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          <p>暂无故障记录</p>
          <p className="text-xs mt-1">系统运行正常</p>
        </div>
      ) : (
        <div className="space-y-2 max-h-80 overflow-y-auto">
          {faults.map((fault) => {
            const config = severityConfig[fault.severity];
            const latestProgression = fault.progression?.[fault.progression.length - 1];

            return (
              <div 
                key={fault.id} 
                className={`p-3 rounded-lg ${config.bgColor} border-l-4 ${
                  fault.severity === FaultSeverity.CRITICAL ? 'border-red-500' :
                  fault.severity === FaultSeverity.HIGH ? 'border-orange-500' :
                  fault.severity === FaultSeverity.MEDIUM ? 'border-yellow-500' :
                  'border-green-500'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-medium text-white">
                    {faultTypeLabels[fault.faultType] || fault.faultType}
                  </span>
                  <span className={`text-xs px-2 py-0.5 rounded ${config.color} ${config.bgColor}`}>
                    {config.label}
                  </span>
                </div>
                
                <p className="text-xs text-gray-400 mb-2">{fault.description}</p>
                
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-500">{formatTime(fault.timestamp)}</span>
                  {latestProgression && (
                    <span className={latestProgression.damagePercentage > 0.8 ? 'text-red-400' : 'text-gray-400'}>
                      损伤: {(latestProgression.damagePercentage * 100).toFixed(1)}%
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default FaultHistory;
