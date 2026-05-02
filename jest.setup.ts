import fakeIndexedDB, {
  IDBKeyRange,
  IDBRequest,
  IDBOpenDBRequest,
  IDBDatabase,
  IDBObjectStore,
  IDBIndex,
  IDBCursor,
  IDBTransaction,
} from 'fake-indexeddb';

global.indexedDB = fakeIndexedDB;
global.IDBKeyRange = IDBKeyRange;
global.IDBRequest = IDBRequest;
global.IDBOpenDBRequest = IDBOpenDBRequest;
global.IDBDatabase = IDBDatabase;
global.IDBObjectStore = IDBObjectStore;
global.IDBIndex = IDBIndex;
global.IDBCursor = IDBCursor;
global.IDBTransaction = IDBTransaction;

if (typeof structuredClone === 'undefined') {
  global.structuredClone = (value: any) => JSON.parse(JSON.stringify(value));
}
