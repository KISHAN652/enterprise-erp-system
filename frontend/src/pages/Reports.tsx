import React from 'react';
import ReportViewer from '../components/reports/ReportViewer';
import { Product, Invoice, ServiceTicket, Customer } from '../types';

interface ReportsPageProps {
  products: Product[];
  invoices: Invoice[];
  tickets: ServiceTicket[];
  customers: Customer[];
  companyName?: string;
  replacements?: any[];
}

export const ReportsPage: React.FC<ReportsPageProps> = (props) => {
  return <ReportViewer {...props} />;
};

export default ReportsPage;
