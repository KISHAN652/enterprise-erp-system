import { dbService } from './index';
import { Product, Supplier } from '../types';

export const inventoryService = {
  saveProducts: (products: Product[]) => dbService.saveDoc('products', products),
  saveSuppliers: (suppliers: Supplier[]) => dbService.saveDoc('suppliers', suppliers),
  saveReplacements: (replacements: any[]) => dbService.saveDoc('replacements', replacements)
};

export default inventoryService;
