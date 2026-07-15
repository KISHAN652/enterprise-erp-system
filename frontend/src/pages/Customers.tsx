import React from 'react';
import SalesManager from '../components/sales/SalesManager';
import { Customer, Lead, Quotation, Invoice, Product, Supplier } from '../types';

interface CustomersPageProps {
  customers: Customer[];
  leads: Lead[];
  quotations: Quotation[];
  invoices: Invoice[];
  products: Product[];
  suppliers: Supplier[];
  onAddInvoice: (inv: Omit<Invoice, 'id' | 'invoiceNumber'>, createdBy: string) => Promise<boolean>;
  onAddCustomer: (cust: Omit<Customer, 'id'>) => Promise<boolean>;
  onAddSupplier: (sup: Omit<Supplier, 'id'>) => Promise<boolean>;
  onDeleteSupplier: (id: string) => Promise<boolean>;
  onPayInvoice: (invId: string) => Promise<boolean>;
  onUpdateLead: (leadId: string, updates: Partial<Lead>) => Promise<boolean>;
  replacements: any[];
  onDeleteCustomer?: (id: string) => void;
  onDeleteInvoice?: (id: string) => void;
}

export const CustomersPage: React.FC<CustomersPageProps> = (props) => {
  return <SalesManager {...props} initialTab="customers" />;
};

export default CustomersPage;
