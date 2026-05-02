export interface WindTurbineState {
  id: string;
  timestamp: number;
  windSpeed: number;
  rotationSpeed: number;
  powerOutput: number;
  bladeAngles: number[];
  deformationData: BladeDeformation[];
}

export interface BladeDeformation {
  bladeId: number;
  rootBending: number;
  tipDeflection: number;
  torsionalAngle: number;
  stressDistribution: StressPoint[];
}

export interface StressPoint {
  position: number;
  stressValue: number;
  critical: boolean;
}

export interface AerodynamicLoad {
  liftCoefficient: number;
  dragCoefficient: number;
  pitchingMoment: number;
  normalForce: number;
  tangentialForce: number;
}

export interface FaultEvent {
  id: string;
  turbineId: string;
  timestamp: number;
  faultType: FaultType;
  severity: FaultSeverity;
  description: string;
  sensorData: SensorReading[];
  progression: FaultProgression[];
}

export enum FaultType {
  BLADE_CRACK = 'blade_crack',
  BEARING_FAILURE = 'bearing_failure',
  GEARBOX_WEAR = 'gearbox_wear',
  AERODYNAMIC_STALL = 'aerodynamic_stall',
  VIBRATION_ANOMALY = 'vibration_anomaly',
}

export enum FaultSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical',
}

export interface SensorReading {
  id?: string;
  sensorId: string;
  sensorType: string;
  value: number;
  unit: string;
  timestamp: number;
}

export interface FaultProgression {
  timestamp: number;
  stage: number;
  damagePercentage: number;
  remainingUsefulLife: number;
}

export interface WorkerMessage {
  type: WorkerMessageType;
  payload: any;
  requestId: string;
}

export enum WorkerMessageType {
  PREDICT_AERO_LOAD = 'predict_aero_load',
  CALCULATE_DEFORMATION = 'calculate_deformation',
  SIMULATE_FAILURE = 'simulate_failure',
  CANCEL = 'cancel',
}

export interface AeroLoadPredictionParams {
  windSpeed: number;
  pitchAngle: number;
  yawAngle: number;
  atmosphericDensity: number;
  airfoilData: AirfoilData;
}

export interface AirfoilData {
  chordLength: number;
  spanLength: number;
  twistDistribution: number[];
  thicknessDistribution: number[];
}
