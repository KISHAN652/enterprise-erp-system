import { FirebaseDatabaseService } from './firebase/database';
import { FirebaseAuthService } from './firebase/auth';

export const dbService = new FirebaseDatabaseService();
export const authService = new FirebaseAuthService();

export * from './types';
export * from './inventoryService';
export * from './salesService';
export * from './customerService';
export * from './serviceService';
export * from './employeeService';
export * from './reportService';
