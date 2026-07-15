import React from 'react';
import CustomerComplaintPortal from '../components/customer/CustomerComplaintPortal';
import { CompanyInfo, Customer, Product, ServiceTicket, Invoice, ProductReplacement } from '../types';

interface CustomerComplaintPageProps {
  company: CompanyInfo;
  customers: Customer[];
  products: Product[];
  tickets: ServiceTicket[];
  invoices?: Invoice[];
  replacements?: ProductReplacement[];
  onAddCustomer: (newCust: Omit<Customer, 'id' | 'balance'> & { id?: string }) => void;
  onAddTicket: (newT: Omit<ServiceTicket, 'id' | 'ticketNo'>) => void;
  isAuthenticated: boolean;
  onExitAdmin?: () => void;
  onShowAdminLogin?: () => void;
}

export const CustomerComplaintPage: React.FC<CustomerComplaintPageProps> = (props) => {
  return <CustomerComplaintPortal {...props} />;
};

export default CustomerComplaintPage;
