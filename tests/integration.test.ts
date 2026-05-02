import { predictAeroLoad, calculateBladeDeformation, calculatePowerOutput, calculateRotationSpeed } from '@/lib/aeroCalculator';
import { IndexedDBService } from '@/lib/indexeddb';
import { AeroLoadPredictionParams, WindTurbineState, FaultEvent, FaultType, FaultSeverity } from '@/types';

describe('集成测试 - 完整业务流程', () => {
  let dbService: IndexedDBService;
  const testTurbineId = 'integration-test-001';

  beforeAll(async () => {
    dbService = new IndexedDBService();
    await dbService.init();
  });

  afterAll(async () => {
    await dbService.close();
  });

  test('端到端流程: 气动载荷计算 → 叶片变形 → 状态存储', async () => {
    console.log('\n=== 端到端集成测试 ===');

    const params: AeroLoadPredictionParams = {
      windSpeed: 12,
      pitchAngle: 3,
      yawAngle: 0,
      atmosphericDensity: 1.225,
      airfoilData: {
        chordLength: 3.5,
        spanLength: 40,
        twistDistribution: [12, 10, 8, 6, 4, 2, 0],
        thicknessDistribution: [0.35, 0.3, 0.25, 0.2, 0.15, 0.1, 0.08],
      },
    };

    console.log('步骤1: 计算气动载荷');
    const aeroLoad = predictAeroLoad(params);
    expect(aeroLoad).toBeDefined();
    console.log(`  - 升力系数: ${aeroLoad.liftCoefficient.toFixed(4)}`);
    console.log(`  - 法向力: ${(aeroLoad.normalForce / 1000).toFixed(1)} kN`);
    console.log(`  - 切向力: ${(aeroLoad.tangentialForce / 1000).toFixed(1)} kN`);

    console.log('\n步骤2: 计算叶片变形');
    const deformations = [];
    for (let i = 0; i < 3; i++) {
      const variationFactor = [1.0, 0.95, 1.05][i];
      const deformation = calculateBladeDeformation({
        aeroLoad: {
          ...aeroLoad,
          normalForce: aeroLoad.normalForce * variationFactor,
          tangentialForce: aeroLoad.tangentialForce * variationFactor,
        },
        bladeLength: 40,
        elasticModulus: 210e9,
        momentOfInertia: 0.0025,
        torsionalRigidity: 5e8,
        bladeId: i,
      });
      deformations.push(deformation);
      console.log(`  - 叶片${i + 1}: 根部弯曲=${(deformation.rootBending * 1000).toFixed(3)} mrad, 叶尖挠度=${deformation.tipDeflection.toFixed(3)} m`);
    }

    console.log('\n步骤3: 计算功率和转速');
    const powerOutput = calculatePowerOutput(params.windSpeed);
    const rotationSpeed = calculateRotationSpeed(params.windSpeed);
    console.log(`  - 功率输出: ${(powerOutput / 1000).toFixed(1)} kW`);
    console.log(`  - 转速: ${rotationSpeed.toFixed(1)} RPM`);

    console.log('\n步骤4: 存储风机状态');
    const state: WindTurbineState = {
      id: `state-${Date.now()}`,
      timestamp: Date.now(),
      windSpeed: params.windSpeed,
      rotationSpeed: rotationSpeed,
      powerOutput: powerOutput,
      bladeAngles: [params.pitchAngle, params.pitchAngle, params.pitchAngle],
      deformationData: deformations,
    };

    const savedId = await dbService.saveTurbineState(state, testTurbineId);
    expect(savedId).toBe(state.id);
    console.log(`  - 状态已存储，ID: ${savedId}`);

    console.log('\n步骤5: 验证存储的数据');
    const savedStates = await dbService.getTurbineStates(testTurbineId);
    const savedState = savedStates.find(s => s.id === state.id);
    expect(savedState).toBeDefined();
    expect(savedState?.windSpeed).toBe(12);
    expect(savedState?.rotationSpeed).toBeCloseTo(rotationSpeed, 2);
    console.log('  - 数据验证通过');

    console.log('\n✓ 端到端流程测试完成');
  });

  test('故障监测与演化追踪流程', async () => {
    console.log('\n=== 故障监测与演化追踪测试 ===');

    console.log('步骤1: 创建初始故障事件');
    const initialFault: FaultEvent = {
      id: 'fault-integration-001',
      turbineId: testTurbineId,
      timestamp: Date.now(),
      faultType: FaultType.VIBRATION_ANOMALY,
      severity: FaultSeverity.LOW,
      description: '检测到振动异常',
      sensorData: [
        {
          id: 'sensor-001',
          sensorId: 'vib-01',
          sensorType: 'vibration',
          value: 2.8,
          unit: 'mm/s',
          timestamp: Date.now(),
        },
      ],
      progression: [
        {
          timestamp: Date.now(),
          stage: 1,
          damagePercentage: 0.08,
          remainingUsefulLife: 7000,
        },
      ],
    };

    await dbService.saveFaultEvent(initialFault);
    console.log('  - 初始故障已创建');

    console.log('\n步骤2: 添加演化阶段');
    await dbService.addFaultProgression('fault-integration-001', {
      timestamp: Date.now() + 3600000,
      stage: 2,
      damagePercentage: 0.15,
      remainingUsefulLife: 4500,
    });

    await dbService.addFaultProgression('fault-integration-001', {
      timestamp: Date.now() + 7200000,
      stage: 3,
      damagePercentage: 0.25,
      remainingUsefulLife: 2000,
    });
    console.log('  - 演化阶段已添加');

    console.log('\n步骤3: 查询完整演化轨迹');
    const fault = await dbService.getFaultProgression('fault-integration-001');
    expect(fault).toBeDefined();
    expect(fault?.progression.length).toBe(3);

    console.log('  - 演化轨迹:');
    fault?.progression.forEach((p, idx) => {
      console.log(`    阶段${idx + 1}: 损伤=${(p.damagePercentage * 100).toFixed(1)}%, 剩余寿命=${p.remainingUsefulLife}h`);
    });

    console.log('\n步骤4: 验证演化趋势');
    const progression = fault?.progression;
    if (progression) {
      expect(progression[0].damagePercentage).toBeLessThan(progression[1].damagePercentage);
      expect(progression[1].damagePercentage).toBeLessThan(progression[2].damagePercentage);
      expect(progression[0].remainingUsefulLife).toBeGreaterThan(progression[1].remainingUsefulLife);
      expect(progression[1].remainingUsefulLife).toBeGreaterThan(progression[2].remainingUsefulLife);
    }
    console.log('  - 演化趋势验证通过');

    console.log('\n✓ 故障监测与演化追踪测试完成');
  });

  test('多叶片应力分布一致性检查', async () => {
    console.log('\n=== 多叶片应力分布一致性测试 ===');

    const params: AeroLoadPredictionParams = {
      windSpeed: 15,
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

    const aeroLoad = predictAeroLoad(params);
    const loadVariations = [1.0, 0.97, 1.03];
    const maxStresses: number[] = [];

    console.log('计算三片叶片的应力分布:');
    for (let i = 0; i < 3; i++) {
      const deformation = calculateBladeDeformation({
        aeroLoad: {
          ...aeroLoad,
          normalForce: aeroLoad.normalForce * loadVariations[i],
        },
        bladeLength: 40,
        elasticModulus: 210e9,
        momentOfInertia: 0.0025,
        torsionalRigidity: 5e8,
        bladeId: i,
      });

      const maxStress = Math.max(...deformation.stressDistribution.map(p => Math.abs(p.stressValue)));
      maxStresses.push(maxStress);
      console.log(`  叶片${i + 1}: 最大应力=${(maxStress / 1e6).toFixed(1)} MPa`);
    }

    const avgStress = maxStresses.reduce((a, b) => a + b, 0) / maxStresses.length;
    const variance = maxStresses.reduce((sum, s) => sum + Math.pow(s - avgStress, 2), 0) / maxStresses.length;
    const cv = Math.sqrt(variance) / avgStress;

    console.log(`\n统计分析:`);
    console.log(`  - 平均最大应力: ${(avgStress / 1e6).toFixed(1)} MPa`);
    console.log(`  - 变异系数: ${(cv * 100).toFixed(1)}%`);
    
    expect(cv).toBeLessThan(0.1);
    console.log('✓ 多叶片应力分布一致性验证通过');
  });
});
