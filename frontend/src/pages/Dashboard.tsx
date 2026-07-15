import React from 'react';
import DashboardOverview from '../components/dashboard/DashboardOverview';
import { Product, Invoice, ServiceTicket, AuditLog, Employee } from '../types';

interface DashboardPageProps {
  products: Product[];
  invoices: Invoice[];
  tickets: ServiceTicket[];
  auditLogs: AuditLog[];
  employees?: Employee[];
  userRole: string;
  onTabChange: (tab: string) => void;
  onQuickAction: (action: string) => void;
  replacements?: any[];
}

export const DashboardPage: React.FC<DashboardPageProps> = (props) => {
  return <DashboardOverview {...props} />;
};

export default DashboardPage;
