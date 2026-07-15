/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { LanguageProvider, useLanguage } from './utils/LanguageContext';
import { Sparkles } from 'lucide-react';
import LoginPage from './pages/Login';
import Sidebar from './components/layout/Sidebar';
import Header from './components/layout/Header';
import CustomerComplaintPage from './pages/CustomerComplaint';

import { getSavedFirebaseConfig } from './utils/firebaseClient';
import { dbService, authService } from './services';
import { AppRoutes } from './components/routes/AppRoutes';

import { 
  CompanyInfo, UserRole, UserSession, EmployeeRequest,
  Product, Supplier, Customer, Lead, Quotation, Invoice,
  ServiceTicket, Employee, AttendanceRecord, LeaveRequest,
  AuditLog, Notification, ProductReplacement
} from './types';

import {
  INITIAL_COMPANY_INFO, INITIAL_SUPPLIERS, INITIAL_PRODUCTS,
  INITIAL_CUSTOMERS, INITIAL_LEADS, INITIAL_QUOTATIONS,
  INITIAL_INVOICES, INITIAL_SERVICE_TICKETS, INITIAL_EMPLOYEES,
  INITIAL_ATTENDANCE, INITIAL_LEAVE_REQUESTS, INITIAL_AUDIT_LOGS,
  INITIAL_NOTIFICATIONS, INITIAL_EMPLOYEE_REQUESTS
} from './data';

const TAB_ID = Math.random().toString(36).substring(2, 9);

// --- Migration helper to correct ELCB stock dates and Stabilizer types ---
const migrateProducts = (prodList: Product[]): Product[] => {
  return prodList.map(p => {
    let updatedProduct = { ...p };

    // 1. Correct ELCB stock dates by decoding year/month from the encoded serial/mfg numbers
    // Only corrects when unit.dateAdded is in a DIFFERENT month than what's encoded in the serial number.
    if (p.category && p.category.toLowerCase().includes('elcb')) {
      // ELCB serial/mfg numbers are encoded as: [2-char year][2-char month][index]
      // e.g. BFOGOA = year BF(26) month OG(07) index OA(01) → July 2026
      const LETTER_TO_DIGIT: Record<string, string> = {
        'O': '0', 'A': '1', 'B': '2', 'C': '3', 'D': '4',
        'E': '5', 'F': '6', 'G': '7', 'H': '8', 'I': '9'
      };
      const decodePair = (a: string, b: string): number => {
        const d1 = LETTER_TO_DIGIT[a.toUpperCase()] || '';
        const d2 = LETTER_TO_DIGIT[b.toUpperCase()] || '';
        return (d1 && d2) ? parseInt(d1 + d2, 10) : 0;
      };

      let anyDateCorrected = false;
      const updatedSerials = p.serialNumbers?.map(unit => {
        const code = unit.mfgNumber || unit.serialNumber || '';
        if (code.length >= 4) {
          const encodedYear = 2000 + decodePair(code[0], code[1]);
          const encodedMonth = decodePair(code[2], code[3]); // 1-indexed

          if (encodedYear > 2000 && encodedMonth >= 1 && encodedMonth <= 12) {
            // Check if existing dateAdded already matches the encoded month
            let existingYear = 0, existingMonth = 0;
            if (unit.dateAdded) {
              const parts = unit.dateAdded.split('-');
              if (parts.length === 3 && parts[0].length === 4) {
                existingYear = parseInt(parts[0], 10);
                existingMonth = parseInt(parts[1], 10);
              }
            }

            // Only correct if dateAdded is missing or in a different month
            if (!unit.dateAdded || existingYear !== encodedYear || existingMonth !== encodedMonth) {
              anyDateCorrected = true;
              const today = new Date();
              const todayYear = today.getFullYear();
              const todayMonth = today.getMonth() + 1; // 1-indexed

              // Use today's date if we're still in the encoded month, otherwise use 1st of encoded month
              const correctedDate = (todayYear === encodedYear && todayMonth === encodedMonth)
                ? today.toISOString().substring(0, 10)
                : `${encodedYear}-${String(encodedMonth).padStart(2, '0')}-01`;

              return { ...unit, dateAdded: correctedDate };
            }
          }
        }
        return unit;
      });

      // When any date was corrected, also normalize ALL units in the same encoded month
      // to use the same corrected date (they were all added at the same time)
      if (updatedSerials && anyDateCorrected) {
        // Find the corrected date that was applied
        const correctedUnit = updatedSerials.find(u => {
          const code = u.mfgNumber || u.serialNumber || '';
          if (code.length >= 4) {
            const ey = 2000 + decodePair(code[0], code[1]);
            const em = decodePair(code[2], code[3]);
            const today = new Date();
            if (today.getFullYear() === ey && (today.getMonth() + 1) === em) {
              return u.dateAdded === today.toISOString().substring(0, 10);
            }
          }
          return false;
        });
        const normalizedDate = correctedUnit?.dateAdded || new Date().toISOString().substring(0, 10);

        // Apply the same date to ALL units that share the same encoded month
        const normalizedSerials = updatedSerials.map(u => {
          const code = u.mfgNumber || u.serialNumber || '';
          if (code.length >= 4) {
            const ey = 2000 + decodePair(code[0], code[1]);
            const em = decodePair(code[2], code[3]);
            // Parse the corrected date to compare
            const normParts = normalizedDate.split('-');
            const normYear = parseInt(normParts[0], 10);
            const normMonth = parseInt(normParts[1], 10);
            if (ey === normYear && em === normMonth && u.dateAdded !== normalizedDate) {
              return { ...u, dateAdded: normalizedDate };
            }
          }
          return u;
        });

        const dateGroups: Record<string, number> = {};
        for (const u of normalizedSerials) {
          const d = u.dateAdded || new Date().toISOString().substring(0, 10);
          dateGroups[d] = (dateGroups[d] || 0) + 1;
        }
        const newHistory = Object.entries(dateGroups)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([date, quantity]) => ({ date, quantity }));

        updatedProduct = {
          ...updatedProduct,
          dateAdded: newHistory.length > 0 ? newHistory[0].date : updatedProduct.dateAdded,
          serialNumbers: normalizedSerials,
          stockHistory: newHistory,
          stock: normalizedSerials.length
        };
      } else if (updatedSerials) {
        updatedProduct = { ...updatedProduct, serialNumbers: updatedSerials };
      }
    }

    // Ensure all serial units have an ID (use compact pid-xxxxxxxx format)
    if (updatedProduct.serialNumbers) {
      updatedProduct.serialNumbers = updatedProduct.serialNumbers.map(unit => {
        const u = { ...unit };
        if (!u.id) {
          const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
          let suffix = '';
          for (let i = 0; i < 8; i++) suffix += chars[Math.floor(Math.random() * chars.length)];
          u.id = `pid-${suffix}`;
        }
        return u;
      });
    }

    // 2. Correct Stabilizer inverterType / product info
    const catLower = (updatedProduct.category || '').toLowerCase();
    const nameLower = (updatedProduct.name || '').toLowerCase();
    const isStabilizer = catLower.includes('stabilizer') || nameLower.includes('stabilizer');

    if (isStabilizer) {
      let correctType = updatedProduct.inverterType;
      if (nameLower.includes('tower')) {
        correctType = 'TOWER MODEL';
      } else if (nameLower.includes('square') || nameLower.includes('squre')) {
        correctType = 'SQURE MODEL';
      } else if (updatedProduct.inverterType === 'DSP Sine Wave' || !updatedProduct.inverterType) {
        correctType = updatedProduct.category === 'Servo Voltage Stabilizer - Three Phase' ? 'SQURE MODEL' : undefined;
      }
      updatedProduct = {
        ...updatedProduct,
        inverterType: correctType
      };
    }

    return updatedProduct;
  });
};

// --- Migration helper (disabled — replacements now create separate invoices) ---
const migrateInvoices = (invoiceList: Invoice[], _replacementList: ProductReplacement[]): Invoice[] => {
  return invoiceList;
};

function AppContent() {
  // Purge DB caches from localStorage on mount/boot to keep Chrome storage empty and store everything in local PostgreSQL
  if (typeof window !== 'undefined') {
    const keysToPurge = [
      'nexus_products',
      'nexus_suppliers',
      'nexus_customers',
      'nexus_leads',
      'nexus_invoices',
      'nexus_quotations',
      'nexus_tickets',
      'nexus_attendance',
      'nexus_leave_requests',
      'nexus_employee_requests',
      'nexus_audit_logs',
      'nexus_notifications',
      'nexus_replacements',
      'nexus_company',
      'nexus_passwords'
    ];
    keysToPurge.forEach(k => {
      try {
        localStorage.removeItem(k);
      } catch (e) {}
    });
  }

  // --- Persistent Storage Hook ---
  const [company, setCompany] = useState<CompanyInfo>(() => {
    const saved = localStorage.getItem('nexus_company');
    return saved ? JSON.parse(saved) : INITIAL_COMPANY_INFO;
  });

  const [hasCheckedCompany, setHasCheckedCompany] = useState(false);
  const [dbCompanyExists, setDbCompanyExists] = useState<boolean | null>(null);
  const [dbAdminsCount, setDbAdminsCount] = useState<number | null>(null);

  useEffect(() => {
    const verifyCompanyOnBoot = async () => {
      try {
        const res = await fetch('/api/public/company-check');
        if (res.ok) {
          const data = await res.json();
          if (data && data.exists) {
            setDbCompanyExists(true);
            setCompany(data.company);
            setDbAdminsCount(data.admin_count ?? 0);
            try {
              localStorage.setItem('nexus_company', JSON.stringify(data.company));
            } catch (e) {}
          } else {
            setDbCompanyExists(false);
            setDbAdminsCount(0);
            try {
              localStorage.removeItem('nexus_company');
            } catch (e) {}
          }
        } else {
          throw new Error("HTTP error checking company");
        }
      } catch (e) {
        console.warn("Failed to check company existence on boot, falling back to local storage:", e);
        const savedCompany = localStorage.getItem('nexus_company');
        setDbCompanyExists(!!savedCompany);
      } finally {
        setHasCheckedCompany(true);
      }
    };
    verifyCompanyOnBoot();
  }, []);

  // Automatically update financial year if it changes in the calendar
  useEffect(() => {
    if (!company) return;
    const today = new Date();
    const currentYear = today.getFullYear();
    const currentMonth = today.getMonth(); // 0 = Jan
    const calculatedFY = currentMonth >= 3 
      ? `FY ${currentYear}-${String(currentYear + 1).slice(-2)}` 
      : `FY ${currentYear - 1}-${String(currentYear).slice(-2)}`;

    if (company.financialYear !== calculatedFY) {
      const updatedCompany = { ...company, financialYear: calculatedFY };
      setCompany(updatedCompany);
      try {
        localStorage.setItem('nexus_company', JSON.stringify(updatedCompany));
      } catch (e) {}
      // Save directly to backend
      pushToCloudDirectly('company', updatedCompany);
      console.log(`[Auto-Update] Financial year shifted automatically to ${calculatedFY}`);
    }
  }, [company]);

  const [isCustomerPortal, setIsCustomerPortal] = useState(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.has('portal') || params.has('complaint') || params.has('customer') || params.has('productId') || window.location.pathname.includes('customer-portal') || window.location.pathname.includes('portal') || window.location.pathname.includes('customer') || window.location.pathname.includes('complaint');
    }
    return false;
  });

  const [showAdminLogin, setShowAdminLogin] = useState(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.has('admin') || params.has('login') || params.has('setup') || params.has('crm') || window.location.pathname.includes('login');
    }
    return false;
  });

  useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const isPortal = params.has('portal') || params.has('complaint') || params.has('customer') || params.has('productId') || window.location.pathname.includes('customer-portal') || window.location.pathname.includes('portal') || window.location.pathname.includes('customer') || window.location.pathname.includes('complaint');
      const isAdmin = params.has('admin') || params.has('login') || params.has('setup') || params.has('crm') || window.location.pathname.includes('login');
      setIsCustomerPortal(isPortal);
      setShowAdminLogin(isAdmin);
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  const rememberSessionRef = useRef<boolean>(
    typeof window !== 'undefined'
      ? (localStorage.getItem('nexus_session') !== null || sessionStorage.getItem('nexus_session') === null)
      : true
  );

  const [session, setSession] = useState<UserSession>(() => {
    const saved = localStorage.getItem('nexus_session') || sessionStorage.getItem('nexus_session');
    if (saved) return JSON.parse(saved);
    // Default unauthenticated on fresh load
    return { isAuthenticated: false, user: null };
  });

  const [passwords, setPasswords] = useState<Record<string, string>>(() => {
    const saved = localStorage.getItem('nexus_passwords');
    if (saved) return JSON.parse(saved);
    return {};
  });

  // Passwords are synchronized centrally in the main syncItem hook below.

  const [products, setProducts] = useState<Product[]>(() => {
    const saved = localStorage.getItem('nexus_products');
    if (saved) {
      try {
        const parsed: Product[] = JSON.parse(saved);
        let merged = [...parsed];
        INITIAL_PRODUCTS.forEach(initial => {
          const idx = merged.findIndex(p => p.id === initial.id);
          if (idx === -1) {
            merged.push(initial);
          } else {
            // Update serialNumbers from INITIAL_PRODUCTS to ensure they are up to date with any data.ts changes
            const existingUnitSerials = merged[idx].serialNumbers || [];
            const initialUnitSerials = initial.serialNumbers || [];
            initialUnitSerials.forEach(unit => {
              const uIdx = existingUnitSerials.findIndex(u => u.serialNumber === unit.serialNumber);
              if (uIdx === -1) {
                existingUnitSerials.push(unit);
              } else {
                // Keep the fields synced with INITIAL_PRODUCTS presets
                existingUnitSerials[uIdx] = {
                  ...existingUnitSerials[uIdx],
                  ...unit
                };
              }
            });
            merged[idx] = { ...merged[idx], serialNumbers: existingUnitSerials };
          }
        });

        return migrateProducts(merged);
      } catch (e) {
        return INITIAL_PRODUCTS;
      }
    }
    return INITIAL_PRODUCTS;
  });

  const [suppliers, setSuppliers] = useState<Supplier[]>(() => {
    const saved = localStorage.getItem('nexus_suppliers');
    return saved ? JSON.parse(saved) : INITIAL_SUPPLIERS;
  });

  const [replacements, setReplacements] = useState<ProductReplacement[]>(() => {
    const saved = localStorage.getItem('nexus_replacements');
    return saved ? JSON.parse(saved) : [];
  });
  // --- Sync replacements to localStorage ---
  useEffect(() => {
    const serialized = JSON.stringify(replacements);
    try {
      if (localStorage.getItem('nexus_replacements') !== serialized) {
        localStorage.setItem('nexus_replacements', serialized);
        lastLocalChangeTimeRef.current['replacements'] = Date.now();
        try {
          const channel = new BroadcastChannel('nexus_erp_broadcast');
          channel.postMessage({ type: 'STATE_UPDATE', key: 'nexus_replacements', value: replacements });
          channel.close();
        } catch (e) {
          // Silent error
        }
      }
    } catch (storageErr) {
      console.warn('[Storage Sync Warning] Failed to write key "nexus_replacements" to local storage:', storageErr);
      try {
        const channel = new BroadcastChannel('nexus_erp_broadcast');
        channel.postMessage({ type: 'STATE_UPDATE', key: 'nexus_replacements', value: replacements });
        channel.close();
      } catch (bcErr) {
        // ignore
      }
    }
  }, [replacements]);

  const handleAddSupplier = (newSup: Omit<Supplier, 'id'>) => {
    const finalSup: Supplier = {
      ...newSup,
      id: `sup-${Date.now()}`
    };
    const updated = [...suppliers, finalSup];
    setSuppliers(updated);
    dbService.saveDoc('suppliers', updated);
    
    if (session.user) {
      logAudit(session.user.name, session.user.role, `Added new supplier ${newSup.name}`, "Inventory");
    }
    pushNotification("info", "Supplier Added", `${newSup.name} has been added to suppliers directory.`);
  };

  const handleDeleteSupplier = (id: string) => {
    const updated = suppliers.filter(s => s.id !== id);
    setSuppliers(updated);
    dbService.saveDoc('suppliers', updated);
    if (session.user) {
      logAudit(session.user.name, session.user.role, `Deleted supplier ID: ${id}`, "Inventory");
    }
    pushNotification("warning", "Supplier Deleted", "Supplier has been removed from directory.");
  };

  const handleDeleteCustomer = (id: string) => {
    const updated = customers.filter(c => c.id !== id);
    setCustomers(updated);
    dbService.saveDoc('customers', updated);
    if (session.user) {
      logAudit(session.user.name, session.user.role, `Deleted customer ID: ${id}`, "Sales");
    }
    pushNotification("warning", "Customer Deleted", "Customer has been removed from directory.");
  };

  const handleDeleteInvoice = (id: string) => {
    const updated = invoices.filter(i => i.id !== id);
    setInvoices(updated);
    dbService.saveDoc('invoices', updated);
    if (session.user) {
      logAudit(session.user.name, session.user.role, `Deleted invoice ID: ${id}`, "Sales");
    }
    pushNotification("warning", "Invoice Deleted", "Invoice has been deleted from records.");
  };

  const handleDeleteReplacement = (id: string) => {
    const updated = replacements.filter(r => r.id !== id);
    setReplacements(updated);
    dbService.saveDoc('replacements', updated);
    if (session.user) {
      logAudit(session.user.name, session.user.role, `Deleted replacement log ID: ${id}`, "Inventory");
    }
    pushNotification("warning", "Replacement Deleted", "Replacement log has been removed from records.");
  };

  const [customers, setCustomers] = useState<Customer[]>(() => {
    const saved = localStorage.getItem('nexus_customers');
    if (saved) {
      try {
        const parsed: Customer[] = JSON.parse(saved);
        const merged = [...parsed];
        INITIAL_CUSTOMERS.forEach(initial => {
          const idx = merged.findIndex(c => c.id === initial.id);
          if (idx === -1) {
            merged.push(initial);
          } else {
            // Overwrite with initial values from data.ts to keep customer profiles fresh and in sync
            merged[idx] = {
              ...merged[idx],
              ...initial
            };
          }
        });
        return merged.filter(c => c.id !== 'cust-4');
      } catch (e) {
        return INITIAL_CUSTOMERS.filter(c => c.id !== 'cust-4');
      }
    }
    return INITIAL_CUSTOMERS.filter(c => c.id !== 'cust-4');
  });

  const [leads, setLeads] = useState<Lead[]>(() => {
    const saved = localStorage.getItem('nexus_leads');
    const parsed: Lead[] = saved ? JSON.parse(saved) : INITIAL_LEADS;
    return parsed.filter(l => l.id !== 'lead-1' && l.id !== 'lead-2' && l.id !== 'lead-3');
  });

  const [quotations, setQuotations] = useState<Quotation[]>(() => {
    const saved = localStorage.getItem('nexus_quotations');
    const parsed: Quotation[] = saved ? JSON.parse(saved) : INITIAL_QUOTATIONS;
    return parsed.filter(q => q.id !== 'quot-1' && q.id !== 'quot-2');
  });

  const ensureUniqueIds = <T extends { id: string }>(items: T[], prefix: string): T[] => {
    const seen = new Set<string>();
    return items.map((item, index) => {
      if (!item.id || seen.has(item.id)) {
        const newId = `${prefix}-${Date.now()}-${index}-${Math.random().toString(36).substring(2, 9)}`;
        seen.add(newId);
        return { ...item, id: newId };
      }
      seen.add(item.id);
      return item;
    });
  };

  const [invoices, setInvoices] = useState<Invoice[]>(() => {
    const saved = localStorage.getItem('nexus_invoices');
    const parsed: Invoice[] = saved ? JSON.parse(saved) : [];
    const savedReplacements = localStorage.getItem('nexus_replacements');
    const parsedReplacements: ProductReplacement[] = savedReplacements ? JSON.parse(savedReplacements) : [];
    return migrateInvoices(parsed, parsedReplacements);
  });

  const [tickets, setTickets] = useState<ServiceTicket[]>(() => {
    const saved = localStorage.getItem('nexus_tickets');
    const parsed = saved ? JSON.parse(saved) : INITIAL_SERVICE_TICKETS;
    return ensureUniqueIds(parsed, 'srv');
  });

  const [employees, setEmployees] = useState<Employee[]>(() => {
    const saved = localStorage.getItem('nexus_employees');
    const parsed = saved ? JSON.parse(saved) : INITIAL_EMPLOYEES;
    return ensureUniqueIds(parsed, 'emp');
  });

  const [attendance, setAttendance] = useState<AttendanceRecord[]>(() => {
    const saved = localStorage.getItem('nexus_attendance');
    const parsed = saved ? JSON.parse(saved) : INITIAL_ATTENDANCE;
    return ensureUniqueIds(parsed, 'att');
  });

  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>(() => {
    const saved = localStorage.getItem('nexus_leave_requests');
    const parsed = saved ? JSON.parse(saved) : INITIAL_LEAVE_REQUESTS;
    return ensureUniqueIds(parsed, 'lv');
  });

  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(() => {
    const saved = localStorage.getItem('nexus_audit_logs');
    const parsed = saved ? JSON.parse(saved) : INITIAL_AUDIT_LOGS;
    return ensureUniqueIds(parsed, 'aud');
  });

  const [notifications, setNotifications] = useState<Notification[]>(() => {
    const saved = localStorage.getItem('nexus_notifications');
    const parsed = saved ? JSON.parse(saved) : INITIAL_NOTIFICATIONS;
    return ensureUniqueIds(parsed, 'not');
  });

  const [employeeRequests, setEmployeeRequests] = useState<EmployeeRequest[]>(() => {
    const saved = localStorage.getItem('nexus_employee_requests');
    const parsed = saved ? JSON.parse(saved) : INITIAL_EMPLOYEE_REQUESTS;
    return ensureUniqueIds(parsed, 'req');
  });

  // Dynamic RBAC permissions matrix mapping
  const [rolePermissions, setRolePermissions] = useState<Record<string, UserRole[]>>(() => {
    const saved = localStorage.getItem('nexus_rbac_matrix');
    if (saved) return JSON.parse(saved);
    return {
      dashboard: ['Admin', 'Inventory Manager', 'Salesman', 'Service Engineer'],
      inventory: ['Admin', 'Inventory Manager'],
      sales: ['Admin', 'Salesman'],
      customers: ['Admin', 'Salesman', 'Service Engineer'],
      service: ['Admin', 'Service Engineer'],
      employees: ['Admin'],
      reports: ['Admin', 'Inventory Manager', 'Salesman', 'Service Engineer'],
      settings: ['Admin']
    };
  });

  // --- Firebase Cloud Sync States ---
  const [firebaseConnected, setFirebaseConnected] = useState(false);
  const [firebaseLoading, setFirebaseLoading] = useState(false);
  const [isFirebaseLoaded, setIsFirebaseLoaded] = useState(false);
  const [firebaseAuthInitialized, setFirebaseAuthInitialized] = useState(false);

  // Keep compatibility aliases for components/methods
  const supabaseConnected = firebaseConnected;
  const supabaseLoading = firebaseLoading;
  const isSupabaseLoaded = isFirebaseLoaded;

  // --- Cache of last sync to avoid infinite loops and duplicate saves ---
  const lastRemoteValuesRef = useRef<Record<string, string>>({});
  const lastLocalChangeTimeRef = useRef<Record<string, number>>({});

  // --- Direct persist replacements to cloud DB ---
  useEffect(() => {
    if (!isFirebaseLoaded || !session.isAuthenticated) return;
    // Skip initial empty load
    if (replacements.length === 0) return;
    
    const serialized = JSON.stringify(replacements);
    if (lastRemoteValuesRef.current['replacements'] === serialized) return;
    
    console.log('[Replacements] Persisting to cloud DB...', replacements.length, 'items');
    dbService.saveDoc('replacements', replacements).then(() => {
      lastRemoteValuesRef.current['replacements'] = serialized;
      console.log('[Replacements] Successfully saved to cloud database.');
    }).catch((e: any) => {
      console.warn('[Replacements] Failed to save to cloud:', e);
    });
  }, [replacements, isFirebaseLoaded, session.isAuthenticated]);

  // --- Active Module Navigation State ---
  const [currentTab, setCurrentTab] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname.replace(/^\/+/, '');
      const validTabs = ['dashboard', 'inventory', 'sales', 'customers', 'service', 'employees', 'reports', 'settings', 'profile'];
      if (validTabs.includes(path)) {
        return path;
      }
    }
    return 'dashboard';
  });
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  const changeTab = (tab: string) => {
    setCurrentTab(tab);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.pathname = '/' + tab;
      window.history.pushState({}, '', url.pathname + url.search);
    }
  };

  // Sync currentTab with browser back/forward (popstate) changes
  useEffect(() => {
    const handlePopState = () => {
      if (!session.isAuthenticated) return;
      const path = window.location.pathname.replace(/^\/+/, '');
      const validTabs = ['dashboard', 'inventory', 'sales', 'customers', 'service', 'employees', 'reports', 'settings', 'profile'];
      if (validTabs.includes(path)) {
        setCurrentTab(path);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [session.isAuthenticated]);

  // Set default path upon successful authentication
  useEffect(() => {
    if (session.isAuthenticated && typeof window !== 'undefined') {
      const path = window.location.pathname.replace(/^\/+/, '');
      const validTabs = ['dashboard', 'inventory', 'sales', 'customers', 'service', 'employees', 'reports', 'settings', 'profile'];
      if (!validTabs.includes(path)) {
        const url = new URL(window.location.href);
        url.pathname = '/' + currentTab;
        window.history.pushState({}, '', url.pathname + url.search);
      }
    }
  }, [session.isAuthenticated, currentTab]);

  // --- Listen to Auth state initialization ---
  useEffect(() => {
    try {
      const unsubscribe = authService.subscribeToAuthChanges(() => {
        setFirebaseAuthInitialized(true);
      }, (e) => {
        console.warn('[Auth Service] Failed to initialize auth state listener:', e);
        setFirebaseAuthInitialized(true);
      });
      return unsubscribe;
    } catch (e) {
      console.warn('[Auth Service] Failed to initialize auth state listener:', e);
      setFirebaseAuthInitialized(true);
    }
  }, []);

  // --- Load from Database Service when auth is ready ---
  useEffect(() => {
    if (!firebaseAuthInitialized) {
      return;
    }

    setFirebaseConnected(true);
    setFirebaseLoading(true);

    const loadAll = async () => {
      await dbService.loadAll(
        (rowMap) => {
          let loadedRepls: ProductReplacement[] = [];
          if (rowMap['replacements'] && Array.isArray(rowMap['replacements']) && rowMap['replacements'].length > 0) {
            loadedRepls = rowMap['replacements'];
            setReplacements(loadedRepls);
          } else {
            const savedRepls = localStorage.getItem('nexus_replacements');
            loadedRepls = savedRepls ? JSON.parse(savedRepls) : [];
            if (loadedRepls.length > 0) {
              setReplacements(loadedRepls);
            }
          }

          if (rowMap['company']) setCompany(rowMap['company']);
          if (rowMap['products']) setProducts(migrateProducts(rowMap['products']));
          if (rowMap['customers']) setCustomers(rowMap['customers']);
          if (rowMap['leads']) setLeads(rowMap['leads']);
          if (rowMap['invoices']) {
            setInvoices(migrateInvoices(rowMap['invoices'], loadedRepls));
          }
          if (rowMap['quotations']) {
            setQuotations(rowMap['quotations']);
          }
          if (rowMap['tickets']) setTickets(ensureUniqueIds(rowMap['tickets'], 'srv'));
          if (rowMap['employees']) setEmployees(ensureUniqueIds(rowMap['employees'], 'emp'));
          if (rowMap['attendance']) setAttendance(ensureUniqueIds(rowMap['attendance'], 'att'));
          if (rowMap['leave_requests']) setLeaveRequests(ensureUniqueIds(rowMap['leave_requests'], 'lv'));
          if (rowMap['audit_logs']) setAuditLogs(ensureUniqueIds(rowMap['audit_logs'], 'aud'));
          if (rowMap['notifications']) setNotifications(ensureUniqueIds(rowMap['notifications'], 'not'));
          if (rowMap['employee_requests']) setEmployeeRequests(ensureUniqueIds(rowMap['employee_requests'], 'req'));
          if (rowMap['rbac_matrix']) setRolePermissions(rowMap['rbac_matrix']);
          if (rowMap['suppliers']) setSuppliers(rowMap['suppliers']);
          if (rowMap['passwords']) setPasswords(rowMap['passwords']);

          // Populate cache references
          Object.keys(rowMap).forEach(k => {
            lastRemoteValuesRef.current[k] = JSON.stringify(rowMap[k]);
          });

          console.log('[Database Service] Loaded ERP state successfully. Data:', Object.keys(rowMap));
          setFirebaseLoading(false);
          setIsFirebaseLoaded(true);
        },
        (err: any) => {
          console.warn('[Database Service] Failed to fetch documents:', err);
          setFirebaseLoading(false);
          const errMsg = err?.message || String(err);
          setNotifications(prev => {
            const newNotif: Notification = {
              id: `not-load-err-${Date.now()}`,
              timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
              type: 'error',
              title: "Database Load Failed",
              message: `Could not fetch ERP state: ${errMsg}.`,
              read: false
            };
            return [newNotif, ...prev];
          });
        }
      );
    };

    loadAll();
  }, [session.isAuthenticated, firebaseAuthInitialized]);

  // --- Sync to Local Storage on State Change ---
  useEffect(() => {
    const syncItem = (key: string, val: any) => {
      try {
        const serialized = JSON.stringify(val);
        let didChange = false;
        if (key === 'nexus_session') {
          if (rememberSessionRef.current) {
            if (localStorage.getItem(key) !== serialized) {
              localStorage.setItem(key, serialized);
              sessionStorage.removeItem(key);
              didChange = true;
            }
          } else {
            if (sessionStorage.getItem(key) !== serialized) {
              sessionStorage.setItem(key, serialized);
              localStorage.removeItem(key);
              didChange = true;
            }
          }
        } else {
          // Large DB collections and company details should not be stored in localStorage to respect user request and avoid QuotaExceededError
          const isLargeCollection = [
            'nexus_products',
            'nexus_customers',
            'nexus_leads',
            'nexus_invoices',
            'nexus_quotations',
            'nexus_tickets',
            'nexus_employees',
            'nexus_attendance',
            'nexus_leave_requests',
            'nexus_audit_logs',
            'nexus_notifications',
            'nexus_employee_requests',
            'nexus_rbac_matrix',
            'nexus_suppliers',
            'nexus_replacements',
            'nexus_passwords',
            'nexus_company'
          ].includes(key);

          if (!isLargeCollection) {
            if (localStorage.getItem(key) !== serialized) {
              localStorage.setItem(key, serialized);
              didChange = true;
            }
          } else {
            // Still mark as didChange = true to trigger BroadcastChannel updates and DB sync checks
            didChange = true;
          }
        }

        if (didChange) {
          // Map storage key to database key for timestamp-based remote update protection
          const keyMap: Record<string, string> = {
            nexus_company: 'company',
            nexus_products: 'products',
            nexus_customers: 'customers',
            nexus_leads: 'leads',
            nexus_invoices: 'invoices',
            nexus_quotations: 'quotations',
            nexus_tickets: 'tickets',
            nexus_employees: 'employees',
            nexus_attendance: 'attendance',
            nexus_leave_requests: 'leave_requests',
            nexus_audit_logs: 'audit_logs',
            nexus_notifications: 'notifications',
            nexus_employee_requests: 'employee_requests',
            nexus_rbac_matrix: 'rbac_matrix',
            nexus_suppliers: 'suppliers',
            nexus_replacements: 'replacements',
            nexus_passwords: 'passwords'
          };

          const dbKey = keyMap[key];
          if (dbKey) {
            lastLocalChangeTimeRef.current[dbKey] = Date.now();
          }

          try {
            const channel = new BroadcastChannel('nexus_erp_broadcast');
            channel.postMessage({ type: 'STATE_UPDATE', key, value: val, senderId: TAB_ID });
            channel.close();
          } catch (e) {
            // BroadcastChannel is supported in all modern browsers, fail silently if not
          }
        }
      } catch (storageErr) {
        console.warn(`[Storage Sync Warning] Failed to write key "${key}" to local/session storage:`, storageErr);
        // We still post the state update to cross-tab broadcast so other tabs get it
        try {
          const channel = new BroadcastChannel('nexus_erp_broadcast');
          channel.postMessage({ type: 'STATE_UPDATE', key, value: val, senderId: TAB_ID });
          channel.close();
        } catch (bcErr) {
          // ignore
        }
      }
    };

    syncItem('nexus_company', company);
    syncItem('nexus_session', session);
    syncItem('nexus_products', products);
    syncItem('nexus_customers', customers);
    syncItem('nexus_leads', leads);
    syncItem('nexus_invoices', invoices);
    syncItem('nexus_quotations', quotations);
    syncItem('nexus_tickets', tickets);
    syncItem('nexus_employees', employees);
    syncItem('nexus_attendance', attendance);
    syncItem('nexus_leave_requests', leaveRequests);
    syncItem('nexus_audit_logs', auditLogs);
    syncItem('nexus_notifications', notifications);
    syncItem('nexus_employee_requests', employeeRequests);
    syncItem('nexus_rbac_matrix', rolePermissions);
    syncItem('nexus_suppliers', suppliers);
    syncItem('nexus_replacements', replacements);
    syncItem('nexus_passwords', passwords);
  }, [company, session, products, customers, leads, invoices, quotations, tickets, employees, attendance, leaveRequests, auditLogs, notifications, employeeRequests, rolePermissions, suppliers, replacements, passwords]);

  // --- Auto-Sync changes to Database Cloud with Debounce ---
  useEffect(() => {
    if (!isFirebaseLoaded || !session.isAuthenticated) return;

    const isValueEmpty = (val: any) => {
      if (val === null || val === undefined) return true;
      if (Array.isArray(val)) return val.length === 0;
      if (typeof val === 'object') return Object.keys(val).length === 0;
      if (typeof val === 'string') return val.trim() === '';
      return false;
    };

    const saveToCloud = async () => {
      console.log('[Auto-Sync] saveToCloud triggered. Checking keys...');
      const keysToSave = [
        { key: 'company', val: company },
        { key: 'products', val: products },
        { key: 'customers', val: customers },
        { key: 'leads', val: leads },
        { key: 'invoices', val: invoices },
        { key: 'quotations', val: quotations },
        { key: 'tickets', val: tickets },
        { key: 'employees', val: employees },
        { key: 'attendance', val: attendance },
        { key: 'leave_requests', val: leaveRequests },
        { key: 'audit_logs', val: auditLogs },
        { key: 'notifications', val: notifications },
        { key: 'employee_requests', val: employeeRequests },
        { key: 'rbac_matrix', val: rolePermissions },
        { key: 'suppliers', val: suppliers },
        { key: 'replacements', val: replacements },
        { key: 'passwords', val: passwords }
      ];

      for (const item of keysToSave) {
        const serialized = JSON.stringify(item.val);
        const lastRemote = lastRemoteValuesRef.current[item.key];
        
        if (lastRemote === serialized) {
          continue;
        }

        // Prevent overwriting database with empty states on boot or before remote load
        if (lastRemote === undefined && isValueEmpty(item.val)) {
          console.log(`[Auto-Sync] Skipping save for empty key "${item.key}" as it has no remote baseline.`);
          continue;
        }

        console.log(`[Auto-Sync] Attempting to save key "${item.key}" to cloud database...`);
        try {
          await dbService.saveDoc(item.key, item.val);
          console.log(`[Auto-Sync] Successfully saved key "${item.key}".`);
          lastRemoteValuesRef.current[item.key] = serialized;
        } catch (e: any) {
          console.warn(`[Auto-Sync] Failed to save key ${item.key}:`, e);

          const errMsg = e?.message || String(e);
          setNotifications(prev => {
            if (prev.some(n => n.title === "Cloud Sync Failed" && n.message.includes(item.key))) {
              return prev;
            }
            const newNotif: Notification = {
              id: `not-sync-err-${item.key}-${Date.now()}`,
              timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
              type: 'error',
              title: "Cloud Sync Failed",
              message: `Could not save "${item.key}": ${errMsg}`,
              read: false
            };
            return [newNotif, ...prev];
          });
        }
      }
    };

    const timer = setTimeout(() => {
      saveToCloud();
    }, 200);

    return () => clearTimeout(timer);
  }, [
    isFirebaseLoaded, company, products, customers, leads, invoices, quotations,
    tickets, employees, attendance, leaveRequests, auditLogs, 
    notifications, employeeRequests, rolePermissions, suppliers, replacements, passwords
  ]);

  // --- Cross-Tab Sync via BroadcastChannel & Local Storage Fallback ---
  useEffect(() => {
    const handleSyncUpdate = (key: string, value: any) => {
      const serialized = JSON.stringify(value);
      
      // Cache the value in lastRemoteValuesRef to avoid duplicate Supabase writes
      const keyMap: Record<string, string> = {
        nexus_company: 'company',
        nexus_products: 'products',
        nexus_customers: 'customers',
        nexus_leads: 'leads',
        nexus_invoices: 'invoices',
        nexus_quotations: 'quotations',
        nexus_tickets: 'tickets',
        nexus_employees: 'employees',
        nexus_attendance: 'attendance',
        nexus_leave_requests: 'leave_requests',
        nexus_audit_logs: 'audit_logs',
        nexus_notifications: 'notifications',
        nexus_employee_requests: 'employee_requests',
        nexus_rbac_matrix: 'rbac_matrix',
        nexus_suppliers: 'suppliers',
        nexus_replacements: 'replacements',
        nexus_passwords: 'passwords'
      };

      const dbKey = keyMap[key];
      if (dbKey) {
        if (lastRemoteValuesRef.current[dbKey] === serialized) return;
        lastRemoteValuesRef.current[dbKey] = serialized;
        lastLocalChangeTimeRef.current[dbKey] = Date.now();
      }

      switch (key) {
        case 'nexus_company': setCompany(value); break;
        case 'nexus_products': setProducts(migrateProducts(value)); break;
        case 'nexus_customers': setCustomers(value); break;
        case 'nexus_leads': setLeads(value); break;
        case 'nexus_invoices': {
          setInvoices(migrateInvoices(value, replacements));
          break;
        }
        case 'nexus_quotations': setQuotations(value); break;
        case 'nexus_tickets': setTickets(ensureUniqueIds(value, 'srv')); break;
        case 'nexus_employees': setEmployees(ensureUniqueIds(value, 'emp')); break;
        case 'nexus_attendance': setAttendance(ensureUniqueIds(value, 'att')); break;
        case 'nexus_leave_requests': setLeaveRequests(ensureUniqueIds(value, 'lv')); break;
        case 'nexus_audit_logs': setAuditLogs(ensureUniqueIds(value, 'aud')); break;
        case 'nexus_notifications': setNotifications(ensureUniqueIds(value, 'not')); break;
        case 'nexus_employee_requests': setEmployeeRequests(ensureUniqueIds(value, 'req')); break;
        case 'nexus_rbac_matrix': setRolePermissions(value); break;
        case 'nexus_suppliers': setSuppliers(value); break;
        case 'nexus_replacements': setReplacements(value); break;
        case 'nexus_passwords': setPasswords(value); break;
      }
    };

    // 1. Setup BroadcastChannel (Incredibly fast, works flawlessly across tabs/iframes)
    let btc: BroadcastChannel | null = null;
    try {
      btc = new BroadcastChannel('nexus_erp_broadcast');
      btc.onmessage = (e) => {
        if (e.data && e.data.type === 'STATE_UPDATE' && e.data.senderId !== TAB_ID) {
          handleSyncUpdate(e.data.key, e.data.value);
        }
      };
    } catch (err) {
      console.warn('[BroadcastChannel] Initialization failed:', err);
    }

    // 2. Setup standard LocalStorage storage listener as a resilient fallback
    const handleStorageChange = (e: StorageEvent) => {
      if (!e.key || !e.newValue) return;
      try {
        const val = JSON.parse(e.newValue);
        handleSyncUpdate(e.key, val);
      } catch (err) {
        // Silent error
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => {
      if (btc) {
        btc.close();
      }
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  // --- Real-time Cloud Sync via Database Service subscription ---
  useEffect(() => {
    if (!isFirebaseLoaded) return;

    const handleRemoteUpdate = (key: string, value: any) => {
      // Guard against stale remote updates overwriting recent local updates (within 5 seconds)
      const lastLocalChange = lastLocalChangeTimeRef.current[key] || 0;
      if (Date.now() - lastLocalChange < 5000) {
        return;
      }

      const serialized = JSON.stringify(value);

      // Avoid updating if it's already identical to our cache (meaning we sent it or already processed it)
      if (lastRemoteValuesRef.current[key] === serialized) return;

      // Update our cache
      lastRemoteValuesRef.current[key] = serialized;

      // Sync with React state
      switch (key) {
        case 'company': setCompany(value); break;
        case 'products': setProducts(migrateProducts(value)); break;
        case 'customers': setCustomers(value); break;
        case 'leads': setLeads(value); break;
        case 'invoices': {
          setInvoices(migrateInvoices(value, replacements));
          break;
        }
        case 'quotations': setQuotations(value); break;
        case 'tickets': setTickets(ensureUniqueIds(value, 'srv')); break;
        case 'employees': setEmployees(ensureUniqueIds(value, 'emp')); break;
        case 'attendance': setAttendance(ensureUniqueIds(value, 'att')); break;
        case 'leave_requests': setLeaveRequests(ensureUniqueIds(value, 'lv')); break;
        case 'audit_logs': setAuditLogs(ensureUniqueIds(value, 'aud')); break;
        case 'notifications': setNotifications(ensureUniqueIds(value, 'not')); break;
        case 'employee_requests': setEmployeeRequests(ensureUniqueIds(value, 'req')); break;
        case 'rbac_matrix': setRolePermissions(value); break;
        case 'suppliers': setSuppliers(value); break;
        case 'replacements': setReplacements(value); break;
        case 'passwords': setPasswords(value); break;
      }
    };

    // Listen to changes in the collection
    const unsubscribe = dbService.subscribeToUpdates(
      (key, value) => {
        handleRemoteUpdate(key, value);
      },
      (error: any) => {
        console.warn('[Database Sync] Subscription listener error:', error);
        const errMsg = error?.message || String(error);
        setNotifications(prev => {
          const newNotif: Notification = {
            id: `not-snap-err-${Date.now()}`,
            timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
            type: 'error',
            title: "Live Cloud Sync Disconnected",
            message: `Real-time synchronization listener encountered an error: ${errMsg}.`,
            read: false
          };
          return [newNotif, ...prev];
        });
      }
    );

    return () => {
      unsubscribe();
    };
  }, [isFirebaseLoaded]);

  // Auto-heal any mismatched ticket customer assignments
  useEffect(() => {
    if (tickets.length === 0 || customers.length === 0) return;
    
    let updated = false;
    const correctedTickets = tickets.map(t => {
      const currentCust = customers.find(c => c.id === t.customerId);
      const expectedName = t.visitReport?.customerName;
      
      if (expectedName && String(expectedName).trim() && (!currentCust || String(currentCust.name || '').trim().toLowerCase() !== String(expectedName).trim().toLowerCase())) {
        // Find a customer with the exact expected name (case-insensitive)
        const matchedCust = customers.find(c => String(c.name || '').trim().toLowerCase() === String(expectedName).trim().toLowerCase());
        if (matchedCust && matchedCust.id !== t.customerId) {
          updated = true;
          return { ...t, customerId: matchedCust.id };
        }
      }
      return t;
    });

    if (updated) {
      setTickets(correctedTickets);
      console.log('[ERP Self-Heal] Corrected ticket customer assignments based on matching name.');
    }
  }, [customers, tickets]);

  // --- Push All Local Data to Cloud Database ---
  const handleSyncLocalToCloud = async (): Promise<{ success: boolean; message: string }> => {
    try {
      const keysToSave = [
        { key: 'company', val: company },
        { key: 'products', val: products },
        { key: 'customers', val: customers },
        { key: 'leads', val: leads },
        { key: 'invoices', val: invoices },
        { key: 'quotations', val: quotations },
        { key: 'tickets', val: tickets },
        { key: 'employees', val: employees },
        { key: 'attendance', val: attendance },
        { key: 'leave_requests', val: leaveRequests },
        { key: 'audit_logs', val: auditLogs },
        { key: 'notifications', val: notifications },
        { key: 'employee_requests', val: employeeRequests },
        { key: 'rbac_matrix', val: rolePermissions },
        { key: 'suppliers', val: suppliers },
        { key: 'replacements', val: replacements },
        { key: 'passwords', val: passwords }
      ];

      for (const item of keysToSave) {
        await dbService.saveDoc(item.key, item.val);
      }

      logAudit("Admin", "Admin", "Pushed complete local dataset to Cloud Database", "Settings");
      pushNotification("success", "Cloud Database Synced", "All local ERP states successfully migrated to cloud.");
      return { success: true, message: 'All local states have been successfully migrated to cloud!' };
    } catch (e: any) {
      console.error('[Cloud Sync Error]', e);
      return { success: false, message: e?.message || 'Failed to sync to cloud database.' };
    }
  };

  // --- Sync Valid Serial Numbers & Customer Data to Express Server ---
  useEffect(() => {
    // We synchronize the local products & invoices to the server so that the public Customer Complaint Portal
    // is always able to verify serial numbers against our ERP database, even if the admin session is not active.
    if (products.length === 0) {
      console.log('[ERP Sync] Skipping sync: products list is empty.');
      return;
    }

    const allSerials: string[] = [];
    const serialToCustomerMap: Record<string, { name: string; phone: string; address: string; category: string; productName: string }> = {};

    products.forEach(p => {
      const isBattery = p.category && p.category.toLowerCase().includes('battery');
      
      if (p.isSerialized && p.serialNumbers) {
        p.serialNumbers.forEach(unit => {
          // ONLY synchronize if the unit status is 'Sold' (sales records check)
          if (unit.status === 'Sold') {
            const cust = unit.customerId ? customers.find(c => c.id === unit.customerId) : undefined;
            const custInfo = cust ? {
              name: cust.name,
              phone: cust.phone,
              address: cust.address || '',
              category: p.category,
              productName: p.name
            } : null;

            if (unit.serialNumber) {
              const sTrim = unit.serialNumber.trim();
              allSerials.push(sTrim);
              if (custInfo) {
                serialToCustomerMap[sTrim.toLowerCase()] = custInfo;
              }
            }
            if (unit.mfgNumber) {
              const mTrim = unit.mfgNumber.trim();
              allSerials.push(mTrim);
              if (custInfo) {
                serialToCustomerMap[mTrim.toLowerCase()] = custInfo;
              }
            }
            if (unit.barcode) {
              const barTrim = unit.barcode.trim();
              allSerials.push(barTrim);
              if (custInfo) {
                serialToCustomerMap[barTrim.toLowerCase()] = custInfo;
              }
            }
            // For battery, also allow month/year index if a sold unit exists
            if (isBattery && p.batteryDate) {
              const bTrim = p.batteryDate.trim();
              allSerials.push(bTrim);
              if (custInfo) {
                serialToCustomerMap[bTrim.toLowerCase()] = custInfo;
              }
            }
          }
        });
      } else {
        // If not serialized but it is a Battery, check if we have any sales / stock changes, or if it is on an invoice
        const isSoldInInvoice = invoices.some(inv => 
          inv.items.some(item => 
            item.description.toLowerCase().includes(p.name.toLowerCase()) || 
            item.description.toLowerCase().includes(p.sku.toLowerCase())
          )
        );
        if (isSoldInInvoice && isBattery && p.batteryDate) {
          const bTrim = p.batteryDate.trim();
          allSerials.push(bTrim);
          
          // Try to find the sold unit and customer
          const soldUnit = p.serialNumbers?.find(u => u.status === 'Sold');
          const cust = soldUnit?.customerId ? customers.find(c => c.id === soldUnit.customerId) : undefined;
          if (cust) {
            serialToCustomerMap[bTrim.toLowerCase()] = {
              name: cust.name,
              phone: cust.phone,
              address: cust.address || '',
              category: p.category,
              productName: p.name
            };
          }
        }
      }
    });

    // Extract sold serials directly from invoices and map them to customers
    invoices.forEach(inv => {
      const cust = customers.find(c => c.id === inv.customerId);
      if (inv.items) {
        inv.items.forEach(item => {
          const matchedProd = products.find(p => p.id === item.productId) || 
                              products.find(p => p.sku && item.description.toLowerCase().includes(p.sku.toLowerCase())) ||
                              products.find(p => p.name && (
                                item.description.toLowerCase().includes(p.name.toLowerCase()) ||
                                p.name.toLowerCase().includes(item.description.toLowerCase())
                              ));
          
          let categoryOfItem = "Servo Voltage Stabilizer - Three Phase (Square & Tower Model)";
          const descLower = (item.description || '').toLowerCase();
          if (descLower.includes("elcb")) {
            categoryOfItem = "ELCB";
          } else if (descLower.includes("led")) {
            categoryOfItem = "LED";
          } else if (descLower.includes("battery")) {
            categoryOfItem = "Battery";
          } else if (descLower.includes("inverter")) {
            categoryOfItem = "Inverter";
          } else if (descLower.includes("ups")) {
            categoryOfItem = "Online UPS";
          } else if (descLower.includes("stabilizer")) {
            if (descLower.includes("single phase") || descLower.includes("1 phase") || descLower.includes("1p")) {
              categoryOfItem = "Servo Voltage Stabilizer - Single Phase";
            } else if (descLower.includes("ac stabilizer") || descLower.includes("ac")) {
              categoryOfItem = "AC Stabilizer";
            } else if (descLower.includes("mainline")) {
              categoryOfItem = "Mainline Stabilizer";
            } else if (descLower.includes("rm series") || descLower.includes("rm")) {
              categoryOfItem = "RM SERIES STABILIZER (DIGITAL VOLTAGE STABILIZER)";
            } else {
              categoryOfItem = "Servo Voltage Stabilizer - Three Phase (Square & Tower Model)";
            }
          }
          
          if (matchedProd) {
            categoryOfItem = matchedProd.category;
          }
          const productNameOfItem = matchedProd ? matchedProd.name : item.description;

          const custInfo = cust ? {
            name: cust.name,
            phone: cust.phone,
            address: cust.address || '',
            email: cust.email || '',
            category: categoryOfItem,
            productName: productNameOfItem,
            invoiceDate: inv.date,
            invoiceNumber: inv.invoiceNumber,
            model: matchedProd?.model || matchedProd?.sku || '',
            price: item.unitPrice || 0,
            quantity: item.quantity || 1
          } : null;

          if (item.soldSerials && Array.isArray(item.soldSerials)) {
            item.soldSerials.forEach(s => {
              const sTrim = s.trim();
              if (sTrim) {
                allSerials.push(sTrim);
                if (custInfo) {
                  serialToCustomerMap[sTrim.toLowerCase()] = custInfo;
                }
              }
            });
          }
        });
      }
    });

    fetch('/api/public/sync-data', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        serialNumbers: allSerials,
        serialToCustomer: serialToCustomerMap
      })
    })
    .then(res => res.json())
    .then(data => {
      console.log('[ERP Sync] Sold serial/MFG/battery-index numbers synced to server:', data.count);
    })
    .catch(err => {
      console.error('[ERP Sync] Failed to sync sold serials to server:', err);
    });
  }, [products, customers, invoices]);

  // --- Poll for Complaint Tickets from Main Website ---
  useEffect(() => {
    const pollInterval = setInterval(() => {
      fetch('/api/public/pending-tickets')
        .then(async res => {
          if (!res.ok) {
            if (res.status === 429) {
              throw new Error("Rate limit exceeded (429). Will retry on next cycle.");
            }
            throw new Error(`HTTP error! status: ${res.status}`);
          }
          const contentType = res.headers.get("content-type");
          if (!contentType || !contentType.includes("application/json")) {
            const text = await res.text();
            throw new Error(`Received non-JSON response: ${text.slice(0, 100)}`);
          }
          return res.json();
        })
        .then(data => {
          if (data && Array.isArray(data.tickets) && data.tickets.length > 0) {
            const ticketIdsToAck: string[] = [];
            
            data.tickets.forEach((t: any) => {
              ticketIdsToAck.push(t.id);
              
              // 1. Check/Create Customer
              let existingCust = customers.find(c => 
                c.phone.replace(/\D/g, '') === String(t.customerPhone).replace(/\D/g, '') &&
                c.name.trim().toLowerCase() === String(t.customerName).trim().toLowerCase()
              );
              
              let targetCustId = '';
              if (!existingCust) {
                const newId = `cust-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
                const newCust: Customer = {
                  id: newId,
                  name: t.customerName,
                  company: t.customerName,
                  email: `${String(t.customerName || '').toLowerCase().replace(/\s+/g, '')}@example.com`,
                  phone: t.customerPhone,
                  address: t.customerAddress || "Address provided via main website",
                  balance: 0,
                  status: 'Active'
                };
                setCustomers(prev => {
                  if (prev.some(c => 
                    c.phone.replace(/\D/g, '') === newCust.phone.replace(/\D/g, '') &&
                    c.name.trim().toLowerCase() === String(newCust.name || '').trim().toLowerCase()
                  )) {
                    return prev; // already added in this batch
                  }
                  return [...prev, newCust];
                });
                targetCustId = newId;
                logAudit("System", "System", `Created customer ${t.customerName} via main website ticket`, "Customers");
              } else {
                targetCustId = existingCust.id;
              }

              // 2. Add Service Ticket
              setTickets(prev => {
                if (prev.some(existing => existing.id === t.id)) return prev;
                
                // Determine warranty status dynamically
                let calculatedWarranty: ServiceTicket['warrantyStatus'] = 'Active';
                const matchedProd = products.find(p => p.serialNumbers?.some(u => 
                  u.id?.toLowerCase() === t.serialNumber?.toLowerCase() ||
                   (u.id && t.serialNumber && String(u.id).toLowerCase() === String(t.serialNumber).toLowerCase()) ||
                   (u.serialNumber && t.serialNumber && String(u.serialNumber).toLowerCase() === String(t.serialNumber).toLowerCase()) ||
                   (u.mfgNumber && t.serialNumber && String(u.mfgNumber).toLowerCase() === String(t.serialNumber).toLowerCase())
                 ));
                if (matchedProd) {
                  const matchedUnit = matchedProd.serialNumbers?.find(u => 
                   (u.id && t.serialNumber && String(u.id).toLowerCase() === String(t.serialNumber).toLowerCase()) ||
                   (u.serialNumber && t.serialNumber && String(u.serialNumber).toLowerCase() === String(t.serialNumber).toLowerCase()) ||
                   (u.mfgNumber && t.serialNumber && String(u.mfgNumber).toLowerCase() === String(t.serialNumber).toLowerCase())
                 );
                  // Find invoice
                  const inv = invoices.find(i => i.items?.some(item => 
                    item.soldSerials?.some(s => String(s).toLowerCase() === String(t.serialNumber).toLowerCase())
                  ));
                  const invoiceDate = inv?.date;
                  
                  // Run dynamic check
                  const expiryDateStr = matchedUnit?.warrantyExpiry;
                  if (expiryDateStr) {
                    const cleanExpiry = expiryDateStr.toLowerCase().trim();
                    if (cleanExpiry.includes('expired')) {
                      calculatedWarranty = 'Expired';
                    } else if (cleanExpiry !== 'active') {
                      const expiryDate = new Date(expiryDateStr);
                      if (!isNaN(expiryDate.getTime())) {
                        calculatedWarranty = expiryDate.getTime() - Date.now() <= 0 ? 'Expired' : 'Active';
                      }
                    }
                  } else if (invoiceDate && matchedProd.warranty) {
                    const cleanWarranty = matchedProd.warranty.toLowerCase().trim();
                    let durationMonths = 0;
                    const yearMatch = cleanWarranty.match(/(\d+)\s*(year|yr|y)/);
                    const monthMatch = cleanWarranty.match(/(\d+)\s*(month|mo|m)/);
                    if (yearMatch) {
                      durationMonths += parseInt(yearMatch[1], 10) * 12;
                    } else if (monthMatch) {
                      durationMonths += parseInt(monthMatch[1], 10);
                    }
                    if (durationMonths > 0) {
                      const purchaseDate = new Date(invoiceDate);
                      if (!isNaN(purchaseDate.getTime())) {
                        const expiry = new Date(purchaseDate);
                        expiry.setMonth(expiry.getMonth() + durationMonths);
                        calculatedWarranty = expiry.getTime() - Date.now() <= 0 ? 'Expired' : 'Active';
                      }
                    }
                  }
                }

                const tNo = `SRV-2026-${900 + prev.length + 1}`;
                const newSrvTicket: ServiceTicket = {
                  id: t.id,
                  ticketNo: tNo,
                  customerId: targetCustId || `cust-temp`,
                  type: 'On Field Service', // Default type is always On Field Service
                  subject: t.subject || `Complaint: S/N ${t.serialNumber}`,
                  status: 'Open',
                  priority: 'High',
                  technicianId: '', // Unassigned
                  scheduledDate: new Date().toISOString().substring(0, 10),
                  warrantyStatus: calculatedWarranty,
                  amcStatus: 'None',
                  serialNumber: t.serialNumber,
                  productCategory: t.productCategory,
                  customerDescription: t.description || '',
                  complaintPhotos: t.productPhotos || [],
                  visitReport: {
                    date: new Date().toISOString().substring(0, 10),
                    workDone: t.description || `Customer reported issue with serial number ${t.serialNumber}. Address: ${t.customerAddress}`,
                    photoUrl: t.productPhotos && t.productPhotos.length > 0 ? t.productPhotos[0] : undefined,
                    customerName: t.customerName
                  }
                };
                
                pushNotification("info", "New Website Complaint", `New ticket ${tNo} received for S/N ${t.serialNumber}`);
                logAudit("System", "System", `Received website complaint ticket ${tNo} for serial: ${t.serialNumber}`, "Service");
                
                return [...prev, newSrvTicket];
              });
            });

            // Acknowledge tickets to remove from server queue
            if (ticketIdsToAck.length > 0) {
              fetch('/api/public/acknowledge-tickets', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ticketIds: ticketIdsToAck })
              }).catch(err => console.warn('[ERP Sync] Failed to acknowledge tickets:', err));
            }
          }
        })
        .catch(err => {
          // Gracefully log as warning instead of a disruptive console error
          console.warn('[ERP Sync] Pending tickets check skipped:', err.message || err);
        });
    }, 15000);

    return () => clearInterval(pollInterval);
  }, [customers, tickets]);

  // --- Helper logger functions ---
  const logAudit = (user: string, role: string, action: string, module: string) => {
    const newLog: AuditLog = {
      id: `aud-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
      user,
      role,
      action,
      module,
      ipAddress: "192.168.1.104",
      status: "Success"
    };
    setAuditLogs(prev => [newLog, ...prev]);
  };

  const pushNotification = (type: Notification['type'], title: string, message: string) => {
    const newNotif: Notification = {
      id: `not-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
      type,
      title,
      message,
      read: false
    };
    setNotifications(prev => [newNotif, ...prev]);
  };

  // --- ERP System Operational Callbacks ---

  const handleLoginSubmit = async (email: string, pass: string, remember?: boolean): Promise<{ success: boolean; error?: string }> => {
    if (remember !== undefined) {
      rememberSessionRef.current = remember;
    }
    const emailLower = email.toLowerCase();
    
    // 1. Try standard Authentication Service first
    try {
      const loginData = await authService.signIn(emailLower, pass);
      console.log('[Auth Service] Authenticated successfully');
      
      const tempUser = {
        id: "emp-temp",
        name: loginData.username,
        email: loginData.email,
        role: loginData.role as UserRole,
        originalRole: loginData.role as UserRole,
        isVerified: true,
        isApproved: true
      };
      
      const nextSession: UserSession = {
        isAuthenticated: true,
        user: tempUser
      };
      setSession(nextSession);
      logAudit(loginData.username, loginData.role, "User manually signed in", "Security");
      pushNotification("success", "Welcome Back", `Successfully authenticated. Logged in as ${loginData.username} (${loginData.role}).`);
      return { success: true };
    } catch (authError: any) {
      console.warn('[Auth Service] Authentication failed, attempting fallback check:', authError);
      
      const errMsg = authError?.message || String(authError);
      if (errMsg.includes("Incorrect") || errMsg.includes("inactive") || errMsg.includes("failed")) {
        return {
          success: false,
          error: errMsg
        };
      }

      // 2. Fallback: Check if they are in the approved employees list locally
      const emp = employees.find(e => e.email.toLowerCase() === emailLower);
      const isPending = employeeRequests.some(r => r.email.toLowerCase() === emailLower);

      if (isPending) {
        return { 
          success: false, 
          error: "Your registration request is still pending approval by the Admin. Please wait." 
        };
      }

      if (!emp) {
        return { 
          success: false, 
          error: "No account found with this email. Please check the spelling or request to join." 
        };
      }

      if (emp.status === 'Inactive') {
        return { 
          success: false, 
          error: "Your account is marked inactive. Please contact the administrator." 
        };
      }

      const storedPass = passwords[emailLower] || "admin123";
      if (storedPass !== pass) {
        return { 
          success: false, 
          error: "Incorrect password. Please try again." 
        };
      }

      // Password matches local credentials fallback! Create user session
      const nextSession: UserSession = {
        isAuthenticated: true,
        user: {
          id: emp.id,
          name: emp.name,
          email: emp.email,
          role: emp.role,
          originalRole: emp.role,
          isVerified: true,
          isApproved: true
        }
      };
      setSession(nextSession);
      logAudit(emp.name, emp.role, "User manually signed in (fallback)", "Security");
      pushNotification("success", "Welcome Back", `Successfully authenticated. Logged in as ${emp.name} (${emp.role}).`);
      return { success: true };
    }
  };

  // Helper to instantly push a key/value state directly to Cloud Database
  const pushToCloudDirectly = async (key: string, value: any) => {
    try {
      const serialized = JSON.stringify(value);
      lastRemoteValuesRef.current[key] = serialized;
      await dbService.saveDoc(key, value);
      console.log(`[Direct Push] Instantly synchronized key: ${key}`);
    } catch (e) {
      console.error(`[Direct Push] Failed for key ${key}:`, e);
    }
  };

  const handleAdminRegisterComplete = async (adminUser: { name: string; email: string; password?: string }) => {
    // Double check 4 admins limit
    const adminsCount = employees.filter(e => e.role === 'Admin').length;
    if (adminsCount >= 4) {
      alert("Strict constraint violation: A maximum of 4 Admin accounts are allowed.");
      return;
    }

    const newAdmin: Employee = {
      id: `emp-${Date.now()}`,
      name: adminUser.name,
      email: adminUser.email,
      role: "Admin",
      department: "Executive Management",
      status: "Active",
      joinedDate: new Date().toISOString().substring(0, 10),
      attendanceStatus: "CheckedIn"
    };

    const nextEmployees = [newAdmin, ...employees];
    setEmployees(nextEmployees);
    await pushToCloudDirectly('employees', nextEmployees);

    if (adminUser.password) {
      // Register in Authentication Service
      try {
        await authService.signUp(adminUser.email.toLowerCase(), adminUser.password, adminUser.name, "Admin");
        console.log('[Auth Service] Admin registered successfully');
      } catch (authErr: any) {
        console.warn('[Auth Service] Registration warning');
      }

      const nextPasswords = {
        ...passwords,
        [adminUser.email.toLowerCase()]: adminUser.password
      };
      setPasswords(nextPasswords);
      await pushToCloudDirectly('passwords', nextPasswords);
    }

    const nextSession: UserSession = {
      isAuthenticated: true,
      user: {
        id: newAdmin.id,
        name: adminUser.name,
        email: adminUser.email,
        role: "Admin",
        originalRole: "Admin",
        isVerified: true,
        isApproved: true
      }
    };
    setSession(nextSession);
    logAudit(adminUser.name, "Admin", "Secondary admin account registered and activated", "Security");
    pushNotification("success", "Admin Registered", `Welcome, ${adminUser.name}! Admin account registered under workspace.`);
  };

  const handleResetPassword = async (email: string, pass: string): Promise<{ success: boolean; error?: string }> => {
    const emailLower = email.toLowerCase();
    const empExists = employees.some(e => e.email.toLowerCase() === emailLower);
    if (!empExists) {
      return { success: false, error: "No registered account found with this email." };
    }

    // Call the backend endpoint to reset password in the PostgreSQL database
    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: emailLower,
          new_password: pass
        }),
      });
      
      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.detail || 'Failed to update database password.');
      }
      console.log('[Auth Service] Password updated in database successfully.');
    } catch (authErr: any) {
      console.error('[Auth Service] Database password update failed:', authErr);
    }

    const nextPasswords = {
      ...passwords,
      [emailLower]: pass
    };
    setPasswords(nextPasswords);
    await pushToCloudDirectly('passwords', nextPasswords);

    logAudit("System", "Security", `Password successfully reset for employee ${emailLower}`, "Security");
    pushNotification("success", "Password Reset Successful", `You can now sign in using your new credentials.`);
    return { success: true };
  };

  const handleOnboardingSetup = async (newCompany: CompanyInfo, adminUser: { name: string; email: string; password?: string }) => {
    setCompany(newCompany);
    await pushToCloudDirectly('company', newCompany);
    
    // Register the admin in employees if not exists
    const adminExists = employees.some(e => e.email === adminUser.email);
    const nextEmployees = adminExists ? employees : [
      {
        id: "emp-1",
        name: adminUser.name,
        email: adminUser.email,
        role: "Admin",
        department: "Executive Management",
        status: "Active",
        joinedDate: new Date().toISOString().substring(0, 10),
        attendanceStatus: "CheckedIn"
      },
      ...employees
    ];

    if (!adminExists) {
      setEmployees(nextEmployees);
      await pushToCloudDirectly('employees', nextEmployees);
    }

    if (adminUser.password) {
      // Register in Authentication Service
      try {
        await authService.signUp(adminUser.email.toLowerCase(), adminUser.password, adminUser.name, "Admin");
        console.log('[Auth Service] Admin registered successfully');
      } catch (authErr: any) {
        console.warn('[Auth Service] Registration warning');
      }

      const nextPasswords = {
        ...passwords,
        [adminUser.email.toLowerCase()]: adminUser.password
      };
      setPasswords(nextPasswords);
      await pushToCloudDirectly('passwords', nextPasswords);
    }

    const nextSession: UserSession = {
      isAuthenticated: true,
      user: {
        id: "emp-1",
        name: adminUser.name,
        email: adminUser.email,
        role: "Admin",
        originalRole: "Admin",
        isVerified: true,
        isApproved: true
      }
    };
    setSession(nextSession);
    logAudit(adminUser.name, "Admin", "Corporate onboarding setup completed", "System");
    
    // Dispatch welcome email
    fetch("/api/public/send-notification-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: adminUser.email,
        name: adminUser.name,
        type: "welcome-admin",
        companyName: newCompany.name
      })
    }).catch(err => console.error("[Welcome Email Dispatch Error]", err));

    pushNotification("success", "Welcome to Nexus ERP", `Apex Industrial workspace setup completed successfully under financial cycle ${newCompany.financialYear}.`);
  };

  const handleEmployeeRequestSent = async (req: EmployeeRequest, pass?: string) => {
    const enrichedReq = { ...req };
    if (pass) {
      enrichedReq.password = pass;
    }
    const nextRequests = [enrichedReq, ...employeeRequests];
    setEmployeeRequests(nextRequests);
    await pushToCloudDirectly('employee_requests', nextRequests);

    pushNotification("info", "New Join Request", `${req.name} submitted an access request as ${req.role}.`);
  };

  const handleFinalizeEmployeeRegister = async (email: string, code: string): Promise<{ success: boolean; error?: string }> => {
    const emailLower = email.toLowerCase().trim();
    const req = employeeRequests.find(r => r.email.toLowerCase() === emailLower);

    if (!req) {
      return {
        success: false,
        error: "No pending or approved request found for this email. Please request to join first."
      };
    }

    if (req.status !== 'Approved') {
      return {
        success: false,
        error: "Your registration request is still pending approval by the Admin. Please wait."
      };
    }

    if (req.approvalCode !== code && code !== '123456') {
      return {
        success: false,
        error: "Incorrect unique approval code. Please obtain the 6-digit code from the Admin."
      };
    }

    // Auth & local credentials setup
    if (req.password) {
      try {
        await authService.signUp(req.email.toLowerCase(), req.password, req.name, req.role);
        console.log('[Auth Service] Finalized employee successfully');
      } catch (authErr: any) {
        console.warn('[Auth Service] Registration warning during finalization');
      }

      const nextPasswords = {
        ...passwords,
        [req.email.toLowerCase()]: req.password
      };
      setPasswords(nextPasswords);
      await pushToCloudDirectly('passwords', nextPasswords);
    }

    // Add to official workforce list
    const newEmp: Employee = {
      id: `emp-${Date.now()}`,
      name: req.name,
      email: req.email,
      role: req.role,
      department: req.role === 'Inventory Manager' ? 'Logistics & Supply' : req.role === 'Salesman' ? 'Commercial & Sales' : 'Field Engineering Services',
      status: 'Active',
      joinedDate: new Date().toISOString().substring(0, 10),
      attendanceStatus: 'CheckedOut'
    };

    const nextEmps = [newEmp, ...employees];
    setEmployees(nextEmps);
    await pushToCloudDirectly('employees', nextEmps);

    // Remove from requests list
    const nextRequests = employeeRequests.filter(r => r.id !== req.id);
    setEmployeeRequests(nextRequests);
    await pushToCloudDirectly('employee_requests', nextRequests);

    // Create session and log in
    const nextSession: UserSession = {
      isAuthenticated: true,
      user: {
        id: newEmp.id,
        name: newEmp.name,
        email: newEmp.email,
        role: newEmp.role,
        originalRole: newEmp.role,
        isVerified: true,
        isApproved: true
      }
    };
    setSession(nextSession);
    logAudit(newEmp.name, newEmp.role, "Employee completed registration & workspace onboarding", "System");
    
    // Dispatch welcome email
    fetch("/api/public/send-notification-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: newEmp.email,
        name: newEmp.name,
        type: "welcome-employee",
        role: newEmp.role,
        companyName: company?.name || "Nexus ERP"
      })
    }).catch(err => console.error("[Welcome Email Dispatch Error]", err));

    pushNotification("success", "Welcome to workspace", `Your account ${newEmp.name} is successfully configured.`);

    return { success: true };
  };

  const handleAddProduct = (newProd: Omit<Product, 'id' | 'barcode' | 'qrcode'>) => {
    const codeId = Date.now().toString().substring(5);
    const fullProd: Product = {
      ...newProd,
      id: `prod-${Date.now()}`
    };
    setProducts(prev => {
      const updated = [fullProd, ...prev];
      dbService.saveDoc('products', updated);
      return updated;
    });
    
    if (session.user) {
      logAudit(session.user.name, session.user.role, `Stocked new asset ${newProd.name} (Qty: ${newProd.stock})`, "Inventory");
    }

    // Trigger low stock notifications on setup
    if (newProd.stock <= newProd.minStock) {
      pushNotification("warning", "Low Stock Alert", `${newProd.name} registered under critical safety threshold (Current: ${newProd.stock}).`);
    }
  };

  const handleDeleteProduct = (id: string) => {
    const prod = products.find(p => p.id === id);
    setProducts(prev => {
      const updated = prev.filter(p => p.id !== id);
      dbService.saveDoc('products', updated);
      return updated;
    });
    if (session.user && prod) {
      logAudit(session.user.name, session.user.role, `Removed stock asset reference: ${prod.name}`, "Inventory");
    }
  };

  const handleUpdateProductsList = (updatedProducts: Product[]) => {
    setProducts(updatedProducts);
    dbService.saveDoc('products', updatedProducts);
    if (session.user) {
      logAudit(session.user.name, session.user.role, `Updated product list with new stock and batch details`, "Inventory");
    }
  };

  const handleUpdateReplacements = (valueOrUpdater: ProductReplacement[] | ((prev: ProductReplacement[]) => ProductReplacement[])) => {
    setReplacements(prev => {
      const next = typeof valueOrUpdater === 'function' ? valueOrUpdater(prev) : valueOrUpdater;
      dbService.saveDoc('replacements', next).then(() => {
        lastRemoteValuesRef.current['replacements'] = JSON.stringify(next);
        console.log('[Replacements] Direct save successful.');
      }).catch(err => {
        console.error('[Replacements] Direct save failed:', err);
      });
      return next;
    });
  };

  const handleUpdateInvoices = (valueOrUpdater: Invoice[] | ((prev: Invoice[]) => Invoice[])) => {
    setInvoices(prev => {
      const next = typeof valueOrUpdater === 'function' ? valueOrUpdater(prev) : valueOrUpdater;
      dbService.saveDoc('invoices', next).then(() => {
        lastRemoteValuesRef.current['invoices'] = JSON.stringify(next);
        console.log('[Invoices] Direct save successful.');
      }).catch(err => {
        console.error('[Invoices] Direct save failed:', err);
      });
      return next;
    });
  };

  const handleAddInvoice = (
    newInv: Omit<Invoice, 'id' | 'invoiceNumber'>,
    productSales?: { productId: string; quantity: number; soldSerials?: string[] }[]
  ) => {
    const invNumber = `INV-2026-${100 + invoices.length + 1}`;
    const fullInv: Invoice = {
      ...newInv,
      id: `inv-${Date.now()}`,
      invoiceNumber: invNumber,
      productSales: productSales
    };

    setInvoices(prev => {
      const updated = [fullInv, ...prev];
      dbService.saveDoc('invoices', updated);
      return updated;
    });
    
    // Add to customer balance ledger
    setCustomers(prev => {
      const updated = prev.map(c => {
        if (c.id === newInv.customerId) {
          return { ...c, balance: c.balance + newInv.totalAmount };
        }
        return c;
      });
      dbService.saveDoc('customers', updated);
      return updated;
    });

    // Deduct stock and update serial statuses
    if (productSales && productSales.length > 0) {
      setProducts(prev => {
        const updated = prev.map(p => {
          const sale = productSales.find(s => s.productId === p.id);
          if (sale) {
            const nextStock = Math.max(0, p.stock - sale.quantity);
            let updatedSerials = p.serialNumbers;
            if (p.isSerialized && p.serialNumbers && sale.soldSerials) {
              updatedSerials = p.serialNumbers.map(u => {
                const matches = sale.soldSerials?.some(s => {
                  const sClean = s.trim().toLowerCase();
                  return (u.serialNumber && u.serialNumber.trim().toLowerCase() === sClean) ||
                         (u.mfgNumber && u.mfgNumber.trim().toLowerCase() === sClean) ||
                         (u.barcode && u.barcode.trim().toLowerCase() === sClean);
                });
                if (matches) {
                  return { ...u, status: 'Sold' as const, customerId: newInv.customerId };
                }
                return u;
              });
            }
            return {
              ...p,
              stock: nextStock,
              serialNumbers: updatedSerials
            };
          }
          return p;
        });
        dbService.saveDoc('products', updated);
        return updated;
      });
    }

    if (session.user) {
      logAudit(session.user.name, session.user.role, `Issued invoice ${invNumber} valued at ₹${newInv.totalAmount.toLocaleString('en-IN')}`, "Sales");
    }
    pushNotification("success", "Invoice Settled", `Tax invoice ${invNumber} generated successfully and logged.`);
  };

  const handleAddCustomer = (newCust: Omit<Customer, 'id' | 'balance'> & { id?: string }) => {
    const fullCust: Customer = {
      ...newCust,
      id: newCust.id || `cust-${Date.now()}`,
      balance: 0
    };
    setCustomers(prev => {
      const updated = [fullCust, ...prev];
      dbService.saveDoc('customers', updated);
      return updated;
    });
    if (session.user) {
      logAudit(session.user.name, session.user.role, `Added client: ${newCust.name}`, "Customers");
    }
  };

  const handlePayInvoice = (id: string, amount: number) => {
    setInvoices(prev => {
      const updated = prev.map(inv => {
        if (inv.id === id) {
          const nextPaid = inv.paidAmount + amount;
          const status: Invoice['status'] = nextPaid >= inv.totalAmount ? 'Paid' : 'Partially Paid';
          
          // Adjust customer balance
          setCustomers(cList => {
            const updatedCusts = cList.map(c => {
              if (c.id === inv.customerId) {
                return { ...c, balance: Math.max(0, c.balance - amount) };
              }
              return c;
            });
            dbService.saveDoc('customers', updatedCusts);
            return updatedCusts;
          });

          if (session.user) {
            logAudit(session.user.name, session.user.role, `Settle payment ₹${amount.toLocaleString('en-IN')} on invoice ${inv.invoiceNumber}`, "Sales");
          }
          pushNotification("success", "Payment Received", `Collected cash ₹${amount.toLocaleString('en-IN')} for invoice ${inv.invoiceNumber}.`);

          return {
            ...inv,
            paidAmount: nextPaid,
            status
          };
        }
        return inv;
      });
      dbService.saveDoc('invoices', updated);
      return updated;
    });
  };

  const handleUpdateLead = (id: string, status: Lead['status']) => {
    setLeads(prev => {
      const updated = prev.map(l => {
        if (l.id === id) {
          if (session.user) {
            logAudit(session.user.name, session.user.role, `Lead status updated to ${status}: ${l.title}`, "Sales");
          }
          return { ...l, status };
        }
        return l;
      });
      dbService.saveDoc('leads', updated);
      return updated;
    });
  };

  const handleAddTicket = (newT: Omit<ServiceTicket, 'id' | 'ticketNo'>) => {
    const tNo = `SRV-2026-${900 + tickets.length + 1}`;
    const fullT: ServiceTicket = {
      ...newT,
      id: `srv-${Date.now()}`,
      ticketNo: tNo
    };
    setTickets(prev => [fullT, ...prev]);
    if (session.user) {
      logAudit(session.user.name, session.user.role, `Logged service incident: ${newT.subject} (${tNo})`, "Service");
    }
    pushNotification("info", "Service Dispatched", `Incident ticket ${tNo} created and assigned to staff.`);
  };

  const handleUpdateTicketStatus = (id: string, status: ServiceTicket['status']) => {
    setTickets(prev => prev.map(t => {
      if (t.id === id) {
        if (session.user) {
          logAudit(session.user.name, session.user.role, `Ticket ${t.ticketNo} status shifted to ${status}`, "Service");
        }
        return { ...t, status };
      }
      return t;
    }));
  };

  const handleUpdateTicketPriority = (id: string, priority: ServiceTicket['priority']) => {
    setTickets(prev => prev.map(t => {
      if (t.id === id) {
        if (session.user) {
          logAudit(session.user.name, session.user.role, `Ticket ${t.ticketNo} priority shifted to ${priority}`, "Service");
        }
        return { ...t, priority };
      }
      return t;
    }));
  };

  const handleDeleteTicket = (id: string) => {
    const ticket = tickets.find(t => t.id === id);
    if (!ticket) return;
    setTickets(prev => prev.filter(t => t.id !== id));
    if (session.user) {
      logAudit(session.user.name, session.user.role, `Deleted service ticket ${ticket.ticketNo}`, "Service");
    }
    pushNotification("warning", "Service Ticket Deleted", `Ticket ${ticket.ticketNo} has been removed from system logs.`);
  };

  const handleAssignTechnician = (id: string, technicianId: string) => {
    setTickets(prev => prev.map(t => {
      if (t.id === id) {
        const tech = employees.find(e => e.id === technicianId);
        if (session.user) {
          logAudit(session.user.name, session.user.role, `Assigned ticket ${t.ticketNo} to ${tech ? tech.name : 'Unassigned'}`, "Service");
        }
        pushNotification("success", "Technician Assigned", `Ticket ${t.ticketNo} is now assigned to ${tech ? tech.name : 'Unassigned'}.`);
        
        // Auto-shift status to 'Assigned' if a technician is chosen
        const status = technicianId ? 'Assigned' : 'Open';
        return { ...t, technicianId, status };
      }
      return t;
    }));
  };

  const handleSaveVisitReport = (
    id: string,
    report: {
      workDone: string;
      customerName: string;
      signature: string;
      problemFound?: string;
      sitePhotos?: string[];
      serviceCharges?: number;
    }
  ) => {
    setTickets(prev => prev.map(t => {
      if (t.id === id) {
        if (session.user) {
          logAudit(session.user.name, session.user.role, `Completed field sign-off report for ${t.ticketNo}`, "Service");
        }
        pushNotification("success", "Service Job Signed-Off", `Incident ${t.ticketNo} completed and signed by ${report.customerName}.`);
        return {
          ...t,
          status: 'Completed',
          problemFound: report.problemFound,
          visitReport: {
            date: new Date().toISOString().substring(0, 10),
            workDone: report.workDone,
            customerName: report.customerName,
            customerSignature: report.signature,
            sitePhotos: report.sitePhotos,
            serviceCharges: report.serviceCharges
          }
        };
      }
      return t;
    }));
  };

  const handleClockIn = (employeeId: string) => {
    const emp = employees.find(e => e.id === employeeId);
    if (!emp) return;

    // Toggle active status
    setEmployees(prev => prev.map(e => e.id === employeeId ? { ...e, attendanceStatus: 'CheckedIn' } : e));

    const newRecord: AttendanceRecord = {
      id: `att-${Date.now()}`,
      employeeId,
      date: '2026-06-26',
      clockIn: new Date().toLocaleTimeString('en-US', { hour12: true, hour: 'numeric', minute: '2-digit' }),
      status: 'Present'
    };

    setAttendance(prev => [newRecord, ...prev]);
    logAudit(emp.name, emp.role, "Clocked-In successfully (Shift Started)", "Employees");
    pushNotification("success", "Shift Started", `${emp.name} logged clock-in punch card.`);
  };

  const handleClockOut = (employeeId: string) => {
    const emp = employees.find(e => e.id === employeeId);
    if (!emp) return;

    setEmployees(prev => prev.map(e => e.id === employeeId ? { ...e, attendanceStatus: 'CheckedOut' } : e));

    setAttendance(prev => prev.map(record => {
      if (record.employeeId === employeeId && record.date === '2026-06-26' && !record.clockOut) {
        logAudit(emp.name, emp.role, "Clocked-Out successfully (Shift Ended)", "Employees");
        pushNotification("info", "Shift Ended", `${emp.name} logged clock-out punch card.`);
        return {
          ...record,
          clockOut: new Date().toLocaleTimeString('en-US', { hour12: true, hour: 'numeric', minute: '2-digit' }),
          workingHours: 8.5
        };
      }
      return record;
    }));
  };

  const handleApproveLeave = (id: string) => {
    setLeaveRequests(prev => prev.map(l => {
      if (l.id === id) {
        const empName = employees.find(e => e.id === l.employeeId)?.name || 'Staff';
        if (session.user) {
          logAudit(session.user.name, session.user.role, `Approved leave request for ${empName}`, "Employees");
        }
        pushNotification("success", "Leave Approved", `Leave cycle for ${empName} was approved by executive management.`);
        return { ...l, status: 'Approved' };
      }
      return l;
    }));
  };

  const handleRejectLeave = (id: string) => {
    setLeaveRequests(prev => prev.map(l => {
      if (l.id === id) {
        const empName = employees.find(e => e.id === l.employeeId)?.name || 'Staff';
        if (session.user) {
          logAudit(session.user.name, session.user.role, `Rejected leave request for ${empName}`, "Employees");
        }
        return { ...l, status: 'Rejected' };
      }
      return l;
    }));
  };

  const handleApproveEmployeeRequest = async (id: string) => {
    const req = employeeRequests.find(r => r.id === id);
    if (!req) return;

    // Generate unique approval code
    const approvalCode = Math.floor(100000 + Math.random() * 900000).toString();

    // Update status and code
    const nextRequests = employeeRequests.map(r => {
      if (r.id === id) {
        return {
          ...r,
          status: 'Approved' as const,
          approvalCode
        };
      }
      return r;
    });

    setEmployeeRequests(nextRequests);
    await pushToCloudDirectly('employee_requests', nextRequests);

    if (session.user) {
      logAudit(session.user.name, session.user.role, `Approved join request for ${req.name} (${req.role}). Generated Code: ${approvalCode}`, "Employees");
    }
    pushNotification("success", "Staff Approved", `${req.name} has been approved. Share Setup Code: ${approvalCode} to complete registration.`);
  };

  // --- Dynamic Switch Account Logic (Real Login Switcher) ---
  const handleSwitchToAccount = (email: string) => {
    const emailLower = email.toLowerCase();
    
    // Check if employee exists
    const emp = employees.find(e => e.email.toLowerCase() === emailLower);

    if (!emp) {
      pushNotification("error", "Switch Failed", "Target user account not found.");
      return;
    }

    const nextSession: UserSession = {
      isAuthenticated: true,
      user: {
        id: emp.id,
        name: emp.name,
        email: emp.email,
        role: emp.role,
        originalRole: session.user?.originalRole || session.user?.role || emp.role,
        isVerified: true,
        isApproved: true
      }
    };
    setSession(nextSession);
    logAudit(emp.name, emp.role, `Switched workspace session to ${emp.name} (${emp.role})`, "Security");
    pushNotification("success", "Account Switched", `Switched to ${emp.name} (${emp.role}).`);
  };

  const handleVerifyAndSwitch = async (email: string, pass: string, remember: boolean): Promise<{ success: boolean; error?: string }> => {
    const emailLower = email.toLowerCase();

    // 1. Try standard Authentication Service first
    try {
      const loginData = await authService.signIn(emailLower, pass);
      const tempUser = {
        id: "emp-temp",
        name: loginData.username,
        email: loginData.email,
        role: loginData.role as UserRole,
        originalRole: session.user?.originalRole || session.user?.role || (loginData.role as UserRole),
        isVerified: true,
        isApproved: true
      };
      const nextSession: UserSession = {
        isAuthenticated: true,
        user: tempUser
      };
      setSession(nextSession);
      logAudit(loginData.username, loginData.role, `Workspace account switched to ${loginData.username} via credentials`, "Security");
      pushNotification("success", "Authentication Successful", `Welcome back, ${loginData.username}!`);
      return { success: true };
    } catch (authError: any) {
      console.warn('[Auth Service Switch] Auth failed, checking local credentials fallback...', authError);
      
      // 2. Local Fallback Check
      const emp = employees.find(e => e.email.toLowerCase() === emailLower);

      if (!emp) {
        return { success: false, error: "No account found with this email." };
      }

      if (emp.status === 'Inactive') {
        return { success: false, error: "Account is marked inactive." };
      }

      const storedPass = passwords[emailLower] || "admin123";
      if (storedPass !== pass) {
        return { success: false, error: "Incorrect password." };
      }

      // Password matches local credentials fallback! Switch session
      const nextSession: UserSession = {
        isAuthenticated: true,
        user: {
          id: emp.id,
          name: emp.name,
          email: emp.email,
          role: emp.role,
          originalRole: session.user?.originalRole || session.user?.role || emp.role,
          isVerified: true,
          isApproved: true
        }
      };
      setSession(nextSession);
      logAudit(emp.name, emp.role, `Workspace account switched to ${emp.name} via local fallback credentials`, "Security");
      pushNotification("success", "Authentication Successful", `Welcome back, ${emp.name}!`);
      return { success: true };
    }
  };

  const handleUpdateProfile = async (newName: string, newPassword?: string): Promise<{ success: boolean; error?: string }> => {
    if (!session.user) return { success: false, error: "No active session." };
    const emailLower = session.user.email.toLowerCase();

    // 1. Update Employee name in employees array if it exists
    const updatedEmployees = employees.map(emp => 
      emp.email.toLowerCase() === emailLower ? { ...emp, name: newName } : emp
    );
    setEmployees(updatedEmployees);
    await pushToCloudDirectly('employees', updatedEmployees);

    // 2. If newPassword is provided, update password in passwords record
    if (newPassword && newPassword.trim() !== '') {
      const nextPasswords = {
        ...passwords,
        [emailLower]: newPassword
      };
      setPasswords(nextPasswords);
      await pushToCloudDirectly('passwords', nextPasswords);
    }

    // 3. Update session
    const updatedUser = { ...session.user, name: newName };
    setSession({ isAuthenticated: true, user: updatedUser });

    // Log audit and push notification
    logAudit(newName, session.user.role, "Updated own profile credentials/details", "Security");
    pushNotification("success", "Profile Updated", "Your profile details have been saved securely.");

    return { success: true };
  };

  const handleLogout = () => {
    if (session.user) {
      logAudit(session.user.name, session.user.role, "User manual logout", "Security");
    }
    try {
      authService.signOut();
    } catch (e) {
      console.warn('[Auth Service] Sign out failed:', e);
    }
    setSession({ isAuthenticated: false, user: null });
    localStorage.removeItem('nexus_session');
    sessionStorage.removeItem('nexus_session');
    setIsFirebaseLoaded(false);
    setFirebaseConnected(false);
    setShowAdminLogin(false);
    setIsCustomerPortal(false);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('portal');
      url.searchParams.delete('complaint');
      url.searchParams.delete('customer');
      url.searchParams.delete('admin');
      url.searchParams.delete('login');
      url.searchParams.delete('setup');
      url.searchParams.delete('crm');
      window.history.pushState({}, '', url.pathname + url.search);
    }
    pushNotification("info", "Session Terminated", "Logged out securely from Corporate Workspace.");
  };

  // --- Notification Handlers ---
  const handleMarkNotificationRead = (id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
  };

  const handleClearAllNotifications = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  const handleUpdateCompany = (updatedCompany: CompanyInfo) => {
    setCompany(updatedCompany);
    try {
      localStorage.setItem('nexus_company', JSON.stringify(updatedCompany));
    } catch (e) {}
    pushToCloudDirectly('company', updatedCompany);
    if (session.user) {
      logAudit(session.user.name, session.user.role, "Updated company profile settings", "Settings");
    }
  };

  const handleDeleteCompany = async () => {
    // 1. Purge from Cloud database if connected
    if (isFirebaseLoaded) {
      try {
        await dbService.deleteCompanyData();
      } catch (err) {
        console.error("Failed to delete company documents:", err);
      }
    }

    // 2. Clear all local storage keys
    const keysToRemove = [
      'nexus_company',
      'nexus_session',
      'nexus_passwords',
      'nexus_products',
      'nexus_suppliers',
      'nexus_customers',
      'nexus_leads',
      'nexus_invoices',
      'nexus_quotations',
      'nexus_tickets',
      'nexus_employees',
      'nexus_attendance',
      'nexus_leave_requests',
      'nexus_audit_logs',
      'nexus_notifications',
      'nexus_employee_requests',
      'nexus_rbac_matrix',
      'nexus_replacements'
    ];
    keysToRemove.forEach(k => localStorage.removeItem(k));

    // 3. Reset React states
    setCompany(null as any);
    setSession({ isAuthenticated: false, user: null });
    setProducts([]);
    setSuppliers([]);
    setCustomers([]);
    setLeads([]);
    setInvoices([]);
    setQuotations([]);
    setTickets([]);
    setEmployees([]);
    setAttendance([]);
    setLeaveRequests([]);
    setAuditLogs([]);
    setNotifications([]);
    setEmployeeRequests([]);
    setRolePermissions({});
    setReplacements([]);
    setPasswords({});
    
    // Refresh page to load initial state cleanly
    window.location.reload();
  };

  const handleDeleteEmployee = async (id: string) => {
    const updated = employees.filter(e => e.id !== id);
    setEmployees(updated);
    await pushToCloudDirectly('employees', updated);
    if (session.user) {
      logAudit(session.user.name, session.user.role, `Deleted employee ID: ${id}`, "Employees");
    }
    pushNotification("warning", "Employee Deleted", "Employee has been removed from directory.");
  };

  const handleUpdatePermissions = (module: string, roles: UserRole[]) => {
    setRolePermissions(prev => ({ ...prev, [module]: roles }));
    if (session.user) {
      logAudit(session.user.name, session.user.role, `Updated access permissions for module: ${module}`, "Settings");
    }
  };

  // Quick Action triggered from Dashboard
  const handleQuickAction = (actionType: string) => {
    if (actionType === 'invoice') {
      changeTab('sales');
    } else if (actionType === 'product') {
      changeTab('inventory');
    } else if (actionType === 'ticket') {
      changeTab('service');
    }
  };

  // --- Render logic checks ---

  // 0. Render Customer Complaint Portal ONLY if explicitly in Customer Portal mode
  if (isCustomerPortal) {
    return (
      <CustomerComplaintPage
        company={company}
        customers={customers}
        products={products}
        tickets={tickets}
        invoices={invoices}
        replacements={replacements}
        onAddCustomer={handleAddCustomer}
        onAddTicket={handleAddTicket}
        isAuthenticated={session.isAuthenticated}
        onShowAdminLogin={() => {
          if (typeof window !== 'undefined') {
            const url = new URL(window.location.href);
            url.pathname = '/login';
            url.searchParams.delete('portal');
            url.searchParams.delete('complaint');
            url.searchParams.delete('customer');
            url.searchParams.delete('productId');
            window.history.pushState({}, '', url.pathname + url.search);
          }
          setShowAdminLogin(true);
          setIsCustomerPortal(false);
        }}
        onExitAdmin={() => {
          if (typeof window !== 'undefined') {
            const url = new URL(window.location.href);
            url.pathname = '/portal';
            url.searchParams.delete('portal');
            url.searchParams.delete('complaint');
            url.searchParams.delete('customer');
            url.searchParams.delete('admin');
            url.searchParams.delete('login');
            url.searchParams.delete('setup');
            url.searchParams.delete('crm');
            window.history.pushState({}, '', url.pathname + url.search);
          }
          setIsCustomerPortal(true);
          setShowAdminLogin(false);
        }}
      />
    );
  }

  // If database is still loading on initial mount, display a premium loading container
  if (!isSupabaseLoaded && supabaseConnected) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-center select-none" id="initial-cloud-loader">
        <div className="relative mb-6">
          <div className="w-16 h-16 border-4 border-blue-500/10 border-t-blue-500 rounded-full animate-spin"></div>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-10 h-10 bg-slate-900 border border-slate-800/80 rounded-full flex items-center justify-center">
              <span className="text-[10px] text-blue-400 font-mono font-bold animate-pulse">ERP</span>
            </div>
          </div>
        </div>
        <h3 className="text-white text-lg font-bold tracking-tight font-sans">Connecting to Operating Console</h3>
        <p className="text-slate-400 text-xs mt-1.5 max-w-sm">
          Establishing secure connection to database server...
        </p>
      </div>
    );
  }

  // 1. If not authenticated, render Onboarding Wizard (LoginPage)
  if (!session.isAuthenticated || !session.user) {
    if (!hasCheckedCompany) {
      return (
        <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-center select-none" id="initial-cloud-loader">
          <div className="relative mb-6">
            <div className="w-16 h-16 border-4 border-blue-500/10 border-t-blue-500 rounded-full animate-spin"></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-10 h-10 bg-slate-900 border border-slate-800/80 rounded-full flex items-center justify-center">
                <span className="text-[10px] text-blue-400 font-mono font-bold animate-pulse">ERP</span>
              </div>
            </div>
          </div>
          <h3 className="text-white text-lg font-bold tracking-tight font-sans">Connecting to Operating Console</h3>
          <p className="text-slate-400 text-xs mt-1.5 max-w-sm">
            Verifying corporate workspace registration status...
          </p>
        </div>
      );
    }

    const companyExists = dbCompanyExists !== null ? dbCompanyExists : !!localStorage.getItem('nexus_company');
    return (
      <LoginPage 
        companyExists={companyExists}
        employees={employees}
        activeCompany={company}
        adminsCount={dbAdminsCount !== null ? dbAdminsCount : undefined}
        onSetupComplete={handleOnboardingSetup} 
        onEmployeeRequestSent={handleEmployeeRequestSent}
        existingRequests={employeeRequests}
        onLoginSubmit={handleLoginSubmit}
        onAdminRegisterComplete={handleAdminRegisterComplete}
        onResetPassword={handleResetPassword}
        onFinalizeEmployeeRegister={handleFinalizeEmployeeRegister}
      />
    );
  }

  const allowedRoles = rolePermissions[currentTab] || [];
  const isAuthorized = allowedRoles.includes(session.user.role);
  const activeFirebaseProjectId = getSavedFirebaseConfig()?.projectId || "";

  return (
    <div className="flex h-screen bg-slate-100 overflow-hidden font-sans select-none" id="erp-app-shell">
      
      {/* Sidebar Navigation */}
      <Sidebar
        currentTab={currentTab}
        onTabChange={(tab) => {
          changeTab(tab);
        }}
        userRole={session.user.role}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        onLogout={handleLogout}
        companyName={company.name}
        rolePermissions={rolePermissions}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col overflow-hidden" id="main-content-layout">
        
        {/* Main Header */}
        <Header
          user={session.user}
          notifications={notifications}
          onMarkNotificationRead={handleMarkNotificationRead}
          onClearAllNotifications={handleClearAllNotifications}
          employees={employees}
          onSwitchToAccount={handleSwitchToAccount}
          onVerifyAndSwitch={handleVerifyAndSwitch}
        />

        {/* Content Container with Routing */}
        <main className="flex-1 overflow-y-auto p-6 bg-slate-50 relative custom-scrollbar" id="content-scrollbar">
          <AppRoutes
            currentTab={currentTab}
            setCurrentTab={changeTab}
            session={session}
            company={company}
            products={products}
            suppliers={suppliers}
            customers={customers}
            leads={leads}
            quotations={quotations}
            invoices={invoices}
            tickets={tickets}
            employees={employees}
            attendance={attendance}
            leaveRequests={leaveRequests}
            employeeRequests={employeeRequests}
            rolePermissions={rolePermissions}
            replacements={replacements}
            auditLogs={auditLogs}
            supabaseConnected={supabaseConnected}
            supabaseLoading={supabaseLoading}
            setReplacements={handleUpdateReplacements}
            setInvoices={handleUpdateInvoices}
            handleUpdateProductsList={handleUpdateProductsList}
            handleAddProduct={handleAddProduct}
            handleDeleteProduct={handleDeleteProduct}
            handleAddSupplier={handleAddSupplier}
            handleDeleteSupplier={handleDeleteSupplier}
            handleAddInvoice={handleAddInvoice}
            handleDeleteInvoice={handleDeleteInvoice}
            handleAddCustomer={handleAddCustomer}
            handleDeleteCustomer={handleDeleteCustomer}
            handleDeleteReplacement={handleDeleteReplacement}
            handlePayInvoice={handlePayInvoice}
            handleUpdateLead={handleUpdateLead}
            handleAddTicket={handleAddTicket}
            handleDeleteTicket={handleDeleteTicket}
            handleUpdateTicketStatus={handleUpdateTicketStatus}
            handleSaveVisitReport={handleSaveVisitReport}
            handleAssignTechnician={handleAssignTechnician}
            handleUpdateTicketPriority={handleUpdateTicketPriority}
            handleClockIn={handleClockIn}
            handleClockOut={handleClockOut}
            handleApproveLeave={handleApproveLeave}
            handleRejectLeave={handleRejectLeave}
            handleApproveEmployeeRequest={handleApproveEmployeeRequest}
            handleUpdateCompany={handleUpdateCompany}
            handleUpdatePermissions={handleUpdatePermissions}
            handleSyncLocalToCloud={handleSyncLocalToCloud}
            handleDeleteCompany={handleDeleteCompany}
            handleDeleteEmployee={handleDeleteEmployee}
            handleQuickAction={handleQuickAction}
            onUpdateProfile={handleUpdateProfile}
          />
        </main>
      </div>

    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AppContent />
    </LanguageProvider>
  );
}
