import { IndexedDBService } from '@/lib/indexeddb';
import { FaultEvent, WindTurbineState, FaultType, FaultSeverity } from '@/types';

describe('IndexedDB 故障演化轨迹存储', () => {
  let dbService: IndexedDBService;
  const testTurbineId = 'test-turbine-001';

  beforeAll(async () => {
    dbService = new IndexedDBService();
    await dbService.init();
  });

  afterAll(async () => {
    await dbService.close();
  });

  test('初始化数据库连接', async () => {
    expect(dbService).toBeDefined();
    console.log('✓ IndexedDB 连接初始化成功');
  });

  test('存储故障事件', async () => {
    const fault: FaultEvent = {
      id: 'test-fault-001',
      turbineId: testTurbineId,
      timestamp: Date.now(),
      faultType: FaultType.BLADE_CRACK,
      severity: FaultSeverity.MEDIUM,
      description: '测试故障事件',
      sensorData: [],
      progression: [
        {
          timestamp: Date.now(),
          stage: 1,
          damagePercentage: 0.2,
          remainingUsefulLife: 5000,
        },
      ],
    };

    const result = await dbService.saveFaultEvent(fault);
    
    expect(result).toBe('test-fault-001');
    console.log('✓ 故障事件存储成功');
  });

  test('查询故障事件', async () => {
    const faults = await dbService.getFaultEvents(testTurbineId);
    
    expect(Array.isArray(faults)).toBe(true);
    expect(faults.length).toBeGreaterThan(0);
    
    const testFault = faults.find(f => f.id === 'test-fault-001');
    expect(testFault).toBeDefined();
    expect(testFault?.faultType).toBe(FaultType.BLADE_CRACK);
    
    console.log('✓ 故障事件查询成功，数量:', faults.length);
  });

  test('添加故障演化阶段', async () => {
    await dbService.addFaultProgression('test-fault-001', {
      timestamp: Date.now(),
      stage: 2,
      damagePercentage: 0.35,
      remainingUsefulLife: 3000,
    });

    const fault = await dbService.getFaultProgression('test-fault-001');
    
    expect(fault).toBeDefined();
    expect(fault?.progression.length).toBe(2);
    expect(fault?.progression[1].damagePercentage).toBe(0.35);
    
    console.log('✓ 故障演化阶段添加成功');
  });

  test('存储风机状态', async () => {
    const state: WindTurbineState = {
      id: 'test-state-001',
      timestamp: Date.now(),
      windSpeed: 12,
      rotationSpeed: 15,
      powerOutput: 2500000,
      bladeAngles: [2, 2, 2],
      deformationData: [],
    };

    const result = await dbService.saveTurbineState(state, testTurbineId);
    
    expect(result).toBe('test-state-001');
    console.log('✓ 风机状态存储成功');
  });

  test('查询风机状态历史', async () => {
    const states = await dbService.getTurbineStates(testTurbineId);
    
    expect(Array.isArray(states)).toBe(true);
    expect(states.length).toBeGreaterThan(0);
    
    const testState = states.find(s => s.id === 'test-state-001');
    expect(testState).toBeDefined();
    expect(testState?.windSpeed).toBe(12);
    
    console.log('✓ 风机状态查询成功，数量:', states.length);
  });

  test('按严重程度筛选故障', async () => {
    const faults = await dbService.getFaultEvents(testTurbineId);
    const mediumFaults = faults.filter(f => f.severity === FaultSeverity.MEDIUM);
    
    expect(mediumFaults.length).toBeGreaterThan(0);
    console.log('✓ 按严重程度筛选成功');
  });

  test('故障演化轨迹完整性', async () => {
    const fault = await dbService.getFaultProgression('test-fault-001');
    
    expect(fault?.progression).toBeDefined();
    expect(fault?.progression.length).toBe(2);
    
    const progression = fault?.progression;
    if (progression) {
      expect(progression[0].stage).toBe(1);
      expect(progression[1].stage).toBe(2);
      expect(progression[0].damagePercentage).toBeLessThan(progression[1].damagePercentage);
      expect(progression[0].remainingUsefulLife).toBeGreaterThan(progression[1].remainingUsefulLife);
    }
    
    console.log('✓ 故障演化轨迹完整性验证通过');
  });
});
