/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { 
  Search, Plus, Filter, Tag, Hash, Landmark, Boxes, 
  AlertTriangle, ArrowUpDown, Trash2, Printer, Check, Eye,
  Edit2, Calendar, FileDown, ExternalLink, Package, Wrench,
  TrendingUp, TrendingDown
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Product, Supplier, Customer, Invoice, ProductReplacement, SerializedUnit } from '../../types';
import { generateUnitNumbers, getNextMonthlyIndex, parseDateString, getUnitIndex, MONTH_NAMES, getUnitDate } from '../../utils/serialGenerator';
import logoImg from '../../../logo.png';
import { getWarrantyStatus } from '../sales/SalesManager';
import { useLanguage } from '../../utils/LanguageContext';

interface QRCodeDisplayProps {
  value: string;
  size?: number;
  className?: string;
}

const QRCodeDisplay: React.FC<QRCodeDisplayProps> = ({
  value,
  size = 90,
  className = ""
}) => {
  return (
    <div className={`flex items-center justify-center bg-white p-0.5 rounded-md ${className}`} style={{ width: '100%', height: '100%' }}>
      <QRCodeCanvas
        value={value}
        size={size}
        level="M"
        includeMargin={true}
        style={{ width: '100%', height: '100%', maxWidth: '100%', maxHeight: '100%' }}
      />
    </div>
  );
};

const getBarcodeParams = (size: string) => {
  switch (size) {
    case 'small-ultra': return { height: 18, width: 1.0 };
    case 'small': return { height: 28, width: 1.1 };
    case 'small-medium': return { height: 32, width: 1.2 };
    case 'medium': return { height: 42, width: 1.3 };
    case 'large': return { height: 56, width: 1.5 };
    case '70x35-thermal': return { height: 22, width: 0.95 };
    default: return { height: 42, width: 1.3 };
  }
};

const getCurrentMonthYear = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
};

const formatDate = (dateStr?: string) => {
  if (!dateStr) {
    const now = new Date();
    return `${String(now.getDate()).padStart(2, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}-${now.getFullYear()}`;
  }
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    if (parts[0].length === 4) {
      return `${parts[2]}-${parts[1]}-${parts[0]}`;
    }
  }
  return dateStr;
};

const formatStickerDate = (day: number, monthZeroBased: number, year: number, format: string) => {
  const dd = String(day).padStart(2, '0');
  const mm = String(monthZeroBased + 1).padStart(2, '0');
  const yyyy = String(year);
  
  if (format === 'MM/YYYY') return `${mm}/${yyyy}`;
  if (format === 'DD-MM-YYYY') return `${dd}-${mm}-${yyyy}`;
  if (format === 'YYYY') return yyyy;
  return `${dd}/${mm}/${yyyy}`; // Default: DD/MM/YYYY
};

const getCategoryStyles = (category: string) => {
  const cat = (category || '').toLowerCase();
  if (cat.includes('stabilizer') || cat.includes('servo')) {
    return 'bg-blue-50 text-blue-700 border border-blue-100/50';
  }
  if (cat.includes('inverter') || cat.includes('sine wave')) {
    return 'bg-indigo-50/80 text-indigo-700 border border-indigo-150/40';
  }
  if (cat.includes('battery') || cat.includes('ah')) {
    return 'bg-pink-50 text-pink-700 border border-pink-100/50';
  }
  if (cat.includes('led') || cat.includes('light')) {
    return 'bg-amber-50 text-amber-700 border border-amber-100/50';
  }
  if (cat.includes('ups') || cat.includes('kva')) {
    return 'bg-cyan-50 text-cyan-700 border border-cyan-100/50';
  }
  return 'bg-slate-50 text-slate-650 border border-slate-200/50';
};

const isSupplierCategory = (category?: string) => {
  const cat = (category || '').toLowerCase();
  return cat.includes('battery') || cat.includes('tubular') || cat.includes('ups') || cat.includes('online ups') || cat.includes('kva') || cat.includes('led');
};

interface InventoryManagerProps {
  products: Product[];
  suppliers: Supplier[];
  onAddProduct: (prod: Omit<Product, 'id' | 'barcode' | 'qrcode'>) => void;
  onDeleteProduct: (id: string) => void;
  onAddSupplier?: (sup: Omit<Supplier, 'id'>) => void;
  onUpdateProductsList?: (updatedProducts: Product[]) => void;
  replacements?: ProductReplacement[];
  onUpdateReplacements?: (updatedReplacements: ProductReplacement[]) => void;
  customers?: Customer[];
  invoices?: Invoice[];
  onUpdateInvoices?: (updatedInvoices: Invoice[]) => void;
  onDeleteReplacement?: (id: string) => void;
}

export default function InventoryManager({
  products,
  suppliers,
  onAddProduct,
  onDeleteProduct,
  onAddSupplier,
  onUpdateProductsList,
  replacements = [],
  onUpdateReplacements = () => {},
  customers = [],
  invoices = [],
  onUpdateInvoices = () => {},
  onDeleteReplacement
}: InventoryManagerProps) {
  const { t } = useLanguage();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedWarehouse, setSelectedWarehouse] = useState('All');
  const [sortBy, setSortBy] = useState<'name' | 'stock'>('name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const [activeSubTab, setActiveSubTab] = useState<'stock' | 'replacements'>('stock');

  // --- Replacement Form State ---
  const [showReplacementForm, setShowReplacementForm] = useState(false);
  const [selectedFaultySerial, setSelectedFaultySerial] = useState('');
  const [customReplacementProductId, setCustomReplacementProductId] = useState('');
  const [selectedNewSerial, setSelectedNewSerial] = useState('');
  const [replacementDate, setReplacementDate] = useState('2026-07-25'); // defaulting to July 2026 for user testcase
  const [manualFaultySerial, setManualFaultySerial] = useState('');
  const [manualFaultyMfg, setManualFaultyMfg] = useState('');
  const [manualCustomer, setManualCustomer] = useState('');
  const [manualPurchaseDate, setManualPurchaseDate] = useState('2026-07-07');
  const [manualProduct, setManualProduct] = useState('');
  const [isManualEntry, setIsManualEntry] = useState(false);
  const [replacementError, setReplacementError] = useState('');
  const [replacementSuccess, setReplacementSuccess] = useState('');
  const [originalPrice, setOriginalPrice] = useState<number | ''>('');
  const [replacementPrice, setReplacementPrice] = useState<number | ''>('');
  const [extraPaymentStatus, setExtraPaymentStatus] = useState<'Pending' | 'Received'>('Pending');
  const [refundStatus, setRefundStatus] = useState<'Pending' | 'Completed'>('Pending');

  // --- Repair / Fix Modal State ---
  const [showFixModal, setShowFixModal] = useState<string | null>(null); // replacementId
  const [regeneratedSerial, setRegeneratedSerial] = useState('');
  const [regeneratedMfg, setRegeneratedMfg] = useState('');
  const [repairOption, setRepairOption] = useState<'recycle' | 'none'>('recycle');

  // --- Add Product Form State ---
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState('Servo Voltage Stabilizer - Three Phase');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [ampCapacity, setAmpCapacity] = useState('');
  const [inverterType, setInverterType] = useState('DSP Sine Wave');
  const [inverterTypes, setInverterTypes] = useState<string[]>([
    'DSP Sine Wave',
    'Lithium Battery Inverter',
    'Home Inverter'
  ]);
  const [showAddInverterType, setShowAddInverterType] = useState(false);
  const [newInverterTypeInput, setNewInverterTypeInput] = useState('');

  const [inputVoltage, setInputVoltage] = useState('90-300V');
  const [outputVoltage, setOutputVoltage] = useState('200-250V');
  const [warranty, setWarranty] = useState('2 years');

  const [batteryAh, setBatteryAh] = useState('150 Ah');
  const [batteryAhs, setBatteryAhs] = useState<string[]>([
    '100 Ah',
    '120 Ah',
    '150 Ah',
    '180 Ah',
    '200 Ah',
    '220 Ah',
    '250 Ah'
  ]);
  const [showAddBatteryAh, setShowAddBatteryAh] = useState(false);
  const [newBatteryAhInput, setNewBatteryAhInput] = useState('');

  const [batteryDate, setBatteryDate] = useState(getCurrentMonthYear());

  const [batteryVolt, setBatteryVolt] = useState('12V');
  const [batteryVolts, setBatteryVolts] = useState<string[]>([
    '12V',
    '24V',
    '36V',
    '48V',
    '72V',
    '96V'
  ]);
  const [showAddBatteryVolt, setShowAddBatteryVolt] = useState(false);
  const [newBatteryVoltInput, setNewBatteryVoltInput] = useState('');

  // --- Online UPS States ---
  const [upsPhase, setUpsPhase] = useState<'Single Phase' | 'Three Phase'>('Single Phase');
  const [upsKva, setUpsKva] = useState('1 KVA');
  const [upsKvas, setUpsKvas] = useState<string[]>([
    '1 KVA',
    '2 KVA',
    '3 KVA',
    '5 KVA',
    '6 KVA',
    '10 KVA',
    '15 KVA',
    '20 KVA',
    '30 KVA',
    '50 KVA'
  ]);
  const [showAddUpsKva, setShowAddUpsKva] = useState(false);
  const [newUpsKvaInput, setNewUpsKvaInput] = useState('');
  const [unit, setUnit] = useState('Pcs');
  const [stock, setStock] = useState(10);
  const [minStock, setMinStock] = useState(5);
  const [price, setPrice] = useState(0);
  const [cost, setCost] = useState(0);
  const [warehouse, setWarehouse] = useState('Central Warehouse A');
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id || 'sup-1');

  // --- New Supplier Modal State ---
  const [showSupplierModal, setShowSupplierModal] = useState(false);
  const [newSupName, setNewSupName] = useState('');
  const [newSupContact, setNewSupContact] = useState('');
  const [newSupEmail, setNewSupEmail] = useState('');
  const [newSupPhone, setNewSupPhone] = useState('');
  const [newSupAddress, setNewSupAddress] = useState('');

  // --- Add Stock Modal State ---
  const [showAddStockModal, setShowAddStockModal] = useState(false);
  const [selectedProductForStock, setSelectedProductForStock] = useState<Product | null>(null);
  const [addStockQty, setAddStockQty] = useState(10);
  const [formStockDate, setFormStockDate] = useState(() => new Date().toISOString().substring(0, 10));
  const [modalStockDate, setModalStockDate] = useState(() => new Date().toISOString().substring(0, 10));

  // --- Edit Stock History State ---
  const [showEditHistoryModal, setShowEditHistoryModal] = useState(false);
  const [selectedProductForHistory, setSelectedProductForHistory] = useState<Product | null>(null);
  const [editingHistoryList, setEditingHistoryList] = useState<{ date: string; quantity: number }[]>([]);

  // Auto-select newly added supplier
  const prevSuppliersCount = React.useRef(suppliers.length);
  React.useEffect(() => {
    if (suppliers.length > prevSuppliersCount.current) {
      const lastSup = suppliers[suppliers.length - 1];
      if (lastSup) {
        setSupplierId(lastSup.id);
      }
    }
    prevSuppliersCount.current = suppliers.length;
  }, [suppliers]);

  // Sync RM Series, Tubular Battery, and Servo Stabilizer defaults
  React.useEffect(() => {
    if (category === 'RM SERIES STABILIZER (DIGITAL VOLTAGE STABILIZER)') {
      setModel('RM 1090');
      setInputVoltage('90-300V');
      setWarranty('2 years');
    } else if (category === 'Tubular Battery') {
      setBatteryAh('150 Ah');
      setBatteryDate(getCurrentMonthYear());
      setWarranty('2 years');
    } else if (category === 'Servo Voltage Stabilizer - Three Phase') {
      setInverterType('SQURE MODEL');
      setInputVoltage('360-500V');
      setOutputVoltage('415V');
      setWarranty('2 years');
    } else if (category === 'Servo Voltage Stabilizer - Single Phase') {
      setInputVoltage('160-300V');
      setOutputVoltage('230V');
      setWarranty('2 years');
    } else if (category === 'Mainline Stabilizer') {
      setInputVoltage('90-300V');
      setWarranty('2 years');
    } else if (category === 'AC Stabilizer') {
      setInputVoltage('90-300V');
      setWarranty('2 years');
    } else if (category === 'Inverter') {
      setBatteryVolt('12V');
      setWarranty('2 years');
    }
  }, [category]);

  // --- Product Replacement Action Handlers ---
  const handleCreateReplacement = (e: React.FormEvent) => {
    e.preventDefault();
    setReplacementError('');
    setReplacementSuccess('');

    let faultySNo = '';
    let faultyMfgNo = '';
    let custId = '';
    let custName = '';
    let prodId = '';
    let prodName = '';
    let purDate = '';

    if (isManualEntry) {
      if (!manualFaultySerial || !manualCustomer || !manualProduct) {
        setReplacementError('Please fill in all manual entry fields.');
        return;
      }
      faultySNo = manualFaultySerial;
      faultyMfgNo = manualFaultyMfg || '';
      custName = manualCustomer;
      purDate = manualPurchaseDate;
      prodName = manualProduct;

      // Find matching product
      const matched = products.find(p => p.name.toLowerCase() === manualProduct.toLowerCase());
      if (matched) {
        prodId = matched.id;
      } else {
        setReplacementError(`Could not find a registered product named "${manualProduct}" in your database. Please choose an existing product.`);
        return;
      }
      const matchedCust = customers.find(c => c.name.toLowerCase() === manualCustomer.toLowerCase());
      custId = matchedCust ? matchedCust.id : `cust-manual-${Date.now()}`;
    } else {
      if (!selectedFaultySerial) {
        setReplacementError('Please select a faulty serial number from the dropdown.');
        return;
      }
      const [pId, sNo] = selectedFaultySerial.split('|');
      const prod = products.find(p => p.id === pId);
      if (!prod) {
        setReplacementError('Faulty product not found.');
        return;
      }
      prodId = prod.id;
      prodName = prod.name;
      faultySNo = sNo;

      const unit = prod.serialNumbers?.find(u => u.serialNumber === sNo);
      if (unit) {
        const isFaultyProdBatteryOrLed = (prod.category || '').toLowerCase().includes('battery') || (prod.category || '').toLowerCase().includes('led') || (prod.name || '').toLowerCase().includes('led');
        faultyMfgNo = isFaultyProdBatteryOrLed ? '' : (unit.mfgNumber || '');
      }

      // Detect customer and purchase date from invoices
      let foundInvoice: Invoice | undefined;
      for (const inv of invoices) {
        const item = inv.items.find(i => i.productId === prodId && i.soldSerials?.some(s => s.toLowerCase().trim() === sNo.toLowerCase().trim()));
        if (item) {
          foundInvoice = inv;
          break;
        }
      }

      const expectedCustomerId = unit?.customerId;
      const prevRepl = (replacements || []).find(r => 
        ((r.newSerialNumber || '').toLowerCase() === sNo.toLowerCase() || 
         (r.faultySerialNumber || '').toLowerCase() === sNo.toLowerCase()) &&
        (!expectedCustomerId || r.customerId === expectedCustomerId)
      );

      if (foundInvoice) {
        custId = foundInvoice.customerId;
        const cust = customers.find(c => c.id === foundInvoice!.customerId);
        custName = cust ? cust.name : 'Unknown Customer';
        purDate = foundInvoice.date;
      } else if (prevRepl) {
        custId = prevRepl.customerId;
        custName = prevRepl.customerName;
        purDate = prevRepl.isExpiredWarranty ? prevRepl.replacementDate : prevRepl.purchaseDate;
      } else {
        // Fallback to manual custom inputs
        if (!manualCustomer) {
          setReplacementError('Could not auto-detect purchase invoice. Please specify customer name manually.');
          return;
        }
        custName = manualCustomer;
        const matchedCust = customers.find(c => c.name.toLowerCase() === manualCustomer.toLowerCase());
        custId = matchedCust ? matchedCust.id : `cust-manual-${Date.now()}`;
        purDate = manualPurchaseDate;
      }
    }

    if (!selectedNewSerial) {
      setReplacementError('Please select a new replacement unit from available stock.');
      return;
    }

    const [newPId, newSNo] = selectedNewSerial.split('|');
    const newProd = products.find(p => p.id === newPId);
    if (!newProd) {
      setReplacementError('The selected replacement product was not found.');
      return;
    }

    const newUnit = newProd.serialNumbers?.find(u => u.serialNumber === newSNo);
    if (!newUnit) {
      setReplacementError('New replacement unit not found in stock.');
      return;
    }
    const isNewProdBatteryOrLed = (newProd.category || '').toLowerCase().includes('battery') || (newProd.category || '').toLowerCase().includes('led') || (newProd.name || '').toLowerCase().includes('led');
    const newMfgNo = isNewProdBatteryOrLed ? '' : (newUnit.mfgNumber || '');

    // Calculate Same-Month Status
    const pDateObj = new Date(purDate);
    const rDateObj = new Date(replacementDate);
    const isSameMonth = (pDateObj.getFullYear() === rDateObj.getFullYear()) && (pDateObj.getMonth() === rDateObj.getMonth());

    // Update Products: Faulty unit -> In Repair or Expired, New unit -> Sold
    const updatedProducts = products.map(p => {
      let nextSerials = p.serialNumbers ? [...p.serialNumbers] : [];
      let changed = false;

      // If this is the faulty product's line, mark the faulty serial number as In Repair / Expired
      if (p.id === prodId) {
        nextSerials = nextSerials.map(u => {
          if (u.serialNumber === faultySNo) {
            const finalStatus = isSameMonth ? ('In Repair' as const) : ('Expired' as const);
            return { ...u, status: finalStatus, customerId: custId, recycledTo: newSNo };
          }
          return u;
        });
        changed = true;
      }

      // If this is the replacement product's line, mark the new serial number as Sold
      if (p.id === newPId) {
        nextSerials = nextSerials.map(u => {
          if (u.serialNumber === newSNo) {
            return { ...u, status: 'Sold' as const, customerId: custId, recycledFrom: faultySNo };
          }
          return u;
        });
        changed = true;
      }

      if (changed) {
        const availableCount = nextSerials.filter(u => u.status === 'Available').length;
        return {
          ...p,
          serialNumbers: nextSerials,
          stock: availableCount
        };
      }
      return p;
    });

    if (onUpdateProductsList) {
      onUpdateProductsList(updatedProducts);
    }

    const replPriceVal = Number(replacementPrice) || 0;
    const origPriceVal = Number(originalPrice) || 0;

    // Verify if warranty is expired at the time of replacement
    let isWarrantyExpired = false;
    let pDateStr = purDate;
    let warrantyPeriod = '2 years';
    const matchedProd = products.find(p => p.id === prodId);
    if (matchedProd) {
      warrantyPeriod = matchedProd.warranty || '2 years';
    }
    const wStatus = getWarrantyStatus(pDateStr, warrantyPeriod, replacementDate);
    isWarrantyExpired = wStatus.status === 'Expired';

    // For expired warranty: trade-in credit is 0 (used for price diff), but store real price in record
    const effectiveOrigPriceVal = isWarrantyExpired ? 0 : origPriceVal;

    // Create a NEW replacement invoice instead of mutating the original
    // If same price or free replacement, unit price = 0 (warranty replacement)
    // If upgraded, unit price = price difference
    const priceDiffVal = replPriceVal - effectiveOrigPriceVal;
    const invoiceUnitPrice = priceDiffVal > 0 ? priceDiffVal : 0;

    const isPaid = priceDiffVal <= 0 || extraPaymentStatus === 'Received';
    const invoicePaidAmount = isPaid ? invoiceUnitPrice : 0;
    const invoiceStatus = isPaid ? ('Paid' as const) : ('Unpaid' as const);

    const replacementInvNumber = `INV-2026-${100 + invoices.length + 1}`;
    const newMfgLabel = newMfgNo ? ` | MFG: ${newMfgNo}` : '';
    const replacementInvoice = {
      id: `inv-repl-${Date.now()}`,
      invoiceNumber: replacementInvNumber,
      customerId: custId,
      date: replacementDate,
      dueDate: replacementDate,
      status: invoiceStatus,
      totalAmount: invoiceUnitPrice,
      paidAmount: invoicePaidAmount,
      items: [{
        description: `${newProd.name} (S/N: ${newSNo}${newMfgLabel})`,
        quantity: 1,
        unitPrice: invoiceUnitPrice,
        originalUnitPrice: origPriceVal,
        productId: newPId,
        soldSerials: [newSNo]
      }],
      productSales: [{
        productId: newPId,
        quantity: 1,
        soldSerials: [newSNo]
      }],
      // Replacement invoice metadata
      isReplacement: true,
      replacedProductName: prodName,
      replacedSerialNumber: faultySNo,
      replacedMfgNumber: faultyMfgNo,
      newSerialNumber: newSNo,
      newMfgNumber: newMfgNo,
      isExpiredWarranty: isWarrantyExpired,
      originalProductPrice: origPriceVal
    };

    const updatedInvoices = [replacementInvoice, ...invoices];

    if (onUpdateInvoices) {
      onUpdateInvoices(updatedInvoices);
    }

    // Save replacement log
    const faultyUnitDetails = products.find(p => p.id === prodId)?.serialNumbers?.find(u => u.serialNumber === faultySNo);

    const newReplacement: ProductReplacement = {
      id: `repl-${Date.now()}`,
      customerId: custId,
      customerName: custName,
      productId: prodId,
      productName: prodName,
      newProductId: newPId,
      newProductName: newProd.name,
      faultySerialNumber: faultySNo,
      faultyMfgNumber: faultyMfgNo,
      newSerialNumber: newSNo,
      newMfgNumber: newMfgNo,
      purchaseDate: purDate,
      replacementDate: replacementDate,
      isSameMonth: isSameMonth,
      status: 'In Repair',
      originalUnitRef: faultyUnitDetails,
      originalPrice: origPriceVal, // Always store the real old product price (not ₹0)
      replacementPrice: replPriceVal,
      priceDifference: priceDiffVal,
      extraPaymentStatus: priceDiffVal > 0 ? extraPaymentStatus : 'N/A',
      refundStatus: priceDiffVal < 0 ? refundStatus : 'N/A',
      isExpiredWarranty: isWarrantyExpired
    };

    const nextReplacements = [newReplacement, ...replacements];
    onUpdateReplacements(nextReplacements);

    setReplacementSuccess(`Replacement registered! ${faultySNo} replaced with ${newSNo} for ${custName}.`);
    
    // Reset Form
    setSelectedFaultySerial('');
    setSelectedNewSerial('');
    setManualFaultySerial('');
    setManualFaultyMfg('');
    setManualCustomer('');
    setManualProduct('');
    setOriginalPrice('');
    setReplacementPrice('');
    setExtraPaymentStatus('Pending');
    setRefundStatus('Pending');
    setShowReplacementForm(false);
  };

  const handleOpenRepairModal = (id: string) => {
    const repl = replacements.find(r => r.id === id);
    if (!repl) return;
    setShowFixModal(id);
    setRepairOption('recycle');
    
    const prod = products.find(p => p.id === repl.productId);
    if (prod) {
      if (!repl.isSameMonth) {
        const nextIndex = getNextMonthlyIndex(products, prod.category, new Date());
        const generated = generateUnitNumbers(nextIndex, prod.category, new Date());
        setRegeneratedSerial(generated.serialNumber);
        setRegeneratedMfg(generated.mfgNumber);
      }
    }
  };

  const handleConfirmRepair = () => {
    if (!showFixModal) return;
    const repl = replacements.find(r => r.id === showFixModal);
    if (!repl) return;

    const prod = products.find(p => p.id === repl.productId);
    if (!prod) return;

    const fixedDateStr = new Date().toISOString().substring(0, 10);

    const isNoneOption = repl.isExpiredWarranty && repairOption === 'none';
    let recycledSerial = '';
    let recycledMfg = '';

    if (!isNoneOption) {
      if (repl.isSameMonth) {
        recycledSerial = repl.faultySerialNumber;
        recycledMfg = repl.faultyMfgNumber || '';
      } else {
        const nextIndex = getNextMonthlyIndex(products, prod.category, new Date());
        const generated = generateUnitNumbers(nextIndex, prod.category, new Date());
        recycledSerial = regeneratedSerial || generated.serialNumber;
        recycledMfg = regeneratedMfg || generated.mfgNumber;
      }
    }

    // Update product serial unit
    const updatedProducts = products.map(p => {
      if (p.id === repl.productId) {
        let nextSerials = p.serialNumbers ? [...p.serialNumbers] : [];
        if (repl.isSameMonth) {
          nextSerials = nextSerials.map(u => {
            if (u.serialNumber === repl.faultySerialNumber) {
              if (isNoneOption) {
                return { 
                  ...u, 
                  status: 'Expired' as const, 
                  customerId: undefined, 
                  recycledTo: repl.newSerialNumber,
                  isFromExpiredWarranty: repl.isExpiredWarranty 
                };
              }
              return { 
                ...u, 
                status: 'Available' as const, 
                customerId: undefined, 
                recycledFrom: repl.faultySerialNumber,
                isFromExpiredWarranty: repl.isExpiredWarranty 
              };
            }
            return u;
          });
        } else {
          // Cross-month: Ensure old faulty unit is marked 'Expired' and has recycledTo link
          nextSerials = nextSerials.map(u => {
            if (u.serialNumber === repl.faultySerialNumber) {
              return { 
                ...u, 
                status: 'Expired' as const, 
                customerId: undefined, 
                recycledTo: repl.newSerialNumber,
                isFromExpiredWarranty: repl.isExpiredWarranty 
              };
            }
            return u;
          });

          // Add a brand-new available unit ONLY if we didn't choose 'none' for out of warranty
          if (!isNoneOption) {
            const newUnit: SerializedUnit = {
              serialNumber: recycledSerial,
              mfgNumber: recycledMfg,
              id: `pid-${Math.random().toString(36).substr(2, 8)}`,
              status: 'Available' as const,
              dateAdded: fixedDateStr,
              recycledFrom: repl.faultySerialNumber,
              isFromExpiredWarranty: repl.isExpiredWarranty
            };
            nextSerials.push(newUnit);
          }
        }

        // Recalculate stock precisely to keep in sync
        const availableCount = nextSerials.filter(u => u.status === 'Available').length;

        return {
          ...p,
          serialNumbers: nextSerials,
          stock: availableCount
        };
      }
      return p;
    });

    if (onUpdateProductsList) {
      onUpdateProductsList(updatedProducts);
    }

    const updatedReplacements = replacements.map(r => {
      if (r.id === showFixModal) {
        return {
          ...r,
          status: 'Fixed' as const,
          fixedDate: fixedDateStr,
          ...((!r.isSameMonth || isNoneOption) ? {
            faultySerialNumber: r.faultySerialNumber.includes('(Expired)') ? r.faultySerialNumber : r.faultySerialNumber + ' (Expired)',
            mfgNumber: r.faultyMfgNumber ? (r.faultyMfgNumber.includes('(Expired)') ? r.faultyMfgNumber : r.faultyMfgNumber + ' (Expired)') : undefined
          } : {}),
          ...(!isNoneOption ? {
            recycledSerialNumber: recycledSerial,
            recycledMfgNumber: recycledMfg
          } : {})
        };
      }
      return r;
    });

    onUpdateReplacements(updatedReplacements);
    setShowFixModal(null);
    setRegeneratedSerial('');
    setRegeneratedMfg('');
    setRepairOption('recycle');
  };

  // Auto-serialize ELCB, Stabilizers, Batteries and Online UPS
  React.useEffect(() => {
    const isElectric = [
      'ELCB',
      'Servo Voltage Stabilizer - Three Phase',
      'Servo Voltage Stabilizer - Single Phase',
      'Inverter',
      'Mainline Stabilizer',
      'AC Stabilizer',
      'RM SERIES STABILIZER (DIGITAL VOLTAGE STABILIZER)',
      'Tubular Battery',
      'Online UPS',
      'LED'
    ].includes(category);
    if (isElectric) {
      setIsSerialized(true);
    }
  }, [category]);

  // --- Serialized Tracking States ---
  const [isSerialized, setIsSerialized] = useState(false);
  const [startingIndex, setStartingIndex] = useState(1);
  const [serialInputs, setSerialInputs] = useState<{ serialNumber: string; mfgNumber: string; id: string }[]>([]);

  // --- PDF Export/Print States ---
  const [showStickerPreview, setShowStickerPreview] = useState(false);
  const [stickerPreviewType, setStickerPreviewType] = useState<'power-devices' | 'led' | 'battery' | null>(null);
  const [stickerFilterStatus, setStickerFilterStatus] = useState<'Available' | 'All'>('Available');
  const [stickerSheetColumns, setStickerSheetColumns] = useState<1 | 2 | 3 | 4>(3);
  const [printLayoutMode, setPrintLayoutMode] = useState<'a4' | 'label'>('label');
  const [printOrientation, setPrintOrientation] = useState<'landscape' | 'portrait'>('landscape');
  const [printTopMargin, setPrintTopMargin] = useState<number>(3); // default 3mm top margin to prevent physical clipping on label/roll printers
  const [printLeftMargin, setPrintLeftMargin] = useState<number>(3); // default 3mm left margin to prevent physical clipping on label/roll printers
  const [stickerSize, setStickerSize] = useState<'small-ultra' | 'small' | 'small-medium' | 'medium' | 'large' | '70x35-thermal'>('medium');
  const [stickerLayoutDirection, setStickerLayoutDirection] = useState<'vertical' | 'horizontal-split'>('vertical');
  const [stickerCustomWidth, setStickerCustomWidth] = useState<number>(0); // 0 means default/auto
  const [stickerCustomHeight, setStickerCustomHeight] = useState<number>(0); // 0 means default/auto
  const [stickerGap, setStickerGap] = useState<number>(3); // default 3mm gap between thermal stickers on a continuous roll
  const [stickerContentScale, setStickerContentScale] = useState<number>(100); // 100% is default
  const [stickerDateOverride, setStickerDateOverride] = useState<string>("");
  const [showStickerDate, setShowStickerDate] = useState<boolean>(false);
  const [stickerDateFormat, setStickerDateFormat] = useState<'DD/MM/YYYY' | 'MM/YYYY' | 'DD-MM-YYYY' | 'YYYY'>('DD/MM/YYYY');
  const [categorySizes, setCategorySizes] = useState<Record<string, 'small-ultra' | 'small' | 'small-medium' | 'medium' | 'large' | '70x35-thermal'>>({});
  const [selectedConfigCategory, setSelectedConfigCategory] = useState<string>('All');
  const [selectedStickerSerials, setSelectedStickerSerials] = useState<Record<string, boolean>>({});

  // Auto-detect purchase date and customer name reactively when selectedFaultySerial or invoices load
  React.useEffect(() => {
    if (!isManualEntry && selectedFaultySerial) {
      const [pId, sNo] = selectedFaultySerial.split('|');
      let detectedDate = replacementDate;
      let detectedCustomer = '';

      const prod = products.find(p => p.id === pId);
      const unit = prod?.serialNumbers?.find(u => 
        u.serialNumber?.toLowerCase() === sNo.toLowerCase() || 
        u.id?.toLowerCase() === sNo.toLowerCase() || 
        u.mfgNumber?.toLowerCase() === sNo.toLowerCase()
      );
      const expectedCustomerId = unit?.customerId;

      // 1. Check previous replacements
      const prevRepl = (replacements || []).find(r => 
        ((r.newSerialNumber || '').toLowerCase() === sNo.toLowerCase() || 
         (r.faultySerialNumber || '').toLowerCase() === sNo.toLowerCase()) &&
        (!expectedCustomerId || r.customerId === expectedCustomerId)
      );
      
      if (prevRepl) {
        detectedDate = prevRepl.isExpiredWarranty ? prevRepl.replacementDate : prevRepl.purchaseDate;
        detectedCustomer = prevRepl.customerName;
      } else {
        // 2. Check invoices
        for (const inv of invoices) {
          const item = inv.items?.find(i => 
            i.productId === pId && 
            i.soldSerials?.some(s => s.toLowerCase().trim() === sNo.toLowerCase().trim())
          );
          if (item) {
            detectedDate = inv.date;
            const cust = customers.find(c => c.id === inv.customerId);
            detectedCustomer = cust ? cust.name : 'Unknown Customer';
            break;
          }
        }
      }

      setManualPurchaseDate(detectedDate);
      if (detectedCustomer) {
        setManualCustomer(detectedCustomer);
      }
    }
  }, [selectedFaultySerial, invoices, replacements, customers, isManualEntry, replacementDate]);

  // Synchronize manual price states when a faulty serial is selected or manual product is matched
  React.useEffect(() => {
    if (isManualEntry) {
      const matched = products.find(p => p.name.toLowerCase() === manualProduct.toLowerCase());
      if (matched) {
        // Verify manual entry warranty
        const wStatus = getWarrantyStatus(manualPurchaseDate, matched.warranty, replacementDate);
        const isWarrantyActive = wStatus.status === 'Active';
        // Always show the real product price (even if warranty expired — trade-in credit is handled separately)
        const finalOriginalPrice = matched.price || 0;
        
        setOriginalPrice(finalOriginalPrice);
        setReplacementPrice(matched.price || 0);
      } else {
        setOriginalPrice('');
        setReplacementPrice('');
      }
    } else if (selectedFaultySerial) {
      const [pId, sNo] = selectedFaultySerial.split('|');
      const prod = products.find(p => p.id === pId);
      
      let detectedPrice = 0;
      let foundInvoice = false;
      let purDate = replacementDate; // fallback

      const unit = prod?.serialNumbers?.find(u => 
        u.serialNumber?.toLowerCase() === sNo.toLowerCase() || 
        u.id?.toLowerCase() === sNo.toLowerCase() || 
        u.mfgNumber?.toLowerCase() === sNo.toLowerCase()
      );
      const expectedCustomerId = unit?.customerId;

      // 1. Look up replacements history first (handles previous replacement pricing)
      const prevRepl = (replacements || []).find(r => 
        ((r.newSerialNumber || '').toLowerCase() === sNo.toLowerCase() || 
         (r.faultySerialNumber || '').toLowerCase() === sNo.toLowerCase()) &&
        (!expectedCustomerId || r.customerId === expectedCustomerId)
      );
      if (prevRepl) {
        detectedPrice = prevRepl.replacementPrice || prevRepl.originalPrice || 0;
        purDate = prevRepl.isExpiredWarranty ? prevRepl.replacementDate : prevRepl.purchaseDate;
        foundInvoice = true;
      } else {
        // 2. Loop through normal invoices
        for (const inv of invoices) {
          const item = inv.items.find(i => i.productId === pId && i.soldSerials?.some(s => s.toLowerCase().trim() === sNo.toLowerCase().trim()));
          if (item) {
            detectedPrice = item.unitPrice;
            purDate = inv.date;
            foundInvoice = true;
            break;
          }
        }
      }
      
      if (!foundInvoice && prod) {
        detectedPrice = prod.price || 0;
      }
      
      // 3. Verify if warranty is active/expired
      let isWarrantyActive = true;
      if (prod) {
        const wStatus = getWarrantyStatus(purDate, prod.warranty, replacementDate);
        isWarrantyActive = wStatus.status === 'Active';
      }

      // Always show the real detected price (trade-in credit is handled separately in balance calc)
      const finalOriginalPrice = detectedPrice;
      const targetReplPrice = prod ? (prod.price || detectedPrice) : detectedPrice;
      
      setOriginalPrice(finalOriginalPrice);
      setReplacementPrice(targetReplPrice);
    } else {
      setOriginalPrice('');
      setReplacementPrice('');
    }
  }, [selectedFaultySerial, manualProduct, isManualEntry, invoices, products, replacements, replacementDate, manualPurchaseDate]);

  // Suggest replacement price if the target replacement product changes
  React.useEffect(() => {
    if (customReplacementProductId) {
      const targetProd = products.find(p => p.id === customReplacementProductId);
      if (targetProd && targetProd.price > 0) {
        setReplacementPrice(targetProd.price);
      } else if (originalPrice !== '') {
        setReplacementPrice(originalPrice);
      }
    }
  }, [customReplacementProductId, products, originalPrice]);

  // Automatically fetch the next monthly index when serialized is toggled or products database updates
  React.useEffect(() => {
    if (isSerialized) {
      const parsedDate = parseDateString(formStockDate);
      const nextIdx = getNextMonthlyIndex(products, category, parsedDate);
      setStartingIndex(nextIdx);
    }
  }, [isSerialized, category, products, formStockDate]);

  // Sync serial inputs list with stock levels, category, and startingIndex
  React.useEffect(() => {
    if (isSerialized) {
      const count = Number(stock) || 0;
      const startIdx = Number(startingIndex) || 1;
      const next: { serialNumber: string; mfgNumber: string; id: string }[] = [];
      const parsedDate = parseDateString(formStockDate);
      for (let i = 0; i < count; i++) {
        const currentIdx = startIdx + i;
        const generated = generateUnitNumbers(currentIdx, category, parsedDate);
        next.push({
          serialNumber: generated.serialNumber,
          mfgNumber: generated.mfgNumber,
          id: generated.id
        });
      }
      setSerialInputs(next);
    } else {
      setSerialInputs([]);
    }
  }, [stock, isSerialized, category, startingIndex, formStockDate]);

  // --- QR/Barcode Viewer Modal State ---
  const [activeBarcodeProd, setActiveBarcodeProd] = useState<Product | null>(null);

  // Sorting Handler
  const toggleSort = (field: 'name' | 'stock') => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  const handleCreateSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSupName || !onAddSupplier) return;
    onAddSupplier({
      name: newSupName,
      contactName: newSupContact,
      email: newSupEmail,
      phone: newSupPhone,
      address: newSupAddress
    });
    setNewSupName('');
    setNewSupContact('');
    setNewSupEmail('');
    setNewSupPhone('');
    setNewSupAddress('');
    setShowSupplierModal(false);
  };

  // Form Submit Handler
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const isELCB = category === 'ELCB';
    const isServo = category === 'Servo Voltage Stabilizer - Three Phase' || category === 'Servo Voltage Stabilizer - Single Phase';
    const isInverter = category === 'Inverter';
    const isACMainline = category === 'AC Stabilizer' || category === 'Mainline Stabilizer';
    const isRMSeries = category === 'RM SERIES STABILIZER (DIGITAL VOLTAGE STABILIZER)';
    const isOnlineUPS = category === 'Online UPS';
    const isBattery = category === 'Tubular Battery';
    const isOnlineUPSOrBattery = isOnlineUPS || isBattery;
    const isLED = category === 'LED';
    const needsModel = isELCB || isServo || isInverter || isACMainline || isRMSeries || isOnlineUPS || isLED;

    const resolvedBrand = isOnlineUPSOrBattery 
      ? (suppliers.find(s => s.id === (supplierId || suppliers[0]?.id || 'sup-1'))?.name || 'Battery/UPS Supplier')
      : brand;

    const isValid = name && (isOnlineUPSOrBattery ? true : brand) && (!needsModel || model) && (!isELCB || ampCapacity);

    if (isValid) {
      // Auto-generate a unique, descriptive SKU
      const safeCategoryPrefix = category.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase();
      const safeBrandPrefix = resolvedBrand.replace(/[^a-zA-Z0-9]/g, '').slice(0, 3).toUpperCase();
      const safeModelPrefix = model ? model.replace(/[^a-zA-Z0-9]/g, '').slice(0, 3).toUpperCase() : 'GEN';
      const finalSku = `${safeCategoryPrefix}-${safeBrandPrefix}-${safeModelPrefix}-${Date.now().toString().slice(-4)}`;
      
      const finalSupplierId = supplierId || suppliers[0]?.id || 'sup-1';
      const finalPrice = 0;
      const finalCost = 0;

      const serialsToSubmit = isSerialized 
        ? serialInputs.map(item => ({
            serialNumber: item.serialNumber.trim(),
            mfgNumber: (category.toLowerCase().includes('battery') || category.toLowerCase().includes('led')) ? '' : item.mfgNumber.trim(),
            id: item.id.trim(),
            status: 'Available' as const,
            dateAdded: formStockDate
          }))
        : undefined;

      const isBattery = category === 'Tubular Battery';

      onAddProduct({
        name,
        sku: finalSku,
        category,
        brand: resolvedBrand,
        unit,
        stock: Number(stock),
        minStock: Number(minStock),
        price: finalPrice,
        cost: finalCost,
        warehouse,
        supplierId: finalSupplierId,
        isSerialized,
        serialNumbers: serialsToSubmit,
        model: needsModel ? model : undefined,
        ampCapacity: isELCB ? ampCapacity : undefined,
        inverterType: isInverter 
          ? inverterType 
          : category === 'Servo Voltage Stabilizer - Three Phase'
            ? (inverterType === 'DSP Sine Wave' ? 'SQURE MODEL' : inverterType)
            : undefined,
        inputVoltage: (isRMSeries || isServo || isACMainline) ? inputVoltage : undefined,
        outputVoltage: (isRMSeries || isACMainline || isServo) ? outputVoltage : undefined,
        warranty: warranty || undefined,
        batteryAh: isBattery ? batteryAh : undefined,
        batteryDate: isBattery ? batteryDate : undefined,
        batteryVolt: isInverter ? batteryVolt : undefined,
        upsPhase: isOnlineUPS ? upsPhase : undefined,
        upsKva: isOnlineUPS ? model : undefined,
        dateAdded: formStockDate,
        stockHistory: [{ date: formStockDate, quantity: Number(stock) }]
      });
      // Clear form
      setName('');
      setSku('');
      setBrand('');
      setModel('');
      setAmpCapacity('');
      setInverterType('DSP Sine Wave');
      setInputVoltage('90-300V');
      setOutputVoltage('200-250V');
      setWarranty('2 years');
      setBatteryAh('150 Ah');
      setBatteryDate(getCurrentMonthYear());
      setBatteryVolt('12V');
      setStock(10);
      setMinStock(5);
      setPrice(0);
      setCost(0);
      setIsSerialized(false);
      setStartingIndex(1);
      setSerialInputs([]);
      setFormStockDate(new Date().toISOString().substring(0, 10));
      setShowAddForm(false);
    }
  };

  const handleConfirmAddStock = () => {
    if (!selectedProductForStock || !onUpdateProductsList) return;

    const qtyToAdd = Number(addStockQty) || 0;
    if (qtyToAdd <= 0) return;

    const updatedProducts = products.map(p => {
      if (p.id === selectedProductForStock.id) {
        let updatedSerials = p.serialNumbers ? [...p.serialNumbers] : [];
        
        if (p.isSerialized) {
          // Calculate next monthly index for serialized items across all products
          const parsedDate = parseDateString(modalStockDate);
          const startIdx = getNextMonthlyIndex(products, p.category || '', parsedDate);
          
          const newUnits = [];
          for (let i = 0; i < qtyToAdd; i++) {
            const currentIdx = startIdx + i;
            const generated = generateUnitNumbers(currentIdx, p.category || '', parsedDate);
            newUnits.push({
              serialNumber: generated.serialNumber,
              mfgNumber: ((p.category || '').toLowerCase().includes('battery') || (p.category || '').toLowerCase().includes('led')) ? '' : generated.mfgNumber,
              id: generated.id,
              status: 'Available' as const,
              dateAdded: modalStockDate
            });
          }
          updatedSerials = [...updatedSerials, ...newUnits];
        }

        const currentHistory = p.stockHistory && p.stockHistory.length > 0
          ? p.stockHistory
          : (p.stock > 0 ? [{ date: p.dateAdded || new Date().toISOString().substring(0, 10), quantity: p.stock }] : []);

        return {
          ...p,
          stock: p.stock + qtyToAdd,
          serialNumbers: p.isSerialized ? updatedSerials : undefined,
          dateAdded: p.dateAdded || modalStockDate,
          stockHistory: [
            ...currentHistory,
            { date: modalStockDate, quantity: qtyToAdd }
          ]
        };
      }
      return p;
    });

    onUpdateProductsList(updatedProducts);
    setModalStockDate(new Date().toISOString().substring(0, 10));
    setShowAddStockModal(false);
    setSelectedProductForStock(null);
  };

  const handleSaveStockHistory = () => {
    if (!selectedProductForHistory || !onUpdateProductsList) return;

    // Filter out entries with invalid dates or non-positive quantities
    const cleanedHistory = editingHistoryList.filter(h => h.date && Number(h.quantity) >= 0);

    // Sum up the quantities in the edited history list
    const totalHistoryStock = cleanedHistory.reduce((sum, h) => sum + Number(h.quantity), 0);

    const updatedProducts = products.map(p => {
      if (p.id === selectedProductForHistory.id) {
        return {
          ...p,
          stock: totalHistoryStock,
          stockHistory: cleanedHistory,
          // Sync dateAdded with the first history item date if it exists
          dateAdded: cleanedHistory.length > 0 ? cleanedHistory[0].date : p.dateAdded
        };
      }
      return p;
    });

    onUpdateProductsList(updatedProducts);
    setShowEditHistoryModal(false);
    setSelectedProductForHistory(null);
  };

  const handleUpdateUnitDate = (productId: string, serialNo: string, newDate: string) => {
    if (!onUpdateProductsList) return;
    const updatedProducts = products.map(p => {
      if (p.id === productId) {
        const updatedSerials = p.serialNumbers?.map(u => {
          if (u.serialNumber === serialNo) {
            return { ...u, dateAdded: newDate };
          }
          return u;
        });
        return { ...p, serialNumbers: updatedSerials };
      }
      return p;
    });
    onUpdateProductsList(updatedProducts);
    // Also update activeBarcodeProd if currently open to reflect in UI
    if (activeBarcodeProd && activeBarcodeProd.id === productId) {
      const updatedActive = updatedProducts.find(p => p.id === productId);
      if (updatedActive) {
        setActiveBarcodeProd(updatedActive);
      }
    }
  };

  // Unique categories & warehouses for filtering
  const categories = ['All', ...Array.from(new Set(products.map(p => p.category)))];
  const warehouses = ['All', ...Array.from(new Set(products.map(p => p.warehouse)))];

  // Filters logic
  const filteredProducts = products
    .filter(prod => {
      const matchesSearch = prod.name.toLowerCase().includes(search.toLowerCase()) || 
                            prod.sku.toLowerCase().includes(search.toLowerCase()) ||
                            prod.brand.toLowerCase().includes(search.toLowerCase());
      const matchesCat = selectedCategory === 'All' || prod.category === selectedCategory;
      const matchesWarehouse = selectedWarehouse === 'All' || prod.warehouse === selectedWarehouse;
      return matchesSearch && matchesCat && matchesWarehouse;
    })
    .sort((a, b) => {
      let comparison = 0;
      if (sortBy === 'name') comparison = a.name.localeCompare(b.name);
      if (sortBy === 'stock') comparison = a.stock - b.stock;
      return sortOrder === 'asc' ? comparison : -comparison;
    });

  const lowStockProducts = products.filter(p => p.stock <= p.minStock);

  // --- STICKER CALCULATIONS FOR PDF PRINTING ---
  const powerProducts = products.filter(p => [
    'Inverter',
    'AC Stabilizer',
    'Mainline Stabilizer',
    'Servo Voltage Stabilizer - Three Phase',
    'Servo Voltage Stabilizer - Single Phase',
    'RM SERIES STABILIZER (DIGITAL VOLTAGE STABILIZER)',
    'Online UPS'
  ].includes(p.category));

  const totalPowerSerials = powerProducts.reduce((sum, p) => {
    const serials = p.serialNumbers || [];
    const filtered = stickerFilterStatus === 'Available' ? serials.filter(s => s.status === 'Available') : serials;
    return sum + filtered.length;
  }, 0);

  const ledProducts = products.filter(p => p.category === 'LED');

  const totalLedSerials = ledProducts.reduce((sum, p) => {
    const serials = p.serialNumbers || [];
    const filtered = stickerFilterStatus === 'Available' ? serials.filter(s => s.status === 'Available') : serials;
    return sum + filtered.length;
  }, 0);

  const batteryProducts = products.filter(p => p.category === 'Tubular Battery');

  const totalBatterySerials = batteryProducts.reduce((sum, p) => {
    const serials = p.serialNumbers || [];
    const filtered = stickerFilterStatus === 'Available' ? serials.filter(s => s.status === 'Available') : serials;
    return sum + filtered.length;
  }, 0);

  const getStickerItems = () => {
    if (!stickerPreviewType) return [];

    let filteredProds = [];
    if (stickerPreviewType === 'power-devices') {
      filteredProds = powerProducts;
    } else if (stickerPreviewType === 'led') {
      filteredProds = ledProducts;
    } else if (stickerPreviewType === 'battery') {
      filteredProds = batteryProducts;
    }

    const items: {
      brand: string;
      category: string;
      name: string;
      serialNumber: string;
      mfgNumber?: string;
      id: string;
      watermark?: string;
      specBadge: string;
      specLabel?: string;
      specValue?: string;
      monthYear: string;
      inputVoltage?: string;
      outputVoltage?: string;
      batteryVolt?: string;
      day: number;
      month: number;
      year: number;
      indexVal: number;
      dateGroup: string;
    }[] = [];

    filteredProds.forEach(prod => {
      const serials = prod.serialNumbers || [];
      const filteredSerials = stickerFilterStatus === 'Available' 
        ? serials.filter(s => s.status === 'Available') 
        : serials;

      filteredSerials.forEach(unit => {
        let specBadge = '';
        let watermark = '';
        let specLabel = '';
        let specValue = '';

        if (prod.category === 'LED') {
          specBadge = prod.model || 'LED';
          watermark = prod.model || 'LED';
          specLabel = 'Watts';
          specValue = prod.model || 'N/A';
        } else if (prod.category === 'Tubular Battery') {
          specBadge = prod.batteryAh || 'Batt';
          watermark = prod.batteryAh || 'AH';
          specLabel = 'Ah Rating';
          specValue = prod.batteryAh || 'N/A';
        } else {
          specBadge = prod.model || prod.upsKva || 'Power';
          watermark = prod.model || prod.upsKva || '';
          if (prod.category === 'Inverter') {
            specLabel = 'Type';
            specValue = prod.inverterType || 'N/A';
          } else if (prod.category === 'Online UPS') {
            specLabel = 'Phase';
            specValue = prod.upsPhase || 'N/A';
          } else if (prod.category.includes('Stabilizer')) {
            specLabel = 'Capacity';
            specValue = prod.ampCapacity || prod.model || 'N/A';
          }
        }

        let dateObj = getUnitDate(unit, prod);
        if (stickerDateOverride) {
          dateObj = parseDateString(stickerDateOverride);
        }
        const indexVal = getUnitIndex(unit, dateObj) || 1;

        const dayVal = dateObj.getDate();
        const monthVal = dateObj.getMonth();
        const yearVal = dateObj.getFullYear();

        const monthNamesList = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
        const monthYear = `${monthNamesList[monthVal]} - ${yearVal}`;
        const dateGroup = `${dayVal} ${monthNamesList[monthVal]} - ${yearVal}`;

        let defaultInputVoltage = prod.inputVoltage;
        if (!defaultInputVoltage || defaultInputVoltage.trim() === '') {
          const catLower = (prod.category || '').toLowerCase();
          const nameLower = (prod.name || '').toLowerCase();
          if (catLower.includes('three phase') || nameLower.includes('three phase') || nameLower.includes('3 phase') || nameLower.includes('3-phase')) {
            defaultInputVoltage = '360-500V';
          } else if (catLower.includes('single phase') || nameLower.includes('single phase') || nameLower.includes('1 phase') || nameLower.includes('1-phase')) {
            defaultInputVoltage = '160-300V';
          } else if (catLower.includes('mainline') || catLower.includes('stabilizer') || catLower.includes('rm series') || catLower.includes('ac')) {
            defaultInputVoltage = '90-300V';
          }
        }

        let defaultOutputVoltage = prod.outputVoltage;
        if (!defaultOutputVoltage || defaultOutputVoltage.trim() === '') {
          const catLower = (prod.category || '').toLowerCase();
          const nameLower = (prod.name || '').toLowerCase();
          if (catLower.includes('three phase') || nameLower.includes('three phase') || nameLower.includes('3 phase') || nameLower.includes('3-phase')) {
            defaultOutputVoltage = '415V';
          } else if (catLower.includes('single phase') || nameLower.includes('single phase') || nameLower.includes('1 phase') || nameLower.includes('1-phase')) {
            defaultOutputVoltage = '230V';
          } else if (catLower.includes('mainline')) {
            defaultOutputVoltage = '200-240V';
          } else if (catLower.includes('stabilizer') || catLower.includes('rm series') || catLower.includes('ac')) {
            defaultOutputVoltage = '200-250V';
          }
        }

        items.push({
          brand: prod.brand,
          category: prod.category,
          name: prod.name,
          serialNumber: unit.serialNumber,
          mfgNumber: unit.mfgNumber,
          id: unit.id,
          watermark,
          specBadge,
          specLabel,
          specValue,
          monthYear,
          inputVoltage: defaultInputVoltage,
          outputVoltage: defaultOutputVoltage,
          batteryVolt: prod.batteryVolt,
          day: dayVal,
          month: monthVal,
          year: yearVal,
          indexVal,
          dateGroup
        });
      });
    });

    return items;
  };

  const stickerItems = getStickerItems();

  const handleExportPDF = () => {
    const selectedItems = stickerItems.filter(item => !!selectedStickerSerials[item.serialNumber]);
    if (selectedItems.length === 0) {
      alert("Please select at least one item to export to PDF!");
      return;
    }

    const doc = new jsPDF();

    // Add branding header banner
    doc.setFillColor(30, 41, 59); // bg-slate-800
    doc.rect(0, 0, 210, 40, "F");

    // Title text
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    const titleText = stickerPreviewType === 'battery' 
      ? "M2K POWER - TUBULAR BATTERY LOGISTICS REGISTER" 
      : "M2K POWER - LED LIGHTING LOGISTICS REGISTER";
    doc.text(titleText, 14, 18);

    // Subtitle text
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(226, 232, 240); // text-slate-200
    const subtitleText = stickerPreviewType === 'battery'
      ? "Official verification ledger containing serial numbers, AH ratings, and suppliers."
      : "Official verification ledger containing serial numbers, model specifications, and wattage.";
    doc.text(subtitleText, 14, 25);

    // Decorative Accent Line
    doc.setFillColor(37, 99, 235); // Accent blue
    doc.rect(14, 30, 182, 1.5, "F");

    // Metadata section (Below header)
    doc.setTextColor(51, 65, 85); // text-slate-700
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text("METADATA DETAILS", 14, 52);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(`Document Date: ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })}`, 14, 60);
    doc.text(`Total Records: ${selectedItems.length} active serials selected`, 14, 65);
    doc.text(`Inventory Filter: ${stickerFilterStatus === 'Available' ? 'Available stock only' : 'All stock records'}`, 14, 70);

    // Decorative container for metadata
    doc.setDrawColor(226, 232, 240); // slate-200
    doc.setLineWidth(0.5);
    doc.line(14, 75, 196, 75);

    // Prepare table columns and data
    let columns: string[] = [];
    let rows: any[][] = [];

    if (stickerPreviewType === 'battery') {
      columns = ["S.No.", "Product Name", "Serial Number", "AH Rating", "Supplier Name"];
      rows = selectedItems.map((item, idx) => {
        const p = products.find(prod => prod.name === item.name);
        const supplierName = p ? (suppliers.find(s => s.id === p.supplierId)?.name || 'N/A') : 'N/A';
        return [
          idx + 1,
          item.name,
          item.serialNumber,
          item.specValue || 'N/A',
          supplierName
        ];
      });
    } else {
      // LED
      columns = ["S.No.", "Product Name", "Serial Number", "Watts / Spec"];
      rows = selectedItems.map((item, idx) => [
        idx + 1,
        item.name,
        item.serialNumber,
        item.specValue || 'N/A'
      ]);
    }

    // Call autoTable to draw the beautiful table
    autoTable(doc, {
      startY: 82,
      head: [columns],
      body: rows,
      theme: 'striped',
      headStyles: {
        fillColor: [30, 41, 59], // Slate-800
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 9,
        halign: 'left',
        valign: 'middle',
      },
      bodyStyles: {
        fontSize: 8.5,
        textColor: [51, 65, 85], // Slate-700
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252], // Slate-50
      },
      columnStyles: {
        0: { cellWidth: 15 }, // S.No.
        2: { fontStyle: 'bold', textColor: [29, 78, 216] }, // Serial number in bold blue
      },
      margin: { left: 14, right: 14 },
      didDrawPage: (data) => {
        // Footer: Page X of Y & Verification Disclaimer
        const pageCount = (doc as any).internal.getNumberOfPages();
        doc.setFont("helvetica", "italic");
        doc.setFontSize(8);
        doc.setTextColor(148, 163, 184); // slate-400
        doc.text(
          `Page ${data.pageNumber} of ${pageCount}  |  Generated securely by M2K Power ERP System  |  For Internal Verification Only.`,
          14,
          doc.internal.pageSize.height - 10
        );
      }
    });

    // Add signature block at the end of the last page, if space permits
    const finalY = (doc as any).lastAutoTable?.finalY || 100;
    const pageHeight = doc.internal.pageSize.height;
    
    // Check if signature fits on current page, if not, add page
    let sigY = finalY + 20;
    if (sigY + 30 > pageHeight) {
      doc.addPage();
      sigY = 30;
    }

    doc.setDrawColor(203, 213, 225); // slate-300
    doc.setLineWidth(0.5);
    
    // Left signature line
    doc.line(14, sigY, 74, sigY);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105); // slate-600
    doc.text("Logistics Dispatch Executive", 14, sigY + 5);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.text("Signature & Seal", 14, sigY + 10);

    // Right signature line
    doc.line(136, sigY, 196, sigY);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.text("Quality Control Manager", 136, sigY + 5);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.text("Signature & Seal", 136, sigY + 10);

    // Save PDF
    const filename = stickerPreviewType === 'battery'
      ? `M2K_Battery_Stickers_Ledger_${new Date().toISOString().slice(0, 10)}.pdf`
      : `M2K_LED_Stickers_Ledger_${new Date().toISOString().slice(0, 10)}.pdf`;
    doc.save(filename);
  };

  React.useEffect(() => {
    if (showStickerPreview && stickerPreviewType) {
      const initialMap: Record<string, boolean> = {};
      stickerItems.forEach(item => {
        initialMap[item.serialNumber] = true;
      });
      setSelectedStickerSerials(initialMap);
    } else {
      setSelectedStickerSerials({});
    }
  }, [showStickerPreview, stickerPreviewType, stickerFilterStatus]);

  return (
    <div className="space-y-6 font-sans select-none" id="inventory-manager-module">
      
      {/* Header and Add button */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-200 pb-5" id="inventory-header">
        <div className="text-left">
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">{t('inventory.title')}</h1>
          <p className="text-xs text-slate-400">{t('inventory.subtitle')}</p>
        </div>
        <div className="flex gap-2">
          {activeSubTab === 'stock' ? (
            <button
              id="btn-open-add-product-form"
              type="button"
              onClick={() => setShowAddForm(!showAddForm)}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-all shadow-md shadow-blue-600/10"
            >
              <Plus className="w-4 h-4" />
              <span>{showAddForm ? t('inventory.view_stock') : t('inventory.register_asset')}</span>
            </button>
          ) : (
            <button
              id="btn-open-replacement-form"
              type="button"
              onClick={() => setShowReplacementForm(!showReplacementForm)}
              className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-all shadow-md shadow-indigo-600/10"
            >
              <Plus className="w-4 h-4" />
              <span>{showReplacementForm ? t('inventory.view_replacements') : t('inventory.register_replacement')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Sub-Tabs Switcher */}
      <div className="flex bg-slate-100/80 p-1 rounded-2xl w-fit gap-1.5 select-none border border-slate-200/40" id="inventory-subtab-bar">
        <button
          type="button"
          onClick={() => {
            setActiveSubTab('stock');
            setShowReplacementForm(false);
          }}
          className={`px-5 py-2.5 text-xs font-extrabold rounded-xl transition-all duration-200 ${
            activeSubTab === 'stock'
              ? 'bg-white text-blue-600 shadow-[0_4px_12px_rgba(37,99,235,0.08)] border border-slate-100/50'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          {t('inventory.stock_tab')}
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveSubTab('replacements');
            setShowAddForm(false);
          }}
          className={`px-5 py-2.5 text-xs font-extrabold rounded-xl transition-all duration-200 ${
            activeSubTab === 'replacements'
              ? 'bg-white text-indigo-600 shadow-[0_4px_12px_rgba(79,70,229,0.08)] border border-slate-100/50'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          {t('inventory.replacements_tab')}
        </button>
      </div>

      {activeSubTab === 'stock' && (
        <>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5" id="inventory-stats-summary">
        {/* Card 1: Registered Categories */}
        <div className="bg-gradient-to-br from-white to-slate-50/40 p-5 rounded-2xl border border-slate-100 shadow-[0_8px_30px_rgb(241,243,255,0.65)] hover:shadow-[0_12px_40px_rgb(230,235,255,0.9)] hover:scale-[1.015] hover:border-slate-200 transition-all duration-300 flex items-center gap-4 group hover:-translate-y-0.5">
          <div className="p-3.5 bg-blue-50/70 text-blue-600 rounded-xl group-hover:scale-105 transition-transform duration-300 shadow-sm">
            <Boxes className="w-5 h-5" />
          </div>
          <div className="text-left">
            <div className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest leading-none mb-1.5">Asset Categories</div>
            <div className="text-xl font-black text-slate-800 leading-none">{products.length} Products</div>
          </div>
        </div>

        {/* Card 2: Total Units In Stock */}
        <div className="bg-gradient-to-br from-white to-slate-50/40 p-5 rounded-2xl border border-slate-100 shadow-[0_8px_30px_rgb(241,243,255,0.65)] hover:shadow-[0_12px_40px_rgb(230,235,255,0.9)] hover:scale-[1.015] hover:border-slate-200 transition-all duration-300 flex items-center gap-4 group hover:-translate-y-0.5">
          <div className="p-3.5 bg-indigo-50/70 text-indigo-600 rounded-xl group-hover:scale-105 transition-transform duration-300 shadow-sm">
            <Package className="w-5 h-5" />
          </div>
          <div className="text-left">
            <div className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest leading-none mb-1.5">Total Stock Units</div>
            <div className="text-xl font-black text-slate-800 leading-none">
              {products.reduce((sum, p) => sum + p.stock, 0)} Pcs
            </div>
          </div>
        </div>

        {/* Card 3: Critical Low Stock Alerts */}
        <div className="bg-gradient-to-br from-white to-slate-50/40 p-5 rounded-2xl border border-slate-100 shadow-[0_8px_30px_rgb(241,243,255,0.65)] hover:shadow-[0_12px_40px_rgb(230,235,255,0.9)] hover:scale-[1.015] hover:border-slate-200 transition-all duration-300 flex items-center gap-4 group hover:-translate-y-0.5">
          <div className="p-3.5 bg-rose-50/70 text-rose-600 rounded-xl group-hover:scale-105 transition-transform duration-300 shadow-sm">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="text-left">
            <div className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest leading-none mb-1.5">Critical Low Stock</div>
            <div className="text-xl font-black text-slate-800 leading-none">{lowStockProducts.length} Alerts</div>
          </div>
        </div>

        {/* Card 4: Warranty Replacements */}
        <div className="bg-gradient-to-br from-white to-slate-50/40 p-5 rounded-2xl border border-slate-100 shadow-[0_8px_30px_rgb(241,243,255,0.65)] hover:shadow-[0_12px_40px_rgb(230,235,255,0.9)] hover:scale-[1.015] hover:border-slate-200 transition-all duration-300 flex items-center gap-4 group hover:-translate-y-0.5">
          <div className="p-3.5 bg-cyan-50/70 text-cyan-600 rounded-xl group-hover:scale-105 transition-transform duration-300 shadow-sm">
            <Wrench className="w-5 h-5" />
          </div>
          <div className="text-left">
            <div className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest leading-none mb-1.5">Warranty Swaps</div>
            <div className="text-xl font-black text-slate-800 leading-none">{replacements.length} Requested</div>
          </div>
        </div>
      </div>

      {/* Low Stock Urgent Alert Banner */}
      {lowStockProducts.length > 0 && (
        <div className="p-4.5 bg-gradient-to-r from-amber-50 to-amber-50/30 border-l-4 border-amber-550 rounded-2xl flex items-center justify-between text-left shadow-[0_4px_20px_rgba(245,158,11,0.03)] border border-amber-100/40" id="inventory-low-stock-banner">
          <div className="flex items-center gap-3 text-xs">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            <div>
              <span className="font-bold text-slate-800">Procurement Action Required:</span> {lowStockProducts.length} assets are operating under their minimum critical stock count. Placed purchase orders must be finalized to resume normal assembly lines.
            </div>
          </div>
          <span className="text-[10px] bg-amber-600 text-white px-2.5 py-1 rounded-full uppercase font-bold tracking-wider">Critical</span>
        </div>
      )}

      {/* STICKER SHEET & PDF EXPORT CENTER */}
      <div className="bg-gradient-to-br from-slate-50 to-slate-100/50 p-6 rounded-2xl border border-slate-150/70 shadow-[0_8px_30px_rgb(241,243,255,0.7)] text-left" id="sticker-pdf-center">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-5">
          <div>
            <h2 className="text-sm font-black text-slate-800 flex items-center gap-2 tracking-tight">
              <Printer className="w-4 h-4 text-blue-600" />
              Stickers & Serialization Verification Print Center
            </h2>
            <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
              Generate error-free PDF sheets & reference guides. Verifying rating specs (e.g. Watts/AH) before attaching physical labels prevents critical cross-application mistakes.
            </p>
          </div>
          <div className="flex items-center gap-3 bg-white px-3.5 py-1.5 rounded-xl border border-slate-150 text-[11px] font-bold text-slate-600 shrink-0 shadow-xs select-none">
            <span>Sticker Status:</span>
            <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200">
              <button 
                type="button"
                onClick={() => setStickerFilterStatus('Available')}
                className={`px-3 py-1 rounded-md text-[10px] transition-all font-bold cursor-pointer ${stickerFilterStatus === 'Available' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-400 hover:text-slate-600'}`}
              >
                Available Only
              </button>
              <button 
                type="button"
                onClick={() => setStickerFilterStatus('All')}
                className={`px-3 py-1 rounded-md text-[10px] transition-all font-bold cursor-pointer ${stickerFilterStatus === 'All' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-400 hover:text-slate-600'}`}
              >
                All Serials
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* 1. Inverter, Stabilizer, UPS */}
          <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs hover:shadow-[0_8px_30px_rgb(241,243,255,1.2)] transition-all duration-300 flex flex-col justify-between group hover:-translate-y-0.5">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-[9px] uppercase font-black tracking-wider text-slate-400">Power Devices Flow</span>
                <span className="text-[9px] bg-blue-50 text-blue-700 font-extrabold px-2.5 py-0.5 rounded-md border border-blue-100/60 uppercase">
                  {totalPowerSerials} Stickers
                </span>
              </div>
              <h3 className="text-xs font-bold text-slate-800">Inverter, Stabilizer & UPS</h3>
              <p className="text-[10.5px] text-slate-400 mt-1.5 leading-relaxed">
                Continuous sequential serial numbers & mechanical manufacturing specifications. Exported as a unified ledger sheet.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setStickerPreviewType('power-devices');
                setShowStickerPreview(true);
              }}
              className="mt-5 w-full bg-blue-600 hover:bg-blue-550 text-white font-bold py-2.5 rounded-xl text-xs transition-all flex items-center justify-center gap-1.5 shadow-md shadow-blue-600/15 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Export Power Sticker Sheet</span>
            </button>
          </div>

          {/* 2. LED */}
          <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs hover:shadow-[0_8px_30px_rgb(241,243,255,1.2)] transition-all duration-300 flex flex-col justify-between group hover:-translate-y-0.5">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-[9px] uppercase font-black tracking-wider text-slate-400">LED Lighting Flow</span>
                <span className="text-[9px] bg-emerald-50 text-emerald-700 font-extrabold px-2.5 py-0.5 rounded-md border border-emerald-100/60 uppercase">
                  {totalLedSerials} Stickers
                </span>
              </div>
              <h3 className="text-xs font-bold text-slate-800">LED Light Wattage Sheets</h3>
              <p className="text-[10.5px] text-slate-400 mt-1.5 leading-relaxed">
                Month-indexed serials (YYYY/MM - XX). Prominently lists <span className="font-semibold text-emerald-600">Wattage (e.g. 12W, 14W)</span> in bold watermark pattern to eliminate label misplacements.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setStickerPreviewType('led');
                setShowStickerPreview(true);
              }}
              className="mt-5 w-full bg-emerald-600 hover:bg-emerald-550 text-white font-bold py-2.5 rounded-xl text-xs transition-all flex items-center justify-center gap-1.5 shadow-md shadow-emerald-600/15 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Export LED Sticker Sheet</span>
            </button>
          </div>

          {/* 3. Battery */}
          <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs hover:shadow-[0_8px_30px_rgb(241,243,255,1.2)] transition-all duration-300 flex flex-col justify-between group hover:-translate-y-0.5">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-[9px] uppercase font-black tracking-wider text-slate-400">Battery Power Flow</span>
                <span className="text-[9px] bg-indigo-50 text-indigo-700 font-extrabold px-2.5 py-0.5 rounded-md border border-indigo-100/60 uppercase">
                  {totalBatterySerials} Stickers
                </span>
              </div>
              <h3 className="text-xs font-bold text-slate-800">Tubular Battery AH Sheets</h3>
              <p className="text-[10.5px] text-slate-400 mt-1.5 leading-relaxed">
                Month-indexed serials (YYYY/MM - XX). Highlights <span className="font-semibold text-indigo-600">AH Ratings (e.g. 150 Ah)</span> to ensure precise warranty activation.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setStickerPreviewType('battery');
                setShowStickerPreview(true);
              }}
              className="mt-5 w-full bg-indigo-600 hover:bg-indigo-550 text-white font-bold py-2.5 rounded-xl text-xs transition-all flex items-center justify-center gap-1.5 shadow-md shadow-indigo-600/15 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Export Battery Sticker Sheet</span>
            </button>
          </div>
        </div>
      </div>

      {/* CREATE NEW PRODUCT MULTI-STEP FORM */}
      {showAddForm && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm animate-in fade-in slide-in-from-top-4 duration-200" id="add-product-form-panel">
          <div className="border-b border-slate-100 pb-3 mb-5 text-left">
            <h3 className="text-sm font-bold text-slate-800">Register New Inventory Product</h3>
            <p className="text-[10px] text-slate-400">Generate a new item in Nexus databases. Auto-generates standard internal QR and Barcode logs.</p>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 text-left">
            
            {/* Name */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500">Asset Name</label>
              <input
                id="form-product-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={category === 'ELCB' ? "e.g., ELCB Circuit Breaker" : "Industrial Sensor Controller EX-3"}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all"
              />
            </div>

            {/* Category */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500">Category</label>
              <select
                id="form-product-category"
                value={category}
                onChange={(e) => {
                  const newCat = e.target.value;
                  setCategory(newCat);
                  if (newCat === 'Mainline Stabilizer') {
                    setOutputVoltage('200-240V');
                  } else if (newCat === 'RM SERIES STABILIZER (DIGITAL VOLTAGE STABILIZER)' || newCat === 'AC Stabilizer') {
                    setOutputVoltage('200-250V');
                  } else if (newCat === 'Servo Voltage Stabilizer - Three Phase') {
                    setOutputVoltage('415V');
                  } else if (newCat === 'Servo Voltage Stabilizer - Single Phase') {
                    setOutputVoltage('230V');
                  }
                }}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all"
              >
                <option>Servo Voltage Stabilizer - Three Phase</option>
                <option>Servo Voltage Stabilizer - Single Phase</option>
                <option>RM SERIES STABILIZER (DIGITAL VOLTAGE STABILIZER)</option>
                <option>Inverter</option>
                <option>Tubular Battery</option>
                <option>Mainline Stabilizer</option>
                <option>AC Stabilizer</option>
                <option>ELCB</option>
                <option>Online UPS</option>
                <option>LED</option>
              </select>
            </div>

            {/* Model and Amp Capacity Fields */}
            {(category === 'ELCB' || category === 'Servo Voltage Stabilizer - Three Phase' || category === 'Servo Voltage Stabilizer - Single Phase' || category === 'Inverter' || category === 'AC Stabilizer' || category === 'Mainline Stabilizer' || category === 'RM SERIES STABILIZER (DIGITAL VOLTAGE STABILIZER)' || category === 'Online UPS' || category === 'LED') && (
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500">
                  {category === 'LED' ? 'Watts' : 'Model / Rating'}
                </label>
                {category === 'RM SERIES STABILIZER (DIGITAL VOLTAGE STABILIZER)' ? (
                  <select
                    id="form-product-rm-model"
                    value={model}
                    onChange={(e) => {
                      const selectedModel = e.target.value;
                      setModel(selectedModel);
                      if (selectedModel === 'RM 1090') {
                        setInputVoltage('90-300V');
                      } else if (selectedModel === 'RM 5130') {
                        setInputVoltage('130-300V');
                      } else if (selectedModel === 'RM 4170') {
                        setInputVoltage('170-280V');
                      }
                    }}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-indigo-700 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all font-semibold"
                  >
                    <option value="RM 1090">RM 1090 (90-300V)</option>
                    <option value="RM 5130">RM 5130 (130-300V)</option>
                    <option value="RM 4170">RM 4170 (170-280V)</option>
                  </select>
                ) : (
                  <input
                    id="form-product-model"
                    type="text"
                    required
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder={
                      category === 'ELCB' 
                        ? "RCCB(MINI ELCB),TPBV,SPBV,SPBV(LED),TP/IND,SPV,DIGITAL ELCB+MCB" 
                        : category === 'Inverter' 
                          ? "e.g., 975, 1250, 2500" 
                          : category === 'Online UPS'
                            ? "e.g., 5 KVA, 10 KVA, 20 KVA"
                            : category === 'LED'
                              ? "e.g., 9W, 12W, 15W, 18W"
                              : (category === 'AC Stabilizer' || category === 'Mainline Stabilizer')
                                ? "e.g., 10 KVA, 15 KVA, 20 KVA"
                                : "e.g., 30 KVA, 50 KVA, 20 KVA"
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all"
                  />
                )}
              </div>
            )}

            {(category === 'RM SERIES STABILIZER (DIGITAL VOLTAGE STABILIZER)' || 
              category === 'Servo Voltage Stabilizer - Three Phase' || 
              category === 'Servo Voltage Stabilizer - Single Phase' ||
              category === 'Mainline Stabilizer' ||
              category === 'AC Stabilizer') && (
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500">Input Voltage</label>
                {category === 'RM SERIES STABILIZER (DIGITAL VOLTAGE STABILIZER)' ? (
                  <select
                    id="form-product-input-voltage-rm"
                    value={inputVoltage}
                    onChange={(e) => setInputVoltage(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all font-semibold text-emerald-700"
                  >
                    <option>90-300V</option>
                  </select>
                ) : category === 'Mainline Stabilizer' ? (
                  <select
                    id="form-product-input-voltage-mainline"
                    value={inputVoltage}
                    onChange={(e) => setInputVoltage(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all font-semibold text-emerald-700"
                  >
                    <option>90-300V</option>
                  </select>
                ) : category === 'AC Stabilizer' ? (
                  <select
                    id="form-product-input-voltage-ac"
                    value={inputVoltage}
                    onChange={(e) => setInputVoltage(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all font-semibold text-emerald-700"
                  >
                    <option>90-300V</option>
                    <option>130-300V</option>
                    <option>170-280V</option>
                  </select>
                ) : category === 'Servo Voltage Stabilizer - Three Phase' ? (
                  <select
                    id="form-product-input-voltage-three"
                    value={inputVoltage}
                    onChange={(e) => setInputVoltage(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all font-semibold text-emerald-700"
                  >
                    <option>360-500V</option>
                  </select>
                ) : (
                  <select
                    id="form-product-input-voltage-single"
                    value={inputVoltage}
                    onChange={(e) => setInputVoltage(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all font-semibold text-emerald-700"
                  >
                    <option>160-300V</option>
                  </select>
                )}
              </div>
            )}

            {(category === 'RM SERIES STABILIZER (DIGITAL VOLTAGE STABILIZER)' || 
              category === 'Mainline Stabilizer' || 
              category === 'AC Stabilizer' ||
              category === 'Servo Voltage Stabilizer - Three Phase' ||
              category === 'Servo Voltage Stabilizer - Single Phase') && (
              <div className="space-y-1 animate-in fade-in duration-200">
                <label className="text-xs font-semibold text-slate-500">Output Voltage Range</label>
                <select
                  id="form-product-output-voltage"
                  value={outputVoltage}
                  onChange={(e) => setOutputVoltage(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all font-semibold text-amber-700"
                >
                  {category === 'Servo Voltage Stabilizer - Three Phase' ? (
                    <>
                      <option value="415V">415V</option>
                      <option value="400V">400V</option>
                      <option value="380V">380V</option>
                    </>
                  ) : category === 'Servo Voltage Stabilizer - Single Phase' ? (
                    <>
                      <option value="240V">240V</option>
                      <option value="230V">230V</option>
                      <option value="220V">220V</option>
                    </>
                  ) : category === 'Mainline Stabilizer' ? (
                    <option value="200-240V">200-240V</option>
                  ) : (
                    <option value="200-250V">200-250V</option>
                  )}
                </select>
              </div>
            )}

            {(category === 'Inverter' || category === 'Servo Voltage Stabilizer - Three Phase') && (
              <div className="space-y-1">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-semibold text-slate-500">
                    {category === 'Inverter' ? 'Inverter Type' : 'Stabilizer Type'}
                  </label>
                  {category === 'Inverter' && (
                    <button
                      type="button"
                      onClick={() => setShowAddInverterType(!showAddInverterType)}
                      className="text-[10px] font-bold text-blue-600 hover:text-blue-700 transition-colors"
                    >
                      {showAddInverterType ? 'Cancel' : '+ Add Custom'}
                    </button>
                  )}
                </div>
                {showAddInverterType && category === 'Inverter' ? (
                  <div className="flex gap-1.5 animate-in fade-in duration-200">
                    <input
                      type="text"
                      placeholder="e.g., Hybrid Inverter"
                      value={newInverterTypeInput}
                      onChange={(e) => setNewInverterTypeInput(e.target.value)}
                      className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white font-semibold"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const trimmed = newInverterTypeInput.trim();
                        if (trimmed) {
                          if (!inverterTypes.includes(trimmed)) {
                            setInverterTypes(prev => [...prev, trimmed]);
                          }
                          setInverterType(trimmed);
                          setNewInverterTypeInput('');
                          setShowAddInverterType(false);
                        }
                      }}
                      className="bg-blue-600 hover:bg-blue-500 text-white font-bold text-[10px] px-2.5 rounded-xl transition-all"
                    >
                      Add
                    </button>
                  </div>
                ) : (
                  <select
                    id="form-product-inverter-type"
                    value={inverterType}
                    onChange={(e) => setInverterType(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all font-semibold"
                  >
                    {category === 'Inverter' ? (
                      inverterTypes.map(t => (
                        <option key={t} value={t}>{t}</option>
                      ))
                    ) : (
                      <>
                        <option>SQURE MODEL</option>
                        <option>TOWER MODEL</option>
                      </>
                    )}
                  </select>
                )}
              </div>
            )}

            {category === 'Inverter' && (
              <div className="space-y-1">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-semibold text-slate-500">BATT. VOLT -</label>
                  <button
                    type="button"
                    onClick={() => setShowAddBatteryVolt(!showAddBatteryVolt)}
                    className="text-[10px] font-bold text-violet-600 hover:text-violet-700 transition-colors"
                  >
                    {showAddBatteryVolt ? 'Cancel' : '+ Add Custom'}
                  </button>
                </div>
                {showAddBatteryVolt ? (
                  <div className="flex gap-1.5 animate-in fade-in duration-200">
                    <input
                      type="text"
                      placeholder="e.g., 120V"
                      value={newBatteryVoltInput}
                      onChange={(e) => setNewBatteryVoltInput(e.target.value)}
                      className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white font-semibold text-violet-700"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const trimmed = newBatteryVoltInput.trim();
                        if (trimmed) {
                          if (!batteryVolts.includes(trimmed)) {
                            setBatteryVolts(prev => [...prev, trimmed]);
                          }
                          setBatteryVolt(trimmed);
                          setNewBatteryVoltInput('');
                          setShowAddBatteryVolt(false);
                        }
                      }}
                      className="bg-violet-600 hover:bg-violet-500 text-white font-bold text-[10px] px-2.5 rounded-xl transition-all"
                    >
                      Add
                    </button>
                  </div>
                ) : (
                  <select
                    id="form-product-battery-volt"
                    value={batteryVolt}
                    onChange={(e) => setBatteryVolt(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all font-semibold text-violet-700"
                  >
                    {batteryVolts.map(v => (
                      <option key={v} value={v}>{v}</option>
                    ))}
                  </select>
                )}
              </div>
            )}

            {category === 'ELCB' && (
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500">Amp Capacity</label>
                <input
                  id="form-product-amp"
                  type="text"
                  required
                  value={ampCapacity}
                  onChange={(e) => setAmpCapacity(e.target.value)}
                  placeholder="e.g., 32A, 63A, 100A"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all"
                />
              </div>
            )}

            {category === 'Tubular Battery' && (
              <>
                <div className="space-y-1">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-semibold text-slate-500">Battery Ah</label>
                    <button
                      type="button"
                      onClick={() => setShowAddBatteryAh(!showAddBatteryAh)}
                      className="text-[10px] font-bold text-blue-600 hover:text-blue-700 transition-colors"
                    >
                      {showAddBatteryAh ? 'Cancel' : '+ Add Custom'}
                    </button>
                  </div>
                  {showAddBatteryAh ? (
                    <div className="flex gap-1.5 animate-in fade-in duration-200">
                      <input
                        type="text"
                        placeholder="e.g., 300 Ah"
                        value={newBatteryAhInput}
                        onChange={(e) => setNewBatteryAhInput(e.target.value)}
                        className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white font-semibold text-blue-600"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const trimmed = newBatteryAhInput.trim();
                          if (trimmed) {
                            if (!batteryAhs.includes(trimmed)) {
                              setBatteryAhs(prev => [...prev, trimmed]);
                            }
                            setBatteryAh(trimmed);
                            setNewBatteryAhInput('');
                            setShowAddBatteryAh(false);
                          }
                        }}
                        className="bg-blue-600 hover:bg-blue-500 text-white font-bold text-[10px] px-2.5 rounded-xl transition-all"
                      >
                        Add
                      </button>
                    </div>
                  ) : (
                    <select
                      id="form-product-battery-ah"
                      value={batteryAh}
                      onChange={(e) => setBatteryAh(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-blue-600 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all font-semibold"
                    >
                      {batteryAhs.map(ah => (
                        <option key={ah} value={ah}>{ah}</option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 block">Battery Year/Month</label>
                  <input
                    type="month"
                    id="form-product-battery-date"
                    value={batteryDate}
                    onChange={(e) => setBatteryDate(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-blue-600 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all font-semibold font-mono"
                  />
                </div>
              </>
            )}

            {category === 'Online UPS' && (
              <>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500">UPS Phase Category</label>
                  <select
                    id="form-product-ups-phase"
                    value={upsPhase}
                    onChange={(e) => setUpsPhase(e.target.value as 'Single Phase' | 'Three Phase')}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all font-semibold"
                  >
                    <option value="Single Phase">Single Phase (1 Phase)</option>
                    <option value="Three Phase">Three Phase (3 Phase)</option>
                  </select>
                </div>
              </>
            )}

            {/* Brand or Supplier for Online UPS and Tubular Battery */}
            {category === 'Online UPS' || category === 'Tubular Battery' ? (
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500">
                  {category === 'Tubular Battery' ? 'Battery Supplier' : 'Supplier'}
                </label>
                <select
                  id="form-product-supplier-ups"
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-indigo-600 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all font-semibold"
                >
                  {suppliers.map((sup) => (
                    <option key={sup.id} value={sup.id}>
                      {sup.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500">Manufacturer Brand</label>
                <input
                  id="form-product-brand"
                  type="text"
                  required
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="M2K Power"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all"
                />
              </div>
            )}

            {/* Warranty Period */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500">Warranty Period</label>
              <input
                id="form-product-warranty"
                type="text"
                required
                value={warranty}
                onChange={(e) => setWarranty(e.target.value)}
                placeholder="e.g., 2 years"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-pink-600 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all font-semibold"
              />
            </div>

            {/* Stock Levels */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500">Current Stock Count</label>
              <input
                id="form-product-stock"
                type="number"
                required
                value={stock}
                onChange={(e) => setStock(Number(e.target.value))}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all"
              />
            </div>

            {/* Min critical stock */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500">Minimum Alert Limit</label>
              <input
                id="form-product-minstock"
                type="number"
                required
                value={minStock}
                onChange={(e) => setMinStock(Number(e.target.value))}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all"
              />
            </div>

            {/* Stock Addition Date */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500">Stock Addition Date</label>
              <input
                id="form-product-stock-date"
                type="date"
                required
                value={formStockDate}
                onChange={(e) => setFormStockDate(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all font-mono font-semibold"
              />
            </div>

            {/* Serial Number Tracking Options Toggle */}
            <div className="lg:col-span-3 bg-slate-50/50 p-4 rounded-xl border border-slate-200/60 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-left">
                  <span className="text-xs font-bold text-slate-700 block">Unit-by-Unit Serial Tracking</span>
                  <span className="text-[10px] text-slate-400">Enables unique S/N and unique individual barcode tracking for high-value stabilizers and machinery.</span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input 
                    type="checkbox" 
                    checked={isSerialized} 
                    onChange={(e) => setIsSerialized(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
              </div>

              {isSerialized && (
                <div className="pt-3 border-t border-slate-200/60 space-y-3">
                  <div className="flex justify-between items-center flex-wrap gap-2">
                    <span className="text-[11px] font-bold text-blue-600 font-mono">
                      🔧 Unique Serial & Mfg Logs for {stock} Units
                    </span>
                    <span className="text-[9px] text-slate-400">
                      Sequential defaults auto-filled. Modify values as needed.
                    </span>
                  </div>

                  <div className="bg-indigo-50/40 p-3.5 rounded-xl border border-indigo-100/70 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1 text-left">
                      <label className="text-[10px] font-extrabold text-indigo-700 block uppercase tracking-wider">Starting Monthly Index</label>
                      <input 
                        type="number"
                        min="1"
                        value={startingIndex}
                        onChange={(e) => setStartingIndex(Math.max(1, Number(e.target.value) || 1))}
                        className="w-full bg-white border border-indigo-200 rounded-lg px-2.5 py-1 text-slate-800 text-xs font-mono font-bold outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                      />
                      <span className="text-[9px] text-indigo-500/80 block">Autodetected reset for this month's production registry.</span>
                    </div>
                    <div className="space-y-1 text-left flex flex-col justify-center">
                      <span className="text-[9px] font-extrabold text-slate-500 uppercase tracking-wider">Active Device Format:</span>
                      <span className="text-[10px] text-indigo-700 font-extrabold font-mono flex items-center gap-1 mt-0.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 animate-pulse" />
                        {category.toLowerCase().includes('elcb') 
                          ? 'ELCB (Sr No = Mfg No format)' 
                          : category.toLowerCase().includes('battery')
                            ? 'Battery (Serial No & Barcode Only)'
                            : 'Stabilizers/Inverters (Dual Sr No & Mfg No)'}
                      </span>
                    </div>
                  </div>

                  <div className="max-h-[260px] overflow-y-auto pr-2 space-y-3 divide-y divide-slate-100">
                    {serialInputs.map((input, index) => (
                      <div key={index} className="space-y-2 pt-2">
                        <div className="flex items-center justify-between">
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[9px] font-mono font-bold">
                            Unit #{index + 1} (Index: {Number(startingIndex) + index})
                          </span>
                        </div>
                        <div className={`grid grid-cols-1 ${category.toLowerCase().includes('battery') ? 'sm:grid-cols-2' : 'sm:grid-cols-3'} gap-3`}>
                          <div className="space-y-1 text-left">
                            <label className="text-[10px] font-bold text-slate-500 block">Serial Number (Sr No)</label>
                            <input
                              type="text"
                              required
                              value={input.serialNumber}
                              onChange={(e) => {
                                const newVal = e.target.value;
                                setSerialInputs(prev => {
                                  const copy = [...prev];
                                  copy[index].serialNumber = newVal;
                                  return copy;
                                });
                              }}
                              className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 text-[11px] font-mono outline-none focus:border-blue-500 transition-all"
                            />
                          </div>
                          {!category.toLowerCase().includes('battery') && (
                            <div className="space-y-1 text-left">
                              <label className="text-[10px] font-bold text-slate-500 block">Manufacturing No (Mfg No)</label>
                              <input
                                type="text"
                                required={!category.toLowerCase().includes('battery')}
                                value={input.mfgNumber}
                                disabled={category.toLowerCase().includes('elcb')}
                                onChange={(e) => {
                                  const newVal = e.target.value;
                                  setSerialInputs(prev => {
                                    const copy = [...prev];
                                    copy[index].mfgNumber = newVal;
                                    return copy;
                                  });
                                }}
                                className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 text-[11px] font-mono outline-none focus:border-blue-500 transition-all disabled:bg-slate-50 disabled:text-slate-400"
                              />
                            </div>
                          )}
                          <div className="space-y-1 text-left">
                            <label className="text-[10px] font-bold text-slate-500 block">Individual Barcode</label>
                            <input
                              type="text"
                              required
                              value={input.id}
                              onChange={(e) => {
                                const newVal = e.target.value;
                                setSerialInputs(prev => {
                                  const copy = [...prev];
                                  copy[index].id = newVal;
                                  return copy;
                                });
                              }}
                              className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 text-[11px] font-mono outline-none focus:border-blue-500 transition-all"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-3 pt-3 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-xl text-xs font-semibold"
              >
                Cancel Registration
              </button>
              <button
                id="btn-submit-new-product"
                type="submit"
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-blue-600/10"
              >
                Add Stock Record
              </button>
            </div>
          </form>
        </div>
      )}

      {/* FILTER & SEARCH TOOLBAR */}
      <div className="flex flex-col lg:flex-row gap-4 justify-between items-center bg-white p-4 rounded-2xl border border-slate-100 shadow-[0_8px_30px_rgb(241,243,255,0.7)]" id="inventory-toolbar">
        
        {/* Left Side: Search */}
        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            id="inventory-search-input"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search assets name, SKU, or brand..."
            className="w-full bg-slate-50 border border-slate-200/80 rounded-xl pl-10 pr-4 py-2.5 text-slate-705 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all shadow-xs"
          />
        </div>

        {/* Right Side: Filters */}
        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto justify-end" id="inventory-filters">
          
          {/* Category Dropdown */}
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-150 rounded-xl px-3 py-2 text-xs transition-all hover:bg-white hover:border-slate-250">
            <Tag className="w-3.5 h-3.5 text-slate-450" />
            <select
              id="filter-inventory-category"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="bg-transparent text-slate-600 outline-none text-[11px] font-bold cursor-pointer"
            >
              {categories.map((cat, i) => (
                <option key={i} value={cat}>{cat === 'All' ? 'All Categories' : cat}</option>
              ))}
            </select>
          </div>

          {/* Quick Register Product Button */}
          {!showAddForm && (
            <button
              type="button"
              onClick={() => {
                setShowAddForm(true);
                setTimeout(() => {
                  document.getElementById('add-product-form-container')?.scrollIntoView({ behavior: 'smooth' });
                }, 100);
              }}
              className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-500 hover:from-blue-700 hover:to-indigo-600 text-white rounded-xl text-[11px] font-extrabold shadow-md shadow-blue-600/15 flex items-center gap-1.5 transition-all transform hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[3]" />
              <span>Register Product</span>
            </button>
          )}
        </div>
      </div>

      {/* CORE DATA TABLE */}
      <div className="bg-white border border-slate-100/90 rounded-2xl overflow-hidden shadow-[0_8px_30px_rgb(241,243,255,0.7)]" id="inventory-data-table-panel">
        <div className="overflow-x-auto max-h-[500px] custom-scrollbar">
          <table className="w-full border-collapse text-left" id="inventory-table">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[10px] uppercase tracking-wider text-slate-500 font-extrabold select-none">
                <th className="px-5 py-4 cursor-pointer hover:bg-slate-100/80 transition-colors" onClick={() => toggleSort('name')}>
                  <div className="flex items-center gap-1">
                    Asset Details <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                </th>
                <th className="px-5 py-4">SKU / ID</th>
                <th className="px-5 py-4">Category</th>
                <th className="px-5 py-4 cursor-pointer hover:bg-slate-100/80 transition-colors" onClick={() => toggleSort('stock')}>
                  <div className="flex items-center gap-1">
                    Stock Level <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                </th>
                <th className="px-5 py-4 text-center">Identity Logs</th>
                <th className="px-5 py-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-12 text-center text-slate-450 font-medium">
                    No registered assets match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((prod) => {
                  const isLow = prod.stock <= prod.minStock;
                  return (
                    <tr key={prod.id} className="hover:bg-slate-50/40 border-b border-slate-100 transition-colors group" id={`product-row-${prod.id}`}>
                      {/* Name / Brand */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-slate-800 leading-tight">{prod.name}</span>
                          {prod.isSerialized && (
                            <span className="px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-100/80 rounded-md text-[9px] font-bold tracking-wide uppercase">
                              Serialized
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-450 font-bold mt-1.5 space-x-1.5 flex flex-wrap items-center gap-y-1">
                          <span className="text-slate-500 font-extrabold">{prod.brand}</span>
                          {prod.model && <span className="text-blue-600">| {prod.category === 'LED' ? 'Watts' : 'Model'}: {prod.model}</span>}
                          {prod.ampCapacity && <span className="text-indigo-600">| Ampere: {prod.ampCapacity}</span>}
                          {prod.inverterType && <span className="text-violet-600">| Type: {prod.inverterType}</span>}
                          {prod.inputVoltage && <span className="text-emerald-600">| Input Voltage: {prod.inputVoltage}</span>}
                          {prod.outputVoltage && <span className="text-amber-600">| Output Voltage: {prod.outputVoltage}</span>}
                          {prod.warranty && <span className="text-pink-600">| Warranty: {prod.warranty}</span>}
                          {prod.batteryAh && <span className="text-blue-600">| Battery Ah: {prod.batteryAh}</span>}
                          {prod.batteryDate && <span className="text-amber-600">| Year/Month: {prod.batteryDate}</span>}
                          {prod.batteryVolt && <span className="text-violet-600">| Batt. Volt: {prod.batteryVolt}</span>}
                          {prod.upsPhase && <span className="text-teal-600">| Phase: {prod.upsPhase}</span>}
                          {prod.upsKva && <span className="text-blue-600">| KVA: {prod.upsKva}</span>}
                          {prod.supplierId && <span className="text-slate-400">| Supplier: {suppliers.find(s => s.id === prod.supplierId)?.name || 'M2K Power Supplier'}</span>}
                        </div>
                      </td>

                      {/* SKU */}
                      <td className="px-5 py-4 font-mono text-[10.5px] text-slate-500 font-bold">{prod.sku}</td>

                      {/* Category */}
                      <td className="px-5 py-4">
                        <span className={`px-2.5 py-0.5 rounded-full font-bold text-[9px] uppercase tracking-wider ${getCategoryStyles(prod.category)}`}>
                          {prod.category}
                        </span>
                      </td>

                      {/* Stock */}
                      <td className="px-5 py-4">
                        {(() => {
                          const totalStock = prod.isSerialized && prod.serialNumbers
                            ? prod.serialNumbers.length
                            : Math.max(
                                (prod.stockHistory && prod.stockHistory.length > 0)
                                  ? prod.stockHistory.reduce((sum, h) => sum + h.quantity, 0)
                                  : prod.stock,
                                prod.stock
                              );
                          return (
                            <div className="flex flex-col text-left">
                              {/* Total Stock on Top */}
                              <div className="text-[10px] text-slate-550 font-extrabold flex items-center gap-1 bg-slate-50 border border-slate-150/80 px-2.5 py-0.5 rounded-lg w-fit select-none">
                                <span className="uppercase tracking-widest text-[8px] text-slate-400 font-black">Total:</span>
                                <span className="font-mono font-black text-slate-850 text-[10.5px]">{totalStock}</span>
                                <span className="text-[9px] text-slate-400 font-bold">{prod.unit}</span>
                              </div>

                              {/* Remaining Stock below */}
                              <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                                <span className="text-[9px] text-slate-400 font-black uppercase tracking-wider">Remaining:</span>
                                <span className={`font-mono font-black text-[11px] px-2 py-0.5 rounded-lg border ${
                                  isLow 
                                    ? 'bg-rose-50 text-rose-700 border-rose-100' 
                                    : 'bg-emerald-50 text-emerald-700 border-emerald-100'
                                }`}>
                                  {prod.stock} {prod.unit}
                                </span>
                                {isLow && (
                                  <span className="p-0.5 bg-rose-100 text-rose-700 rounded animate-pulse" title="Low Stock Level!">
                                    <AlertTriangle className="w-3 h-3" />
                                  </span>
                                )}
                              </div>

                              {prod.isSerialized && prod.serialNumbers && (
                                <span className="text-[9px] text-blue-600 font-extrabold font-mono mt-2 bg-blue-50/50 px-2 py-0.5 rounded-lg border border-blue-150/40 w-fit">
                                  {prod.serialNumbers.filter(u => u.status === 'Available').length} Available Serials
                                </span>
                              )}
                              
                              <div className="mt-3 space-y-1.5">
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-[9px] text-slate-400 font-black uppercase tracking-wider block">Stock In History:</span>
                                  <button
                                    onClick={() => {
                                      setSelectedProductForHistory(prod);
                                      const initialHistory = prod.stockHistory && prod.stockHistory.length > 0
                                        ? prod.stockHistory
                                        : (prod.stock > 0 ? [{ date: prod.dateAdded || new Date().toISOString().substring(0, 10), quantity: prod.stock }] : []);
                                      setEditingHistoryList(JSON.parse(JSON.stringify(initialHistory)));
                                      setShowEditHistoryModal(true);
                                    }}
                                    className="p-0.5 hover:bg-slate-150/80 rounded text-slate-400 hover:text-blue-600 transition-colors cursor-pointer"
                                    title="Edit Dates / History"
                                  >
                                    <Edit2 className="w-2.5 h-2.5" />
                                  </button>
                                </div>
                                <div className="flex flex-col gap-1 max-h-[72px] overflow-y-auto pr-1 scrollbar-thin">
                                  {(prod.stockHistory && prod.stockHistory.length > 0
                                    ? prod.stockHistory
                                    : (prod.stock > 0 ? [{ date: prod.dateAdded || new Date().toISOString().substring(0, 10), quantity: prod.stock }] : [])
                                  ).map((hist, idx) => (
                                    <span key={idx} className="text-[9px] text-slate-650 bg-slate-100 border border-slate-200/50 px-2 py-0.5 rounded-md inline-flex items-center justify-between font-bold">
                                      <span>📅 {formatDate(hist.date)}</span>
                                      <span className="font-black text-emerald-600 ml-1">+{hist.quantity}</span>
                                    </span>
                                  ))}
                                </div>
                              </div>
                            </div>
                          );
                        })()}
                      </td>

                      {/* Codes Viewer & Add Stock buttons */}
                      <td className="px-5 py-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            id={`btn-add-stock-trigger-${prod.id}`}
                            onClick={() => {
                              setSelectedProductForStock(prod);
                              setAddStockQty(10);
                              setShowAddStockModal(true);
                            }}
                            className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 hover:text-emerald-800 border border-emerald-100 hover:border-emerald-250 rounded-xl inline-flex items-center gap-1 text-[10px] font-black transition-all shadow-xs cursor-pointer"
                            title="Add stock units (S/N & Barcodes auto-generated)"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Add Stock</span>
                          </button>
                          
                          <button
                            id={`btn-view-codes-${prod.id}`}
                            onClick={() => setActiveBarcodeProd(prod)}
                            className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-600 hover:text-blue-600 border border-slate-200 hover:border-blue-200 rounded-xl inline-flex items-center gap-1 text-[10px] font-bold transition-all shadow-xs cursor-pointer"
                          >
                            <Hash className="w-3 h-3" />
                            <span>QR</span>
                          </button>
                        </div>
                      </td>

                      {/* Delete Action */}
                      <td className="px-5 py-4 text-center">
                        <button
                          id={`btn-delete-product-${prod.id}`}
                          onClick={() => onDeleteProduct(prod.id)}
                          className="p-2 hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-transparent hover:border-rose-100 rounded-xl transition-all cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer info counts */}
        <div className="p-4 bg-slate-50/50 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 font-mono select-none" id="inventory-table-footer">
          <span>Showing {filteredProducts.length} of {products.length} registered line items</span>
          <span>Asset Tracker Active</span>
        </div>
      </div>
      </>
      )}

      {/* activeSubTab === 'replacements' View */}
      {activeSubTab === 'replacements' && (
        <div className="space-y-6 animate-in fade-in duration-300" id="replacements-subtab-view">
          
          {/* Replacement Stats Panel */}
          {(() => {
            const replacementIncome = replacements
              .filter(r => r.priceDifference > 0)
              .reduce((sum, r) => sum + r.priceDifference, 0);
            const totalRefunds = replacements
              .filter(r => r.priceDifference < 0)
              .reduce((sum, r) => sum + Math.abs(r.priceDifference), 0);
            return (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" id="replacement-stats-grid">
                <div className="bg-white p-4.5 rounded-2xl border border-slate-100/90 flex items-center gap-3.5 shadow-[0_8px_30px_rgb(241,243,255,0.65)] hover:shadow-[0_12px_40px_rgb(230,235,255,0.9)] hover:scale-[1.015] hover:border-slate-200 transition-all duration-300">
                  <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
                    <Boxes className="w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <div className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider">Total Replacements</div>
                    <div className="text-lg font-black text-slate-800">{replacements.length} Registered</div>
                  </div>
                </div>

                <div className="bg-white p-4.5 rounded-2xl border border-slate-100/90 flex items-center gap-3.5 shadow-[0_8px_30px_rgb(241,243,255,0.65)] hover:shadow-[0_12px_40px_rgb(230,235,255,0.9)] hover:scale-[1.015] hover:border-slate-200 transition-all duration-300">
                  <div className="p-3 bg-amber-50 text-amber-605 rounded-xl">
                    <AlertTriangle className="w-5 h-5 animate-pulse" />
                  </div>
                  <div className="text-left">
                    <div className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider">In Repair Stock</div>
                    <div className="text-lg font-black text-slate-800">{replacements.filter(r => r.status === 'In Repair').length} Units</div>
                  </div>
                </div>

                <div className="bg-white p-4.5 rounded-2xl border border-slate-100/90 flex items-center gap-3.5 shadow-[0_8px_30px_rgb(241,243,255,0.65)] hover:shadow-[0_12px_40px_rgb(230,235,255,0.9)] hover:scale-[1.015] hover:border-slate-200 transition-all duration-300">
                  <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
                    <Check className="w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <div className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider">Same-Month</div>
                    <div className="text-lg font-black text-slate-800">{replacements.filter(r => r.isSameMonth).length} Processed</div>
                  </div>
                </div>

                <div className="bg-white p-4.5 rounded-2xl border border-slate-100/90 flex items-center gap-3.5 shadow-[0_8px_30px_rgb(241,243,255,0.65)] hover:shadow-[0_12px_40px_rgb(230,235,255,0.9)] hover:scale-[1.015] hover:border-slate-200 transition-all duration-300">
                  <div className="p-3 bg-purple-50 text-purple-650 rounded-xl">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <div className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider">Cross-Month (Expired)</div>
                    <div className="text-lg font-black text-slate-800">{replacements.filter(r => !r.isSameMonth).length} Re-indexed</div>
                  </div>
                </div>

                <div className="bg-white p-4.5 rounded-2xl border border-slate-100/90 flex items-center gap-3.5 shadow-[0_8px_30px_rgb(241,243,255,0.65)] hover:shadow-[0_12px_40px_rgb(230,235,255,0.9)] hover:scale-[1.015] hover:border-slate-200 transition-all duration-300">
                  <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <div className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider">Replacement Income</div>
                    <div className="text-lg font-black text-slate-800">₹{replacementIncome.toLocaleString('en-IN')}</div>
                  </div>
                </div>

                <div className="bg-white p-4.5 rounded-2xl border border-slate-100/90 flex items-center gap-3.5 shadow-[0_8px_30px_rgb(241,243,255,0.65)] hover:shadow-[0_12px_40px_rgb(230,235,255,0.9)] hover:scale-[1.015] hover:border-slate-200 transition-all duration-300">
                  <div className="p-3 bg-rose-50 text-rose-600 rounded-xl">
                    <TrendingDown className="w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <div className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider">Total Refunds</div>
                    <div className="text-lg font-black text-slate-800">₹{totalRefunds.toLocaleString('en-IN')}</div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Form and Success messages */}
          {replacementSuccess && (
            <div className="p-3 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-bold text-left">
              {replacementSuccess}
            </div>
          )}
          {replacementError && (
            <div className="p-3 bg-rose-50 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold text-left">
              {replacementError}
            </div>
          )}

          {/* Log New Replacement Form */}
          {showReplacementForm && (() => {
            let pDateStr = manualPurchaseDate;
            let warrantyPeriod = '2 years';
            let faultyProd = null;

            if (!isManualEntry) {
              if (selectedFaultySerial) {
                const [pId, sNo] = selectedFaultySerial.split('|');
                faultyProd = products.find(p => p.id === pId);
                if (faultyProd) warrantyPeriod = faultyProd.warranty || '2 years';
                
                let foundInvoice = false;
                // Look up replacements first
                const prevRepl = (replacements || []).find(r => (r.newSerialNumber || '').toLowerCase() === sNo.toLowerCase() || (r.faultySerialNumber || '').toLowerCase() === sNo.toLowerCase());
                if (prevRepl) {
                  foundInvoice = true;
                } else {
                  for (const inv of invoices) {
                    const item = inv.items.find(i => i.productId === pId && i.soldSerials?.some(s => s.toLowerCase().trim() === sNo.toLowerCase().trim()));
                    if (item) {
                      foundInvoice = true;
                      break;
                    }
                  }
                }
              }
            } else {
              const matched = products.find(p => p.name.toLowerCase() === manualProduct.toLowerCase());
              if (matched) {
                faultyProd = matched;
                warrantyPeriod = matched.warranty || '2 years';
              }
            }

            const wStatus = getWarrantyStatus(pDateStr, warrantyPeriod, replacementDate);
            const isWarrantyExpired = wStatus.status === 'Expired';

            return (
              <form onSubmit={handleCreateReplacement} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4 animate-in slide-in-from-top-4 duration-300" id="replacement-creation-form">
                <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-2.5 text-left">🔄 Register Product Replacement Transaction</h3>
              
              {/* Manual Entry Toggle */}
              <div className="flex items-center justify-between bg-slate-50 p-3 rounded-xl border border-slate-200/60">
                <div className="text-left">
                  <span className="text-xs font-bold text-slate-700 block">Manual Product/Customer Override</span>
                  <span className="text-[10px] text-slate-400">Toggle on if the product serial was sold outside this system or custom entry is needed.</span>
                </div>
                <input 
                  type="checkbox"
                  checked={isManualEntry}
                  onChange={(e) => {
                    setIsManualEntry(e.target.checked);
                    setSelectedFaultySerial('');
                    setSelectedNewSerial('');
                    setReplacementError('');
                  }}
                  className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-left">
                {!isManualEntry ? (
                  <>
                    {/* Step 1: Select Faulty Sold Unit */}
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-500">Faulty Unit (S/N from Sold Stock)</label>
                      <select
                        value={selectedFaultySerial}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSelectedFaultySerial(val);
                          setSelectedNewSerial('');
                          if (val) {
                            const [pId, sNo] = val.split('|');
                            setCustomReplacementProductId(pId);
                          } else {
                            setCustomReplacementProductId('');
                          }
                        }}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs font-mono outline-none focus:border-indigo-500 focus:bg-white font-semibold"
                      >
                        <option value="">-- Choose Faulty Serial --</option>
                        {products
                          .filter(p => p.isSerialized)
                          .map(p => {
                            const soldSerials = p.serialNumbers?.filter(u => u.status === 'Sold') || [];
                            return soldSerials.map(u => (
                              <option key={`${p.id}|${u.serialNumber}`} value={`${p.id}|${u.serialNumber}`}>
                                {u.serialNumber} (Mfg: {u.mfgNumber || 'N/A'}) - {p.name}
                              </option>
                            ));
                          })}
                      </select>
                    </div>

                    {/* Auto-detected Customer and Purchase Date Info */}
                    {selectedFaultySerial && (() => {
                      const [pId, sNo] = selectedFaultySerial.split('|');
                      const prod = products.find(p => p.id === pId);
                      const unit = prod?.serialNumbers?.find(u => 
                        u.serialNumber?.toLowerCase() === sNo.toLowerCase() || 
                        u.id?.toLowerCase() === sNo.toLowerCase() || 
                        u.mfgNumber?.toLowerCase() === sNo.toLowerCase()
                      );
                      const expectedCustomerId = unit?.customerId;

                      let foundInvoice: Invoice | undefined;
                      for (const inv of invoices) {
                        const item = inv.items.find(i => 
                          i.productId === pId && 
                          i.soldSerials?.some(s => s.toLowerCase().trim() === sNo.toLowerCase().trim())
                        );
                        if (item && (!expectedCustomerId || inv.customerId === expectedCustomerId)) {
                          foundInvoice = inv;
                          break;
                        }
                      }
                      const pDate = manualPurchaseDate;
                      const cName = foundInvoice ? (customers.find(c => c.id === foundInvoice!.customerId)?.name || 'Detected Customer') : '';
                      const displayCustomerName = manualCustomer || cName;
                      const isCustomerDetected = !!displayCustomerName;

                      // Rule Calculation
                      const pDateObj = new Date(pDate);
                      const rDateObj = new Date(replacementDate);
                      const sameMonth = (pDateObj.getFullYear() === rDateObj.getFullYear()) && (pDateObj.getMonth() === rDateObj.getMonth());

                      return (
                        <>
                          <div className="space-y-1">
                            <label className="text-xs font-semibold text-slate-500">Detected Customer</label>
                            {isCustomerDetected ? (
                              <div className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-slate-700 text-xs font-bold">
                                {displayCustomerName}
                              </div>
                            ) : (
                              <input
                                type="text"
                                placeholder="Enter Customer Name"
                                value={manualCustomer}
                                onChange={(e) => setManualCustomer(e.target.value)}
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-indigo-500 focus:bg-white"
                              />
                            )}
                          </div>

                          <div className="space-y-1">
                            <label className="text-xs font-semibold text-slate-500">Original Purchase Date</label>
                            <input
                              type="date"
                              value={manualPurchaseDate}
                              onChange={(e) => setManualPurchaseDate(e.target.value)}
                              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs font-mono outline-none focus:border-indigo-500 focus:bg-white font-semibold"
                            />
                          </div>
                        </>
                      );
                    })()}
                  </>
                ) : (
                  <>
                    {/* Manual Entry fields */}
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-500">Select Registered Product Type</label>
                      <select
                        value={manualProduct}
                        onChange={(e) => {
                          const val = e.target.value;
                          setManualProduct(val);
                          setSelectedNewSerial('');
                          const matched = products.find(p => p.name.toLowerCase() === val.toLowerCase());
                          if (matched) {
                            setCustomReplacementProductId(matched.id);
                          } else {
                            setCustomReplacementProductId('');
                          }
                        }}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-indigo-500 focus:bg-white"
                      >
                        <option value="">-- Choose Product Line --</option>
                        {products.map(p => (
                          <option key={p.id} value={p.name}>{p.name}</option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-500">Customer Name</label>
                      <input
                        type="text"
                        placeholder="e.g., Harishbhai Patel"
                        value={manualCustomer}
                        onChange={(e) => setManualCustomer(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-indigo-500 focus:bg-white"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-500">Faulty Unit Serial Number</label>
                      <input
                        type="text"
                        placeholder="e.g., M2K 26 JULY 1"
                        value={manualFaultySerial}
                        onChange={(e) => setManualFaultySerial(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs font-mono outline-none focus:border-indigo-500 focus:bg-white"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-500">Faulty Mfg Number (Optional)</label>
                      <input
                        type="text"
                        placeholder="e.g., BFOGOA"
                        value={manualFaultyMfg}
                        onChange={(e) => setManualFaultyMfg(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs font-mono outline-none focus:border-indigo-500 focus:bg-white"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-500">Original Purchase Date</label>
                      <input
                        type="date"
                        value={manualPurchaseDate}
                        onChange={(e) => setManualPurchaseDate(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs font-mono outline-none focus:border-indigo-500 focus:bg-white"
                      />
                    </div>
                  </>
                )}

                {/* Replacement Date */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500">Replacement Date</label>
                  <input
                    type="date"
                    required
                    value={replacementDate}
                    onChange={(e) => setReplacementDate(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs font-mono font-bold outline-none focus:border-indigo-500 focus:bg-white text-indigo-700"
                  />
                </div>

                {/* Product to Issue as Replacement (Model Swap / Upgrade Option) */}
                {(selectedFaultySerial || manualProduct) && (
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                      <span>✨ Issue Replacement Product (Model Swap / Upgrade):</span>
                    </label>
                    <select
                      value={customReplacementProductId}
                      onChange={(e) => {
                        setCustomReplacementProductId(e.target.value);
                        setSelectedNewSerial('');
                      }}
                      className="w-full bg-indigo-50/60 border border-indigo-200 rounded-xl px-3 py-2 text-indigo-700 text-xs font-semibold outline-none focus:border-indigo-500 focus:bg-white"
                    >
                      {(() => {
                        const faultyProdId = !isManualEntry 
                          ? selectedFaultySerial.split('|')[0] 
                          : products.find(p => p.name.toLowerCase() === manualProduct.toLowerCase())?.id;

                        return products.map(p => {
                          const isOriginal = p.id === faultyProdId;
                          const availableCount = p.serialNumbers?.filter(u => u.status === 'Available').length || 0;
                          return (
                            <option key={p.id} value={p.id}>
                              {p.name} {isOriginal ? ' (Original Model)' : ' (Swap / Upgrade)'} - ({availableCount} Available)
                            </option>
                          );
                        });
                      })()}
                    </select>
                  </div>
                )}

                {/* Select New Unit from Stock */}
                {(selectedFaultySerial || manualProduct) && (
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-500">Select New Unit from Stock (Available)</label>
                    <select
                      value={selectedNewSerial}
                      onChange={(e) => setSelectedNewSerial(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs font-mono outline-none focus:border-indigo-500 focus:bg-white font-semibold"
                    >
                      <option value="">-- Choose New Serial --</option>
                      {(() => {
                        const targetProdId = customReplacementProductId;
                        if (!targetProdId) return null;
                        const prod = products.find(p => p.id === targetProdId);
                        if (!prod) return null;

                        const availableSerials = prod.serialNumbers?.filter(u => u.status === 'Available') || [];
                        const isELCB = prod.category?.toLowerCase().includes('elcb') || false;
                        const isBattery = prod.category?.toLowerCase().includes('battery') || prod.category?.toLowerCase().includes('tubular') || prod.category?.toLowerCase().includes('led') || false;
                        return availableSerials.map(u => (
                          <option key={u.serialNumber} value={`${prod.id}|${u.serialNumber}`}>
                            {u.serialNumber} {!isELCB && !isBattery && `(Mfg: ${u.mfgNumber || 'N/A'})`}
                          </option>
                        ));
                      })()}
                    </select>
                  </div>
                )}

                {/* Product Pricing Inputs (Manual adjustments on Model Swap/Upgrade) */}
                {(selectedFaultySerial || manualProduct) && (
                  <>
                    <div className="space-y-1 bg-amber-50/40 p-2.5 rounded-xl border border-amber-500/10">
                      <label className="text-xs font-bold text-amber-800 block flex items-center gap-1">
                        <span>ઓરિજિનલ ભાવ (Original Price) (₹)</span>
                        <span className="text-[9px] text-amber-600 font-normal">(Invoice or Default)</span>
                      </label>
                      <input
                        type="number"
                        min="0"
                        placeholder="e.g. 15000"
                        value={originalPrice}
                        disabled={isWarrantyExpired}
                        onChange={(e) => setOriginalPrice(e.target.value === '' ? '' : Number(e.target.value))}
                        className={`w-full border rounded-xl px-3 py-2 text-xs font-mono outline-none font-bold ${
                          isWarrantyExpired
                            ? 'bg-rose-50/60 border-rose-200 text-slate-700 cursor-not-allowed line-through decoration-rose-400'
                            : 'bg-white border-amber-200 focus:border-amber-500 text-slate-800'
                        }`}
                      />
                      {isWarrantyExpired && (
                        <span className="text-[10px] font-bold text-rose-600 block mt-1">
                          ⚠️ વોરંટી પૂરી: Trade-in Credit = ₹0 (ગ્રાહકે પુરી કિંમત ચૂકવવી પડશે)
                        </span>
                      )}
                    </div>
 
                    <div className="space-y-1 bg-blue-50/40 p-2.5 rounded-xl border border-blue-500/10">
                      <label className="text-xs font-bold text-blue-800 block flex items-center gap-1">
                        <span>નવા પ્રોડક્ટ નો ભાવ (New Price) (₹)</span>
                        <span className="text-[9px] text-blue-600 font-normal">(Manual adjustment)</span>
                      </label>
                      <input
                        type="number"
                        min="0"
                        placeholder="e.g. 18050"
                        value={replacementPrice}
                        onChange={(e) => setReplacementPrice(e.target.value === '' ? '' : Number(e.target.value))}
                        className="w-full bg-white border border-blue-200 rounded-xl px-3 py-2 text-slate-800 text-xs font-mono outline-none focus:border-blue-500 font-bold"
                      />
                    </div>
 
                    <div className="space-y-1 bg-indigo-50/40 p-2.5 rounded-xl border border-indigo-500/10 flex flex-col justify-center">
                      <label className="text-xs font-bold text-indigo-800 block">
                        {(() => {
                          const orig = isWarrantyExpired ? 0 : (Number(originalPrice) || 0);
                          const repl = Number(replacementPrice) || 0;
                          const diff = repl - orig;
                          if (isWarrantyExpired) {
                            return 'કુલ લેવાના થતા પૈસા (Total Amount)';
                          } else if (diff < 0) {
                            return 'એક્સ્ટ્રા દેવાના થતા પૈસા (Refund)';
                          } else {
                            return 'એક્સ્ટ્રા લેવાના થતા પૈસા (Balance)';
                          }
                        })()}
                      </label>
                      <div className="text-xs font-extrabold mt-1">
                        {(() => {
                          const orig = isWarrantyExpired ? 0 : (Number(originalPrice) || 0);
                          const repl = Number(replacementPrice) || 0;
                          const diff = repl - orig;
                          if (diff > 0) {
                            return (
                              <div className="space-y-2">
                                <span className="text-rose-600 font-black block">
                                  {isWarrantyExpired ? `💸 Total to pay: ₹${diff}` : `💸 Extra to pay: ₹${diff}`}
                                </span>
                                <div className="flex items-center gap-2 mt-1 bg-white p-1 rounded-lg border border-rose-200/60 max-w-[210px]">
                                  <button
                                    type="button"
                                    onClick={() => setExtraPaymentStatus('Received')}
                                    className={`flex-1 text-[10px] font-bold py-1 px-2 rounded-md transition-all ${
                                      extraPaymentStatus === 'Received'
                                        ? 'bg-emerald-600 text-white shadow-sm'
                                        : 'bg-transparent text-slate-500 hover:text-slate-800'
                                    }`}
                                  >
                                    મળી ગયું (Received)
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setExtraPaymentStatus('Pending')}
                                    className={`flex-1 text-[10px] font-bold py-1 px-2 rounded-md transition-all ${
                                      extraPaymentStatus === 'Pending'
                                        ? 'bg-amber-500 text-white shadow-sm'
                                        : 'bg-transparent text-slate-500 hover:text-slate-800'
                                    }`}
                                  >
                                    બાકી (Pending)
                                  </button>
                                </div>
                              </div>
                            );
                          } else if (diff < 0) {
                            return (
                              <div className="space-y-2">
                                <span className="text-emerald-600 font-black block">
                                  💰 Refund/Credit: ₹{Math.abs(diff)}
                                </span>
                                <div className="flex items-center gap-2 mt-1 bg-white p-1 rounded-lg border border-emerald-200/60 max-w-[210px]">
                                  <button
                                    type="button"
                                    onClick={() => setRefundStatus('Completed')}
                                    className={`flex-1 text-[10px] font-bold py-1 px-2 rounded-md transition-all ${
                                      refundStatus === 'Completed'
                                        ? 'bg-emerald-600 text-white shadow-sm'
                                        : 'bg-transparent text-slate-500 hover:text-slate-800'
                                    }`}
                                  >
                                    ચૂકવાઈ ગયું (Completed)
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setRefundStatus('Pending')}
                                    className={`flex-1 text-[10px] font-bold py-1 px-2 rounded-md transition-all ${
                                      refundStatus === 'Pending'
                                        ? 'bg-amber-500 text-white shadow-sm'
                                        : 'bg-transparent text-slate-500 hover:text-slate-800'
                                    }`}
                                  >
                                    બાકી (Pending)
                                  </button>
                                </div>
                              </div>
                            );
                          } else {
                            return <span className="text-slate-600 font-black">✅ Perfect Swap (₹0 extra)</span>;
                          }
                        })()}
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Live Rule Preview Indicator */}
              {(selectedFaultySerial || manualProduct) && replacementDate && (
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-left">
                  <span className="text-xs font-bold text-slate-700 block">⚡ Live Replacement Rule Simulator:</span>
                  {/* Warranty Badge Indicator */}
                  {isWarrantyExpired ? (
                    <div className="p-3 bg-rose-50 text-rose-800 border border-rose-100 rounded-lg space-y-1 text-xs">
                      <div className="flex items-center gap-1.5 font-bold">
                        <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                        Warranty Status: Expired (મુદત પૂરી થઈ ગઈ છે)
                      </div>
                      <p className="text-[11px] text-rose-600 font-medium">
                        The faulty product has exceeded its <strong>{warrantyPeriod}</strong> warranty period. Same-price replacement is NOT allowed. Trade-in value is ₹0, and the customer must pay the full price for the new unit.
                      </p>
                    </div>
                  ) : (
                    <div className="p-3 bg-emerald-50 text-emerald-800 border border-emerald-100 rounded-lg space-y-1 text-xs">
                      <div className="flex items-center gap-1.5 font-bold">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        Warranty Status: Active (ચાલુ વોરંટી)
                      </div>
                      <p className="text-[11px] text-emerald-600 font-medium">
                        The faulty product is within its <strong>{warrantyPeriod}</strong> warranty period. Same-price replacement (Perfect Swap) or upgrade at difference is permitted.
                      </p>
                    </div>
                  )}
                  {(() => {
                    let pDateStr = manualPurchaseDate;
                    let pId = '';
                    if (!isManualEntry) {
                      const [parsedId, sNo] = selectedFaultySerial.split('|');
                      pId = parsedId;
                    } else {
                      const fProd = products.find(p => p.name.toLowerCase() === manualProduct.toLowerCase());
                      if (fProd) pId = fProd.id;
                    }

                    const prodOfRepl = products.find(p => p.id === pId);
                    const catLower = (prodOfRepl?.category || '').toLowerCase();
                    const isELCB = catLower.includes('elcb');
                    const isBattery = catLower.includes('battery') || catLower.includes('tubular') || catLower.includes('led');
                    const mentionMfg = !isELCB && !isBattery;

                    const pDateObj = new Date(pDateStr);
                    const rDateObj = new Date(replacementDate);
                    const isSameMonth = (pDateObj.getFullYear() === rDateObj.getFullYear()) && (pDateObj.getMonth() === rDateObj.getMonth());

                    if (isSameMonth) {
                      return (
                        <div className="p-3 bg-emerald-50 text-emerald-800 border border-emerald-100 rounded-lg space-y-1 text-xs">
                          <div className="flex items-center gap-1.5 font-bold">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                            Same-Month Rule (Purchase: {pDateStr} | Replacement: {replacementDate})
                          </div>
                          <p className="text-[11px] text-emerald-600 font-medium">
                            The faulty product is replaced in the <strong>same calendar month</strong> as purchased.
                            As per company guidelines: Serial Number {mentionMfg ? "and Mfg Number" : ""} of the faulty unit will remain unchanged in our files.
                            The old unit will simply go into Repair inventory. When fixed, it returns back to available stock.
                          </p>
                        </div>
                      );
                    } else {
                      return (
                        <div className="p-3 bg-amber-50 text-amber-800 border border-amber-100 rounded-lg space-y-1 text-xs">
                          <div className="flex items-center gap-1.5 font-bold">
                            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                            Cross-Month Rule (Purchase: {pDateStr} | Replacement: {replacementDate})
                          </div>
                          <p className="text-[11px] text-amber-600 font-medium">
                            This replacement occurs in a <strong>subsequent month</strong>.
                            The old faulty unit will move to Repair stock and be tagged as <strong className="text-amber-700 uppercase">Expired</strong>.
                            When the old faulty unit is fixed & repaired, its Serial Number {mentionMfg ? "and Mfg Number" : ""} will be changed to brand new identifiers before returning to stock!
                          </p>
                        </div>
                      );
                    }
                  })()}
                </div>
              )}

              {/* Action buttons */}
              <div className="flex gap-2 justify-end pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowReplacementForm(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-500 hover:bg-slate-50 rounded-xl transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl shadow-md shadow-indigo-600/10 transition-all"
                >
                  Confirm & Process Replacement
                </button>
              </div>
            </form>
          );
        })()}

          {/* Replacements Logs Table */}
          <div className="bg-white border border-slate-100/90 rounded-2xl overflow-hidden shadow-[0_8px_30px_rgb(241,243,255,0.7)]">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70 text-[10px] text-slate-500 font-extrabold uppercase tracking-wider select-none">
                      <th className="px-5 py-4">Customer & Product</th>
                      <th className="px-5 py-4">Faulty Unit (Old)</th>
                      <th className="px-5 py-4">Replacement Unit (New)</th>
                      <th className="px-5 py-4">Timestamps</th>
                      <th className="px-5 py-4 text-center">Rule Category</th>
                      <th className="px-5 py-4 text-center">Status</th>
                      <th className="px-5 py-4 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                    {replacements.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-12 text-center text-slate-450 font-medium">
                          No product replacements logged in the database yet.
                        </td>
                      </tr>
                    ) : (
                      replacements.map((repl) => {
                        const prodOfRepl = products.find(p => p.id === repl.productId);
                        const catLower = (prodOfRepl?.category || '').toLowerCase();
                        const isELCB = catLower.includes('elcb');
                        const isBattery = catLower.includes('battery') || catLower.includes('tubular') || catLower.includes('led');

                        const newProdOfRepl = products.find(p => p.id === (repl.newProductId || repl.productId));
                        const newCatLower = (newProdOfRepl?.category || '').toLowerCase();
                        const isNewELCB = newCatLower.includes('elcb');
                        const isNewBattery = newCatLower.includes('battery') || newCatLower.includes('tubular') || newCatLower.includes('led');

                        return (
                          <tr key={repl.id} className="hover:bg-slate-50/40 border-b border-slate-100 transition-colors group">
                            {/* Customer & Product */}
                            <td className="px-5 py-4">
                              <div className="font-bold text-slate-800">{repl.customerName}</div>
                              <div className="text-[10px] text-indigo-650 font-bold mt-0.5">{repl.productName}</div>
                              {repl.newProductName && repl.newProductName !== repl.productName && (
                                <div className="text-[9px] text-slate-450 mt-1">Swapped/Upgraded to: <span className="font-extrabold text-indigo-500">{repl.newProductName}</span></div>
                              )}
                              {/* Financial Details */}
                              <div className="mt-2.5 flex flex-wrap gap-1.5 items-center">
                                {repl.originalPrice !== undefined && repl.originalPrice > 0 ? (
                                  <span className="text-[9px] bg-slate-550 text-slate-600 border border-slate-200 px-2 py-0.5 rounded-lg font-mono font-bold" title="Original Purchase Price">
                                    ઓરિજિનલ: ₹{repl.originalPrice}
                                  </span>
                                ) : null}
                                {repl.replacementPrice !== undefined && repl.replacementPrice > 0 ? (
                                  <span className="text-[9px] bg-blue-50 text-blue-700 border border-blue-100 px-2 py-0.5 rounded-lg font-mono font-bold" title="New Replacement Price">
                                    નવો ભાવ: ₹{repl.replacementPrice}
                                  </span>
                                ) : null}
                                {repl.priceDifference !== undefined ? (
                                  repl.priceDifference > 0 ? (
                                    <div className="flex flex-col gap-1 mt-1 items-start">
                                      {(() => {
                                        const isPaid = repl.extraPaymentStatus === 'Received';
                                        const labelText = repl.isExpiredWarranty
                                          ? (isPaid ? `કુલ મળેલ (Total Collected): ₹${repl.replacementPrice}` : `કુલ લેવાના (Total to Collect): ₹${repl.replacementPrice}`)
                                          : (isPaid ? `વધારાના મળેલ: +₹${repl.priceDifference}` : `વધારાના લેવાના: +₹${repl.priceDifference}`);
                                        const badgeClass = isPaid
                                          ? "text-[9px] bg-emerald-50 text-emerald-700 border border-emerald-100/70 px-2 py-0.5 rounded-lg font-extrabold"
                                          : "text-[9px] bg-rose-50/80 text-rose-700 border border-rose-100/70 px-2 py-0.5 rounded-lg font-extrabold";
                                        
                                        return (
                                          <span className={badgeClass} title={isPaid ? "Payment Received" : "Payment Pending"}>
                                            {labelText}
                                          </span>
                                        );
                                      })()}
                                      <button
                                        type="button"
                                        disabled={repl.extraPaymentStatus === 'Received'}
                                        onClick={() => {
                                          const currentStatus = repl.extraPaymentStatus || 'Pending';
                                          const nextStatus: 'Pending' | 'Received' = currentStatus === 'Received' ? 'Pending' : 'Received';
                                          const updatedReplacements = replacements.map(r => 
                                            r.id === repl.id ? { ...r, extraPaymentStatus: nextStatus } : r
                                          );
                                          onUpdateReplacements(updatedReplacements);
                                        }}
                                        className={`text-[9.5px] font-black px-2 py-0.5 rounded-lg border transition-all ${
                                          repl.extraPaymentStatus === 'Received'
                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-250 cursor-not-allowed opacity-90'
                                            : 'bg-amber-50 text-amber-700 border-amber-250 hover:bg-amber-100 animate-pulse cursor-pointer'
                                        }`}
                                        title={repl.extraPaymentStatus === 'Received' ? "Payment Locked (Completed)" : "Mark as Received"}
                                      >
                                        {repl.extraPaymentStatus === 'Received' ? '✓ મળી ગયું' : '✗ બાકી (Pending)'}
                                      </button>
                                    </div>
                                  ) : repl.priceDifference < 0 ? (
                                    <div className="flex flex-col gap-1 mt-1 items-start">
                                      <span className="text-[9px] bg-emerald-50 text-emerald-700 border border-emerald-100 px-2 py-0.5 rounded-lg font-extrabold" title="Refund / Credit Amount">
                                        પરત આપવાના: -₹{Math.abs(repl.priceDifference)}
                                      </span>
                                      <button
                                        type="button"
                                        disabled={repl.refundStatus === 'Completed'}
                                        onClick={() => {
                                          const currentStatus = repl.refundStatus || 'Pending';
                                          const nextStatus: 'Pending' | 'Completed' = currentStatus === 'Completed' ? 'Pending' : 'Completed';
                                          const updatedReplacements = replacements.map(r => 
                                            r.id === repl.id ? { ...r, refundStatus: nextStatus } : r
                                          );
                                          onUpdateReplacements(updatedReplacements);
                                        }}
                                        className={`text-[9.5px] font-black px-2 py-0.5 rounded-lg border transition-all ${
                                          repl.refundStatus === 'Completed'
                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-250 cursor-not-allowed opacity-90'
                                            : 'bg-amber-50 text-amber-700 border-amber-250 hover:bg-amber-100 animate-pulse cursor-pointer'
                                        }`}
                                        title={repl.refundStatus === 'Completed' ? "Refund Locked (Completed)" : "Mark as Paid"}
                                      >
                                        {repl.refundStatus === 'Completed' ? '✓ ચૂકવાઈ ગયું' : '✗ બાકી (Pending)'}
                                      </button>
                                    </div>
                                  ) : (
                                    <span className="text-[9px] bg-slate-50 text-slate-400 border border-slate-200 px-2 py-0.5 rounded-lg font-bold italic" title="No Price Difference">
                                      Same Price
                                    </span>
                                  )
                                ) : null}
                              </div>
                            </td>

                            {/* Faulty Unit */}
                            <td className="px-5 py-4">
                              <div className="font-mono text-[11px] font-black text-rose-600">{repl.faultySerialNumber}</div>
                              {repl.faultyMfgNumber && !isELCB && !isBattery && (
                                <div className="text-[9px] text-slate-400 font-mono font-bold mt-0.5">Mfg: {repl.faultyMfgNumber}</div>
                              )}
                              {repl.recycledSerialNumber && repl.recycledSerialNumber !== repl.faultySerialNumber && (
                                repl.isExpiredWarranty ? (
                                  <div className="mt-2.5 p-2 bg-teal-50/70 border border-teal-150 rounded-xl text-[9px] text-teal-850 leading-tight max-w-[185px]">
                                    <span className="font-extrabold uppercase text-[7.5px] text-teal-650 tracking-wider block mb-0.5">♻ Recycled to Stock:</span>
                                    <span className="font-mono font-black text-teal-900 block">S/N: {repl.recycledSerialNumber}</span>
                                    {repl.recycledMfgNumber && !isBattery && !isELCB && (
                                      <span className="font-mono text-slate-500 block text-[8px] mt-0.5">Mfg: {repl.recycledMfgNumber}</span>
                                    )}
                                  </div>
                                ) : (
                                  <div className="mt-2.5 p-2 bg-blue-50/75 border border-blue-150 rounded-xl text-[9px] text-blue-850 leading-tight max-w-[185px]">
                                    <span className="font-extrabold uppercase text-[7.5px] text-blue-650 tracking-wider block mb-0.5">🛠 Repaired & Restored:</span>
                                    <span className="font-mono font-black text-blue-900 block">S/N: {repl.recycledSerialNumber}</span>
                                    {repl.recycledMfgNumber && !isBattery && !isELCB && (
                                      <span className="font-mono text-slate-500 block text-[8px] mt-0.5">Mfg: {repl.recycledMfgNumber}</span>
                                    )}
                                  </div>
                                )
                              )}
                              {prodOfRepl && (
                                <div className="text-[8.5px] text-slate-500 font-semibold mt-2 space-y-0.5 border-t border-slate-100 pt-1.5 text-left max-w-[200px]">
                                  <div className="font-bold text-slate-700 truncate">{prodOfRepl.name}</div>
                                  <div>{isSupplierCategory(prodOfRepl.category) ? 'Supplier: ' : 'Brand: '}<span className="text-slate-800 font-bold">{prodOfRepl.brand}</span></div>
                                  {prodOfRepl.model && <div>{prodOfRepl.category === 'LED' ? 'Watts' : 'Model'}: <span className="text-slate-850 font-bold">{prodOfRepl.model}</span></div>}
                                  {prodOfRepl.inverterType && (
                                    <div>
                                      {prodOfRepl.category?.toLowerCase().includes('inverter') ? 'Type' : 'Type'}: <span className="text-violet-600 font-bold">{prodOfRepl.inverterType}</span>
                                    </div>
                                  )}
                                  {prodOfRepl.batteryAh && <div>Batt Ah: <span className="text-blue-600 font-bold">{prodOfRepl.batteryAh}</span></div>}
                                  {prodOfRepl.inputVoltage && <div>Input: <span className="text-emerald-605 font-bold">{prodOfRepl.inputVoltage}</span></div>}
                                  {prodOfRepl.outputVoltage && <div>Output: <span className="text-amber-605 font-bold">{prodOfRepl.outputVoltage}</span></div>}
                                  {prodOfRepl.upsPhase && <div>Phase: <span className="text-teal-605 font-bold">{prodOfRepl.upsPhase}</span></div>}
                                  {prodOfRepl.upsKva && <div>KVA: <span className="text-indigo-650 font-bold">{prodOfRepl.upsKva}</span></div>}
                                </div>
                              )}
                            </td>

                            {/* Replacement Unit */}
                            <td className="px-5 py-4">
                              <div className="font-mono text-[11px] font-black text-emerald-600">{repl.newSerialNumber}</div>
                              {repl.newMfgNumber && !isNewELCB && !isNewBattery && (
                                <div className="text-[9px] text-slate-400 font-mono font-bold mt-0.5">Mfg: {repl.newMfgNumber}</div>
                              )}
                              {newProdOfRepl && (
                                <div className="text-[8.5px] text-slate-500 font-semibold mt-2 space-y-0.5 border-t border-slate-100 pt-1.5 text-left max-w-[200px]">
                                  <div className="font-bold text-slate-700 truncate">{newProdOfRepl.name}</div>
                                  <div>{isSupplierCategory(newProdOfRepl.category) ? 'Supplier: ' : 'Brand: '}<span className="text-slate-800 font-bold">{newProdOfRepl.brand}</span></div>
                                  {newProdOfRepl.model && <div>{newProdOfRepl.category === 'LED' ? 'Watts' : 'Model'}: <span className="text-slate-855 font-bold">{newProdOfRepl.model}</span></div>}
                                  {newProdOfRepl.inverterType && (
                                    <div>
                                      {newProdOfRepl.category?.toLowerCase().includes('inverter') ? 'Type' : 'Type'}: <span className="text-violet-600 font-bold">{newProdOfRepl.inverterType}</span>
                                    </div>
                                  )}
                                  {newProdOfRepl.batteryAh && <div>Batt Ah: <span className="text-blue-600 font-bold">{newProdOfRepl.batteryAh}</span></div>}
                                  {newProdOfRepl.inputVoltage && <div>Input: <span className="text-emerald-605 font-bold">{newProdOfRepl.inputVoltage}</span></div>}
                                  {newProdOfRepl.outputVoltage && <div>Output: <span className="text-amber-605 font-bold">{newProdOfRepl.outputVoltage}</span></div>}
                                  {newProdOfRepl.upsPhase && <div>Phase: <span className="text-teal-605 font-bold">{newProdOfRepl.upsPhase}</span></div>}
                                  {newProdOfRepl.upsKva && <div>KVA: <span className="text-indigo-650 font-bold">{newProdOfRepl.upsKva}</span></div>}
                                </div>
                              )}
                            </td>

                            {/* Timestamps */}
                            <td className="px-5 py-4">
                              <div className="text-[10px] text-slate-500">
                                <span>Purchased:</span>
                                <input
                                  type="date"
                                  value={repl.purchaseDate}
                                  onChange={(e) => {
                                    const newPurchaseDate = e.target.value;
                                    if (!newPurchaseDate) return;
                                    const prod = products.find(p => p.id === repl.productId);
                                    const wStatus = getWarrantyStatus(newPurchaseDate, prod?.warranty, repl.replacementDate);
                                    const isExpired = wStatus.status === 'Expired';
                                    const pDateObj = new Date(newPurchaseDate);
                                    const rDateObj = new Date(repl.replacementDate);
                                    const isSameMonth = (pDateObj.getFullYear() === rDateObj.getFullYear()) && (pDateObj.getMonth() === rDateObj.getMonth());
                                    // Update replacement record
                                    const updatedReplacements = replacements.map(r =>
                                      r.id === repl.id
                                        ? { ...r, purchaseDate: newPurchaseDate, isExpiredWarranty: isExpired, isSameMonth }
                                        : r
                                    );
                                    onUpdateReplacements(updatedReplacements);
                                    // Also update matching invoice's isExpiredWarranty
                                    const matchingInv = invoices.find(inv =>
                                      (inv as any).isReplacement &&
                                      ((inv as any).replacedSerialNumber === repl.faultySerialNumber ||
                                       (inv as any).newSerialNumber === repl.newSerialNumber)
                                    );
                                    if (matchingInv && onUpdateInvoices) {
                                      const updatedInvoices = invoices.map(inv =>
                                        inv.id === matchingInv.id
                                          ? { ...inv, isExpiredWarranty: isExpired }
                                          : inv
                                      );
                                      onUpdateInvoices(updatedInvoices);
                                    }
                                  }}
                                  className="ml-1 font-mono text-[10px] font-bold text-slate-700 bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-300 rounded px-1.5 py-0.5 cursor-pointer transition-colors focus:ring-2 focus:ring-blue-400 focus:border-blue-400 focus:bg-white w-[110px]"
                                  title="Click to edit purchase date (વેચાણ તારીખ બદલો)"
                                />
                              </div>
                              <div className="text-[10px] text-slate-500 mt-1">
                                Replaced: <strong className="font-mono text-indigo-700">{repl.replacementDate}</strong>
                              </div>
                            </td>

                            {/* Rule Category */}
                            <td className="px-5 py-4 text-center">
                              {repl.isSameMonth ? (
                                <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-100/70 rounded-lg text-[9px] font-extrabold uppercase">
                                  Same Month
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 bg-amber-50 text-amber-700 border border-amber-100/70 rounded-lg text-[9px] font-extrabold uppercase">
                                  Cross-Month
                                </span>
                              )}
                            </td>

                            {/* Status */}
                            <td className="px-5 py-4 text-center">
                              {repl.status === 'In Repair' ? (
                                <span className="px-2 py-0.5 bg-rose-50 text-rose-700 border border-rose-100/70 rounded-lg text-[9px] font-extrabold uppercase animate-pulse">
                                  In Repair
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 bg-emerald-50 text-emerald-750 border border-emerald-150 rounded-lg text-[9px] font-extrabold uppercase inline-flex items-center gap-1">
                                  <Check className="w-2.5 h-2.5 stroke-[3]" /> Fixed
                                </span>
                              )}
                            </td>

                            {/* Actions */}
                            <td className="px-5 py-4 text-center">
                              <div className="flex items-center justify-center gap-1.5">
                                {repl.status === 'In Repair' ? (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenRepairModal(repl.id)}
                                    className="px-2.5 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-[10px] font-extrabold shadow-sm shadow-amber-550/15 transition-all flex items-center gap-1 cursor-pointer"
                                  >
                                    <span>🔧 Repair</span>
                                  </button>
                                ) : (
                                  <span className="text-[10.5px] text-slate-400 font-mono italic">
                                    Closed ({repl.fixedDate})
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (window.confirm(`Are you sure you want to permanently delete replacement log for customer "${repl.customerName}"?`)) {
                                      if (onDeleteReplacement) onDeleteReplacement(repl.id);
                                    }
                                  }}
                                  className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-100 rounded-xl transition-all cursor-pointer"
                                  title="Delete Replacement Record"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Repair Confirmation / New Serial Indexing Modal */}
      {showFixModal && (
        <div className="fixed inset-0 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200" id="fix-repair-modal">
          <div className="bg-white rounded-2xl max-w-md w-full border border-slate-200 shadow-2xl p-6 text-left space-y-4 animate-in zoom-in-95 duration-200">
            <h4 className="font-bold text-sm text-slate-800 flex items-center gap-1.5 border-b border-slate-100 pb-2">
              <span>🛠️ Complete Unit Repair & Return to Stock</span>
            </h4>

            {(() => {
              const r = replacements.find(item => item.id === showFixModal);
              if (!r) return null;
              
              const prodOfRepl = products.find(p => p.id === r.productId);
              const catLower = (prodOfRepl?.category || '').toLowerCase();
              const isELCB = catLower.includes('elcb');
              const isBattery = catLower.includes('battery') || catLower.includes('tubular') || catLower.includes('led');
              const showMfg = r.faultyMfgNumber && !isELCB && !isBattery;

              if (r.isSameMonth) {
                return (
                  <p className="text-xs text-slate-600 leading-relaxed">
                    This unit was replaced in the <strong>same calendar month</strong> as its original purchase.
                    Therefore, the original Serial Number (<strong className="font-mono text-slate-800">{r.faultySerialNumber}</strong>)
                    {showMfg ? (
                      <> and Mfg Number (<strong className="font-mono text-slate-800">{r.faultyMfgNumber}</strong>)</>
                    ) : null} are preserved.
                    Confirming this action will return this unit back into your warehouse inventory as an <strong>Available</strong> stock item.
                  </p>
                );
              } else {
                return (
                  <div className="space-y-3">
                    <p className="text-xs text-slate-600 leading-relaxed">
                      This is a <strong>cross-month</strong> replacement. As the unit is fixed, it is registered back as a brand-new available stock asset.
                      Therefore, new sequential identifiers are generated for it:
                    </p>
                    <div className="p-3 bg-indigo-50 border border-indigo-100 rounded-xl space-y-1.5">
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-slate-500 font-medium">New Serial Number:</span>
                        <strong className="font-mono text-indigo-700">{regeneratedSerial}</strong>
                      </div>
                      {!isELCB && !isBattery && (
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-slate-500 font-medium">New Mfg Number:</span>
                          <strong className="font-mono text-indigo-700">{regeneratedMfg}</strong>
                        </div>
                      )}
                    </div>
                    <p className="text-[10px] text-slate-400 italic">
                      The original serial {r.faultySerialNumber} will be marked as Expired/Inactive in the archives.
                    </p>
                  </div>
                );
              }
            })()}

            {(() => {
              const r = replacements.find(item => item.id === showFixModal);
              if (r && r.isExpiredWarranty) {
                return (
                  <div className="space-y-2 p-3 bg-amber-50/45 border border-amber-100/70 rounded-xl">
                    <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider block">
                      Out of Warranty Repair Options (વોરંટી બહારની રીપેર પસંદગી):
                    </span>
                    <div className="space-y-2 mt-1.5">
                      <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="radio"
                          name="repairOption"
                          value="recycle"
                          checked={repairOption === 'recycle'}
                          onChange={() => setRepairOption('recycle')}
                          className="mt-0.5 text-amber-600 focus:ring-amber-500/20"
                        />
                        <div>
                          <strong className="block text-slate-900 font-bold">Recycled & Added to Stock</strong>
                          <span className="text-[10px] text-slate-500 block leading-tight">Unit is repaired/recycled and added back as available stock in inventory.</span>
                        </div>
                      </label>
                      <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="radio"
                          name="repairOption"
                          value="none"
                          checked={repairOption === 'none'}
                          onChange={() => setRepairOption('none')}
                          className="mt-0.5 text-amber-600 focus:ring-amber-500/20"
                        />
                        <div>
                          <strong className="block text-slate-900 font-bold">Do Not Add to Stock (Expired Only)</strong>
                          <span className="text-[10px] text-slate-500 block leading-tight">No unit is added to active stock. Faulty unit remains marked as Expired/Inactive.</span>
                        </div>
                      </label>
                    </div>
                  </div>
                );
              }
              return null;
            })()}

            {(() => {
              const r = replacements.find(item => item.id === showFixModal);
              if (!r) return null;
              
              const prodOfRepl = products.find(p => p.id === r.productId);
              if (!prodOfRepl) return null;
              
              const catLower = prodOfRepl.category?.toLowerCase() || '';
              const isELCB = catLower.includes('elcb');
              const isBattery = catLower.includes('battery') || catLower.includes('tubular') || catLower.includes('led');
              const showMfg = r.faultyMfgNumber && !isELCB && !isBattery;

              return (
                <div className="bg-rose-50/40 border border-rose-100 rounded-xl p-3.5 space-y-2 mt-2">
                  <div className="text-[10px] uppercase font-black text-rose-800 tracking-wider flex items-center gap-1">
                    <span>⚠️ Original Faulty Product Information:</span>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-3 text-xs text-slate-600 border-b border-rose-100/40 pb-2">
                    <div>
                      <span className="block text-[9px] font-semibold text-slate-400 uppercase">Faulty Serial No:</span>
                      <strong className="font-mono text-rose-700 text-[11px]">{r.faultySerialNumber}</strong>
                    </div>
                    {showMfg && (
                      <div>
                        <span className="block text-[9px] font-semibold text-slate-400 uppercase">Faulty Mfg No:</span>
                        <strong className="font-mono text-rose-700 text-[11px]">{r.faultyMfgNumber}</strong>
                      </div>
                    )}
                  </div>

                  <div className="text-[10.5px] text-slate-700 space-y-1">
                    <div className="font-extrabold text-slate-900 text-xs">{prodOfRepl.name}</div>
                    
                    <div className="grid grid-cols-2 gap-x-3 gap-y-1 mt-1 text-[10px] text-slate-500 bg-white/60 p-2 rounded-lg border border-rose-100/30">
                      <div>{isSupplierCategory(prodOfRepl.category) ? 'Supplier: ' : 'Brand: '}<strong className="text-slate-700">{prodOfRepl.brand}</strong></div>
                      <div>Category: <strong className="text-slate-700">{prodOfRepl.category}</strong></div>
                      {prodOfRepl.model && <div>{prodOfRepl.category === 'LED' ? 'Watts' : 'Model'}: <strong className="text-slate-700">{prodOfRepl.model}</strong></div>}
                      {prodOfRepl.inverterType && <div>Type: <strong className="text-slate-700">{prodOfRepl.inverterType}</strong></div>}
                      {prodOfRepl.batteryAh && <div>Batt Ah: <strong className="text-slate-700">{prodOfRepl.batteryAh}</strong></div>}
                      {prodOfRepl.inputVoltage && <div>Input: <strong className="text-slate-700">{prodOfRepl.inputVoltage}</strong></div>}
                      {prodOfRepl.outputVoltage && <div>Output: <strong className="text-slate-700">{prodOfRepl.outputVoltage}</strong></div>}
                      {prodOfRepl.upsPhase && <div>Phase: <strong className="text-slate-700">{prodOfRepl.upsPhase}</strong></div>}
                      {prodOfRepl.upsKva && <div>KVA: <strong className="text-slate-700">{prodOfRepl.upsKva}</strong></div>}
                      {prodOfRepl.warranty && <div>Warranty: <strong className="text-slate-700">{prodOfRepl.warranty}</strong></div>}
                    </div>
                  </div>
                </div>
              );
            })()}

            <div className="flex gap-2 justify-end pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowFixModal(null)}
                className="px-3.5 py-1.5 text-xs font-bold text-slate-500 hover:bg-slate-50 rounded-xl"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleConfirmRepair}
                className="px-3.5 py-1.5 text-xs font-bold bg-amber-600 hover:bg-amber-500 text-white rounded-xl shadow-md shadow-amber-600/10"
              >
                Confirm & Return to Stock
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: QR & Barcode Generator Overlay */}
      {activeBarcodeProd && (
        <div className="fixed inset-0 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200" id="qr-barcode-modal">
          <div className="bg-white rounded-2xl max-w-lg w-full border border-slate-200 shadow-2xl overflow-hidden p-6 text-center space-y-5 animate-in zoom-in-95 duration-200">
            <div className="text-left border-b border-slate-100 pb-3 flex justify-between items-start">
              <div>
                <h4 className="font-bold text-sm text-slate-800 truncate max-w-[280px]">{activeBarcodeProd.name}</h4>
                <p className="text-[10px] text-slate-400 font-mono">SKU: {activeBarcodeProd.sku} {activeBarcodeProd.isSerialized && "(Serialized Tracking)"}</p>
              </div>
              <button 
                id="btn-close-codes-modal"
                onClick={() => setActiveBarcodeProd(null)}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold"
              >
                &times;
              </button>
            </div>

            {activeBarcodeProd.isSerialized && activeBarcodeProd.serialNumbers ? (
              // Serialized units directory list
              <div className="space-y-3 text-left">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] text-slate-400 font-semibold tracking-wider uppercase">Unit QR Codes & Serial Numbers Directory</span>
                  <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 font-mono text-[9px] font-bold rounded uppercase">
                    {activeBarcodeProd.category?.toLowerCase().includes('elcb') 
                      ? 'ELCB Mode' 
                      : activeBarcodeProd.category?.toLowerCase().includes('battery')
                        ? 'Battery Mode'
                        : 'Dual Mode'}
                  </span>
                </div>
                <div className="max-h-[340px] overflow-y-auto pr-1 space-y-2.5">
                  {activeBarcodeProd.serialNumbers.map((unit) => {
                    const isELCB = activeBarcodeProd.category?.toLowerCase().includes('elcb') || false;
                    const isBattery = activeBarcodeProd.category?.toLowerCase().includes('battery') || 
                                      activeBarcodeProd.name?.toLowerCase().includes('battery') ||
                                      activeBarcodeProd.category?.toLowerCase().includes('led') || 
                                      activeBarcodeProd.name?.toLowerCase().includes('led') || false;
                    return (
                      <div key={unit.serialNumber} className="p-3 bg-slate-50/50 rounded-xl border border-slate-200/60 flex flex-col sm:flex-row justify-between sm:items-center gap-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-xs font-bold text-slate-800">
                              {(isELCB || isBattery) ? 'S/N: ' : 'Sr No: '} {unit.serialNumber}
                            </span>
                            <span className={`px-1.5 py-0.5 text-[9px] font-bold rounded font-mono ${
                              unit.status === 'Available' ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' :
                              unit.status === 'Sold' ? 'bg-slate-100 text-slate-600 border border-slate-200' :
                              unit.status === 'Expired' ? 'bg-rose-50 text-rose-700 border border-rose-100/70' :
                              'bg-amber-50 text-amber-700 border border-amber-100'
                            }`}>
                              {unit.status}
                            </span>
                            {unit.status === 'Available' && unit.recycledFrom && unit.recycledFrom !== unit.serialNumber && (() => {
                              const matchingRepl = replacements.find(r => 
                                r.recycledSerialNumber === unit.serialNumber || 
                                (unit.recycledFrom && r.faultySerialNumber.replace(' (Expired)', '') === unit.recycledFrom.replace(' (Expired)', ''))
                              );
                              const isRecycledUnit = matchingRepl ? matchingRepl.isExpiredWarranty : !!unit.isFromExpiredWarranty;
                              
                              return isRecycledUnit ? (
                                <span className="px-1.5 py-0.5 text-[9px] font-bold rounded font-mono bg-teal-50 text-teal-700 border border-teal-150 shadow-xs flex items-center">
                                  Recycled
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 text-[9px] font-bold rounded font-mono bg-blue-50 text-blue-700 border border-blue-155 shadow-xs flex items-center">
                                  Repaired
                                </span>
                              );
                            })()}
                            {unit.status === 'Expired' && (() => {
                              const matchingRepl = replacements.find(r => 
                                r.faultySerialNumber.replace(' (Expired)', '') === unit.serialNumber.replace(' (Expired)', '')
                              );
                              if (!matchingRepl || !matchingRepl.recycledSerialNumber) return null;
                              const isRecycledUnit = matchingRepl.isExpiredWarranty;
                              
                              return isRecycledUnit ? (
                                <span className="px-1.5 py-0.5 text-[9px] font-bold rounded font-mono bg-teal-50 text-teal-700 border border-teal-150 shadow-xs flex items-center">
                                  Recycled
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 text-[9px] font-bold rounded font-mono bg-blue-50 text-blue-700 border border-blue-155 shadow-xs flex items-center">
                                  Repaired
                                </span>
                              );
                            })()}
                          </div>
                          {unit.status === 'Available' && unit.recycledFrom && unit.recycledFrom !== unit.serialNumber && (() => {
                            const matchingRepl = replacements.find(r => 
                              r.recycledSerialNumber === unit.serialNumber || 
                              (unit.recycledFrom && r.faultySerialNumber.replace(' (Expired)', '') === unit.recycledFrom.replace(' (Expired)', ''))
                            );
                            const isRecycledUnit = matchingRepl ? matchingRepl.isExpiredWarranty : !!unit.isFromExpiredWarranty;

                            return isRecycledUnit ? (
                              <div className="text-[9.5px] text-teal-700 font-mono mt-1 font-extrabold bg-teal-50/40 px-2 py-0.5 rounded border border-teal-100/50 inline-block">
                                Recycled From: <span className="underline">{unit.recycledFrom}</span>
                              </div>
                            ) : (
                              <div className="text-[9.5px] text-blue-750 font-mono mt-1 font-extrabold bg-blue-50/40 px-2 py-0.5 rounded border border-blue-100/50 inline-block">
                                Repaired From: <span className="underline">{unit.recycledFrom}</span>
                              </div>
                            );
                          })()}
                          {unit.status === 'Expired' && (() => {
                            const matchingRepl = replacements.find(r => 
                              r.faultySerialNumber.replace(' (Expired)', '') === unit.serialNumber.replace(' (Expired)', '')
                            );
                            if (!matchingRepl || !matchingRepl.recycledSerialNumber) return null;
                            const isRecycledUnit = matchingRepl.isExpiredWarranty;

                            return isRecycledUnit ? (
                              <div className="text-[9.5px] text-teal-700 font-mono mt-1 font-extrabold bg-teal-50/40 px-2 py-0.5 rounded border border-teal-100/50 inline-block">
                                Recycled To: <span className="underline">{matchingRepl.recycledSerialNumber}</span>
                              </div>
                            ) : (
                              <div className="text-[9.5px] text-blue-750 font-mono mt-1 font-extrabold bg-blue-50/40 px-2 py-0.5 rounded border border-blue-100/50 inline-block">
                                Repaired To: <span className="underline">{matchingRepl.recycledSerialNumber}</span>
                              </div>
                            );
                          })()}
                          {!isELCB && !isBattery && unit.mfgNumber && (
                            <div className="text-[10px] font-mono font-bold text-indigo-600 mt-0.5">
                              Mfg No: {unit.mfgNumber}
                            </div>
                          )}
                          <div className="text-[10px] text-slate-400 font-mono mt-0.5">PID: {unit.id}</div>
                          
                          {/* Unit Stock-In Date Selector */}
                          <div className="mt-1.5 flex items-center gap-1.5">
                            <span className="text-[10px] text-slate-500 font-bold flex items-center gap-1 select-none">
                              <Calendar className="w-3.5 h-3.5 text-indigo-500" />
                              <span>Stock Date:</span>
                            </span>
                            <input 
                              type="date"
                              value={unit.dateAdded || activeBarcodeProd.dateAdded || new Date().toISOString().substring(0, 10)}
                              onChange={(e) => handleUpdateUnitDate(activeBarcodeProd.id, unit.serialNumber, e.target.value)}
                              className="bg-white border border-slate-200 rounded px-1.5 py-0.5 text-[10px] font-bold text-slate-700 outline-none focus:border-indigo-500 transition-colors font-mono cursor-pointer"
                              title="Change Stock In Date for this individual unit"
                            />
                          </div>
                        </div>

                        {/* Micro Barcode preview & Print trigger */}
                        <div className="flex items-center gap-2.5 self-end sm:self-auto">
                          <div className="h-6 flex items-center border border-slate-200 bg-white px-1 py-0.5 rounded">
                            <QRCodeDisplay 
                                              value={`${window.location.origin}/customer-portal?productId=${unit.id}`} 
                              width={0.8} 
                              height={14} 
                              className="max-h-full"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const printLabel = (isELCB || isBattery) 
                                ? `S/N: ${unit.serialNumber} (PID: ${unit.id})`
                                : `Sr No: ${unit.serialNumber}\nMfg No: ${unit.mfgNumber}\nPID: ${unit.id}`;
                              alert(`🖨️ Printing Industrial Laser Sticker:\n\n${printLabel}`);
                            }}
                            className="p-1.5 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-slate-600 hover:text-slate-800 transition-colors shadow-sm flex items-center gap-1 text-[10px] font-semibold"
                            title="Print Unit Sticker"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Print Sticker</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              // Standard single QR / Barcode
              <>
                {/* Generated barcode mockup */}
                <div className="space-y-1 bg-slate-50 p-4 rounded-xl border border-slate-100 flex flex-col items-center w-full">
                  <span className="text-[10px] text-slate-400 font-semibold tracking-wider uppercase mb-2">Scannable QR Code</span>
                  <div className="h-10 flex justify-center mb-1 bg-white p-2 border border-slate-200 rounded-lg w-full max-w-xs">
                    <QRCodeDisplay 
                                              value={`${window.location.origin}/customer-portal?productId=${activeBarcodeProd.id}`} 
                      width={1.2} 
                      height={24} 
                      className="max-h-full max-w-full text-black"
                    />
                  </div>
                  <span className="font-mono text-xs tracking-[0.25em] font-semibold text-slate-800">{activeBarcodeProd.id}</span>
                </div>

                {/* Generated QR Code integration */}
                <div className="space-y-1 bg-slate-50 p-4 rounded-xl border border-slate-100 flex flex-col items-center">
                  <span className="text-[10px] text-slate-400 font-semibold tracking-wider uppercase mb-2">Corporate Asset QR Link</span>
                  <img 
                    src={activeBarcodeProd.qrcode} 
                    alt="Product QR code" 
                    referrerPolicy="no-referrer"
                    className="w-28 h-28 border border-slate-200 bg-white p-2.5 rounded-lg shadow-sm"
                  />
                  <span className="text-[9px] text-slate-400 font-medium mt-1">Scan for Field Diagnostics link</span>
                </div>
              </>
            )}

            {!activeBarcodeProd.isSerialized && (
              <button
                id="btn-print-product-tags"
                onClick={() => {
                  alert("Triggering industrial laser tag printer interface...");
                  setActiveBarcodeProd(null);
                }}
                className="w-full flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white py-2 rounded-xl text-xs font-semibold transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Asset Label Tags</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* --- ADD STOCK MODAL --- */}
      {showAddStockModal && selectedProductForStock && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md border border-slate-100 overflow-hidden animate-in fade-in zoom-in duration-200">
            {/* Header */}
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Boxes className="w-5 h-5 text-emerald-400" />
                <h3 className="font-sans font-bold text-sm tracking-tight">Add Stock / Batch Units</h3>
              </div>
              <button 
                onClick={() => {
                  setShowAddStockModal(false);
                  setSelectedProductForStock(null);
                }}
                className="text-slate-400 hover:text-white transition-colors text-xs"
              >
                ✕
              </button>
            </div>

            {/* Body */}
            <div className="p-5 space-y-4">
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100 space-y-1">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Target Registered Asset</span>
                <h4 className="font-bold text-slate-800 text-xs">{selectedProductForStock.name}</h4>
                <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-500 font-medium pt-1">
                  <div>{isSupplierCategory(selectedProductForStock.category) ? 'Supplier: ' : 'Brand: '}<span className="text-slate-700 font-semibold">{selectedProductForStock.brand}</span></div>
                  <div>Category: <span className="text-slate-700 font-semibold">{selectedProductForStock.category}</span></div>
                  <div className="col-span-2">Current Stock: <span className="text-slate-800 font-extrabold">{selectedProductForStock.stock} {selectedProductForStock.unit}</span></div>
                </div>
              </div>

              {/* Qty Input */}
              <div className="space-y-1.5">
                <label className="text-[11px] text-slate-500 font-bold uppercase tracking-wider block">Quantity to Add</label>
                <input 
                  type="number"
                  min="1"
                  value={addStockQty}
                  onChange={(e) => setAddStockQty(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-slate-800 text-xs font-mono font-bold outline-none focus:border-emerald-500 focus:bg-white focus:ring-1 focus:ring-emerald-500 transition-all"
                  placeholder="e.g. 10"
                />
              </div>

              {/* Stock Addition Date */}
              <div className="space-y-1.5">
                <label className="text-[11px] text-slate-500 font-bold uppercase tracking-wider block">Stock In Date</label>
                <input 
                  type="date"
                  required
                  value={modalStockDate}
                  onChange={(e) => setModalStockDate(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-slate-800 text-xs font-mono font-bold outline-none focus:border-emerald-500 focus:bg-white focus:ring-1 focus:ring-emerald-500 transition-all"
                />
              </div>

              {/* Serials Preview if serialized */}
              {selectedProductForStock.isSerialized && (() => {
                const parsedDate = parseDateString(modalStockDate);
                const startIdx = getNextMonthlyIndex(products, selectedProductForStock.category || '', parsedDate);
                const count = Number(addStockQty) || 0;
                const previewUnits = [];

                for (let i = 0; i < Math.min(10, count); i++) {
                  const generated = generateUnitNumbers(startIdx + i, selectedProductForStock.category || '', parsedDate);
                  previewUnits.push(generated);
                }

                return (
                  <div className="mt-4 p-3.5 bg-slate-50 border border-slate-200/60 rounded-xl space-y-2">
                    <div className="flex items-center justify-between text-[10px] text-slate-500 font-bold uppercase tracking-wider">
                      <span>Continuous Sequential Series Preview</span>
                      <span className="text-indigo-600 font-extrabold">Starting S/N Index: {startIdx}</span>
                    </div>
                    <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1 font-mono text-[10px]">
                      {previewUnits.map((item, idx) => {
                        const isELCB = (selectedProductForStock.category || '').toLowerCase().includes('elcb');
                        const isBattery = (selectedProductForStock.category || '').toLowerCase().includes('battery') || (selectedProductForStock.category || '').toLowerCase().includes('led');
                        return (
                          <div key={idx} className="flex items-center justify-between bg-white border border-slate-100 p-1.5 rounded-lg">
                            <span className="text-slate-800 font-semibold">{item.serialNumber}</span>
                            <span className="text-slate-400">Mfg: {isBattery ? 'N/A' : item.mfgNumber}</span>
                            <span className="text-slate-500 font-semibold">BC: {item.id}</span>
                          </div>
                        );
                      })}
                      {count > 10 && (
                        <div className="text-center text-[9px] text-slate-400 font-medium italic pt-1">
                          + {count - 10} more units in sequence...
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

            </div>

            {/* Actions */}
            <div className="px-5 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowAddStockModal(false);
                  setSelectedProductForStock(null);
                }}
                className="px-4 py-2 hover:bg-slate-100 text-slate-600 rounded-xl text-xs font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmAddStock}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold transition-all shadow-sm flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>Confirm Add Stock</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- Edit Stock History Modal --- */}
      {showEditHistoryModal && selectedProductForHistory && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-100 max-w-lg w-full flex flex-col max-h-[85vh]">
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-slate-800">Edit Stock-In Dates & History</h3>
                <p className="text-[11px] text-slate-500 font-medium">Product: <span className="text-slate-800 font-bold">{selectedProductForHistory.name}</span></p>
              </div>
              <button 
                onClick={() => {
                  setShowEditHistoryModal(false);
                  setSelectedProductForHistory(null);
                }}
                className="text-slate-400 hover:text-slate-600 p-1 text-lg font-bold"
              >
                &times;
              </button>
            </div>

            {/* Modal Content / Scrollable area */}
            <div className="p-5 overflow-y-auto space-y-4">
              <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl text-[11px] text-blue-700 leading-relaxed">
                ℹ️ <strong>How this works:</strong> You can edit the dates and quantities of past stock additions below, or add older stock records. The total inventory stock will automatically recalculate as the sum of all records.
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                  <span>List of Stock In Batches</span>
                  <span>Total Entries: {editingHistoryList.length}</span>
                </div>

                {editingHistoryList.length === 0 ? (
                  <div className="text-center p-6 border border-dashed border-slate-200 rounded-xl text-slate-400 text-xs">
                    No historical stock records found. Click below to add one.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {editingHistoryList.map((entry, index) => (
                      <div key={index} className="flex items-center gap-2.5 bg-slate-50 border border-slate-200/60 p-2.5 rounded-xl">
                        <span className="text-[10px] font-bold text-slate-400 w-5">#{index + 1}</span>
                        
                        <div className="flex-1 space-y-0.5">
                          <label className="text-[9px] text-slate-400 font-bold uppercase block">Stock In Date</label>
                          <input 
                            type="date"
                            required
                            value={entry.date}
                            onChange={(e) => {
                              const updated = [...editingHistoryList];
                              updated[index].date = e.target.value;
                              setEditingHistoryList(updated);
                            }}
                            className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 text-slate-800 text-xs font-mono font-bold outline-none focus:border-blue-500 transition-all"
                          />
                        </div>

                        <div className="w-28 space-y-0.5">
                          <label className="text-[9px] text-slate-400 font-bold uppercase block">Qty ({selectedProductForHistory.unit})</label>
                          <input 
                            type="number"
                            min="0"
                            required
                            value={entry.quantity}
                            onChange={(e) => {
                              const updated = [...editingHistoryList];
                              updated[index].quantity = Math.max(0, Number(e.target.value) || 0);
                              setEditingHistoryList(updated);
                            }}
                            className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 text-slate-800 text-xs font-mono font-bold outline-none focus:border-blue-500 transition-all text-center"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            const updated = editingHistoryList.filter((_, i) => i !== index);
                            setEditingHistoryList(updated);
                          }}
                          className="mt-4 p-1.5 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded-lg transition-colors"
                          title="Remove entry"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setEditingHistoryList([
                    ...editingHistoryList,
                    { date: new Date().toISOString().substring(0, 10), quantity: 10 }
                  ]);
                }}
                className="w-full py-2 bg-slate-150 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 border border-slate-200"
              >
                <Plus className="w-4 h-4" />
                <span>Add Past Stock Record</span>
              </button>

              {selectedProductForHistory.isSerialized && (
                <div className="p-3 bg-amber-50 border border-amber-100 rounded-xl text-[10px] text-amber-700 leading-relaxed font-semibold">
                  ⚠️ Serialized items warning: Modifying total counts updates the numerical stock figure, but does not alter or delete sequential serial numbers generated for this product.
                </div>
              )}
            </div>

            {/* Modal Actions */}
            <div className="px-5 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs font-semibold">
              <div className="text-slate-500 font-mono text-[11px]">
                Previewed Stock: <span className="text-slate-800 font-extrabold">{editingHistoryList.reduce((sum, h) => sum + Number(h.quantity), 0)} {selectedProductForHistory.unit}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowEditHistoryModal(false);
                    setSelectedProductForHistory(null);
                  }}
                  className="px-4 py-2 hover:bg-slate-100 text-slate-600 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveStockHistory}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl transition-all shadow-sm flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>Save History</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --- STICKER PRINT & PDF EXPORT MODAL --- */}
      {showStickerPreview && stickerPreviewType && (
        <div className="fixed inset-0 z-[100] bg-white overflow-y-auto print:relative print:block print:bg-white print:z-[9999] print-overlay-container">
          <style dangerouslySetInnerHTML={{ __html: `
            @media print {
              @page {
                size: ${stickerCustomWidth > 0 && stickerCustomHeight > 0 && printLayoutMode === 'label' && stickerSheetColumns === 1
                  ? `${stickerCustomWidth}mm ${stickerCustomHeight + (stickerGap || 0)}mm`
                  : printOrientation};
                margin: 0;
              }

              /* Hide standard layout panels */
              #sidebar-container, #header-container, .print-hidden-controls {
                display: none !important;
                height: 0 !important;
                width: 0 !important;
                overflow: hidden !important;
                visibility: hidden !important;
              }

              /* Hide all siblings of the print-overlay-container inside inventory-manager-module */
              #inventory-manager-module > *:not(.print-overlay-container) {
                display: none !important;
                height: 0 !important;
                width: 0 !important;
                overflow: hidden !important;
                visibility: hidden !important;
              }

              /* Reset parent layouts to make them completely transparent pass-through elements */
              #erp-app-shell, 
              #main-content-layout, 
              #content-scrollbar, 
              #authorized-view-holder, 
              #inventory-manager-module {
                display: block !important;
                position: relative !important;
                width: 100% !important;
                max-width: none !important;
                min-width: 0 !important;
                height: auto !important;
                min-height: 0 !important;
                margin: 0 !important;
                padding: 0 !important;
                overflow: visible !important;
                background: transparent !important;
                background-color: transparent !important;
                border: none !important;
                box-shadow: none !important;
                transform: none !important;
                animation: none !important;
                transition: none !important;
              }

              /* Ensure body & html are correctly sized, white-background, and marginless */
              html, body {
                width: 100% !important;
                height: auto !important;
                background-color: #fff !important;
                background: #fff !important;
                color: #000 !important;
                margin: 0 !important;
                padding: 0 !important;
                overflow: visible !important;
              }

              /* Full sheet or roll printing layout */
              .print-overlay-container {
                position: relative !important;
                display: block !important;
                width: 100% !important;
                height: auto !important;
                background-color: #fff !important;
                background: #fff !important;
                margin: 0 !important;
                padding: 0 !important;
                overflow: visible !important;
                visibility: visible !important;
                z-index: 99999 !important;
              }

              .print-overlay-container * {
                visibility: visible !important;
              }

              .print-full-sheet {
                position: relative !important;
                display: block !important;
                width: 100% !important;
                margin: 0 !important;
                padding: ${printLayoutMode === 'label' ? '0px' : '10mm'} !important;
                box-shadow: none !important;
                border: none !important;
                background-color: #fff !important;
                background: #fff !important;
              }

              /* Enforce stable, non-squeezable card width and height via CSS variables in print mode */
              .sticker-print-card {
                min-width: var(--card-max-width) !important;
                max-width: var(--card-max-width) !important;
                width: var(--card-max-width) !important;
                min-height: var(--card-min-height) !important;
                height: auto !important; /* Allow card to grow dynamically to fit all elements and prevent cutoff */
                margin-top: ${printTopMargin}mm !important;
                margin-left: ${printLeftMargin}mm !important;
              }

              ${printLayoutMode === 'label' && stickerSheetColumns === 1 ? `
              .sticker-print-card {
                page-break-after: always !important;
                break-after: page !important;
                break-inside: avoid !important;
                page-break-inside: avoid !important;
                margin-bottom: ${stickerGap}mm !important;
                min-width: calc(${stickerCustomWidth > 0 ? `${stickerCustomWidth}mm` : `var(--card-max-width)`} - ${printLeftMargin * 2}mm) !important;
                max-width: calc(${stickerCustomWidth > 0 ? `${stickerCustomWidth}mm` : `var(--card-max-width)`} - ${printLeftMargin * 2}mm) !important;
                width: calc(${stickerCustomWidth > 0 ? `${stickerCustomWidth}mm` : `var(--card-max-width)`} - ${printLeftMargin * 2}mm) !important;
                min-height: calc(${stickerCustomHeight > 0 ? `${stickerCustomHeight}mm` : `var(--card-min-height)`} - ${printTopMargin * 2}mm) !important;
                max-height: calc(${stickerCustomHeight > 0 ? `${stickerCustomHeight}mm` : `var(--card-min-height)`} - ${printTopMargin * 2}mm) !important;
                height: calc(${stickerCustomHeight > 0 ? `${stickerCustomHeight}mm` : `var(--card-min-height)`} - ${printTopMargin * 2}mm) !important;
                margin-top: ${printTopMargin}mm !important;
                margin-left: ${printLeftMargin}mm !important;
                border-radius: 0px !important;
                border: none !important;
                box-shadow: none !important;
                box-sizing: border-box !important;
                overflow: hidden !important;
              }
              ` : `
              .sticker-print-card {
                break-inside: avoid !important;
                page-break-inside: avoid !important;
              }
              `}

              /* Hide all other possible absolute/fixed overlays, alerts, or floating buttons */
              .toast, [role="status"], .sr-only {
                display: none !important;
              }
            }
          `}} />

          {/* Sticky Toolbar Bar (Hidden in Print) */}
          <div className="print-hidden-controls bg-slate-900 text-white px-6 py-4 flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-4 border-b border-slate-800 shadow-lg sticky top-0 z-50">
            <div className="text-left">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Printer className="w-4 h-4 text-blue-400" />
                Sticker Verification Ledger & Print Sheet
              </h3>
              <p className="text-[10px] text-slate-400 mt-0.5">
                Target: <span className="font-bold text-white uppercase">{stickerPreviewType === 'power-devices' ? 'Inverters, Stabilizers, UPS' : stickerPreviewType === 'led' ? 'LED Lights' : 'Tubular Batteries'}</span> • Selected: <span className="text-blue-400 font-black text-[11px]">{Object.values(selectedStickerSerials).filter(Boolean).length}</span> of <span className="font-bold text-white">{stickerItems.length}</span> active serial items
              </p>
              {typeof window !== 'undefined' && window.self !== window.top && (
                <div className="mt-2 bg-amber-500/10 border border-amber-500/30 p-2.5 rounded-xl text-[11px] text-amber-300 font-medium max-w-xl">
                  <div className="flex items-center gap-1.5 font-bold text-amber-400 mb-0.5">
                    <span>⚠️ અગત્યની સૂચના (Important Notice):</span>
                  </div>
                  <p className="leading-normal text-slate-300">
                    બ્રાઉઝર સિક્યોરિટીના લીધે આ નાની પ્રિવ્યુ સ્ક્રીનમાંથી પ્રિન્ટ નહીં થાય. પ્રિન્ટ કરવા માટે બાજુમાં આપેલા <span className="text-amber-300 font-black">"નવી ટેબમાં ખોલો / Open in New Tab"</span> બટન પર ક્લિક કરો અને ત્યાંથી પ્રિન્ટ કરો!
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              {/* Selection Helper Buttons */}
              <div className="flex items-center gap-1 bg-slate-800 px-2.5 py-1.5 rounded-xl border border-slate-700">
                <button
                  type="button"
                  onClick={() => {
                    const next: Record<string, boolean> = {};
                    stickerItems.forEach(item => {
                      next[item.serialNumber] = true;
                    });
                    setSelectedStickerSerials(next);
                  }}
                  className="hover:text-blue-400 text-slate-300 text-[10px] font-bold px-1.5 py-0.5 rounded transition-colors"
                >
                  Select All
                </button>
                <span className="text-slate-600 text-[9px]">|</span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStickerSerials({});
                  }}
                  className="hover:text-amber-400 text-slate-300 text-[10px] font-bold px-1.5 py-0.5 rounded transition-colors"
                >
                  Select None
                </button>
              </div>

              {/* Print layout mode selection */}
              <div className="flex items-center gap-2 bg-indigo-950/50 px-3 py-1.5 rounded-xl border border-indigo-500/30">
                <span className="text-[10px] text-indigo-300 font-bold">પ્રિન્ટિંગ પદ્ધતિ (Print Mode):</span>
                <select
                  value={printLayoutMode}
                  onChange={(e) => {
                    const mode = e.target.value as 'a4' | 'label';
                    setPrintLayoutMode(mode);
                    if (mode === 'label') {
                      setStickerSheetColumns(1); // Auto-set to 1 column for labels roll
                      setStickerCustomWidth(70); // Auto-set to user's 70mm roll sticker width
                      setStickerCustomHeight(35); // Auto-set to user's 35mm roll sticker height
                      setPrintTopMargin(2); // Auto-set safe top margin for centered print
                      setPrintLeftMargin(2); // Auto-set safe left margin for centered print
                    } else {
                      setStickerSheetColumns(3); // Reset to 3 columns for A4 layout sheet
                      setStickerCustomWidth(0); // Reset custom width
                      setStickerCustomHeight(0); // Reset custom height
                      setPrintTopMargin(3); // Reset to A4 margin
                      setPrintLeftMargin(3); // Reset to A4 margin
                    }
                  }}
                  className="bg-transparent text-white text-[11px] font-black outline-none cursor-pointer"
                >
                  <option value="label" className="bg-slate-900 text-white">બારકોડ સ્ટીકર રોલ (Barcode Label Roll)</option>
                  <option value="a4" className="bg-slate-900 text-white">A4 શીટ લોગ (A4 Verification Sheet)</option>
                </select>
              </div>

              {/* Page Orientation selection */}
              <div className="flex items-center gap-2 bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-700">
                <span className="text-[10px] text-slate-400 font-medium">દિશા (Orientation):</span>
                <select
                  value={printOrientation}
                  onChange={(e) => setPrintOrientation(e.target.value as 'landscape' | 'portrait')}
                  className="bg-transparent text-white text-[11px] font-bold outline-none cursor-pointer"
                >
                  <option value="landscape" className="bg-slate-900 text-white">Landscape (સુચવેલ / Recommended)</option>
                  <option value="portrait" className="bg-slate-900 text-white">Portrait</option>
                </select>
              </div>

              {/* Custom Padding Spacing Controls (Useful for thermal printers where top/left cuts off) */}
              <div className="flex items-center gap-3 bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-700">
                <span className="text-[10px] text-emerald-400 font-bold">હાસિયો (Print Margins):</span>
                
                <div className="flex items-center gap-1">
                  <span className="text-[9px] text-slate-400">ટોપ (Top):</span>
                  <input
                    type="range"
                    min="0"
                    max="30"
                    value={printTopMargin}
                    onChange={(e) => setPrintTopMargin(Number(e.target.value))}
                    className="w-14 h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
                  />
                  <span className="text-[10px] text-white font-mono shrink-0 w-6 text-right">{printTopMargin}mm</span>
                </div>

                <div className="flex items-center gap-1">
                  <span className="text-[9px] text-slate-400">ડાબી (Left):</span>
                  <input
                    type="range"
                    min="0"
                    max="30"
                    value={printLeftMargin}
                    onChange={(e) => setPrintLeftMargin(Number(e.target.value))}
                    className="w-14 h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
                  />
                  <span className="text-[10px] text-white font-mono shrink-0 w-6 text-right">{printLeftMargin}mm</span>
                </div>
              </div>

              {/* Sticker Size selection */}
              <div className="flex items-center gap-2 bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-700">
                <span className="text-[10px] text-slate-400 font-medium">Global Size:</span>
                <select
                  value={stickerSize}
                  onChange={(e) => {
                    const val = e.target.value as any;
                    setStickerSize(val);
                    if (val === '70x35-thermal') {
                      setStickerCustomWidth(70);
                      setStickerCustomHeight(35);
                      setPrintTopMargin(2);
                      setPrintLeftMargin(2);
                      setStickerLayoutDirection('horizontal-split');
                      setStickerGap(3);
                      setPrintLayoutMode('label');
                      setStickerSheetColumns(1);
                    }
                  }}
                  className="bg-transparent text-white text-[11px] font-bold outline-none cursor-pointer"
                >
                  <option value="small-ultra" className="bg-slate-900 text-white">Small-Ultra Size</option>
                  <option value="small" className="bg-slate-900 text-white">Small Size</option>
                  <option value="small-medium" className="bg-slate-900 text-white">Small-Medium Size</option>
                  <option value="medium" className="bg-slate-900 text-white">Medium Size</option>
                  <option value="large" className="bg-slate-900 text-white">Large Size</option>
                  <option value="70x35-thermal" className="bg-slate-900 text-white">70x35mm Thermal Roll</option>
                </select>
              </div>

              {/* Sticker Layout selection */}
              <div className="flex items-center gap-2 bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-700">
                <span className="text-[10px] text-slate-400 font-medium">લેઆઉટ (Layout Style):</span>
                <select
                  value={stickerLayoutDirection}
                  onChange={(e) => setStickerLayoutDirection(e.target.value as any)}
                  className="bg-transparent text-white text-[11px] font-bold outline-none cursor-pointer"
                >
                  <option value="vertical" className="bg-slate-900 text-white">ઉભું (Vertical Stack)</option>
                  <option value="horizontal-split" className="bg-slate-900 text-white">આડું (Horizontal Split)</option>
                </select>
              </div>

              {/* Custom Size Config (Width x Height mm) */}
              <div className="flex items-center gap-2.5 bg-slate-800 px-3 py-1.5 rounded-xl border border-teal-500/30">
                <span className="text-[10px] text-teal-400 font-black uppercase tracking-wider flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-teal-400" />
                  રોલ સાઇઝ (Roll Size):
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min="10"
                    max="300"
                    placeholder="W (mm)"
                    value={stickerCustomWidth || ''}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setStickerCustomWidth(val);
                      if (val === 70 && stickerCustomHeight === 35) {
                        setStickerSize('70x35-thermal');
                        setStickerLayoutDirection('horizontal-split');
                      }
                    }}
                    className="w-14 bg-slate-900 text-white text-[11px] font-mono font-bold px-1.5 py-0.5 rounded border border-slate-700 text-center focus:border-teal-500 focus:outline-none"
                    title="Custom width in mm"
                  />
                  <span className="text-[10px] text-slate-400">x</span>
                  <input
                    type="number"
                    min="10"
                    max="300"
                    placeholder="H (mm)"
                    value={stickerCustomHeight || ''}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setStickerCustomHeight(val);
                      if (stickerCustomWidth === 70 && val === 35) {
                        setStickerSize('70x35-thermal');
                        setStickerLayoutDirection('horizontal-split');
                      }
                    }}
                    className="w-14 bg-slate-900 text-white text-[11px] font-mono font-bold px-1.5 py-0.5 rounded border border-slate-700 text-center focus:border-teal-500 focus:outline-none"
                    title="Custom height in mm"
                  />
                  <span className="text-[10px] text-slate-400 font-mono">mm</span>
                  {(stickerCustomWidth > 0 || stickerCustomHeight > 0) && (
                    <button
                      type="button"
                      onClick={() => {
                        setStickerCustomWidth(0);
                        setStickerCustomHeight(0);
                      }}
                      className="text-[9px] bg-red-950/40 text-red-400 hover:bg-red-900/50 px-1.5 py-0.5 rounded font-bold transition-colors"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {/* Sticker Gap Config (Continuous roll printing spacer) */}
              <div className="flex items-center gap-2.5 bg-slate-800 px-3 py-1.5 rounded-xl border border-teal-500/30">
                <span className="text-[10px] text-teal-400 font-black uppercase tracking-wider flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-teal-400" />
                  સ્ટીકર વચ્ચે ગૅપ (Sticker Gap):
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min="0"
                    max="10"
                    step="0.5"
                    value={stickerGap}
                    onChange={(e) => setStickerGap(Number(e.target.value))}
                    className="w-20 h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-teal-400"
                    title="Spacing gap between stickers in mm"
                  />
                  <input
                    type="number"
                    min="0"
                    max="10"
                    step="0.5"
                    value={stickerGap}
                    onChange={(e) => setStickerGap(Number(e.target.value))}
                    className="w-10 bg-slate-900 text-white text-[11px] font-mono font-bold px-1 py-0.5 rounded border border-slate-700 text-center focus:border-teal-500 focus:outline-none"
                    title="Spacing gap in mm"
                  />
                  <span className="text-[10px] text-slate-400 font-mono">mm</span>
                </div>
              </div>

              {/* Category-Specific Size Overrides */}
              <div className="flex items-center gap-2 bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-700">
                <span className="text-[10px] text-indigo-300 font-bold">Category Size Config:</span>
                <select
                  value={selectedConfigCategory}
                  onChange={(e) => setSelectedConfigCategory(e.target.value)}
                  className="bg-transparent text-white text-[11px] font-bold outline-none cursor-pointer max-w-[130px]"
                >
                  <option value="All" className="bg-slate-900 text-white">All Categories (Default)</option>
                  <option value="STABILIZERS" className="bg-slate-900 text-white">STABILIZERS</option>
                  <option value="INVERTER" className="bg-slate-900 text-white">INVERTER</option>
                  <option value="ONLINE UPS" className="bg-slate-900 text-white">ONLINE UPS</option>
                  <option value="ELCB" className="bg-slate-900 text-white">ELCB</option>
                  <option value="LED" className="bg-slate-900 text-white">LED</option>
                  <option value="BATTERY" className="bg-slate-900 text-white">BATTERY</option>
                </select>

                {selectedConfigCategory !== 'All' && (
                  <>
                    <span className="text-[10px] text-slate-500">→</span>
                    <select
                      value={categorySizes[selectedConfigCategory] || 'inherit'}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCategorySizes(prev => {
                          const next = { ...prev };
                          if (val === 'inherit') {
                            delete next[selectedConfigCategory];
                          } else {
                            next[selectedConfigCategory] = val as any;
                          }
                          return next;
                        });
                      }}
                      className="bg-transparent text-indigo-300 text-[11px] font-black outline-none cursor-pointer"
                    >
                      <option value="inherit" className="bg-slate-900 text-slate-300">Inherit Global ({stickerSize})</option>
                      <option value="small-ultra" className="bg-slate-900 text-white">Small-Ultra</option>
                      <option value="small" className="bg-slate-900 text-white">Small</option>
                      <option value="small-medium" className="bg-slate-900 text-white">Small-Medium</option>
                      <option value="medium" className="bg-slate-900 text-white">Medium</option>
                      <option value="large" className="bg-slate-900 text-white">Large</option>
                      <option value="70x35-thermal" className="bg-slate-900 text-white">70x35mm Thermal</option>
                    </select>
                  </>
                )}
              </div>

              {/* Sticker Grid selector */}
              <div className="flex items-center gap-2 bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-700">
                <span className="text-[10px] text-slate-400 font-medium">Columns:</span>
                <select
                  value={stickerSheetColumns}
                  onChange={(e) => setStickerSheetColumns(Number(e.target.value) as any)}
                  className="bg-transparent text-white text-[11px] font-bold outline-none cursor-pointer"
                >
                  <option value={1} className="bg-slate-900 text-white">1 Column (Labels)</option>
                  <option value={2} className="bg-slate-900 text-white">2 Columns</option>
                  <option value={3} className="bg-slate-900 text-white">3 Columns</option>
                  <option value={4} className="bg-slate-900 text-white">4 Columns</option>
                </select>
              </div>

              {typeof window !== 'undefined' && window.self !== window.top ? (
                <a
                  href={window.location.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-white font-black text-xs px-4 py-2 rounded-xl flex items-center gap-1.5 transition-all shadow-lg shadow-amber-600/30 border border-amber-400/25 animate-bounce"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>પ્રિન્ટ કરવા અહીં ક્લિક કરો (નવી ટેબ માં ખોલો) / Click Here to Print (Open in New Tab)</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    const selectedCount = Object.values(selectedStickerSerials).filter(Boolean).length;
                    if (selectedCount === 0) {
                      alert("Please select at least one sticker to print!");
                      return;
                    }
                    window.print();
                  }}
                  className="bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs px-4 py-2 rounded-xl flex items-center gap-1.5 transition-all shadow-md shadow-blue-600/20"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Sheet</span>
                </button>
              )}

              {(stickerPreviewType === 'battery' || stickerPreviewType === 'led') && (
                <button
                  type="button"
                  onClick={handleExportPDF}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-4 py-2 rounded-xl flex items-center gap-1.5 transition-all shadow-md shadow-emerald-600/20"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>Export PDF Table</span>
                </button>
              )}

              {/* --- STICKER DATE CONTROL SUB-PANEL --- */}
              <div className="flex items-center gap-2.5 flex-wrap">
                {/* Date Format Select */}
                <div className="flex items-center gap-2 bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-700">
                  <span className="text-[10px] text-slate-400 font-medium">તારીખ ફોર્મેટ (Format):</span>
                  <select
                    value={stickerDateFormat}
                    onChange={(e) => setStickerDateFormat(e.target.value as any)}
                    className="bg-transparent text-white text-[11px] font-bold outline-none cursor-pointer"
                  >
                    <option value="DD/MM/YYYY" className="bg-slate-900 text-white">DD/MM/YYYY</option>
                    <option value="MM/YYYY" className="bg-slate-900 text-white">MM/YYYY</option>
                    <option value="DD-MM-YYYY" className="bg-slate-900 text-white">DD-MM-YYYY</option>
                    <option value="YYYY" className="bg-slate-900 text-white">YYYY Only</option>
                  </select>
                </div>

                {/* Date Value Override Input */}
                <div className="flex items-center gap-2 bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-700">
                  <span className="text-[10px] text-emerald-400 font-bold">તારીખ બદલો (Change Date):</span>
                  <input
                    type="date"
                    value={stickerDateOverride}
                    onChange={(e) => setStickerDateOverride(e.target.value)}
                    className="bg-slate-900 text-white text-[11px] font-bold outline-none cursor-pointer px-1 rounded border border-slate-700"
                  />
                  {stickerDateOverride && (
                    <button
                      type="button"
                      onClick={() => setStickerDateOverride("")}
                      className="text-[10px] text-rose-400 hover:text-rose-300 font-bold px-1"
                      title="Reset Date Override"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowStickerPreview(false);
                  setStickerPreviewType(null);
                }}
                className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs px-4 py-2 rounded-xl transition-all border border-slate-700"
              >
                Close Preview
              </button>
            </div>
          </div>

          {/* Printable Layout Wrapper */}
          <div className="print-full-sheet max-w-5xl mx-auto p-6 sm:p-10 bg-white">
            {/* Header branding for sheet */}
            {printLayoutMode === 'a4' && (
              <div className="border-b-2 border-slate-800 pb-4 mb-6 flex justify-between items-end text-left">
                <div>
                  <div className="text-[9px] uppercase font-black tracking-widest text-blue-600">PRODUCTION INVENTORY CONTROL</div>
                  <h1 className="text-xl font-black text-slate-900 tracking-tight">M2K POWER ERP STICKERS REFERENCE</h1>
                  <p className="text-[10px] text-slate-500 font-medium">Auto-generated sticker verification log sheet to prevent label misapplication</p>
                </div>
                <div className="text-right text-[9px] text-slate-400 font-mono leading-tight shrink-0">
                  <div>Date: {new Date().toLocaleDateString()}</div>
                  <div>Filter: {stickerFilterStatus === 'Available' ? 'Available stock' : 'All serials'}</div>
                  <div>Category Group: {stickerPreviewType === 'power-devices' ? 'Power Devices (Seq)' : stickerPreviewType === 'led' ? 'LED (Year/Month)' : 'Battery (Year/Month)'}</div>
                </div>
              </div>
            )}

            {/* Verification Instructions Block */}
            {printLayoutMode === 'a4' && (
              <div className="mb-6 p-4 bg-amber-50 border-l-4 border-amber-500 rounded-r-xl text-left print:border-slate-300 print:bg-slate-50">
                <h4 className="text-xs font-bold text-amber-800 flex items-center gap-1.5 uppercase tracking-wider">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  CRITICAL WARNING FOR ASSEMBLERS & PACKERS
                </h4>
                <p className="text-[10px] text-amber-700 mt-1.5 leading-relaxed font-medium">
                  {stickerPreviewType === 'power-devices' && "Sequential Flow verification: Verify that continuous sequential Serial Numbers match the metal stamp sequence exactly before attaching tags. Double check that the KVA / Capacity rating matches the physical specifications."}
                  {stickerPreviewType === 'led' && "⚠️ WATTAGE WARNING: Ensure you do NOT apply a 12W sticker to a 14W deep down light! Look at the LARGE Watermark on the sticker background to verify the exact product Wattage rating physically before applying."}
                  {stickerPreviewType === 'battery' && "⚠️ BATTERY CAPACITY WARNING: Match Ampere-hour (AH) capacity physically with the sticker before sealing. Accurate AH serial tracking is strictly required for active warranty claims."}
                </p>
              </div>
            )}

            {/* Sticker Grid rendering grouped by monthYear batches */}
            {stickerItems.length === 0 ? (
              <div className="py-20 text-center text-slate-400 border-2 border-dashed border-slate-200 rounded-2xl">
                <Printer className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                <span className="text-xs font-bold block text-slate-700">No Matching Serial Numbers Found</span>
                <span className="text-[10px] text-slate-400 block mt-1">
                  There are currently no serial numbers matching the filter ({stickerFilterStatus === 'Available' ? 'Available Only' : 'All'}).
                  <br />Please register or add stock to serialized products of this category first!
                </span>
              </div>
            ) : (() => {
              // Extract and sort dateGroup batches chronologically
              const sortedBatches = Array.from(new Set(stickerItems.map(item => item.dateGroup))).sort((a, b) => {
                const itemA = stickerItems.find(item => item.dateGroup === a);
                const itemB = stickerItems.find(item => item.dateGroup === b);
                if (itemA && itemB) {
                  if (itemA.year !== itemB.year) return itemA.year - itemB.year;
                  if (itemA.month !== itemB.month) return itemA.month - itemB.month;
                  return itemA.day - itemB.day;
                }
                return 0;
              });

              const sizeStyles = {
                'small-ultra': {
                  cardMinHeight: '52px',
                  cardMaxWidth: '120px',
                  cardPadding: 'p-1',
                  logoHeight: 'h-3.5',
                  brandTextSize: 'text-[3.2px]',
                  specBadge: 'text-[3.5px] px-0.4 py-0.05',
                  name: 'text-[6.5px] mt-0.2 tracking-tight font-black leading-none',
                  detailsContainer: 'mt-0.2 p-0.3 rounded text-[5px] space-y-0.2',
                  snLabel: 'text-[4.5px]',
                  snValue: 'text-[6px]',
                  barcodeContainer: 'mt-0.2 pt-0.2',
                  barcodeHeight: 'h-6 w-6',
                  barcodeText: 'text-[5px]',
                  watermarkSize: 'text-lg'
                },
                small: {
                  cardMinHeight: '85px',
                  cardMaxWidth: '150px',
                  cardPadding: 'p-2',
                  logoHeight: 'h-5',
                  brandTextSize: 'text-[4.2px]',
                  specBadge: 'text-[6px] px-0.8 py-0.1',
                  name: 'text-[8.5px] mt-0.5 tracking-tight font-black',
                  detailsContainer: 'mt-1 p-1 rounded-md text-[7.5px] space-y-0.5',
                  snLabel: 'text-[5.5px]',
                  snValue: 'text-[8.5px]',
                  barcodeContainer: 'mt-1 pt-1',
                  barcodeHeight: 'h-12 w-12',
                  barcodeText: 'text-[7.5px]',
                  watermarkSize: 'text-3xl'
                },
                'small-medium': {
                  cardMinHeight: '80px',
                  cardMaxWidth: '165px',
                  cardPadding: 'p-2',
                  logoHeight: 'h-5.5',
                  brandTextSize: 'text-[4.8px]',
                  specBadge: 'text-[6.5px] px-1 py-0.2',
                  name: 'text-[9px] mt-0.5 tracking-tight font-black leading-snug',
                  detailsContainer: 'mt-1 p-1 rounded-md text-[8px] space-y-0.5',
                  snLabel: 'text-[6.5px]',
                  snValue: 'text-[9px]',
                  barcodeContainer: 'mt-1 pt-1',
                  barcodeHeight: 'h-14 w-14',
                  barcodeText: 'text-[8px]',
                  watermarkSize: 'text-4xl'
                },
                medium: {
                  cardMinHeight: '125px',
                  cardMaxWidth: '240px',
                  cardPadding: 'p-4',
                  logoHeight: 'h-9',
                  brandTextSize: 'text-[8px]',
                  specBadge: 'text-[8px] px-1.5 py-0.5',
                  name: 'text-[11px] mt-1 leading-snug font-black',
                  detailsContainer: 'mt-3 p-2 rounded-lg text-[10px] space-y-1',
                  snLabel: 'text-[8px]',
                  snValue: 'text-[11px]',
                  barcodeContainer: 'mt-3 pt-2.5',
                  barcodeHeight: 'h-20 w-20',
                  barcodeText: 'text-[10px]',
                  watermarkSize: 'text-6xl'
                },
                large: {
                  cardMinHeight: '170px',
                  cardMaxWidth: '340px',
                  cardPadding: 'p-6',
                  logoHeight: 'h-12',
                  brandTextSize: 'text-[11px]',
                  specBadge: 'text-[10px] px-2 py-1',
                  name: 'text-[14px] mt-2 font-black leading-snug',
                  detailsContainer: 'mt-4 p-3 rounded-xl text-[12px] space-y-1.5',
                  snLabel: 'text-[9px]',
                  snValue: 'text-[13px]',
                  barcodeContainer: 'mt-4 pt-3',
                  barcodeHeight: 'h-28 w-28',
                  barcodeText: 'text-[12px]',
                  watermarkSize: 'text-8xl'
                },
                '70x35-thermal': {
                  cardMinHeight: '35mm',
                  cardMaxWidth: '70mm',
                  cardPadding: 'p-2',
                  logoHeight: 'h-[11px]',
                  brandTextSize: 'text-[4px]',
                  specBadge: 'text-[4.5px] px-0.8 py-0.1',
                  name: 'text-[6.2px] mt-0.5 tracking-tighter font-black leading-none uppercase',
                  detailsContainer: 'mt-[2px] p-[2px] rounded-sm text-[5.2px] space-y-[0.5px] border border-slate-200',
                  snLabel: 'text-[4.8px]',
                  snValue: 'text-[6px]',
                  barcodeContainer: 'mt-[2px] pt-[1px]',
                  barcodeHeight: 'h-[44px] w-[44px]',
                  barcodeText: 'text-[5.5px]',
                  watermarkSize: 'text-base'
                }
              };

              const getGeneralCategoryGroup = (cat: string): string => {
                const c = (cat || '').toLowerCase();
                if (c.includes('stabilizer')) return 'STABILIZERS';
                if (c.includes('inverter')) return 'INVERTER';
                if (c.includes('online ups') || c.includes('ups')) return 'ONLINE UPS';
                if (c.includes('elcb')) return 'ELCB';
                if (c.includes('led')) return 'LED';
                if (c.includes('battery') || c.includes('tubular')) return 'BATTERY';
                return 'OTHER';
              };

              if (printLayoutMode === 'label') {
                return (
                  <div className="space-y-8 print:space-y-0">
                    {sortedBatches.map(batch => {
                      const batchItems = stickerItems
                        .filter(item => item.dateGroup === batch)
                        .sort((a, b) => {
                          const catCompare = a.category.localeCompare(b.category);
                          if (catCompare !== 0) return catCompare;
                          return a.indexVal - b.indexVal;
                        });

                      const selectedBatchItems = batchItems.filter(item => !!selectedStickerSerials[item.serialNumber]);
                      const selectedBatchCount = selectedBatchItems.length;
                      const firstItem = batchItems[0];
                      const formattedDate = firstItem ? formatStickerDate(firstItem.day, firstItem.month, firstItem.year, stickerDateFormat) : batch;

                      return (
                        <div 
                          key={batch} 
                          className={`break-inside-avoid-page ${selectedBatchCount === 0 ? 'print:hidden' : ''}`}
                        >
                          {/* Batch Header for Label View (Hidden in Print) */}
                          <div className="flex items-center justify-between border-b-2 border-slate-800 pb-2 mb-4 mt-6 text-left print:hidden">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
                                <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
                                તારીખ (Date): <span className="font-mono text-slate-900 tracking-wide">{formattedDate}</span>
                              </h3>
                              <span className="text-[11px] bg-slate-100 text-slate-800 font-extrabold px-3 py-1 rounded-full border border-slate-200">
                                કુલ પ્રોડક્ટ્સ (Total Products): {selectedBatchCount} of {batchItems.length}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedStickerSerials(prev => {
                                    const next = { ...prev };
                                    batchItems.forEach(item => {
                                      next[item.serialNumber] = true;
                                    });
                                    return next;
                                  });
                                }}
                                className="text-[10px] bg-blue-50 hover:bg-blue-100 text-blue-600 font-bold px-2.5 py-1 rounded-lg border border-blue-200 transition-colors"
                              >
                                Select Group
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedStickerSerials(prev => {
                                    const next = { ...prev };
                                    batchItems.forEach(item => {
                                      next[item.serialNumber] = false;
                                    });
                                    return next;
                                  });
                                }}
                                className="text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold px-2.5 py-1 rounded-lg border border-slate-200 transition-colors"
                              >
                                Deselect Group
                              </button>
                            </div>
                          </div>

                          <div className={`grid gap-4 print:gap-0 items-start ${
                            stickerSheetColumns === 1
                              ? 'grid-cols-1 max-w-sm mx-auto'
                              : stickerSheetColumns === 2 
                                ? 'grid-cols-2' 
                                : stickerSheetColumns === 4 
                                  ? 'grid-cols-4' 
                                  : 'grid-cols-3'
                          }`}>
                            {batchItems.map((item, idx) => {
                      const isSelected = !!selectedStickerSerials[item.serialNumber];
                      const group = getGeneralCategoryGroup(item.category);
                      const itemSize = categorySizes[group] || stickerSize;
                      const itemStyles = sizeStyles[itemSize] || sizeStyles.medium;

                      const isHorizontalSplit = stickerLayoutDirection === 'horizontal-split' || itemSize === '70x35-thermal';
                      const defaultWidth = isHorizontalSplit ? (itemSize === '70x35-thermal' ? '70mm' : '320px') : itemStyles.cardMaxWidth;
                      const defaultHeight = isHorizontalSplit ? (itemSize === '70x35-thermal' ? '35mm' : '140px') : itemStyles.cardMinHeight;

                      const customCardWidth = stickerCustomWidth > 0 ? `${stickerCustomWidth}mm` : defaultWidth;
                      const customCardHeight = stickerCustomHeight > 0 ? `${stickerCustomHeight}mm` : defaultHeight;

                      return (
                        <div 
                          key={idx} 
                          className={`sticker-print-card relative bg-white border-2 rounded-xl flex flex-col justify-between overflow-hidden transition-all print:shadow-none mx-auto w-full print:border print:rounded-none ${
                            isSelected 
                              ? 'border-slate-300 shadow-sm hover:border-slate-400 opacity-100 print:border-slate-400' 
                              : 'border-slate-100 bg-slate-50/50 opacity-40 hover:opacity-70 print:hidden'
                          } ${itemStyles.cardPadding}`}
                          style={{ 
                            minHeight: customCardHeight, 
                            maxHeight: stickerCustomHeight > 0 ? customCardHeight : undefined,
                            maxWidth: customCardWidth,
                            width: customCardWidth,
                            marginBottom: stickerSheetColumns === 1 ? `${stickerGap}mm` : undefined,
                            '--card-min-height': customCardHeight,
                            '--card-max-width': customCardWidth
                          } as React.CSSProperties}
                        >
                          {/* Selection Checkbox in Preview Mode (Hidden in Print) */}
                          <div className="absolute top-2 right-2 z-20 print:hidden flex items-center justify-center bg-white/90 backdrop-blur-sm p-1 rounded-md border border-slate-200 shadow-sm">
                            <input 
                              type="checkbox" 
                              checked={isSelected}
                              onChange={(e) => {
                                setSelectedStickerSerials(prev => ({
                                  ...prev,
                                  [item.serialNumber]: e.target.checked
                                }));
                              }}
                              className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500 cursor-pointer"
                            />
                          </div>

                          {/* Watermark to catch assemblers' attention and prevent errors */}
                          {item.watermark && item.watermark.trim() !== '.' && item.watermark.trim() !== '' && (
                            <div className="absolute inset-0 flex items-center justify-center opacity-[0.05] pointer-events-none select-none z-0">
                              <span className={`font-black tracking-tighter uppercase ${itemStyles.watermarkSize}`}>{item.watermark}</span>
                            </div>
                          )}

                          {/* Content Scaling Wrapper */}
                          <div
                            className="w-full h-full flex flex-col justify-between relative"
                            style={{
                              transform: `scale(${stickerContentScale / 100})`,
                              transformOrigin: 'top center',
                              width: stickerContentScale === 100 ? '100%' : `${10000 / stickerContentScale}%`,
                              height: stickerContentScale === 100 ? '100%' : `${10000 / stickerContentScale}%`,
                            }}
                          >
                            {/* Absolute Box-Styled Spec Badge (Capacity/Model e.g. 40KVA, 975 etc.) */}
                            {item.specBadge && item.specBadge.trim() !== '.' && item.specBadge.trim() !== '' && (
                              <div className={`absolute z-20 flex items-center ${
                                itemSize === '70x35-thermal' 
                                  ? 'top-[8px] right-[36px] print:right-[12px]' 
                                  : 'top-0 right-8 print:right-0'
                              }`}>
                                <span className={`${itemStyles.specBadge} bg-white text-slate-950 font-black border-2 border-slate-900 rounded-sm whitespace-nowrap uppercase tracking-tight shadow-[0_1px_3px_rgba(0,0,0,0.15)]`}>
                                  {item.specBadge}
                                </span>
                              </div>
                            )}

                            {isHorizontalSplit ? (
                              <div className="z-10 w-full h-full flex gap-3 text-left items-stretch">
                                {/* Left Column: Logo, Brand, Product Name, Specs */}
                                <div className={`flex-1 min-w-0 flex flex-col justify-between h-full py-1 ${itemSize === '70x35-thermal' ? 'pl-1' : ''}`}>
                                  <div>
                                    {/* Logo & Brand Name */}
                                    <div className="mb-1 border-b border-dashed border-slate-100 pb-1 print:border-slate-200">
                                      <div className="flex items-center gap-1">
                                        <img 
                                          src={logoImg} 
                                          className={`${itemStyles.logoHeight} w-auto object-contain shrink-0`} 
                                          alt="Logo" 
                                          referrerPolicy="no-referrer" 
                                        />
                                        <span className={`font-black text-slate-950 tracking-tighter leading-none uppercase whitespace-nowrap shrink-0 ${itemStyles.brandTextSize}`}>
                                          RAJMANDIR CORPORATION
                                        </span>
                                      </div>
                                    </div>

                                    {/* Product Name */}
                                    <h4 className={`${itemStyles.name} text-slate-800 tracking-tight break-words font-black mt-1 line-clamp-2`}>
                                      {item.name}
                                    </h4>
                                  </div>

                                  {/* Specifications detail card */}
                                  <div className={`${itemStyles.detailsContainer} bg-slate-50/70 border border-slate-100 print:bg-white print:border-slate-200 ${itemSize === '70x35-thermal' ? '' : 'p-2 rounded-lg mt-1.5'} space-y-0.5`}>
                                    <div className="flex justify-between items-center gap-2">
                                      <span className={`${itemStyles.snLabel} text-slate-400 font-bold uppercase shrink-0`}>S/N:</span>
                                      <span className={`font-bold font-mono text-blue-800 tracking-wider ${itemStyles.snValue} select-all`}>
                                        {item.serialNumber}
                                      </span>
                                    </div>
                                    {item.mfgNumber && (
                                      <div className="flex justify-between items-center gap-2">
                                        <span className={`${itemStyles.snLabel} text-slate-400 font-bold uppercase shrink-0`}>Mfg No:</span>
                                        <span className={`font-bold font-mono text-slate-700 tracking-wider ${itemStyles.snLabel === 'text-[6px]' ? 'text-[7px]' : 'text-[9px]'} select-all`}>
                                          {item.mfgNumber}
                                        </span>
                                      </div>
                                    )}
                                    {item.specLabel && (
                                      <div className="flex justify-between items-center gap-2">
                                        <span className={`${itemStyles.snLabel} text-slate-400 font-bold uppercase shrink-0`}>{item.specLabel}:</span>
                                        <span className="font-extrabold text-slate-800">{item.specValue}</span>
                                      </div>
                                    )}
                                    {item.inputVoltage && (
                                      <div className="flex justify-between items-center gap-2">
                                        <span className={`${itemStyles.snLabel} text-slate-400 font-bold uppercase shrink-0`}>Input:</span>
                                        <span className="font-extrabold text-emerald-700">{item.inputVoltage}</span>
                                      </div>
                                    )}
                                    {item.outputVoltage && (
                                      <div className="flex justify-between items-center gap-2">
                                        <span className={`${itemStyles.snLabel} text-slate-400 font-bold uppercase shrink-0`}>Output:</span>
                                        <span className="font-extrabold text-amber-700">{item.outputVoltage}</span>
                                      </div>
                                    )}
                                    {item.batteryVolt && (
                                      <div className="flex justify-between items-center gap-2">
                                        <span className={`${itemStyles.snLabel} text-slate-400 font-bold uppercase shrink-0`}>Batt. Volt:</span>
                                        <span className="font-extrabold text-violet-700">{item.batteryVolt}</span>
                                      </div>
                                    )}
                                  </div>
                                </div>

                                {/* Right Column: Spec Badge & Large Barcode */}
                                <div className="w-[45%] shrink-0 flex flex-col justify-center items-center border-l border-dashed border-slate-200 pl-3 py-1 text-center">
                                  {/* Barcode Container */}
                                  <div className="w-full flex flex-col items-center justify-center">
                                    <div className={`${itemStyles.barcodeHeight || 'h-16 w-16'} flex justify-center items-center mb-1`}>
                                      {(() => {
                                        const params = getBarcodeParams(itemSize);
                                        return (
                                          <QRCodeDisplay 
                                              value={`${window.location.origin}/customer-portal?productId=${item.id}`} 
                                            width={params.width * 1.1} 
                                            height={params.height * 1.0} 
                                            className="max-h-full max-w-full text-black"
                                          />
                                        );
                                      })()}
                                    </div>
                                    <span className={`font-mono ${itemStyles.barcodeText || 'text-[9px]'} tracking-[0.15em] font-bold text-slate-500 text-center uppercase`}>
                                      {item.id}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <>
                                {/* Sticker Content */}
                                <div className="z-10 text-left">
                                  {/* Logo & Category Row */}
                                  <div className="mb-2 border-b border-dashed border-slate-100 pb-2 print:border-slate-200">
                                    <div className={`flex justify-between items-center w-full gap-1 ${item.specBadge && item.specBadge.trim() !== '.' && item.specBadge.trim() !== '' ? 'pr-12 print:pr-10' : ''}`}>
                                      <div className="flex items-center gap-1 flex-1 min-w-0">
                                        <img 
                                          src={logoImg} 
                                          className={`${itemStyles.logoHeight} w-auto object-contain shrink-0`} 
                                          alt="Logo" 
                                          referrerPolicy="no-referrer" 
                                        />
                                        <span className={`font-black text-slate-950 tracking-tighter leading-none uppercase whitespace-nowrap shrink-0 ${itemStyles.brandTextSize}`}>
                                          RAJMANDIR CORPORATION
                                        </span>
                                      </div>
                                    </div>
                                  </div>

                                  {/* Product Name */}
                                  <h4 className={`${itemStyles.name} text-slate-800 tracking-tight break-words`}>
                                    {item.name}
                                  </h4>

                                  {/* Serial Detail Card */}
                                  <div className={`${itemStyles.detailsContainer} bg-slate-50/70 rounded-lg border border-slate-100 print:bg-white print:border-slate-200`}>
                                    <div className="flex justify-between items-center gap-2">
                                      <span className={`${itemStyles.snLabel} text-slate-400 font-bold uppercase shrink-0`}>S/N:</span>
                                      <span className={`font-bold font-mono text-blue-800 tracking-wider ${itemStyles.snValue} select-all`}>
                                        {item.serialNumber}
                                      </span>
                                    </div>
                                    {item.mfgNumber && (
                                      <div className="flex justify-between items-center gap-2">
                                        <span className={`${itemStyles.snLabel} text-slate-400 font-bold uppercase shrink-0`}>Mfg No:</span>
                                        <span className={`font-bold font-mono text-slate-700 tracking-wider ${itemStyles.snLabel === 'text-[6px]' ? 'text-[8px]' : 'text-[10px]'} select-all`}>
                                          {item.mfgNumber}
                                        </span>
                                      </div>
                                    )}
                                    {item.specLabel && (
                                      <div className="flex justify-between items-center gap-2">
                                        <span className={`${itemStyles.snLabel} text-slate-400 font-bold uppercase shrink-0`}>{item.specLabel}:</span>
                                        <span className="font-extrabold text-slate-800">
                                          {item.specValue}
                                        </span>
                                      </div>
                                    )}
                                    {item.inputVoltage && (
                                      <div className="flex justify-between items-center gap-2">
                                        <span className={`${itemStyles.snLabel} text-slate-400 font-bold uppercase shrink-0`}>Input Range:</span>
                                        <span className="font-extrabold text-emerald-700">
                                          {item.inputVoltage}
                                        </span>
                                      </div>
                                    )}
                                    {item.outputVoltage && (
                                      <div className="flex justify-between items-center gap-2">
                                        <span className={`${itemStyles.snLabel} text-slate-400 font-bold uppercase shrink-0`}>Output Range:</span>
                                        <span className="font-extrabold text-amber-700">
                                          {item.outputVoltage}
                                        </span>
                                      </div>
                                    )}
                                    {item.batteryVolt && (
                                      <div className="flex justify-between items-center gap-2">
                                        <span className={`${itemStyles.snLabel} text-slate-400 font-bold uppercase shrink-0`}>Batt. Volt:</span>
                                        <span className="font-extrabold text-violet-700">
                                          {item.batteryVolt}
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                </div>

                                {/* Real Dynamic Barcode */}
                                <div className={`z-10 ${itemStyles.barcodeContainer} border-t border-slate-100 flex flex-col items-center select-none print:border-slate-200 w-full`}>
                                  <div className={`${itemStyles.barcodeHeight || 'h-16 w-16'} flex justify-center items-center mb-1`}>
                                    {(() => {
                                      const params = getBarcodeParams(itemSize);
                                      return (
                                        <QRCodeDisplay 
                                              value={`${window.location.origin}/customer-portal?productId=${item.id}`} 
                                          width={params.width} 
                                          height={params.height} 
                                          className="max-h-full max-w-full text-black"
                                        />
                                      );
                                    })()}
                                  </div>
                                  <span className={`font-mono ${itemStyles.barcodeText} tracking-[0.2em] font-bold text-slate-400 text-center`}>
                                    {item.id}
                                  </span>
                                </div>
                              </>
                            )}
                          </div>

                          {/* Cutter Guide lines for labels peeling */}
                          <div className="absolute top-1 left-1 w-2.5 h-2.5 border-t border-l border-slate-200 print:border-slate-300 pointer-events-none" />
                          <div className="absolute top-1 right-1 w-2.5 h-2.5 border-t border-r border-slate-200 print:border-slate-300 pointer-events-none" />
                          <div className="absolute bottom-1 left-1 w-2.5 h-2.5 border-b border-l border-slate-200 print:border-slate-300 pointer-events-none" />
                          <div className="absolute bottom-1 right-1 w-2.5 h-2.5 border-b border-r border-slate-200 print:border-slate-300 pointer-events-none" />
                        </div>
                      );
                    })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              }

              return (
                <div className="space-y-8 print:space-y-6">
                  {sortedBatches.map(batch => {
                    const batchItems = stickerItems
                      .filter(item => item.dateGroup === batch)
                      .sort((a, b) => {
                        // Sort by category first to separate product groups, then strictly by their sequence index
                        const catCompare = a.category.localeCompare(b.category);
                        if (catCompare !== 0) return catCompare;
                        return a.indexVal - b.indexVal;
                      });

                    const selectedBatchItems = batchItems.filter(item => !!selectedStickerSerials[item.serialNumber]);
                    const selectedBatchCount = selectedBatchItems.length;
                    const firstItem = batchItems[0];
                    const formattedDate = firstItem ? formatStickerDate(firstItem.day, firstItem.month, firstItem.year, stickerDateFormat) : batch;

                    return (
                      <div 
                        key={batch} 
                        className={`break-inside-avoid-page ${selectedBatchCount === 0 ? 'print:hidden' : ''}`}
                      >
                        {/* Month Batch Header */}
                        <div className="flex items-center justify-between border-b-2 border-slate-800 pb-2 mb-4 mt-6 text-left print:mt-4 print:border-slate-800">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
                              <span className="w-2.5 h-2.5 rounded-full bg-blue-600 print:bg-slate-800" />
                              તારીખ (Date): <span className="font-mono text-slate-900 tracking-wide">{formattedDate}</span>
                            </h3>
                            <span className="text-[11px] bg-slate-100 text-slate-800 font-extrabold px-3 py-1 rounded-full border border-slate-200">
                              કુલ પ્રોડક્ટ્સ (Total Products): {selectedBatchCount} of {batchItems.length}
                            </span>
                          </div>
                          
                          <div className="flex items-center gap-2 print:hidden shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedStickerSerials(prev => {
                                  const next = { ...prev };
                                  batchItems.forEach(item => {
                                    next[item.serialNumber] = true;
                                  });
                                  return next;
                                });
                              }}
                              className="text-[10px] bg-blue-50 hover:bg-blue-100 text-blue-600 font-bold px-2.5 py-1 rounded-lg border border-blue-200 transition-colors"
                            >
                              Select Group
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedStickerSerials(prev => {
                                  const next = { ...prev };
                                  batchItems.forEach(item => {
                                    next[item.serialNumber] = false;
                                  });
                                  return next;
                                });
                              }}
                              className="text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold px-2.5 py-1 rounded-lg border border-slate-200 transition-colors"
                            >
                              Deselect Group
                            </button>
                          </div>
                        </div>

                        {/* Batch Grid */}
                        <div className={`grid gap-4 print:gap-3 items-start ${
                          stickerSheetColumns === 2 
                            ? 'grid-cols-2' 
                            : stickerSheetColumns === 4 
                              ? 'grid-cols-4' 
                              : 'grid-cols-3'
                        }`}>
                          {batchItems.map((item, idx) => {
                            const isSelected = !!selectedStickerSerials[item.serialNumber];
                            const group = getGeneralCategoryGroup(item.category);
                            const itemSize = categorySizes[group] || stickerSize;
                            const itemStyles = sizeStyles[itemSize] || sizeStyles.medium;

                            const isHorizontalSplit = stickerLayoutDirection === 'horizontal-split' || itemSize === '70x35-thermal';
                            const defaultWidth = isHorizontalSplit ? (itemSize === '70x35-thermal' ? '70mm' : '320px') : itemStyles.cardMaxWidth;
                            const defaultHeight = isHorizontalSplit ? (itemSize === '70x35-thermal' ? '35mm' : '140px') : itemStyles.cardMinHeight;

                            const customCardWidth = stickerCustomWidth > 0 ? `${stickerCustomWidth}mm` : defaultWidth;
                            const customCardHeight = stickerCustomHeight > 0 ? `${stickerCustomHeight}mm` : defaultHeight;

                            return (
                              <div 
                                key={idx} 
                                className={`sticker-print-card relative bg-white border-2 rounded-xl flex flex-col justify-between overflow-hidden transition-all break-inside-avoid print:shadow-none mx-auto w-full ${
                                  isSelected 
                                    ? 'border-slate-300 shadow-sm hover:border-slate-400 opacity-100 print:border-slate-400' 
                                    : 'border-slate-100 bg-slate-50/50 opacity-40 hover:opacity-70 print:hidden'
                                } ${itemStyles.cardPadding}`}
                                style={{ 
                                  minHeight: customCardHeight, 
                                  maxHeight: stickerCustomHeight > 0 ? customCardHeight : undefined,
                                  maxWidth: customCardWidth,
                                  width: customCardWidth,
                                  marginBottom: stickerSheetColumns === 1 ? `${stickerGap}mm` : undefined,
                                  '--card-min-height': customCardHeight,
                                  '--card-max-width': customCardWidth
                                } as React.CSSProperties}
                              >
                                {/* Selection Checkbox in Preview Mode (Hidden in Print) */}
                                <div className="absolute top-2 right-2 z-20 print:hidden flex items-center justify-center bg-white/90 backdrop-blur-sm p-1 rounded-md border border-slate-200 shadow-sm">
                                  <input 
                                    type="checkbox" 
                                    checked={isSelected}
                                    onChange={(e) => {
                                      setSelectedStickerSerials(prev => ({
                                        ...prev,
                                        [item.serialNumber]: e.target.checked
                                      }));
                                    }}
                                    className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500 cursor-pointer"
                                  />
                                </div>

                                {/* Watermark to catch assemblers' attention and prevent errors */}
                                {item.watermark && item.watermark.trim() !== '.' && item.watermark.trim() !== '' && (
                                  <div className="absolute inset-0 flex items-center justify-center opacity-[0.05] pointer-events-none select-none z-0">
                                    <span className={`font-black tracking-tighter uppercase ${itemStyles.watermarkSize}`}>{item.watermark}</span>
                                  </div>
                                )}

                                {/* Content Scaling Wrapper */}
                                <div
                                  className="w-full h-full flex flex-col justify-between relative"
                                  style={{
                                    transform: `scale(${stickerContentScale / 100})`,
                                    transformOrigin: 'top center',
                                    width: stickerContentScale === 100 ? '100%' : `${10000 / stickerContentScale}%`,
                                    height: stickerContentScale === 100 ? '100%' : `${10000 / stickerContentScale}%`,
                                  }}
                                >
                                  {/* Absolute Box-Styled Spec Badge (Capacity/Model e.g. 40KVA, 975 etc.) */}
                                  {item.specBadge && item.specBadge.trim() !== '.' && item.specBadge.trim() !== '' && (
                                    <div className={`absolute z-20 flex items-center ${
                                      itemSize === '70x35-thermal' 
                                        ? 'top-[8px] right-[12px]' 
                                        : 'top-0 right-8 print:right-0'
                                    }`}>
                                      <span className={`${itemStyles.specBadge} bg-white text-slate-950 font-black border-2 border-slate-900 rounded-sm whitespace-nowrap uppercase tracking-tight shadow-[0_1px_3px_rgba(0,0,0,0.15)]`}>
                                        {item.specBadge}
                                      </span>
                                    </div>
                                  )}

                                  {isHorizontalSplit ? (
                                    <div className="z-10 w-full h-full flex gap-3 text-left items-stretch">
                                      {/* Left Column: Logo, Brand, Product Name, Specs */}
                                      <div className={`flex-1 min-w-0 flex flex-col justify-between h-full py-1 ${itemSize === '70x35-thermal' ? 'pl-1' : ''}`}>
                                        <div>
                                          {/* Logo & Brand Name */}
                                          <div className="mb-1 border-b border-dashed border-slate-100 pb-1 print:border-slate-200">
                                            <div className="flex items-center gap-1">
                                              <img 
                                                src={logoImg} 
                                                className={`${itemStyles.logoHeight} w-auto object-contain shrink-0`} 
                                                alt="Logo" 
                                                referrerPolicy="no-referrer" 
                                              />
                                              <span className={`font-black text-slate-950 tracking-tighter leading-none uppercase whitespace-nowrap shrink-0 ${itemStyles.brandTextSize}`}>
                                                RAJMANDIR CORPORATION
                                              </span>
                                            </div>
                                          </div>

                                          {/* Product Name */}
                                          <h4 className={`${itemStyles.name} text-slate-800 tracking-tight break-words font-black mt-1 line-clamp-2`}>
                                            {item.name}
                                          </h4>
                                        </div>

                                        {/* Specifications detail card */}
                                        <div className={`${itemStyles.detailsContainer} bg-slate-50/70 border border-slate-100 print:bg-white print:border-slate-200 ${itemSize === '70x35-thermal' ? '' : 'p-2 rounded-lg mt-1.5'} space-y-0.5`}>
                                          <div className="flex justify-between items-center gap-2">
                                            <span className={`${itemStyles.snLabel} text-slate-400 font-bold uppercase shrink-0`}>S/N:</span>
                                            <span className={`font-bold font-mono text-blue-800 tracking-wider ${itemStyles.snValue} select-all`}>
                                              {item.serialNumber}
                                            </span>
                                          </div>
                                          {item.mfgNumber && (
                                            <div className="flex justify-between items-center gap-2">
                                              <span className={`${itemStyles.snLabel} text-slate-400 font-bold uppercase shrink-0`}>Mfg No:</span>
                                              <span className={`font-bold font-mono text-slate-700 tracking-wider ${itemStyles.snLabel === 'text-[6px]' ? 'text-[7px]' : 'text-[9px]'} select-all`}>
                                                {item.mfgNumber}
                                              </span>
                                            </div>
                                          )}
                                          {item.specLabel && (
                                            <div className="flex justify-between items-center gap-2">
                                              <span className={`${itemStyles.snLabel} text-slate-400 font-bold uppercase shrink-0`}>{item.specLabel}:</span>
                                              <span className="font-extrabold text-slate-800">{item.specValue}</span>
                                            </div>
                                          )}
                                          {item.inputVoltage && (
                                            <div className="flex justify-between items-center gap-2">
                                              <span className={`${itemStyles.snLabel} text-slate-400 font-bold uppercase shrink-0`}>Input:</span>
                                              <span className="font-extrabold text-emerald-700">{item.inputVoltage}</span>
                                            </div>
                                          )}
                                          {item.outputVoltage && (
                                            <div className="flex justify-between items-center gap-2">
                                              <span className={`${itemStyles.snLabel} text-slate-400 font-bold uppercase shrink-0`}>Output:</span>
                                              <span className="font-extrabold text-amber-700">{item.outputVoltage}</span>
                                            </div>
                                          )}
                                          {item.batteryVolt && (
                                            <div className="flex justify-between items-center gap-2">
                                              <span className={`${itemStyles.snLabel} text-slate-400 font-bold uppercase shrink-0`}>Batt. Volt:</span>
                                              <span className="font-extrabold text-violet-700">{item.batteryVolt}</span>
                                            </div>
                                          )}
                                        </div>
                                      </div>

                                      {/* Right Column: Spec Badge & Large Barcode */}
                                      <div className="w-[45%] shrink-0 flex flex-col justify-center items-center border-l border-dashed border-slate-200 pl-3 py-1 text-center">
                                        {/* Barcode Container */}
                                        <div className="w-full flex flex-col items-center">
                                          <div className={`${itemStyles.barcodeHeight || 'h-16 w-16'} flex justify-center items-center mb-1`}>
                                            {(() => {
                                              const params = getBarcodeParams(itemSize);
                                              return (
                                                <QRCodeDisplay 
                                              value={`${window.location.origin}/customer-portal?productId=${item.id}`} 
                                                  width={params.width * 1.1} 
                                                  height={params.height * 1.0} 
                                                  className="max-h-full max-w-full text-black"
                                                />
                                              );
                                            })()}
                                          </div>
                                          <span className={`font-mono ${itemStyles.barcodeText || 'text-[9px]'} tracking-[0.15em] font-bold text-slate-500 text-center uppercase`}>
                                            {item.id}
                                          </span>
                                        </div>
                                      </div>
                                    </div>
                                  ) : (
                                    <>
                                      {/* Sticker Content */}
                                      <div className="z-10 text-left">
                                        {/* Logo & Category Row */}
                                        <div className="mb-2 border-b border-dashed border-slate-100 pb-2 print:border-slate-200">
                                          <div className={`flex justify-between items-center w-full gap-1 ${item.specBadge && item.specBadge.trim() !== '.' && item.specBadge.trim() !== '' ? 'pr-12 print:pr-10' : ''}`}>
                                            <div className="flex items-center gap-1 flex-1 min-w-0">
                                              <img 
                                                src={logoImg} 
                                                className={`${itemStyles.logoHeight} w-auto object-contain shrink-0`} 
                                                alt="Logo" 
                                                referrerPolicy="no-referrer" 
                                              />
                                              <span className={`font-black text-slate-950 tracking-tighter leading-none uppercase whitespace-nowrap shrink-0 ${itemStyles.brandTextSize}`}>
                                                RAJMANDIR CORPORATION
                                              </span>
                                            </div>
                                          </div>
                                        </div>

                                        {/* Product Name */}
                                        <h4 className={`${itemStyles.name} text-slate-800 tracking-tight break-words`}>
                                          {item.name}
                                        </h4>

                                        {/* Serial Detail Card */}
                                        <div className={`${itemStyles.detailsContainer} bg-slate-50/70 rounded-lg border border-slate-100 print:bg-white print:border-slate-200`}>
                                          <div className="flex justify-between items-center gap-2">
                                            <span className={`${itemStyles.snLabel} text-slate-400 font-bold uppercase shrink-0`}>S/N:</span>
                                            <span className={`font-bold font-mono text-blue-800 tracking-wider ${itemStyles.snValue} select-all`}>
                                              {item.serialNumber}
                                            </span>
                                          </div>
                                          {item.mfgNumber && (
                                            <div className="flex justify-between items-center gap-2">
                                              <span className={`${itemStyles.snLabel} text-slate-400 font-bold uppercase shrink-0`}>Mfg No:</span>
                                              <span className={`font-bold font-mono text-slate-700 tracking-wider ${itemStyles.snLabel === 'text-[6px]' ? 'text-[8px]' : 'text-[10px]'} select-all`}>
                                                {item.mfgNumber}
                                              </span>
                                            </div>
                                          )}
                                          {item.specLabel && (
                                            <div className="flex justify-between items-center gap-2">
                                              <span className={`${itemStyles.snLabel} text-slate-400 font-bold uppercase shrink-0`}>{item.specLabel}:</span>
                                              <span className="font-extrabold text-slate-800">
                                                {item.specValue}
                                              </span>
                                            </div>
                                          )}
                                          {item.inputVoltage && (
                                            <div className="flex justify-between items-center gap-2">
                                              <span className={`${itemStyles.snLabel} text-slate-400 font-bold uppercase shrink-0`}>Input Range:</span>
                                              <span className="font-extrabold text-emerald-700">
                                                {item.inputVoltage}
                                              </span>
                                            </div>
                                          )}
                                          {item.outputVoltage && (
                                            <div className="flex justify-between items-center gap-2">
                                              <span className={`${itemStyles.snLabel} text-slate-400 font-bold uppercase shrink-0`}>Output Range:</span>
                                              <span className="font-extrabold text-amber-700">
                                                {item.outputVoltage}
                                              </span>
                                            </div>
                                          )}
                                          {item.batteryVolt && (
                                            <div className="flex justify-between items-center gap-2">
                                              <span className={`${itemStyles.snLabel} text-slate-400 font-bold uppercase shrink-0`}>Batt. Volt:</span>
                                              <span className="font-extrabold text-violet-700">
                                                {item.batteryVolt}
                                              </span>
                                            </div>
                                          )}
                                        </div>
                                      </div>

                                      {/* Real Dynamic Barcode */}
                                      <div className={`z-10 ${itemStyles.barcodeContainer} border-t border-slate-100 flex flex-col items-center select-none print:border-slate-200 w-full`}>
                                        <div className={`${itemStyles.barcodeHeight || 'h-16 w-16'} flex justify-center items-center mb-1`}>
                                          {(() => {
                                            const params = getBarcodeParams(itemSize);
                                            return (
                                              <QRCodeDisplay 
                                              value={`${window.location.origin}/customer-portal?productId=${item.id}`} 
                                                width={params.width} 
                                                height={params.height} 
                                                className="max-h-full max-w-full text-black"
                                              />
                                            );
                                          })()}
                                        </div>
                                        <span className={`font-mono ${itemStyles.barcodeText} tracking-[0.2em] font-bold text-slate-400 text-center`}>
                                          {item.id}
                                        </span>
                                      </div>
                                    </>
                                  )}
                                </div>

                                {/* Cutter Guide lines for labels peeling */}
                                <div className="absolute top-1 left-1 w-2.5 h-2.5 border-t border-l border-slate-200 print:border-slate-300 pointer-events-none" />
                                <div className="absolute top-1 right-1 w-2.5 h-2.5 border-t border-r border-slate-200 print:border-slate-300 pointer-events-none" />
                                <div className="absolute bottom-1 left-1 w-2.5 h-2.5 border-b border-l border-slate-200 print:border-slate-300 pointer-events-none" />
                                <div className="absolute bottom-1 right-1 w-2.5 h-2.5 border-b border-r border-slate-200 print:border-slate-300 pointer-events-none" />
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        </div>
      )}

    </div>
  );
}
