import React from 'react';
import EmployeeManager from '../components/employee/EmployeeManager';
import { Employee, AttendanceRecord, LeaveRequest, EmployeeRequest } from '../types';

interface EmployeePageProps {
  employees: Employee[];
  attendance: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  userRole: string;
  currentUserEmail: string;
  onClockIn: () => Promise<boolean>;
  onClockOut: () => Promise<boolean>;
  onApproveLeave: (id: string) => Promise<boolean>;
  onRejectLeave: (id: string) => Promise<boolean>;
  onApproveEmployeeRequest: (reqId: string) => Promise<boolean>;
  pendingJoinRequests: EmployeeRequest[];
  onDeleteEmployee?: (id: string) => void;
}

export const EmployeePage: React.FC<EmployeePageProps> = (props) => {
  return <EmployeeManager {...props} />;
};

export default EmployeePage;
