import React from 'react';
import ServiceManager from '../components/service/ServiceManager';
import { ServiceTicket, Customer, Employee, Product, Invoice } from '../types';

interface ServicePageProps {
  tickets: ServiceTicket[];
  customers: Customer[];
  technicians: Employee[];
  onAddTicket: (t: Omit<ServiceTicket, 'id' | 'ticketId'>) => Promise<boolean>;
  onDeleteTicket?: (id: string) => void;
  onUpdateTicketStatus: (id: string, status: string, notes?: string) => Promise<boolean>;
  onSaveVisitReport: (ticketId: string, report: any) => Promise<boolean>;
  userRole: string;
  onAssignTechnician: (ticketId: string, techEmail: string) => Promise<boolean>;
  onUpdateTicketPriority?: (id: string, priority: ServiceTicket['priority']) => void;
  products: Product[];
  currentUserEmail: string;
  invoices: Invoice[];
}

export const ServicePage: React.FC<ServicePageProps> = (props) => {
  return <ServiceManager {...props} />;
};

export default ServicePage;
