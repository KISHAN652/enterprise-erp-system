import { dbService } from './index';
import { ServiceTicket } from '../types';

export const serviceService = {
  saveTickets: (tickets: ServiceTicket[]) => dbService.saveDoc('tickets', tickets)
};

export default serviceService;
