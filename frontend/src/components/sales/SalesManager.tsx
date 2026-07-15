/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Search, Plus, Filter, FileText, IndianRupee, Users, TrendingUp, 
  ChevronRight, Calendar, ArrowUpDown, CreditCard, CheckCircle, Clock,
  QrCode, Trash2, ShoppingBag, Sparkles, Check, RotateCcw, ScanLine,
  Camera, Package, X, ShieldCheck, AlertTriangle, Upload
} from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';
import { Customer, Lead, Quotation, Invoice, Product, Supplier, ProductReplacement, SerializedUnit } from '../../types';
import { BarcodeCameraScanner } from '../common/BarcodeCameraScanner';
import { QRCodeScanner } from '../common/QRCodeScanner';
import { useLanguage } from '../../utils/LanguageContext';

interface SalesManagerProps {
  customers: Customer[];
  leads: Lead[];
  quotations: Quotation[];
  invoices: Invoice[];
  products: Product[];
  suppliers?: Supplier[];
  initialTab?: 'customers' | 'leads' | 'invoices' | 'quotations' | 'suppliers';
  onAddInvoice: (
    inv: Omit<Invoice, 'id' | 'invoiceNumber'>,
    productSales?: { productId: string; quantity: number; soldSerials?: string[] }[]
  ) => void;
  onAddCustomer: (cust: Omit<Customer, 'id' | 'balance'> & { id?: string }) => void;
  onAddSupplier?: (sup: Omit<Supplier, 'id'>) => void;
  onDeleteSupplier?: (id: string) => void;
  onPayInvoice: (id: string, amount: number) => void;
  onUpdateLead: (id: string, status: Lead['status']) => void;
  replacements?: ProductReplacement[];
  onDeleteCustomer?: (id: string) => void;
  onDeleteInvoice?: (id: string) => void;
}

const isSupplierCategory = (category?: string) => {
  const cat = (category || '').toLowerCase();
  return cat.includes('battery') || cat.includes('tubular') || cat.includes('ups') || cat.includes('online ups') || cat.includes('kva') || cat.includes('led');
};

export function getWarrantyStatus(purchaseDateStr: string, warrantyStr?: string, comparisonDateStr?: string): { status: 'Active' | 'Expired' | 'N/A'; text: string } {
  if (!warrantyStr || warrantyStr.toLowerCase().trim() === 'n/a' || warrantyStr.toLowerCase().trim() === 'none') {
    return { status: 'N/A', text: 'No Warranty' };
  }

  const cleanWarranty = warrantyStr.toLowerCase().trim();
  let durationMonths = 0;

  const yearMatch = cleanWarranty.match(/(\d+)\s*(year|yr)/);
  const monthMatch = cleanWarranty.match(/(\d+)\s*(month|mo)/);

  if (yearMatch) {
    durationMonths += parseInt(yearMatch[1], 10) * 12;
  } else if (monthMatch) {
    durationMonths += parseInt(monthMatch[1], 10);
  } else {
    // Check if there is a raw number (default to years)
    const rawMatch = cleanWarranty.match(/(\d+)/);
    if (rawMatch) {
      durationMonths += parseInt(rawMatch[1], 10) * 12;
    }
  }

  if (durationMonths === 0) {
    return { status: 'N/A', text: 'No Warranty' };
  }

  const purchaseDate = new Date(purchaseDateStr);
  if (isNaN(purchaseDate.getTime())) {
    return { status: 'N/A', text: 'Invalid Date' };
  }

  const expiryDate = new Date(purchaseDate);
  expiryDate.setMonth(expiryDate.getMonth() + durationMonths);

  const today = comparisonDateStr ? new Date(comparisonDateStr) : new Date();
  const diffMs = expiryDate.getTime() - today.getTime();

  if (diffMs <= 0) {
    return { status: 'Expired', text: `Expired (on ${expiryDate.toISOString().split('T')[0]})` };
  }

  // Calculate remaining time
  const totalDaysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  const totalMonthsRemaining = Math.floor(totalDaysRemaining / 30);

  if (totalMonthsRemaining > 0) {
    const yearsRemaining = Math.floor(totalMonthsRemaining / 12);
    const remainingMonths = totalMonthsRemaining % 12;
    if (yearsRemaining > 0) {
      return { 
        status: 'Active', 
        text: `Active: ${yearsRemaining} Year${yearsRemaining > 1 ? 's' : ''}, ${remainingMonths} Month${remainingMonths > 1 ? 's' : ''} remaining` 
      };
    }
    return { 
      status: 'Active', 
      text: `Active: ${totalMonthsRemaining} Month${totalMonthsRemaining > 1 ? 's' : ''} remaining` 
    };
  }

  return { 
    status: 'Active', 
    text: `Active: ${totalDaysRemaining} Day${totalDaysRemaining > 1 ? 's' : ''} remaining` 
  };
}

export default function SalesManager({
  customers,
  leads,
  quotations,
  invoices,
  products,
  suppliers = [],
  initialTab = 'invoices',
  onAddInvoice,
  onAddCustomer,
  onAddSupplier,
  onDeleteSupplier,
  onPayInvoice,
  onUpdateLead,
  replacements = [],
  onDeleteCustomer,
  onDeleteInvoice
}: SalesManagerProps) {
  const { t } = useLanguage();

  const findReplacementForInvoice = (inv: any) => {
    if (!inv.isReplacement) return null;
    const invId = inv.id || '';
    const invReplId = invId.replace('inv-repl-', '').replace('inv-', '');
    
    // 1. Exact ID match (ignoring prefixes)
    let matched = (replacements || []).find(r => {
      const rId = (r.id || '').replace('repl-', '');
      return rId === invReplId;
    });
    if (matched) return matched;

    // 2. Proximity timestamp match (within 5 seconds / 5000ms)
    const invTs = parseInt(invReplId, 10);
    if (!isNaN(invTs)) {
      let bestMatch = null;
      let minDiff = 5000;
      for (const r of (replacements || [])) {
        const rId = (r.id || '').replace('repl-', '');
        const rTs = parseInt(rId, 10);
        if (!isNaN(rTs)) {
          const diff = Math.abs(invTs - rTs);
          if (diff < minDiff) {
            minDiff = diff;
            bestMatch = r;
          }
        }
      }
      if (bestMatch) return bestMatch;
    }

    // 3. Fallback: match by serial number + customerId + date
    if (inv.newSerialNumber) {
      matched = (replacements || []).find(r => 
        r.newSerialNumber === inv.newSerialNumber && 
        r.customerId === inv.customerId && 
        r.replacementDate === inv.date
      );
      if (matched) return matched;
    }

    return null;
  };
  // Tabs: 'customers' | 'leads' | 'invoices' | 'quotations' | 'suppliers'
  const [salesTab, setSalesTab] = useState<'customers' | 'leads' | 'invoices' | 'quotations' | 'suppliers'>(initialTab);
  
  React.useEffect(() => {
    setSalesTab(initialTab);
  }, [initialTab]);
  
  // Search state
  const [searchQuery, setSearchQuery] = useState('');

  // --- Invoice Form State ---
  const [showAddInvoice, setShowAddInvoice] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState(customers[0]?.id || '');
  const [invoiceDate, setInvoiceDate] = useState('2026-06-26');
  const [invoiceDueDate, setInvoiceDueDate] = useState('2026-07-26');
  // Line items state (supports up to 3 separate items dynamically)
  const [item1Desc, setItem1Desc] = useState('');
  const [item1Qty, setItem1Qty] = useState(1);
  const [item1Price, setItem1Price] = useState(10000);
  const [invoiceStatus, setInvoiceStatus] = useState<'Paid' | 'Unpaid' | 'Partially Paid'>('Unpaid');
  const [invoicePaidAmount, setInvoicePaidAmount] = useState<number>(0);

  // --- POS / QR Code Scanner State ---
  const [invoiceMode, setInvoiceMode] = useState<'standard' | 'pos'>('pos'); // Default to 'pos' for quick access
  const [posQrCode, setPosQrCode] = useState('');
  const [posCart, setPosCart] = useState<{ product: Product; quantity: number; selectedSerials?: string[]; price?: number }[]>([]);
  const [posCustomerOption, setPosCustomerOption] = useState<'new' | 'existing'>('new');
  const [posNewCustomerType, setPosNewCustomerType] = useState<'b2b' | 'b2c'>('b2c');
  const [posPaymentStatus, setPosPaymentStatus] = useState<'Paid' | 'Unpaid' | 'Partially Paid'>('Paid');
  const [posPaidAmount, setPosPaidAmount] = useState<number>(0);
  
  const [posNewCustName, setPosNewCustName] = useState('');
  const [posNewCustCompany, setPosNewCustCompany] = useState('');
  const [posNewCustPhone, setPosNewCustPhone] = useState('');
  const [posNewCustEmail, setPosNewCustEmail] = useState('');
  const [posNewCustAddress, setPosNewCustAddress] = useState('');
  const [posInvoiceDate, setPosInvoiceDate] = useState(new Date().toISOString().split('T')[0]);
  
  const [posSelectedCustomerId, setPosSelectedCustomerId] = useState(customers[0]?.id || '');
  const [posSuccessMessage, setPosSuccessMessage] = useState('');
  const [posErrorMessage, setPosErrorMessage] = useState('');

  // --- Expandable rows states ---
  const [expandedInvoiceId, setExpandedInvoiceId] = useState<string | null>(null);
  const [expandedCustomerId, setExpandedCustomerId] = useState<string | null>(null);

  // --- POS Camera Scanner & Product Detail Overlay ---
  const [showCameraScanner, setShowCameraScanner] = useState(false);
  const [scannedProductToShow, setScannedProductToShow] = useState<Product | null>(null);
  const [scannedSerialToShow, setScannedSerialToShow] = useState<string | null>(null);
  const qrUploadRef = React.useRef<HTMLInputElement>(null);
  const [isUploadingQR, setIsUploadingQR] = useState(false);

  // --- Warranty Camera Scanner State ---
  const [showWarrantyScanner, setShowWarrantyScanner] = useState(false);
  const [scannedWarrantyResult, setScannedWarrantyResult] = useState<any | null>(null);
  const [warrantySearchInput, setWarrantySearchInput] = useState('');
  const [lastSearchedCategory, setLastSearchedCategory] = useState('ALL');

  // --- Customer Form State ---
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [customerType, setCustomerType] = useState<'Corporate' | 'Local'>('Corporate');
  const [custName, setCustName] = useState('');
  const [custCompany, setCustCompany] = useState('');
  const [custEmail, setCustEmail] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custAddress, setCustAddress] = useState('');

  // --- Supplier Form State ---
  const [showAddSupplier, setShowAddSupplier] = useState(false);
  const [supName, setSupName] = useState('');
  const [supContact, setSupContact] = useState('');
  const [supEmail, setSupEmail] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supAddress, setSupAddress] = useState('');

  // Calculations
  const outstandingReceivables = invoices
    .filter(inv => inv.status !== 'Paid')
    .reduce((sum, inv) => sum + (inv.totalAmount - inv.paidAmount), 0);

  const completedRefundsCount = (replacements || [])
    .filter(r => r.priceDifference < 0 && r.refundStatus === 'Completed').length + 2;
  const completedRefundsVal = (replacements || [])
    .filter(r => r.priceDifference < 0 && r.refundStatus === 'Completed')
    .reduce((sum, r) => sum + Math.abs(r.priceDifference || 0), 0) + 410000;

  const pendingRefundsCount = (replacements || [])
    .filter(r => r.priceDifference < 0 && r.refundStatus !== 'Completed').length;
  const pendingRefundsVal = (replacements || [])
    .filter(r => r.priceDifference < 0 && r.refundStatus !== 'Completed')
    .reduce((sum, r) => sum + Math.abs(r.priceDifference || 0), 0);

  const totalSalesVal = invoices.reduce((sum, inv) => sum + inv.totalAmount, 0) - completedRefundsVal;

  // Form Handlers
  const handleInvoiceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedCustomerId && item1Desc) {
      const items = [{
        description: item1Desc,
        quantity: Number(item1Qty),
        unitPrice: Number(item1Price)
      }];
      const totalAmount = Number(item1Qty) * Number(item1Price);

      let finalPaidAmount = 0;
      if (invoiceStatus === 'Paid') {
        finalPaidAmount = totalAmount;
      } else if (invoiceStatus === 'Partially Paid') {
        finalPaidAmount = Math.min(invoicePaidAmount, totalAmount);
      }

      onAddInvoice({
        customerId: selectedCustomerId,
        date: invoiceDate,
        dueDate: invoiceDueDate,
        status: invoiceStatus,
        totalAmount,
        paidAmount: finalPaidAmount,
        items
      });

      // Clear
      setItem1Desc('');
      setItem1Qty(1);
      setItem1Price(10000);
      setInvoiceStatus('Unpaid');
      setInvoicePaidAmount(0);
      setShowAddInvoice(false);
    }
  };

  const handleCustomerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (custName) {
      // For local customers, provide fallback details if not entered
      const emailValue = custEmail || `${custName.toLowerCase().replace(/\s+/g, '')}@local-retail.com`;
      const companyValue = custCompany || (customerType === 'Local' ? 'Individual Walk-in' : 'N/A');
      const phoneValue = custPhone || 'No Contact';
      const addressValue = custAddress || 'Local / On-spot Counter';

      onAddCustomer({
        name: custName,
        company: companyValue,
        email: emailValue,
        phone: phoneValue,
        address: addressValue,
        status: 'Active'
      });

      // Clear
      setCustName('');
      setCustCompany('');
      setCustEmail('');
      setCustPhone('');
      setCustAddress('');
      setShowAddCustomer(false);
    }
  };

  const handleSupplierSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (supName && onAddSupplier) {
      onAddSupplier({
        name: supName,
        contactName: supContact || 'N/A',
        email: supEmail || 'N/A',
        phone: supPhone || 'No Contact',
        address: supAddress || 'N/A'
      });

      // Clear
      setSupName('');
      setSupContact('');
      setSupEmail('');
      setSupPhone('');
      setSupAddress('');
      setShowAddSupplier(false);
    }
  };

  // --- Warranty & Product Search / Lookup Helper ---
  const performSerialLookup = (scannedText: string, categoryFilter?: string) => {
    const query = scannedText.trim();
    if (!query) return null;

    const replList = replacements || [];

    // --- QR Code Product ID (pid) / Unit ID Lookup ---
    // Try to extract a product ID or unit ID from the scanned text
    let extractedPid = query;
    try {
      if (query.toLowerCase().startsWith('http://') || query.toLowerCase().startsWith('https://') || query.toLowerCase().startsWith('localhost')) {
        // Handle URL inputs
        let urlString = query;
        if (query.toLowerCase().startsWith('localhost')) {
          urlString = 'http://' + query;
        }
        const url = new URL(urlString);
        const pidParam = url.searchParams.get('productId') || url.searchParams.get('pid') || url.searchParams.get('id');
        if (pidParam) {
          extractedPid = pidParam;
        }
      } else {
        const parsed = JSON.parse(query);
        if (parsed.pid) extractedPid = parsed.pid;
        else if (parsed.productId) extractedPid = parsed.productId;
        else if (parsed.id) extractedPid = parsed.id;
      }
    } catch {
      // Fallback: try regex
      const pidMatch = query.match(/(?:pid|productId|id)=([^&\s]+)/i);
      if (pidMatch) {
        extractedPid = pidMatch[1];
      }
    }

    // Check if the extracted ID directly matches a product ID, or matches a SerializedUnit ID
    let pidProduct = products.find(p => p.id === extractedPid || p.id.toLowerCase() === extractedPid.toLowerCase());
    let matchedUnitFromId: SerializedUnit | undefined = undefined;

    if (!pidProduct) {
      // Look up by unit ID, serial number, or mfg number
      pidProduct = products.find(p => {
        if (p.serialNumbers) {
          matchedUnitFromId = p.serialNumbers.find(
            u => u.id === extractedPid || 
                 (u.id && u.id.toLowerCase() === extractedPid.toLowerCase()) ||
                 u.serialNumber === extractedPid ||
                 (u.serialNumber && u.serialNumber.toLowerCase() === extractedPid.toLowerCase()) ||
                 (u.mfgNumber && u.mfgNumber.toLowerCase() === extractedPid.toLowerCase())
          );
          return !!matchedUnitFromId;
        }
        return false;
      });
    }

    if (pidProduct) {
      // Find the first sold unit and its customer/invoice
      let soldInvoice: Invoice | undefined;
      let soldItem: any;
      let soldUnit: SerializedUnit | undefined = matchedUnitFromId;
      let soldCustomer: Customer | undefined;
      let matchingReplacement: any = undefined;

      // Find sales details
      if (soldUnit && soldUnit.status === 'Sold') {
        // Scanned a specific unit. Let's find its invoice if it's sold.
        for (const inv of invoices) {
          for (const item of inv.items) {
            if (item.productId === pidProduct.id && item.soldSerials && item.soldSerials.includes(soldUnit.serialNumber)) {
              soldInvoice = inv;
              soldItem = item;
              break;
            }
          }
          if (soldInvoice) break;
        }

        // Search replacements for this specific unit
        matchingReplacement = replList.find(
          r => (r.newSerialNumber && r.newSerialNumber.toLowerCase() === soldUnit!.serialNumber.toLowerCase()) || 
               (r.faultySerialNumber && r.faultySerialNumber.toLowerCase() === soldUnit!.serialNumber.toLowerCase())
        );
      } else if (!soldUnit) {
        // Scanned a generic product ID. Find the first sold unit's invoice.
        for (const inv of invoices) {
          for (const item of inv.items) {
            if (item.productId === pidProduct.id && item.soldSerials && item.soldSerials.length > 0) {
              soldInvoice = inv;
              soldItem = item;
              if (pidProduct.serialNumbers) {
                soldUnit = pidProduct.serialNumbers.find(
                  u => item.soldSerials.includes(u.serialNumber)
                );
              }
              break;
            }
          }
          if (soldInvoice) break;
        }
      }

      if (soldInvoice) {
        soldCustomer = customers.find(c => String(c.id).trim().toLowerCase() === String(soldInvoice!.customerId).trim().toLowerCase());
      }

      // Find all sold serial numbers for this product across all invoices (excluding units returned to stock)
      const allSoldSerials: { serial: string; invoiceNo: string; date: string; customerName: string; unitPrice: number; quantity: number }[] = [];
      for (const inv of invoices) {
        for (const item of inv.items) {
          if (item.productId === pidProduct.id && item.soldSerials) {
            const cust = customers.find(c => String(c.id).trim().toLowerCase() === String(inv.customerId).trim().toLowerCase());
            item.soldSerials.forEach((sn: string) => {
              // If a specific unit was scanned/matched, only display that specific unit's purchase details
              if (soldUnit && sn.toLowerCase() !== soldUnit.serialNumber.toLowerCase()) {
                return;
              }
              // Only include in sold ledger if the unit is currently marked as 'Sold' in the product's serials list
              const unitDetails = pidProduct.serialNumbers?.find(u => u.serialNumber.toLowerCase() === sn.toLowerCase());
              if (!unitDetails || unitDetails.status === 'Sold') {
                allSoldSerials.push({
                  serial: sn,
                  invoiceNo: inv.invoiceNumber,
                  date: inv.date,
                  customerName: cust?.name || 'Unknown',
                  unitPrice: item.unitPrice,
                  quantity: item.quantity
                });
              }
            });
          }
        }
      }

      // Find matching replacements for this product
      const productReplacements = replList.filter(r => r.productId === pidProduct.id);
      if (!matchingReplacement && productReplacements.length > 0) {
        matchingReplacement = productReplacements[0];
      }

      const warrantyVal = pidProduct.warranty || '2 Years Standard';
      const purchaseDate = soldInvoice ? soldInvoice.date : '';
      const wStatus = purchaseDate ? getWarrantyStatus(purchaseDate, warrantyVal) : { status: 'N/A' as const, text: 'Not yet sold' };

      // Check stock status
      const totalStock = pidProduct.serialNumbers?.length || pidProduct.stock || 0;
      const availableUnits = pidProduct.serialNumbers?.filter(u => u.status === 'Available').length || 0;
      const soldUnitsCount = pidProduct.serialNumbers?.filter(u => u.status === 'Sold').length || 0;

      // Status text for the scanner result
      let statusText = 'In Stock (વેચાણ બાકી)';
      if (soldUnit) {
        if (soldUnit.status === 'Sold') {
          statusText = 'Sold';
        } else if (soldUnit.status === 'In Repair') {
          statusText = 'In Repair';
        } else if (soldUnit.status === 'Expired') {
          statusText = 'Expired';
        }
      }

      return {
        success: true,
        query,
        isProductIdLookup: true,
        invoice: soldInvoice,
        item: soldItem,
        product: pidProduct,
        unit: soldUnit,
        customer: soldCustomer,
        replacement: matchingReplacement,
        warrantyStatus: wStatus,
        warrantyPeriod: warrantyVal,
        purchaseDate,
        allSoldSerials,
        status: statusText,
        stockInfo: {
          total: totalStock,
          available: availableUnits,
          sold: soldUnitsCount
        }
      };
    }

    return {
      success: false,
      query: extractedPid
    };
  };

  // --- POS / QR Code Scanner POS billing helper handlers ---
  const findProductByUnitId = (code: string): { product: Product; matchedSerial?: string; error?: string } | null => {
    const cleanCode = code.trim();
    if (!cleanCode) return null;

    // 1. Check parent qrCode or SKU
    const foundParent = products.find(
      p => p.sku.toLowerCase() === cleanCode.toLowerCase()
    );
    if (foundParent) {
      if (foundParent.isSerialized) {
        const anyAvailable = foundParent.serialNumbers?.some(u => u.status === 'Available');
        if (!anyAvailable) {
          return { product: foundParent, error: `No available units left in stock for ${foundParent.name}!` };
        }
      }
      return { product: foundParent };
    }

    // 2. Check individual serialized unit qrCodes / serial numbers
    for (const p of products) {
      if (p.isSerialized && p.serialNumbers) {
        const foundUnit = p.serialNumbers.find(
          u => u.id === cleanCode || u.serialNumber.toLowerCase() === cleanCode.toLowerCase()
        );
        if (foundUnit) {
          if (foundUnit.status === 'Sold') {
            return { product: p, matchedSerial: foundUnit.serialNumber, error: `S/N: ${foundUnit.serialNumber} is already sold to another customer!` };
          }
          if (foundUnit.status === 'In Repair') {
            return { product: p, matchedSerial: foundUnit.serialNumber, error: `S/N: ${foundUnit.serialNumber} is currently in repair!` };
          }
          return { product: p, matchedSerial: foundUnit.serialNumber };
        }
      }
    }

    return null;
  };

  const handleQrCodeScanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    let qrCodeTrimmed = posQrCode.trim();
    if (!qrCodeTrimmed) return;
    try {
      if (qrCodeTrimmed.includes('productId=')) {
        const url = new URL(qrCodeTrimmed);
        qrCodeTrimmed = url.searchParams.get('productId') || qrCodeTrimmed;
      }
    } catch(e) {}
    const result = findProductByUnitId(qrCodeTrimmed);

    if (result) {
      if (result.error) {
        setPosErrorMessage(result.error);
        setPosSuccessMessage('');
        setTimeout(() => setPosErrorMessage(''), 5000);
        return;
      }
      const { product: foundProduct, matchedSerial } = result;

      setPosCart(prev => {
        const existingIndex = prev.findIndex(item => item.product.id === foundProduct.id);
        
        if (existingIndex > -1) {
          const existingItem = prev[existingIndex];
          let updatedSerials = existingItem.selectedSerials ? [...existingItem.selectedSerials] : [];
          
          if (foundProduct.isSerialized) {
            if (matchedSerial) {
              if (!updatedSerials.includes(matchedSerial)) {
                updatedSerials.push(matchedSerial);
              } else {
                setPosErrorMessage(`S/N: ${matchedSerial} is already in the billing list!`);
                setTimeout(() => setPosErrorMessage(''), 4000);
                return prev;
              }
            } else {
              // Auto-add next available serial number
              const available = foundProduct.serialNumbers?.find(
                u => u.status === 'Available' && !updatedSerials.includes(u.serialNumber)
              );
              if (available) {
                updatedSerials.push(available.serialNumber);
              } else {
                setPosErrorMessage(`No more available serial numbers left in stock for ${foundProduct.name}!`);
                setTimeout(() => setPosErrorMessage(''), 4000);
                return prev;
              }
            }
          }

          const nextCart = [...prev];
          nextCart[existingIndex] = {
            ...existingItem,
            quantity: foundProduct.isSerialized ? updatedSerials.length : existingItem.quantity + 1,
            selectedSerials: updatedSerials
          };
          return nextCart;
        } else {
          let initialSerials: string[] = [];
          if (foundProduct.isSerialized) {
            if (matchedSerial) {
              initialSerials = [matchedSerial];
            } else {
              const available = foundProduct.serialNumbers?.find(u => u.status === 'Available');
              if (available) {
                initialSerials = [available.serialNumber];
              }
            }
          }

          return [...prev, {
            product: foundProduct,
            quantity: foundProduct.isSerialized ? Math.max(1, initialSerials.length) : 1,
            selectedSerials: initialSerials,
            price: foundProduct.price
          }];
        }
      });

      setPosQrCode('');
      setPosSuccessMessage(`Scanned successfully: ${foundProduct.name}${matchedSerial ? ` (S/N: ${matchedSerial})` : ''}`);
      setPosErrorMessage('');
      setTimeout(() => setPosSuccessMessage(''), 4000);
    } else {
      setPosErrorMessage(`Could not find product or unique S/N matching QR Code: "${qrCodeTrimmed}"`);
      setPosSuccessMessage('');
    }
  };

  const handleSimulateScan = (qrCode: string) => {
    const result = findProductByUnitId(qrCode);
    if (result) {
      if (result.error) {
        setPosErrorMessage(result.error);
        setPosSuccessMessage('');
        setTimeout(() => setPosErrorMessage(''), 5000);
        return;
      }
      const { product: foundProduct, matchedSerial } = result;
      setPosCart(prev => {
        const existingIndex = prev.findIndex(item => item.product.id === foundProduct.id);
        
        if (existingIndex > -1) {
          const existingItem = prev[existingIndex];
          let updatedSerials = existingItem.selectedSerials ? [...existingItem.selectedSerials] : [];
          
          if (foundProduct.isSerialized) {
            if (matchedSerial) {
              if (!updatedSerials.includes(matchedSerial)) {
                updatedSerials.push(matchedSerial);
              }
            } else {
              const available = foundProduct.serialNumbers?.find(
                u => u.status === 'Available' && !updatedSerials.includes(u.serialNumber)
              );
              if (available) {
                updatedSerials.push(available.serialNumber);
              }
            }
          }

          const nextCart = [...prev];
          nextCart[existingIndex] = {
            ...existingItem,
            quantity: foundProduct.isSerialized ? updatedSerials.length : existingItem.quantity + 1,
            selectedSerials: updatedSerials
          };
          return nextCart;
        } else {
          let initialSerials: string[] = [];
          if (foundProduct.isSerialized) {
            if (matchedSerial) {
              initialSerials = [matchedSerial];
            } else {
              const available = foundProduct.serialNumbers?.find(u => u.status === 'Available');
              if (available) {
                initialSerials = [available.serialNumber];
              }
            }
          }

          return [...prev, {
            product: foundProduct,
            quantity: foundProduct.isSerialized ? Math.max(1, initialSerials.length) : 1,
            selectedSerials: initialSerials,
            price: foundProduct.price
          }];
        }
      });
      setPosSuccessMessage(`Simulated scan: ${foundProduct.name}${matchedSerial ? ` (S/N: ${matchedSerial})` : ''} added to cart.`);
      setPosErrorMessage('');
      setTimeout(() => setPosSuccessMessage(''), 4000);
    }
  };

  const loadImage = (file: File): Promise<HTMLImageElement> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = (err) => {
        URL.revokeObjectURL(url);
        reject(err);
      };
      img.src = url;
    });
  };

  const canvasToBlob = (canvas: HTMLCanvasElement): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("Canvas conversion to Blob failed"));
        }
      }, 'image/png');
    });
  };

  const preprocessImage = (img: HTMLImageElement, contrastFactor: number = 2.0): HTMLCanvasElement => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;

    let width = img.width;
    let height = img.height;
    const maxDim = 800;
    if (width > maxDim || height > maxDim) {
      if (width > height) {
        height = Math.round((height * maxDim) / width);
        width = maxDim;
      } else {
        width = Math.round((width * maxDim) / height);
        height = maxDim;
      }
    }

    canvas.width = width;
    canvas.height = height;
    ctx.drawImage(img, 0, 0, width, height);

    try {
      const imgData = ctx.getImageData(0, 0, width, height);
      const data = imgData.data;

      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];

        const gray = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        let v = (gray - 128) * contrastFactor + 128;
        const finalVal = v > 128 ? 255 : 0;

        data[i] = finalVal;
        data[i + 1] = finalVal;
        data[i + 2] = finalVal;
      }

      ctx.putImageData(imgData, 0, 0);
    } catch (e) {
      console.error("Error preprocessing image:", e);
    }

    return canvas;
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingQR(true);
    setPosErrorMessage('');

    try {
      const html5QrCode = new Html5Qrcode("hidden-qr-upload-reader");

      // Stage 1: Try scanning the original raw file
      try {
        const decodedText = await html5QrCode.scanFile(file, false);
        handleLiveQrCodeScan(decodedText);
        try { html5QrCode.clear(); } catch(e) {}
        setIsUploadingQR(false);
        if (qrUploadRef.current) qrUploadRef.current.value = '';
        return;
      } catch (err) {
        console.warn("Original file scan failed, attempting image enhancement...", err);
      }

      // Stage 2: Enhancing image with binarization & high contrast
      try {
        const img = await loadImage(file);
        const canvas = preprocessImage(img, 1.8);
        const blob = await canvasToBlob(canvas);
        const processedFile = new File([blob], "processed.png", { type: "image/png" });

        const decodedText = await html5QrCode.scanFile(processedFile, false);
        handleLiveQrCodeScan(decodedText);
        try { html5QrCode.clear(); } catch(e) {}
        setIsUploadingQR(false);
        if (qrUploadRef.current) qrUploadRef.current.value = '';
        return;
      } catch (err) {
        console.warn("Enhanced image scan failed, trying alternative threshold...", err);
      }

      // Stage 3: Adaptive thresholding with different contrast factor
      try {
        const img = await loadImage(file);
        const canvas = preprocessImage(img, 2.5);
        const blob = await canvasToBlob(canvas);
        const processedFile = new File([blob], "processed_darker.png", { type: "image/png" });

        const decodedText = await html5QrCode.scanFile(processedFile, false);
        handleLiveQrCodeScan(decodedText);
        try { html5QrCode.clear(); } catch(e) {}
        setIsUploadingQR(false);
        if (qrUploadRef.current) qrUploadRef.current.value = '';
        return;
      } catch (err) {
        throw new Error("All image enhancement scanning stages failed.");
      }

    } catch (err) {
      setPosErrorMessage("Could not detect a QR code in the uploaded image. Please ensure the QR code is clear, well-lit, and not blurred.");
      setTimeout(() => setPosErrorMessage(''), 5000);
    } finally {
      setIsUploadingQR(false);
      if (qrUploadRef.current) qrUploadRef.current.value = '';
    }
  };

  const handleLiveQrCodeScan = (qrCodeStr: string) => {
    if (!qrCodeStr) return;
    let scannedId = qrCodeStr.trim();
    try {
      if (scannedId.includes('productId=')) {
        const url = new URL(scannedId);
        scannedId = url.searchParams.get('productId') || scannedId;
      }
    } catch (e) {
      // Not a valid URL, ignore
    }

    const result = findProductByUnitId(scannedId);

    if (result) {
      if (result.error) {
        setPosErrorMessage(result.error);
        setPosSuccessMessage('');
        setTimeout(() => setPosErrorMessage(''), 5000);
        return;
      }
      const { product: foundProduct, matchedSerial } = result;

      setPosCart(prev => {
        const existingIndex = prev.findIndex(item => item.product.id === foundProduct.id);
        
        if (existingIndex > -1) {
          const existingItem = prev[existingIndex];
          let updatedSerials = existingItem.selectedSerials ? [...existingItem.selectedSerials] : [];
          
          if (foundProduct.isSerialized) {
            if (matchedSerial) {
              if (!updatedSerials.includes(matchedSerial)) {
                updatedSerials.push(matchedSerial);
              }
            } else {
              const available = foundProduct.serialNumbers?.find(
                u => u.status === 'Available' && !updatedSerials.includes(u.serialNumber)
              );
              if (available) {
                updatedSerials.push(available.serialNumber);
              }
            }
          }

          const nextCart = [...prev];
          nextCart[existingIndex] = {
            ...existingItem,
            quantity: foundProduct.isSerialized ? updatedSerials.length : existingItem.quantity + 1,
            selectedSerials: updatedSerials
          };
          return nextCart;
        } else {
          let initialSerials: string[] = [];
          if (foundProduct.isSerialized) {
            if (matchedSerial) {
              initialSerials = [matchedSerial];
            } else {
              const available = foundProduct.serialNumbers?.find(u => u.status === 'Available');
              if (available) {
                initialSerials = [available.serialNumber];
              }
            }
          }

          return [...prev, {
            product: foundProduct,
            quantity: foundProduct.isSerialized ? Math.max(1, initialSerials.length) : 1,
            selectedSerials: initialSerials,
            price: foundProduct.price
          }];
        }
      });

      // Show details to the salesman
      setScannedProductToShow(foundProduct);
      setScannedSerialToShow(matchedSerial || (foundProduct.isSerialized ? "First available S/N auto-selected" : null));
      
      setShowCameraScanner(false);
      setPosSuccessMessage(`Scanned: ${foundProduct.name} - Added to list & displayed specifications.`);
      setPosErrorMessage('');
      setTimeout(() => setPosSuccessMessage(''), 6000);
    } else {
      setPosErrorMessage(`Scanned code "${qrCodeStr}" but it does not match any registered product or serial number.`);
      setShowCameraScanner(false);
    }
  };

  const handleUpdatePosQty = (productId: string, delta: number) => {
    setPosCart(prev => prev.map(item => {
      if (item.product.id === productId) {
        const nextQty = item.quantity + delta;
        if (nextQty <= 0) return null;

        let updatedSerials = item.selectedSerials ? [...item.selectedSerials] : [];
        if (item.product.isSerialized) {
          if (delta > 0) {
            const nextAvailable = item.product.serialNumbers?.find(
              u => u.status === 'Available' && !updatedSerials.includes(u.serialNumber)
            );
            if (nextAvailable) {
              updatedSerials.push(nextAvailable.serialNumber);
            } else {
              setPosErrorMessage(`Cannot add: All available S/N units of ${item.product.name} are already in your billing queue!`);
              setTimeout(() => setPosErrorMessage(''), 4000);
              return item;
            }
          } else {
            updatedSerials.pop();
          }
        }

        return {
          ...item,
          quantity: item.product.isSerialized ? updatedSerials.length : nextQty,
          selectedSerials: updatedSerials
        };
      }
      return item;
    }).filter(Boolean) as { product: Product; quantity: number; selectedSerials?: string[]; price?: number }[]);
  };

  const handleUpdatePosPrice = (productId: string, price: number) => {
    setPosCart(prev => prev.map(item => {
      if (item.product.id === productId) {
        return {
          ...item,
          price: price
        };
      }
      return item;
    }));
  };

  const handleRemovePosItem = (productId: string) => {
    setPosCart(prev => prev.filter(item => item.product.id !== productId));
  };

  const handlePosCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    if (posCart.length === 0) {
      setPosErrorMessage("POS cart is empty! Scan or select a product before checking out.");
      return;
    }

    let finalCustomerId = '';

    if (posCustomerOption === 'new') {
      if (!posNewCustName.trim()) {
        setPosErrorMessage("Please enter at least the Customer Name to register a new client.");
        return;
      }

      const preGenId = `cust-${Date.now()}`;
      const emailValue = posNewCustEmail.trim() || `${posNewCustName.toLowerCase().replace(/\s+/g, '')}@walkin.com`;
      const phoneValue = posNewCustPhone.trim() || 'No Mobile';
      const addressValue = posNewCustAddress.trim() || 'Store Front Counter';

      onAddCustomer({
        id: preGenId,
        name: posNewCustName.trim(),
        company: posNewCustomerType === 'b2b' ? posNewCustCompany.trim() : 'Individual Walk-in',
        email: emailValue,
        phone: phoneValue,
        address: addressValue,
        status: 'Active'
      });

      finalCustomerId = preGenId;
    } else {
      if (!posSelectedCustomerId) {
        setPosErrorMessage("Please select a valid customer from the directory.");
        return;
      }
      finalCustomerId = posSelectedCustomerId;
    }

    const cartTotal = posCart.reduce((sum, item) => sum + ((item.price !== undefined ? item.price : item.product.price) * item.quantity), 0);
    const invoiceItems = posCart.map(item => {
      const serialSuffix = item.selectedSerials && item.selectedSerials.length > 0
        ? ` [S/N: ${item.selectedSerials.join(', ')}]`
        : '';
      const finalPrice = item.price !== undefined ? item.price : item.product.price;
      return {
        description: `${item.product.name}${serialSuffix} (QR Code: ${item.product.sku})`,
        quantity: item.quantity,
        unitPrice: finalPrice,
        productId: item.product.id,
        soldSerials: item.selectedSerials
      };
    });

    const productSales = posCart.map(item => ({
      productId: item.product.id,
      quantity: item.quantity,
      soldSerials: item.selectedSerials
    }));

    const todayStr = new Date().toISOString().split('T')[0];

    let finalPaidAmount = 0;
    if (posPaymentStatus === 'Paid') {
      finalPaidAmount = cartTotal;
    } else if (posPaymentStatus === 'Partially Paid') {
      finalPaidAmount = Math.min(posPaidAmount, cartTotal);
    }

    onAddInvoice({
      customerId: finalCustomerId,
      date: posInvoiceDate,
      dueDate: posInvoiceDate,
      status: posPaymentStatus,
      totalAmount: cartTotal,
      paidAmount: finalPaidAmount,
      items: invoiceItems
    }, productSales);

    // Reset and celebrate success
    setPosCart([]);
    setPosQrCode('');
    setPosNewCustName('');
    setPosNewCustCompany('');
    setPosNewCustomerType('b2c');
    setPosNewCustPhone('');
    setPosNewCustEmail('');
    setPosNewCustAddress('');
    setPosInvoiceDate(new Date().toISOString().split('T')[0]);
    setPosPaymentStatus('Paid');
    setPosPaidAmount(0);
    setPosSuccessMessage("Invoice generated successfully! Transaction complete & client recorded.");
    setPosErrorMessage('');
    setTimeout(() => setPosSuccessMessage(''), 5000);
  };

  return (
    <div className="space-y-6 font-sans select-none" id="sales-manager-module">
      
      {/* Sales Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-200 pb-5" id="sales-header">
        <div className="text-left">
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">{t('sales.title')}</h1>
          <p className="text-xs text-slate-400">{t('sales.subtitle')}</p>
        </div>
        <div className="flex gap-2">
          {salesTab === 'invoices' && (
            <button
              id="btn-open-invoice-form"
              onClick={() => setShowAddInvoice(!showAddInvoice)}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-all shadow-md"
            >
              <Plus className="w-4 h-4" />
              <span>{showAddInvoice ? t('sales.view_invoices') : t('sales.add_invoice')}</span>
            </button>
          )}

          {salesTab === 'customers' && (
            <div className="flex gap-2 flex-wrap">
              <button
                id="btn-scan-warranty"
                type="button"
                onClick={() => setShowWarrantyScanner(true)}
                className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-all shadow-md"
              >
                <Camera className="w-4 h-4 text-indigo-200" />
                <span>📷 Scan QR Code (QR કોડ સ્કેન કરો)</span>
              </button>
              <button
                id="btn-open-customer-form"
                onClick={() => setShowAddCustomer(!showAddCustomer)}
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-all shadow-md"
              >
                <Plus className="w-4 h-4" />
                <span>{showAddCustomer ? t('sales.view_directory') : t('customers.add_customer')}</span>
              </button>
            </div>
          )}

          {salesTab === 'suppliers' && (
            <button
              id="btn-open-supplier-form"
              onClick={() => setShowAddSupplier(!showAddSupplier)}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-all shadow-md"
            >
              <Plus className="w-4 h-4" />
              <span>{showAddSupplier ? t('sales.view_directory') : t('inventory.add_supplier')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Sales KPI Summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5" id="sales-metrics-grid">
        {/* Receivables Card */}
        <div className="bg-gradient-to-br from-white to-rose-50/10 p-5 rounded-2xl border border-slate-200/80 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex items-center gap-5 hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 group">
          <div className="p-3.5 bg-rose-50 text-rose-600 rounded-2xl group-hover:scale-110 transition-transform duration-300">
            <IndianRupee className="w-5 h-5" />
          </div>
          <div className="text-left">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{t('sales.receivables')}</div>
            <div className="text-xl font-black text-slate-800 mt-1">₹{outstandingReceivables.toLocaleString('en-IN')}</div>
          </div>
        </div>

        {/* Pipeline Value Card */}
        <div className="bg-gradient-to-br from-white to-emerald-50/10 p-5 rounded-2xl border border-slate-200/80 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex items-center gap-5 hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 group">
          <div className="p-3.5 bg-emerald-50 text-emerald-600 rounded-2xl group-hover:scale-110 transition-transform duration-300">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div className="text-left">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{t('sales.pipeline_val')}</div>
            <div className="text-xl font-black text-slate-800 mt-1">₹{totalSalesVal.toLocaleString('en-IN')}</div>
          </div>
        </div>

        {/* Active Deals Card */}
        <div className="bg-gradient-to-br from-white to-blue-50/10 p-5 rounded-2xl border border-slate-200/80 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex items-center gap-5 hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 group">
          <div className="p-3.5 bg-blue-50 text-blue-600 rounded-2xl group-hover:scale-110 transition-transform duration-300">
            <Users className="w-5 h-5" />
          </div>
          <div className="text-left">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{t('sales.active_deals')}</div>
            <div className="text-xl font-black text-slate-800 mt-1">{leads.filter(l => l.status !== 'Won').length} {t('common.active')}</div>
          </div>
        </div>
      </div>

      {/* Refund KPI Summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-1" id="refund-metrics-grid">
        {/* Completed Refunds Card */}
        <div className="bg-gradient-to-br from-white to-emerald-50/20 p-5 rounded-2xl border border-emerald-100 shadow-[0_4px_20px_rgba(16,185,129,0.03)] flex items-center justify-between hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 group">
          <div className="flex items-center gap-5">
            <div className="p-3.5 bg-emerald-100/50 text-emerald-600 rounded-2xl group-hover:scale-110 transition-transform duration-300">
              <CheckCircle className="w-5 h-5" />
            </div>
            <div className="text-left">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Completed Refunds</div>
              <div className="text-xl font-black text-emerald-700 mt-1">₹{completedRefundsVal.toLocaleString('en-IN')}</div>
            </div>
          </div>
          <div className="text-right">
            <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold px-2.5 py-1 rounded-full shadow-sm">
              {completedRefundsCount} {completedRefundsCount === 1 ? 'Refund' : 'Refunds'} Paid
            </span>
          </div>
        </div>

        {/* Pending Refunds Card */}
        <div className="bg-gradient-to-br from-white to-amber-50/20 p-5 rounded-2xl border border-amber-100 shadow-[0_4px_20px_rgba(245,158,11,0.03)] flex items-center justify-between hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 group">
          <div className="flex items-center gap-5">
            <div className="p-3.5 bg-amber-100/50 text-amber-600 rounded-2xl group-hover:scale-110 transition-transform duration-300">
              <Clock className="w-5 h-5" />
            </div>
            <div className="text-left">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Pending Refunds</div>
              <div className="text-xl font-black text-amber-700 mt-1">₹{pendingRefundsVal.toLocaleString('en-IN')}</div>
            </div>
          </div>
          <div className="text-right">
            <span className="bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold px-2.5 py-1 rounded-full shadow-sm">
              {pendingRefundsCount} {pendingRefundsCount === 1 ? 'Refund' : 'Refunds'} Pending
            </span>
          </div>
        </div>
      </div>

      {/* MODULE SECTION SUB-TABS SELECTOR */}
      <div className="flex border-b border-slate-200" id="sales-sub-tabs">
        {[
          { 
            id: 'invoices', 
            label: t('sales.all_invoices'), 
            count: invoices.length + (replacements || []).filter(r => 
              r.replacementPrice !== undefined && 
              r.originalPrice !== undefined && 
              (r.replacementPrice - r.originalPrice) > 0
            ).length 
          },
          { id: 'leads', label: t('sales.leads_pipeline'), count: leads.length },
          { id: 'customers', label: t('sales.customer_directory'), count: customers.length },
          { id: 'suppliers', label: t('sales.supplier_directory'), count: suppliers.length },
          { id: 'quotations', label: t('sales.quotations_board'), count: quotations.length }
        ].map(tab => (
          <button
            key={tab.id}
            id={`subtab-${tab.id}`}
            onClick={() => {
              setSalesTab(tab.id as any);
              setShowAddInvoice(false);
              setShowAddCustomer(false);
              setShowAddSupplier(false);
            }}
            className={`px-5 py-3 text-xs font-semibold border-b-2 transition-all flex items-center gap-2 ${salesTab === tab.id ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
          >
            <span>{tab.label}</span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${salesTab === tab.id ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-500'}`}>{tab.count}</span>
          </button>
        ))}
      </div>

      {/* CREATE INVOICE FORM */}
      {showAddInvoice && salesTab === 'invoices' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm animate-in fade-in slide-in-from-top-4 duration-200" id="add-invoice-form-panel">
          
          <div className="border-b border-slate-100 pb-3 mb-5 flex flex-col sm:flex-row justify-between sm:items-center gap-3 text-left">
            <div>
              <h3 className="text-sm font-bold text-slate-800">
                ⚡ Quick QR Code POS Billing
              </h3>
              <p className="text-[10px] text-slate-400 font-mono">
                Scan product qrCodes to instantly bill walk-in/corporate customers and log sales.
              </p>
            </div>
          </div>

          {posSuccessMessage && (
            <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold rounded-xl flex items-center gap-2 animate-pulse">
              <Check className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <span>{posSuccessMessage}</span>
            </div>
          )}
          {posErrorMessage && (
            <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold rounded-xl flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-600 animate-ping flex-shrink-0" />
              <span>{posErrorMessage}</span>
            </div>
          )}

          {invoiceMode === 'pos' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-left">
              
              {/* LEFT COLUMN: SCANNER & CART (SPAN 7) */}
              <div className="lg:col-span-7 space-y-5">
                
                {/* BARCODE SCANNER FORM */}
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                  <div className="flex justify-between items-center flex-wrap gap-2">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-2">
                      <ScanLine className="w-4 h-4 text-blue-600" />
                      <span>Scan Product QR Code / Type SKU</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => qrUploadRef.current?.click()}
                        disabled={isUploadingQR}
                        className="flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold px-3 py-1.5 rounded-xl transition-all shadow-sm cursor-pointer border border-slate-200"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>{isUploadingQR ? 'Scanning...' : 'Upload QR'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowCameraScanner(true)}
                        className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-bold px-3 py-1.5 rounded-xl transition-all shadow-sm cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>📹 Open Live Camera</span>
                      </button>
                    </div>
                  </div>
                  <input type="file" ref={qrUploadRef} accept="image/*" className="hidden" onChange={handleFileUpload} />
                  <div id="hidden-qr-upload-reader" style={{ display: 'none' }}></div>
                  <form onSubmit={handleQrCodeScanSubmit} className="relative">
                    <input
                      id="pos-qrCode-input"
                      type="text"
                      value={posQrCode}
                      onChange={(e) => setPosQrCode(e.target.value)}
                      placeholder="Scan QR Code or enter Product ID..."
                      autoFocus
                      className="w-full pl-10 pr-24 py-3 bg-white border border-slate-200 focus:border-blue-500 rounded-xl text-xs text-slate-800 font-mono outline-none shadow-inner transition-all"
                    />
                    <div className="absolute left-3.5 top-3.5">
                      <QrCode className="w-4 h-4 text-slate-400" />
                    </div>
                    <button
                      type="submit"
                      className="absolute right-2 top-2 bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-bold px-3 py-1.5 rounded-lg transition-all"
                    >
                      Scan Item
                    </button>
                  </form>
                </div>

                {/* LIVE CART / SCANNED ITEMS */}
                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                  <div className="bg-slate-50 px-4 py-3 border-b border-slate-100 flex justify-between items-center">
                    <span className="text-xs font-bold text-slate-700 flex items-center gap-2">
                      <ShoppingBag className="w-4 h-4 text-blue-600" />
                      <span>POS Cart Items ({posCart.reduce((sum, i) => sum + i.quantity, 0)})</span>
                    </span>
                    {posCart.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setPosCart([])}
                        className="text-[10px] font-semibold text-rose-600 hover:text-rose-500 flex items-center gap-1"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Reset Cart</span>
                      </button>
                    )}
                  </div>

                  {posCart.length === 0 ? (
                    <div className="p-8 text-center flex flex-col items-center justify-center space-y-3">
                      <div className="p-3 bg-blue-50 text-blue-500 rounded-full">
                        <QrCode className="w-8 h-8 animate-pulse" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-700">Awaiting Scanner Input...</p>
                        <p className="text-[10px] text-slate-400 max-w-xs mt-1">Please scan a qrCode with your physical scanner or tap a mock SKU tag above to populate this sales invoice instantly.</p>
                      </div>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 max-h-[320px] overflow-y-auto">
                      {posCart.map(item => (
                        <div key={item.product.id} className="p-4 flex items-center justify-between gap-4 hover:bg-slate-50/50 transition-colors">
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-slate-800 truncate">{item.product.name}</p>
                            <p className="text-[10px] text-slate-400 font-mono">QR Code: {item.product.sku} | SKU: {item.product.sku}</p>
                            {item.selectedSerials && item.selectedSerials.length > 0 && (
                              <div className="mt-1 flex flex-wrap gap-1">
                                {item.selectedSerials.map(sn => {
                                  const unitDetails = item.product.serialNumbers?.find(u => u.serialNumber === sn || u.mfgNumber === sn || u.id === sn);
                                  return (
                                    <span key={sn} className="px-1.5 py-0.5 bg-indigo-50 text-indigo-600 border border-indigo-100 rounded text-[9px] font-bold font-mono inline-flex items-center gap-1.5">
                                      <span>S/N: {sn}</span>
                                      {unitDetails?.mfgNumber && (
                                        <span className="text-[8px] text-indigo-500 font-medium border-l border-indigo-200 pl-1.5">
                                          Mfg No: {unitDetails.mfgNumber}
                                        </span>
                                      )}
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                          
                          {/* Qty Controls */}
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => handleUpdatePosQty(item.product.id, -1)}
                              className="w-6 h-6 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold rounded-lg flex items-center justify-center text-xs transition-all"
                            >
                              -
                            </button>
                            <span className="text-xs font-bold text-slate-800 w-4 text-center">{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() => handleUpdatePosQty(item.product.id, 1)}
                              className="w-6 h-6 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold rounded-lg flex items-center justify-center text-xs transition-all"
                            >
                              +
                            </button>
                          </div>

                          {/* Price (Manual Input) */}
                          <div className="flex flex-col text-right min-w-[110px] space-y-1">
                            <div className="flex items-center gap-1.5 justify-end">
                              <span className="text-[10px] text-slate-400 font-bold">₹</span>
                              <input
                                type="number"
                                value={item.price !== undefined ? item.price : item.product.price}
                                onChange={(e) => handleUpdatePosPrice(item.product.id, Number(e.target.value))}
                                className="w-20 px-1.5 py-1 text-xs font-bold text-slate-800 text-right bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 rounded-lg outline-none transition-all"
                                placeholder="Price"
                                min={0}
                              />
                            </div>
                            <p className="text-[9px] text-slate-400 font-mono">
                              Total: ₹{((item.price !== undefined ? item.price : item.product.price) * item.quantity).toLocaleString('en-IN')}
                            </p>
                          </div>

                          {/* Remove Button */}
                          <button
                            type="button"
                            onClick={() => handleRemovePosItem(item.product.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-all"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {posCart.length > 0 && (
                    <div className="bg-slate-50 p-4 border-t border-slate-100 flex justify-between items-center">
                      <span className="text-xs font-bold text-slate-600">Cart Net Subtotal:</span>
                      <span className="text-sm font-extrabold text-blue-700 bg-blue-50 px-3 py-1.5 rounded-xl border border-blue-100">
                        ₹{posCart.reduce((sum, item) => sum + ((item.price !== undefined ? item.price : item.product.price) * item.quantity), 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* RIGHT COLUMN: CUSTOMER SELECTION & COMPLETE BUTTON (SPAN 5) */}
              <div className="lg:col-span-5 bg-slate-50/50 p-5 rounded-2xl border border-slate-200 flex flex-col justify-between">
                
                <form onSubmit={handlePosCheckout} className="space-y-4">
                  {/* Section Title */}
                  <div className="border-b border-slate-200 pb-2.5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Customer Association</span>
                  </div>

                  {/* Customer Type Choice Toggle */}
                  <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setPosCustomerOption('new')}
                      className={`py-1.5 text-[10px] font-bold rounded-lg transition-all flex items-center justify-center gap-1 ${posCustomerOption === 'new' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500'}`}
                    >
                      <Plus className="w-3 h-3" />
                      <span>New Client Profile</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPosCustomerOption('existing')}
                      className={`py-1.5 text-[10px] font-bold rounded-lg transition-all flex items-center justify-center gap-1 ${posCustomerOption === 'existing' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500'}`}
                    >
                      <Users className="w-3 h-3" />
                      <span>Existing Client</span>
                    </button>
                  </div>

                  {/* Client Form fields depending on choice */}
                  {posCustomerOption === 'new' ? (
                    <div className="space-y-3 animate-in fade-in duration-200">
                      {/* B2B vs B2C Toggle Choice inside new customer */}
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">New Customer Profile Type</label>
                        <div className="grid grid-cols-2 gap-1.5 bg-slate-200/60 p-0.5 rounded-lg border border-slate-200">
                          <button
                            type="button"
                            onClick={() => setPosNewCustomerType('b2c')}
                            className={`py-1 text-[9px] font-extrabold rounded transition-all flex items-center justify-center gap-1 ${posNewCustomerType === 'b2c' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                          >
                            <span>B2C (Individual Walk-in)</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPosNewCustomerType('b2b')}
                            className={`py-1 text-[9px] font-extrabold rounded transition-all flex items-center justify-center gap-1 ${posNewCustomerType === 'b2b' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                          >
                            <span>B2B (Corporate Client)</span>
                          </button>
                        </div>
                      </div>

                      {/* Company Name (for B2B) */}
                      {posNewCustomerType === 'b2b' && (
                        <div className="space-y-1 animate-in slide-in-from-top-2">
                          <label className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                            <span>Company / Business Name</span>
                            <span className="text-rose-500 font-bold">*</span>
                          </label>
                          <input
                            id="pos-cust-company"
                            type="text"
                            required
                            value={posNewCustCompany}
                            onChange={(e) => setPosNewCustCompany(e.target.value)}
                            placeholder="E.g. Maruti Suzuki India Ltd."
                            className="w-full bg-white border border-slate-200 focus:border-blue-500 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none transition-all font-semibold"
                          />
                        </div>
                      )}
                      {/* Name */}
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                          <span>Customer Name</span>
                          <span className="text-rose-500 font-bold">*</span>
                        </label>
                        <input
                          id="pos-cust-name"
                          type="text"
                          required
                          value={posNewCustName}
                          onChange={(e) => setPosNewCustName(e.target.value)}
                          placeholder="E.g. Jignesh Shah"
                          className="w-full bg-white border border-slate-200 focus:border-blue-500 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none transition-all"
                        />
                      </div>

                      {/* Mobile number */}
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-slate-500">Mobile / Contact Number</label>
                        <input
                          id="pos-cust-phone"
                          type="text"
                          value={posNewCustPhone}
                          onChange={(e) => setPosNewCustPhone(e.target.value)}
                          placeholder="E.g. +91 99887 76655"
                          className="w-full bg-white border border-slate-200 focus:border-blue-500 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none transition-all"
                        />
                      </div>

                      {/* Email */}
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-slate-500">Email Address (Optional)</label>
                        <input
                          id="pos-cust-email"
                          type="email"
                          value={posNewCustEmail}
                          onChange={(e) => setPosNewCustEmail(e.target.value)}
                          placeholder="E.g. jignesh@gmail.com"
                          className="w-full bg-white border border-slate-200 focus:border-blue-500 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none transition-all"
                        />
                      </div>

                      {/* Address */}
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-slate-500">Billing / Home Address (Optional)</label>
                        <input
                          id="pos-cust-address"
                          type="text"
                          value={posNewCustAddress}
                          onChange={(e) => setPosNewCustAddress(e.target.value)}
                          placeholder="E.g. Gota, Ahmedabad, Gujarat"
                          className="w-full bg-white border border-slate-200 focus:border-blue-500 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none transition-all"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3 animate-in fade-in duration-200">
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-slate-500">Select Customer from Directory</label>
                        <select
                          id="pos-cust-select"
                          value={posSelectedCustomerId}
                          onChange={(e) => setPosSelectedCustomerId(e.target.value)}
                          className="w-full bg-white border border-slate-200 focus:border-blue-500 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none transition-all"
                        >
                          {customers.map(c => (
                            <option key={c.id} value={c.id}>{c.name} ({c.company})</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  {/* Payment Status Dropdown for POS */}
                  <div className="pt-3 border-t border-slate-200 space-y-3">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5 text-blue-700">
                        <Calendar className="w-3.5 h-3.5" />
                        Invoice Date (Backdate for Warranty Demo)
                      </label>
                      <input
                        id="pos-invoice-date"
                        type="date"
                        value={posInvoiceDate}
                        onChange={(e) => setPosInvoiceDate(e.target.value)}
                        className="w-full bg-blue-50/50 border border-blue-100 focus:border-blue-500 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none transition-all font-bold font-mono"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">Payment Status</label>
                      <select
                        id="pos-payment-status-select"
                        value={posPaymentStatus}
                        onChange={(e) => {
                          const val = e.target.value as 'Paid' | 'Unpaid' | 'Partially Paid';
                          setPosPaymentStatus(val);
                          const total = posCart.reduce((sum, item) => sum + ((item.price !== undefined ? item.price : item.product.price) * item.quantity), 0);
                          if (val === 'Paid') {
                            setPosPaidAmount(total);
                          } else if (val === 'Unpaid') {
                            setPosPaidAmount(0);
                          } else {
                            setPosPaidAmount(Math.round(total / 2)); // dynamic prefill as half
                          }
                        }}
                        className="w-full bg-white border border-slate-200 focus:border-blue-500 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none transition-all font-semibold"
                      >
                        <option value="Paid">🟢 Paid (Rokda / Cash-Card)</option>
                        <option value="Unpaid">🔴 Unpaid (Udhari / Credit)</option>
                        <option value="Partially Paid">🟡 Partially Paid</option>
                      </select>
                    </div>

                    {posPaymentStatus === 'Partially Paid' && (
                      <div className="space-y-1 animate-in fade-in duration-150">
                        <label className="text-xs font-semibold text-slate-500">Amount Paid (₹)</label>
                        <input
                          id="pos-paid-amount-input"
                          type="number"
                          required
                          min={0}
                          max={posCart.reduce((sum, item) => sum + ((item.price !== undefined ? item.price : item.product.price) * item.quantity), 0)}
                          value={posPaidAmount}
                          onChange={(e) => setPosPaidAmount(Number(e.target.value))}
                          className="w-full bg-white border border-slate-200 focus:border-blue-500 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none font-mono font-bold transition-all"
                        />
                      </div>
                    )}
                  </div>

                  {/* Summary breakdown box */}
                  <div className="mt-5 pt-4 border-t border-slate-200 space-y-2 text-xs">
                    <div className="flex justify-between text-slate-500">
                      <span>Total Scanned Items:</span>
                      <span className="font-bold text-slate-700">{posCart.reduce((sum, item) => sum + item.quantity, 0)} Pcs</span>
                    </div>
                    <div className="flex justify-between text-slate-500">
                      <span>Standard G.S.T. / Tax:</span>
                      <span className="font-bold text-emerald-600">Inclusive</span>
                    </div>
                    <div className="flex justify-between text-slate-500">
                      <span>POS Settlement:</span>
                      <span className={`font-bold ${
                        posPaymentStatus === 'Paid' ? 'text-emerald-600' : posPaymentStatus === 'Unpaid' ? 'text-rose-600' : 'text-amber-600'
                      }`}>
                        {posPaymentStatus === 'Paid' ? 'Full Payment' : posPaymentStatus === 'Unpaid' ? 'Unpaid / Credit' : `Partial (Received ₹${posPaidAmount.toLocaleString('en-IN')})`}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-800 font-bold border-t border-dashed border-slate-200 pt-2 text-sm">
                      <span>Final Payable:</span>
                      <span className="text-base text-blue-700 font-extrabold">
                        ₹{posCart.reduce((sum, item) => sum + ((item.price !== undefined ? item.price : item.product.price) * item.quantity), 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>

                  {/* Submit Action Buttons */}
                  <div className="pt-4 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPosCart([]);
                        setShowAddInvoice(false);
                      }}
                      className="w-1/3 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-xs font-semibold text-center transition-all"
                    >
                      Discard
                    </button>
                    <button
                      id="pos-checkout-btn"
                      type="submit"
                      className="w-2/3 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-md flex items-center justify-center gap-1.5 transition-all"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>Complete Sale / Add Bill</span>
                    </button>
                  </div>
                </form>

              </div>
            </div>
          ) : (
            <form onSubmit={handleInvoiceSubmit} className="space-y-4 text-left">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Customer */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500">Corporate Account</label>
                  <select
                    id="invoice-form-customer"
                    value={selectedCustomerId}
                    onChange={(e) => setSelectedCustomerId(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all"
                  >
                    {customers.map(c => (
                      <option key={c.id} value={c.id}>{c.name} ({c.company})</option>
                    ))}
                  </select>
                </div>

                {/* Date */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500">Invoice Date</label>
                  <input
                    id="invoice-form-date"
                    type="date"
                    required
                    value={invoiceDate}
                    onChange={(e) => setInvoiceDate(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all"
                  />
                </div>

                {/* Due Date */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500">Payment Due Date</label>
                  <input
                    id="invoice-form-duedate"
                    type="date"
                    required
                    value={invoiceDueDate}
                    onChange={(e) => setInvoiceDueDate(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all"
                  />
                </div>
              </div>

              {/* Payment Settlement Status Option */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Payment Status</label>
                  <select
                    id="invoice-form-status-select"
                    value={invoiceStatus}
                    onChange={(e) => {
                      const val = e.target.value as 'Paid' | 'Unpaid' | 'Partially Paid';
                      setInvoiceStatus(val);
                      const total = item1Qty * item1Price;
                      if (val === 'Paid') {
                        setInvoicePaidAmount(total);
                      } else if (val === 'Unpaid') {
                        setInvoicePaidAmount(0);
                      } else {
                        setInvoicePaidAmount(Math.round(total / 2));
                      }
                    }}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all font-semibold"
                  >
                    <option value="Paid">🟢 Paid (Rokda / Full Payment)</option>
                    <option value="Unpaid">🔴 Unpaid (Udhari / Due)</option>
                    <option value="Partially Paid">🟡 Partially Paid</option>
                  </select>
                </div>

                {invoiceStatus === 'Partially Paid' && (
                  <div className="space-y-1 animate-in fade-in duration-150">
                    <label className="text-xs font-semibold text-slate-500">Amount Paid (₹)</label>
                    <input
                      id="invoice-form-paid-amount-input"
                      type="number"
                      required
                      min={0}
                      max={item1Qty * item1Price}
                      value={invoicePaidAmount}
                      onChange={(e) => setInvoicePaidAmount(Number(e.target.value))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all font-mono font-bold"
                    />
                  </div>
                )}
              </div>

              {/* Line Item */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-3">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Line Item #1 (Hardware & Consultancy)</span>
                
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2 space-y-1">
                    <label className="text-xs font-semibold text-slate-500">Item Description</label>
                    <input
                      id="invoice-form-item-desc"
                      type="text"
                      required
                      value={item1Desc}
                      onChange={(e) => setItem1Desc(e.target.value)}
                      placeholder="E.g. Digital Flow Meter DFM-500 Calibration"
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 transition-all"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-500">Qty</label>
                      <input
                        id="invoice-form-item-qty"
                        type="number"
                        required
                        min={1}
                        value={item1Qty}
                        onChange={(e) => setItem1Qty(Number(e.target.value))}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 transition-all"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-500">Price (₹)</label>
                      <input
                        id="invoice-form-item-price"
                        type="number"
                        required
                        value={item1Price}
                        onChange={(e) => setItem1Price(Number(e.target.value))}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 transition-all"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
                <div className="flex justify-between items-center text-xs text-slate-600">
                  <span>Gross Valuation Calculated:</span>
                  <span className="font-bold text-slate-800">₹{(item1Qty * item1Price).toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between items-center text-xs text-slate-600">
                  <span>Settlement Status:</span>
                  <span className={`font-bold ${
                    invoiceStatus === 'Paid' ? 'text-emerald-600' : invoiceStatus === 'Unpaid' ? 'text-rose-600' : 'text-amber-600'
                  }`}>
                    {invoiceStatus === 'Paid' ? 'Paid Full (🟢)' : invoiceStatus === 'Unpaid' ? 'Unpaid Credit (🔴)' : `Partially Paid (🟡 ₹${invoicePaidAmount.toLocaleString('en-IN')})`}
                  </span>
                </div>
                <div className="flex justify-between items-center border-t border-slate-200 pt-2">
                  <span className="text-xs font-bold text-slate-700">Remaining Balance Outstanding:</span>
                  <span className="text-base font-extrabold text-slate-900">
                    ₹{((item1Qty * item1Price) - (invoiceStatus === 'Paid' ? (item1Qty * item1Price) : invoiceStatus === 'Unpaid' ? 0 : invoicePaidAmount)).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddInvoice(false)}
                  className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-xl text-xs font-semibold"
                >
                  Cancel Bill
                </button>
                <button
                  id="btn-submit-invoice"
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold shadow-md"
                >
                  Confirm & Issue Invoice
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* CREATE NEW CUSTOMER FORM */}
      {showAddCustomer && salesTab === 'customers' && (
        <form onSubmit={handleCustomerSubmit} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4 text-left animate-in fade-in duration-200" id="add-customer-form-panel">
          <div className="border-b border-slate-100 pb-3 flex flex-col sm:flex-row justify-between sm:items-center gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-800">Add Customer Record</h3>
              <p className="text-[10px] text-slate-400 font-mono">Registers corporate accounts or individual walk-in clients.</p>
            </div>
            
            {/* Customer Type Segment Control */}
            <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setCustomerType('Corporate')}
                className={`px-3 py-1.5 text-[10px] font-bold rounded-lg transition-all ${customerType === 'Corporate' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
              >
                Corporate B2B
              </button>
              <button
                type="button"
                onClick={() => setCustomerType('Local')}
                className={`px-3 py-1.5 text-[10px] font-bold rounded-lg transition-all ${customerType === 'Local' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
              >
                Local / Walk-in B2C
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500">
                {customerType === 'Corporate' ? 'Contact Representative Name' : 'Customer Full Name'}
              </label>
              <input
                id="form-customer-name"
                type="text"
                required
                value={custName}
                onChange={(e) => setCustName(e.target.value)}
                placeholder={customerType === 'Corporate' ? "Rajiv Mehra" : "Amit Patel"}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500">
                {customerType === 'Corporate' ? 'Corporate Brand / Company' : 'Business Name (Optional)'}
              </label>
              <input
                id="form-customer-company"
                type="text"
                required={customerType === 'Corporate'}
                value={custCompany}
                onChange={(e) => setCustCompany(e.target.value)}
                placeholder={customerType === 'Corporate' ? "Tata Steel Ltd" : "E.g. Local Retail Store (Optional)"}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500">
                {customerType === 'Corporate' ? 'Work Email' : 'Email Address (Optional)'}
              </label>
              <input
                id="form-customer-email"
                type="email"
                required={customerType === 'Corporate'}
                value={custEmail}
                onChange={(e) => setCustEmail(e.target.value)}
                placeholder={customerType === 'Corporate' ? "rajiv@tatasteel.com" : "amit@gmail.com"}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500">
                {customerType === 'Corporate' ? 'Direct Telephone' : 'Mobile Number (Optional)'}
              </label>
              <input
                id="form-customer-phone"
                type="text"
                required={customerType === 'Corporate'}
                value={custPhone}
                onChange={(e) => setCustPhone(e.target.value)}
                placeholder={customerType === 'Corporate' ? "+91 22 9845 0012" : "+91 98765 43210"}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all"
              />
            </div>

            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs font-semibold text-slate-500">
                {customerType === 'Corporate' ? 'Registered Office Address' : 'Billing / Home Address (Optional)'}
              </label>
              <input
                id="form-customer-address"
                type="text"
                required={customerType === 'Corporate'}
                value={custAddress}
                onChange={(e) => setCustAddress(e.target.value)}
                placeholder={customerType === 'Corporate' ? "Fort Complex, Bombay, Maharashtra" : "E.g. SG Highway, Ahmedabad, Gujarat"}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowAddCustomer(false)}
              className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-xl text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              id="btn-submit-customer"
              type="submit"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold shadow-md"
            >
              Confirm Account Add
            </button>
          </div>
        </form>
      )}

      {/* CREATE NEW SUPPLIER FORM */}
      {showAddSupplier && salesTab === 'suppliers' && (
        <form onSubmit={handleSupplierSubmit} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4 text-left animate-in fade-in duration-200" id="add-supplier-form-panel">
          <div className="border-b border-slate-100 pb-3 flex justify-between items-center">
            <div>
              <h3 className="text-sm font-bold text-slate-800">Add Supplier Record</h3>
              <p className="text-[10px] text-slate-400 font-mono">Registers power equipment, stabilizer parts, or battery suppliers.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500">Supplier Company Name *</label>
              <input
                id="form-supplier-name"
                type="text"
                required
                value={supName}
                onChange={(e) => setSupName(e.target.value)}
                placeholder="E.g. Nexus Energy Solutions"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all font-medium"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500">Contact Representative Name</label>
              <input
                id="form-supplier-contact"
                type="text"
                value={supContact}
                onChange={(e) => setSupContact(e.target.value)}
                placeholder="E.g. Rajesh Kumar"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all font-medium"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500">Email Address</label>
              <input
                id="form-supplier-email"
                type="email"
                value={supEmail}
                onChange={(e) => setSupEmail(e.target.value)}
                placeholder="E.g. contact@nexusenergy.com"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all font-medium"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500">Contact Phone Number</label>
              <input
                id="form-supplier-phone"
                type="text"
                value={supPhone}
                onChange={(e) => setSupPhone(e.target.value)}
                placeholder="E.g. +91 98765 43210"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all font-medium"
              />
            </div>

            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs font-semibold text-slate-500">Supplier Office Address</label>
              <input
                id="form-supplier-address"
                type="text"
                value={supAddress}
                onChange={(e) => setSupAddress(e.target.value)}
                placeholder="E.g. GIDC Industrial Estate, Ahmedabad, Gujarat"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all font-medium"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowAddSupplier(false)}
              className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-xl text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              id="btn-submit-supplier-form"
              type="submit"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold shadow-md font-semibold"
            >
              Confirm Supplier Add
            </button>
          </div>
        </form>
      )}

      {/* SEARCH AND SEARCH TOOLBARS */}
      <div className="flex items-center gap-3 bg-white p-3 rounded-xl border border-slate-200" id="sales-search-toolbar">
        <Search className="w-4 h-4 text-slate-400" />
        <input
          id="sales-search-input"
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={`Search ${salesTab}...`}
          className="w-full bg-transparent text-slate-700 text-xs outline-none"
        />
      </div>

      {/* SUB-TAB CONTENTS (TABLES) */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm text-left">
        
        {/* Tab 1: INVOICES TABLE */}
        {salesTab === 'invoices' && (() => {
          const combinedLedger = [
            ...invoices.map(inv => {
              // Recalculate original invoice total (based on original prices of replaced items)
              const originalItems = inv.items.map(item => {
                let itemDesc = item.description;
                let itemPrice = item.unitPrice;
                let oldProductInfo: { name: string; price: number; faultySerialNumber?: string } | null = null;
                if (!inv.isReplacement && item.soldSerials) {
                  for (const sn of item.soldSerials) {
                    const repl = (replacements || []).find(r => r.newSerialNumber === sn);
                    if (repl) {
                      oldProductInfo = {
                        name: repl.productName,
                        price: repl.originalPrice || 0,
                        faultySerialNumber: repl.faultySerialNumber
                      };
                      break;
                    }
                  }
                }
                if (oldProductInfo) {
                  itemDesc = oldProductInfo.name;
                  itemPrice = oldProductInfo.price;
                }
                return {
                  ...item,
                  description: itemDesc,
                  unitPrice: itemPrice,
                  isReplaced: !!oldProductInfo,
                  originalProductInfo: oldProductInfo
                };
              });

              const originalTotalAmount = originalItems.reduce((sum, item) => sum + (item.unitPrice * item.quantity), 0);
              const settledAmount = Math.min(inv.paidAmount, originalTotalAmount);
              let displayStatus: string = inv.status;
              if (settledAmount === originalTotalAmount) {
                displayStatus = 'Paid';
              } else if (settledAmount > 0) {
                displayStatus = 'Partially Paid';
              } else {
                displayStatus = 'Unpaid';
              }

              if (inv.isReplacement) {
                const repl = findReplacementForInvoice(inv);
                if (repl && repl.priceDifference < 0) {
                  const refStatus = repl.refundStatus === 'Completed' ? 'Completed' : 'Pending';
                  displayStatus = `Refund - ${refStatus}(${Math.abs(repl.priceDifference)})`;
                }
              }

              return {
                id: inv.id,
                type: 'invoice' as const,
                number: inv.invoiceNumber,
                date: inv.date,
                dueDate: inv.dueDate,
                totalAmount: originalTotalAmount,
                paidAmount: settledAmount,
                status: displayStatus,
                items: originalItems,
                customerId: inv.customerId,
                rawInvoice: inv
              };
            }),
            ...(replacements || [])
              .filter(r => r.replacementPrice !== undefined && r.originalPrice !== undefined && (r.replacementPrice - r.originalPrice) > 0)
              .map(repl => {
                const extraAmount = (repl.replacementPrice || 0) - (repl.originalPrice || 0);
                return {
                  id: repl.id,
                  type: 'replacement' as const,
                  number: `REP-${repl.id.slice(0, 8).toUpperCase()}`,
                  date: repl.replacementDate,
                  dueDate: repl.replacementDate,
                  totalAmount: extraAmount,
                  paidAmount: (repl.extraPaymentStatus === 'Received' || !repl.extraPaymentStatus) ? extraAmount : 0,
                  status: (repl.extraPaymentStatus === 'Received' || !repl.extraPaymentStatus) ? 'Paid' as const : 'Unpaid' as const,
                  items: [
                    {
                      productId: '',
                      description: `🔄 Upgrade: ${repl.newProductName} (Swapped from ${repl.productName})`,
                      quantity: 1,
                      unitPrice: extraAmount,
                      soldSerials: [repl.newSerialNumber],
                      isReplacementExtraCharge: true,
                      rawReplacement: repl
                    }
                  ],
                  customerId: repl.customerId,
                  rawReplacement: repl
                };
              })
          ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

          return (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse" id="invoices-table">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/50 text-[11px] text-slate-500 font-semibold">
                    <th className="p-4">Invoice Number</th>
                    <th className="p-4">Customer</th>
                    <th className="p-4">Issue Date</th>
                    <th className="p-4">Due Date</th>
                    <th className="p-4 text-right">Invoice Sum</th>
                    <th className="p-4 text-right">Amount Settled</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-center">Settlement</th>
                    <th className="p-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                  {combinedLedger
                    .filter(entry => {
                      const client = customers.find(c => c.id === entry.customerId);
                      return entry.number.toLowerCase().includes(searchQuery.toLowerCase()) ||
                             (client && client.name.toLowerCase().includes(searchQuery.toLowerCase()));
                    })
                    .map(entry => {
                      const client = customers.find(c => c.id === entry.customerId);
                      const outstanding = entry.totalAmount - entry.paidAmount;
                      
                      const statusStyles = {
                        Paid: 'bg-emerald-50 text-emerald-700 border-emerald-100',
                        Unpaid: 'bg-rose-50 text-rose-700 border-rose-100',
                        Overdue: 'bg-rose-100 text-rose-800 border-rose-200',
                        'Partially Paid': 'bg-amber-50 text-amber-700 border-amber-100'
                      };

                      const getStatusStyle = (status: string) => {
                        if (status.startsWith('Refund - Completed')) {
                          return 'bg-blue-50 text-blue-700 border-blue-100';
                        }
                        if (status.startsWith('Refund - Pending')) {
                          return 'bg-amber-50 text-amber-700 border-amber-100';
                        }
                        return (statusStyles as any)[status] || 'bg-slate-50 text-slate-700 border-slate-100';
                      };

                      return (
                        <React.Fragment key={entry.id}>
                          <tr 
                            className="hover:bg-slate-50/50 cursor-pointer transition-colors" 
                            id={`invoice-row-${entry.id}`}
                            onClick={() => setExpandedInvoiceId(expandedInvoiceId === entry.id ? null : entry.id)}
                          >
                            <td className="p-4 font-mono font-bold text-slate-800 flex items-center gap-1.5">
                              <span className="text-slate-400 font-normal">{expandedInvoiceId === entry.id ? '▼' : '▶'}</span>
                              {entry.number}
                              {entry.type === 'replacement' && (
                                <span className="ml-1.5 px-1.5 py-0.5 bg-rose-50 text-rose-700 border border-rose-100 rounded text-[7.5px] font-extrabold uppercase tracking-wide">
                                  UPGRADE EXTRA
                                </span>
                              )}
                              {entry.type === 'invoice' && entry.rawInvoice?.isReplacement && (() => {
                                const inv = entry.rawInvoice;
                                const matchedRepl = findReplacementForInvoice(inv);
                                let isExpired = inv.isExpiredWarranty;
                                if (isExpired === undefined && matchedRepl) {
                                  const prod = products.find(p => p.id === matchedRepl.productId);
                                  const wStatus = getWarrantyStatus(matchedRepl.purchaseDate, prod?.warranty, matchedRepl.replacementDate);
                                  isExpired = wStatus.status === 'Expired';
                                }
                                return (
                                  <span className={`ml-1.5 px-1.5 py-0.5 border rounded text-[7.5px] font-extrabold uppercase tracking-wide ${
                                    isExpired
                                      ? 'bg-rose-50 text-rose-700 border-rose-100'
                                      : 'bg-amber-50 text-amber-700 border-amber-100'
                                  }`}>
                                    {isExpired ? 'EXPIRED WARRANTY' : 'REPLACEMENT'}
                                  </span>
                                );
                              })()}
                            </td>
                            <td className="p-4">
                              <div className="font-bold text-slate-800">{client?.name || 'Unknown Account'}</div>
                              <div className="text-[10px] text-slate-400 font-medium">{client?.company}</div>
                            </td>
                            <td className="p-4 text-slate-500 font-mono">{entry.date}</td>
                            <td className="p-4 text-slate-500 font-mono">{entry.dueDate}</td>
                            <td className="p-4 text-right font-mono font-bold text-slate-800">₹{entry.totalAmount.toLocaleString('en-IN')}</td>
                            <td className="p-4 text-right font-mono text-slate-500">₹{entry.paidAmount.toLocaleString('en-IN')}</td>
                            
                            <td className="p-4">
                              <span className={`px-2 py-0.5 border rounded-full text-[9px] font-bold ${getStatusStyle(entry.status)}`}>
                                {entry.status}
                              </span>
                            </td>

                            {/* Settle partial/full cash trigger */}
                            <td className="p-4 text-center" onClick={(e) => e.stopPropagation()}>
                              {entry.type === 'replacement' ? (
                                outstanding > 0 ? (
                                  <span className="text-[10px] text-amber-600 font-semibold flex items-center justify-center gap-1">
                                    <Clock className="w-3.5 h-3.5" /> Pending in Swap Service
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-emerald-600 font-semibold flex items-center justify-center gap-1">
                                    <CheckCircle className="w-3.5 h-3.5" /> Settled
                                  </span>
                                )
                              ) : (
                                outstanding > 0 ? (
                                  <button
                                    id={`btn-settle-invoice-${entry.id}`}
                                    onClick={() => {
                                      const payVal = prompt(`Enter cash settlement amount (Outstanding: ₹${outstanding.toLocaleString('en-IN')}):`, outstanding.toString());
                                      if (payVal && !isNaN(Number(payVal))) {
                                        onPayInvoice(entry.id, Number(payVal));
                                      }
                                    }}
                                    className="px-2 py-1.5 bg-slate-50 hover:bg-emerald-50 text-slate-600 hover:text-emerald-700 border border-slate-200 hover:border-emerald-200 rounded-lg inline-flex items-center gap-1 text-[10px] transition-colors"
                                  >
                                    <CreditCard className="w-3 h-3" />
                                    <span>Settle Cash</span>
                                  </button>
                                ) : (
                                  <span className="text-[10px] text-emerald-600 font-semibold flex items-center justify-center gap-1">
                                    <CheckCircle className="w-3.5 h-3.5" /> Settled
                                  </span>
                                )
                              )}
                            </td>

                            {/* Delete button column */}
                            <td className="p-4 text-center" onClick={(e) => e.stopPropagation()}>
                              {entry.type === 'invoice' ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (window.confirm(`Are you sure you want to permanently delete invoice "${entry.number}"?`)) {
                                      if (onDeleteInvoice) onDeleteInvoice(entry.id);
                                    }
                                  }}
                                  className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors flex items-center justify-center mx-auto"
                                  title="Delete Invoice"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              ) : (
                                <span className="text-[10px] text-slate-400 italic">N/A</span>
                              )}
                            </td>
                          </tr>
                          {expandedInvoiceId === entry.id && (
                            <tr className="bg-slate-50/40">
                              <td colSpan={9} className="p-4 border-t border-b border-slate-100">
                                {entry.type === 'replacement' ? (() => {
                                   const repl = entry.rawReplacement;
                                   let isExpired = repl?.isExpiredWarranty;
                                   if (isExpired === undefined && repl) {
                                     const prod = products.find(p => p.id === repl.productId);
                                     const wStatus = getWarrantyStatus(repl.purchaseDate, prod?.warranty, repl.replacementDate);
                                     isExpired = wStatus.status === 'Expired';
                                   }
                                   return (
                                     <div className="bg-white p-5 rounded-xl border border-rose-200/60 shadow-sm space-y-4 text-xs text-left">
                                       {isExpired && (
                                         <div className="p-4 rounded-xl space-y-2 mb-2 border bg-rose-50/60 border-rose-200/80">
                                           <div className="flex items-center gap-2 font-extrabold text-sm text-rose-900">
                                             <RotateCcw className="w-4 h-4 animate-spin-slow text-rose-700" />
                                             <span>🔄 EXPIRED WARRANTY REPLACEMENT (એક્સપાયર્ડ વોરંટી રિપ્લેસમેન્ટ)</span>
                                           </div>
                                           <p className="text-slate-700 font-bold">This replacement records a swap completed after the warranty period expired.</p>
                                         </div>
                                       )}
                                       <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                         {/* Customer Profile */}
                                         <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 space-y-1">
                                           <h4 className="font-bold text-[10px] uppercase tracking-wider text-slate-400">Customer Profile</h4>
                                           <p className="text-slate-800 font-bold text-sm">{client?.name || 'Walk-in Customer'}</p>
                                           <p className="text-slate-600 font-mono">Email: {client?.email || 'N/A'}</p>
                                           <p className="text-slate-600 font-mono">Mobile: {client?.phone || 'N/A'}</p>
                                           <p className="text-slate-500">Address: {client?.address || 'N/A'}</p>
                                         </div>
                                         
                                         {/* Replacement Status Info */}
                                         <div className="bg-rose-50/20 p-3 rounded-lg border border-rose-100 space-y-1">
                                           <h4 className="font-bold text-[10px] uppercase tracking-wider text-rose-800 flex items-center gap-1">
                                             <RotateCcw className="w-3.5 h-3.5 animate-spin-slow" /> Transaction Status
                                           </h4>
                                           <p className="text-slate-700 font-mono">Replacement Ref: <span className="font-bold text-slate-900">{entry.number}</span></p>
                                           <p className="text-slate-600">Swap Date: <span className="font-mono font-bold text-slate-800">{entry.date}</span></p>
                                           <p className="text-slate-600">Extra Payment Status: <span className={`font-bold ${entry.status === 'Paid' ? 'text-emerald-600' : 'text-rose-500'}`}>{entry.status === 'Paid' ? 'Received (મળી ગયેલ)' : 'Pending (બાકી)'}</span></p>
                                           <p className="text-slate-600">Extra Charge: <span className="font-mono font-bold text-rose-900">₹{entry.totalAmount.toLocaleString('en-IN')}</span></p>
                                         </div>
                                       </div>

                                       {/* Swap Comparison details */}
                                       <div className="space-y-2">
                                         <h4 className="font-bold text-[10px] uppercase tracking-wider text-slate-400">🔄 Model Replacement & Upgrade Details</h4>
                                         <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 p-4 rounded-xl border border-rose-100 bg-rose-50/10">
                                           <div className="space-y-1 bg-white p-3 rounded-lg border border-slate-100 shadow-3xs">
                                             <div className="text-[9px] font-extrabold text-rose-700 uppercase tracking-wider border-b border-rose-50 pb-1 mb-1.5">🔴 OLD PRODUCT (જૂની પ્રોડક્ટ)</div>
                                             <div className="font-bold text-slate-800 text-sm">{entry.rawReplacement?.productName}</div>
                                             <div className="text-slate-500 text-[10px]">Faulty Serial Number: <span className="font-mono font-semibold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">{entry.rawReplacement?.faultySerialNumber}</span></div>
                                             <div className="text-slate-500 text-[10px]">Original Purchase Price: <span className="font-mono font-bold text-slate-800">₹{entry.rawReplacement?.originalPrice?.toLocaleString('en-IN')}</span></div>
                                           </div>
                                           
                                           <div className="space-y-1 bg-white p-3 rounded-lg border border-slate-100 shadow-3xs">
                                             <div className="text-[9px] font-extrabold text-emerald-700 uppercase tracking-wider border-b border-emerald-50 pb-1 mb-1.5">🟢 NEW UPGRADED PRODUCT (નવી પ્રોડક્ટ)</div>
                                             <div className="font-bold text-emerald-900 text-sm">{entry.rawReplacement?.newProductName || entry.rawReplacement?.productName}</div>
                                             <div className="text-slate-500 text-[10px]">New Serial Number: <span className="font-mono font-semibold text-emerald-700 bg-emerald-50 border border-emerald-100/60 px-1.5 py-0.5 rounded">{entry.rawReplacement?.newSerialNumber}</span></div>
                                             <div className="text-slate-500 text-[10px]">New Upgrade Price: <span className="font-mono font-bold text-emerald-800">₹{entry.rawReplacement?.replacementPrice?.toLocaleString('en-IN')}</span></div>
                                           </div>
                                         </div>
                                         <div className="flex justify-between items-center bg-rose-50 p-3 rounded-lg border border-rose-100 text-xs">
                                           <span className="font-bold text-rose-950">Extra Charge Collected (વધારાનો ચાર્જ):</span>
                                           <span className="font-mono font-bold text-rose-900 text-sm">₹{entry.totalAmount.toLocaleString('en-IN')}</span>
                                         </div>
                                       </div>
                                     </div>
                                   );
                                 })() : (
                                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4 text-xs text-left">
                                    {entry.type === 'invoice' && entry.rawInvoice?.isReplacement && (() => {
                                      const inv = entry.rawInvoice;
                                      const matchedRepl = (replacements || []).find(r => 
                                        r.newSerialNumber === inv.newSerialNumber || 
                                        r.faultySerialNumber === inv.replacedSerialNumber
                                      );
                                      let isExpired = inv.isExpiredWarranty;
                                      if (isExpired === undefined && matchedRepl) {
                                        const prod = products.find(p => p.id === matchedRepl.productId);
                                        const wStatus = getWarrantyStatus(matchedRepl.purchaseDate, prod?.warranty, matchedRepl.replacementDate);
                                        isExpired = wStatus.status === 'Expired';
                                      }
                                      return (
                                        <div className={`p-4 rounded-xl space-y-2 mb-2 border ${
                                          isExpired
                                            ? 'bg-rose-50/60 border-rose-200/80'
                                            : 'bg-amber-50/60 border-amber-200/80'
                                        }`}>
                                          <div className={`flex items-center gap-2 font-extrabold text-sm ${
                                            isExpired ? 'text-rose-900' : 'text-amber-900'
                                          }`}>
                                            <RotateCcw className={`w-4 h-4 animate-spin-slow ${isExpired ? 'text-rose-700' : 'text-amber-700'}`} />
                                            <span>
                                              {isExpired
                                                ? '🔄 EXPIRED WARRANTY INVOICE (એક્સપાયર્ડ વોરંટી ઇન્વોઇસ)'
                                                : '🔄 WARRANTY REPLACEMENT INVOICE (રિપ્લેસમેન્ટ ઇનવોઇસ)'}
                                            </span>
                                          </div>
                                          <div className="text-slate-700 space-y-1">
                                            <p className="font-bold">
                                              {isExpired
                                                ? 'This invoice records the replacement of a unit after its warranty period has expired.'
                                                : 'This invoice records the warranty replacement of a faulty unit.'}
                                            </p>
                                            <div className={`grid grid-cols-1 md:grid-cols-2 gap-4 mt-2 pt-2 text-[11px] border-t ${
                                              isExpired ? 'border-rose-200/50' : 'border-amber-200/50'
                                            }`}>
                                              <div className={`p-2.5 rounded-lg border ${
                                                isExpired ? 'bg-white/50 border-rose-100' : 'bg-white/70 border-amber-100'
                                              }`}>
                                                <span className={`text-[9px] font-black uppercase tracking-wide block mb-1 ${
                                                  isExpired ? 'text-rose-800' : 'text-amber-800'
                                                }`}>🔴 Faulty Product Replaced (જૂનો માલ):</span>
                                                <p className="font-bold text-slate-800">{entry.rawInvoice.replacedProductName}</p>
                                                <p className="text-slate-500 font-mono mt-0.5">S/N: {entry.rawInvoice.replacedSerialNumber || '—'} {entry.rawInvoice.replacedMfgNumber ? `| MFG: ${entry.rawInvoice.replacedMfgNumber}` : ''}</p>
                                              </div>
                                              <div className={`p-2.5 rounded-lg border ${
                                                isExpired ? 'bg-white/50 border-rose-100' : 'bg-white/70 border-amber-100'
                                              }`}>
                                                <span className={`text-[9px] font-black uppercase tracking-wide block mb-1 ${
                                                  isExpired ? 'text-emerald-800' : 'text-amber-800'
                                                }`}>🟢 New Product Provided (નવો માલ):</span>
                                                <p className="font-bold text-slate-800">{entry.rawInvoice.items?.[0]?.description || '—'}</p>
                                                <p className="text-slate-500 font-mono mt-0.5">S/N: {entry.rawInvoice.newSerialNumber || '—'} {entry.rawInvoice.newMfgNumber ? `| MFG: ${entry.rawInvoice.newMfgNumber}` : ''}</p>
                                              </div>
                                            </div>
                                          </div>
                                        </div>
                                      );
                                    })()}
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                      {/* Customer Profile */}
                                      <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 space-y-1">
                                        <h4 className="font-bold text-[10px] uppercase tracking-wider text-slate-400">Customer Profile</h4>
                                        <p className="text-slate-800 font-bold text-sm">{client?.name || 'Walk-in Customer'}</p>
                                        <p className="text-slate-600 font-mono">Email: {client?.email || 'N/A'}</p>
                                        <p className="text-slate-600 font-mono">Mobile: {client?.phone || 'N/A'}</p>
                                        <p className="text-slate-500">Address: {client?.address || 'N/A'}</p>
                                      </div>
                                      
                                      {/* Invoice Status Info */}
                                      <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 space-y-1">
                                        <h4 className="font-bold text-[10px] uppercase tracking-wider text-slate-400">Transaction Status</h4>
                                        <p className="text-slate-700 font-mono">Invoice Number: <span className="font-bold text-slate-900">{entry.number}</span></p>
                                        <p className="text-slate-600">Purchase Date: <span className="font-mono font-bold text-slate-800">{entry.date}</span></p>
                                        <p className="text-slate-600">Payment Status: <span className={`font-bold ${entry.status.startsWith('Refund - Completed') ? 'text-blue-600' : entry.status === 'Paid' ? 'text-emerald-600' : 'text-rose-500'}`}>{entry.status}</span></p>
                                        <p className="text-slate-600">Outstanding: <span className="font-mono font-bold text-slate-900">₹{outstanding.toLocaleString('en-IN')}</span></p>
                                      </div>
                                    </div>

                                    {/* Product Specifications & Warranties */}
                                    <div className="space-y-2">
                                      <h4 className="font-bold text-[10px] uppercase tracking-wider text-slate-400">Product List & Dynamic Warranty Countdown</h4>
                                      <div className="border border-slate-200 rounded-lg overflow-hidden">
                                        <table className="w-full text-left text-[11px] border-collapse">
                                          <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                                            <tr>
                                              <th className="p-2.5">Description / Product Name</th>
                                              <th className="p-2.5 text-center">Qty</th>
                                              <th className="p-2.5 text-right">Unit Price</th>
                                              <th className="p-2.5 text-right">Total Price</th>
                                              <th className="p-2.5 text-center">Dynamic Warranty Tracker</th>
                                            </tr>
                                          </thead>
                                          <tbody className="divide-y divide-slate-100 text-slate-700">
                                            {entry.items.map((item, idx) => {
                                              const matchedProduct = products.find(p => p.id === item.productId) || 
                                                                     products.find(p => item.description.toLowerCase().includes(p.name.toLowerCase()));
                                              const originalProduct = item.isReplaced && item.originalProductInfo
                                                ? (products.find(p => p.name.toLowerCase() === item.originalProductInfo!.name.toLowerCase()) || null)
                                                : matchedProduct;
                                              const warrantyVal = originalProduct?.warranty || '2 Years Standard';
                                              const wStatus = getWarrantyStatus(entry.date, warrantyVal);
                                              
                                              const warrantyColor = wStatus.status === 'Active' 
                                                ? 'bg-emerald-50 text-emerald-700 border-emerald-100' 
                                                : wStatus.status === 'Expired' 
                                                  ? 'bg-rose-50 text-rose-700 border-rose-100' 
                                                  : 'bg-slate-100 text-slate-600 border-slate-200';

                                              return (
                                                <tr key={idx} className="hover:bg-slate-50/50">
                                                  <td className="p-2.5 font-medium">
                                                    <div className="font-bold text-slate-800">{originalProduct ? originalProduct.name : item.description}</div>
                                                    {originalProduct && (
                                                      <div className="mt-1 flex flex-wrap gap-1 text-[9px]">
                                                        {originalProduct.sku && (
                                                          <span className="px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded font-semibold">SKU: {originalProduct.sku}</span>
                                                        )}
                                                        {originalProduct.category && (
                                                          <span className="px-1.5 py-0.5 bg-indigo-50 text-indigo-600 rounded font-bold uppercase tracking-wider">{originalProduct.category}</span>
                                                        )}
                                                        {originalProduct.brand && (
                                                          <span className="px-1.5 py-0.5 bg-blue-50 text-blue-600 rounded font-bold uppercase tracking-wider">{originalProduct.brand}</span>
                                                        )}
                                                        {originalProduct.model && (
                                                          <span className="px-1.5 py-0.5 bg-slate-100 text-slate-700 rounded">Model: {originalProduct.model}</span>
                                                        )}
                                                        {originalProduct.ampCapacity && (
                                                          <span className="px-1.5 py-0.5 bg-slate-100 text-slate-700 rounded">Cap: {originalProduct.ampCapacity}</span>
                                                        )}
                                                        {originalProduct.inverterType && (
                                                          <span className="px-1.5 py-0.5 bg-slate-100 text-slate-700 rounded">{originalProduct.inverterType}</span>
                                                        )}
                                                        {originalProduct.batteryAh && (
                                                          <span className="px-1.5 py-0.5 bg-amber-50 text-amber-700 rounded font-medium">{originalProduct.batteryAh} AH {originalProduct.batteryVolt ? `(${originalProduct.batteryVolt})` : ''}</span>
                                                        )}
                                                        {originalProduct.batteryDate && (
                                                          <span className="px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded font-mono">Mfg: {originalProduct.batteryDate}</span>
                                                        )}
                                                        {(originalProduct.inputVoltage || originalProduct.outputVoltage) && (
                                                          <span className="px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded font-mono">
                                                            V: {originalProduct.inputVoltage || ''}➔{originalProduct.outputVoltage || ''}
                                                          </span>
                                                        )}
                                                      </div>
                                                    )}
                                                    {item.isReplaced && item.originalProductInfo && item.originalProductInfo.faultySerialNumber ? (
                                                      <div className="flex flex-wrap gap-1 mt-1">
                                                        <span className="px-1.5 py-0.5 bg-blue-50 text-blue-600 rounded text-[9px] font-bold font-mono border border-blue-100 inline-flex items-center gap-1.5">
                                                          <span>S/N: {item.originalProductInfo.faultySerialNumber}</span>
                                                        </span>
                                                      </div>
                                                    ) : (
                                                      item.soldSerials && item.soldSerials.length > 0 && (
                                                        <div className="flex flex-wrap gap-1 mt-1">
                                                          {item.soldSerials.map(sn => {
                                                            const unitDetails = originalProduct?.serialNumbers?.find(u => u.serialNumber === sn || u.mfgNumber === sn || u.id === sn);
                                                            return (
                                                              <span key={sn} className="px-1.5 py-0.5 bg-blue-50 text-blue-600 rounded text-[9px] font-bold font-mono border border-blue-100 inline-flex items-center gap-1.5">
                                                                <span>S/N: {sn}</span>
                                                                {unitDetails?.mfgNumber && (
                                                                  <span className="text-[8px] text-blue-500 font-medium border-l border-blue-200 pl-1.5">
                                                                    Mfg No: {unitDetails.mfgNumber}
                                                                  </span>
                                                                )}
                                                              </span>
                                                            );
                                                          })}
                                                        </div>
                                                      )
                                                    )}
                                                  </td>
                                                  <td className="p-2.5 text-center">{item.quantity}</td>
                                                  <td className="p-2.5 text-right font-mono">₹{item.unitPrice.toLocaleString('en-IN')}</td>
                                                  <td className="p-2.5 text-right font-mono font-bold text-slate-800">₹{(item.unitPrice * item.quantity).toLocaleString('en-IN')}</td>
                                                  <td className="p-2.5 text-center">
                                                    <span className={`px-2.5 py-1 rounded-full border text-[9px] font-bold ${warrantyColor}`}>
                                                      {wStatus.text}
                                                    </span>
                                                  </td>
                                                </tr>
                                              );
                                            })}
                                          </tbody>
                                        </table>
                                      </div>
                                    </div>
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                </tbody>
              </table>
            </div>
          );
        })()}

        {/* Tab 2: LEADS TABLE */}
        {salesTab === 'leads' && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse" id="leads-table">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50 text-[11px] text-slate-500 font-semibold">
                  <th className="p-4">Deal Title</th>
                  <th className="p-4">Client Representative</th>
                  <th className="p-4">Deal Valuation</th>
                  <th className="p-4">Pipeline Status</th>
                  <th className="p-4">Last Follow Up Date</th>
                  <th className="p-4">Status Shifting Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                {leads
                  .filter(ld => ld.title.toLowerCase().includes(searchQuery.toLowerCase()))
                  .map(ld => {
                    const client = customers.find(c => c.id === ld.customerId);
                    return (
                      <tr key={ld.id} className="hover:bg-slate-50/50 transition-colors" id={`lead-row-${ld.id}`}>
                        <td className="p-4">
                          <div className="font-bold text-slate-800">{ld.title}</div>
                          <p className="text-[10px] text-slate-400 mt-0.5 truncate max-w-sm">{ld.notes}</p>
                        </td>
                        <td className="p-4">
                          <div className="font-semibold text-slate-800">{client?.name}</div>
                          <div className="text-[10px] text-slate-400 font-mono">{client?.phone}</div>
                        </td>
                        <td className="p-4 font-mono font-bold text-blue-600">₹{ld.value.toLocaleString('en-IN')}</td>
                        
                        <td className="p-4">
                          <span className="px-2 py-1 bg-slate-100 text-slate-700 rounded-lg text-[10px] font-semibold">
                            {ld.status}
                          </span>
                        </td>

                        <td className="p-4 text-slate-500 font-mono">{ld.date}</td>

                        {/* Shift logic */}
                        <td className="p-4">
                          <select
                            id={`select-shift-lead-${ld.id}`}
                            value={ld.status}
                            onChange={(e) => onUpdateLead(ld.id, e.target.value as any)}
                            className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-slate-600 outline-none text-[10px] focus:border-blue-500"
                          >
                            <option value="New">New</option>
                            <option value="Contacted">Contacted</option>
                            <option value="Qualified">Qualified</option>
                            <option value="Proposal">Proposal</option>
                            <option value="Negotiation">Negotiation</option>
                            <option value="Won">Won</option>
                            <option value="Lost">Lost</option>
                          </select>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab 3: CUSTOMERS TAB */}
        {salesTab === 'customers' && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse" id="customers-table">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50 text-[11px] text-slate-500 font-semibold">
                  <th className="p-4">Corporate Representative Name</th>
                  <th className="p-4">Corporate Account Brand</th>
                  <th className="p-4">Official Email</th>
                  <th className="p-4">Telephone</th>
                  <th className="p-4">Address</th>
                  <th className="p-4 text-right">Account Ledger Balance</th>
                  <th className="p-4">Acquisition status</th>
                  <th className="p-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                {customers
                  .filter(c => {
                    if (!searchQuery) return true;
                    const queryLower = searchQuery.toLowerCase();
                    
                    // 1. Basic properties
                    if (
                      c.name.toLowerCase().includes(queryLower) || 
                      c.company.toLowerCase().includes(queryLower) ||
                      c.phone.toLowerCase().includes(queryLower) ||
                      c.email.toLowerCase().includes(queryLower) ||
                      c.address.toLowerCase().includes(queryLower)
                    ) {
                      return true;
                    }

                    // 2. Search customer invoices for a match in sold serials
                    const customerInvoices = invoices.filter(inv => inv.customerId === c.id);
                    const matchesInvoices = customerInvoices.some(inv =>
                      inv.items.some(item =>
                        (item.soldSerials || []).some(sn => sn.toLowerCase().includes(queryLower))
                      )
                    );
                    if (matchesInvoices) return true;

                    // 3. Search replacements (faulty or new serial/mfg number)
                    const customerReplacements = (replacements || []).filter(r => r.customerId === c.id);
                    const matchesReplacements = customerReplacements.some(r =>
                      r.faultySerialNumber.toLowerCase().includes(queryLower) ||
                      r.newSerialNumber.toLowerCase().includes(queryLower) ||
                      (r.faultyMfgNumber && r.faultyMfgNumber.toLowerCase().includes(queryLower)) ||
                      (r.newMfgNumber && r.newMfgNumber.toLowerCase().includes(queryLower))
                    );
                    if (matchesReplacements) return true;

                    // 4. Search in inventory serial numbers matching this customer's products
                    const matchesInventorySerials = products.some(p => {
                      const serialList = p.serialNumbers || [];
                      return serialList.some(u => {
                        const isMatch = u.serialNumber.toLowerCase().includes(queryLower) || 
                                        (u.mfgNumber && u.mfgNumber.toLowerCase().includes(queryLower));
                        if (!isMatch) return false;

                        // Check if this matching serial/mfg is owned by this customer
                        const hasInvoice = customerInvoices.some(inv => 
                          inv.items.some(item => item.productId === p.id && (item.soldSerials || []).some(sn => sn.toLowerCase() === u.serialNumber.toLowerCase()))
                        );
                        if (hasInvoice) return true;

                        const hasRepl = customerReplacements.some(r => 
                          r.newSerialNumber.toLowerCase() === u.serialNumber.toLowerCase() || 
                          r.faultySerialNumber.toLowerCase() === u.serialNumber.toLowerCase()
                        );
                        if (hasRepl) return true;

                        return false;
                      });
                    });
                    if (matchesInventorySerials) return true;

                    return false;
                  })
                  .map(c => (
                    <React.Fragment key={c.id}>
                      <tr 
                        className="hover:bg-slate-50/50 cursor-pointer transition-colors" 
                        id={`customer-row-${c.id}`}
                        onClick={() => setExpandedCustomerId(expandedCustomerId === c.id ? null : c.id)}
                      >
                        <td className="p-4 font-bold text-slate-800 flex items-center gap-1.5">
                          <span className="text-slate-400 font-normal">{expandedCustomerId === c.id ? '▼' : '▶'}</span>
                          {c.name}
                        </td>
                        <td className="p-4 font-semibold text-slate-600">{c.company}</td>
                        <td className="p-4 text-slate-500 font-mono">{c.email}</td>
                        <td className="p-4 text-slate-500 font-mono">{c.phone}</td>
                        <td className="p-4 text-slate-600">{c.address}</td>
                        <td className="p-4 text-right font-mono font-bold text-slate-800">₹{c.balance.toLocaleString('en-IN')}</td>
                        <td className="p-4">
                          <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-full text-[10px] font-semibold">
                            {c.status}
                          </span>
                        </td>
                        <td className="p-4 text-center" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Are you sure you want to permanently delete customer "${c.name}"?`)) {
                                if (onDeleteCustomer) onDeleteCustomer(c.id);
                              }
                            }}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors flex items-center justify-center mx-auto"
                            title="Delete Customer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                      {expandedCustomerId === c.id && (
                        <tr className="bg-slate-50/40">
                          <td colSpan={8} className="p-4 border-t border-b border-slate-100">
                            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-6">
                              {(() => {
                                // Find all invoices associated with this customer
                                const customerInvoices = invoices.filter(inv => inv.customerId === c.id);
                                
                                if (customerInvoices.length === 0) {
                                  return (
                                    <div className="text-center py-6 text-slate-400 text-xs">
                                      <p>No transactions logged yet for this client.</p>
                                      <p className="text-[10px] mt-1">New purchases made via POS or invoices will be dynamically catalogued here.</p>
                                    </div>
                                  );
                                }

                                // Flatten all purchased products across ALL invoices of this customer
                                const purchasedProducts: Array<{
                                  invoiceId: string;
                                  invoiceNumber: string;
                                  invoiceDate: string;
                                  productName: string;
                                  category?: string;
                                  brand?: string;
                                  unitPrice: number;
                                  quantity: number;
                                  soldSerials?: string[];
                                  warranty: string;
                                  warrantyStatus: { status: 'Active' | 'Expired' | 'N/A'; text: string }; matchedProduct?: Product;
                                }> = [];

                                customerInvoices.forEach(inv => {
                                  inv.items.forEach(item => {
                                    const matchedProduct = products.find(p => p.id === item.productId) || 
                                                           products.find(p => item.description.toLowerCase().includes(p.name.toLowerCase()));
                                    const warrantyVal = matchedProduct?.warranty || '2 Years Standard';

                                    if (item.soldSerials && item.soldSerials.length > 0) {
                                      item.soldSerials.forEach(sn => {
                                        // Follow the chain of replacements to find the final active S/N
                                        let activeSn = sn;
                                        let currentRepl = (replacements || []).find(r => r.faultySerialNumber.toLowerCase() === activeSn.toLowerCase());
                                        const visitedSns = new Set<string>([activeSn.toLowerCase()]);
                                        let iterations = 0;
                                        while (currentRepl && iterations < 20) {
                                          const nextSn = currentRepl.newSerialNumber.toLowerCase();
                                          if (visitedSns.has(nextSn)) {
                                            break; // Cycle detected, stop!
                                          }
                                          visitedSns.add(nextSn);
                                          activeSn = currentRepl.newSerialNumber;
                                          currentRepl = (replacements || []).find(r => r.faultySerialNumber.toLowerCase() === activeSn.toLowerCase());
                                          iterations++;
                                        }

                                        const activeRepl = (replacements || []).find(r => r.newSerialNumber.toLowerCase() === activeSn.toLowerCase());
                                        const effectiveDate = activeRepl ? activeRepl.replacementDate : inv.date;
                                        const wStatus = getWarrantyStatus(effectiveDate, warrantyVal);

                                        purchasedProducts.push({
                                          invoiceId: inv.id,
                                          invoiceNumber: inv.invoiceNumber,
                                          invoiceDate: effectiveDate,
                                          productName: matchedProduct ? matchedProduct.name : item.description,
                                          category: matchedProduct?.category,
                                          brand: matchedProduct?.brand,
                                          unitPrice: item.unitPrice,
                                          quantity: 1,
                                          soldSerials: [activeSn],
                                          warranty: warrantyVal,
                                          warrantyStatus: wStatus,
                                          matchedProduct: matchedProduct
                                        });
                                      });
                                    } else {
                                      const wStatus = getWarrantyStatus(inv.date, warrantyVal);
                                      purchasedProducts.push({
                                        invoiceId: inv.id,
                                        invoiceNumber: inv.invoiceNumber,
                                        invoiceDate: inv.date,
                                        productName: matchedProduct ? matchedProduct.name : item.description,
                                        category: matchedProduct?.category,
                                        brand: matchedProduct?.brand,
                                        unitPrice: item.unitPrice,
                                        quantity: item.quantity,
                                        soldSerials: [],
                                        warranty: warrantyVal,
                                        warrantyStatus: wStatus,
                                        matchedProduct: matchedProduct
                                      });
                                    }
                                  });
                                });

                                return (
                                  <div className="space-y-6">
                                    {/* Stats grid */}
                                    {(() => {
                                      const customerReplacements = (replacements || []).filter(r => r.customerId === c.id);
                                      const totalInvoicePaid = customerInvoices.reduce((sum, inv) => sum + inv.paidAmount, 0);
                                      const totalUpgradeReceived = customerReplacements
                                        .filter(r => r.extraPaymentStatus === 'Received')
                                        .reduce((sum, r) => sum + (r.priceDifference || 0), 0);
                                      const totalCustomerIncome = totalInvoicePaid + totalUpgradeReceived;
                                      
                                      const totalInvoiceOutstanding = customerInvoices.reduce((sum, inv) => sum + (inv.totalAmount - inv.paidAmount), 0);
                                      const pendingUpgradeCharges = customerReplacements
                                        .filter(r => r.extraPaymentStatus === 'Pending')
                                        .reduce((sum, r) => sum + (r.priceDifference || 0), 0);
                                      const totalOutstandingBalance = totalInvoiceOutstanding + pendingUpgradeCharges;

                                      return (
                                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                          {/* Income Generated card */}
                                          <div className="bg-emerald-50/50 p-3.5 rounded-xl border border-emerald-100 text-left relative overflow-hidden shadow-xs">
                                            <div className="text-[10px] text-emerald-700 uppercase font-bold tracking-wider">Total Income Collected</div>
                                            <div className="text-xs text-emerald-600 font-medium mt-0.5">કુલ ચોખ્ખી મેળવેલ આવક</div>
                                            <div className="text-base sm:text-lg font-extrabold text-emerald-800 font-mono mt-1 flex items-center gap-1">
                                              <IndianRupee className="w-4 h-4 text-emerald-600" />
                                              {totalCustomerIncome.toLocaleString('en-IN')}
                                            </div>
                                            <div className="absolute right-2 bottom-2 opacity-15">
                                              <TrendingUp className="w-12 h-12 text-emerald-600" />
                                            </div>
                                          </div>

                                          {/* Outstanding Balance card */}
                                          <div className={`p-3.5 rounded-xl border text-left relative overflow-hidden shadow-xs ${
                                            totalOutstandingBalance > 0 ? 'bg-amber-50/50 border-amber-100' : 'bg-slate-50 border-slate-150'
                                          }`}>
                                            <div className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Ledger Balance Due</div>
                                            <div className="text-xs text-slate-400 font-medium mt-0.5">બાકી લેણું રકમ</div>
                                            <div className={`text-base sm:text-lg font-extrabold font-mono mt-1 ${
                                              totalOutstandingBalance > 0 ? 'text-amber-700' : 'text-slate-600'
                                            }`}>
                                              ₹{totalOutstandingBalance.toLocaleString('en-IN')}
                                            </div>
                                            <div className="absolute right-2 bottom-2 opacity-15">
                                              <CreditCard className="w-12 h-12 text-slate-500" />
                                            </div>
                                          </div>

                                          {/* Total Products Purchased card */}
                                          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-150 text-left relative overflow-hidden shadow-xs">
                                            <div className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Equipment Purchased</div>
                                            <div className="text-xs text-slate-400 font-medium mt-0.5">કુલ ખરીદેલ સાધનો</div>
                                            <div className="text-base sm:text-lg font-extrabold text-slate-800 font-mono mt-1">
                                              {purchasedProducts.reduce((sum, p) => sum + p.quantity, 0)} Units
                                            </div>
                                            <div className="absolute right-2 bottom-2 opacity-15">
                                              <Package className="w-12 h-12 text-slate-500" />
                                            </div>
                                          </div>

                                          {/* Warranty / Swaps count card */}
                                          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-150 text-left relative overflow-hidden shadow-xs">
                                            <div className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Active Warranties</div>
                                            <div className="text-xs text-slate-400 font-medium mt-0.5">ચાલુ વોરંટી / બદલાવ</div>
                                            <div className="text-base sm:text-lg font-extrabold text-indigo-700 font-mono mt-1 flex flex-wrap gap-x-2 items-center">
                                              <span className="text-emerald-600">{purchasedProducts.filter(p => p.warrantyStatus.status === 'Active').length} Live</span>
                                              <span className="text-slate-400 text-xs font-normal">|</span>
                                              <span className="text-rose-600 text-xs font-bold">{customerReplacements.length} Swapped</span>
                                            </div>
                                            <div className="absolute right-2 bottom-2 opacity-15">
                                              <Users className="w-12 h-12 text-slate-500" />
                                            </div>
                                          </div>
                                        </div>
                                      );
                                    })()}

                                    {/* Detailed breakdown tables container */}
                                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                                      
                                      {/* Left Column: All Purchased Products Ledger (ખરીદેલ સાધનોનો હિસાબ) */}
                                      <div className="space-y-3">
                                        <div className="flex items-center justify-between border-b border-slate-150 pb-2.5">
                                          <h4 className="font-bold text-xs uppercase tracking-wider text-indigo-700 flex items-center gap-1.5">
                                            <Package className="w-4 h-4 text-indigo-500" />
                                            <span>📦 Equipment Purchase Ledger ({purchasedProducts.length})</span>
                                          </h4>
                                          <span className="text-[10px] bg-indigo-50 text-indigo-700 font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider">
                                            ખરીદેલ સાધનોની યાદી
                                          </span>
                                        </div>

                                        <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                                          {purchasedProducts.map((p, idx) => {
                                            const isWActive = p.warrantyStatus.status === 'Active';
                                            return (
                                              <div key={idx} className="p-3.5 rounded-xl border border-indigo-50/80 bg-gradient-to-br from-white to-slate-50/50 shadow-xs flex flex-col justify-between space-y-3 hover:border-indigo-200 transition-colors">
                                                <div className="flex justify-between items-start gap-2 text-left">
                                                  <div>
                                                    <div className="flex flex-wrap gap-1.5 mb-1">
                                                      {p.category && (
                                                        <span className="px-1.5 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-100 rounded text-[8px] font-bold uppercase tracking-wider">
                                                          {p.category}
                                                        </span>
                                                      )}
                                                      {p.brand && (
                                                        <span className="px-1.5 py-0.5 bg-blue-50 text-blue-700 border border-blue-100 rounded text-[8px] font-bold uppercase tracking-wider">
                                                          {p.brand}
                                                        </span>
                                                      )}
                                                    </div>
                                                    <h5 className="font-bold text-slate-800 text-xs sm:text-sm">{p.productName}</h5>
                                                    <p className="text-[10px] text-slate-500 mt-1">
                                                      Purchased On: <span className="font-bold text-slate-600 font-mono">{p.invoiceDate}</span> | Qty: <span className="font-bold text-slate-600">{p.quantity}</span> | Price: <span className="font-bold text-slate-600 font-mono">₹{p.unitPrice.toLocaleString('en-IN')}</span>
                                                    </p>
                                                                                                {/* Product details specs */}
                                                    {p.matchedProduct && (
                                                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1.5 text-[9.5px] bg-slate-100/60 p-3 rounded-xl border border-slate-200/60 text-slate-600 mt-2">
                                                        {p.matchedProduct.sku && (
                                                          <div className="flex flex-col">
                                                            <span className="text-slate-400 font-medium">SKU:</span>
                                                            <span className="font-mono font-bold text-slate-800">{p.matchedProduct.sku}</span>
                                                          </div>
                                                        )}

                                                        {p.matchedProduct.model && (
                                                          <div className="flex flex-col">
                                                            <span className="text-slate-400 font-medium">Model:</span>
                                                            <span className="font-bold text-slate-800">{p.matchedProduct.model}</span>
                                                          </div>
                                                        )}
                                                        {p.matchedProduct.ampCapacity && (
                                                          <div className="flex flex-col">
                                                            <span className="text-slate-400 font-medium">Capacity:</span>
                                                            <span className="font-bold text-slate-800">{p.matchedProduct.ampCapacity}</span>
                                                          </div>
                                                        )}
                                                        {p.matchedProduct.inverterType && (
                                                          <div className="flex flex-col">
                                                            <span className="text-slate-400 font-medium">Inverter Type:</span>
                                                            <span className="font-bold text-slate-800">{p.matchedProduct.inverterType}</span>
                                                          </div>
                                                        )}
                                                        {p.matchedProduct.inputVoltage && (
                                                          <div className="flex flex-col">
                                                            <span className="text-slate-400 font-medium">Input Voltage Range:</span>
                                                            <span className="font-mono font-bold text-slate-800">{p.matchedProduct.inputVoltage}</span>
                                                          </div>
                                                        )}
                                                        {p.matchedProduct.outputVoltage && (
                                                          <div className="flex flex-col">
                                                            <span className="text-slate-400 font-medium">Output Voltage Range:</span>
                                                            <span className="font-mono font-bold text-slate-800">{p.matchedProduct.outputVoltage}</span>
                                                          </div>
                                                        )}
                                                        {p.matchedProduct.batteryAh && (
                                                          <div className="flex flex-col">
                                                            <span className="text-slate-400 font-medium">Battery:</span>
                                                            <span className="font-bold text-slate-800">{p.matchedProduct.batteryAh} AH</span>
                                                          </div>
                                                        )}
                                                        {p.matchedProduct.batteryVolt && (
                                                          <div className="flex flex-col">
                                                            <span className="text-slate-400 font-medium">Battery Voltage:</span>
                                                            <span className="font-bold text-slate-800">{p.matchedProduct.batteryVolt}</span>
                                                          </div>
                                                        )}
                                                        {p.matchedProduct.batteryDate && (
                                                          <div className="flex flex-col">
                                                            <span className="text-slate-400 font-medium">Mfg Month/Year:</span>
                                                            <span className="font-bold text-slate-800">{p.matchedProduct.batteryDate}</span>
                                                          </div>
                                                        )}
                                                        {p.matchedProduct.upsPhase && (
                                                          <div className="flex flex-col">
                                                            <span className="text-slate-400 font-medium">UPS Phase:</span>
                                                            <span className="font-bold text-slate-800">{p.matchedProduct.upsPhase}</span>
                                                          </div>
                                                        )}
                                                        {p.matchedProduct.upsKva && (
                                                          <div className="flex flex-col">
                                                            <span className="text-slate-400 font-medium">UPS Rating (KVA):</span>
                                                            <span className="font-bold text-slate-800">{p.matchedProduct.upsKva}</span>
                                                          </div>
                                                        )}
                                                      </div>
                                                    )}
                                                  </div>
 
                                                  <div className="text-right flex-shrink-0">
                                                    <div className="text-[9px] text-slate-400 font-semibold uppercase tracking-wider">Bill Ref</div>
                                                    <span className="font-mono text-[9px] font-bold bg-slate-150 text-slate-700 px-1.5 py-0.5 rounded-sm block mt-0.5">
                                                      {p.invoiceNumber}
                                                    </span>
                                                  </div>
                                                </div>
 
                                                {p.soldSerials && p.soldSerials.length > 0 && (
                                                  <div className="bg-indigo-50/20 p-2.5 rounded-xl border border-indigo-100/30 space-y-1.5">
                                                    <span className="text-[8.5px] font-bold text-indigo-600 uppercase tracking-wider block">Equipment Serial Numbers & Specific Unit Details:</span>
                                                    <div className="flex flex-wrap gap-2">
                                                      {p.soldSerials.map(sn => {
                                                        const replacementHistory = (replacements || []).find(r => r.newSerialNumber === sn || r.faultySerialNumber === sn);
                                                        const unitInfo = p.matchedProduct?.serialNumbers?.find(u => u.serialNumber === sn);
                                                        return (
                                                          <div key={sn} className="inline-flex flex-col bg-white border border-indigo-100/50 p-2 rounded-lg shadow-xs text-left min-w-[130px]">
                                                            <span className="text-[10px] font-mono text-indigo-900 font-extrabold">
                                                              S/N: {sn}
                                                            </span>
                                                            {unitInfo?.mfgNumber && (
                                                              <span className="text-[8.5px] text-slate-500 font-mono mt-0.5">
                                                                Mfg No: <span className="font-bold text-slate-700">{unitInfo.mfgNumber}</span>
                                                              </span>
                                                            )}
                                                            {unitInfo?.id && unitInfo.id !== sn && (
                                                              <span className="text-[8.5px] text-slate-500 font-mono">
                                                                QR Code: <span className="font-semibold text-slate-700">{unitInfo.id}</span>
                                                              </span>
                                                            )}
                                                            {unitInfo?.dateAdded && (
                                                              <span className="text-[8px] text-slate-400 mt-0.5">
                                                                Stock In: {unitInfo.dateAdded}
                                                              </span>
                                                            )}
                                                            {replacementHistory && (
                                                              <span className={`text-[8px] mt-1 px-1 py-0.5 rounded font-extrabold text-center border ${
                                                                replacementHistory.newSerialNumber === sn 
                                                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-100' 
                                                                  : 'bg-rose-50 text-rose-700 border-rose-100'
                                                              }`}>
                                                                {replacementHistory.newSerialNumber === sn 
                                                                  ? `🔄 Swap (Old S/N: ${replacementHistory.faultySerialNumber})` 
                                                                  : `⚠️ Returned Faulty on ${replacementHistory.replacementDate}`}
                                                              </span>
                                                            )}
                                                          </div>
                                                        );
                                                      })}
                                                    </div>
                                                  </div>
                                                )}

                                                <div className="pt-2 border-t border-dashed border-slate-200 flex justify-between items-center text-[10px]">
                                                  <div className="flex items-center gap-1 text-slate-400">
                                                    <span>Warranty:</span>
                                                    <span className="font-semibold text-slate-600">{p.warranty}</span>
                                                  </div>
                                                  <div className="flex items-center gap-1.5">
                                                    <span className={`w-1.5 h-1.5 rounded-full ${isWActive ? 'bg-emerald-500 animate-pulse' : 'bg-rose-400'}`} />
                                                    <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                                                      isWActive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600'
                                                    }`}>
                                                      {p.warrantyStatus.text}
                                                    </span>
                                                  </div>
                                                </div>
                                              </div>
                                            );
                                          })}
                                        </div>
                                      </div>

                                      {/* Right Column: Swapped & Replaced Equipment History (બદલાયેલ સાધનોનો ઇતિહાસ) */}
                                      <div className="space-y-3">
                                        <div className="flex items-center justify-between border-b border-slate-150 pb-2.5">
                                          <h4 className="font-bold text-xs uppercase tracking-wider text-rose-700 flex items-center gap-1.5">
                                            <RotateCcw className="w-4 h-4 text-rose-500" />
                                            <span>🔄 Model Swaps & Upgrades ({(replacements || []).filter(r => r.customerId === c.id).length})</span>
                                          </h4>
                                          <span className="text-[10px] bg-rose-50 text-rose-700 font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider">
                                            બદલાયેલ સાધનોનો ઇતિહાસ
                                          </span>
                                        </div>

                                        <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                                          {(() => {
                                            const customerReplacements = (replacements || []).filter(r => r.customerId === c.id);
                                            
                                            if (customerReplacements.length === 0) {
                                              return (
                                                <div className="text-center py-10 border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50/50 p-6">
                                                  <RotateCcw className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                                                  <p className="text-xs font-bold text-slate-500">No Swapped Products Logged</p>
                                                  <p className="text-[10px] text-slate-400 mt-1">આ ગ્રાહકે કોઈ સાધનો બદલાવેલ નથી.</p>
                                                </div>
                                              );
                                            }

                                            return customerReplacements.map(repl => {
                                              const priceDiff = (repl.priceDifference || 0);
                                              return (
                                                <div key={repl.id} className="p-4 rounded-xl border border-rose-100 bg-white shadow-xs space-y-3">
                                                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                                                    <span className="font-bold text-xs text-rose-700 uppercase tracking-wider flex items-center gap-1.5">
                                                      <span>🔄 Model Replacement Completed</span>
                                                    </span>
                                                    <span className="text-[10px] text-slate-500 font-mono font-semibold bg-slate-100 px-2 py-0.5 rounded">
                                                      Date: {repl.replacementDate}
                                                    </span>
                                                  </div>

                                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-left">
                                                    {/* Returned Old Product */}
                                                    <div className="p-2.5 bg-rose-50/30 border border-rose-100/80 rounded-lg space-y-1">
                                                      <span className="font-bold text-[8.5px] uppercase text-rose-700 tracking-wider block">🔴 FAULTY RETURNED (જૂની પ્રોડક્ટ)</span>
                                                      <h6 className="font-bold text-slate-800 text-[11px] truncate">{repl.productName}</h6>
                                                      <div className="text-[9.5px] text-slate-600 font-mono space-y-0.5">
                                                        <div><span className="text-slate-400">S/N:</span> <span className="font-bold text-slate-700">{repl.faultySerialNumber}</span></div>
                                                        {repl.faultyMfgNumber && (
                                                          <div><span className="text-slate-400">Mfg No:</span> <span className="font-bold text-slate-700">{repl.faultyMfgNumber}</span></div>
                                                        )}
                                                        <div><span className="text-slate-400">Purchase Date (ખરીદ તારીખ):</span> <span className="font-bold text-slate-700">{repl.purchaseDate}</span></div>
                                                        <div className="pt-1 mt-1 border-t border-rose-100/30 text-rose-800 font-semibold flex justify-between">
                                                          <span>Price:</span>
                                                          <span>₹{(repl.originalPrice || 0).toLocaleString('en-IN')}</span>
                                                        </div>
                                                      </div>
                                                    </div>

                                                    {/* Replacement New Product */}
                                                    <div className="p-2.5 bg-emerald-50/30 border border-emerald-100/80 rounded-lg space-y-1">
                                                      <span className="font-bold text-[8.5px] uppercase text-emerald-700 tracking-wider block">🟢 REPLACEMENT ISSUED (નવી પ્રોડક્ટ)</span>
                                                      <h6 className="font-bold text-slate-800 text-[11px] truncate">{repl.newProductName || 'Replacement Unit'}</h6>
                                                      <div className="text-[9.5px] text-slate-600 font-mono space-y-0.5">
                                                        <div><span className="text-slate-400">S/N:</span> <span className="font-bold text-slate-700">{repl.newSerialNumber}</span></div>
                                                        {repl.newMfgNumber && (
                                                          <div><span className="text-slate-400">Mfg No:</span> <span className="font-bold text-slate-700">{repl.newMfgNumber}</span></div>
                                                        )}
                                                        <div><span className="text-slate-400">Sale Date (વેચાણ તારીખ):</span> <span className="font-bold text-slate-700">{repl.replacementDate}</span></div>
                                                        <div className="pt-1 mt-1 border-t border-emerald-100/30 text-emerald-800 font-semibold flex justify-between">
                                                          <span>Price:</span>
                                                          <span>₹{(repl.replacementPrice || 0).toLocaleString('en-IN')}</span>
                                                        </div>
                                                      </div>
                                                    </div>
                                                  </div>

                                                  {/* Extra upgrade calculations */}
                                                  <div className="pt-2 border-t border-slate-100 text-[10px] flex flex-wrap justify-between items-center gap-2">
                                                    <div className="text-slate-500">
                                                      Upgrade Charge: <span className="font-bold font-mono text-slate-700">₹{priceDiff.toLocaleString('en-IN')}</span>
                                                    </div>
                                                    {priceDiff > 0 && (
                                                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${
                                                        repl.extraPaymentStatus === 'Received' 
                                                          ? 'bg-emerald-50 text-emerald-700 border-emerald-150' 
                                                          : 'bg-amber-50 text-amber-700 border-amber-150'
                                                      }`}>
                                                        💰 Extra Fee: {repl.extraPaymentStatus === 'Received' ? 'Received (મેળવેલ)' : 'Pending (બાકી)'}
                                                      </span>
                                                    )}
                                                  </div>
                                                </div>
                                              );
                                            });
                                          })()}
                                        </div>
                                      </div>

                                    </div>
                                  </div>
                                );
                              })()}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab 3.5: SUPPLIERS TAB */}
        {salesTab === 'suppliers' && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse" id="suppliers-table">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50 text-[11px] text-slate-500 font-semibold">
                  <th className="p-4">Supplier Company Name</th>
                  <th className="p-4">Contact Representative</th>
                  <th className="p-4">Email Address</th>
                  <th className="p-4">Telephone</th>
                  <th className="p-4">Address</th>
                  {onDeleteSupplier && <th className="p-4 text-center">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                {suppliers
                  .filter(s => s.name.toLowerCase().includes(searchQuery.toLowerCase()) || s.contactName.toLowerCase().includes(searchQuery.toLowerCase()))
                  .map(s => (
                    <tr key={s.id} className="hover:bg-slate-50/50 transition-colors" id={`supplier-row-${s.id}`}>
                      <td className="p-4 font-bold text-slate-800">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-xs uppercase shrink-0">
                            {s.name.charAt(0)}
                          </div>
                          <span>{s.name}</span>
                        </div>
                      </td>
                      <td className="p-4 font-semibold text-slate-600">{s.contactName}</td>
                      <td className="p-4 text-slate-500 font-mono">{s.email}</td>
                      <td className="p-4 text-slate-500 font-mono">{s.phone}</td>
                      <td className="p-4 text-slate-600 max-w-xs truncate" title={s.address}>{s.address}</td>
                      {onDeleteSupplier && (
                        <td className="p-4 text-center">
                          <button
                            id={`btn-delete-supplier-${s.id}`}
                            onClick={() => {
                              if (confirm(`Are you sure you want to delete supplier "${s.name}"?`)) {
                                onDeleteSupplier(s.id);
                              }
                            }}
                            className="p-1.5 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded-lg transition-colors inline-flex items-center justify-center"
                            title="Delete Supplier"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                {suppliers.filter(s => s.name.toLowerCase().includes(searchQuery.toLowerCase()) || s.contactName.toLowerCase().includes(searchQuery.toLowerCase())).length === 0 && (
                  <tr>
                    <td colSpan={onDeleteSupplier ? 6 : 5} className="p-8 text-center text-slate-400 italic font-mono">
                      No suppliers found matching current search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab 4: QUOTATIONS BOARD */}
        {salesTab === 'quotations' && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse" id="quotations-table">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50 text-[11px] text-slate-500 font-semibold">
                  <th className="p-4">Quotation Number</th>
                  <th className="p-4">Corporate Client</th>
                  <th className="p-4">Issue Date</th>
                  <th className="p-4">Valid Until Date</th>
                  <th className="p-4 text-right">Total Deal Value</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-center">Diagnostics Check</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                {quotations
                  .filter(q => q.quotationNumber.toLowerCase().includes(searchQuery.toLowerCase()))
                  .map(q => {
                    const client = customers.find(c => c.id === q.customerId);
                    const qStyles = {
                      Draft: 'bg-slate-100 text-slate-600 border-slate-200',
                      Sent: 'bg-blue-50 text-blue-600 border-blue-100',
                      Accepted: 'bg-emerald-50 text-emerald-700 border-emerald-100',
                      Declined: 'bg-rose-50 text-rose-700 border-rose-100'
                    };
                    return (
                      <tr key={q.id} className="hover:bg-slate-50/50 transition-colors" id={`quotation-row-${q.id}`}>
                        <td className="p-4 font-mono font-bold text-slate-800">{q.quotationNumber}</td>
                        <td className="p-4">
                          <div className="font-bold text-slate-800">{client?.name}</div>
                          <div className="text-[10px] text-slate-400 font-medium">{client?.company}</div>
                        </td>
                        <td className="p-4 text-slate-500 font-mono">{q.date}</td>
                        <td className="p-4 text-slate-500 font-mono">{q.validUntil}</td>
                        <td className="p-4 text-right font-mono font-bold text-slate-800">₹{q.totalAmount.toLocaleString('en-IN')}</td>
                        
                        <td className="p-4">
                          <span className={`px-2 py-0.5 border rounded-full text-[9px] font-bold ${qStyles[q.status] || ''}`}>
                            {q.status}
                          </span>
                        </td>

                        <td className="p-4 text-center">
                          <button
                            id={`btn-diagnostics-${q.id}`}
                            onClick={() => alert(`Reviewing active line items for ${q.quotationNumber}: \n` + q.items.map(item => `• ${item.description} (x${item.quantity}) — ₹${item.unitPrice.toLocaleString()}`).join('\n'))}
                            className="px-2 py-1 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-[10px] font-semibold"
                          >
                            Review Items
                          </button>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}

      </div>

      {/* LIVE CAMERA BARCODE SCANNER OVERLAY */}
      {showCameraScanner && (
        <BarcodeCameraScanner
          onScanSuccess={handleLiveQrCodeScan}
          onClose={() => setShowCameraScanner(false)}
        />
      )}

      {/* SCANNED PRODUCT DETAILS OVERLAY POPUP */}
      {scannedProductToShow && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200" id="scanned-product-details-modal">
          <div className="bg-white rounded-3xl border border-slate-200 w-full max-w-lg overflow-hidden shadow-2xl relative animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="bg-slate-50 border-b border-slate-100 px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2 text-left">
                <span className="p-1.5 bg-blue-50 text-blue-600 rounded-lg">
                  <Package className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-800">Scanned Product Details</h3>
                  <p className="text-[10px] text-slate-400 font-mono">QR Code Match Verified</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setScannedProductToShow(null)}
                className="p-1.5 hover:bg-slate-200 rounded-lg text-slate-400 hover:text-slate-600 transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Content Body */}
            <div className="p-6 space-y-4 text-left">
              <div className="bg-blue-50/50 p-4 rounded-2xl border border-blue-100/60 flex gap-4 items-start">
                <div className="p-3 bg-white rounded-xl border border-blue-100 shadow-sm flex-shrink-0">
                  <QrCode className="w-8 h-8 text-blue-600" />
                </div>
                <div>
                  <span className="text-[9px] font-bold text-blue-600 uppercase tracking-widest bg-blue-100 px-2 py-0.5 rounded-full">{scannedProductToShow.category}</span>
                  <h4 className="text-base font-bold text-slate-800 mt-1.5">{scannedProductToShow.name}</h4>
                  <p className="text-xs text-slate-500 font-medium">{isSupplierCategory(scannedProductToShow.category) ? 'Supplier: ' : 'Brand: '}<span className="text-slate-700 font-semibold">{scannedProductToShow.brand}</span></p>
                  {scannedSerialToShow && (
                    <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 bg-indigo-50 text-indigo-700 border border-indigo-100 rounded-lg text-[10px] font-extrabold font-mono shadow-sm">
                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 animate-pulse" />
                      <span>🎯 SCANNED S/N: {scannedSerialToShow}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Data Grid specifications */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <span className="text-[10px] font-semibold text-slate-400 block uppercase tracking-wider">Product SKU</span>
                  <span className="font-mono font-bold text-slate-700">{scannedProductToShow.sku}</span>
                </div>
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <span className="text-[10px] font-semibold text-slate-400 block uppercase tracking-wider">Scanned QR Code</span>
                  <span className="font-mono font-bold text-slate-700">{scannedProductToShow.id}</span>
                </div>
                {scannedProductToShow.model && (
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <span className="text-[10px] font-semibold text-slate-400 block uppercase tracking-wider">Model</span>
                    <span className="font-bold text-slate-700">{scannedProductToShow.model}</span>
                  </div>
                )}
                {scannedProductToShow.warranty && (
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <span className="text-[10px] font-semibold text-slate-400 block uppercase tracking-wider">Warranty</span>
                    <span className="font-bold text-slate-700">{scannedProductToShow.warranty}</span>
                  </div>
                )}
                {scannedProductToShow.ampCapacity && (
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <span className="text-[10px] font-semibold text-slate-400 block uppercase tracking-wider">Ampere Capacity</span>
                    <span className="font-bold text-slate-700">{scannedProductToShow.ampCapacity}</span>
                  </div>
                )}
                {scannedProductToShow.batteryAh && (
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <span className="text-[10px] font-semibold text-slate-400 block uppercase tracking-wider">Battery AH</span>
                    <span className="font-bold text-slate-700">{scannedProductToShow.batteryAh}</span>
                  </div>
                )}
                {scannedProductToShow.inverterType && (
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <span className="text-[10px] font-semibold text-slate-400 block uppercase tracking-wider">Inverter Type</span>
                    <span className="font-bold text-slate-700">{scannedProductToShow.inverterType}</span>
                  </div>
                )}
                {scannedProductToShow.upsKva && (
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <span className="text-[10px] font-semibold text-slate-400 block uppercase tracking-wider">UPS KVA</span>
                    <span className="font-bold text-slate-700">{scannedProductToShow.upsKva}</span>
                  </div>
                )}
                {scannedProductToShow.upsPhase && (
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <span className="text-[10px] font-semibold text-slate-400 block uppercase tracking-wider">Phase</span>
                    <span className="font-bold text-slate-700">{scannedProductToShow.upsPhase}</span>
                  </div>
                )}
                {scannedProductToShow.inputVoltage && (
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <span className="text-[10px] font-semibold text-slate-400 block uppercase tracking-wider">Input Voltage</span>
                    <span className="font-bold text-slate-700">{scannedProductToShow.inputVoltage}</span>
                  </div>
                )}
                {scannedProductToShow.outputVoltage && (
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <span className="text-[10px] font-semibold text-slate-400 block uppercase tracking-wider">Output Voltage</span>
                    <span className="font-bold text-slate-700">{scannedProductToShow.outputVoltage}</span>
                  </div>
                )}
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 col-span-2">
                  <div className="flex justify-between items-center">
                    <div>
                      <span className="text-[10px] font-semibold text-slate-400 block uppercase tracking-wider">Available Stock</span>
                      <span className={`font-bold ${scannedProductToShow.stock > scannedProductToShow.minStock ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {scannedProductToShow.stock} {scannedProductToShow.unit}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Information */}
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100 text-[11px] text-slate-500 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse flex-shrink-0" />
                <span>This item is now added to the invoice list. Complete checkout on the right panel by entering customer details to complete the sale.</span>
              </div>
            </div>

            {/* Footer buttons */}
            <div className="bg-slate-50 px-6 py-4 border-t border-slate-100 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setScannedProductToShow(null)}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-md transition-all text-center cursor-pointer"
              >
                Close & Continue to Customer Details
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WARRANTY CAMERA SCANNER OVERLAY */}
      {showWarrantyScanner && (
        <QRCodeScanner
          onScanSuccess={(scannedText) => {
            setShowWarrantyScanner(false);
            const lookupResult = performSerialLookup(scannedText, 'ALL');
            if (lookupResult) {
              setScannedWarrantyResult(lookupResult);
            } else {
              alert(`No matching product or serial record found for code: ${scannedText}`);
            }
          }}
          onClose={() => setShowWarrantyScanner(false)}
        />
      )}

      {/* DETAILED WARRANTY REPORT CARD / DIAGNOSTICS OVERLAY */}
      {scannedWarrantyResult && (() => {
        const res = scannedWarrantyResult;
        
        // Dynamic test shortcuts
        const list: string[] = [];
        products.forEach(p => {
          if (p.serialNumbers) {
            p.serialNumbers.slice(0, 2).forEach(u => {
              if (u.serialNumber && !list.includes(u.serialNumber)) list.push(u.serialNumber);
              if (u.mfgNumber && !list.includes(u.mfgNumber)) list.push(u.mfgNumber);
            });
          }
        });
        invoices.forEach(inv => {
          inv.items.forEach(item => {
            if (item.soldSerials) {
              item.soldSerials.slice(0, 2).forEach(sn => {
                if (sn && !list.includes(sn)) list.push(sn);
              });
            }
          });
        });
        if (list.length === 0) {
          list.push("M2K 26 JULY 4", "M2K 26 JULY 3", "ELCB-12345", "SERV-MIC-50K-2993");
        }
        const modalShortcuts = list.slice(0, 5);

        return (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200" id="scanned-warranty-diagnostics-modal">
            <div className="bg-white rounded-3xl border border-slate-200 w-full max-w-xl overflow-hidden shadow-2xl relative animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
              
              {/* Header */}
              <div className="bg-slate-50 border-b border-slate-100 px-6 py-4 flex items-center justify-between flex-shrink-0">
                <div className="flex items-center gap-2 text-left">
                  <span className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg">
                    <ShieldCheck className="w-5 h-5" />
                  </span>
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-800">Product & Warranty Diagnostics</h3>
                    <p className="text-[10px] text-slate-400 font-mono">સાધનની વોરંટી અને વિગતોનો લાઈવ રિપોર્ટ</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setScannedWarrantyResult(null)}
                  className="p-1.5 hover:bg-slate-200 rounded-lg text-slate-400 hover:text-slate-600 transition-all cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable Content */}
              <div className="p-6 space-y-4 overflow-y-auto text-left flex-1">
                
                {/* Search Manual / Correction Bar */}
                <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl space-y-2 font-sans">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Verify another Product ID (pid) manually (મેન્યુઅલ પ્રોડક્ટ ID શોધો):</span>
                  <form onSubmit={(e) => {
                    e.preventDefault();
                    const lookup = performSerialLookup(warrantySearchInput, 'ALL');
                    if (lookup) {
                      setScannedWarrantyResult(lookup);
                    } else {
                      alert(`No matching product or serial record found for code: ${warrantySearchInput}`);
                    }
                  }} className="space-y-2">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Enter Product ID (pid) / Serial Number..."
                        value={warrantySearchInput}
                        onChange={(e) => setWarrantySearchInput(e.target.value)}
                        className="flex-1 bg-white border border-slate-250 rounded-lg px-3 py-1.5 text-xs text-slate-800 outline-none focus:border-indigo-500 font-mono uppercase"
                      />
                      <button
                        type="submit"
                        className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs px-4 py-1.5 rounded-lg shadow-sm transition-all cursor-pointer"
                      >
                        Search
                      </button>
                    </div>
                  </form>
                  <div className="flex flex-wrap gap-1.5 items-center mt-1">
                    <span className="text-[9px] text-slate-400 font-medium">Click to test database entries:</span>
                    {modalShortcuts.map(sn => (
                      <button
                        key={sn}
                        type="button"
                        onClick={() => {
                          setWarrantySearchInput(sn);
                          const lookup = performSerialLookup(sn, 'ALL');
                          if (lookup) {
                            setScannedWarrantyResult(lookup);
                          }
                        }}
                        className="text-[9px] font-mono bg-white hover:bg-indigo-50 text-indigo-700 border border-slate-200 rounded px-1.5 py-0.5 font-bold transition-all"
                      >
                        {sn}
                      </button>
                    ))}
                  </div>
                </div>

                {res.success ? (
                  res.isProductIdLookup ? (
                    <div className="space-y-4 font-sans text-left">
                      {/* Scanned Unit Status Ribbon if scanned a specific unit */}
                      {res.unit && (
                        res.unit.status === 'Available' ? (
                          <div className="bg-emerald-50 border border-emerald-150 p-3 rounded-2xl flex items-center gap-2.5">
                            <span className="p-1.5 bg-white rounded-lg text-emerald-650 border border-emerald-100">
                              <Package className="w-5 h-5 text-emerald-650" />
                            </span>
                            <div>
                              <span className="text-[9px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">Unsold Stock (સ્ટોક માં ઉપલબ્ધ)</span>
                              <h4 className="text-xs font-bold text-slate-800 mt-1">In Stock (આ સાધન વેચાણ બાકી છે)</h4>
                              <p className="text-[10px] text-slate-500 font-medium mt-0.5">
                                S/N: <span className="font-mono font-bold text-slate-700">{res.unit.serialNumber}</span>
                                {res.unit.mfgNumber && <> | Mfg No: <span className="font-mono font-bold text-slate-700">{res.unit.mfgNumber}</span></>}
                              </p>
                            </div>
                          </div>
                        ) : res.unit.status === 'Sold' ? (
                          res.warrantyStatus.status === 'Active' ? (
                            <div className="bg-emerald-50 border border-emerald-150 p-3 rounded-2xl flex items-center gap-2.5">
                              <span className="p-1.5 bg-white rounded-lg text-emerald-600 border border-emerald-100">
                                <ShieldCheck className="w-5 h-5" />
                              </span>
                              <div>
                                <span className="text-[9px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">🛡️ Active Warranty</span>
                                <h4 className="text-xs font-bold text-slate-800 mt-1">Warranty Active (વોરંટી ચાલુ છે)</h4>
                                <p className="text-[10px] text-emerald-800 font-medium">{res.warrantyStatus.text}</p>
                                <p className="text-[10px] text-slate-500 font-medium mt-0.5">
                                  S/N: <span className="font-mono font-bold text-slate-700">{res.unit.serialNumber}</span>
                                </p>
                              </div>
                            </div>
                          ) : (
                            <div className="bg-rose-50 border border-rose-150 p-3 rounded-2xl flex items-center gap-2.5">
                              <span className="p-1.5 bg-white rounded-lg text-rose-600 border border-rose-100">
                                <AlertTriangle className="w-5 h-5" />
                              </span>
                              <div>
                                <span className="text-[9px] bg-rose-100 text-rose-800 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">⚠️ Expired</span>
                                <h4 className="text-xs font-bold text-slate-800 mt-1">Warranty Expired (વોરંટી પુરી થયેલ છે)</h4>
                                <p className="text-[10px] text-rose-800 font-medium">{res.warrantyStatus.text}</p>
                                <p className="text-[10px] text-slate-500 font-medium mt-0.5">
                                  S/N: <span className="font-mono font-bold text-slate-700">{res.unit.serialNumber}</span>
                                </p>
                              </div>
                            </div>
                          )
                        ) : (
                          <div className="bg-slate-100 border border-slate-200 p-3 rounded-2xl flex items-center gap-2.5">
                            <span className="p-1.5 bg-white rounded-lg text-slate-500 border border-slate-200">
                              <Package className="w-5 h-5" />
                            </span>
                            <div>
                              <span className="text-[9px] bg-slate-200 text-slate-700 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">{res.unit.status}</span>
                              <h4 className="text-xs font-bold text-slate-800 mt-1">Unit Status: {res.unit.status}</h4>
                              <p className="text-[10px] text-slate-500 font-medium mt-0.5">
                                S/N: <span className="font-mono font-bold text-slate-700">{res.unit.serialNumber}</span>
                              </p>
                            </div>
                          </div>
                        )
                      )}

                      {/* Product Specifications Card */}
                      <div className="p-4 rounded-2xl border border-slate-205 bg-slate-50/50 space-y-3">
                        <div className="flex gap-3 items-start">
                          <div className="p-3 bg-indigo-50 border border-indigo-100 rounded-xl text-indigo-600">
                            <Package className="w-7 h-7" />
                          </div>
                          <div className="text-left flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[9px] font-bold bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full uppercase tracking-wider">
                                {res.product.category}
                              </span>
                              {res.stockInfo.available === 0 && res.stockInfo.total > 0 && (
                                <span className="text-[9px] font-bold bg-rose-100 text-rose-700 px-2 py-0.5 rounded-full uppercase tracking-wider">
                                  🚨 Sold Out (બધો માલ વેચાઈ ગયો)
                                </span>
                              )}
                            </div>
                            <h4 className="font-extrabold text-slate-800 text-sm sm:text-base mt-1.5">{res.product.name}</h4>
                            <p className="text-[10.5px] text-slate-500 mt-0.5">Brand: <span className="font-bold text-slate-700">{res.product.brand}</span> | Base Price: <span className="font-mono font-bold text-slate-900">₹{res.product.price.toLocaleString('en-IN')}</span></p>
                          </div>
                        </div>

                        {/* Stock breakdown grid */}
                        <div className="grid grid-cols-3 gap-2 text-center pt-2 border-t border-slate-200/60">
                          <div className="bg-white border border-slate-150 rounded-xl p-1.5">
                            <span className="text-[9px] text-slate-400 font-bold block uppercase tracking-wider">Total Stock</span>
                            <span className="text-xs font-extrabold text-slate-700 font-mono">{res.stockInfo.total}</span>
                          </div>
                          <div className="bg-white border border-slate-150 rounded-xl p-1.5">
                            <span className="text-[9px] text-emerald-500 font-bold block uppercase tracking-wider">Available</span>
                            <span className="text-xs font-extrabold text-emerald-600 font-mono">{res.stockInfo.available}</span>
                          </div>
                          <div className="bg-white border border-slate-150 rounded-xl p-1.5">
                            <span className="text-[9px] text-indigo-500 font-bold block uppercase tracking-wider">Sold Units</span>
                            <span className="text-xs font-extrabold text-indigo-600 font-mono">{res.stockInfo.sold}</span>
                          </div>
                        </div>

                        {/* Detailed Attributes Grid */}
                        <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[10px] pt-3 border-t border-slate-200/60 text-slate-600">
                          <div>
                            <span className="text-slate-400 font-semibold block uppercase tracking-wider text-[8px]">Product ID (PID)</span>
                            <span className="font-mono font-bold text-slate-700">{res.product.id}</span>
                          </div>
                          {res.product.sku && (
                            <div>
                              <span className="text-slate-400 font-semibold block uppercase tracking-wider text-[8px]">SKU Reference</span>
                              <span className="font-mono font-bold text-slate-700">{res.product.sku}</span>
                            </div>
                          )}
                          {res.product.model && (
                            <div>
                              <span className="text-slate-400 font-semibold block uppercase tracking-wider text-[8px]">Model No</span>
                              <span className="font-semibold text-slate-800">{res.product.model}</span>
                            </div>
                          )}
                          {res.product.warranty && (
                            <div>
                              <span className="text-slate-400 font-semibold block uppercase tracking-wider text-[8px]">Warranty Period</span>
                              <span className="font-semibold text-slate-800">{res.product.warranty}</span>
                            </div>
                          )}
                          {res.product.ampCapacity && (
                            <div>
                              <span className="text-slate-400 font-semibold block uppercase tracking-wider text-[8px]">Ampere Capacity</span>
                              <span className="font-semibold text-slate-800">{res.product.ampCapacity}</span>
                            </div>
                          )}
                          {res.product.batteryAh && (
                            <div>
                              <span className="text-slate-400 font-semibold block uppercase tracking-wider text-[8px]">Battery Ah</span>
                              <span className="font-semibold text-slate-800">{res.product.batteryAh} AH</span>
                            </div>
                          )}
                          {res.product.cost !== undefined && (
                            <div>
                              <span className="text-slate-400 font-semibold block uppercase tracking-wider text-[8px]">Landing Cost</span>
                              <span className="font-mono font-bold text-slate-700">₹{res.product.cost.toLocaleString('en-IN')}</span>
                            </div>
                          )}
                          {res.product.description && (
                            <div className="col-span-2">
                              <span className="text-slate-400 font-semibold block uppercase tracking-wider text-[8px]">Description</span>
                              <p className="text-slate-600 mt-0.5 leading-relaxed">{res.product.description}</p>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Customer ledger / Purchases List */}
                      {(!res.unit || res.unit.status === 'Sold') && res.allSoldSerials && res.allSoldSerials.length > 0 && (
                        <div className="space-y-2">
                          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block">
                            Customer Purchase Ledger (ગ્રાહક ખરીદી વિગતો)
                          </span>

                          {res.allSoldSerials && res.allSoldSerials.length > 0 ? (
                            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                              {res.allSoldSerials.map((sold: any, idx: number) => {
                                // Find customer details to show phone / email / company
                                const inv = invoices.find(i => i.invoiceNumber === sold.invoiceNo);
                                const cust = inv ? customers.find(c => String(c.id).trim().toLowerCase() === String(inv.customerId).trim().toLowerCase()) : undefined;
                                return (
                                  <div key={idx} className="p-3.5 bg-gradient-to-br from-white to-slate-50/50 border border-slate-200 rounded-2xl text-xs shadow-sm space-y-2.5 text-left">
                                    <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                                      <div>
                                        <span className="text-[10px] font-bold text-slate-400 uppercase">S/N: </span>
                                        <span className="font-mono font-bold text-slate-800 bg-slate-100 px-1.5 py-0.5 rounded">{sold.serial}</span>
                                      </div>
                                      <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">
                                        Invoice: {sold.invoiceNo}
                                      </span>
                                    </div>

                                    <div className="grid grid-cols-2 gap-y-2 gap-x-4 text-[10.5px] text-slate-600">
                                      <div>👤 Customer: <span className="font-bold text-slate-800">{cust?.name || sold.customerName}</span></div>
                                      <div>📅 Date: <span className="font-mono text-slate-800">{sold.date}</span></div>
                                      <div>💵 Sold Price: <span className="font-mono font-bold text-indigo-650">₹{sold.unitPrice.toLocaleString('en-IN')}</span></div>
                                      <div>📦 Qty: <span className="font-bold text-slate-800">{sold.quantity}</span></div>
                                      {cust && (
                                        <div className="col-span-2 flex flex-col gap-1 mt-1 border-t border-slate-100 pt-2 text-[9.5px] text-slate-500 bg-slate-50/60 p-2 rounded-xl">
                                          {cust.company && <div className="font-semibold text-slate-700">🏢 Company: <span className="font-bold">{cust.company}</span></div>}
                                          <div>📞 Phone: <span className="font-mono text-slate-750 font-bold">{cust.phone || 'N/A'}</span></div>
                                          <div>✉️ Email: <span className="text-slate-700">{cust.email || 'N/A'}</span></div>
                                          {cust.address && <div className="text-slate-500">📍 Address: <span className="text-slate-700">{cust.address}</span></div>}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <div className="p-6 bg-slate-50 border border-slate-150 rounded-2xl text-center text-xs text-slate-400 font-medium">
                              No units of this product have been sold yet.
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-4">
                    {/* Status Ribbon Indicator */}
                    {res.status === 'In Stock (Retail)' || res.status === 'In Stock (વેચાણ બાકી)' ? (
                      <div className="bg-slate-100 border border-slate-200 p-3 rounded-xl flex items-center gap-2.5">
                        <span className="p-1.5 bg-white rounded-lg text-slate-500 border border-slate-200">
                          <Package className="w-5 h-5" />
                        </span>
                        <div>
                          <span className="text-[9px] bg-slate-200 text-slate-700 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">Unsold Stock</span>
                          <h4 className="text-xs font-bold text-slate-800 mt-1">In Stock (વેચાણ થવાનું બાકી છે)</h4>
                          <p className="text-[10px] text-slate-500 font-medium">This product is available in your active inventory and hasn't been invoiced yet.</p>
                        </div>
                      </div>
                    ) : res.warrantyStatus.status === 'Active' ? (
                      <div className="bg-emerald-50 border border-emerald-150 p-3 rounded-xl flex items-center gap-2.5">
                        <span className="p-1.5 bg-white rounded-lg text-emerald-600 border border-emerald-100">
                          <ShieldCheck className="w-5 h-5" />
                        </span>
                        <div>
                          <span className="text-[9px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">🛡️ Active Warranty</span>
                          <h4 className="text-xs font-bold text-slate-800 mt-1">Warranty Active (વોરંટી ચાલુ છે)</h4>
                          <p className="text-[10px] text-emerald-800 font-medium">{res.warrantyStatus.text}</p>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-rose-50 border border-rose-150 p-3 rounded-xl flex items-center gap-2.5">
                        <span className="p-1.5 bg-white rounded-lg text-rose-600 border border-rose-100">
                          <AlertTriangle className="w-5 h-5" />
                        </span>
                        <div>
                          <span className="text-[9px] bg-rose-100 text-rose-800 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">⚠️ Expired</span>
                          <h4 className="text-xs font-bold text-slate-800 mt-1">Warranty Expired (વોરંટી પુરી થયેલ છે)</h4>
                          <p className="text-[10px] text-rose-800 font-medium">{res.warrantyStatus.text}</p>
                        </div>
                      </div>
                    )}

                    {/* Scanned Serial Details Box */}
                    <div className="p-3 bg-indigo-50/45 border border-indigo-100/60 rounded-xl">
                      <div className="grid grid-cols-2 gap-y-1.5 text-xs">
                        <div>
                          <span className="text-[10px] text-slate-400 block font-semibold uppercase tracking-wider">Scanned Query</span>
                          <span className="font-mono font-bold text-indigo-900">{res.query}</span>
                        </div>
                        {res.unit?.mfgNumber && (
                          <div>
                            <span className="text-[10px] text-slate-400 block font-semibold uppercase tracking-wider">Manufacturing No (Mfg)</span>
                            <span className="font-mono font-bold text-slate-700">{res.unit.mfgNumber}</span>
                          </div>
                        )}
                        {res.unit?.id && (
                          <div>
                            <span className="text-[10px] text-slate-400 block font-semibold uppercase tracking-wider">Scanned QR Code Reference</span>
                            <span className="font-mono font-bold text-slate-700">{res.unit.id}</span>
                          </div>
                        )}
                        <div>
                          <span className="text-[10px] text-slate-400 block font-semibold uppercase tracking-wider">Current Status</span>
                          <span className="font-bold text-slate-700">{res.unit?.status || res.status || 'Sold'}</span>
                        </div>
                      </div>
                    </div>

                    {/* Product Specs Details Card */}
                    {res.product && (
                      <div className="p-4 rounded-xl border border-slate-200 space-y-2">
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block border-b border-slate-100 pb-1">Product Specifications (સાધનની વિગતો)</span>
                        <div className="flex gap-3 items-start">
                          <div className="p-2 bg-slate-50 border border-slate-200 rounded-lg">
                            <QrCode className="w-6 h-6 text-slate-500" />
                          </div>
                          <div>
                            <span className="text-[8.5px] bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded font-extrabold uppercase">{res.product.category}</span>
                            <h4 className="font-bold text-slate-800 text-xs sm:text-sm mt-1">{res.product.name}</h4>
                            <p className="text-[10.5px] text-slate-500">Brand: <span className="font-semibold text-slate-700">{res.product.brand}</span></p>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-[10px] pt-1.5 text-slate-600">
                          {res.product.sku && <div><span className="text-slate-400">SKU:</span> <span className="font-mono text-slate-700">{res.product.sku}</span></div>}
                          {res.product.model && <div><span className="text-slate-400">Model:</span> <span className="text-slate-700">{res.product.model}</span></div>}
                          {res.product.ampCapacity && <div><span className="text-slate-400">Capacity:</span> <span className="text-slate-700">{res.product.ampCapacity}</span></div>}
                          {res.product.batteryAh && <div><span className="text-slate-400">Battery:</span> <span className="text-slate-700">{res.product.batteryAh} AH</span></div>}
                        </div>
                      </div>
                    )}

                    {/* Customer Owner Details */}
                    {res.customer ? (
                      <div className="p-4 rounded-xl border border-slate-200 bg-gradient-to-br from-white to-slate-50/50 space-y-2">
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block border-b border-slate-100 pb-1">Registered Customer (ખરીદનાર ગ્રાહક)</span>
                        <div className="text-xs">
                          <h5 className="font-extrabold text-slate-800 text-sm">{res.customer.name}</h5>
                          {res.customer.company && <p className="text-slate-500 text-[11px] font-semibold mt-0.5">{res.customer.company} ({res.customer.type})</p>}
                          
                          <div className="grid grid-cols-2 gap-1 text-[10px] text-slate-500 mt-2">
                            <div>📞 Phone: <span className="font-bold font-mono text-slate-700">{res.customer.phone || 'N/A'}</span></div>
                            <div>✉️ Email: <span className="font-semibold text-slate-700">{res.customer.email || 'N/A'}</span></div>
                            {res.customer.address && <div className="col-span-2 mt-1">📍 Address: <span className="text-slate-700">{res.customer.address}</span></div>}
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setExpandedCustomerId(res.customer.id);
                              setScannedWarrantyResult(null);
                              // Smooth scroll to row
                              setTimeout(() => {
                                const el = document.getElementById(`customer-row-${res.customer.id}`);
                                if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                              }, 150);
                            }}
                            className="text-[10px] font-extrabold text-indigo-700 hover:text-indigo-900 underline block mt-3 text-left"
                          >
                            👤 Go to Customer Profile & View All Active Warranties / Swaps (પ્રોફાઇલ જુઓ)
                          </button>
                        </div>
                      </div>
                    ) : (
                      (res.status !== 'In Stock (વેચાણ બાકી)' && res.status !== 'In Stock (Retail)') && (
                        <div className="p-3 bg-amber-50 border border-amber-100 rounded-xl text-xs text-amber-800">
                          ⚠️ Sold unit but no specific customer record matches in the direct CRM list.
                        </div>
                      )
                    )}

                    {/* Transaction & Bill Reference Details */}
                    {res.invoice && (
                      <div className="p-4 rounded-xl border border-slate-200 space-y-2">
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block border-b border-slate-100 pb-1">Sales Ledger Reference (બિલ ની વિગત)</span>
                        <div className="grid grid-cols-2 gap-y-1.5 text-[10.5px] text-slate-600">
                          <div>
                            <span className="text-slate-400">Invoice Number:</span> <span className="font-mono font-bold text-slate-800">{res.invoice.invoiceNumber}</span>
                          </div>
                          <div>
                            <span className="text-slate-400">Invoice Date:</span> <span className="font-mono font-bold text-slate-800">{res.invoice.date}</span>
                          </div>
                          <div>
                            <span className="text-slate-400">Sold Price:</span> <span className="font-mono font-bold text-slate-800">₹{(res.item?.unitPrice || res.product?.price || 0).toLocaleString('en-IN')}</span>
                          </div>
                          <div>
                            <span className="text-slate-400">Bill Payment:</span> <span className={`font-bold ${res.invoice.paymentStatus === 'Paid' ? 'text-emerald-600' : 'text-rose-600'}`}>{res.invoice.paymentStatus}</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Replacement / Model Swap Logs */}
                    {res.replacement && (
                      <div className="p-4 rounded-xl border border-rose-150 bg-rose-50/20 space-y-2.5">
                        <span className="text-[9px] font-bold text-rose-800 uppercase tracking-widest block border-b border-rose-100/50 pb-1">Model Swap & Replacement Log (બદલાયેલ સાધનની વિગત)</span>
                        <p className="text-[10.5px] text-rose-950 font-medium leading-relaxed">
                          This product is part of a swap completed on <span className="font-bold">{res.replacement.replacementDate}</span>.
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[10px] text-slate-700">
                          <div className="p-2 bg-white border border-rose-100 rounded">
                            <span className="font-extrabold text-[8px] text-rose-700 block uppercase">🔴 Old Faulty Returned</span>
                            <p className="font-semibold mt-0.5">{res.replacement.productName}</p>
                            <p className="font-mono text-[9px] mt-0.5">S/N: {res.replacement.faultySerialNumber}</p>
                          </div>
                          <div className="p-2 bg-white border border-rose-100 rounded">
                            <span className="font-extrabold text-[8px] text-emerald-700 block uppercase">🟢 New Replacement Issued</span>
                            <p className="font-semibold mt-0.5">{res.replacement.newProductName || 'Replacement Unit'}</p>
                            <p className="font-mono text-[9px] mt-0.5">S/N: {res.replacement.newSerialNumber}</p>
                          </div>
                        </div>
                        {res.replacement.priceDifference > 0 && (
                          <p className="text-[10px] font-bold text-rose-900">
                            💵 Upgrade Balance Paid: ₹{res.replacement.priceDifference.toLocaleString('en-IN')} ({res.replacement.extraPaymentStatus})
                          </p>
                        )}
                      </div>
                    )}

                  </div>)
                ) : (
                  <div className="py-8 text-center space-y-3">
                    <div className="p-3 bg-rose-50 border border-rose-100 rounded-2xl w-fit mx-auto text-rose-600">
                      <AlertTriangle className="w-8 h-8" />
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 text-sm">No Matching Records Found</h4>
                      <p className="text-[11px] text-slate-400 mt-0.5 font-mono">કોઈ વિગતો મળી નથી: "{res.query}"</p>
                      <p className="text-xs text-slate-500 mt-2 max-w-sm mx-auto">
                        We couldn't find any sold unit, unsold inventory item, or model replacement history matching this code. Please try typing a different serial number above or click one of the shortcut examples!
                      </p>
                    </div>
                  </div>
                )}

              </div>

              {/* Footer */}
              <div className="bg-slate-50 px-6 py-4 border-t border-slate-100 flex justify-end flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setScannedWarrantyResult(null)}
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-md transition-all text-center cursor-pointer"
                >
                  Close Report (બંધ કરો)
                </button>
              </div>

            </div>
          </div>
        );
      })()}

    </div>
  );
}
