/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type UserRole = 'Admin' | 'Inventory Manager' | 'Salesman' | 'Service Engineer';

export interface CompanyInfo {
  name: string;
  logo: string; // Base64 or icon name
  gstNumber: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  businessCategory: string;
  currency: string;
  timezone: string;
  financialYear: string;
  primaryColor: string;
  accentColor: string;
  companyCode?: string;
}

export interface UserSession {
  isAuthenticated: boolean;
  user: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
    originalRole?: UserRole;
    avatar?: string;
    isVerified: boolean;
    isApproved: boolean;
  } | null;
}

export interface EmployeeRequest {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  requestedAt: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  password?: string;
  approvalCode?: string;
}

export interface SerializedUnit {
  id: string; // Unique UUID for this individual unit, used in QR code
  serialNumber: string;
  mfgNumber?: string;
  status: 'Available' | 'Sold' | 'In Repair' | 'Expired';
  warrantyExpiry?: string;
  customerId?: string;
  dateAdded?: string; // Date when unit stock was added (YYYY-MM-DD or DD-MM-YYYY)
  recycledFrom?: string;
  recycledTo?: string;
  isFromExpiredWarranty?: boolean;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: string;
  brand: string;
  unit: string;
  stock: number;
  minStock: number;
  price: number;
  cost: number;
  warehouse: string;
  supplierId: string;
  isSerialized?: boolean; // If true, this product has unit-by-unit tracking
  serialNumbers?: SerializedUnit[]; // List of unique serials and barcodes
  model?: string; // Optional product model (e.g. for ELCB)
  ampCapacity?: string; // Optional ampere capacity (e.g. for ELCB)
  inverterType?: string; // Optional inverter type (e.g. DSP Sine Wave, Lithium Battery Inverter)
  inputVoltage?: string; // Optional input voltage (e.g. for RM SERIES STABILIZER)
  warranty?: string; // Optional warranty field (e.g. "2 years")
  batteryAh?: string; // Optional battery Ampere-hour (e.g. for Tubular Battery)
  batteryDate?: string; // Optional battery manufacturing/expiry date month-year (e.g. for Tubular Battery)
  batteryVolt?: string; // Optional battery voltage (e.g. for Inverter)
  outputVoltage?: string; // Optional output voltage (e.g. for RM SERIES STABILIZER, Mainline, AC Stabilizers)
  upsPhase?: 'Single Phase' | 'Three Phase'; // Optional phase for Online UPS
  upsKva?: string; // Optional KVA rating for Online UPS
  dateAdded?: string; // Date when product stock was added (DD-MM-YYYY)
  stockHistory?: { date: string; quantity: number }[]; // History of stock additions
}

export interface Supplier {
  id: string;
  name: string;
  contactName: string;
  email: string;
  phone: string;
  address: string;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  orderDate: string;
  deliveryDate: string;
  status: 'Draft' | 'Sent' | 'Received' | 'Cancelled';
  totalAmount: number;
  items: {
    productId: string;
    quantity: number;
    unitPrice: number;
  }[];
}

export interface Customer {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  address: string;
  balance: number;
  status: 'Active' | 'Inactive';
}

export interface Lead {
  id: string;
  title: string;
  customerId: string;
  status: 'New' | 'Contacted' | 'Qualified' | 'Proposal' | 'Negotiation' | 'Won' | 'Lost';
  value: number;
  date: string;
  notes: string;
}

export interface Quotation {
  id: string;
  quotationNumber: string;
  customerId: string;
  date: string;
  validUntil: string;
  status: 'Draft' | 'Sent' | 'Accepted' | 'Declined';
  totalAmount: number;
  items: {
    description: string;
    quantity: number;
    unitPrice: number;
  }[];
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  customerId: string;
  date: string;
  dueDate: string;
  status: 'Unpaid' | 'Paid' | 'Overdue' | 'Partially Paid';
  totalAmount: number;
  paidAmount: number;
  items: {
    description: string;
    quantity: number;
    unitPrice: number;
    originalUnitPrice?: number;
    productId?: string;
    soldSerials?: string[];
  }[];
  productSales?: { productId: string; quantity: number; soldSerials?: string[] }[];
  // Replacement invoice metadata
  isReplacement?: boolean;
  replacedProductName?: string;
  replacedSerialNumber?: string;
  replacedMfgNumber?: string;
  newSerialNumber?: string;
  newMfgNumber?: string;
  isExpiredWarranty?: boolean;
  originalProductPrice?: number;
}

export interface ServiceTicket {
  id: string;
  ticketNo: string;
  customerId: string;
  type: 'Installation' | 'Repair' | 'Maintenance' | 'Warranty Service' | 'AMC Visit' | 'On Field Service';
  subject: string;
  status: 'Open' | 'Assigned' | 'In Progress' | 'Completed' | 'Closed';
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  technicianId: string; // ID of the Service Engineer
  scheduledDate: string;
  warrantyStatus: 'Active' | 'Expired' | 'N/A';
  amcStatus: 'Active' | 'None' | 'Pending';
  serialNumber?: string;
  productCategory?: string;
  problemFound?: string;
  customerDescription?: string; // New field for customer complaint description
  complaintPhotos?: string[]; // New field for customer uploaded photos
  visitReport?: {
    date: string;
    workDone: string;
    photoUrl?: string;
    customerSignature?: string; // base64 signature
    customerName: string;
    sitePhotos?: string[]; // New field for site photos uploaded by serviceman
    serviceCharges?: number; // New field for service charges when warranty is expired
  };
}

export interface Employee {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  department: string;
  status: 'Active' | 'Inactive';
  joinedDate: string;
  attendanceStatus: 'CheckedIn' | 'CheckedOut';
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  date: string;
  clockIn: string;
  clockOut?: string;
  status: 'Present' | 'Late' | 'Absent' | 'On Leave';
  workingHours?: number;
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  type: 'Annual' | 'Sick' | 'Casual' | 'Unpaid';
  startDate: string;
  endDate: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  reason: string;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  user: string;
  role: string;
  action: string;
  module: string;
  ipAddress: string;
  status: 'Success' | 'Failure';
}

export interface Notification {
  id: string;
  timestamp: string;
  type: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message: string;
  read: boolean;
}

export interface RBACPermission {
  module: string;
  rolesAllowed: UserRole[];
}

export interface ProductReplacement {
  id: string;
  customerId: string;
  customerName: string;
  productId: string;
  productName: string;
  newProductId?: string;
  newProductName?: string;
  faultySerialNumber: string;
  faultyMfgNumber?: string;
  newSerialNumber: string;
  newMfgNumber?: string;
  purchaseDate: string; // date of purchase (YYYY-MM-DD)
  replacementDate: string; // date of replacement (YYYY-MM-DD)
  isSameMonth: boolean;
  status: 'In Repair' | 'Fixed' | 'Expired';
  fixedDate?: string;
  originalUnitRef?: SerializedUnit; // copy of original unit info
  originalPrice?: number; // purchase price of old faulty item
  replacementPrice?: number; // replacement price of new item
  priceDifference?: number; // newPrice - originalPrice
  extraPaymentStatus?: 'Pending' | 'Received' | 'N/A'; // whether extra payment is received or pending
  refundStatus?: 'Pending' | 'Completed' | 'N/A'; // whether customer refund is completed, pending, or N/A
  isExpiredWarranty?: boolean; // whether the replacement was done under expired warranty
  recycledSerialNumber?: string;
  recycledMfgNumber?: string;
}

