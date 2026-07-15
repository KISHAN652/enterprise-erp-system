import { dbService } from './index';
import { AuditLog } from '../types';

export const reportService = {
  saveAuditLogs: (logs: AuditLog[]) => dbService.saveDoc('audit_logs', logs)
};

export default reportService;
