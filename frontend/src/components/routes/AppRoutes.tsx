import React, { useState } from 'react';
import { ShieldAlert, Shield, Sparkles, Key, User, Mail, Save, AlertCircle, CheckCircle2, Check, Lock } from 'lucide-react';
import { 
  CompanyInfo, UserSession, EmployeeRequest,
  Product, Supplier, Customer, Lead, Quotation, Invoice,
  ServiceTicket, Employee, AttendanceRecord, LeaveRequest,
  AuditLog
} from '../../types';

import DashboardPage from '../../pages/Dashboard';
import InventoryPage from '../../pages/Inventory';
import SalesPage from '../../pages/Sales';
import CustomersPage from '../../pages/Customers';
import ServicePage from '../../pages/Service';
import EmployeePage from '../../pages/Employee';
import ReportsPage from '../../pages/Reports';
import SettingsPage from '../../pages/Settings';
import { useLanguage } from '../../utils/LanguageContext';

interface AppRoutesProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  session: UserSession;
  company: CompanyInfo;
  products: Product[];
  suppliers: Supplier[];
  customers: Customer[];
  leads: Lead[];
  quotations: Quotation[];
  invoices: Invoice[];
  tickets: ServiceTicket[];
  employees: Employee[];
  attendance: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  employeeRequests: EmployeeRequest[];
  rolePermissions: Record<string, string[]>;
  replacements: any[];
  auditLogs: AuditLog[];
  supabaseConnected: boolean;
  supabaseLoading: boolean;
  setReplacements: (repls: any[]) => void;
  setInvoices: React.Dispatch<React.SetStateAction<Invoice[]>>;
  handleUpdateProductsList: (products: Product[]) => void;
  handleAddProduct: (prod: Omit<Product, 'id'>) => Promise<boolean>;
  handleDeleteProduct: (id: string) => Promise<boolean>;
  handleAddSupplier: (sup: Omit<Supplier, 'id'>) => Promise<boolean>;
  handleDeleteSupplier: (id: string) => Promise<boolean>;
  handleAddInvoice: (inv: Omit<Invoice, 'id' | 'invoiceNumber'>, createdBy: string) => Promise<boolean>;
  handleAddCustomer: (cust: Omit<Customer, 'id'>) => Promise<boolean>;
  handleDeleteCustomer: (id: string) => void;
  handleDeleteInvoice: (id: string) => void;
  handleDeleteReplacement: (id: string) => void;
  handlePayInvoice: (invId: string) => Promise<boolean>;
  handleUpdateLead: (leadId: string, updates: Partial<Lead>) => Promise<boolean>;
  handleAddTicket: (t: Omit<ServiceTicket, 'id' | 'ticketId'>) => Promise<boolean>;
  handleDeleteTicket: (id: string) => void;
  handleUpdateTicketStatus: (id: string, status: string, notes?: string) => Promise<boolean>;
  handleSaveVisitReport: (ticketId: string, report: any) => Promise<boolean>;
  handleAssignTechnician: (ticketId: string, techEmail: string) => Promise<boolean>;
  handleUpdateTicketPriority?: (id: string, priority: ServiceTicket['priority']) => void;
  handleClockIn: () => Promise<boolean>;
  handleClockOut: () => Promise<boolean>;
  handleApproveLeave: (id: string) => Promise<boolean>;
  handleRejectLeave: (id: string) => Promise<boolean>;
  handleApproveEmployeeRequest: (reqId: string) => Promise<boolean>;
  handleUpdateCompany: (newComp: CompanyInfo) => Promise<boolean>;
  handleUpdatePermissions: (newPerms: Record<string, string[]>) => Promise<boolean>;
  handleSyncLocalToCloud: () => Promise<boolean>;
  handleDeleteCompany: () => Promise<boolean>;
  handleDeleteEmployee?: (id: string) => void;
  handleQuickAction: (action: string) => void;
  onUpdateProfile: (name: string, newPassword?: string) => Promise<{ success: boolean; error?: string }>;
}

export const AppRoutes: React.FC<AppRoutesProps> = ({
  currentTab,
  setCurrentTab,
  session,
  company,
  products,
  suppliers,
  customers,
  leads,
  quotations,
  invoices,
  tickets,
  employees,
  attendance,
  leaveRequests,
  employeeRequests,
  rolePermissions,
  replacements,
  auditLogs,
  supabaseConnected,
  supabaseLoading,
  setReplacements,
  setInvoices,
  handleUpdateProductsList,
  handleAddProduct,
  handleDeleteProduct,
  handleAddSupplier,
  handleDeleteSupplier,
  handleAddInvoice,
  handleAddCustomer,
  handleDeleteCustomer,
  handleDeleteInvoice,
  handleDeleteReplacement,
  handlePayInvoice,
  handleUpdateLead,
  handleAddTicket,
  handleDeleteTicket,
  handleUpdateTicketStatus,
  handleSaveVisitReport,
  handleAssignTechnician,
  handleUpdateTicketPriority,
  handleClockIn,
  handleClockOut,
  handleApproveLeave,
  handleRejectLeave,
  handleApproveEmployeeRequest,
  handleUpdateCompany,
  handleUpdatePermissions,
  handleSyncLocalToCloud,
  handleDeleteCompany,
  handleDeleteEmployee,
  handleQuickAction,
  onUpdateProfile
}) => {
  // Profile tab is always accessible regardless of RBAC
  const isProfileTab = currentTab === 'profile';

  // Check RBAC Permissions for currently selected Tab
  const allowedRoles = rolePermissions[currentTab] || [];
  const isAuthorized = isProfileTab || allowedRoles.includes(session.user?.role || '');

  if (!isAuthorized) {
    return (
      /* ACCESS DENIED SHIELD CARD */
      <div className="max-w-xl mx-auto mt-16 p-8 bg-white border border-slate-200 rounded-2xl text-center space-y-5 shadow-xl animate-bounce" style={{ animationDuration: '6s' }} id="access-denied-view">
        <div className="w-16 h-16 bg-rose-50 border border-rose-200 rounded-full flex items-center justify-center text-rose-500 mx-auto">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <div className="space-y-2 text-left">
          <h2 className="text-xl font-extrabold text-slate-800 text-center">Operational Module Locked</h2>
          <p className="text-xs text-slate-500 leading-relaxed text-center">
            Your current profile role (<strong className="text-slate-800 font-bold">{session.user?.role}</strong>) does not hold authorization clearance to read or write database entries inside the <strong className="text-slate-800">{currentTab.toUpperCase()}</strong> module.
          </p>
        </div>

        <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-xs text-slate-500 space-y-1.5 text-left">
          <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">How to unlock clearance?</span>
          <p className="leading-normal">
            1. Ask your <strong className="text-slate-800 font-semibold">Admin</strong> to grant your role access to this module.<br />
            2. Or navigate to <strong className="text-slate-800 font-semibold">System Settings &rarr; Dynamic RBAC Permissions Matrix</strong> (Admin only) and check the clearance checkbox for your role.
          </p>
        </div>

        <button
          id="btn-access-denied-back"
          onClick={() => setCurrentTab('dashboard')}
          className="w-full bg-slate-900 hover:bg-slate-800 text-white font-semibold py-2 rounded-xl text-xs transition-colors cursor-pointer"
        >
          Return to Dashboard Control Center
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-300" id="authorized-view-holder">
      
      {currentTab === 'dashboard' && (
        <DashboardPage
          products={products}
          invoices={invoices}
          tickets={tickets}
          auditLogs={auditLogs}
          employees={employees}
          userRole={session.user?.role || 'Guest'}
          onTabChange={setCurrentTab}
          onQuickAction={handleQuickAction}
          replacements={replacements}
        />
      )}

      {currentTab === 'inventory' && (
        <InventoryPage
          products={products}
          suppliers={suppliers}
          onAddProduct={handleAddProduct}
          onDeleteProduct={handleDeleteProduct}
          onAddSupplier={handleAddSupplier}
          onUpdateProductsList={handleUpdateProductsList}
          replacements={replacements}
          onUpdateReplacements={setReplacements}
          customers={customers}
          invoices={invoices}
          onUpdateInvoices={setInvoices}
          onDeleteReplacement={handleDeleteReplacement}
        />
      )}

      {currentTab === 'sales' && (
        <SalesPage
          customers={customers}
          leads={leads}
          quotations={quotations}
          invoices={invoices}
          products={products}
          suppliers={suppliers}
          onAddInvoice={handleAddInvoice}
          onAddCustomer={handleAddCustomer}
          onAddSupplier={handleAddSupplier}
          onDeleteSupplier={handleDeleteSupplier}
          onPayInvoice={handlePayInvoice}
          onUpdateLead={handleUpdateLead}
          replacements={replacements}
          onDeleteCustomer={handleDeleteCustomer}
          onDeleteInvoice={handleDeleteInvoice}
        />
      )}

      {currentTab === 'customers' && (
        <CustomersPage
          customers={customers}
          leads={leads}
          quotations={quotations}
          invoices={invoices}
          products={products}
          suppliers={suppliers}
          onAddInvoice={handleAddInvoice}
          onAddCustomer={handleAddCustomer}
          onAddSupplier={handleAddSupplier}
          onDeleteSupplier={handleDeleteSupplier}
          onPayInvoice={handlePayInvoice}
          onUpdateLead={handleUpdateLead}
          replacements={replacements}
          onDeleteCustomer={handleDeleteCustomer}
          onDeleteInvoice={handleDeleteInvoice}
        />
      )}

      {currentTab === 'service' && (
        <ServicePage
          tickets={tickets}
          customers={customers}
          technicians={employees.filter(e => e.role === 'Service Engineer')}
          onAddTicket={handleAddTicket}
          onDeleteTicket={handleDeleteTicket}
          onUpdateTicketStatus={handleUpdateTicketStatus}
          onSaveVisitReport={handleSaveVisitReport}
          userRole={session.user?.role || 'Guest'}
          onAssignTechnician={handleAssignTechnician}
          onUpdateTicketPriority={handleUpdateTicketPriority}
          products={products}
          currentUserEmail={session.user?.email || ''}
          invoices={invoices}
        />
      )}

      {currentTab === 'employees' && (
        <EmployeePage
          employees={employees}
          attendance={attendance}
          leaveRequests={leaveRequests}
          userRole={session.user?.role || 'Guest'}
          currentUserEmail={session.user?.email || ''}
          onClockIn={handleClockIn}
          onClockOut={handleClockOut}
          onApproveLeave={handleApproveLeave}
          onRejectLeave={handleRejectLeave}
          onApproveEmployeeRequest={handleApproveEmployeeRequest}
          pendingJoinRequests={employeeRequests}
          onDeleteEmployee={handleDeleteEmployee}
        />
      )}

      {currentTab === 'reports' && (
        <ReportsPage
          products={products}
          invoices={invoices}
          tickets={tickets}
          customers={customers}
          companyName={company.name}
          replacements={replacements}
        />
      )}

      {currentTab === 'settings' && (
        <SettingsPage
          company={company}
          onUpdateCompany={handleUpdateCompany}
          rolePermissions={rolePermissions}
          onUpdatePermissions={handleUpdatePermissions}
          supabaseConnected={supabaseConnected}
          supabaseLoading={supabaseLoading}
          onSyncLocalToCloud={handleSyncLocalToCloud}
          onDeleteCompany={handleDeleteCompany}
        />
      )}

      {/* Profile Details Tab */}
      {currentTab === 'profile' && session.user && (
        <ProfileView 
          user={session.user} 
          onUpdateProfile={onUpdateProfile} 
        />
      )}

    </div>
  );
};

// --- Sub-component to manage profile updates (functional Name & Password Editing) ---
interface ProfileViewProps {
  user: { name: string; email: string; role: string };
  onUpdateProfile: (name: string, newPassword?: string) => Promise<{ success: boolean; error?: string }>;
}

const ProfileView: React.FC<ProfileViewProps> = ({ user, onUpdateProfile }) => {
  const { t } = useLanguage();
  const [profileName, setProfileName] = useState(user.name);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeSection, setActiveSection] = useState<'personal' | 'security'>('personal');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (activeSection === 'personal' && !profileName.trim()) {
      setError('Name cannot be empty.');
      return;
    }

    if (activeSection === 'security' || newPassword) {
      if (!newPassword) {
        setError('Please enter a new password.');
        return;
      }
      if (newPassword.length < 6) {
        setError('Password must be at least 6 characters long.');
        return;
      }
      if (newPassword !== confirmPassword) {
        setError('New passwords do not match.');
        return;
      }
    }

    setLoading(true);
    try {
      const nameToSave = activeSection === 'personal' ? profileName : user.name;
      const passToSave = activeSection === 'security' ? newPassword : undefined;
      const res = await onUpdateProfile(nameToSave, passToSave);
      if (res.success) {
        setSuccess(activeSection === 'security' ? 'Password updated successfully!' : 'Profile updated successfully!');
        setNewPassword('');
        setConfirmPassword('');
      } else {
        setError(res.error || 'Failed to update profile.');
      }
    } catch (err: any) {
      setError(err?.message || 'An unexpected error occurred.');
    } finally {
      setLoading(false);
    }
  };

  const roleGradients: Record<string, string> = {
    'Admin': 'from-rose-500 via-orange-500 to-red-600',
    'Service Engineer': 'from-amber-500 via-yellow-500 to-orange-500',
    'Inventory Manager': 'from-blue-500 via-cyan-500 to-indigo-600',
    'Salesman': 'from-emerald-500 via-teal-500 to-emerald-600',
  };
  const activeGradient = roleGradients[user.role] || 'from-indigo-500 via-purple-500 to-pink-500';

  const roleTextColors: Record<string, string> = {
    'Admin': 'text-rose-400',
    'Service Engineer': 'text-amber-400',
    'Inventory Manager': 'text-blue-400',
    'Salesman': 'text-emerald-400',
  };
  const roleTextColor = roleTextColors[user.role] || 'text-indigo-400';

  const roleBadgeStyles: Record<string, string> = {
    'Admin': 'bg-rose-500/10 text-rose-600 border-rose-500/20',
    'Service Engineer': 'bg-amber-500/10 text-amber-600 border-amber-500/20',
    'Inventory Manager': 'bg-blue-500/10 text-blue-600 border-blue-500/20',
    'Salesman': 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20',
  };
  const roleBadge = roleBadgeStyles[user.role] || 'bg-indigo-500/10 text-indigo-600 border-indigo-500/20';

  return (
    <div className="max-w-4xl mx-auto space-y-8 text-left" id="profile-container">

      {/* === HIGH-END PREMIUM PROFILE COVER CARD === */}
      <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-[0_8px_30px_rgb(0,0,0,0.02)] relative" id="profile-hero-card">
        {/* Cover Graphic with Tech Grid & Glowing Orbs */}
        <div className="h-44 bg-slate-950 relative flex items-center px-8 overflow-hidden">
          {/* Tech Grid */}
          <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:16px_16px] opacity-60" />
          {/* Glowing Radial Gradient Orbs */}
          <div className="absolute -right-16 -top-16 w-60 h-60 bg-indigo-500/20 rounded-full blur-3xl" />
          <div className="absolute left-1/4 -bottom-20 w-60 h-60 bg-violet-600/15 rounded-full blur-3xl" />
          <div className="absolute -left-12 -top-12 w-32 h-32 bg-pink-500/10 rounded-full blur-2xl" />
          
          {/* Overlay gradient mask */}
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-900/90 to-indigo-950/40 opacity-90" />
        </div>

        {/* User Badge Info & Overlapping Avatar */}
        <div className="px-8 pb-8 -mt-12 flex flex-col md:flex-row items-start md:items-end gap-6 relative z-10">
          {/* Dual-Ring Glowing Avatar Container */}
          <div className={`w-24 h-24 rounded-2xl bg-gradient-to-tr ${activeGradient} p-[3.5px] shadow-[0_8px_30px_rgba(99,102,241,0.25)] border-2 border-white shrink-0 relative group`}>
            <div className="w-full h-full bg-slate-900 rounded-[11px] flex items-center justify-center text-white font-black text-2xl tracking-tighter uppercase select-none">
              {(profileName || user?.name || 'US').substring(0, 2).toUpperCase()}
            </div>
            {/* Live Indicator Pulse */}
            <span className="absolute -bottom-1 -right-1 w-4 h-4 bg-emerald-500 border-2 border-white rounded-full shadow-[0_0_12px_rgba(16,185,129,0.7)]" />
          </div>

          {/* Title and Badges */}
          <div className="flex-1 pt-12 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5 w-full">
            <div className="space-y-1.5">
              <h2 className="text-2xl font-black text-slate-800 tracking-tight leading-none">{user.name}</h2>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`text-[9.5px] font-black px-2.5 py-0.5 rounded-lg border uppercase tracking-wider ${roleBadge}`}>{user.role}</span>
                <span className="text-slate-300">|</span>
                <span className="text-[11px] text-slate-400 font-mono font-semibold">{user.email}</span>
              </div>
            </div>
            
            {/* Account Status Badge */}
            <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-100 px-4 py-2 rounded-2xl font-extrabold text-[11px] text-emerald-600 shadow-[0_4px_12px_rgba(16,185,129,0.05)] cursor-default select-none shrink-0 self-start sm:self-auto">
              <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
              <span>{t('profile.active_verified')}</span>
            </div>
          </div>
        </div>
      </div>

      {/* === TAB SELECTOR (HIGH END SEGMENT CONTROL) === */}
      <div className="flex gap-1 bg-slate-100 border border-slate-200/50 rounded-2xl p-1 shadow-inner max-w-md" id="profile-tabs">
        <button
          onClick={() => { setActiveSection('personal'); setError(''); setSuccess(''); }}
          className={`flex-1 py-2.5 text-xs font-black rounded-xl transition-all duration-300 cursor-pointer ${
            activeSection === 'personal' 
              ? 'bg-white text-indigo-600 shadow-sm border border-slate-200/40 translate-y-0' 
              : 'text-slate-500 hover:text-slate-800 hover:bg-slate-200/20'
          }`}
        >
          <span className="flex items-center justify-center gap-2">
            <User className="w-3.5 h-3.5" /> 
            {t('profile.personal')}
          </span>
        </button>
        <button
          onClick={() => { setActiveSection('security'); setError(''); setSuccess(''); }}
          className={`flex-1 py-2.5 text-xs font-black rounded-xl transition-all duration-300 cursor-pointer ${
            activeSection === 'security' 
              ? 'bg-white text-indigo-600 shadow-sm border border-slate-200/40 translate-y-0' 
              : 'text-slate-500 hover:text-slate-800 hover:bg-slate-200/20'
          }`}
        >
          <span className="flex items-center justify-center gap-2">
            <Key className="w-3.5 h-3.5" /> 
            {t('profile.security')}
          </span>
        </button>
      </div>

      {/* === TAB CONTENT PANEL === */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left 2 Columns: Forms */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Tab 1: Personal Details */}
          {activeSection === 'personal' && (
            <div className="bg-white rounded-3xl border border-slate-200/80 p-8 shadow-[0_8px_30px_rgba(0,0,0,0.015)] space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <div className="border-b border-slate-100 pb-3 text-left">
                <h3 className="text-sm font-black text-slate-800 tracking-tight flex items-center gap-2">
                  <User className="w-4 h-4 text-indigo-500" /> {t('profile.personal')}
                </h3>
                <p className="text-[10px] text-slate-400 mt-1">Manage public profile attributes and official corporate directory details.</p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-6">
                {error && (
                  <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-600 text-xs flex items-center gap-2 text-left animate-shake">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span className="font-semibold">{error}</span>
                  </div>
                )}
                {success && (
                  <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-600 text-xs flex items-center gap-2 text-left">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span className="font-semibold">{success}</span>
                  </div>
                )}

                <div className="space-y-5 text-left">
                  {/* Full Name */}
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider pl-0.5">{t('profile.name')}</label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                      <input 
                        type="text" 
                        value={profileName || ''} 
                        onChange={(e) => setProfileName(e.target.value)}
                        className="w-full bg-slate-50/60 border border-slate-200 text-slate-800 text-xs rounded-xl pl-10 pr-4 py-3.5 outline-none transition-all font-semibold focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/5"
                        placeholder="Enter your full name" 
                        required 
                      />
                    </div>
                  </div>

                  {/* Email (Disabled) */}
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider pl-0.5">{t('profile.email')}</label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                      <input 
                        type="email" 
                        value={user.email} 
                        disabled
                        className="w-full bg-slate-100/60 border border-slate-200 text-slate-400 text-xs rounded-xl pl-10 pr-4 py-3.5 outline-none cursor-not-allowed font-semibold" 
                      />
                    </div>
                    <span className="text-[9px] text-slate-400 block pl-0.5">Email cannot be changed — it is your secure identity key.</span>
                  </div>

                  {/* Assigned Role (Disabled) */}
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider pl-0.5">{t('profile.role')}</label>
                    <div className="relative">
                      <Shield className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                      <input 
                        type="text" 
                        value={user.role} 
                        disabled
                        className="w-full bg-slate-100/60 border border-slate-200 text-slate-400 text-xs rounded-xl pl-10 pr-4 py-3.5 outline-none cursor-not-allowed font-semibold" 
                      />
                    </div>
                    <span className="text-[9px] text-slate-400 block pl-0.5">Role is managed by your system administrator.</span>
                  </div>
                </div>

                <div className="pt-4 flex justify-end border-t border-slate-100">
                  <button 
                    type="submit" 
                    disabled={loading || (profileName || '') === (user?.name || '')}
                    className="flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-indigo-600 via-indigo-650 to-violet-650 hover:from-indigo-550 hover:to-violet-550 text-white font-extrabold rounded-xl text-xs shadow-md shadow-indigo-500/10 hover:shadow-lg transition-all duration-300 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>{loading ? 'Saving...' : t('profile.update')}</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Tab 2: Security & Password */}
          {activeSection === 'security' && (
            <div className="bg-white rounded-3xl border border-slate-200/80 p-8 shadow-[0_8px_30px_rgba(0,0,0,0.015)] space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <div className="border-b border-slate-100 pb-3 text-left">
                <h3 className="text-sm font-black text-slate-800 tracking-tight flex items-center gap-2">
                  <Key className="w-4 h-4 text-indigo-500" /> {t('profile.security')}
                </h3>
                <p className="text-[10px] text-slate-400 mt-1">Configure credentials and update account passwords for authentication.</p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-6">
                {error && (
                  <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-600 text-xs flex items-center gap-2 text-left animate-shake">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span className="font-semibold">{error}</span>
                  </div>
                )}
                {success && (
                  <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-600 text-xs flex items-center gap-2 text-left">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span className="font-semibold">{success}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-left">
                  {/* New Password */}
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider pl-0.5">{t('profile.password')}</label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                      <input 
                        type="password" 
                        value={newPassword} 
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full bg-slate-50/60 border border-slate-200 text-slate-800 text-xs rounded-xl pl-10 pr-4 py-3.5 outline-none transition-all font-semibold font-mono focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/5"
                        placeholder="Min. 6 characters" 
                      />
                    </div>
                  </div>

                  {/* Confirm Password */}
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider pl-0.5">{t('profile.confirm_password')}</label>
                    <div className="relative">
                      <Check className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                      <input 
                        type="password" 
                        value={confirmPassword} 
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="w-full bg-slate-50/60 border border-slate-200 text-slate-800 text-xs rounded-xl pl-10 pr-4 py-3.5 outline-none transition-all font-semibold font-mono focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/5"
                        placeholder="Re-enter password" 
                      />
                    </div>
                  </div>
                </div>

                {/* Password tips box */}
                <div className="p-4 bg-amber-50/40 border border-amber-100/60 rounded-2xl text-left space-y-1.5">
                  <span className="font-bold uppercase tracking-wider text-[9px] text-amber-800 block">Password Requirements</span>
                  <ul className="list-disc ml-4 space-y-0.5 text-amber-700 text-[10.5px] font-semibold">
                    <li>Must contain at least 6 characters</li>
                    <li>Both fields must match exactly</li>
                    <li>Avoid reusing old or generic passwords</li>
                  </ul>
                </div>

                <div className="pt-4 flex justify-end border-t border-slate-100">
                  <button 
                    type="submit" 
                    disabled={loading || !newPassword}
                    className="flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-indigo-600 via-indigo-650 to-violet-650 hover:from-indigo-550 hover:to-violet-550 text-white font-extrabold rounded-xl text-xs shadow-md shadow-indigo-500/10 hover:shadow-lg transition-all duration-300 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Key className="w-4 h-4" />
                    <span>{loading ? 'Updating...' : 'Update Password'}</span>
                  </button>
                </div>
              </form>
            </div>
          )}

        </div>

        {/* Right Column: Premium Widgets & Stats */}
        <div className="space-y-6">
          {/* Card 1: Access Level */}
          <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-[0_4px_20px_rgba(0,0,0,0.01)] hover:-translate-y-1 hover:shadow-lg hover:border-slate-300/60 duration-300 transition-all cursor-default text-left flex items-start gap-4">
            <div className="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-100/60 flex items-center justify-center shadow-xs shrink-0">
              <Shield className="w-5 h-5 text-indigo-600" />
            </div>
            <div className="space-y-1">
              <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider leading-none">Access Level</p>
              <h4 className="text-sm font-black text-slate-800 tracking-tight">{user.role}</h4>
              <p className="text-[10px] text-slate-400 leading-normal font-medium">
                {user.role === 'Admin' ? 'Unrestricted root clearance' : 'Dynamic department permission bounds.'}
              </p>
            </div>
          </div>

          {/* Card 2: Security & Encryption */}
          <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-[0_4px_20px_rgba(0,0,0,0.01)] hover:-translate-y-1 hover:shadow-lg hover:border-slate-300/60 duration-300 transition-all cursor-default text-left flex items-start gap-4">
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-100/60 flex items-center justify-center shadow-xs shrink-0">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            </div>
            <div className="space-y-1">
              <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider leading-none">Security Shield</p>
              <h4 className="text-sm font-black text-emerald-700 tracking-tight">Active & Locked</h4>
              <p className="text-[10px] text-slate-400 leading-normal font-medium">
                256-bit encryption safeguards your profile state from access breaches.
              </p>
            </div>
          </div>

          {/* Card 3: Session Status */}
          <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-[0_4px_20px_rgba(0,0,0,0.01)] hover:-translate-y-1 hover:shadow-lg hover:border-slate-300/60 duration-300 transition-all cursor-default text-left flex items-start gap-4">
            <div className="w-11 h-11 rounded-2xl bg-violet-50 border border-violet-100/60 flex items-center justify-center shadow-xs shrink-0">
              <Sparkles className="w-5 h-5 text-violet-600" />
            </div>
            <div className="space-y-1">
              <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider leading-none">Session Status</p>
              <h4 className="text-sm font-black text-slate-800 tracking-tight">Active Live Session</h4>
              <p className="text-[10px] text-slate-400 leading-normal font-medium">
                Connected to local DB cache and synced securely with corporate node.
              </p>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
