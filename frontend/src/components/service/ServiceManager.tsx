/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { 
  Search, Plus, ShieldAlert, Wrench, Shield, CheckCircle2, 
  MapPin, Clock, Camera, FileSignature, ChevronRight, Check,
  Globe, Code, Copy, ExternalLink, FileText, ChevronDown, Trash2,
  Phone, User, Briefcase, Sparkles
} from 'lucide-react';
import { ServiceTicket, Customer, Employee, Product, Invoice } from '../../types';
import { useLanguage } from '../../utils/LanguageContext';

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

  const warrantyStr = productWarranty !== undefined ? String(productWarranty) : '2 Years'; // Default to 2 Years if undefined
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

function cleanFaultDescription(desc: any): string {
  if (!desc) return '';
  const descStr = String(desc);
  const lines = descStr.split('\n');
  if (lines[0] && String(lines[0]).toLowerCase().startsWith('category:')) {
    return lines.slice(1).join('\n').trim();
  }
  return descStr.trim();
}

const compressImage = (base64Str: string, maxWidth = 800, maxHeight = 800): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = base64Str;
    img.onload = () => {
      let width = img.width;
      let height = img.height;

      if (width > height) {
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
      } else {
        if (height > maxHeight) {
          width = Math.round((width * maxHeight) / height);
          height = maxHeight;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.6)); // compress to 60% quality JPEG
      } else {
        resolve(base64Str);
      }
    };
    img.onerror = () => {
      resolve(base64Str);
    };
  });
};

interface ServiceManagerProps {
  tickets: ServiceTicket[];
  customers: Customer[];
  technicians: Employee[];
  onAddTicket: (ticket: Omit<ServiceTicket, 'id' | 'ticketNo'>) => void;
  onDeleteTicket?: (id: string) => void;
  onUpdateTicketStatus: (id: string, status: ServiceTicket['status']) => void;
  onSaveVisitReport: (id: string, report: { workDone: string; customerName: string; signature: string; problemFound?: string; sitePhotos?: string[]; serviceCharges?: number }) => void;
  userRole: string;
  onAssignTechnician: (id: string, technicianId: string) => void;
  onUpdateTicketPriority?: (id: string, priority: ServiceTicket['priority']) => void;
  products: Product[];
  currentUserEmail: string;
  invoices?: Invoice[];
}

export default function ServiceManager({
  tickets,
  customers,
  technicians,
  onAddTicket,
  onDeleteTicket,
  onUpdateTicketStatus,
  onSaveVisitReport,
  userRole,
  onAssignTechnician,
  onUpdateTicketPriority,
  products,
  currentUserEmail,
  invoices
}: ServiceManagerProps) {
  const { t } = useLanguage();
  const [search, setSearch] = useState('');
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const selectedTicket = React.useMemo(() => tickets.find(t => t.id === selectedTicketId) || null, [tickets, selectedTicketId]);
  const [expandedInvoices, setExpandedInvoices] = useState<Record<string, boolean>>({});
  const [expandedCustomers, setExpandedCustomers] = useState<Record<string, boolean>>({});
  const [adminAssignmentFilter, setAdminAssignmentFilter] = useState<'all' | 'assigned' | 'unassigned'>('all');
  const [sitePhotos, setSitePhotos] = useState<string[]>([]);
  const [serviceCharges, setServiceCharges] = useState<number>(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const ticketInvoices = React.useMemo(() => {
    if (!selectedTicket || !invoices) return [];
    const tCustId = selectedTicket.customerId;
    const tSerial = selectedTicket.serialNumber ? String(selectedTicket.serialNumber).trim().toLowerCase() : "";
    
    return invoices.filter(inv => {
      // Match by customer id
      if (tCustId && inv.customerId === tCustId) return true;
      
      // Match by serial number
      if (tSerial) {
        const hasSerial = inv.items?.some(item => {
          const descLower = (item.description || '').toLowerCase();
          const hasSerialInDesc = descLower.includes(tSerial);
          const hasSerialInList = item.soldSerials?.some(s => s && String(s).toLowerCase().includes(tSerial));
          return hasSerialInDesc || hasSerialInList;
        });
        if (hasSerial) return true;
      }
      return false;
    });
  }, [selectedTicket, invoices]);

  // Group filtered tickets by customer for segmented Active / Completed sections
  const groupedServiceTickets = React.useMemo(() => {
    // 1. Get filtered tickets exactly matching current search/filter conditions
    const filtered = tickets.filter(t => {
      // 1. Role filtration
      if (userRole === 'Service Engineer') {
        const currentTech = technicians.find(tc => 
          tc.email && 
          currentUserEmail && 
          String(tc.email).toLowerCase() === String(currentUserEmail).toLowerCase()
        );
        if (t.technicianId !== currentTech?.id) {
          return false;
        }
      }

      // 2. Admin assignment filtration
      if (userRole === 'Admin') {
        if (adminAssignmentFilter === 'assigned' && !t.technicianId) {
          return false;
        }
        if (adminAssignmentFilter === 'unassigned' && t.technicianId) {
          return false;
        }
      }

      // 3. Search query filtration
      const client = customers.find(c => c.id === t.customerId);
      const tech = technicians.find(tc => tc.id === t.technicianId);
      const searchLower = String(search || '').toLowerCase();
      const matchSubject = t.subject ? String(t.subject).toLowerCase().includes(searchLower) : false;
      const matchTicketNo = t.ticketNo ? String(t.ticketNo).toLowerCase().includes(searchLower) : false;
      const matchClient = (client && client.name) ? String(client.name).toLowerCase().includes(searchLower) : false;
      const matchTech = (tech && tech.name) ? String(tech.name).toLowerCase().includes(searchLower) : false;
      return matchSubject || matchTicketNo || matchClient || matchTech;
    });

    // 2. Map of customerId -> { customer, activeTickets, completedTickets }
    const groupsMap: Record<string, {
      customer: Customer;
      activeTickets: ServiceTicket[];
      completedTickets: ServiceTicket[];
    }> = {};

    filtered.forEach(t => {
      if (!groupsMap[t.customerId]) {
        let cust = customers.find(c => c.id === t.customerId);
        if (!cust) {
          cust = {
            id: t.customerId,
            name: t.visitReport?.customerName || "Valued Customer",
            company: "Direct Client",
            email: "",
            phone: "",
            address: "On-file Address",
            balance: 0,
            status: "Active"
          };
        }
        groupsMap[t.customerId] = {
          customer: cust,
          activeTickets: [],
          completedTickets: []
        };
      }

      const isCompleted = ['Completed', 'Closed'].includes(t.status);
      if (isCompleted) {
        groupsMap[t.customerId].completedTickets.push(t);
      } else {
        groupsMap[t.customerId].activeTickets.push(t);
      }
    });

    return Object.values(groupsMap);
  }, [tickets, userRole, technicians, currentUserEmail, customers, search, adminAssignmentFilter]);

  // Auto-expand the customer group of the selected ticket
  React.useEffect(() => {
    if (selectedTicket) {
      setExpandedCustomers(prev => ({
        ...prev,
        [selectedTicket.customerId]: true
      }));
    }
  }, [selectedTicket]);

  // --- Add Ticket State ---
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedCustId, setSelectedCustId] = useState(customers[0]?.id || '');
  const [serviceType, setServiceType] = useState<ServiceTicket['type']>('On Field Service');
  const [subject, setSubject] = useState('');
  const [priority, setPriority] = useState<ServiceTicket['priority']>('Medium');
  const [techId, setTechId] = useState(technicians[0]?.id || '');
  const [scheduledDate, setScheduledDate] = useState('2026-06-28');
  const [warrantyStatus, setWarrantyStatus] = useState<ServiceTicket['warrantyStatus']>('Active');
  const [amcStatus, setAmcStatus] = useState<ServiceTicket['amcStatus']>('Active');
  const [manualCategory, setManualCategory] = useState('Servo Voltage Stabilizer - Three Phase (Square & Tower Model)');
  const [manualSerial, setManualSerial] = useState('');
  const [selectedProductSerial, setSelectedProductSerial] = useState('');

  // --- Website Integration States ---
  const [copiedSection, setCopiedSection] = useState<'portal' | null>(null);

  const copyToClipboard = (text: string, section: 'portal') => {
    navigator.clipboard.writeText(text);
    setCopiedSection(section);
    setTimeout(() => setCopiedSection(null), 2500);
  };

  // --- Visit Sign-off Report State ---
  const [workDone, setWorkDone] = useState('');
  const [signerName, setSignerName] = useState('');
  const [photoSelected, setPhotoSelected] = useState('Valve Calibration Completed');
  const [problemFoundState, setProblemFoundState] = useState('');

  // Signature Canvas Ref & State
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  // Initialize Canvas listeners
  useEffect(() => {
    if (selectedTicket && selectedTicket.status !== 'Completed' && canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.strokeStyle = '#0f172a'; // slate-900
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
      }
    }
  }, [selectedTicket, selectedTicket?.status]);

  // Drawing mouse handlers
  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    let clientX = 0;
    let clientY = 0;

    if ('touches' in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    ctx.beginPath();
    ctx.moveTo(clientX - rect.left, clientY - rect.top);
    setIsDrawing(true);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    let clientX = 0;
    let clientY = 0;

    if ('touches' in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    ctx.lineTo(clientX - rect.left, clientY - rect.top);
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
  };

  // Submit Visit report
  const handleReportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedTicket && problemFoundState) {
      const isFieldService = selectedTicket.type === 'On Field Service';
      if (isFieldService && !signerName.trim()) {
        alert("Please enter the Client Representative Name.");
        return;
      }
      if (isFieldService && sitePhotos.length === 0) {
        alert("Please upload at least one site photo for On Field Service.");
        return;
      }

      const finalSigner = isFieldService ? signerName : 'In-House Service';
      const detected = getDetectedUnitDetails(selectedTicket.serialNumber);
      let isExpired = selectedTicket.warrantyStatus === 'Expired';
      if (detected) {
        const inv = (invoices || []).find(i => i.items?.some(item => 
          item.soldSerials?.some(s => s && selectedTicket.serialNumber && String(s).toLowerCase() === String(selectedTicket.serialNumber).toLowerCase())
        ));
        const dynamicWarranty = calculateDynamicWarranty(
          inv?.date || detected.unit.warrantyExpiry,
          detected.product.warranty,
          detected.unit.warrantyExpiry
        );
        isExpired = dynamicWarranty.status === 'Expired';
      }

      onSaveVisitReport(selectedTicket.id, {
        workDone: problemFoundState,
        customerName: finalSigner,
        signature: '', // signature is removed
        problemFound: problemFoundState,
        sitePhotos: sitePhotos,
        serviceCharges: isExpired ? serviceCharges : 0
      });

      // Clear & Close
      setWorkDone('');
      setSignerName('');
      setProblemFoundState('');
      setSitePhotos([]);
      setServiceCharges(0);
      setSelectedTicketId(null);
    }
  };

  // Submit new Complaint/Job ticket
  const handleAddTicketSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedCustId && subject) {
      // Auto-detect product category and serial from selectedProductSerial
      let detectedCategory = '';
      let detectedSerial = '';
      if (selectedProductSerial) {
        const [pId, sNo] = selectedProductSerial.split('|');
        const prod = products.find(p => p.id === pId);
        detectedCategory = prod?.category || prod?.name || '';
        detectedSerial = sNo || '';
      }

      onAddTicket({
        customerId: selectedCustId,
        type: serviceType,
        subject,
        status: 'Open',
        priority: 'Medium',
        technicianId: '',
        scheduledDate: new Date().toISOString().substring(0, 10),
        warrantyStatus,
        amcStatus: 'None',
        serialNumber: detectedSerial || undefined,
        productCategory: detectedCategory
      });

      setSubject('');
      setSelectedProductSerial('');
      setShowAddForm(false);
    }
  };


  // Determine label, placeholder, and samples based on selected manual category
  const isManualStabilizer = manualCategory.toLowerCase().includes('stabilizer');
  const isManualELCB = manualCategory === 'ELCB';
  const isManualBattery = manualCategory === 'Battery';
  const isManualInverter = manualCategory === 'Inverter';

  let manualFieldLabel = "Product Serial/Reference *";
  let manualFieldPlaceholder = "Enter S/N (e.g. M2K 26 JUNE 311)";
  let manualFieldHelp = "Please enter the product serial number printed on the sticker.";
  let manualFieldSamples = "M2K 26 JUNE 311, M2K 26 JUNE 312";

  if (isManualStabilizer) {
    manualFieldLabel = "Manufacturing Number (MFG NO) *";
    manualFieldPlaceholder = "Enter MFG NO (e.g. BFOFCAA)";
    manualFieldHelp = "Please enter the Manufacturing Number printed on the stabilizer's metallic tag.";
    manualFieldSamples = "BFOFCAA, BFOFCAB, BFOFCAC, BFOFCAD, BFOFCAE";
  } else if (isManualELCB) {
    manualFieldLabel = "Serial Number (SR NO) *";
    manualFieldPlaceholder = "Enter SR NO (e.g. BFOFOA)";
    manualFieldHelp = "Please enter the ELCB Serial Number found on the side of the breaker body.";
    manualFieldSamples = "BFOFOA, BFOFOB, BFOFOC";
  } else if (isManualBattery) {
    manualFieldLabel = "MONTH/YEAR INDEX NO *";
    manualFieldPlaceholder = "Enter Month/Year (e.g. 2026-06)";
    manualFieldHelp = "Please enter the Month/Year Index Number printed on the battery warranty label.";
    manualFieldSamples = "2026-06";
  } else if (isManualInverter) {
    manualFieldLabel = "Manufacturing Number (MFG NO) *";
    manualFieldPlaceholder = "Enter Inverter MFG NO (e.g. BFOFOB)";
    manualFieldHelp = "Please enter the Inverter Manufacturing Number printed on the metallic sticker.";
    manualFieldSamples = "BFOFOA, BFOFOB, BFOFOC";
  }

  // Find matching product & unit details from the database
  const getDetectedUnitDetails = (serialNum?: any) => {
    if (!serialNum) return null;
    const cleanSerial = String(serialNum).trim().toLowerCase();
    
    for (const p of products) {
      if (p.serialNumbers) {
        for (const unit of p.serialNumbers) {
          const matchSerial = unit.serialNumber ? String(unit.serialNumber).toLowerCase() === cleanSerial : false;
          const matchMfg = unit.mfgNumber ? String(unit.mfgNumber).toLowerCase() === cleanSerial : false;
          const matchBarcode = unit.id ? String(unit.id).toLowerCase() === cleanSerial : false;
          
          if (matchSerial || matchMfg || matchBarcode) {
            return {
              product: p,
              unit: unit
            };
          }
        }
      }
      
      // Also check if battery date or model matches (for index cases)
      if (p.category === 'Battery' && p.batteryDate && String(p.batteryDate).toLowerCase() === cleanSerial) {
        return {
          product: p,
          unit: {
            serialNumber: String(p.batteryDate),
            status: 'Sold' as const,
            id: p.sku,
            warrantyExpiry: 'Active'
          }
        };
      }
    }
    return null;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 font-sans select-none" id="service-manager-module">
      
       {/* List Panel - 2 cols on desktop */}
      <div className="lg:col-span-2 space-y-6">
        
        {/* Module title header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-200/80 pb-5" id="service-header">
          <div className="text-left space-y-1">
            <h1 className="text-2xl font-black bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 bg-clip-text text-transparent tracking-tight">{t('service.title')}</h1>
            <p className="text-xs text-slate-500 font-medium">{t('service.subtitle')}</p>
          </div>
          <div className="flex flex-wrap gap-2.5 items-center">
            <button
              id="btn-copy-customer-portal"
              onClick={() => copyToClipboard(`${window.location.origin}/portal`, 'portal')}
              className={`flex items-center gap-2 text-xs font-extrabold px-4 py-2.5 rounded-xl transition-all duration-300 shadow-sm border hover:-translate-y-0.5 active:scale-95 cursor-pointer ${
                copiedSection === 'portal'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-indigo-50 border-indigo-150 text-indigo-700 hover:bg-indigo-100'
              }`}
              title="Copy the public portal link to send to your customers to file complaints directly"
            >
              {copiedSection === 'portal' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{t('service.link_copied')}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-indigo-500" />
                  <span>{t('service.copy_portal_link')}</span>
                </>
              )}
            </button>
            <button
              id="btn-preview-customer-portal"
              onClick={() => window.open(`${window.location.origin}/portal`, '_blank')}
              className="flex items-center gap-2 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-extrabold px-4 py-2.5 rounded-xl border border-slate-200 hover:border-slate-350 transition-all duration-300 shadow-sm hover:-translate-y-0.5 active:scale-95 cursor-pointer"
              title="Preview the isolated customer complaint screen in a new window"
            >
              <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
              <span>{t('service.preview_portal')}</span>
            </button>
            <button
              id="btn-open-ticket-form"
              onClick={() => {
                setShowAddForm(!showAddForm);
                setSelectedTicketId(null);
              }}
              className="flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-550 hover:to-violet-550 text-white text-xs font-extrabold px-4.5 py-2.5 rounded-xl transition-all duration-300 shadow-md shadow-indigo-500/10 active:scale-95 hover:-translate-y-0.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{showAddForm ? t('service.view_queue') : t('service.raise_ticket')}</span>
            </button>
          </div>
        </div>


        {/* RAISE TICKET FORM */}
        {showAddForm && (
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm text-left animate-in fade-in duration-200" id="add-ticket-form-panel">
            <div className="border-b border-slate-100 pb-3 mb-5">
              <h3 className="text-sm font-bold text-slate-800">{t('service.raise_ticket')}</h3>
              <p className="text-[10px] text-slate-400">{t('service.raise_ticket_desc')}</p>
            </div>

            <form onSubmit={handleAddTicketSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Customer */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500">{t('sales.customer')}</label>
                <select
                  id="ticket-form-customer"
                  value={selectedCustId}
                  onChange={(e) => {
                    setSelectedCustId(e.target.value);
                    setSelectedProductSerial('');
                    setWarrantyStatus('Active');
                  }}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500"
                >
                  <option value="">{t('service.select_customer')}</option>
                  {customers.map(c => (
                    <option key={c.id} value={c.id}>{c.name} {c.company ? `(${c.company})` : ''}</option>
                  ))}
                </select>
              </div>

              {/* Service Type - Only 2 options */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500">{t('service.type')}</label>
                <select
                  id="ticket-form-type"
                  value={serviceType}
                  onChange={(e) => setServiceType(e.target.value as any)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500"
                >
                  <option value="On Field Service">{t('service.on_field')}</option>
                  <option value="In-House Service">{t('service.in_house')}</option>
                </select>
              </div>

              {/* Customer's Purchased Products Dropdown */}
              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs font-semibold text-slate-500">{t('service.purchased_product')}</label>
                <select
                  id="ticket-form-product"
                  value={selectedProductSerial}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedProductSerial(val);
                    // Auto-detect warranty from the selected product
                    if (val) {
                      const [pId, sNo] = val.split('|');
                      const prod = products.find(p => p.id === pId);
                      const unit = prod?.serialNumbers?.find(u =>
                        (u.serialNumber && String(u.serialNumber).toLowerCase() === String(sNo).toLowerCase()) ||
                        (u.mfgNumber && String(u.mfgNumber).toLowerCase() === String(sNo).toLowerCase()) ||
                        (u.id && String(u.id).toLowerCase() === String(sNo).toLowerCase())
                      );
                      // Find the invoice for this unit to get purchase date
                      const inv = (invoices || []).find(i =>
                        i.customerId === selectedCustId &&
                        i.items?.some(item =>
                          item.productId === pId &&
                          item.soldSerials?.some(s => s && String(s).toLowerCase().trim() === String(sNo).toLowerCase().trim())
                        )
                      );
                      const dynamicWarranty = calculateDynamicWarranty(
                        inv?.date,
                        prod?.warranty,
                        unit?.warrantyExpiry
                      );
                      setWarrantyStatus(dynamicWarranty.status);
                    } else {
                      setWarrantyStatus('Active');
                    }
                  }}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500"
                >
                  <option value="">{t('service.select_product')}</option>
                  {(() => {
                    // Build the list of products purchased by this customer from invoices
                    const customerProducts: { productId: string; serialNumber: string; productName: string; mfgNo?: string }[] = [];
                    if (selectedCustId && invoices) {
                      for (const inv of invoices) {
                        if (inv.customerId !== selectedCustId) continue;
                        for (const item of inv.items) {
                          if (item.soldSerials && item.soldSerials.length > 0) {
                            const prod = products.find(p => p.id === item.productId);
                            for (const serial of item.soldSerials) {
                              const unit = prod?.serialNumbers?.find(u =>
                                (u.serialNumber && String(u.serialNumber).toLowerCase() === String(serial).toLowerCase().trim()) ||
                                (u.mfgNumber && String(u.mfgNumber).toLowerCase() === String(serial).toLowerCase().trim())
                              );
                              // Skip replaced/old products — only show currently active (Sold) units
                              if (unit && unit.status !== 'Sold') continue;
                              // Avoid duplicates
                              const key = `${item.productId}|${String(serial).trim()}`;
                              if (!customerProducts.some(cp => `${cp.productId}|${cp.serialNumber}` === key)) {
                                customerProducts.push({
                                  productId: item.productId,
                                  serialNumber: String(serial).trim(),
                                  productName: prod?.name || item.description || 'Unknown Product',
                                  mfgNo: unit?.mfgNumber
                                });
                              }
                            }
                          }
                        }
                      }
                    }
                    return customerProducts.map((cp) => (
                      <option key={`${cp.productId}|${cp.serialNumber}`} value={`${cp.productId}|${cp.serialNumber}`}>
                        {cp.productName} — {cp.serialNumber}{cp.mfgNo && cp.mfgNo !== cp.serialNumber ? ` (MFG: ${cp.mfgNo})` : ''}
                      </option>
                    ));
                  })()}
                </select>
              </div>

              {/* Fault Description / Subject */}
              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs font-semibold text-slate-500">{t('service.fault_description')}</label>
                <input
                  id="ticket-form-subject"
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder={t('service.fault_placeholder')}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all"
                />
              </div>

              {/* Warranty Status - Auto-detected */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500">{t('service.warranty_status')}</label>
                <select
                  id="ticket-form-warranty"
                  value={warrantyStatus}
                  onChange={(e) => setWarrantyStatus(e.target.value as any)}
                  className={`w-full border rounded-xl px-3 py-2 text-xs outline-none focus:border-blue-500 font-bold ${
                    warrantyStatus === 'Active' 
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700' 
                      : warrantyStatus === 'Expired' 
                        ? 'bg-rose-50 border-rose-200 text-rose-700' 
                        : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                >
                  <option value="Active">Active</option>
                  <option value="Expired">Expired</option>
                  <option value="N/A">N/A</option>
                </select>
              </div>

              <div className="flex items-end">
                {selectedProductSerial && warrantyStatus === 'Active' && (
                  <span className="text-[10px] text-emerald-600 font-bold bg-emerald-50 px-2.5 py-1.5 rounded-lg border border-emerald-200">{t('service.warranty_active_label')}</span>
                )}
                {selectedProductSerial && warrantyStatus === 'Expired' && (
                  <span className="text-[10px] text-rose-600 font-bold bg-rose-50 px-2.5 py-1.5 rounded-lg border border-rose-200">{t('service.warranty_expired_label')}</span>
                )}
              </div>

              <div className="sm:col-span-2 pt-3 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-xl text-xs font-semibold"
                >
                  {t('service.cancel')}
                </button>
                <button
                  id="btn-submit-new-ticket"
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold shadow-md"
                >
                  {t('service.raise_ticket')}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Toolbar Search box */}
        <div className="flex flex-col sm:flex-row gap-3 bg-white/80 backdrop-blur-md p-4 rounded-2xl border border-slate-200/80 text-left items-center shadow-xs transition-all duration-300" id="service-toolbar">
          <div className="flex items-center gap-2.5 flex-1 w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-xs">
            <Search className="w-4 h-4 text-slate-400" />
            <input
              id="service-search-input"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search service logs by complaint fault, ticket No, or technician name..."
              className="w-full bg-transparent text-slate-700 text-xs outline-none"
            />
          </div>
          {userRole === 'Admin' && (
            <div className="w-full sm:w-auto shrink-0">
              <select
                id="admin-ticket-assign-filter"
                value={adminAssignmentFilter}
                onChange={(e) => setAdminAssignmentFilter(e.target.value as any)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-700 outline-none cursor-pointer focus:bg-white focus:border-blue-500 transition-all"
              >
                <option value="all">All Tickets</option>
                <option value="assigned">Assigned Tickets</option>
                <option value="unassigned">Unassigned Tickets</option>
              </select>
            </div>
          )}
        </div>

        {/* TICKETS LIST BOARD */}
        <div className="space-y-4 max-h-[580px] overflow-y-auto pr-1 custom-scrollbar text-left" id="service-job-cards-list">
          {(() => {
            const renderTicketCard = (ticket: ServiceTicket) => {
              const client = customers.find(c => c.id === ticket.customerId);
              const tech = technicians.find(tc => tc.id === ticket.technicianId);

              const priorityColors: Record<string, string> = {
                Critical: 'border-l-4 border-rose-500 bg-rose-50/20 hover:bg-rose-50/45',
                High: 'border-l-4 border-amber-500 bg-amber-50/20 hover:bg-amber-50/45',
                Medium: 'border-l-4 border-indigo-500 bg-indigo-50/20 hover:bg-indigo-50/45',
                Low: 'border-l-4 border-slate-400 bg-slate-50/20 hover:bg-slate-50/45'
              };

              const priorityBadgeColors: Record<string, string> = {
                Critical: 'bg-rose-100 text-rose-800 border-rose-200/50',
                High: 'bg-amber-100 text-amber-800 border-amber-200/50',
                Medium: 'bg-indigo-100 text-indigo-800 border-indigo-200/50',
                Low: 'bg-slate-100 text-slate-700 border-slate-200/50'
              };

              const statusBadgeColors: Record<string, string> = {
                Open: 'bg-slate-100 text-slate-700 border-slate-200',
                Assigned: 'bg-blue-50 text-blue-750 border-blue-200/50',
                'In Progress': 'bg-amber-50 text-amber-750 border-amber-200/50',
                Completed: 'bg-emerald-50 text-emerald-800 border-emerald-200/50',
                Closed: 'bg-slate-200 text-slate-800 border-slate-300'
              };

              return (
                <div
                  key={ticket.id}
                  id={`service-ticket-card-${ticket.id}`}
                  onClick={(e) => {
                    e.stopPropagation(); // Prevent toggling the customer accordion when clicking the ticket
                    setSelectedTicketId(ticket.id);
                    setShowAddForm(false);
                  }}
                  className={`p-4 bg-white border rounded-xl transition-all duration-300 cursor-pointer shadow-xs relative flex flex-col sm:flex-row justify-between gap-4 items-start sm:items-center transform hover:-translate-y-0.5 hover:shadow-md ${
                    priorityColors[ticket.priority] || priorityColors.Medium
                  } ${
                    selectedTicket?.id === ticket.id 
                      ? 'border-indigo-600 ring-2 ring-indigo-550/15 bg-indigo-50/10' 
                      : 'border-slate-200'
                  }`}
                >
                  <div className="space-y-1.5 flex-1 w-full min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-black text-[10px] bg-slate-900/5 text-slate-650 px-2 py-0.5 rounded-lg border border-slate-950/5">{ticket.ticketNo}</span>
                      <span className={`text-[9px] uppercase font-black px-2 py-0.5 rounded-full border ${priorityBadgeColors[ticket.priority] || priorityBadgeColors.Medium}`}>
                        {ticket.priority}
                      </span>
                      <span className="text-[9px] bg-indigo-50/55 text-indigo-700 font-extrabold border border-indigo-100/70 px-2 py-0.5 rounded-full">
                        {ticket.type}
                      </span>
                      {ticket.productCategory && (
                        <span className="text-[9px] bg-slate-100 text-slate-700 font-extrabold border border-slate-200 px-2 py-0.5 rounded-full">
                          {ticket.productCategory}
                        </span>
                      )}
                    </div>

                    <h4 className="font-extrabold text-slate-900 text-xs line-clamp-1 pt-0.5">{ticket.subject}</h4>
                    
                    {(ticket.customerDescription || ticket.visitReport?.workDone) && (
                      <div className="text-[11px] text-slate-650 bg-slate-50 border-l-2 border-l-indigo-400 p-2.5 rounded-r-lg border border-y-slate-100 border-r-slate-100 font-medium leading-relaxed mt-2.5 shadow-3xs text-left">
                        <strong className="text-[8.5px] uppercase tracking-wider text-indigo-600 block font-black mb-1">Customer Fault Description</strong>
                        <p className="text-slate-600 font-medium leading-relaxed italic m-0">
                          "{cleanFaultDescription(ticket.customerDescription || ticket.visitReport?.workDone)}"
                        </p>
                      </div>
                    )}
                    
                    <div className="flex flex-wrap gap-3 text-[10px] text-slate-500 font-bold">
                      <span className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-indigo-500/80" /> {client?.company || 'Direct Client'}</span>
                      <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-indigo-500/80" /> Scheduled: {ticket.scheduledDate}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 w-full sm:w-auto justify-between sm:justify-end border-t sm:border-t-0 border-slate-100 pt-2.5 sm:pt-0">
                    <div className="text-left sm:text-right">
                      <div className="text-[9.5px] text-slate-450 font-bold uppercase tracking-wider">Assigned Tech</div>
                      <div className="text-[11px] font-black text-slate-800">{tech?.name || 'Unassigned'}</div>
                    </div>
                    <div className={`px-3 py-1 rounded-full text-[9.5px] font-black border uppercase tracking-wider ${statusBadgeColors[ticket.status] || ''}`}>
                      {ticket.status}
                    </div>
                  </div>
                </div>
              );
            };

            if (groupedServiceTickets.length === 0) {
              return (
                <div className="p-8 text-center bg-white rounded-xl border border-dashed border-slate-200 text-slate-400 text-xs font-semibold">
                  No service tickets found matching search query.
                </div>
              );
            }

            return groupedServiceTickets.map(({ customer, activeTickets, completedTickets }) => {
              const isExpanded = !!expandedCustomers[customer.id];
              const totalActive = activeTickets.length;
              const totalCompleted = completedTickets.length;

              return (
                <div 
                  key={customer.id} 
                  className={`rounded-2xl border transition-all duration-300 overflow-hidden text-left ${
                    isExpanded 
                      ? 'bg-slate-50/40 border-indigo-200/85 shadow-sm shadow-indigo-950/5' 
                      : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-xs'
                  }`}
                  id={`customer-group-card-${customer.id}`}
                >
                  {/* Customer Group Header Row */}
                  <div 
                    onClick={() => setExpandedCustomers(prev => ({ ...prev, [customer.id]: !prev[customer.id] }))}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between p-4 cursor-pointer select-none transition-all duration-300 gap-3 ${
                      isExpanded ? 'bg-indigo-50/15 border-b border-indigo-100/60' : 'bg-white'
                    }`}
                  >
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="bg-indigo-50 border border-indigo-100 rounded-lg px-2.5 py-0.5 flex items-center gap-1.5 shrink-0">
                          <User className="w-3.5 h-3.5 text-indigo-650" />
                          <h3 className="font-extrabold text-indigo-900 text-xs sm:text-sm tracking-tight">{customer.name}</h3>
                        </span>
                        {customer.phone && (
                          <span className="font-mono text-[10px] font-extrabold bg-slate-100 border border-slate-200 text-slate-650 px-2.5 py-0.5 rounded-lg flex items-center gap-1">
                            <Phone className="w-3 h-3 text-slate-450" />
                            {customer.phone}
                          </span>
                        )}
                      </div>
                      
                      <div className="flex items-center gap-1.5 pl-0.5">
                        <Briefcase className="w-3 h-3 text-slate-400" />
                        <span className="text-[10px] text-slate-550 font-bold uppercase tracking-wider">{customer.company || 'Individual Client'}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <div className="flex gap-2">
                        {totalActive > 0 && (
                          <span className="text-[9px] font-black uppercase tracking-wider bg-amber-50 text-amber-705 border border-amber-250/80 px-2.5 py-1 rounded-full shadow-xs">
                            {totalActive} Active
                          </span>
                        )}
                        {totalCompleted > 0 && (
                          <span className="text-[9px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-705 border border-emerald-250/80 px-2.5 py-1 rounded-full shadow-xs">
                            {totalCompleted} Done
                          </span>
                        )}
                      </div>
                      <div className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-all duration-300">
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4 text-slate-550 transition-transform shrink-0 duration-300" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-slate-550 shrink-0" />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Nested Tickets List */}
                  {isExpanded && (
                    <div className="p-3 space-y-3 bg-slate-50/50">
                      {/* Active Sub-section */}
                      {activeTickets.length > 0 && (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between px-1">
                            <span className="text-[9px] uppercase tracking-wider font-extrabold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded">
                              Active Services ({activeTickets.length})
                            </span>
                            <span className="w-full border-t border-dashed border-slate-200 ml-3 shrink"></span>
                          </div>
                          {activeTickets.map(ticket => renderTicketCard(ticket))}
                        </div>
                      )}

                      {/* Completed Sub-section */}
                      {completedTickets.length > 0 && (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between px-1">
                            <span className="text-[9px] uppercase tracking-wider font-extrabold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                              Completed Services ({completedTickets.length})
                            </span>
                            <span className="w-full border-t border-dashed border-slate-200 ml-3 shrink"></span>
                          </div>
                          {completedTickets.map(ticket => renderTicketCard(ticket))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            });
          })()}
        </div>

      </div>

      {/* Details & Live Sign-off Sign Panel - 1 col */}
      <div className="bg-slate-950 text-slate-100 p-6 rounded-2xl border border-indigo-950/70 shadow-2xl flex flex-col justify-between relative transition-all duration-300" id="service-detail-panel">
        {selectedTicket ? (
          <div className="space-y-5 text-left" id="active-ticket-detail-view">
            
            {/* Header info */}
            <div className="border-b border-slate-850 pb-4 flex justify-between items-start">
              <div className="space-y-1.5 flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[9px] text-indigo-300 font-mono font-black bg-indigo-500/10 border border-indigo-500/20 px-2 py-0.5 rounded-md uppercase tracking-wider">{selectedTicket.ticketNo}</span>
                  <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider bg-slate-900 px-2 py-0.5 rounded-md border border-slate-800">{selectedTicket.type}</span>
                </div>
                <h3 className="text-sm font-extrabold text-white tracking-tight">{selectedTicket.subject}</h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {onDeleteTicket && (
                  <button
                    id="btn-delete-ticket"
                    onClick={() => {
                      if (window.confirm(`Are you sure you want to permanently delete ticket ${selectedTicket.ticketNo}?`)) {
                        onDeleteTicket(selectedTicket.id);
                        setSelectedTicketId(null);
                      }
                    }}
                    className="p-1.5 rounded-lg hover:bg-rose-500/10 text-rose-400 hover:text-rose-350 transition-colors cursor-pointer"
                    title="Delete Ticket"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button 
                  id="btn-close-ticket-detail"
                  onClick={() => setSelectedTicketId(null)} 
                  className="text-slate-400 hover:text-white text-lg leading-none p-1 rounded hover:bg-slate-800"
                >
                  &times;
                </button>
              </div>
            </div>

            {/* Customer Fault Description & Complaint Photos */}
            {(selectedTicket.customerDescription || (selectedTicket.complaintPhotos && selectedTicket.complaintPhotos.length > 0)) && (
              <div className="bg-slate-950/50 p-4 rounded-xl border border-indigo-950/80 space-y-3.5 text-left">
                <span className="block text-[8.5px] uppercase tracking-wider text-indigo-400 font-black tracking-widest flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
                  Customer Fault Report
                </span>
                {selectedTicket.customerDescription && (
                  <p className="text-xs text-slate-300 leading-relaxed font-medium bg-slate-900/60 p-2.5 rounded-lg border border-slate-800/40">
                    {cleanFaultDescription(selectedTicket.customerDescription)}
                  </p>
                )}
                {selectedTicket.complaintPhotos && selectedTicket.complaintPhotos.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="block text-[8.5px] font-bold text-slate-500">Uploaded Media Attachments:</span>
                    <div className="flex flex-wrap gap-2">
                      {selectedTicket.complaintPhotos.map((p, idx) => (
                        <div key={idx} className="relative group w-16 h-16 rounded-lg overflow-hidden border border-slate-800">
                          <img 
                            src={p} 
                            alt={`Complaint attachment ${idx + 1}`} 
                            className="w-full h-full object-cover cursor-pointer hover:scale-110 transition-transform"
                            onClick={() => setLightboxImage(p)}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* General parameters */}
            <div className="grid grid-cols-2 gap-4 text-[11px] text-slate-400 bg-slate-950/30 p-4 rounded-xl border border-slate-900">
              <div>
                <span className="block text-[8px] text-slate-500 uppercase font-black tracking-widest mb-0.5">Warranty Contract</span>
                {(() => {
                  const detected = getDetectedUnitDetails(selectedTicket.serialNumber);
                  let displayStatus = selectedTicket.warrantyStatus;
                  if (detected) {
                    const inv = (invoices || []).find(i => i.items?.some(item => 
                      item.soldSerials?.some(s => s && selectedTicket.serialNumber && String(s).toLowerCase() === String(selectedTicket.serialNumber).toLowerCase())
                    ));
                    const dynamicWarranty = calculateDynamicWarranty(
                      inv?.date || detected.unit.warrantyExpiry,
                      detected.product.warranty,
                      detected.unit.warrantyExpiry
                    );
                    displayStatus = dynamicWarranty.status;
                  }
                  return (
                    <span className={`inline-block px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                      displayStatus === 'Active' 
                        ? 'bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 shadow-xs' 
                        : 'bg-rose-500/10 border border-rose-500/25 text-rose-400 shadow-xs'
                    }`}>
                      {displayStatus}
                    </span>
                  );
                })()}
              </div>
              <div>
                <span className="block text-[8px] text-slate-500 uppercase font-black tracking-widest mb-0.5">Direct Customer</span>
                <span className="font-extrabold text-slate-100">{customers.find(c => c.id === selectedTicket.customerId)?.name || 'Direct Walk-in'}</span>
              </div>
            </div>

            {/* Serial Number & Detected Unit details */}
            <div className="space-y-2 border-t border-slate-800/60 pt-3 text-left">
              <div className="flex justify-between items-center text-[11px]">
                <span className="text-slate-400 font-semibold uppercase tracking-wider text-[9px]">Product Serialization Identifier</span>
                <span className="bg-slate-950 font-mono text-indigo-400 px-2 py-0.5 rounded font-bold">
                  {selectedTicket.serialNumber || 'Not Recorded'}
                </span>
              </div>

              {/* Detector Engine */}
              {(() => {
                const detected = getDetectedUnitDetails(selectedTicket.serialNumber);
                if (detected) {
                  const client = customers.find(c => c.id === selectedTicket.customerId);
                  return (
                    <div className="bg-slate-950/80 p-3 rounded-xl border border-indigo-900/40 text-[11px] space-y-1.5" id="detected-unit-details">
                      <div className="flex justify-between items-center border-b border-slate-800/60 pb-1.5">
                        <span className="text-indigo-400 font-bold uppercase text-[9px] tracking-wider flex items-center gap-1">
                          <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
                          Direct Product Detected
                        </span>
                        <span className="font-semibold text-slate-400 text-[10px]">{detected.product.category}</span>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-1.5 text-slate-300">
                        <div>
                          <span className="text-slate-500 block text-[8px] uppercase font-bold">Model / Name</span>
                          <span className="font-bold text-white leading-tight block">{detected.product.name}</span>
                        </div>
                        <div>
                          <span className="text-slate-500 block text-[8px] uppercase font-bold">SKU / Code</span>
                          <span className="font-mono text-slate-200 block">{detected.product.sku}</span>
                        </div>
                        <div>
                          <span className="text-slate-500 block text-[8px] uppercase font-bold">Product ID (PID)</span>
                          <span className="font-mono text-slate-200 block font-bold">{detected.unit.id || 'N/A'}</span>
                        </div>
                        {detected.unit.mfgNumber && detected.product.category?.toLowerCase() !== 'elcb' && (
                          <div className="col-span-2">
                            <span className="text-slate-500 block text-[8px] uppercase font-bold">Manufacturing Number (Mfg No)</span>
                            <span className="font-mono font-extrabold text-indigo-300 block">{detected.unit.mfgNumber}</span>
                          </div>
                        )}
                        <div>
                          <span className="text-slate-500 block text-[8px] uppercase font-bold">Current Warranty Status</span>
                          {(() => {
                            const inv = invoices.find(i => i.items?.some(item => 
                              item.soldSerials?.some(s => s && selectedTicket.serialNumber && String(s).toLowerCase() === String(selectedTicket.serialNumber).toLowerCase())
                            ));
                            const dynamicWarranty = calculateDynamicWarranty(
                              inv?.date || detected.unit.warrantyExpiry,
                              detected.product.warranty,
                              detected.unit.warrantyExpiry
                            );
                            const isWarrantyActive = dynamicWarranty.status === 'Active';
                            return (
                              <span className={`font-semibold block ${isWarrantyActive ? 'text-emerald-400' : 'text-rose-450'}`}>
                                {dynamicWarranty.status}
                              </span>
                            );
                          })()}
                        </div>
                        <div>
                          <span className="text-slate-500 block text-[8px] uppercase font-bold">ERP Registered Status</span>
                          <span className={`font-bold block ${detected.unit.status === 'Sold' ? 'text-indigo-300' : 'text-rose-400 font-extrabold'}`}>
                            {detected.unit.status || 'Sold'} {detected.unit.status !== 'Sold' && '⚠️ (In Stock / Inventory)'}
                          </span>
                        </div>
                      </div>

                      {client && (
                        <div className="pt-1.5 border-t border-slate-800/60 text-slate-300">
                          <span className="text-slate-500 block text-[8px] uppercase font-bold">Registered Buyer / Sales Record</span>
                          <span className="font-bold text-white block">{client.name}</span>
                          <span className="text-slate-400 text-[10px] block leading-normal">{client.company}</span>
                          <span className="text-slate-500 text-[10px] block font-medium mt-0.5">{client.address} | Tel: {client.phone}</span>
                        </div>
                      )}
                    </div>
                  );
                } else if (selectedTicket.serialNumber) {
                  return (
                    <div className="bg-slate-950 p-2.5 rounded-xl border border-rose-950/60 text-[10px] text-rose-400 leading-normal">
                      ⚠️ Warning: Serial number '{selectedTicket.serialNumber}' does not match any registered product or battery manufactured units in the ERP Sales Database!
                    </div>
                  );
                }
                return null;
              })()}
            </div>

            {/* Auto-Detected Customer Sales Records */}
            {ticketInvoices && ticketInvoices.length > 0 && (
              <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 space-y-2.5 text-left" id="ticket-sales-history">
                {(() => {
                  const tSerial = selectedTicket.serialNumber ? String(selectedTicket.serialNumber).trim().toLowerCase() : "";

                  // Helper function to check if an invoice item matches the selected ticket's serial number
                  const checkIfItemMatchesSerial = (item: any) => {
                    if (!tSerial) return false;
                    const matchedProd = products.find(p => p.id === item.productId) ||
                      products.find(p => p.sku && String(item.description || '').toLowerCase().includes(String(p.sku).toLowerCase())) ||
                      products.find(p => p.name && String(item.description || '').toLowerCase().includes(String(p.name).toLowerCase()));

                    const isDirectSerialMatch = item.soldSerials?.some((s: any) => s && String(s).toLowerCase() === tSerial);
                    if (isDirectSerialMatch) return true;

                    const isUnitDetailMatch = item.soldSerials?.some((s: any) => {
                      const unitDetails = matchedProd?.serialNumbers?.find(u => u.serialNumber === String(s) || u.mfgNumber === String(s) || u.id === String(s));
                      if (!unitDetails) return false;
                      return (unitDetails.serialNumber && String(unitDetails.serialNumber).toLowerCase() === tSerial) || 
                             (unitDetails.mfgNumber && String(unitDetails.mfgNumber).toLowerCase() === tSerial) || 
                             (unitDetails.id && String(unitDetails.id).toLowerCase() === tSerial);
                    });
                    if (isUnitDetailMatch) return true;

                    if (String(item.description || '').toLowerCase().includes(tSerial)) return true;

                    return false;
                  };

                  // Map all invoices, keeping ONLY the product that has a complaint on it
                  const processedInvoices = ticketInvoices.map(inv => {
                    let displayedItems = inv.items || [];
                    if (tSerial) {
                      displayedItems = displayedItems.filter(item => checkIfItemMatchesSerial(item));
                    }
                    return { ...inv, displayedItems };
                  }).filter(inv => inv.displayedItems.length > 0);

                  const filteredInvoices = processedInvoices;

                  if (filteredInvoices.length === 0) {
                    return (
                      <>
                        <span className="block text-[9px] text-indigo-400 font-bold uppercase tracking-wider">
                          Auto-Detected Buyer Sales History (0)
                        </span>
                        <div className="text-slate-500 text-xs py-3 text-center bg-slate-900/40 rounded-lg border border-dashed border-slate-800">
                          No matching invoice item found in the customer's sales ledger for serial: "{selectedTicket.serialNumber}"
                        </div>
                      </>
                    );
                  }

                  return (
                    <>
                      <span className="block text-[9px] text-indigo-400 font-bold uppercase tracking-wider">
                        Auto-Detected Buyer Sales History ({filteredInvoices.length})
                      </span>
                      <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                        {filteredInvoices.map(inv => {
                          const tSerial = selectedTicket.serialNumber ? String(selectedTicket.serialNumber).trim().toLowerCase() : "";
                          // Auto expand if there is a filtered match
                          const isExpanded = expandedInvoices[inv.id] !== undefined ? !!expandedInvoices[inv.id] : true;

                          return (
                            <div key={inv.id} className="bg-slate-900 rounded-lg border border-slate-800 overflow-hidden text-[11px]">
                              <div 
                                onClick={() => setExpandedInvoices(prev => ({ ...prev, [inv.id]: !isExpanded }))}
                                className="p-2 flex justify-between items-center cursor-pointer hover:bg-slate-800/40 transition-colors"
                              >
                                <div>
                                  <span className="font-mono font-bold text-indigo-400">{inv.invoiceNumber}</span>
                                  <span className="text-slate-500 text-[10px] ml-1.5">{inv.date}</span>
                                </div>
                                <div className="flex items-center gap-1.5 text-[10px]">
                                  <span className="text-slate-300 font-bold">₹{inv.totalAmount.toLocaleString('en-IN')}</span>
                                  <span className="text-slate-500">{isExpanded ? '▲' : '▼'}</span>
                                </div>
                              </div>

                              {isExpanded && (
                                <div className="p-2 border-t border-slate-800 bg-slate-950/40 space-y-2">
                                  {inv.displayedItems.map((item, idx) => {
                                    const matchedProd = products.find(p => p.id === item.productId) ||
                                      products.find(p => p.sku && String(item.description || '').toLowerCase().includes(String(p.sku).toLowerCase())) ||
                                      products.find(p => p.name && String(item.description || '').toLowerCase().includes(String(p.name).toLowerCase()));

                                    return (
                                      <div key={idx} className="border-b border-slate-800/60 pb-1.5 last:border-0 last:pb-0 text-slate-300 space-y-1.5">
                                        <div className="flex justify-between font-bold text-slate-200">
                                          <span>{item.description}</span>
                                          <span>Qty: {item.quantity}</span>
                                        </div>

                                        {/* Detailed Product specifications from ERP Products database */}
                                        {matchedProd && (
                                          <div className="bg-slate-950/60 p-2 rounded-lg border border-slate-800 text-[10px] space-y-1 text-slate-400">
                                            <div className="flex flex-wrap items-center justify-between gap-1 border-b border-slate-850 pb-0.5">
                                              <span className="font-extrabold text-slate-500 uppercase text-[8px] tracking-wide">Product Specifications</span>
                                              <span className="font-mono text-indigo-400 font-bold bg-indigo-950/40 px-1 py-0.2 rounded text-[9px]">
                                                {matchedProd.sku}
                                              </span>
                                            </div>
                                            <div className="grid grid-cols-2 gap-x-2 gap-y-0.5">
                                              {matchedProd.brand && (
                                                <div>
                                                  <span className="text-[8px] text-slate-500 font-bold block">Brand:</span>
                                                  <span className="text-slate-300">{matchedProd.brand}</span>
                                                </div>
                                              )}
                                              {matchedProd.category && (
                                                <div>
                                                  <span className="text-[8px] text-slate-500 font-bold block">Category:</span>
                                                  <span className="text-slate-300">{matchedProd.category}</span>
                                                </div>
                                              )}
                                              {matchedProd.model && (
                                                <div>
                                                  <span className="text-[8px] text-slate-500 font-bold block">{matchedProd.category === 'LED' ? 'Watts:' : 'Model:'}</span>
                                                  <span className="text-slate-300">{matchedProd.model}</span>
                                                </div>
                                              )}
                                              {matchedProd.warranty && (
                                                <div>
                                                  <span className="text-[8px] text-slate-500 font-bold block">Warranty:</span>
                                                  <span className="text-emerald-400 font-semibold">{matchedProd.warranty}</span>
                                                </div>
                                              )}
                                              {(matchedProd.ampCapacity || matchedProd.batteryAh || matchedProd.upsKva) && (
                                                <div>
                                                  <span className="text-[8px] text-slate-500 font-bold block">Capacity:</span>
                                                  <span className="text-slate-300">
                                                    {matchedProd.ampCapacity || matchedProd.batteryAh || matchedProd.upsKva}
                                                  </span>
                                                </div>
                                              )}
                                              {(matchedProd.inputVoltage || matchedProd.outputVoltage || matchedProd.batteryVolt || matchedProd.inverterType || matchedProd.upsPhase) && (
                                                <div className="col-span-2">
                                                  <span className="text-[8px] text-slate-500 font-bold block">Specs & Volts:</span>
                                                  <span className="text-slate-300 leading-tight block">
                                                    {[
                                                      matchedProd.inverterType,
                                                      matchedProd.upsPhase ? `Phase: ${matchedProd.upsPhase}` : null,
                                                      matchedProd.inputVoltage ? `Input: ${matchedProd.inputVoltage}` : null,
                                                      matchedProd.outputVoltage ? `Output: ${matchedProd.outputVoltage}` : null,
                                                      matchedProd.batteryVolt ? `Voltage: ${matchedProd.batteryVolt}` : null
                                                    ].filter(Boolean).join(' | ')}
                                                  </span>
                                                </div>
                                              )}
                                            </div>
                                          </div>
                                        )}

                                        {item.soldSerials && item.soldSerials.length > 0 && (
                                          <div className="bg-slate-950 p-2 rounded-lg border border-slate-800/60 mt-1.5 space-y-1">
                                            <div className="text-[8px] text-indigo-400 font-bold uppercase tracking-wider">{t('service.sold_serials')}</div>
                                            <div className="flex flex-wrap gap-1.5">
                                              {[...item.soldSerials]
                                                .filter(s => {
                                                  if (!tSerial) return true;
                                                  const matchesDirect = String(s).toLowerCase() === tSerial;
                                                  const unitDetails = matchedProd?.serialNumbers?.find(u => u.serialNumber === s || u.mfgNumber === s || u.id === s);
                                                  const matchesUnit = (unitDetails?.serialNumber && String(unitDetails.serialNumber).toLowerCase() === tSerial) || 
                                                                      (unitDetails?.mfgNumber && String(unitDetails.mfgNumber).toLowerCase() === tSerial) || 
                                                                      (unitDetails?.id && String(unitDetails.id).toLowerCase() === tSerial);
                                                  return matchesDirect || matchesUnit;
                                                })
                                                .map((s, sIdx) => {
                                                  const unitDetails = matchedProd?.serialNumbers?.find(u => u.serialNumber === s || u.mfgNumber === s || u.id === s);
                                                  const warrantyInfo = calculateDynamicWarranty(inv.date, matchedProd?.warranty, unitDetails?.warrantyExpiry);
                                                  const isWarrantyActive = warrantyInfo.status === 'Active';
                                                  const isMatchedS = tSerial && (String(s).toLowerCase() === tSerial || 
                                                    (unitDetails?.serialNumber && String(unitDetails.serialNumber).toLowerCase() === tSerial) || 
                                                    (unitDetails?.mfgNumber && String(unitDetails.mfgNumber).toLowerCase() === tSerial) || 
                                                    (unitDetails?.id && String(unitDetails.id).toLowerCase() === tSerial));

                                                  return (
                                                    <div key={sIdx} className={`inline-flex flex-col gap-1 p-1.5 rounded text-left border ${isMatchedS ? 'bg-indigo-950/80 border-indigo-500 ring-1 ring-indigo-500/30' : 'bg-slate-900 border-slate-800'}`}>
                                                      <span className="text-[9.5px] font-mono text-indigo-300 font-bold flex items-center gap-1.5">
                                                        S/N: {s}
                                                        {isMatchedS && (
                                                          <span className="bg-indigo-500 text-white font-extrabold text-[7.5px] px-1 rounded animate-pulse">
                                                            {t('service.complaint_unit')}
                                                          </span>
                                                        )}
                                                      </span>
                                                      {unitDetails?.mfgNumber && String(matchedProd?.category || '').toLowerCase() !== 'elcb' && (
                                                        <span className="text-[8.5px] text-slate-300 font-semibold font-mono">
                                                          Mfg No: {unitDetails.mfgNumber}
                                                        </span>
                                                      )}
                                                      <div className="flex items-center gap-1 mt-0.5">
                                                        <span className={`w-1.5 h-1.5 rounded-full ${isWarrantyActive ? 'bg-emerald-500 animate-pulse' : 'bg-rose-400'}`} />
                                                        <span className={`text-[8px] font-bold ${isWarrantyActive ? 'text-emerald-400' : 'text-rose-400'}`}>
                                                          {warrantyInfo.text}
                                                        </span>
                                                      </div>
                                                    </div>
                                                  );
                                                })}
                                            </div>
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </>
                  );
                })()}
              </div>
            )}

            {/* Admin Assignment Section */}
            {userRole === 'Admin' && (
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800/60 space-y-1.5 text-left">
                <span className="block text-[9px] text-indigo-400 font-bold uppercase tracking-wider">{t('service.admin_dispatch')}</span>
                <select
                  value={selectedTicket.technicianId || ''}
                  onChange={(e) => onAssignTechnician(selectedTicket.id, e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-white text-xs outline-none focus:border-indigo-500 cursor-pointer"
                >
                  <option value="">{t('service.select_engineer')}</option>
                  {technicians.map(t => (
                    <option key={t.id} value={t.id}>{t.name} ({t.department})</option>
                  ))}
                </select>
              </div>
            )}

            {/* Change Incident Priority - Admin Only */}
            {userRole === 'Admin' && (
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800/60 space-y-1.5 text-left" id="incident-priority-panel">
                <span className="block text-[9px] text-indigo-400 font-bold uppercase tracking-wider">{t('service.change_priority')}</span>
                <select
                  id="select-ticket-priority-shifter"
                  value={selectedTicket.priority}
                  onChange={(e) => onUpdateTicketPriority && onUpdateTicketPriority(selectedTicket.id, e.target.value as any)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-white text-xs outline-none focus:border-indigo-500 cursor-pointer"
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Critical">Critical</option>
                </select>
              </div>
            )}

            {/* Change Operational Status - Always visible so engineers/operators can shift ticket states at any time */}
            <div className="bg-slate-950 p-3 rounded-xl border border-slate-800/60 space-y-1.5 text-left" id="operational-status-panel">
              <span className="block text-[9px] text-indigo-400 font-bold uppercase tracking-wider">
                {userRole === 'Service Engineer' ? t('service.my_work_status') : t('service.change_status')}
              </span>
               <select
                id="select-ticket-status-shifter"
                value={
                  userRole === 'Service Engineer'
                    ? (selectedTicket.status === 'Completed' ? 'Completed' : (selectedTicket.status === 'In Progress' ? 'Working' : 'Pending'))
                    : selectedTicket.status
                }
                onChange={(e) => {
                  const val = e.target.value;
                  if (userRole === 'Service Engineer') {
                    const mappedStatus = val === 'Completed' ? 'Completed' : (val === 'Working' ? 'In Progress' : 'Assigned');
                    onUpdateTicketStatus(selectedTicket.id, mappedStatus);
                  } else {
                    onUpdateTicketStatus(selectedTicket.id, val as any);
                  }
                }}
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-white text-xs outline-none focus:border-indigo-500 cursor-pointer"
              >
                {userRole === 'Service Engineer' ? (
                  <>
                    <option value="Pending">Pending</option>
                    <option value="Working">Working</option>
                    <option value="Completed">Completed</option>
                  </>
                ) : (
                  <>
                    <option value="Open">Open</option>
                    <option value="Assigned">Assigned</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                  </>
                )}
              </select>
            </div>

            {/* Signoff details depending on status */}
            {selectedTicket.status === 'Completed' ? (
              <div className="space-y-3 bg-slate-950 p-4 rounded-xl border border-slate-800 text-xs text-left" id="completed-ticket-summary">
                <div className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {t('service.signoff_completed')}
                </div>
                <div>
                  <span className="block text-[8px] uppercase tracking-wider text-slate-500 font-bold">{t('service.problem_details_label')}</span>
                  <p className="text-slate-200 leading-relaxed mt-0.5">{selectedTicket.problemFound || selectedTicket.visitReport?.workDone || t('service.no_details')}</p>
                </div>
                {selectedTicket.type === 'On Field Service' && selectedTicket.visitReport?.customerName && (
                  <div>
                    <span className="block text-[8px] uppercase tracking-wider text-slate-500 font-bold">{t('service.signatory_rep')}</span>
                    <p className="font-bold text-slate-200">{selectedTicket.visitReport?.customerName}</p>
                  </div>
                )}
                {selectedTicket.visitReport?.sitePhotos && selectedTicket.visitReport?.sitePhotos?.length > 0 && (
                  <div>
                    <span className="block text-[8px] uppercase tracking-wider text-slate-500 font-bold">{t('service.site_photos')}</span>
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {selectedTicket.visitReport?.sitePhotos?.map((img, iIdx) => (
                        <img 
                          key={iIdx}
                          src={img} 
                          alt={`Site Visit ${iIdx + 1}`} 
                          className="w-12 h-12 rounded object-cover border border-slate-800 cursor-pointer hover:scale-110 transition-transform"
                          onClick={() => setLightboxImage(img)}
                        />
                      ))}
                    </div>
                  </div>
                )}
                {selectedTicket.visitReport?.serviceCharges !== undefined && selectedTicket.visitReport?.serviceCharges > 0 && (
                  <div>
                    <span className="block text-[8px] uppercase tracking-wider text-slate-500 font-bold">{t('service.charges_out_of_warranty')}</span>
                    <p className="text-amber-400 font-extrabold text-[11px] mt-0.5">₹{selectedTicket.visitReport?.serviceCharges?.toLocaleString('en-IN')}</p>
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handleReportSubmit} className="space-y-4" id="service-visit-signoff-form">
                <div className="border-t border-slate-800 pt-3">
                  <span className="text-[10px] text-indigo-400 font-bold uppercase tracking-wider block mb-2">{t('service.portal_title')}</span>
                </div>

                {/* Problem Found field */}
                <div className="space-y-1 text-left">
                  <label className="text-[9.5px] text-slate-400 font-bold uppercase tracking-wider pl-0.5">{t('service.problem_details')}</label>
                  <textarea
                    id="textarea-problemfound"
                    required
                    rows={3}
                    value={problemFoundState}
                    onChange={(e) => setProblemFoundState(e.target.value)}
                    placeholder={t('service.problem_placeholder')}
                    className="w-full bg-slate-900/50 border border-slate-800 rounded-xl p-3 text-white text-xs outline-none focus:border-indigo-500 focus:bg-slate-900/80 focus:ring-1 focus:ring-indigo-550/20 transition-all placeholder:text-slate-650 font-sans"
                  />
                </div>

                {/* Client signatory name - only for On Field Service */}
                {selectedTicket.type === 'On Field Service' && (
                  <div className="space-y-1 text-left animate-in slide-in-from-top-2">
                    <label className="text-[9.5px] text-slate-400 font-bold uppercase tracking-wider pl-0.5">{t('service.client_rep')}</label>
                    <input
                      id="input-signer-name"
                      type="text"
                      required
                      value={signerName}
                      onChange={(e) => setSignerName(e.target.value)}
                      placeholder="Sanjay Singhal"
                      className="w-full bg-slate-900/50 border border-slate-800 rounded-xl px-3 py-2.5 text-white text-xs outline-none focus:border-indigo-500 focus:bg-slate-900/80 focus:ring-1 focus:ring-indigo-550/20 transition-all placeholder:text-slate-600 font-sans"
                    />
                  </div>
                )}

                {/* Site Photos Upload - required if On Field Service */}
                {selectedTicket.type === 'On Field Service' && (
                  <div className="space-y-1.5 text-left animate-in slide-in-from-top-2">
                    <label className="text-[10px] text-slate-400 font-semibold flex items-center gap-1.5">
                      <Camera className="w-3.5 h-3.5 text-indigo-400" /> {t('service.upload_photos')}
                    </label>
                    <input 
                      type="file"
                      ref={fileInputRef}
                      className="hidden"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const reader = new FileReader();
                          reader.onload = async (event) => {
                            if (event.target?.result) {
                              const compressed = await compressImage(event.target.result as string);
                              setSitePhotos(prev => [...prev, compressed]);
                            }
                          };
                          reader.readAsDataURL(file);
                        }
                      }}
                    />
                    <div className="flex flex-wrap gap-2 items-center">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="w-12 h-12 bg-slate-950 border border-slate-800 hover:border-indigo-500 rounded flex items-center justify-center text-slate-400 hover:text-white transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                      {sitePhotos.map((img, idx) => (
                        <div key={idx} className="relative w-12 h-12 rounded overflow-hidden border border-slate-800 group">
                          <img src={img} alt="Site preview" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => setSitePhotos(prev => prev.filter((_, i) => i !== idx))}
                            className="absolute top-0 right-0 bg-slate-900/80 text-white rounded-bl w-4 h-4 flex items-center justify-center text-[8px] hover:bg-rose-600 transition-colors"
                          >
                            &times;
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Service Charges - only if warranty is Expired */}
                {(() => {
                  const detected = getDetectedUnitDetails(selectedTicket.serialNumber);
                  let isExpired = selectedTicket.warrantyStatus === 'Expired';
                  if (detected) {
                    const inv = (invoices || []).find(i => i.items?.some(item => 
                      item.soldSerials?.some(s => s && selectedTicket.serialNumber && String(s).toLowerCase() === String(selectedTicket.serialNumber).toLowerCase())
                    ));
                    const dynamicWarranty = calculateDynamicWarranty(
                      inv?.date || detected.unit.warrantyExpiry,
                      detected.product.warranty,
                      detected.unit.warrantyExpiry
                    );
                    isExpired = dynamicWarranty.status === 'Expired';
                  }
                  return isExpired;
                })() && (
                  <div className="space-y-1 text-left animate-in slide-in-from-top-2">
                    <label className="text-[10px] text-slate-400 font-semibold block">{t('service.charges_warranty_label')}</label>
                    <div className="relative">
                      <span className="absolute left-2.5 top-2 text-slate-500 text-xs font-bold font-mono">₹</span>
                      <input
                        type="number"
                        required
                        min={0}
                        value={serviceCharges}
                        onChange={(e) => setServiceCharges(Number(e.target.value))}
                        placeholder="E.g. 500"
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-6 pr-2.5 py-1.5 text-white text-xs outline-none focus:border-indigo-500 font-mono"
                      />
                    </div>
                  </div>
                )}

                <button
                  id="btn-complete-visit-report"
                  type="submit"
                  className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-600 to-teal-650 hover:from-emerald-550 hover:to-teal-600 text-white font-bold py-2.5 px-4 rounded-xl text-xs transition-all duration-300 shadow-md shadow-emerald-950/20 active:scale-95 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{t('service.submit_signoff')}</span>
                </button>
              </form>
            )}

          </div>
        ) : (
          <div className="p-12 text-center text-slate-500 flex flex-col items-center justify-center gap-3" id="blank-ticket-detail-view">
            <Wrench className="w-8 h-8 text-slate-700 animate-pulse" />
            <div className="text-xs">{t('service.select_ticket_hint')}</div>
          </div>
        )}
      </div>

      {/* Image Lightbox Modal */}
      {lightboxImage && (
        <div 
          className="fixed inset-0 z-[9999] bg-black/90 flex items-center justify-center p-4 cursor-zoom-out select-none animate-in fade-in duration-200"
          onClick={() => setLightboxImage(null)}
        >
          <div className="relative max-w-4xl max-h-[85vh] overflow-hidden rounded-xl border border-slate-800 bg-slate-900/50 shadow-2xl">
            <img 
              src={lightboxImage} 
              alt="Enlarged attachment" 
              className="max-w-full max-h-[80vh] object-contain block mx-auto"
            />
            <button 
              onClick={() => setLightboxImage(null)}
              className="absolute top-2 right-2 p-1.5 rounded-full bg-slate-950/80 hover:bg-slate-900 text-slate-400 hover:text-white border border-slate-800 transition-all cursor-pointer font-extrabold text-lg leading-none"
            >
              &times;
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
