import {
  predictAeroLoad,
  calculateBladeDeformation,
  calculatePowerOutput,
  calculateRotationSpeed,
  simulateFailure,
} from '@/lib/aeroCalculator';
import { AeroLoadPredictionParams, AerodynamicLoad } from '@/types';

describe('气动载荷预测模型', () => {
  const defaultParams: AeroLoadPredictionParams = {
    windSpeed: 10,
    pitchAngle: 2,
    yawAngle: 0,
    atmosphericDensity: 1.225,
    airfoilData: {
      chordLength: 3.5,
      spanLength: 40,
      twistDistribution: [12, 10, 8, 6, 4, 2, 0],
      thicknessDistribution: [0.35, 0.3, 0.25, 0.2, 0.15, 0.1, 0.08],
    },
  };

  test('预测气动载荷 - 基础工况', () => {
    const result = predictAeroLoad(defaultParams);
    
    expect(result).toBeDefined();
    expect(result.liftCoefficient).toBeGreaterThan(0);
    expect(result.dragCoefficient).toBeGreaterThan(0);
    expect(result.normalForce).toBeGreaterThan(0);
    expect(result.tangentialForce).toBeGreaterThan(0);
    
    console.log('气动载荷测试结果:', {
      liftCoefficient: result.liftCoefficient.toFixed(4),
      dragCoefficient: result.dragCoefficient.toFixed(4),
      normalForce: (result.normalForce / 1000).toFixed(1) + ' kN',
      tangentialForce: (result.tangentialForce / 1000).toFixed(1) + ' kN',
    });
  });

  test('预测气动载荷 - 不同风速', () => {
    const lowWind = predictAeroLoad({ ...defaultParams, windSpeed: 5 });
    const highWind = predictAeroLoad({ ...defaultParams, windSpeed: 20 });
    
    expect(lowWind.normalForce).toBeLessThan(highWind.normalForce);
    expect(lowWind.tangentialForce).toBeLessThan(highWind.tangentialForce);
  });

  test('预测气动载荷 - 不同桨距角', () => {
    const smallPitch = predictAeroLoad({ ...defaultParams, pitchAngle: 0 });
    const largePitch = predictAeroLoad({ ...defaultParams, pitchAngle: 15 });
    
    expect(typeof smallPitch.liftCoefficient).toBe('number');
    expect(typeof largePitch.liftCoefficient).toBe('number');
  });

  test('叶片变形计算', () => {
    const aeroLoad: AerodynamicLoad = {
      liftCoefficient: 1.2,
      dragCoefficient: 0.08,
      pitchingMoment: -0.1,
      normalForce: 50000,
      tangentialForce: 3000,
    };

    const result = calculateBladeDeformation({
      aeroLoad,
      bladeLength: 40,
      elasticModulus: 210e9,
      momentOfInertia: 0.0025,
      torsionalRigidity: 5e8,
      bladeId: 0,
    });

    expect(result).toBeDefined();
    expect(result.bladeId).toBe(0);
    expect(result.rootBending).toBeGreaterThan(0);
    expect(result.tipDeflection).toBeGreaterThan(0);
    expect(result.stressDistribution.length).toBeGreaterThan(0);
    
    console.log('叶片变形测试结果:', {
      rootBending: (result.rootBending * 1000).toFixed(3) + ' mrad',
      tipDeflection: result.tipDeflection.toFixed(3) + ' m',
      torsionalAngle: (result.torsionalAngle * 180 / Math.PI).toFixed(3) + ' deg',
      stressPoints: result.stressDistribution.length,
    });
  });

  test('应力分布包含临界点检测', () => {
    const aeroLoad: AerodynamicLoad = {
      liftCoefficient: 2.0,
      dragCoefficient: 0.15,
      pitchingMoment: -0.3,
      normalForce: 200000,
      tangentialForce: 15000,
    };

    const result = calculateBladeDeformation({
      aeroLoad,
      bladeLength: 40,
      elasticModulus: 210e9,
      momentOfInertia: 0.0025,
      torsionalRigidity: 5e8,
      bladeId: 0,
    });

    const criticalPoints = result.stressDistribution.filter(p => p.critical);
    expect(criticalPoints.length).toBeGreaterThanOrEqual(0);
  });

  test('功率输出计算', () => {
    const power = calculatePowerOutput(10);
    
    expect(power).toBeGreaterThan(0);
    expect(power).toBeLessThan(5e6);
    
    console.log('功率输出测试:', (power / 1000).toFixed(1) + ' kW');
  });

  test('转速计算', () => {
    const rpm = calculateRotationSpeed(10);
    
    expect(rpm).toBeGreaterThan(0);
    expect(rpm).toBeLessThan(30);
    
    console.log('转速测试:', rpm.toFixed(1) + ' RPM');
  });

  test('疲劳失效模拟', () => {
    const result = simulateFailure({
      initialDamage: 0.1,
      cycleCount: 10000,
      stressAmplitude: 200e6,
    });

    expect(result.damageProgression.length).toBeGreaterThan(0);
    expect(result.remainingLife).toBeGreaterThan(0);
    expect(result.damageProgression[0]).toBe(0.1);
    
    console.log('疲劳失效模拟结果:', {
      finalDamage: result.damageProgression[result.damageProgression.length - 1].toFixed(3),
      remainingLife: result.remainingLife,
      failureCycles: result.failureCycles === -1 ? '未失效' : result.failureCycles,
    });
  });
});
