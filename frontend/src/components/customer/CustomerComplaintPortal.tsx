import React, { useState, useRef } from 'react';
import { QrCode, 
  Wrench, CheckCircle2, Phone, PhoneCall, User, Mail, MapPin, 
  Search, ShieldCheck, ArrowRight, ClipboardList, Info, 
  HelpCircle, ChevronRight, Lock, Sparkles, Building2, Ticket, Check,
  Camera, Image, AlertTriangle, AlertCircle, Loader2, UserCheck,
  Zap, Cpu, Battery, Activity, Lightbulb, Wind, BatteryCharging, Server,
  Headphones, Upload
} from 'lucide-react';
import {  CompanyInfo, Customer, Product, ServiceTicket, Invoice, ProductReplacement } from '../../types';

function calculateDynamicWarranty(
  invoiceDate?: string,
  productWarranty?: string,
  unitWarrantyExpiry?: string
): { status: 'Active' | 'Expired' | 'N/A'; text: string; expiryDate?: string } {
  // If unit has a specific warranty expiry date, let's use it first
  if (unitWarrantyExpiry) {
    const cleanExpiry = unitWarrantyExpiry.toLowerCase().trim();
    if (cleanExpiry.includes('expired')) {
      return {
        status: 'Expired',
        text: unitWarrantyExpiry,
        expiryDate: undefined
      };
    }
    if (cleanExpiry !== 'active') {
      const expiryDate = new Date(unitWarrantyExpiry);
      if (!isNaN(expiryDate.getTime())) {
        const today = new Date();
        const diffMs = expiryDate.getTime() - today.getTime();
        if (diffMs <= 0) {
        return { 
          status: 'Expired', 
          text: `Expired (on ${unitWarrantyExpiry})`, 
          expiryDate: unitWarrantyExpiry 
        };
      }
      
      const totalDaysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
      if (totalDaysRemaining >= 30) {
        const monthsRemaining = Math.floor(totalDaysRemaining / 30);
        if (monthsRemaining >= 12) {
          const yearsRemaining = Math.floor(monthsRemaining / 12);
          const remainingMonths = monthsRemaining % 12;
          return {
            status: 'Active',
            text: `${yearsRemaining} Year${yearsRemaining > 1 ? 's' : ''}, ${remainingMonths} Month${remainingMonths > 1 ? 's' : ''} left`,
            expiryDate: unitWarrantyExpiry
          };
        }
        return {
          status: 'Active',
          text: `${monthsRemaining} Month${monthsRemaining > 1 ? 's' : ''} left`,
          expiryDate: unitWarrantyExpiry
        };
      }
      return {
        status: 'Active',
        text: `${totalDaysRemaining} Day${totalDaysRemaining > 1 ? 's' : ''} left`,
        expiryDate: unitWarrantyExpiry
      };
    }
  }
}

  // Otherwise, fall back to calculation based on invoice date + product warranty
  if (!invoiceDate) {
    return { status: 'Active', text: 'Active' };
  }

  const warrantyStr = productWarranty || '2 Years'; // Default to 2 Years if undefined
  if (!warrantyStr || warrantyStr.toLowerCase().trim() === 'n/a' || warrantyStr.toLowerCase().trim() === 'none') {
    return { status: 'N/A', text: 'No Warranty' };
  }

  const cleanWarranty = warrantyStr.toLowerCase().trim();
  let durationMonths = 0;

  const yearMatch = cleanWarranty.match(/(\d+)\s*(year|yr|y)/);
  const monthMatch = cleanWarranty.match(/(\d+)\s*(month|mo|m)/);

  if (yearMatch) {
    durationMonths += parseInt(yearMatch[1], 10) * 12;
  } else if (monthMatch) {
    durationMonths += parseInt(monthMatch[1], 10);
  } else {
    const rawMatch = cleanWarranty.match(/(\d+)/);
    if (rawMatch) {
      durationMonths += parseInt(rawMatch[1], 10) * 12;
    }
  }

  if (durationMonths === 0) {
    return { status: 'N/A', text: 'No Warranty' };
  }

  const purchaseDate = new Date(invoiceDate);
  if (isNaN(purchaseDate.getTime())) {
    return { status: 'N/A', text: 'Invalid Date' };
  }

  const expiryDate = new Date(purchaseDate);
  expiryDate.setMonth(expiryDate.getMonth() + durationMonths);

  const formattedExpiry = expiryDate.toISOString().split('T')[0];
  const today = new Date();
  const diffMs = expiryDate.getTime() - today.getTime();

  if (diffMs <= 0) {
    return { 
      status: 'Expired', 
      text: `Expired (on ${formattedExpiry})`, 
      expiryDate: formattedExpiry 
    };
  }

  const totalDaysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  if (totalDaysRemaining >= 30) {
    const monthsRemaining = Math.floor(totalDaysRemaining / 30);
    if (monthsRemaining >= 12) {
      const yearsRemaining = Math.floor(monthsRemaining / 12);
      const remainingMonths = monthsRemaining % 12;
      return { 
        status: 'Active', 
        text: `${yearsRemaining} Yr${yearsRemaining > 1 ? 's' : ''}, ${remainingMonths} Mo${remainingMonths > 1 ? 's' : ''} left`,
        expiryDate: formattedExpiry
      };
    }
    return { 
      status: 'Active', 
      text: `${monthsRemaining} Mo${monthsRemaining > 1 ? 's' : ''} left`,
      expiryDate: formattedExpiry
    };
  }

  return { 
    status: 'Active', 
    text: `${totalDaysRemaining} Day${totalDaysRemaining > 1 ? 's' : ''} left`,
    expiryDate: formattedExpiry
  };
}



function isItemDescriptionMatchCategory(desc: string, category: string): boolean {
  const d = desc.toLowerCase().trim();
  const c = category.toLowerCase().trim();
  
  if (c.includes("stabilizer") && d.includes("stabilizer")) {
    if (c.includes("three phase") && !d.includes("three phase") && !d.includes("3 phase") && !d.includes("3p")) return false;
    if (c.includes("single phase") && !d.includes("single phase") && !d.includes("1 phase") && !d.includes("1p")) return false;
    if (c.includes("ac stabilizer") && !d.includes("ac")) return false;
    if (c.includes("mainline") && !d.includes("mainline")) return false;
    if (c.includes("rm series") && !d.includes("rm")) return false;
    return true;
  }
  
  if (c.includes("battery") && d.includes("battery")) return true;
  if (c.includes("inverter") && d.includes("inverter")) return true;
  if (c.includes("elcb") && d.includes("elcb")) return true;
  if (c.includes("led") && d.includes("led")) return true;
  if (c.includes("ups") && d.includes("ups")) return true;
  
  return d.includes(c) || c.includes(d);
}

function getOriginalSerialNumber(serial: string, replacementsList: ProductReplacement[]): string {
  let current = serial.trim().toLowerCase();
  let found = true;
  let iterations = 0;
  while (found && iterations < 20) {
    const repl = replacementsList.find(r => r.newSerialNumber?.toLowerCase().trim() === current);
    if (repl && repl.faultySerialNumber) {
      current = repl.faultySerialNumber.toLowerCase().trim();
      iterations++;
    } else {
      found = false;
    }
  }
  return current;
}

function findProductForInvoiceItem(item: any, products: Product[]): Product | undefined {
  if (item.productId) {
    const p = products.find(x => x.id === item.productId);
    if (p) return p;
  }
  
  // Try matching by exact/substring description vs name or sku
  const desc = (item.description || '').toLowerCase().trim();
  if (!desc) return undefined;
  
  // Try matching by SKU
  const bySku = products.find(p => p.sku && desc.includes(p.sku.toLowerCase().trim()));
  if (bySku) return bySku;
  
  // Try matching by name (either way)
  const byName = products.find(p => {
    const name = (p.name || '').toLowerCase().trim();
    return name && (desc.includes(name) || name.includes(desc));
  });
  if (byName) return byName;
  
  // Try matching by keyword overlap (e.g. "stabilizer three phase - square" vs "Servo Voltage Stabilizer - Three Phase (Square Model)")
  const descWords = desc.split(/[\s\-\(\),]+/).filter(w => w.length > 2);
  if (descWords.length > 0) {
    const byKeywords = products.find(p => {
      const nameLower = (p.name || '').toLowerCase();
      const catLower = (p.category || '').toLowerCase();
      
      // Check if the product belongs to the matching category first
      if (!isCategoryMatch(catLower, desc) && !isItemDescriptionMatchCategory(desc, catLower)) return false;
      
      // Check if key words from description are in the product name
      const matchesAllKeywords = descWords.every(w => nameLower.includes(w) || catLower.includes(w));
      return matchesAllKeywords;
    });
    if (byKeywords) return byKeywords;
  }
  
  // Try matching by serials inside invoice items
  if (item.soldSerials && item.soldSerials.length > 0) {
    const bySerial = products.find(p => p.serialNumbers?.some(u => {
      const sn = u.serialNumber?.toLowerCase().trim();
      const mn = u.mfgNumber?.toLowerCase().trim();
      const bc = u.id?.toLowerCase().trim();
      return (sn && item.soldSerials.some((x: string) => x.toLowerCase().trim() === sn)) ||
             (mn && item.soldSerials.some((x: string) => x.toLowerCase().trim() === mn)) ||
             (bc && item.soldSerials.some((x: string) => x.toLowerCase().trim() === bc));
    }));
    if (bySerial) return bySerial;
  }

  return undefined;
}

function isCategoryMatch(selected: string, actual: string): boolean {
  if (!selected || !actual) return false;
  const sel = selected.toLowerCase().trim();
  const act = actual.toLowerCase().trim();
  
  if (sel === act) return true;
  if (sel.includes("battery") && act.includes("battery")) return true;
  
  if (sel.includes("stabilizer") && act.includes("stabilizer")) {
    if (sel.includes("three phase") && !act.includes("three phase")) return false;
    if (sel.includes("single phase") && !act.includes("single phase")) return false;
    if (sel.includes("ac stabilizer") && !act.includes("ac stabilizer") && !act.includes("single phase")) return false;
    if (sel.includes("mainline stabilizer") && !act.includes("mainline stabilizer")) return false;
    if (sel.includes("rm series") && !act.includes("rm series")) return false;
    return true;
  }
  
  return sel.includes(act) || act.includes(sel);
}

const PRODUCT_CATEGORIES = [
  { 
    id: "Servo Voltage Stabilizer - Three Phase (Square & Tower Model)", 
    name: "Three-Phase Stabilizer", 
    description: "Industrial square & tower stabilizers for heavy machinery",
    icon: Zap,
    color: "bg-indigo-50 border-indigo-100 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white" 
  },
  { 
    id: "Servo Voltage Stabilizer - Single Phase", 
    name: "Single-Phase Stabilizer", 
    description: "Residential & commercial single-phase voltage control",
    icon: Zap,
    color: "bg-blue-50 border-blue-100 text-blue-600 group-hover:bg-blue-600 group-hover:text-white" 
  },
  { 
    id: "Inverter", 
    name: "Power Inverter", 
    description: "Home backup power supplies and inverter units",
    icon: BatteryCharging,
    color: "bg-amber-50 border-amber-100 text-amber-600 group-hover:bg-amber-600 group-hover:text-white" 
  },
  { 
    id: "Online UPS", 
    name: "Online UPS System", 
    description: "Continuous clean power backup for critical hardware servers",
    icon: Cpu,
    color: "bg-purple-50 border-purple-100 text-purple-600 group-hover:bg-purple-600 group-hover:text-white" 
  },
  { 
    id: "Tubular Battery", 
    name: "Tubular Battery", 
    description: "Lead-acid and tubular batteries for power storage",
    icon: Battery,
    color: "bg-emerald-50 border-emerald-100 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white" 
  },
  { 
    id: "LED", 
    name: "LED Lights Range", 
    description: "Corporate, industrial, and residential energy-efficient lighting",
    icon: Lightbulb,
    color: "bg-yellow-50 border-yellow-100 text-yellow-600 group-hover:bg-yellow-500 group-hover:text-white" 
  },
  { 
    id: "Rm series Stabilizer", 
    name: "RM Series Stabilizer", 
    description: "Next-gen smart digital stabilizer range with LED indicators",
    icon: Sparkles,
    color: "bg-fuchsia-50 border-fuchsia-100 text-fuchsia-600 group-hover:bg-fuchsia-600 group-hover:text-white" 
  },
  { 
    id: "ELCB", 
    name: "ELCB Breaker", 
    description: "Earth leakage circuit breakers for electrical shock safety",
    icon: Activity,
    color: "bg-rose-50 border-rose-100 text-rose-600 group-hover:bg-rose-600 group-hover:text-white" 
  }
];

const FALLBACK_SHOWCASE_PRODUCTS: Record<string, { name: string; sku: string; specs: string[]; price: string; image: string }[]> = {
  "Servo Voltage Stabilizer - Three Phase (Square & Tower Model)": [
    { name: "3-Phase Industrial Tower Stabilizer", sku: "SST-3P-45KVA", specs: ["Capacity: 45 KVA", "Cooling: Oil Cooled", "Input: 340V - 460V", "Warranty: 2 Years"], price: "$1,850", image: "https://images.unsplash.com/photo-1581092160607-ee22621dd758?q=80&w=400" },
    { name: "High-Efficiency Square Model Servo", sku: "SST-3P-15KVA", specs: ["Capacity: 15 KVA", "Cooling: Air Cooled", "Input: 360V - 460V", "Warranty: 2 Years"], price: "$920", image: "https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?q=80&w=400" },
    { name: "Heavy Duty Grid Regulator", sku: "SST-3P-100KVA", specs: ["Capacity: 100 KVA", "Cooling: Oil Cooled", "Input: 300V - 480V", "Warranty: 3 Years"], price: "$3,400", image: "https://images.unsplash.com/photo-1504384308090-c894fdcc538d?q=80&w=400" }
  ],
  "Servo Voltage Stabilizer - Single Phase": [
    { name: "Sleek Digital Single-Phase Servo", sku: "SST-1P-5KVA", specs: ["Capacity: 5 KVA", "Microcontroller Based", "Input: 170V - 270V", "Warranty: 2 Years"], price: "$280", image: "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?q=80&w=400" },
    { name: "Heavy Load Domestic Stabilizer", sku: "SST-1P-10KVA", specs: ["Capacity: 10 KVA", "Digital Display", "Input: 140V - 280V", "Warranty: 2 Years"], price: "$490", image: "https://images.unsplash.com/photo-1544383835-bda2bc66a55d?q=80&w=400" }
  ],
  "Online UPS": [
    { name: "ProLink Online Double-Conversion UPS", sku: "UPS-ON-3KVA", specs: ["Capacity: 3 KVA", "Phase: Single Phase", "Zero Transfer Time", "Warranty: 2 Years"], price: "$750", image: "https://images.unsplash.com/photo-1601524909162-be87252be298?q=80&w=400" },
    { name: "Enterprise Rackmount Smart UPS", sku: "UPS-ON-10KVA", specs: ["Capacity: 10 KVA", "Phase: Three Phase In / Single Out", "LCD Control Interface", "Warranty: 3 Years"], price: "$2,100", image: "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?q=80&w=400" }
  ],
  "Inverter": [
    { name: "Pure Sine Wave Home Inverter", sku: "INV-SW-1500VA", specs: ["Capacity: 1500 VA", "DSP Sine Wave Tech", "Solar Charge Compatible", "Warranty: 2 Years"], price: "$190", image: "https://images.unsplash.com/photo-1620714223084-8fcacc6dfd8d?q=80&w=400" },
    { name: "Smart Lithium-Ready Inverter", sku: "INV-LI-2000VA", specs: ["Capacity: 2000 VA", "Lithium Battery Ready", "Fast Charging Mode", "Warranty: 3 Years"], price: "$310", image: "https://images.unsplash.com/photo-1620714223084-8fcacc6dfd8d?q=80&w=400" }
  ],
  "Battery": [
    { name: "PowerVolt Tall Tubular Battery", sku: "BAT-TT-150AH", specs: ["Capacity: 150 Ah", "Maintenance Free Design", "Deep Cycle Life", "Warranty: 36 Months"], price: "$145", image: "https://images.unsplash.com/photo-1548345680-f5475ea5df84?q=80&w=400" },
    { name: "MaxStorage Heavy-Duty Battery", sku: "BAT-TT-200AH", specs: ["Capacity: 200 Ah", "Acid Resistant Casing", "Extra Back-up Power", "Warranty: 48 Months"], price: "$210", image: "https://images.unsplash.com/photo-1620714223084-8fcacc6dfd8d?q=80&w=400" }
  ],
  "ELCB": [
    { name: "ShockShield Earth Leakage Breaker", sku: "ELCB-32A-30MA", specs: ["Current: 32 Amps", "Sensitivity: 30 mA", "Trip Time: < 0.1s", "Warranty: 1 Year"], price: "$45", image: "https://images.unsplash.com/photo-1558346490-a72e53ae2d4f?q=80&w=400" },
    { name: "Industrial ELCB Panel Unit", sku: "ELCB-63A-100MA", specs: ["Current: 63 Amps", "Sensitivity: 100 mA", "DIN Rail Mount", "Warranty: 2 Years"], price: "$85", image: "https://images.unsplash.com/photo-1558346490-a72e53ae2d4f?q=80&w=400" }
  ],
  "AC Stabilizer": [
    { name: "ClimateGuard AC Voltage Guard", sku: "ACS-4KVA-DIGI", specs: ["Capacity: 4 KVA (up to 1.5 Ton AC)", "Digital Voltmeter", "ITDS System Delay", "Warranty: 3 Years"], price: "$95", image: "https://images.unsplash.com/photo-1621905252507-b354bc25edac?q=80&w=400" },
    { name: "ClimateGuard Pro AC Stabilizer", sku: "ACS-5KVA-DIGI", specs: ["Capacity: 5 KVA (up to 2.0 Ton AC)", "Under/Over Voltage Cutoff", "Sleek Wall-mount Design", "Warranty: 3 Years"], price: "$120", image: "https://images.unsplash.com/photo-1621905252507-b354bc25edac?q=80&w=400" }
  ],
  "Mainline Stabilizer": [
    { name: "MainGuard Whole-House Regulator", sku: "MLS-10KVA", specs: ["Capacity: 10 KVA", "Working Range: 90V - 300V", "Automatic High Cut", "Warranty: 2 Years"], price: "$380", image: "https://images.unsplash.com/photo-1563770660941-20978e870e26?q=80&w=400" },
    { name: "MainGuard Premium Stabilizer", sku: "MLS-15KVA", specs: ["Capacity: 15 KVA", "Working Range: 110V - 280V", "Digital Display Console", "Warranty: 2 Years"], price: "$540", image: "https://images.unsplash.com/photo-1563770660941-20978e870e26?q=80&w=400" }
  ],
  "RM SERIES STABILIZER (DIGITAL VOLTAGE STABILIZER)": [
    { name: "RM-Series Smart LED Stabilizer", sku: "RMS-DIGI-5KVA", specs: ["Capacity: 5 KVA", "RM Digital Controller", "LED Loading Indicator", "Warranty: 2 Years"], price: "$180", image: "https://images.unsplash.com/photo-1518770660439-4636190af475?q=80&w=400" }
  ],
  "LED": [
    { name: "UltraBright LED Panel 2x2", sku: "LED-PAN-36W", specs: ["Power: 36W", "Lumen Output: 3600 lm", "Color Temp: 6500K", "Warranty: 2 Years"], price: "$28", image: "https://images.unsplash.com/photo-1565814329452-e1efa11c5b89?q=80&w=400" },
    { name: "Industrial LED Highbay Light", sku: "LED-HB-100W", specs: ["Power: 100W", "IP65 Waterproofing", "Aluminium Heat Sink", "Warranty: 3 Years"], price: "$115", image: "https://images.unsplash.com/photo-1565814329452-e1efa11c5b89?q=80&w=400" }
  ]
};

interface CustomerComplaintPortalProps {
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

const isImageSource = (logoStr?: string) => {
  if (!logoStr) return false;
  return logoStr.startsWith('data:') || logoStr.startsWith('http:') || logoStr.startsWith('https:') || logoStr.startsWith('/');
};

const renderLogoIcon = (iconName?: string) => {
  switch (iconName?.toLowerCase()) {
    case 'cpu':
      return <Cpu className="w-7.5 h-7.5 stroke-[1.8]" />;
    case 'wrench':
      return <Wrench className="w-7.5 h-7.5 stroke-[1.8]" />;
    case 'building2':
      return <Building2 className="w-7.5 h-7.5 stroke-[1.8]" />;
    case 'server':
      return <Server className="w-7.5 h-7.5 stroke-[1.8]" />;
    case 'zap':
      return <Zap className="w-7.5 h-7.5 stroke-[1.8]" />;
    default:
      return <Wrench className="w-7.5 h-7.5 stroke-[1.8]" />;
  }
};

export default function CustomerComplaintPortal({
  company,
  customers,
  products,
  tickets,
  invoices = [],
  replacements = [],
  onAddCustomer,
  onAddTicket,
  isAuthenticated,
  onExitAdmin,
  onShowAdminLogin
}: CustomerComplaintPortalProps) {
  const [expandedInvoices, setExpandedInvoices] = useState<Record<string, boolean>>({});

  const [urlProductId, setUrlProductId] = useState('');
  
  const [productIdInput, setProductIdInput] = useState('');

  React.useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const pid = searchParams.get('productId');
    if (pid && products.length > 0 && !urlProductId) {
      setUrlProductId(pid);
      setProductIdInput(pid);
      handleProductIdLookup(pid);
    }
  }, [products]);

  const handleProductIdLookup = async (pid: string) => {
    if (!pid.trim()) {
      setValidation(null);
      setVerifiedProductInfo(null);
      setValidatedCustomerId(null);
      setForceProceed(false);
      return;
    }

    setValidation({ loading: true });

    let matchedUnit;
    let matchedProd;
    
    for (const p of products) {
      if (p.serialNumbers) {
        matchedUnit = p.serialNumbers.find(u => 
          (u.id.trim().toLowerCase() === pid.trim().toLowerCase() || 
           u.serialNumber?.trim().toLowerCase() === pid.trim().toLowerCase() || 
           u.mfgNumber?.trim().toLowerCase() === pid.trim().toLowerCase()) &&
          u.status !== 'Available'
        );
        if (matchedUnit) {
          matchedProd = p;
          break;
        }
      }
    }

    let foundCust = null;
    if (matchedUnit && matchedProd && matchedUnit.status === 'Sold' && matchedUnit.customerId) {
      foundCust = customers.find(x => x.id === matchedUnit.customerId);
    }

    // Bug fix: Accept the product if it's found in inventory, even if customer record is missing
    if (matchedUnit && matchedProd) {
      setCategory(matchedProd.category || '');
      setSerialNumber(matchedUnit.serialNumber || matchedUnit.id || '');
      setForceProceed(true);
      
      if (foundCust) {
        setName(foundCust.name);
        setPhone(foundCust.phone);
        setEmail(foundCust.email || '');
        setAddress(foundCust.address || '');
        setValidatedCustomerId(foundCust.id);
      } else {
        // Product found but customer record missing — let customer fill in their details
        setValidatedCustomerId(null);
      }

      // Find the invoice details
      let matchedInvoiceDate = '';
      let matchedInvoiceNumber = '';
      let matchedUnitPrice = 0;
      let matchedQuantity = 0;

      if (invoices && invoices.length > 0) {
        const targetSerial = (matchedUnit.serialNumber || matchedUnit.mfgNumber || matchedUnit.id || '').toLowerCase().trim();
        const originalSerial = getOriginalSerialNumber(targetSerial, replacements);
        for (const inv of invoices) {
          const matchingItem = inv.items?.find(item => {
            const descLower = (item.description || '').toLowerCase();
            const inDesc = descLower.includes(originalSerial);
            const inSerials = item.soldSerials?.some(s => s.toLowerCase().trim() === originalSerial);
            const matchedP = findProductForInvoiceItem(item, products);
            const inProdSerials = matchedP?.serialNumbers?.some(u => {
              return u.serialNumber?.toLowerCase() === originalSerial ||
                     u.mfgNumber?.toLowerCase() === originalSerial ||
                     u.id?.toLowerCase() === originalSerial;
            });
            return inDesc || inSerials || inProdSerials;
          });
          if (matchingItem) {
            if (inv.isReplacement || matchingItem.unitPrice === 0) {
              if (!matchedInvoiceNumber) {
                matchedInvoiceDate = inv.date || '';
                matchedInvoiceNumber = inv.invoiceNumber || '';
                matchedUnitPrice = (matchingItem.originalUnitPrice || inv.originalProductPrice || 0) + (matchingItem.unitPrice || 0);
                matchedQuantity = matchingItem.quantity || 1;
              }
              continue;
            }
            matchedInvoiceDate = inv.date || '';
            matchedInvoiceNumber = inv.invoiceNumber || '';
            matchedUnitPrice = (matchingItem.originalUnitPrice || inv.originalProductPrice || 0) + (matchingItem.unitPrice || 0);
            matchedQuantity = matchingItem.quantity || 1;
            break;
          }
        }
      }

      const localProductInfo = {
        name: foundCust ? foundCust.name : 'Not Registered',
        phone: foundCust ? foundCust.phone : '',
        address: foundCust ? foundCust.address || '' : '',
        email: foundCust ? foundCust.email || '' : '',
        category: matchedProd.category || '',
        productName: matchedProd.name,
        invoiceDate: matchedInvoiceDate,
        invoiceNumber: matchedInvoiceNumber,
        model: matchedProd.model || matchedProd.sku || '',
        price: matchedUnitPrice || matchedProd.price || 0,
        quantity: matchedQuantity,
        warrantyExpiry: matchedUnit.warrantyExpiry
      };
      setVerifiedProductInfo(localProductInfo);

      // Verify via API
      try {
        const res = await fetch(`/api/public/verify-serial-number?serialNumber=${encodeURIComponent(matchedUnit.id)}&category=${encodeURIComponent(matchedProd.category || "")}`);
        const data = await res.json();
        
        if (res.ok && data.valid && data.customerInfo) {
          if (!foundCust) {
            setName(data.customerInfo.name || '');
            setPhone(data.customerInfo.phone || '');
            setEmail(data.customerInfo.email || '');
            setAddress(data.customerInfo.address || '');
          }
        }
      } catch (err) {
        console.warn("API check warning:", err);
      }

      const custName = foundCust ? foundCust.name : (matchedUnit.customerId || 'Unknown');
      setValidation({
        loading: false,
        valid: true,
        message: foundCust
          ? `✓ Product Verified! Registered to "${foundCust.name}". Details loaded successfully.`
          : `✓ Product Found! "${matchedProd.name}" (Status: ${matchedUnit.status}). Please fill in your details below.`
      });
    } else {
      setValidatedCustomerId(null);
      setVerifiedProductInfo(null);
      setForceProceed(false);
      setValidation({
        loading: false,
        valid: false,
        message: 'You entered a wrong Product ID. Please enter a right Product ID (તમે ખોટો પ્રોડક્ટ આઈડી નાખ્યો છે, કૃપા કરીને સાચો પ્રોડક્ટ આઈડી નાખો).'
      });
      // Clear form inputs
      setName('');
      setPhone('');
      setEmail('');
      setAddress('');
      setSerialNumber('');
    }
  };

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);
  
  // Registration Form State
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [category, setCategory] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [srInput, setSrInput] = useState('');
  const [mfgInput, setMfgInput] = useState('');
  const [serviceType, setServiceType] = useState<'Repair' | 'Installation' | 'Maintenance' | 'Warranty Service'>('Repair');
  const [description, setDescription] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  
  // Registration Success State
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [generatedTicketNo, setGeneratedTicketNo] = useState('');
  const [successCustomerName, setSuccessCustomerName] = useState('');

  // Live validation and submission states matching website form integration
  const [validation, setValidation] = useState<{ loading: boolean; valid?: boolean; message?: string } | null>(null);
  const [submitStatus, setSubmitStatus] = useState<{ loading: boolean; success?: boolean; error?: string; ticketId?: string } | null>(null);
  const [forceProceed, setForceProceed] = useState(false);
  const [validatedCustomerId, setValidatedCustomerId] = useState<string | null>(null);
  const [verifiedProductInfo, setVerifiedProductInfo] = useState<{
    name: string;
    phone: string;
    address: string;
    email?: string;
    category: string;
    productName: string;
    invoiceDate?: string;
    invoiceNumber?: string;
    model?: string;
    price?: number;
    quantity?: number;
    warrantyExpiry?: string;
  } | null>(null);

  // Derived state to get matched unit details for notice display
  const matchedUnitDetails = React.useMemo(() => {
    if (!validation?.valid || !serialNumber.trim()) return null;
    const cleanSerial = serialNumber.toLowerCase().trim();
    for (const p of products) {
      if (p.serialNumbers) {
        const u = p.serialNumbers.find(unit => 
          unit.id.trim().toLowerCase() === cleanSerial || 
          unit.serialNumber?.trim().toLowerCase() === cleanSerial || 
          unit.mfgNumber?.trim().toLowerCase() === cleanSerial
        );
        if (u) {
          // Find invoice
          const inv = invoices?.find(i => i.items?.some(item => 
            item.soldSerials?.some(s => s.toLowerCase().trim() === cleanSerial)
          ));
          return { unit: u, product: p, invoice: inv };
        }
      }
    }
    return null;
  }, [validation, serialNumber, products, invoices]);

  const warrantyAlert = React.useMemo(() => {
    if (verifiedProductInfo) {
      const mp = products.find(p => p.name === verifiedProductInfo.productName || (p.category && isCategoryMatch(verifiedProductInfo.category || '', p.category)));
      const wi = calculateDynamicWarranty(verifiedProductInfo.invoiceDate, mp?.warranty, verifiedProductInfo.warrantyExpiry);
      if (wi.status === 'Expired') {
        return {
          expired: true,
          productName: verifiedProductInfo.productName,
          text: wi.text
        };
      }
      return null;
    }
    if (!matchedUnitDetails) return null;
    const { unit, product, invoice } = matchedUnitDetails;
    const wi = calculateDynamicWarranty(invoice?.date, product.warranty, unit.warrantyExpiry);
    if (wi.status === 'Expired') {
      return {
        expired: true,
        productName: product.name,
        text: wi.text
      };
    }
    return null;
  }, [matchedUnitDetails, verifiedProductInfo, products]);

  // Group tracked results by customer and split into active and completed services




  // Auto-find matched invoices based on customer details (name, phone, serialNumber, category)
  // STRICT: All data comes from local ERP Sales Management Customer Directory
  const matchedInvoices = React.useMemo(() => {
    if (!phone.trim() && !serialNumber.trim() && !name.trim()) return [];

    const cleanPhone = phone.trim().replace(/\D/g, '');
    const cleanSerial = serialNumber.trim().toLowerCase();
    const cleanName = name.trim().toLowerCase();
    const originalSerial = getOriginalSerialNumber(cleanSerial, replacements);

    // 1. Find all customers that match the phone or name
    const matchedCustomerIds = new Set<string>();
    customers.forEach(c => {
      const cPhone = c.phone.trim().replace(/\D/g, '');
      const cName = c.name.trim().toLowerCase();
      if ((cleanPhone && cPhone.includes(cleanPhone)) || (cleanName && cName.includes(cleanName))) {
        matchedCustomerIds.add(c.id);
      }
    });

    // 2. Filter invoices — strictly from local ERP data
    return invoices.filter(inv => {
      // Find out if this invoice has at least one item matching the selected category
      const hasCategoryMatch = inv.items?.some(item => {
        const matchedProd = findProductForInvoiceItem(item, products);
        if (matchedProd) {
          return isCategoryMatch(category, matchedProd.category);
        }
        return isItemDescriptionMatchCategory(item.description || "", category);
      });

      // We strictly filter by the selected product category first
      if (!hasCategoryMatch) return false;

      // STRICT CUSTOMER MATCH: The invoice must belong to the validated/loaded customer (by ID or name/phone fallback)
      const customerMatches = (() => {
        if (validatedCustomerId && validatedCustomerId !== 'temp-api') {
          if (inv.customerId === validatedCustomerId) return true;
          const invCust = customers.find(c => c.id === inv.customerId);
          const valCust = customers.find(c => c.id === validatedCustomerId);
          if (invCust && valCust) {
            return invCust.name.toLowerCase().trim() === valCust.name.toLowerCase().trim() ||
                   invCust.phone.replace(/\D/g, '').includes(valCust.phone.replace(/\D/g, ''));
          }
          return false;
        }
        return matchedCustomerIds.has(inv.customerId);
      })();

      if (!customerMatches) return false;

      // When validatedCustomerId is set (serial already verified), customer + category match is enough.
      // The serial was already validated by handleSerialValidate, so we don't re-filter by serial here.
      // This ensures ALL purchased products for this customer in this category show from local ERP data.
      if (validatedCustomerId && validatedCustomerId !== 'temp-api') {
        return true;
      }

      // Fallback: If no validatedCustomerId, try serial match in invoice items
      if (originalSerial) {
        const hasSerialMatch = inv.items?.some(item => {
          const descLower = (item.description || '').toLowerCase();
          const hasSerialInDesc = descLower.includes(originalSerial);
          const hasSerialInList = item.soldSerials?.some(s => s.toLowerCase().trim() === originalSerial);
          
          const matchedProd = findProductForInvoiceItem(item, products);
          
          const hasSerialInProdDetails = matchedProd?.serialNumbers?.some(u => {
            const matchSerial = u.serialNumber?.toLowerCase() === originalSerial;
            const matchMfg = u.mfgNumber?.toLowerCase() === originalSerial;
            const matchBarcode = u.id?.toLowerCase() === originalSerial;
            return matchSerial || matchMfg || matchBarcode;
          });

          const hasBatteryDateMatch = matchedProd && (matchedProd.category || '').toLowerCase().includes('battery') && matchedProd.batteryDate?.toLowerCase() === originalSerial;

          const matchesSerial = hasSerialInDesc || hasSerialInList || hasSerialInProdDetails || hasBatteryDateMatch;
          if (!matchesSerial) return false;

          return matchedProd ? isCategoryMatch(category, matchedProd.category) : true;
        });

        return hasSerialMatch;
      }

      return true;
    });
  }, [phone, serialNumber, name, customers, invoices, products, category, validatedCustomerId, replacements]);

  // Unified, sorted, and deduplicated matching product units for display
  const matchedProductRows = React.useMemo(() => {
    if (!matchedInvoices || matchedInvoices.length === 0) return [];
    
    interface RowData {
      id: string;
      inv: any;
      item: any;
      mp: any;
      sn?: string;
      ud?: any;
      wi: any;
      isCurrentSerial: boolean;
      price: number;
      quantity: number;
      isReplacement: boolean;
      replacedProductName?: string;
      replacedSerialNumber?: string;
      replacedMfgNumber?: string;
    }

    const allRows: RowData[] = [];

    matchedInvoices.forEach((inv) => {
      const itemsMatched = inv.items?.filter(item => {
        const mp = findProductForInvoiceItem(item, products);
        return mp ? isCategoryMatch(category, mp.category) : false;
      }) || [];

      itemsMatched.forEach((item, idx) => {
        const mp = findProductForInvoiceItem(item, products);
        const itemSerials = item.soldSerials && item.soldSerials.length > 0 
          ? item.soldSerials 
          : (mp?.serialNumbers?.filter(u => u.status === 'Sold' && u.customerId === validatedCustomerId).map(u => u.serialNumber || u.mfgNumber || u.id).filter(Boolean) || []);

        if (itemSerials.length > 0) {
          const searchedId = serialNumber.toLowerCase().trim();
          const filteredSerials = searchedId ? itemSerials.filter(sn => {
            const snLower = sn.toLowerCase().trim();
            const ud = mp?.serialNumbers?.find(u => 
              u.serialNumber?.toLowerCase() === snLower || u.mfgNumber?.toLowerCase() === snLower
            );
            if (ud && ud.id?.toLowerCase().trim() === searchedId) return true;
            if (ud && ud.serialNumber?.toLowerCase().trim() === searchedId) return true;
            if (ud && ud.mfgNumber?.toLowerCase().trim() === searchedId) return true;
            return false;
          }) : itemSerials;

          filteredSerials.forEach((sn, snIdx) => {
            const ud = mp?.serialNumbers?.find(u => 
              u.serialNumber === sn || u.mfgNumber === sn || u.id === sn ||
              u.serialNumber?.toLowerCase() === sn.toLowerCase() || u.mfgNumber?.toLowerCase() === sn.toLowerCase()
            );
            const wi = calculateDynamicWarranty(inv.date, mp?.warranty, ud?.warrantyExpiry);
            const isCurrentSerial = sn.toLowerCase().trim() === serialNumber.toLowerCase().trim();
            const replId = inv.id.startsWith("inv-") ? inv.id.substring(4) : inv.id;
            const repl = replacements?.find(r => r.id === replId || (sn && r.newSerialNumber?.toLowerCase().trim() === sn.toLowerCase().trim()));
            const price = (repl && typeof repl.replacementPrice === 'number') 
              ? repl.replacementPrice 
              : ((item.originalUnitPrice || inv.originalProductPrice || 0) + (item.unitPrice || 0) || mp?.price || 0);

            allRows.push({
              id: `${inv.id}-${idx}-${sn}-${snIdx}`,
              inv,
              item,
              mp,
              sn,
              ud,
              wi,
              isCurrentSerial,
              price,
              quantity: 1,
              isReplacement: !!inv.isReplacement,
              replacedProductName: inv.replacedProductName,
              replacedSerialNumber: inv.replacedSerialNumber,
              replacedMfgNumber: inv.replacedMfgNumber
            });
          });
        } else {
          const wi = calculateDynamicWarranty(inv.date, mp?.warranty, undefined);
          const replId = inv.id.startsWith("inv-") ? inv.id.substring(4) : inv.id;
          const repl = replacements?.find(r => r.id === replId);
          const price = (repl && typeof repl.replacementPrice === 'number') 
            ? repl.replacementPrice 
            : ((item.originalUnitPrice || inv.originalProductPrice || 0) + (item.unitPrice || 0) || mp?.price || 0);
          allRows.push({
            id: `${inv.id}-${idx}-noserial`,
            inv,
            item,
            mp,
            wi,
            isCurrentSerial: false,
            price,
            quantity: item.quantity,
            isReplacement: !!inv.isReplacement,
            replacedProductName: inv.replacedProductName,
            replacedSerialNumber: inv.replacedSerialNumber,
            replacedMfgNumber: inv.replacedMfgNumber
          });
        }
      });
    });

    // Sort by invoice date descending (latest first)
    allRows.sort((a, b) => {
      const dateA = a.inv.date || '';
      const dateB = b.inv.date || '';
      return dateB.localeCompare(dateA);
    });

    // Deduplicate by serial number
    const seenSerials = new Set<string>();
    const deduplicatedRows: RowData[] = [];

    allRows.forEach(row => {
      if (row.sn) {
        const cleanSn = row.sn.trim().toLowerCase();
        if (seenSerials.has(cleanSn)) {
          return;
        }
        seenSerials.add(cleanSn);
      }
      deduplicatedRows.push(row);
    });

    return deduplicatedRows;
  }, [matchedInvoices, products, category, serialNumber, validatedCustomerId]);

  // Category labels, placeholders and samples logic matching website form integration
  const isStabilizer = category.toLowerCase().includes('stabilizer');
  const isELCB = category === 'ELCB';
  const isBattery = category === 'Tubular Battery';
  const isInverter = category === 'Inverter';
  const isUPS = category === 'Online UPS';
  const isLED = category === 'LED';

  let fieldLabel = "Product Serial Number (SR NO) *";
  let fieldPlaceholder = "Enter S/N (e.g. BFOFOA)";
  let fieldHelp = "Please enter the product serial number printed on the sticker.";
  let fieldSamples = "BFOFOA";

  if (isStabilizer) {
    fieldLabel = "Manufacturing Number (MFG NO) *";
    fieldPlaceholder = "Enter MFG NO (e.g. BFOFOA)";
    fieldHelp = "Please enter the Manufacturing Number printed on the stabilizer's metallic tag.";
    fieldSamples = "BFOFOA, BFOFOB, BFOFOC, BFOFOD, BFOFOE";
  } else if (isELCB) {
    fieldLabel = "Product Serial Number (SR NO) *";
    fieldPlaceholder = "Enter SR NO (e.g. BFOFOA)";
    fieldHelp = "Please enter the ELCB Serial Number found on the side of the breaker body.";
    fieldSamples = "BFOFOA, BFOFOB, BFOFOC";
  } else if (isBattery) {
    fieldLabel = "Product Serial Number (SR NO) *";
    fieldPlaceholder = "Enter Serial Number (e.g. 2026/07 - 01)";
    fieldHelp = "Please enter the Battery Serial Number printed on the battery warranty label.";
    fieldSamples = "2026/07 - 01, 2026/07 - 02";
  } else if (isInverter) {
    fieldLabel = "Manufacturing Number (MFG NO) *";
    fieldPlaceholder = "Enter MFG NO (e.g. BFOFOA)";
    fieldHelp = "Please enter the Inverter Manufacturing Number printed on the back panel sticker.";
    fieldSamples = "BFOFOA, BFOFOB, BFOFOC";
  } else if (isUPS) {
    fieldLabel = "Manufacturing Number (MFG NO) *";
    fieldPlaceholder = "Enter MFG NO (e.g. BFOFOA)";
    fieldHelp = "Please enter the Online UPS Manufacturing Number printed on the back panel sticker.";
    fieldSamples = "BFOFOA, BFOFOB, BFOFOC";
  } else if (isLED) {
    fieldLabel = "Product Serial Number (SR NO) *";
    fieldPlaceholder = "Enter Serial Number (e.g. 2026/07 - 01)";
    fieldHelp = "Please enter the LED Serial Number printed on the sticker.";
    fieldSamples = "2026/07 - 01, 2026/07 - 02";
  }

  // Real-time API S/N Verification
  const handleSerialValidate = async (serial: string, overrideCategory?: string) => {
    setForceProceed(false);
    setValidatedCustomerId(null);
    if (!serial.trim()) {
      setValidation(null);
      return;
    }
    setValidation({ loading: true });

    const activeCategory = overrideCategory !== undefined ? overrideCategory : category;

    try {
      const res = await fetch(`/api/public/verify-serial-number?serialNumber=${encodeURIComponent(serial.trim())}&category=${encodeURIComponent(activeCategory || "")}`);
      const data = await res.json();
      
      const isValid = res.ok && data.valid;
      let categoryMismatchError = "";
      
      if (isValid) {
        const cleanSerial = serial.trim().toLowerCase();
        
        let foundCust: Customer | undefined = undefined;
        let matchedProductName = "";
        let matchedCategory = "";

        // Define a helper to search for a serial match within a specified subset of products
        const findSerialMatch = (productList: Product[]) => {
          let found: Customer | undefined = undefined;
          let prodName = "";
          let catName = "";
          const originalSerial = getOriginalSerialNumber(cleanSerial, replacements);

          // 1. Search in invoices first as it's the direct sales ledger!
          if (invoices && invoices.length > 0) {
            for (const p of productList) {
              for (const inv of invoices) {
                const matchingItem = inv.items?.find(item => {
                  const descLower = (item.description || '').toLowerCase();
                  const inDesc = descLower.includes(originalSerial);
                  const inSerials = item.soldSerials?.some(s => s.toLowerCase().trim() === originalSerial);
                  const matchedProd = findProductForInvoiceItem(item, products);
                  const isProdMatch = matchedProd ? matchedProd.id === p.id : false;

                  const isUnitSold = p.serialNumbers?.some(u => {
                    const matchSerial = u.serialNumber?.toLowerCase() === originalSerial;
                    const matchMfg = u.mfgNumber?.toLowerCase() === originalSerial;
                    const matchBarcode = u.id?.toLowerCase() === originalSerial;
                    return (matchSerial || matchMfg || matchBarcode) && u.status === 'Sold' && u.customerId === inv.customerId;
                  });

                  return isProdMatch && (inDesc || inSerials || isUnitSold);
                });

                if (matchingItem) {
                  const cust = customers.find(c => c.id === inv.customerId);
                  if (cust) {
                    found = cust;
                    prodName = p.name;
                    catName = p.category;
                    break;
                  }
                }
              }
              if (found) break;
            }
          }

          // Fallback: If no direct product association matched, check any invoice for the serial number
          if (!found && invoices && invoices.length > 0) {
            for (const inv of invoices) {
              const hasSerial = inv.items?.some(item => {
                const descLower = item.description?.toLowerCase() || '';
                const inDesc = descLower.includes(originalSerial);
                const inSerials = item.soldSerials?.some(s => s.toLowerCase().trim() === originalSerial);
                return inDesc || inSerials;
              });
              if (hasSerial) {
                const cust = customers.find(c => c.id === inv.customerId);
                if (cust) {
                  found = cust;
                  // Look for matching product
                  for (const p of productList) {
                    const isMatch = inv.items?.some(item => {
                      const matchedProd = findProductForInvoiceItem(item, products);
                      if (matchedProd) {
                        return matchedProd.id === p.id;
                      }
                      return isItemDescriptionMatchCategory(item.description || "", p.category) || isCategoryMatch(activeCategory, p.category);
                    });
                    if (isMatch) {
                      prodName = p.name;
                      catName = p.category;
                      break;
                    }
                  }
                  break;
                }
              }
            }
          }

          // 2. Fallback to searching product's unit serialNumbers
          if (!found) {
            for (const p of productList) {
              if (p.serialNumbers) {
                for (const unit of p.serialNumbers) {
                  const matchSerial = unit.serialNumber?.toLowerCase() === originalSerial;
                  const matchMfg = unit.mfgNumber?.toLowerCase() === originalSerial;
                  const matchBarcode = unit.id?.toLowerCase() === originalSerial;
                  if ((matchSerial || matchMfg || matchBarcode) && unit.status === 'Sold') {
                    if (unit.customerId) {
                      found = customers.find(c => c.id === unit.customerId);
                    }
                    prodName = p.name;
                    catName = p.category;
                    break;
                  }
                }
              }
              if (catName) break;

              // Also check battery month-year index
              if ((p.category || '').toLowerCase().includes('battery') && p.batteryDate?.toLowerCase() === originalSerial) {
                const soldUnit = p.serialNumbers?.find(u => u.status === 'Sold');
                if (soldUnit && soldUnit.customerId) {
                  found = customers.find(c => c.id === soldUnit.customerId);
                }
                prodName = p.name;
                catName = p.category;
                break;
              }
            }
          }

          if (found) {
            return { found, prodName, catName };
          }
          return null;
        };

        // 1. Strictly look in products matching the selected category!
        const matchedCategoryProducts = products.filter(p => isCategoryMatch(activeCategory, p.category));
        const matchedResult = findSerialMatch(matchedCategoryProducts);

        categoryMismatchError = "";
        let matchedInvoiceDate = '';
        let matchedInvoiceNumber = '';
        let matchedUnitPrice = 0;
        let matchedQuantity = 0;

        if (matchedResult) {
          foundCust = matchedResult.found;
          matchedProductName = matchedResult.prodName;
          matchedCategory = matchedResult.catName;
        }

        // If we didn't find the customer locally, but the API returned customerInfo, use that!
        // BUT strictly check that the API category matches the active category
        if (!foundCust && data.customerInfo) {
          const apiCat = data.customerInfo.category || "";
          if (isCategoryMatch(activeCategory, apiCat)) {
            const localCust = customers.find(c => 
              c.name.toLowerCase().trim() === data.customerInfo.name.toLowerCase().trim() ||
              (c.phone && c.phone.replace(/\D/g, '').includes(data.customerInfo.phone.replace(/\D/g, '')))
            );
            foundCust = {
              id: localCust ? localCust.id : 'temp-api',
              name: data.customerInfo.name,
              phone: data.customerInfo.phone,
              address: data.customerInfo.address,
              company: '',
              email: data.customerInfo.email || (localCust ? (localCust.email || '') : ''),
              balance: 0,
              status: 'Active'
            };
            matchedCategory = apiCat;
            matchedProductName = data.customerInfo.productName;
            matchedInvoiceDate = data.customerInfo.invoiceDate || '';
            matchedInvoiceNumber = data.customerInfo.invoiceNumber || '';
          }
        }

        if (foundCust && !categoryMismatchError) {
          setName(foundCust.name);
          setPhone(foundCust.phone);
          setAddress(foundCust.address || '');
          setEmail(foundCust.email || data.customerInfo?.email || '');
          setValidatedCustomerId(foundCust.id);

          // Find the invoice details for this unique serial number in all local invoices (no customer ID check required as serials are unique!)
          if (invoices && invoices.length > 0) {
            const originalSerial = getOriginalSerialNumber(cleanSerial, replacements);
            for (const inv of invoices) {
              const matchingItem = inv.items?.find(item => {
                const descLower = (item.description || '').toLowerCase();
                const inDesc = descLower.includes(originalSerial);
                const inSerials = item.soldSerials?.some(s => s.toLowerCase().trim() === originalSerial);
                const matchedProd = findProductForInvoiceItem(item, products);
                const inProdSerials = matchedProd?.serialNumbers?.some(u => {
                  return u.serialNumber?.toLowerCase() === originalSerial ||
                         u.mfgNumber?.toLowerCase() === originalSerial ||
                         u.id?.toLowerCase() === originalSerial;
                });
                return inDesc || inSerials || inProdSerials;
              });
              if (matchingItem) {
                const replId = inv.id.startsWith("inv-") ? inv.id.substring(4) : inv.id;
                const repl = replacements?.find(r => r.id === replId || r.newSerialNumber?.toLowerCase().trim() === cleanSerial.toLowerCase().trim());
                const currentItemPrice = (repl && typeof repl.replacementPrice === 'number')
                  ? repl.replacementPrice
                  : ((matchingItem.originalUnitPrice || inv.originalProductPrice || 0) + (matchingItem.unitPrice || 0));

                if (inv.isReplacement || matchingItem.unitPrice === 0) {
                  if (!matchedInvoiceNumber) {
                    matchedInvoiceDate = inv.date || '';
                    matchedInvoiceNumber = inv.invoiceNumber || '';
                    matchedUnitPrice = currentItemPrice;
                    matchedQuantity = matchingItem.quantity || 1;
                  }
                  continue;
                }
                matchedInvoiceDate = inv.date || '';
                matchedInvoiceNumber = inv.invoiceNumber || '';
                matchedUnitPrice = currentItemPrice;
                matchedQuantity = matchingItem.quantity || 1;
                break;
              }
            }
          }

          // Build verifiedProductInfo from LOCAL ERP data (fallback to API data)
          const mp = matchedProductName ? products.find(p => p.name === matchedProductName) : undefined;
          
          let matchedUnit = null;
          for (const p of products) {
            if (p.serialNumbers) {
              matchedUnit = p.serialNumbers.find(u => 
                (u.id.trim().toLowerCase() === cleanSerial || 
                 u.serialNumber?.trim().toLowerCase() === cleanSerial || 
                 u.mfgNumber?.trim().toLowerCase() === cleanSerial) &&
                u.status !== 'Available'
              );
              if (matchedUnit) break;
            }
          }

          const localProductInfo = {
            name: foundCust.name,
            phone: foundCust.phone,
            address: foundCust.address || '',
            email: foundCust.email || data.customerInfo?.email || '',
            category: matchedCategory || activeCategory,
            productName: matchedProductName || data.customerInfo?.productName || 'Product',
            invoiceDate: matchedInvoiceDate || data.customerInfo?.invoiceDate || '',
            invoiceNumber: matchedInvoiceNumber || data.customerInfo?.invoiceNumber || '',
            model: mp?.model || mp?.sku || '',
            price: matchedUnitPrice || data.customerInfo?.price || mp?.price || 0,
            quantity: matchedQuantity || data.customerInfo?.quantity || 1,
            warrantyExpiry: matchedUnit ? matchedUnit.warrantyExpiry : undefined
          };
          setVerifiedProductInfo(localProductInfo);

          setValidation({
            loading: false,
            valid: true,
            message: `✓ S/N Verified! Sales record found for "${foundCust.name}". Customer details (Name, Mobile, Email, Address) and Product details have been automatically loaded from the ERP sales database!`
          });
          return;
        }
      }
      
      setName("");
      setPhone("");
      setAddress("");
      setEmail("");
      setValidatedCustomerId(null);
      setVerifiedProductInfo(null);
      setValidation({
        loading: false,
        valid: categoryMismatchError ? false : isValid,
        message: categoryMismatchError || data.message || data.error
      });
    } catch (err) {
      setValidatedCustomerId(null);
      setVerifiedProductInfo(null);
      setValidation({
        loading: false,
        valid: false,
        message: "Error connecting to the ERP API server."
      });
    }
  };

  const handleRegisterComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim() || !address.trim() || !description.trim()) {
      setSubmitStatus({ loading: false, error: "Please fill all required fields: Name, Phone, Address, and Issue Description." });
      return;
    }

    if (validation && validation.valid === false && !forceProceed) {
      setSubmitStatus({ loading: false, error: validation.message || "Invalid Serial Number or Category Mismatch." });
      return;
    }

    setSubmitStatus({ loading: true });
    try {
      const res = await fetch('/api/public/submit-ticket', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          serialNumber: serialNumber.trim(),
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim(),
          address: address.trim(),
          subject: `Complaint: [${category}] ${serialNumber.trim()}`,
          description: `Category: ${category}\n` + description.trim(),
          photos: photoUrl ? [photoUrl] : [],
          productCategory: category
        })
      });
      const data = await res.json();
      
      if (res.ok && data.success) {
        setSubmitStatus({ loading: false, success: true, ticketId: data.ticketId });
        
        // Also add the ticket directly locally so it's instantly available in React state!
        // 1. Look up if customer exists by validated ID or by phone and name
        let existingCust = null;
        if (validatedCustomerId) {
          existingCust = customers.find(c => c.id === validatedCustomerId);
        }
        if (!existingCust) {
          existingCust = customers.find(c => 
            c.phone.trim() === phone.trim() &&
            c.name.trim().toLowerCase() === name.trim().toLowerCase()
          );
        }
        let customerId = '';

        if (existingCust) {
          customerId = existingCust.id;
        } else {
          // Create new customer profile
          const newId = `cust-${Date.now()}`;
          customerId = newId;
          onAddCustomer({
            id: newId,
            name: name.trim(),
            company: '',
            email: email || '',
            phone: phone.trim(),
            address: address.trim(),
            status: 'Active'
          });
        }

        // 2. We determine warranty status dynamically using local data if available
        const mp = products.find(p => p.name === verifiedProductInfo?.productName || (p.category && isCategoryMatch(verifiedProductInfo?.category || '', p.category)));
        const dynamicWarranty = calculateDynamicWarranty(
          verifiedProductInfo?.invoiceDate,
          mp?.warranty,
          verifiedProductInfo?.warrantyExpiry
        );

        // 3. Generate Service Ticket locally
        const ticketPayload: Omit<ServiceTicket, 'id' | 'ticketNo'> = {
          customerId,
          type: 'On Field Service', // ALWAYS "On Field Service"
          subject: `Complaint: [${category}] ${serialNumber.trim()}`,
          status: 'Open',
          priority: 'Medium',
          technicianId: '', // unassigned by default
          scheduledDate: new Date().toISOString().substring(0, 10),
          warrantyStatus: dynamicWarranty.status,
          amcStatus: 'None',
          serialNumber: serialNumber.trim() || undefined,
          productCategory: category,
          customerDescription: description.trim(), // Save customer fault description
          complaintPhotos: photoUrl ? [photoUrl] : [] // Save customer uploaded photos
        };

        // Note: handleAddTicket in App.tsx generates unique ticketNo like SRV-2026-X and appends to state
        onAddTicket({
          ...ticketPayload,
          id: data.ticketId
        } as any);

        const tempTicketNo = `SRV-2026-${900 + tickets.length + 1}`;
        setGeneratedTicketNo(tempTicketNo);
        setSuccessCustomerName(name.trim());
        setIsSubmitted(true);

        // Reset form fields
        setName('');
        setPhone('');
        setEmail('');
        setAddress('');
        setSerialNumber('');
        setDescription('');
        setPhotoUrl('');
        setValidation(null);
      } else {
        setSubmitStatus({ loading: false, error: data.error || "Submission failed" });
      }
    } catch (err) {
      setSubmitStatus({ loading: false, error: "Error connecting to the API server." });
    }
  };

  // Step tracker matching the new 2-step layout
  const activeStep = isSubmitted ? 3 : ((validation?.valid || forceProceed) ? 2 : 1);

  // Generate random sways for flowing particles (Left-to-Right)
  const particles = Array.from({ length: 18 }).map((_, i) => {
    const size = Math.random() * 25 + 15; // 15px to 40px
    const top = Math.random() * 90 + 5; // 5% to 95%
    const delay = Math.random() * 12;
    const duration = Math.random() * 25 + 20; // 20s to 45s sways
    return (
      <div
        key={i}
        className="absolute rounded-full bg-gradient-to-r from-indigo-400/20 via-violet-400/15 to-transparent blur-md pointer-events-none"
        style={{
          width: `${size}px`,
          height: `${size}px`,
          top: `${top}%`,
          left: `-50px`,
          animation: `float-particle-lr ${duration}s infinite linear`,
          animationDelay: `${delay}s`,
        }}
      />
    );
  });

  const isMfgNoCategory = 
    category === "Servo Voltage Stabilizer - Three Phase (Square & Tower Model)" ||
    category === "Servo Voltage Stabilizer - Single Phase" ||
    category === "Rm series Stabilizer" ||
    category === "Inverter" ||
    category === "Online UPS";

  const isSrNoCategory = 
    category === "Tubular Battery" ||
    category === "LED" ||
    category === "ELCB";
  const steps = [
    { num: 1, label: 'Verify Product ID' },
    { num: 2, label: 'Submit Complaint' },
  ];

  return (
    <div className="min-h-screen bg-slate-50/50 text-slate-800 flex flex-col font-sans selection:bg-indigo-600 selection:text-white relative overflow-x-hidden" id="customer-portal-root" style={{ backgroundImage: 'radial-gradient(at 0% 0%, rgba(224, 231, 255, 0.3) 0, transparent 50%), radial-gradient(at 50% 0%, rgba(243, 232, 255, 0.45) 0, transparent 50%), radial-gradient(at 100% 0%, rgba(219, 234, 254, 0.3) 0, transparent 50%)' }}>

      {/* Premium Custom Keyframes (Left-to-Right & Shimmer Effect) */}
      <style>{`
        @keyframes float-particle-lr {
          0% {
            transform: translateX(0) translateY(0) scale(1);
            opacity: 0;
          }
          10% {
            opacity: 0.45;
          }
          90% {
            opacity: 0.45;
          }
          100% {
            transform: translateX(115vw) translateY(-40px) scale(1.5);
            opacity: 0;
          }
        }
        @keyframes shimmer-btn {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        @keyframes border-pulse {
          0%, 100% { border-color: rgba(99, 102, 241, 0.2); }
          50% { border-color: rgba(99, 102, 241, 0.6); }
        }
        @keyframes float-slow {
          0%, 100% { transform: translateY(0px) scale(1); }
          50% { transform: translateY(-10px) scale(1.02); }
        }
        .animate-float {
          animation: float-slow 6s ease-in-out infinite;
        }
      `}</style>

      {/* Dynamic Background Flowing Particles */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
        {particles}
        {/* Glowing Animated Aurora Mesh Orbs */}
        <div className="absolute top-[8%] left-[-10%] w-[500px] h-[500px] rounded-full bg-gradient-to-tr from-indigo-300/15 via-purple-300/10 to-transparent blur-[120px] pointer-events-none animate-float" style={{ animationDuration: '8s' }} />
        <div className="absolute bottom-[15%] right-[-10%] w-[600px] h-[600px] rounded-full bg-gradient-to-tr from-pink-300/10 via-purple-300/10 to-cyan-300/15 blur-[140px] pointer-events-none animate-float" style={{ animationDuration: '12s', animationDelay: '2s' }} />
        <div className="absolute top-[45%] left-[15%] w-[400px] h-[400px] rounded-full bg-gradient-to-tr from-blue-300/10 via-indigo-300/10 to-transparent blur-[110px] pointer-events-none animate-float" style={{ animationDuration: '10s', animationDelay: '1s' }} />
      </div>

      
      {/* Wave Graphics Overlay (Light & Elegant) */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-0 opacity-40">
        <svg className="absolute -left-[10%] top-[10%] w-[50%] h-[80%] text-indigo-200/50" viewBox="0 0 100 100" preserveAspectRatio="none">
          <path d="M0,50 Q25,30 50,50 T100,50 L100,100 L0,100 Z" fill="none" stroke="currentColor" strokeWidth="0.5" />
          <path d="M0,60 Q30,40 60,60 T100,60" fill="none" stroke="currentColor" strokeWidth="0.3" strokeDasharray="1,1" />
        </svg>
        <svg className="absolute -right-[10%] bottom-[10%] w-[50%] h-[80%] text-violet-200/50" viewBox="0 0 100 100" preserveAspectRatio="none">
          <path d="M0,40 Q20,60 50,40 T100,40" fill="none" stroke="currentColor" strokeWidth="0.4" />
          <path d="M0,50 Q25,70 60,50 T100,50" fill="none" stroke="currentColor" strokeWidth="0.2" strokeDasharray="2,2" />
        </svg>
      </div>

      {/* Top Banner Alert for Sandbox */}
      {isAuthenticated && (
        <div className="bg-indigo-950 px-6 py-2.5 text-indigo-200 flex items-center justify-between text-xs font-semibold shadow-inner border-b border-indigo-900/40 relative z-50">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>Customer Portal (Sandbox Environment Active)</span>
          </div>
          {onExitAdmin && (
            <button
              onClick={onExitAdmin}
              className="px-3.5 py-1 bg-white/10 hover:bg-white/20 rounded-lg border border-white/5 transition-all text-[11px] font-extrabold text-white cursor-pointer active:scale-95"
            >
              Return to CRM Dashboard ➔
            </button>
          )}
        </div>
      )}

      {/* ─── Top Header Bar (Floating Glassmorphic Navbar) ─── */}
      <header className="sticky top-4 z-40 w-full px-4 sm:px-6 transition-all select-none">
        <div className="max-w-6xl mx-auto bg-white/75 backdrop-blur-xl border border-white/40 rounded-3xl shadow-[0_8px_30px_rgba(99,102,241,0.035),_0_1px_3px_rgba(99,102,241,0.015)] px-3 sm:px-7 py-2.5 sm:py-3 flex items-center justify-between transition-all hover:border-white/60 hover:shadow-[0_12px_40px_rgba(99,102,241,0.055)]">
          {/* Company Branding */}
          <div className="flex items-center gap-2 sm:gap-3.5 group shrink-0">
            {isImageSource(company.logo) ? (
              <div className="w-10 h-10 sm:w-14 sm:h-14 bg-white rounded-xl sm:rounded-2xl border border-slate-200/80 p-0.5 flex items-center justify-center shadow-xs overflow-hidden group-hover:scale-105 transition-transform duration-350">
                <img src={company.logo} alt="Company Logo" className="w-full h-full object-contain rounded-lg sm:rounded-xl" />
              </div>
            ) : (
              <div className="w-10 h-10 sm:w-14 sm:h-14 bg-gradient-to-tr from-indigo-500 via-indigo-600 to-violet-650 rounded-xl sm:rounded-2xl flex items-center justify-center text-white shadow-md shadow-indigo-500/10 group-hover:scale-105 transition-transform duration-350">
                {renderLogoIcon(company.logo)}
              </div>
            )}
            <div>
              <h1 className="font-black text-slate-900 text-xs sm:text-[16px] tracking-tight leading-tight">{company.name}</h1>
              <span className="text-[8px] sm:text-[9px] bg-indigo-50/60 text-indigo-750 font-black uppercase tracking-widest px-2 py-0.5 sm:px-2.5 sm:py-0.5 rounded-full border border-indigo-100/30 mt-0.5 sm:mt-1 inline-block">Service Portal</span>
            </div>
          </div>

          {/* Action Links & Contact Helpline */}
          <div className="flex items-center gap-2 sm:gap-3.5">
            {/* Contact Helpline Capsule */}
            <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/70 shadow-sm px-2.5 py-1.5 sm:px-4 sm:py-2 flex items-center gap-1.5 sm:gap-3 hover:shadow-md hover:border-indigo-200/80 transition-all duration-300 hover:scale-[1.02] cursor-pointer">
              <div className="w-7 h-7 sm:w-8.5 sm:h-8.5 rounded-xl bg-gradient-to-tr from-indigo-50 to-purple-50 text-indigo-600 flex items-center justify-center border border-indigo-100/40 shrink-0">
                <Headphones className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.5]" />
              </div>
              <div className="text-right flex flex-col justify-center">
                <span className="text-[8px] sm:text-[9px] text-slate-400 font-extrabold uppercase tracking-widest block leading-none">24/7 Helpline</span>
                <a href="tel:+919099074864" className="text-[10px] sm:text-xs font-black text-slate-900 hover:text-indigo-650 transition-colors tracking-tight block mt-0.5 leading-none">+91 90990 74864</a>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* ─── Main Content ─── */}
      <main className="flex-1 relative z-10 flex flex-col justify-center">
        <div className="max-w-5xl w-full mx-auto px-6 sm:px-10 py-6 sm:py-10">

          {isSubmitted ? (
            /* ━━━ SUCCESS SCREEN ━━━ */
            <div className="max-w-xl mx-auto animate-in fade-in zoom-in-95 duration-500">
              <div className="bg-white rounded-3xl border border-slate-100 shadow-xl shadow-slate-200/30 overflow-hidden">
                <div className="h-2 bg-gradient-to-r from-indigo-500 to-violet-600" />
                <div className="p-8 sm:p-12 text-center">
                  <div className="w-16 h-16 mx-auto mb-6 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-600">
                    <CheckCircle2 className="w-9 h-9" />
                  </div>
                  <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest block mb-1">Registration Complete</span>
                  <h2 className="text-xl font-black text-slate-900 tracking-tight">Complaint Logged Successfully!</h2>
                  
                  {/* Copyable Ticket Card */}
                  <div className="my-6 p-5 bg-slate-50 border border-slate-200 rounded-2xl w-full text-center relative">
                    <p className="text-[9px] text-slate-400 font-extrabold uppercase tracking-wider">Your Complaint Ticket No.</p>
                    <p className="font-mono text-2xl font-black text-indigo-600 tracking-wider select-all mt-1">{generatedTicketNo}</p>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(generatedTicketNo);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 2000);
                      }}
                      className="mt-3.5 text-[10px] font-extrabold px-3.5 py-1.5 rounded-lg border bg-white shadow-xs cursor-pointer active:scale-95 transition-all inline-flex items-center gap-1.5"
                    >
                      {copied ? (
                        <><Check className="w-3.5 h-3.5 text-emerald-500" /><span className="text-emerald-600">Copied!</span></>
                      ) : (
                        <><Ticket className="w-3.5 h-3.5 text-slate-400" /><span className="text-slate-500">Copy Ticket ID</span></>
                      )}
                    </button>
                  </div>

                  <div className="my-6 p-5 bg-indigo-50/50 border border-indigo-100 rounded-2xl text-center">
                    <p className="text-xs font-black text-indigo-700 leading-relaxed">
                      Thank You {successCustomerName} For Using Web Complain Our Technician Contact you soon..
                    </p>
                  </div>

                  <button
                    onClick={() => setIsSubmitted(false)}
                    className="w-full px-5 py-3.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-extrabold rounded-2xl text-xs shadow-lg shadow-indigo-600/15 active:scale-[0.98] transition-all duration-200 cursor-pointer"
                  >
                    Register Another Issue
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* ━━━ REGISTRATION FLOW ━━━ */
            <div className="space-y-8">

              {/* Centered Hero Section */}
              <div className="text-center max-w-2xl mx-auto space-y-4">
                <span className="inline-flex items-center gap-1 bg-indigo-50/70 border border-indigo-100/80 text-indigo-600 text-[10px] font-extrabold uppercase tracking-widest px-3.5 py-1.5 rounded-full">
                  Service Request
                </span>
                <h2 className="text-4xl sm:text-5xl font-black text-slate-900 tracking-tight leading-none">
                  We're Here to <span className="bg-gradient-to-r from-indigo-600 via-purple-600 to-violet-700 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(99,102,241,0.08)]">Help You!</span>
                </h2>
                <p className="text-sm text-slate-500 font-bold leading-relaxed">
                  Raise a service request and our expert team will ensure quick and reliable support.
                </p>

                {/* Horizontal Stepper timeline capsule */}
                <div className="inline-flex items-center justify-center gap-4 py-2 px-5 bg-white/70 backdrop-blur-md rounded-full border border-slate-200/50 shadow-xs mt-2 select-none">
                  {steps.map((s, i) => (
                    <React.Fragment key={s.num}>
                      <div className="flex items-center gap-2">
                        <div className={`w-5.5 h-5.5 rounded-full flex items-center justify-center text-[10px] font-black transition-all ${
                          activeStep >= s.num
                            ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/20'
                            : 'bg-white border border-slate-200 text-slate-400'
                        }`}>
                          {s.num}
                        </div>
                        <span className={`text-[10px] font-black uppercase tracking-wider transition-colors ${
                          activeStep >= s.num ? 'text-indigo-650' : 'text-slate-400'
                        }`}>
                          {s.label}
                        </span>
                      </div>
                      {i < steps.length - 1 && (
                        <div className="w-10 h-0.5 bg-slate-200/85 relative overflow-hidden rounded-full">
                          <div className={`absolute left-0 top-0 bottom-0 bg-indigo-600 transition-all duration-500 ${
                            activeStep > s.num ? 'w-full' : 'w-0'
                          }`} />
                        </div>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>

              {/* ─── Main Premium Gradient Glassmorphism Card ─── */}
              <div className="relative group rounded-[32px] p-[1.5px] bg-gradient-to-tr from-indigo-500/20 via-slate-250/60 to-violet-500/15 shadow-[0_30px_70px_rgba(99,102,241,0.06)] hover:shadow-[0_35px_80px_rgba(99,102,241,0.09)] transition-all duration-500">
                <div className="bg-white/80 backdrop-blur-2xl rounded-[31px] p-8 sm:p-10 space-y-8 relative overflow-hidden">
                  
                  {/* Subtle inner corner glowing highlights */}
                  <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-br from-indigo-500/5 via-violet-500/3 to-transparent rounded-full blur-3xl pointer-events-none" />
                  <div className="absolute bottom-0 left-0 w-80 h-80 bg-gradient-to-tr from-blue-500/5 via-indigo-500/3 to-transparent rounded-full blur-3xl pointer-events-none" />
                
                {/* 1. Verify Product ID */}
                <div className="space-y-4 text-left">
                  <h3 className="text-xs font-black text-slate-900 uppercase tracking-widest flex items-center gap-1.5">
                    <span className="text-indigo-600">1.</span> Verify Product ID
                  </h3>
                  
                  <div className="flex flex-col sm:flex-row items-center gap-3.5 w-full">
                    <div className="relative flex-1 w-full">
                      <input
                        type="text"
                        value={productIdInput}
                        onChange={(e) => {
                          const val = e.target.value.toLowerCase();
                          setProductIdInput(val);
                          // Clear validation when user edits the input
                          if (validation?.valid || validation?.message) {
                            setValidation(null);
                            setVerifiedProductInfo(null);
                            setValidatedCustomerId(null);
                            setForceProceed(false);
                            setName('');
                            setPhone('');
                            setEmail('');
                            setAddress('');
                          }
                          // Auto trigger lookup if length matches short pid format (12 chars) or legacy UUID (36 chars)
                          if ((val.trim().length === 12 && val.trim().startsWith('pid-')) || val.trim().length === 36) {
                            handleProductIdLookup(val);
                          }
                        }}
                        placeholder="Enter Product ID (e.g. pid-a3k7m9x2)"
                        className="w-full bg-slate-50/50 border border-slate-200/80 focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 focus:shadow-[0_0_20px_rgba(99,102,241,0.08)] rounded-2xl px-5.5 pr-12 py-4 text-xs text-slate-800 font-mono font-bold tracking-wider outline-none transition-all shadow-[inset_0_1.5px_2.5px_rgba(99,102,241,0.01)]"
                      />
                      <div className="absolute right-4.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none flex items-center justify-center">
                        <QrCode className="w-4.5 h-4.5" />
                      </div>
                    </div>

                    {/* Auto Lookup Button */}
                    <button
                      type="button"
                      onClick={() => handleProductIdLookup(productIdInput)}
                      disabled={validation?.loading || !productIdInput.trim()}
                      className="w-full sm:w-auto px-7 py-4 bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-650 text-white font-extrabold text-xs rounded-2xl shadow-md shadow-indigo-600/10 hover:shadow-indigo-600/20 hover:scale-[1.01] active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:scale-100 disabled:cursor-not-allowed select-none"
                    >
                      {validation?.loading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Search className="w-3.5 h-3.5 stroke-[2.5]" />
                      )}
                      <span>Verify ID</span>
                    </button>
                  </div>

                  <p className="text-[11px] text-slate-400 font-medium">Please scan the QR code sticker on the product card or enter the Product ID manually.</p>

                  {/* Verification Result */}
                  {validation && !validation.loading && (
                    <div className={`p-4 rounded-2xl border text-[12px] font-bold ${
                      validation.valid ? 'bg-emerald-50 text-emerald-800 border-emerald-200/60' : 'bg-rose-50 text-rose-800 border-rose-200/60'
                    }`}>
                      <div className="flex items-start gap-2.5">
                        {validation.valid ? <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" /> : <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />}
                        <div className="flex-1 space-y-1">
                          <span className="leading-relaxed block">{validation.message}</span>
                          {!validation.valid && (
                            <label className="flex items-center gap-2 mt-2 pt-2 border-t border-rose-200/40 cursor-pointer">
                              <input type="checkbox" id="bypass-validation-checkbox" checked={forceProceed} onChange={(e) => setForceProceed(e.target.checked)} className="w-3.5 h-3.5 rounded accent-rose-600 cursor-pointer" />
                              <span className="text-[10.5px] text-rose-700 font-bold select-none">Product is sold — bypass verification</span>
                            </label>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                { (validation?.valid || forceProceed) && (
                  <div className="space-y-4 animate-in fade-in duration-300">
                    <h3 className="text-sm font-black text-slate-800 tracking-tight flex items-center gap-2">
                      <span className="text-indigo-600">2.</span> Product Details <span className="text-[10px] font-bold text-slate-400 ml-1">(Auto Fetched from Sales Management)</span>
                    </h3>

                    {/* Expired Warranty Alert Banner */}
                    {warrantyAlert?.expired && (
                      <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold rounded-2xl text-left flex items-start gap-3 shadow-sm animate-in slide-in-from-top duration-300">
                        <AlertTriangle className="w-5 h-5 text-rose-650 shrink-0 mt-0.5 animate-bounce" />
                        <div>
                          <span className="font-extrabold text-sm block text-rose-900 mb-1">
                            ⚠️ Notice: Warranty Expired (વોરંટી સમાપ્ત થઈ ગઈ છે)
                          </span>
                          <span className="text-rose-850 font-medium block">
                            Your product of <strong className="font-black text-rose-950 underline">{warrantyAlert.productName}</strong> has expired ({warrantyAlert.text}), so service charges should be applied.
                          </span>
                          <span className="text-[10.5px] text-slate-500 font-semibold block mt-1">
                            (તમારી પ્રોડક્ટ {warrantyAlert.productName} ની વોરંટી સમાપ્ત થઈ ગઈ છે, તેથી સર્વિસ ચાર્જ લાગુ થશે.)
                          </span>
                        </div>
                      </div>
                    )}
                    
                    {/* 1. Desktop Table View (min-w 950px only visible on medium/large screens) */}
                    <div className="hidden md:block bg-slate-50/50 border border-slate-100 rounded-2xl overflow-x-auto shadow-xs">
                      {/* Table Header */}
                      <div className="grid grid-cols-[2fr_1fr_1fr_1.2fr_1fr_1.2fr_1fr_0.8fr_1.2fr] min-w-[950px] bg-slate-50 px-5 py-3.5 border-b border-slate-100 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider text-center gap-2">
                        <div className="text-left">Product Name</div>
                        <div>Model / SKU</div>
                        <div>MFG No.</div>
                        <div>Serial Number</div>
                        <div>Invoice No.</div>
                        <div>Purchase Date</div>
                        <div>Price</div>
                        <div>Qty</div>
                        <div>Warranty Status</div>
                      </div>

                      {/* Table Content */}
                      <div className="px-5 py-3 text-xs font-bold text-slate-700 text-center space-y-1 min-w-[950px]">
                        {(() => {
                          return validation?.valid && matchedProductRows.length > 0 ? (
                            matchedProductRows.map((row) => {
                              if (row.sn) {
                                return (
                                  <div key={row.id} className={`grid grid-cols-[2fr_1fr_1fr_1.2fr_1fr_1.2fr_1fr_0.8fr_1.2fr] py-2 items-center gap-2 border-b border-slate-50 last:border-0 ${row.isCurrentSerial ? 'bg-indigo-50/50 rounded-xl -mx-2 px-2' : ''}`}>
                                    <div className="text-slate-900 font-extrabold text-left break-words whitespace-normal leading-tight pr-2">
                                      {row.mp?.name || row.item.description}
                                      {row.isReplacement && (
                                        <span className="ml-1.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-amber-50 text-amber-700 border border-amber-105 rounded text-[8px] font-black uppercase tracking-wider">
                                          REPLACEMENT
                                        </span>
                                      )}
                                      {row.isReplacement && row.replacedProductName && (
                                        <div className="text-[10px] text-amber-700 font-bold mt-1">
                                          Replaced from: {row.replacedProductName} (S/N: {row.replacedSerialNumber || '—'}{(!row.mp?.category?.toLowerCase().includes('battery') && row.replacedMfgNumber) ? ` | MFG: ${row.replacedMfgNumber}` : ''})
                                        </div>
                                      )}
                                    </div>
                                    <div className="text-slate-500">{row.mp?.model || row.mp?.sku || '—'}</div>
                                    <div className="text-slate-500 font-mono text-[10px]">{(!row.mp?.category?.toLowerCase().includes('battery') && row.ud?.mfgNumber) || '—'}</div>
                                    <div className={`font-mono ${row.isCurrentSerial ? 'text-indigo-700 font-black' : 'text-slate-600'}`}>{row.sn}{row.isCurrentSerial ? ' ←' : ''}</div>
                                    <div className="text-slate-500 font-mono text-[10px]">{row.inv.invoiceNumber}</div>
                                    <div className="text-slate-500">{row.inv.date}</div>
                                    <div className="text-slate-500 font-mono">₹{row.price.toLocaleString('en-IN')}</div>
                                    <div className="text-slate-500">{row.quantity}</div>
                                    <div className="flex justify-center">
                                      <span className={`inline-flex items-center gap-1 text-[9px] font-extrabold px-2.5 py-0.5 rounded-full border ${
                                        row.wi.status === 'Active' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 
                                        row.wi.status === 'Expired' ? 'bg-rose-50 text-rose-700 border-rose-100' :
                                        'bg-slate-50 text-slate-700 border-slate-100'
                                      }`}>
                                        <span className={`w-1.5 h-1.5 rounded-full ${
                                          row.wi.status === 'Active' ? 'bg-emerald-500 animate-pulse' : 
                                          row.wi.status === 'Expired' ? 'bg-rose-500' :
                                          'bg-slate-400'
                                        }`} />
                                        {row.wi.text}
                                      </span>
                                    </div>
                                  </div>
                                );
                              } else {
                                return (
                                  <div key={row.id} className="grid grid-cols-[2fr_1fr_1fr_1.2fr_1fr_1.2fr_1fr_0.8fr_1.2fr] py-2 items-center gap-2 border-b border-slate-50 last:border-0">
                                    <div className="text-slate-900 font-extrabold text-left break-words whitespace-normal leading-tight pr-2">{row.mp?.name || row.item.description}</div>
                                    <div className="text-slate-500">{row.mp?.model || row.mp?.sku || '—'}</div>
                                    <div className="text-slate-500 font-mono text-[10px]">—</div>
                                    <div className="font-mono text-slate-400">—</div>
                                    <div className="text-slate-500 font-mono text-[10px]">{row.inv.invoiceNumber}</div>
                                    <div className="text-slate-500">{row.inv.date}</div>
                                    <div className="text-slate-500 font-mono">₹{row.price.toLocaleString('en-IN')}</div>
                                    <div className="text-slate-500">{row.quantity}</div>
                                    <div className="flex justify-center">
                                      <span className={`inline-flex items-center gap-1 text-[9px] font-extrabold px-2.5 py-0.5 rounded-full border ${
                                        row.wi.status === 'Active' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 
                                        row.wi.status === 'Expired' ? 'bg-rose-50 text-rose-700 border-rose-100' :
                                        'bg-slate-50 text-slate-700 border-slate-100'
                                      }`}>
                                        <span className={`w-1.5 h-1.5 rounded-full ${
                                          row.wi.status === 'Active' ? 'bg-emerald-500 animate-pulse' : 
                                          row.wi.status === 'Expired' ? 'bg-rose-500' :
                                          'bg-slate-400'
                                        }`} />
                                        {row.wi.text}
                                      </span>
                                    </div>
                                  </div>
                                );
                              }
                            })
                          ) : verifiedProductInfo ? (
                            (() => {
                              const mp = products.find(p => p.name === verifiedProductInfo.productName || (p.category && isCategoryMatch(verifiedProductInfo.category || '', p.category)));
                              const wi = calculateDynamicWarranty(verifiedProductInfo.invoiceDate, mp?.warranty, verifiedProductInfo.warrantyExpiry);
                              return (
                                <div className="space-y-4 w-full">
                                  <div className="grid grid-cols-[2fr_1fr_1fr_1.2fr_1fr_1.2fr_1fr_0.8fr_1.2fr] py-1 items-center gap-2">
                                    <div className="text-slate-900 font-extrabold text-left break-words whitespace-normal leading-tight pr-2">{verifiedProductInfo.productName || 'Product'}</div>
                                    <div>{mp?.model || mp?.sku || '—'}</div>
                                    <div className="text-slate-500 font-mono text-[10px]">—</div>
                                    <div className="font-mono">{serialNumber}</div>
                                    <div className="text-slate-500 font-mono text-[10px]">{verifiedProductInfo.invoiceNumber || '—'}</div>
                                    <div>{verifiedProductInfo.invoiceDate || '—'}</div>
                                    <div className="text-slate-500 font-mono">{verifiedProductInfo.price ? `₹${verifiedProductInfo.price.toLocaleString('en-IN')}` : '—'}</div>
                                    <div className="text-slate-500">{verifiedProductInfo.quantity || '—'}</div>
                                    <div className="flex justify-center">
                                      <span className={`inline-flex items-center gap-1 text-[9px] font-extrabold px-2.5 py-0.5 rounded-full border ${
                                        wi.status === 'Active' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 
                                        wi.status === 'Expired' ? 'bg-rose-50 text-rose-700 border-rose-100' :
                                        'bg-slate-50 text-slate-700 border-slate-100'
                                      }`}>
                                        <span className={`w-1.5 h-1.5 rounded-full ${
                                          wi.status === 'Active' ? 'bg-emerald-500 animate-pulse' : 
                                          wi.status === 'Expired' ? 'bg-rose-500' :
                                          'bg-slate-400'
                                        }`} />
                                        {wi.text}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              );
                            })()
                          ) : (
                            <div className="grid grid-cols-[2fr_1fr_1.2fr_1fr_1.2fr_1fr_0.8fr_1.2fr] py-2 items-center text-slate-400 font-medium">
                              <div>—</div>
                              <div>—</div>
                              <div>—</div>
                              <div>—</div>
                              <div>—</div>
                              <div>—</div>
                              <div>—</div>
                              <div>—</div>
                            </div>
                          );
                        })()}
                      </div>
                    </div>

                    {/* 2. Mobile/Tablet Card Stack View (visible on small/medium screens) */}
                    <div className="block md:hidden space-y-4">
                      {(() => {
                        return validation?.valid && matchedProductRows.length > 0 ? (
                          matchedProductRows.map((row) => {
                            if (row.sn) {
                              return (
                                <div key={row.id} className={`p-4 bg-slate-50 border rounded-2xl text-xs font-bold text-slate-700 text-left space-y-2.5 relative shadow-xs ${row.isCurrentSerial ? 'border-indigo-500 ring-2 ring-indigo-50 bg-indigo-50/10' : 'border-slate-100'}`}>
                                  <div className="flex justify-between items-start gap-2">
                                    <div className="font-extrabold text-slate-900 leading-tight">
                                      {row.mp?.name || row.item.description}
                                      {row.isReplacement && (
                                        <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 bg-amber-50 text-amber-700 border border-amber-100 rounded text-[8px] font-black uppercase">
                                          REPLACEMENT
                                        </span>
                                      )}
                                    </div>
                                    <span className={`inline-flex items-center gap-1 text-[9px] font-extrabold px-2.5 py-0.5 rounded-full border shrink-0 ${
                                      row.wi.status === 'Active' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 
                                      row.wi.status === 'Expired' ? 'bg-rose-50 text-rose-700 border-rose-100' :
                                      'bg-slate-50 text-slate-700 border-slate-100'
                                    }`}>
                                      <span className={`w-1.5 h-1.5 rounded-full ${row.wi.status === 'Active' ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
                                      {row.wi.text}
                                    </span>
                                  </div>
                                  
                                  <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-2 border-t border-slate-200/50 text-[10px]">
                                    <div>
                                      <span className="text-slate-400 block text-[8px] uppercase font-bold">Model / SKU</span>
                                      <span className="text-slate-800">{row.mp?.model || row.mp?.sku || '—'}</span>
                                    </div>
                                    <div>
                                      <span className="text-slate-400 block text-[8px] uppercase font-bold">Serial Number</span>
                                      <span className={row.isCurrentSerial ? 'text-indigo-700 font-black' : 'text-slate-700'}>{row.sn}</span>
                                    </div>
                                    {!row.mp?.category?.toLowerCase().includes('battery') && row.ud?.mfgNumber && (
                                      <div>
                                        <span className="text-slate-400 block text-[8px] uppercase font-bold">Mfg No</span>
                                        <span className="font-mono text-slate-700">{row.ud.mfgNumber}</span>
                                      </div>
                                    )}
                                    <div>
                                      <span className="text-slate-400 block text-[8px] uppercase font-bold">Invoice / Date</span>
                                      <span className="text-slate-700">{row.inv.invoiceNumber} ({row.inv.date})</span>
                                    </div>
                                    <div>
                                      <span className="text-slate-400 block text-[8px] uppercase font-bold">Price & Qty</span>
                                      <span className="text-slate-700">₹{row.price.toLocaleString('en-IN')} | Qty: {row.quantity}</span>
                                    </div>
                                  </div>
                                </div>
                              );
                            } else {
                              return (
                                <div key={row.id} className="p-4 bg-slate-50 border border-slate-100 rounded-2xl text-xs font-bold text-slate-755 text-left space-y-2.5 relative shadow-xs">
                                  <div className="flex justify-between items-start gap-2">
                                    <div className="font-extrabold text-slate-900 leading-tight">
                                      {row.mp?.name || row.item.description}
                                    </div>
                                    <span className={`inline-flex items-center gap-1 text-[9px] font-extrabold px-2.5 py-0.5 rounded-full border shrink-0 ${
                                      row.wi.status === 'Active' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 
                                      row.wi.status === 'Expired' ? 'bg-rose-50 text-rose-700 border-rose-100' :
                                      'bg-slate-50 text-slate-700 border-slate-100'
                                    }`}>
                                      <span className={`w-1.5 h-1.5 rounded-full ${row.wi.status === 'Active' ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
                                      {row.wi.text}
                                    </span>
                                  </div>
                                  
                                  <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-2 border-t border-slate-200/50 text-[10px]">
                                    <div>
                                      <span className="text-slate-400 block text-[8px] uppercase font-bold">Model / SKU</span>
                                      <span className="text-slate-805">{row.mp?.model || row.mp?.sku || '—'}</span>
                                    </div>
                                    <div>
                                      <span className="text-slate-400 block text-[8px] uppercase font-bold">Invoice / Date</span>
                                      <span className="text-slate-700">{row.inv.invoiceNumber} ({row.inv.date})</span>
                                    </div>
                                    <div>
                                      <span className="text-slate-400 block text-[8px] uppercase font-bold">Price & Qty</span>
                                      <span className="text-slate-700">₹{row.price.toLocaleString('en-IN')} | Qty: {row.quantity}</span>
                                    </div>
                                  </div>
                                </div>
                              );
                            }
                          })
                        ) : verifiedProductInfo ? (
                          (() => {
                            const mp = products.find(p => p.name === verifiedProductInfo.productName || (p.category && isCategoryMatch(verifiedProductInfo.category || '', p.category)));
                            const wi = calculateDynamicWarranty(verifiedProductInfo.invoiceDate, mp?.warranty, verifiedProductInfo.warrantyExpiry);
                            return (
                              <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl text-xs font-bold text-slate-700 text-left space-y-2.5 relative shadow-xs">
                                <div className="flex justify-between items-start gap-2">
                                  <div className="font-extrabold text-slate-900 leading-tight">
                                    {verifiedProductInfo.productName || 'Product'}
                                  </div>
                                  <span className={`inline-flex items-center gap-1 text-[9px] font-extrabold px-2.5 py-0.5 rounded-full border shrink-0 ${
                                    wi.status === 'Active' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 
                                    wi.status === 'Expired' ? 'bg-rose-50 text-rose-700 border-rose-100' :
                                    'bg-slate-50 text-slate-700 border-slate-100'
                                  }`}>
                                    <span className={`w-1.5 h-1.5 rounded-full ${wi.status === 'Active' ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
                                    {wi.text}
                                  </span>
                                </div>
                                
                                <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-2 border-t border-slate-200/50 text-[10px]">
                                  <div>
                                    <span className="text-slate-400 block text-[8px] uppercase font-bold">Model / SKU</span>
                                    <span className="text-slate-800">{mp?.model || mp?.sku || '—'}</span>
                                  </div>
                                  <div>
                                    <span className="text-slate-400 block text-[8px] uppercase font-bold">Serial Number</span>
                                    <span className="text-indigo-705 font-black">{serialNumber}</span>
                                  </div>
                                  <div>
                                    <span className="text-slate-400 block text-[8px] uppercase font-bold">Invoice / Date</span>
                                    <span className="text-slate-700">{verifiedProductInfo.invoiceNumber || '—'} ({verifiedProductInfo.invoiceDate || '—'})</span>
                                  </div>
                                  <div>
                                    <span className="text-slate-400 block text-[8px] uppercase font-bold">Price & Qty</span>
                                    <span className="text-slate-700">{verifiedProductInfo.price ? `₹${verifiedProductInfo.price.toLocaleString('en-IN')}` : '—'} | Qty: {verifiedProductInfo.quantity || '—'}</span>
                                  </div>
                                </div>
                              </div>
                            );
                          })()
                        ) : (
                          <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl text-slate-400 text-center py-6">
                            No product details loaded.
                          </div>
                        );
                      })()}
                    </div>

                    {/* Prepopulated or Manual Customer details */}
                    {(validation?.valid || forceProceed) && (
                      <div className="p-5 bg-slate-50 border border-slate-100 rounded-2xl space-y-4 animate-in fade-in">
                        <div className="flex items-center gap-1.5 text-[10px] font-black text-indigo-700 uppercase tracking-widest">
                          <UserCheck className="w-4 h-4 text-indigo-500" /> Customer Information
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {[
                            { label: 'Full Name *', icon: User, value: name, set: setName, ph: 'Enter Full Name', readOnly: validation?.valid },
                            { label: 'Mobile Number *', icon: Phone, value: phone, set: setPhone, ph: 'Enter Mobile Number', readOnly: validation?.valid, mono: true },
                            { label: 'Email Address (Optional)', icon: Mail, value: email, set: setEmail, ph: 'Enter Email Address', readOnly: validation?.valid },
                            { label: 'Service Address *', icon: MapPin, value: address, set: setAddress, ph: 'Enter Service Address', readOnly: validation?.valid },
                          ].map(f => (
                            <div key={f.label} className="space-y-1.5">
                              <label className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider block">{f.label}</label>
                              <div className="relative">
                                <f.icon className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                                <input
                                  type="text"
                                  required={f.label.includes('*')}
                                  value={f.value}
                                  onChange={(e) => !f.readOnly && f.set(e.target.value)}
                                  readOnly={f.readOnly}
                                  placeholder={f.ph}
                                  className={`w-full border rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-800 font-bold outline-none transition-all ${
                                    f.readOnly 
                                      ? 'bg-slate-100 border-slate-200/60 text-slate-500' 
                                      : 'bg-white border-slate-200 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/8'
                                  } ${f.mono ? 'font-mono' : ''}`}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* 3. Describe the Issue */}
                {(validation?.valid || forceProceed) && (
                  <div className="space-y-4 animate-in fade-in duration-300">
                    <h3 className="text-sm font-black text-slate-800 tracking-tight flex items-center gap-2">
                      <span className="text-indigo-600">3.</span> Describe the Issue
                    </h3>

                    <div className="flex flex-col md:flex-row gap-5">
                      {/* Left: Textarea */}
                      <div className="flex-1">
                        <textarea
                          required
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                          placeholder="Please describe the issue in detail..."
                          className="w-full h-full min-h-[150px] bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/8 rounded-2xl px-4 py-3 text-xs text-slate-800 outline-none transition-all resize-none font-medium leading-relaxed"
                        />
                      </div>

                      {/* Right: Upload Box or Image URL input */}
                      <div 
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full md:w-80 flex flex-col justify-between p-5 border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50 hover:bg-indigo-50/10 hover:border-indigo-200 transition-all group relative cursor-pointer"
                      >
                        <input
                          type="file"
                          ref={fileInputRef}
                          className="hidden"
                          accept="image/*"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              const reader = new FileReader();
                              reader.onload = (event) => {
                                if (event.target?.result) {
                                  setPhotoUrl(event.target.result as string);
                                }
                              };
                              reader.readAsDataURL(file);
                            }
                          }}
                        />
                        <div className="flex flex-col items-center justify-center text-center py-4 space-y-2">
                          <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform">
                            {photoUrl ? (
                              <img src={photoUrl} alt="Uploaded preview" className="w-10 h-10 rounded-full object-cover" />
                            ) : (
                              <Upload className="w-5 h-5" />
                            )}
                          </div>
                          <div>
                            <span className="text-xs font-extrabold text-indigo-600 block">
                              {photoUrl ? 'Change Uploaded Photo' : 'Upload Image'}
                            </span>
                            <span className="text-[10px] text-slate-400 font-bold block mt-1">PNG, JPG up to 10MB</span>
                          </div>
                        </div>

                        {/* Dropdown URL input simulation */}
                        <div className="mt-2 pt-2 border-t border-slate-200/60">
                          <input
                            type="url"
                            value={photoUrl}
                            onChange={(e) => setPhotoUrl(e.target.value)}
                            placeholder="Or paste media URL (e.g. https://...)"
                            onClick={(e) => e.stopPropagation()}
                            className="w-full bg-white border border-slate-200 focus:border-indigo-500 rounded-xl px-3 py-1.5 text-[10px] font-mono outline-none text-slate-800 font-bold"
                          />
                        </div>
                      </div>
                    </div>

                    {submitStatus?.error && (
                      <div className="bg-rose-50 border border-rose-100 text-rose-800 p-4 rounded-xl text-xs font-bold flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                        <span>{submitStatus.error}</span>
                      </div>
                    )}

                    {/* Submit Service Ticket Button */}
                    <div className="flex justify-center pt-4 border-t border-slate-100">
                      <button
                        type="submit"
                        disabled={submitStatus?.loading}
                        onClick={handleRegisterComplaint}
                        className="px-9 py-4 bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-650 text-white font-extrabold text-xs rounded-2xl shadow-lg shadow-indigo-600/15 hover:shadow-indigo-600/25 active:scale-[0.98] transition-all flex items-center gap-2.5 cursor-pointer disabled:opacity-50 select-none"
                      >
                        {submitStatus?.loading ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <ArrowRight className="w-4 h-4" />
                        )}
                        <span>Submit Service Ticket</span>
                      </button>
                    </div>
                  </div>
                )}

              </div>
            </div>
          </div>
          )}
        </div>
      </main>

      {/* ─── Footer ─── */}
      <footer className="relative z-10 border-t border-slate-900 bg-slate-950 text-slate-400 font-sans mt-16 overflow-hidden" style={{ backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.02) 1.5px, transparent 1.5px)', backgroundSize: '24px 24px' }}>
        {/* Decorative subtle gradient accent bar */}
        <div className="h-[3px] bg-gradient-to-r from-indigo-500 via-purple-500 to-violet-600 w-full" />
        
        <div className="max-w-6xl mx-auto px-6 sm:px-10 py-12 grid grid-cols-1 md:grid-cols-12 gap-8 text-left">
          
          {/* Column 1: Branding & Helpline - 4 cols */}
          <div className="md:col-span-4 space-y-4">
            <div className="flex items-center gap-3">
              {isImageSource(company.logo) ? (
                <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center border border-white/10 p-0.5 overflow-hidden">
                  <img src={company.logo} alt="Company Logo" className="w-full h-full object-contain rounded-lg" />
                </div>
              ) : (
                <div className="w-10 h-10 bg-gradient-to-tr from-indigo-500 via-indigo-600 to-violet-650 rounded-xl flex items-center justify-center text-white">
                  {renderLogoIcon(company.logo)}
                </div>
              )}
              <div>
                <h4 className="font-extrabold text-white text-sm tracking-tight">{company.name}</h4>
                <span className="text-[9px] bg-indigo-500/20 text-indigo-300 font-extrabold uppercase tracking-widest px-2 py-0.5 rounded border border-indigo-500/30 inline-block mt-0.5">Support Center</span>
              </div>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed max-w-sm">
              Providing reliable service and repair tracking for stabilizers, batteries, inverters, and online UPS. We are committed to high-performance and expert care.
            </p>
            
            <div className="space-y-3 pt-2">
              {[
                { label: 'Primary Helpline', tel: '+91 90990 74864', link: '+919099074864', color: 'text-indigo-400' },
                { label: 'Secondary Contact', tel: '+91 98252 97289', link: '+919825297289', color: 'text-purple-400' }
              ].map(hp => (
                <div key={hp.label} className="group/hp flex items-center gap-3 bg-white/[0.015] border border-white/[0.04] rounded-2xl p-3.5 hover:border-white/[0.08] hover:bg-white/[0.03] transition-all cursor-pointer">
                  <div className={`w-8 h-8 rounded-xl bg-white/5 border border-white/5 flex items-center justify-center ${hp.color} group-hover/hp:scale-105 transition-transform`}>
                    <Phone className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[9px] text-slate-500 font-bold block uppercase tracking-wider">{hp.label}</span>
                    <a href={`tel:${hp.link}`} className="text-xs font-bold text-white hover:text-indigo-400 transition-colors">{hp.tel}</a>
                  </div>
                </div>
              ))}
            </div>
          </div>
          
          {/* Column 2: Digital Channels - 4 cols */}
          <div className="md:col-span-4 space-y-4">
            <h5 className="text-xs font-black text-white uppercase tracking-widest border-l-2 border-indigo-500 pl-2">Digital Channels</h5>
            
            <div className="space-y-3 pt-1">
              {[
                { label: 'Official Email', val: 'rajmandircorporation5445@gmail.com', link: 'mailto:rajmandircorporation5445@gmail.com', icon: Mail, color: 'text-emerald-400' },
                { label: 'Support Desk', val: 'nexuscore.support@gmail.com', link: 'mailto:nexuscore.support@gmail.com', icon: Mail, color: 'text-cyan-400' },
                { label: 'Official Website', val: 'microsystem.net.in', link: 'https://microsystem.net.in', icon: Sparkles, color: 'text-amber-400', external: true }
              ].map(ch => (
                <div key={ch.label} className="group/ch flex items-center gap-3 bg-white/[0.015] border border-white/[0.04] rounded-2xl p-3.5 hover:border-white/[0.08] hover:bg-white/[0.03] transition-all cursor-pointer">
                  <div className={`w-8 h-8 rounded-xl bg-white/5 border border-white/5 flex items-center justify-center ${ch.color} group-hover/ch:scale-105 transition-transform`}>
                    <ch.icon className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[9px] text-slate-500 font-bold block uppercase tracking-wider">{ch.label}</span>
                    <a 
                      href={ch.link} 
                      target={ch.external ? "_blank" : undefined}
                      rel={ch.external ? "noopener noreferrer" : undefined}
                      className="text-xs font-semibold text-slate-350 group-hover/ch:text-white hover:underline transition-colors block break-all leading-tight mt-0.5"
                    >
                      {ch.val}
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
          
          {/* Column 3: Corporate Offices - 4 cols */}
          <div className="md:col-span-4 space-y-4">
            <h5 className="text-xs font-black text-white uppercase tracking-widest border-l-2 border-purple-500 pl-2">Corporate Offices</h5>
            
            <div className="space-y-4 pt-1">
              {[
                { city: 'Rajkot (Head Office)', addr: '150 Feet Ring Road, Opp Fortune Hotel, Nr Shell Petrol Pump, Gokul Nagar Main Road, Rajkot - 360004' },
                { city: 'Ahmedabad Office', addr: '34, 1st Floor, Akshat Apartment, Bhuyangdev Cross Rd, Near BD Raw Hall, Memnagar, Ahmedabad, Gujarat 380061' },
                { city: 'Surat Office', addr: '19, Varachha Main Rd, Matavadi, Shivnagar Society, Varachha, Surat, Gujarat 395006' }
              ].map(off => (
                <div key={off.city} className="group/card bg-white/[0.015] border border-white/[0.04] hover:border-indigo-500/30 hover:bg-white/[0.035] rounded-2xl p-4 transition-all duration-350 hover:scale-[1.02] cursor-pointer shadow-[0_4px_20px_rgba(0,0,0,0.15)] flex items-start gap-3">
                  <div className="w-8 h-8 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 group-hover/card:bg-indigo-500 group-hover/card:text-white transition-colors duration-300 shrink-0">
                    <MapPin className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <strong className="text-slate-200 group-hover/card:text-white transition-colors block text-xs font-extrabold">{off.city}</strong>
                    <span className="text-slate-400 group-hover/card:text-slate-350 transition-colors leading-relaxed block text-[10.5px] mt-1">{off.addr}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          
        </div>
        
        {/* Bottom Bar */}
        <div className="border-t border-slate-900 bg-slate-950/80 px-6 sm:px-10 py-5">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-[10px] text-slate-500 font-bold uppercase tracking-wider">
            <div>
              <span>&copy; {new Date().getFullYear()} {company.name}. All Rights Reserved.</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Lock className="w-3 h-3 text-slate-600" />
              <span>ISO 9001:2015 Certified Support Portal</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
