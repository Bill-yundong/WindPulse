import { openDB, DBSchema, IDBPDatabase } from 'idb';
import { FaultEvent, WindTurbineState, SensorReading } from '@/types';

interface WindPulseDB extends DBSchema {
  faultEvents: {
    key: string;
    value: FaultEvent;
    indexes: { 'by-turbine': string; 'by-timestamp': number; 'by-severity': string };
  };
  turbineStates: {
    key: string;
    value: WindTurbineState & { turbineId: string };
    indexes: { 'by-turbine': string; 'by-timestamp': number };
  };
  sensorReadings: {
    key: string;
    value: SensorReading & { turbineId: string };
    indexes: { 'by-turbine': string; 'by-timestamp': number; 'by-sensorType': string };
  };
}

const DB_NAME = 'WindPulseDB';
const DB_VERSION = 1;

export class IndexedDBService {
  private db: IDBPDatabase<WindPulseDB> | null = null;

  async init(): Promise<void> {
    if (this.db) return;

    this.db = await openDB<WindPulseDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('faultEvents')) {
          const faultStore = db.createObjectStore('faultEvents', { keyPath: 'id' });
          faultStore.createIndex('by-turbine', 'turbineId');
          faultStore.createIndex('by-timestamp', 'timestamp');
          faultStore.createIndex('by-severity', 'severity');
        }

        if (!db.objectStoreNames.contains('turbineStates')) {
          const stateStore = db.createObjectStore('turbineStates', { keyPath: 'id' });
          stateStore.createIndex('by-turbine', 'turbineId');
          stateStore.createIndex('by-timestamp', 'timestamp');
        }

        if (!db.objectStoreNames.contains('sensorReadings')) {
          const sensorStore = db.createObjectStore('sensorReadings', { keyPath: 'id' });
          sensorStore.createIndex('by-turbine', 'turbineId');
          sensorStore.createIndex('by-timestamp', 'timestamp');
          sensorStore.createIndex('by-sensorType', 'sensorType');
        }
      },
    });
  }

  private async getDB(): Promise<IDBPDatabase<WindPulseDB>> {
    if (!this.db) {
      await this.init();
    }
    return this.db!;
  }

  async saveFaultEvent(event: FaultEvent): Promise<string> {
    const db = await this.getDB();
    return db.put('faultEvents', event);
  }

  async getFaultEvents(turbineId?: string, limit: number = 100): Promise<FaultEvent[]> {
    const db = await this.getDB();
    const tx = db.transaction('faultEvents', 'readonly');
    const store = tx.store;

    let events: FaultEvent[];

    if (turbineId) {
      const index = store.index('by-turbine');
      events = await index.getAll(IDBKeyRange.only(turbineId));
    } else {
      const index = store.index('by-timestamp');
      events = await index.getAll();
    }

    events.sort((a, b) => b.timestamp - a.timestamp);
    return events.slice(0, limit);
  }

  async getFaultProgression(faultId: string): Promise<FaultEvent | undefined> {
    const db = await this.getDB();
    return db.get('faultEvents', faultId);
  }

  async addFaultProgression(faultId: string, progression: {
    timestamp: number;
    stage: number;
    damagePercentage: number;
    remainingUsefulLife: number;
  }): Promise<void> {
    const db = await this.getDB();
    const event = await db.get('faultEvents', faultId);
    if (event) {
      event.progression.push(progression);
      await db.put('faultEvents', event);
    }
  }

  async saveTurbineState(state: WindTurbineState, turbineId: string): Promise<string> {
    const db = await this.getDB();
    const record = { ...state, turbineId, id: state.id || `${turbineId}-${Date.now()}` };
    return db.put('turbineStates', record);
  }

  async getTurbineStates(turbineId: string, startTime?: number, endTime?: number): Promise<(WindTurbineState & { turbineId: string })[]> {
    const db = await this.getDB();
    const index = db.transaction('turbineStates', 'readonly').store.index('by-turbine');

    let range: IDBKeyRange | undefined;
    if (startTime && endTime) {
      range = IDBKeyRange.bound([turbineId, startTime], [turbineId, endTime]);
    }

    const states = await index.getAll(range);
    return states
      .filter(s => s.turbineId === turbineId)
      .sort((a, b) => a.timestamp - b.timestamp);
  }

  async saveSensorReading(reading: SensorReading, turbineId: string): Promise<string> {
    const db = await this.getDB();
    const record = { ...reading, turbineId, id: reading.id || `${turbineId}-${reading.sensorId}-${Date.now()}` };
    return db.put('sensorReadings', record);
  }

  async getSensorReadings(turbineId: string, sensorType?: string, limit: number = 1000): Promise<(SensorReading & { turbineId: string })[]> {
    const db = await this.getDB();
    const tx = db.transaction('sensorReadings', 'readonly');

    let readings: (SensorReading & { turbineId: string })[];

    if (sensorType) {
      const index = tx.store.index('by-sensorType');
      readings = await index.getAll(IDBKeyRange.only(sensorType));
    } else {
      const index = tx.store.index('by-turbine');
      readings = await index.getAll(IDBKeyRange.only(turbineId));
    }

    readings = readings.filter(r => r.turbineId === turbineId);
    readings.sort((a, b) => b.timestamp - a.timestamp);
    return readings.slice(0, limit);
  }

  async clearOldData(olderThanDays: number = 30): Promise<void> {
    const db = await this.getDB();
    const cutoffTime = Date.now() - (olderThanDays * 24 * 60 * 60 * 1000);

    const faultTx = db.transaction('faultEvents', 'readwrite');
    const faultIndex = faultTx.store.index('by-timestamp');
    let faultCursor = await faultIndex.openCursor(IDBKeyRange.upperBound(cutoffTime));

    while (faultCursor) {
      await faultCursor.delete();
      faultCursor = await faultCursor.continue();
    }
    await faultTx.done;

    const stateTx = db.transaction('turbineStates', 'readwrite');
    const stateIndex = stateTx.store.index('by-timestamp');
    let stateCursor = await stateIndex.openCursor(IDBKeyRange.upperBound(cutoffTime));

    while (stateCursor) {
      await stateCursor.delete();
      stateCursor = await stateCursor.continue();
    }
    await stateTx.done;

    const sensorTx = db.transaction('sensorReadings', 'readwrite');
    const sensorIndex = sensorTx.store.index('by-timestamp');
    let sensorCursor = await sensorIndex.openCursor(IDBKeyRange.upperBound(cutoffTime));

    while (sensorCursor) {
      await sensorCursor.delete();
      sensorCursor = await sensorCursor.continue();
    }
    await sensorTx.done;
  }

  async close(): Promise<void> {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }
}

export const indexeddb = new IndexedDBService();
