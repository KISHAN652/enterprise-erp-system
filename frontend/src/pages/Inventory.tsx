import React from 'react';
import InventoryManager from '../components/inventory/InventoryManager';
import { Product, Supplier, Customer, Invoice } from '../types';

interface InventoryPageProps {
  products: Product[];
  suppliers: Supplier[];
  onAddProduct: (prod: Omit<Product, 'id'>) => Promise<boolean>;
  onDeleteProduct: (id: string) => Promise<boolean>;
  onAddSupplier: (sup: Omit<Supplier, 'id'>) => Promise<boolean>;
  onUpdateProductsList: (products: Product[]) => void;
  replacements: any[];
  onUpdateReplacements: (repls: any[]) => void;
  customers: Customer[];
  invoices: Invoice[];
  onUpdateInvoices: React.Dispatch<React.SetStateAction<Invoice[]>>;
  onDeleteReplacement?: (id: string) => void;
}

export const InventoryPage: React.FC<InventoryPageProps> = (props) => {
  return <InventoryManager {...props} />;
};

export default InventoryPage;
