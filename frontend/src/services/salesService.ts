import { dbService } from './index';
import { Invoice, Lead, Quotation } from '../types';

export const salesService = {
  saveInvoices: (invoices: Invoice[]) => dbService.saveDoc('invoices', invoices),
  saveLeads: (leads: Lead[]) => dbService.saveDoc('leads', leads),
  saveQuotations: (quotations: Quotation[]) => dbService.saveDoc('quotations', quotations)
};

export default salesService;
