import { WorkerMessage, WorkerMessageType, AeroLoadPredictionParams, AerodynamicLoad, BladeDeformation } from '@/types';

type WorkerCallback<T> = (result: T) => void;
type WorkerErrorCallback = (error: string) => void;

interface PendingRequest {
  resolve: (value: any) => void;
  reject: (reason: any) => void;
}

export class AeroLoadWorkerService {
  private worker: Worker | null = null;
  private pendingRequests: Map<string, PendingRequest> = new Map();
  private requestIdCounter = 0;

  init(): void {
    if (this.worker) return;
    
    if (typeof window !== 'undefined') {
      this.worker = new Worker(
        new URL('../workers/aeroLoad.worker.ts', import.meta.url),
        { type: 'module' }
      );
      
      this.worker.onmessage = this.handleMessage.bind(this);
      this.worker.onerror = this.handleError.bind(this);
    }
  }

  private generateRequestId(): string {
    return `req-${++this.requestIdCounter}-${Date.now()}`;
  }

  private handleMessage(e: MessageEvent): void {
    const { type, payload, requestId } = e.data;
    const request = this.pendingRequests.get(requestId);
    
    if (!request) return;

    this.pendingRequests.delete(requestId);

    if (type === 'RESULT') {
      request.resolve(payload);
    } else if (type === 'ERROR') {
      request.reject(new Error(payload));
    } else if (type === 'CANCELLED') {
      request.reject(new Error('Request cancelled'));
    }
  }

  private handleError(e: ErrorEvent): void {
    console.error('Worker error:', e);
  }

  private sendMessage<T>(type: WorkerMessageType, payload: any): Promise<T> {
    if (!this.worker) {
      this.init();
    }

    const requestId = this.generateRequestId();
    
    return new Promise<T>((resolve, reject) => {
      this.pendingRequests.set(requestId, { resolve, reject });
      
      const message: WorkerMessage = {
        type,
        payload,
        requestId,
      };
      
      this.worker?.postMessage(message);
    });
  }

  async predictAeroLoad(params: AeroLoadPredictionParams): Promise<AerodynamicLoad> {
    return this.sendMessage<AerodynamicLoad>(WorkerMessageType.PREDICT_AERO_LOAD, params);
  }

  async calculateDeformation(params: {
    aeroLoad: AerodynamicLoad;
    bladeLength: number;
    elasticModulus: number;
    momentOfInertia: number;
    torsionalRigidity: number;
  }): Promise<BladeDeformation> {
    return this.sendMessage<BladeDeformation>(WorkerMessageType.CALCULATE_DEFORMATION, params);
  }

  async simulateFailure(params: {
    initialDamage: number;
    cycleCount: number;
    stressAmplitude: number;
  }): Promise<{
    damageProgression: number[];
    remainingLife: number;
    failureCycles: number;
  }> {
    return this.sendMessage(WorkerMessageType.SIMULATE_FAILURE, params);
  }

  terminate(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.pendingRequests.clear();
  }
}

export const aeroWorker = new AeroLoadWorkerService();
