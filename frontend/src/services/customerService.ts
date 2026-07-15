import { dbService } from './index';
import { Customer } from '../types';

export const customerService = {
  saveCustomers: (customers: Customer[]) => dbService.saveDoc('customers', customers)
};

export default customerService;
