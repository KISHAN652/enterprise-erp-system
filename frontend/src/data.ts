/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  CompanyInfo,
  Product,
  Supplier,
  Customer,
  Lead,
  Quotation,
  Invoice,
  ServiceTicket,
  Employee,
  AttendanceRecord,
  LeaveRequest,
  AuditLog,
  Notification,
  EmployeeRequest
} from './types';

export const INITIAL_COMPANY_INFO: CompanyInfo = {
  name: "Apex Industrial Solutions",
  logo: "Cpu", // Lucide icon identifier
  gstNumber: "27AAACA1234F1Z5",
  address: "Tech Industrial Park, Zone 4, Suite 302, Mumbai, IN",
  phone: "+91 22 5550 1982",
  email: "operations@yourcompany.com",
  website: "www.yourcompany.com",
  businessCategory: "Manufacturing & Heavy Equipment Services",
  currency: "INR (₹)",
  timezone: "UTC+05:30 (IST)",
  financialYear: (() => {
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();
    return month >= 3 ? `FY ${year}-${String(year + 1).slice(-2)}` : `FY ${year - 1}-${String(year).slice(-2)}`;
  })(),
  primaryColor: "#0f172a", // slate-900
  accentColor: "#3b82f6" // blue-500
};

export const INITIAL_SUPPLIERS: Supplier[] = [];

export const INITIAL_PRODUCTS: Product[] = [];

export const INITIAL_CUSTOMERS: Customer[] = [];

export const INITIAL_LEADS: Lead[] = [];

export const INITIAL_QUOTATIONS: Quotation[] = [];

export const INITIAL_INVOICES: Invoice[] = [];

export const INITIAL_SERVICE_TICKETS: ServiceTicket[] = [];

export const INITIAL_EMPLOYEES: Employee[] = [];

export const INITIAL_ATTENDANCE: AttendanceRecord[] = [];

export const INITIAL_LEAVE_REQUESTS: LeaveRequest[] = [];

export const INITIAL_AUDIT_LOGS: AuditLog[] = [];

export const INITIAL_NOTIFICATIONS: Notification[] = [];

export const INITIAL_EMPLOYEE_REQUESTS: EmployeeRequest[] = [];
