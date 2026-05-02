import { WorkerMessage, WorkerMessageType, AeroLoadPredictionParams, AerodynamicLoad, BladeDeformation, StressPoint } from '@/types';

const AIR_DENSITY = 1.225;

function calculateAngleOfAttack(pitchAngle: number, windSpeed: number, rotationSpeed: number, radius: number = 40): number {
  const relativeSpeed = windSpeed + rotationSpeed * radius * 0.001;
  return pitchAngle + Math.atan2(windSpeed, relativeSpeed) * (180 / Math.PI);
}

function calculateLiftCoefficient(angleOfAttack: number): number {
  const alphaRad = angleOfAttack * (Math.PI / 180);
  
  if (Math.abs(angleOfAttack) > 15) {
    return 1.2 * Math.sin(alphaRad * 2) * Math.exp(-Math.pow((angleOfAttack - 15) / 10, 2));
  }
  
  return 2 * Math.PI * alphaRad * (1 + 0.08 * alphaRad);
}

function calculateDragCoefficient(angleOfAttack: number, liftCoefficient: number): number {
  const alphaRad = angleOfAttack * (Math.PI / 180);
  const parasiticDrag = 0.008 + 0.001 * Math.abs(angleOfAttack) / 10;
  const inducedDrag = Math.pow(liftCoefficient, 2) / (Math.PI * 8);
  return parasiticDrag + inducedDrag;
}

function calculatePitchingMoment(angleOfAttack: number, liftCoefficient: number): number {
  const alphaRad = angleOfAttack * (Math.PI / 180);
  return -0.5 * Math.PI * alphaRad * (1 + 0.1 * Math.abs(liftCoefficient));
}

function predictAeroLoad(params: AeroLoadPredictionParams): AerodynamicLoad {
  const angleOfAttack = calculateAngleOfAttack(
    params.pitchAngle,
    params.windSpeed,
    10,
    params.airfoilData.spanLength
  );

  const liftCoefficient = calculateLiftCoefficient(angleOfAttack);
  const dragCoefficient = calculateDragCoefficient(angleOfAttack, liftCoefficient);
  const pitchingMoment = calculatePitchingMoment(angleOfAttack, liftCoefficient);

  const dynamicPressure = 0.5 * params.atmosphericDensity * Math.pow(params.windSpeed, 2);
  const wingArea = params.airfoilData.chordLength * params.airfoilData.spanLength;

  const normalForce = dynamicPressure * wingArea * liftCoefficient;
  const tangentialForce = dynamicPressure * wingArea * dragCoefficient;

  return {
    liftCoefficient,
    dragCoefficient,
    pitchingMoment,
    normalForce,
    tangentialForce,
  };
}

function calculateBladeDeformation(params: {
  aeroLoad: AerodynamicLoad;
  bladeLength: number;
  elasticModulus: number;
  momentOfInertia: number;
  torsionalRigidity: number;
}): BladeDeformation {
  const { aeroLoad, bladeLength, elasticModulus, momentOfInertia, torsionalRigidity } = params;

  const maxBendingMoment = aeroLoad.normalForce * bladeLength * 0.375;
  const rootBending = maxBendingMoment / (elasticModulus * momentOfInertia);

  const tipDeflection = (aeroLoad.normalForce * Math.pow(bladeLength, 4)) / 
    (8 * elasticModulus * momentOfInertia);

  const torsionalAngle = (aeroLoad.pitchingMoment * bladeLength) / torsionalRigidity;

  const stressPoints: StressPoint[] = [];
  const numPoints = 20;
  
  for (let i = 0; i <= numPoints; i++) {
    const position = (i / numPoints) * bladeLength;
    const distanceFromRoot = bladeLength - position;
    const bendingMoment = aeroLoad.normalForce * distanceFromRoot;
    const stressValue = (bendingMoment * 0.02) / momentOfInertia;
    const yieldStrength = 350e6;
    const critical = Math.abs(stressValue) > yieldStrength * 0.8;
    
    stressPoints.push({
      position: i / numPoints,
      stressValue,
      critical,
    });
  }

  return {
    bladeId: 0,
    rootBending,
    tipDeflection,
    torsionalAngle,
    stressDistribution: stressPoints,
  };
}

function simulateFailure(params: {
  initialDamage: number;
  cycleCount: number;
  stressAmplitude: number;
}): {
  damageProgression: number[];
  remainingLife: number;
  failureCycles: number;
} {
  const { initialDamage, cycleCount, stressAmplitude } = params;
  
  const fatigueCoefficient = 900e6;
  const fatigueExponent = -0.12;
  const damagePerCycle = Math.pow(stressAmplitude / fatigueCoefficient, 1 / Math.abs(fatigueExponent));

  const damageProgression: number[] = [initialDamage];
  let currentDamage = initialDamage;
  let remainingLife = cycleCount;

  for (let i = 1; i <= cycleCount; i++) {
    currentDamage += damagePerCycle;
    damageProgression.push(currentDamage);
    
    if (currentDamage >= 1.0) {
      remainingLife = i;
      break;
    }
  }

  const failureCycles = remainingLife < cycleCount ? remainingLife : -1;

  return {
    damageProgression,
    remainingLife,
    failureCycles,
  };
}

self.onmessage = function(e: MessageEvent<WorkerMessage>) {
  const { type, payload, requestId } = e.data;

  switch (type) {
    case WorkerMessageType.PREDICT_AERO_LOAD: {
      const params = payload as AeroLoadPredictionParams;
      const result = predictAeroLoad(params);
      self.postMessage({
        type: 'RESULT',
        payload: result,
        requestId,
      });
      break;
    }

    case WorkerMessageType.CALCULATE_DEFORMATION: {
      const result = calculateBladeDeformation(payload);
      self.postMessage({
        type: 'RESULT',
        payload: result,
        requestId,
      });
      break;
    }

    case WorkerMessageType.SIMULATE_FAILURE: {
      const result = simulateFailure(payload);
      self.postMessage({
        type: 'RESULT',
        payload: result,
        requestId,
      });
      break;
    }

    case WorkerMessageType.CANCEL:
      self.postMessage({
        type: 'CANCELLED',
        requestId,
      });
      break;

    default:
      self.postMessage({
        type: 'ERROR',
        payload: 'Unknown message type',
        requestId,
      });
  }
};

export {};
