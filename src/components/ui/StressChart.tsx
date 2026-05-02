'use client';

import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { StressPoint } from '@/types';

interface StressChartProps {
  stressPointsArray: StressPoint[][];
}

function formatStressData(stressPointsArray: StressPoint[][]) {
  const data: { position: string; [key: string]: number | string }[] = [];

  if (!stressPointsArray || stressPointsArray.length === 0) return data;

  const numPoints = stressPointsArray[0].length;

  for (let i = 0; i < numPoints; i++) {
    const point: { position: string; [key: string]: number | string } = {
      position: `${(stressPointsArray[0][i].position * 100).toFixed(0)}%`,
    };

    stressPointsArray.forEach((points, bladeIdx) => {
      if (points[i]) {
        point[`叶片${bladeIdx + 1}`] = points[i].stressValue / 1e6;
      }
    });

    data.push(point);
  }

  return data;
}

export function StressChart({ stressPointsArray }: StressChartProps) {
  const data = formatStressData(stressPointsArray);
  const colors = ['#3b82f6', '#f59e0b', '#ef4444'];

  return (
    <div className="glass-panel p-4">
      <h3 className="text-lg font-semibold text-white border-b border-gray-700 pb-2 mb-4">
        叶片应力分布
      </h3>

      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data}>
            <defs>
              {colors.map((color, idx) => (
                <linearGradient key={`gradient-${idx}`} id={`colorBlade${idx + 1}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={color} stopOpacity={0.3}/>
                  <stop offset="95%" stopColor={color} stopOpacity={0}/>
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
            <XAxis
              dataKey="position"
              stroke="#9ca3af"
              tick={{ fill: '#9ca3af', fontSize: 12 }}
              label={{ value: '展向位置', position: 'insideBottom', offset: -5, fill: '#9ca3af' }}
            />
            <YAxis
              stroke="#9ca3af"
              tick={{ fill: '#9ca3af', fontSize: 12 }}
              label={{ value: '应力 (MPa)', angle: -90, position: 'insideLeft', fill: '#9ca3af' }}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#1f2937',
                border: '1px solid #374151',
                borderRadius: '8px',
                color: '#fff'
              }}
              formatter={(value) => {
                const numValue = typeof value === 'number' ? value : 0;
                return [`${numValue.toFixed(2)} MPa`, ''];
              }}
            />
            <Legend
              wrapperStyle={{ color: '#9ca3af' }}
            />
            {stressPointsArray.map((_, idx) => (
              <Area
                key={`blade-${idx}`}
                type="monotone"
                dataKey={`叶片${idx + 1}`}
                stroke={colors[idx]}
                fillOpacity={1}
                fill={`url(#colorBlade${idx + 1})`}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export default StressChart;
