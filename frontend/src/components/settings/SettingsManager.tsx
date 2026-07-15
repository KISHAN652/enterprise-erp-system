/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  Building2, Shield, Settings, CheckCircle2, Save, 
  MapPin, Phone, Mail, Globe, Clock, Landmark,
  Database, Copy, Check, RefreshCw, CloudLightning
} from 'lucide-react';
import { CompanyInfo, UserRole } from '../../types';
import { useLanguage } from '../../utils/LanguageContext';

interface SettingsManagerProps {
  company: CompanyInfo;
  onUpdateCompany: (company: CompanyInfo) => void;
  rolePermissions: Record<string, UserRole[]>;
  onUpdatePermissions: (module: string, roles: UserRole[]) => void;
  // --- Firebase Props (keeps backward compatibility names for App.tsx compatibility) ---
  supabaseConnected: boolean;
  supabaseLoading: boolean;
  onSyncLocalToCloud: () => Promise<{ success: boolean; message: string }>;
  onDeleteCompany: () => Promise<void>;
}

export default function SettingsManager({
  company,
  onUpdateCompany,
  rolePermissions,
  onUpdatePermissions,
  supabaseConnected,
  supabaseLoading,
  onSyncLocalToCloud,
  onDeleteCompany
}: SettingsManagerProps) {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<'profile' | 'rbac'>('profile');

  // --- Firebase Connection Input States ---
  const [firebaseConfigInput, setFirebaseConfigInput] = useState(() => {
    const saved = localStorage.getItem('nexus_firebase_config');
    if (saved) {
      return saved;
    }
    // Generate placeholder or load from env if configured
    const envConfig = {
      apiKey: (import.meta as any).env.VITE_FIREBASE_API_KEY || '',
      authDomain: (import.meta as any).env.VITE_FIREBASE_AUTH_DOMAIN || '',
      projectId: (import.meta as any).env.VITE_FIREBASE_PROJECT_ID || '',
      storageBucket: (import.meta as any).env.VITE_FIREBASE_STORAGE_BUCKET || '',
      messagingSenderId: (import.meta as any).env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
      appId: (import.meta as any).env.VITE_FIREBASE_APP_ID || '',
      measurementId: (import.meta as any).env.VITE_FIREBASE_MEASUREMENT_ID || ''
    };
    if (envConfig.apiKey) {
      return JSON.stringify(envConfig, null, 2);
    }
    return '';
  });

  const [supabaseSaveSuccess, setSupabaseSaveSuccess] = useState(false);
  const [sqlCopied, setSqlCopied] = useState(false);
  const [syncingStatus, setSyncingStatus] = useState<{ loading: boolean; success?: boolean; message?: string }>({ loading: false });

  const handleSaveSupabaseConfig = (e: React.FormEvent) => {
    e.preventDefault();
    if (firebaseConfigInput.trim()) {
      try {
        // Validate if it is a correct JSON or JavaScript object syntax
        let cleaned = firebaseConfigInput.trim();
        // If they pasted a JS object without double quotes, try parsing or save as raw string
        // We will save it directly to nexus_firebase_config
        JSON.parse(cleaned);
        try {
          localStorage.setItem('nexus_firebase_config', cleaned);
        } catch (e) {}
        setSupabaseSaveSuccess(true);
        setTimeout(() => {
          setSupabaseSaveSuccess(false);
          window.location.reload();
        }, 1500);
      } catch (err) {
        alert('Invalid JSON config. Please make sure to enter a valid JSON object format containing apiKey, projectId, etc.');
      }
    } else {
      try {
        localStorage.removeItem('nexus_firebase_config');
      } catch (e) {}
      setSupabaseSaveSuccess(true);
      setTimeout(() => {
        setSupabaseSaveSuccess(false);
        window.location.reload();
      }, 1500);
    }
  };

  const triggerCloudSync = async () => {
    setSyncingStatus({ loading: true });
    try {
      const res = await onSyncLocalToCloud();
      setSyncingStatus({ loading: false, success: res.success, message: res.message });
    } catch (err: any) {
      setSyncingStatus({ loading: false, success: false, message: err?.message || 'Sync failed.' });
    }
  };

  const copySqlSchema = () => {
    const rules = `{
  "rules": {
    "nexus_erp_store": {
      ".read": "true",
      ".write": "true"
    }
  }
}`;
    navigator.clipboard.writeText(rules);
    setSqlCopied(true);
    setTimeout(() => setSqlCopied(false), 2000);
  };

  // --- Company Edit Form States ---
  const [name, setName] = useState(company.name);
  const [logo, setLogo] = useState(company.logo || '');
  const [gstNumber, setGstNumber] = useState(company.gstNumber);
  const [address, setAddress] = useState(company.address);
  const [phone, setPhone] = useState(company.phone);
  const [email, setEmail] = useState(company.email);
  const [website, setWebsite] = useState(company.website);
  const [businessCategory, setBusinessCategory] = useState(company.businessCategory);
  const [currency, setCurrency] = useState(company.currency);
  const [timezone, setTimezone] = useState(company.timezone);
  const [financialYear, setFinancialYear] = useState(company.financialYear);
  const [primaryColor, setPrimaryColor] = useState(company.primaryColor);
  const [accentColor, setAccentColor] = useState(company.accentColor);
  const [companyCode, setCompanyCode] = useState(company.companyCode || Math.random().toString(36).substring(2, 8).toUpperCase());

  const [saveSuccess, setSaveSuccess] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);

  const handleCopyCode = () => {
    navigator.clipboard.writeText(companyCode);
    setCodeCopied(true);
    setTimeout(() => setCodeCopied(false), 2000);
  };

  // Submit Company Updates
  const handleCompanyUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateCompany({
      name,
      logo,
      gstNumber,
      address,
      phone,
      email,
      website,
      businessCategory,
      currency,
      timezone,
      financialYear,
      primaryColor,
      accentColor,
      companyCode
    });

    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  // RBAC Permission Grid Toggle
  const togglePermission = (moduleName: string, role: UserRole) => {
    const currentRoles = rolePermissions[moduleName] || [];
    let updatedRoles: UserRole[] = [];

    if (currentRoles.includes(role)) {
      // Don't allow lock-out of admin from settings!
      if (moduleName === 'settings' && role === 'Admin') return;
      updatedRoles = currentRoles.filter(r => r !== role);
    } else {
      updatedRoles = [...currentRoles, role];
    }

    onUpdatePermissions(moduleName, updatedRoles);
  };

  const modulesList = [
    { id: 'dashboard', label: 'Dashboard Control Center' },
    { id: 'inventory', label: 'Inventory & Stock Management' },
    { id: 'sales', label: 'Sales & Invoices' },
    { id: 'customers', label: 'Client CRM' },
    { id: 'service', label: 'Field Services' },
    { id: 'employees', label: 'Workforce HR' },
    { id: 'reports', label: 'Executive Auditing Reports' },
    { id: 'settings', label: 'Administrative Settings' }
  ];

  const rolesList: UserRole[] = ['Admin', 'Inventory Manager', 'Salesman', 'Service Engineer'];

  return (
    <div className="space-y-6 font-sans select-none text-left" id="settings-manager-module">
      
      {/* Settings Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-200 pb-5">
        <div className="text-left">
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">{t('settings.title')}</h1>
          <p className="text-xs text-slate-400">{t('settings.subtitle')}</p>
        </div>
      </div>

      {/* Save Success Notifier */}
      {saveSuccess && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2 text-emerald-800 text-xs shadow-sm animate-bounce" id="settings-save-success">
          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          <span>{t('settings.save_success')}</span>
        </div>
      )}

      {/* Selector Side Tabs */}
      <div className="flex gap-3 border-b border-slate-200" id="settings-inner-tabs">
        <button
          id="btn-settings-profile-tab"
          onClick={() => setActiveTab('profile')}
          className={`px-5 py-3 text-xs font-semibold border-b-2 transition-all flex items-center gap-2 ${activeTab === 'profile' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
        >
          <Building2 className="w-4 h-4" />
          <span>{t('settings.company_profile')}</span>
        </button>

        <button
          id="btn-settings-rbac-tab"
          onClick={() => setActiveTab('rbac')}
          className={`px-5 py-3 text-xs font-semibold border-b-2 transition-all flex items-center gap-2 ${activeTab === 'rbac' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
        >
          <Shield className="w-4 h-4" />
          <span>{t('settings.rbac')}</span>
        </button>
      </div>

      {/* TAB 1: COMPANY PROFILE EDITOR */}
      {activeTab === 'profile' && (
        <div className="space-y-6">
          <form onSubmit={handleCompanyUpdate} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5" id="settings-profile-form">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {/* Name */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500 inline-flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5" /> Company Name
              </label>
              <input
                id="edit-company-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all"
              />
            </div>

            {/* GST */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500 inline-flex items-center gap-1">
                <Landmark className="w-3.5 h-3.5" /> GST / Corporate Registration ID
              </label>
              <input
                id="edit-company-gst"
                type="text"
                required
                value={gstNumber}
                onChange={(e) => setGstNumber(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all"
              />
            </div>

            {/* Company Code */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500 inline-flex items-center gap-1">
                <Shield className="w-3.5 h-3.5 text-blue-500" /> Company Verification Code
              </label>
              <div className="relative">
                <input
                  id="edit-company-code"
                  type="text"
                  required
                  value={companyCode}
                  onChange={(e) => setCompanyCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-3 pr-10 py-2 text-slate-800 text-xs font-mono font-bold tracking-wider outline-none focus:border-blue-500 focus:bg-white transition-all"
                  placeholder="CODE12"
                />
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="absolute right-2 top-1.5 p-1 hover:bg-slate-200 rounded text-slate-500 hover:text-slate-700 transition-colors cursor-pointer"
                  title="Copy Company Code"
                >
                  {codeCopied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {/* Category */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500">Business Operational Category</label>
              <input
                id="edit-company-category"
                type="text"
                required
                value={businessCategory}
                onChange={(e) => setBusinessCategory(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all"
              />
            </div>

            {/* Email */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500 inline-flex items-center gap-1">
                <Mail className="w-3.5 h-3.5" /> Corporate Operations Email
              </label>
              <input
                id="edit-company-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all"
              />
            </div>

            {/* Phone */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500 inline-flex items-center gap-1">
                <Phone className="w-3.5 h-3.5" /> Phone
              </label>
              <input
                id="edit-company-phone"
                type="text"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all"
              />
            </div>

            {/* Website */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500 inline-flex items-center gap-1">
                <Globe className="w-3.5 h-3.5" /> Corporate Website URL
              </label>
              <input
                id="edit-company-website"
                type="text"
                required
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all"
              />
            </div>

            {/* Currency */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500">System Base Currency</label>
              <select
                id="edit-company-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 transition-all"
              >
                <option>INR (₹)</option>
                <option>USD ($)</option>
                <option>EUR (€)</option>
                <option>GBP (£)</option>
              </select>
            </div>

            {/* Timezone */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500 inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" /> Corporate Timezone
              </label>
              <select
                id="edit-company-timezone"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 transition-all"
              >
                <option>UTC+05:30 (IST)</option>
                <option>UTC+00:00 (GMT)</option>
                <option>UTC-05:00 (EST)</option>
                <option>UTC+08:00 (SGT)</option>
              </select>
            </div>

            {/* FY */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500 font-mono">Financial Year Cycle</label>
              <select
                id="edit-company-fy"
                value={financialYear}
                onChange={(e) => setFinancialYear(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 transition-all"
              >
                <option>FY 2026-27</option>
                <option>FY 2027-28</option>
              </select>
            </div>

            {/* HQ Address */}
            <div className="sm:col-span-2 lg:col-span-3 space-y-1">
              <label className="text-xs font-semibold text-slate-500 inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" /> HQ Physical Address
              </label>
              <input
                id="edit-company-address"
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white transition-all"
              />
            </div>

            {/* Company Logo Upload */}
            <div className="sm:col-span-2 lg:col-span-3 space-y-1">
              <label className="text-xs font-semibold text-slate-500 block">Company Brand Logo</label>
              <div className="flex items-center gap-4 p-4 bg-slate-50 border border-slate-200 rounded-2xl">
                {logo ? (
                  <div className="relative group w-16 h-16 bg-white border border-slate-200 rounded-xl flex items-center justify-center overflow-hidden shadow-sm shrink-0">
                    <img src={logo} alt="Company Logo Preview" className="w-full h-full object-contain" />
                    <button
                      type="button"
                      onClick={() => setLogo('')}
                      className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-[10px] font-bold transition-opacity cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <div className="w-16 h-16 bg-slate-100 border border-dashed border-slate-300 rounded-xl flex flex-col items-center justify-center text-slate-400 text-[10px] font-bold shrink-0">
                    <span>No Logo</span>
                  </div>
                )}
                <div className="space-y-1.5 flex-1">
                  <input
                    type="file"
                    accept="image/*"
                    id="company-logo-uploader"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const reader = new FileReader();
                        reader.onload = (event) => {
                          if (event.target?.result) {
                            setLogo(event.target.result as string);
                          }
                        };
                        reader.readAsDataURL(file);
                      }
                    }}
                  />
                  <label
                    htmlFor="company-logo-uploader"
                    className="inline-flex items-center gap-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold py-1.5 px-3 rounded-lg text-xs transition-colors cursor-pointer shadow-sm active:scale-95"
                  >
                    <span>Upload Logo Image</span>
                  </label>
                  <p className="text-[10px] text-slate-400 leading-normal">
                    JPG, PNG or SVG formats. Suggested dimensions 256x256px.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-3">
            <button
              id="btn-save-company-settings"
              type="submit"
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold py-2 px-4 rounded-xl text-xs transition-colors shadow-md shadow-blue-600/10"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Profile Configuration</span>
            </button>
          </div>

          <div className="mt-8 border-t border-red-100 pt-6">
            <h4 className="text-xs font-bold text-red-600 uppercase tracking-wider mb-2">Danger Zone</h4>
            <div className="bg-red-50/50 border border-red-100 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-800">Reset Local Sandbox Data</p>
                <p className="text-[10px] text-slate-500 leading-relaxed">
                  This will completely clear your browser's local storage and delete all cached transactions, records, and products, restoring the system to a pristine, clean-slate state.
                </p>
              </div>
              <button
                id="btn-reset-sandbox-data"
                type="button"
                onClick={() => {
                  if (confirm("Are you sure you want to completely reset all sandbox data? This will clear all transactions, products, suppliers, customers, and restart the onboarding process.")) {
                    const keys = [
                      'nexus_company', 'nexus_session', 'nexus_products', 'nexus_suppliers',
                      'nexus_customers', 'nexus_leads', 'nexus_invoices', 'nexus_quotations',
                      'nexus_tickets', 'nexus_employees', 'nexus_attendance', 'nexus_leave_requests',
                      'nexus_audit_logs', 'nexus_notifications', 'nexus_employee_requests',
                      'nexus_rbac_matrix', 'nexus_passwords'
                    ];
                    keys.forEach(k => localStorage.removeItem(k));
                    window.location.reload();
                  }
                }}
                className="flex items-center gap-1.5 bg-red-600 hover:bg-red-500 text-white font-semibold py-2 px-4 rounded-xl text-xs transition-colors shadow-md shadow-red-600/10 shrink-0 self-start sm:self-auto"
              >
                <RefreshCw className="w-3.5 h-3.5 animate-spin-hover" />
                <span>Reset Sandbox</span>
              </button>
            </div>
          </div>
        </form>

        <div className="bg-rose-50/40 p-6 rounded-2xl border border-rose-100 shadow-sm space-y-4 text-left mt-6" id="settings-danger-zone">
          <div className="border-b border-rose-100 pb-3">
            <h3 className="text-sm font-bold text-rose-800 flex items-center gap-2">
              <Shield className="w-4 h-4 text-rose-600 animate-pulse" />
              <span>Danger Zone: Permanent Reset</span>
            </h3>
            <p className="text-[11px] text-rose-600/80">These actions are permanent and will also delete all files, users, and collections in your live database.</p>
          </div>

          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div className="space-y-1">
              <span className="block text-xs font-bold text-slate-800">Delete Corporate Company & Purge All Workspace Users</span>
              <p className="text-[11px] text-slate-400">
                This deletes the active company profile, and clears all inventory stock, customers, leads, invoices, service tickets, attendance, employee records, and credentials from both this browser and your live database.
              </p>
            </div>

            <button
              type="button"
              id="btn-delete-company-purge"
              onClick={async () => {
                if (confirm("⚠️ WARNING: Are you absolutely sure you want to delete this company and all its associated users, transactions, and settings? This will also permanently erase all records from your database! This action cannot be undone.")) {
                  const typedConfirm = prompt("To confirm deletion, please type 'DELETE' in all caps:");
                  if (typedConfirm === 'DELETE') {
                    await onDeleteCompany();
                  } else if (typedConfirm !== null) {
                    alert("Confirmation typed incorrectly. Workspace deletion cancelled.");
                  }
                }
              }}
              className="flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold py-2.5 px-5 rounded-xl text-xs transition-all hover:scale-[1.02] shadow-md shadow-rose-600/10 shrink-0"
            >
              <span>Delete Company & All Data</span>
            </button>
          </div>
        </div>
        </div>
      )}

      {/* TAB 2: RBAC MATRIX GRID */}
      {activeTab === 'rbac' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm" id="rbac-matrix-panel">
          
          <div className="p-4 bg-slate-50 border-b border-slate-200">
            <h3 className="text-xs font-bold text-slate-800">Dynamic RBAC Permission Ledger Matrix</h3>
            <p className="text-[10px] text-slate-400 mt-1">
              Dynamic RBAC Authorization control. Checking or unchecking modules instantly toggles access visibility and blocks unauthorized users in real time.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse" id="rbac-matrix-table">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50 text-[10px] text-slate-500 font-bold uppercase tracking-wider">
                  <th className="p-4">Operational Module</th>
                  {rolesList.map(role => (
                    <th key={role} className="p-4 text-center">{role}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                {modulesList.map(mod => {
                  const allowedRoles = rolePermissions[mod.id] || [];
                  return (
                    <tr key={mod.id} className="hover:bg-slate-50/50 transition-colors" id={`rbac-module-row-${mod.id}`}>
                      <td className="p-4 font-bold text-slate-800">{mod.label}</td>
                      {rolesList.map(role => {
                        const isChecked = allowedRoles.includes(role);
                        return (
                          <td key={role} className="p-4 text-center">
                            <input
                              type="checkbox"
                              id={`checkbox-rbac-${mod.id}-${role.toLowerCase().replace(' ', '-')}`}
                              checked={isChecked}
                              onChange={() => togglePermission(mod.id, role)}
                              className="w-4.5 h-4.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                            />
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="p-4 bg-slate-50 border-t border-slate-100 text-[10px] text-slate-400 font-mono">
            &bull; Admin retains locks on settings access to prevent workspace locking.
          </div>
        </div>
      )}

    </div>
  );
}
