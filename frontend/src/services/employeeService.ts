import { dbService } from './index';
import { Employee, AttendanceRecord, LeaveRequest, EmployeeRequest } from '../types';

export const employeeService = {
  saveEmployees: (employees: Employee[]) => dbService.saveDoc('employees', employees),
  saveAttendance: (attendance: AttendanceRecord[]) => dbService.saveDoc('attendance', attendance),
  saveLeaveRequests: (leaveRequests: LeaveRequest[]) => dbService.saveDoc('leave_requests', leaveRequests),
  saveEmployeeRequests: (employeeRequests: EmployeeRequest[]) => dbService.saveDoc('employee_requests', employeeRequests)
};

export default employeeService;
