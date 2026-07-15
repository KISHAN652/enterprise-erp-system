/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useLanguage } from '../../utils/LanguageContext';
import { 
  Bell, Search, Shield, User, Globe, Clock, Check, 
  Lock, Unlock, PlusCircle, Trash2, Key, AlertCircle, X, Mail
} from 'lucide-react';
import { UserRole, Notification, Employee } from '../../types';

interface HeaderProps {
  user: { name: string; email: string; role: UserRole; originalRole?: UserRole };
  notifications: Notification[];
  onMarkNotificationRead: (id: string) => void;
  onClearAllNotifications: () => void;
  employees: Employee[];
  onSwitchToAccount: (email: string) => void;
  onVerifyAndSwitch: (email: string, pass: string, remember: boolean) => Promise<{ success: boolean; error?: string }>;
}

export default function Header({
  user,
  notifications,
  onMarkNotificationRead,
  onClearAllNotifications,
  employees,
  onSwitchToAccount,
  onVerifyAndSwitch
}: HeaderProps) {
  const { language, setLanguage, t } = useLanguage();
  const [showNotifications, setShowNotifications] = useState(false);
  const [showRoleSwitcher, setShowRoleSwitcher] = useState(false);
  const [time, setTime] = useState(new Date());

  // Switcher state variables
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [selectedEmpForSwitch, setSelectedEmpForSwitch] = useState<Employee | { name: string; email: string; role: string } | null>(null);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authRemember, setAuthRemember] = useState(true);
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [rememberedEmails, setRememberedEmails] = useState<string[]>(() => {
    const saved = localStorage.getItem('nexus_remembered_emails');
    return saved ? JSON.parse(saved) : [];
  });

  // Real-time clock
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const unreadCount = notifications.filter(n => !n.read).length;

  // Build the list of switchable accounts (Active Employees except the current user)
  const switchableAccounts = employees.filter(
    e => e.status === 'Active' && e.email.toLowerCase() !== user.email.toLowerCase()
  );

  const handleAccountClick = (acc: { name: string; email: string; role: UserRole }) => {
    const emailLower = acc.email.toLowerCase();
    if (rememberedEmails.includes(emailLower)) {
      onSwitchToAccount(acc.email);
      setShowRoleSwitcher(false);
    } else {
      setSelectedEmpForSwitch(acc);
      setAuthEmail(acc.email);
      setAuthPassword('');
      setAuthError('');
      setShowAuthModal(true);
      setShowRoleSwitcher(false);
    }
  };

  const handleAnotherAccountClick = () => {
    setSelectedEmpForSwitch(null);
    setAuthEmail('');
    setAuthPassword('');
    setAuthError('');
    setShowAuthModal(true);
    setShowRoleSwitcher(false);
  };

  const handleForgetSessions = () => {
    localStorage.removeItem('nexus_remembered_emails');
    setRememberedEmails([]);
    setShowRoleSwitcher(false);
  };

  const handleSwitchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!authEmail.trim() || !authPassword.trim()) {
      setAuthError('Please enter both email and password.');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await onVerifyAndSwitch(authEmail.trim(), authPassword, authRemember);
      if (res.success) {
        if (authRemember) {
          const nextRemembered = [...new Set([...rememberedEmails, authEmail.toLowerCase()])];
          setRememberedEmails(nextRemembered);
          try {
            localStorage.setItem('nexus_remembered_emails', JSON.stringify(nextRemembered));
          } catch (e) {}
        }
        setShowAuthModal(false);
      } else {
        setAuthError(res.error || 'Invalid credentials.');
      }
    } catch (err: any) {
      setAuthError(err?.message || 'Authentication error.');
    } finally {
      setAuthLoading(false);
    }
  };

  return (
    <header className="h-16 border-b border-slate-200 bg-white px-6 flex items-center justify-between select-none font-sans relative z-30" id="header-container">
      
      {/* Left side: Search and Time info */}
      <div className="flex items-center gap-6" id="header-left">
        <div className="relative hidden md:block w-72" id="header-search-bar">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            id="header-global-search-input"
            type="text"
            placeholder={t('common.search')}
            className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs rounded-xl pl-9 pr-4 py-2 outline-none focus:border-blue-500 focus:bg-white transition-all"
          />
        </div>

        {/* Live system clock */}
        <div className="hidden lg:flex items-center gap-2 text-[11px] text-slate-400 font-mono" id="header-clock">
          <Clock className="w-3.5 h-3.5" />
          <span>{time.toLocaleTimeString('en-US', { hour12: true, hour: 'numeric', minute: '2-digit', second: '2-digit' })}</span>
          <span className="text-slate-300">|</span>
          <Globe className="w-3.5 h-3.5" />
          <span>UTC+05:30</span>
        </div>
      </div>

      {/* Right side: Role Switcher, Notification Bell, User Avatar */}
      <div className="flex items-center gap-4" id="header-right">
        
        {/* Active Role and User Switcher Button — Admin or swapped from Admin */}
        {user.role === 'Admin' || user.originalRole === 'Admin' ? (
          <div className="relative" id="demo-role-switcher-container">
            <button
              id="btn-role-switcher-toggle"
              onClick={() => {
                setShowRoleSwitcher(!showRoleSwitcher);
                setShowNotifications(false);
              }}
              className="flex items-center gap-2 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100/80 border border-indigo-200 text-indigo-700 rounded-xl transition-all font-medium text-xs shadow-sm cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5 text-indigo-600" />
              <span>{t('profile.role')}: <strong className="font-semibold">{user.role}</strong></span>
              <span className="text-[10px] bg-indigo-600 text-white px-1.5 py-0.5 rounded-full uppercase scale-90 font-bold">{t('switch_account')}</span>
            </button>

            {showRoleSwitcher && (
              <div className="absolute right-0 mt-2 w-72 bg-slate-950 text-white rounded-2xl shadow-2xl border border-slate-800 p-2.5 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                <div className="px-3 py-1.5 border-b border-slate-800 text-[10px] text-slate-400 uppercase font-bold tracking-wider flex justify-between items-center">
                  <span>Select User Session</span>
                  {rememberedEmails.length > 0 && (
                    <button 
                      onClick={handleForgetSessions}
                      className="text-[9px] text-rose-400 hover:text-rose-300 font-medium normal-case flex items-center gap-0.5"
                      title="Forget all saved sessions"
                    >
                      <Trash2 className="w-2.5 h-2.5" /> Forget Saved
                    </button>
                  )}
                </div>
                <div className="py-1.5 space-y-0.5 max-h-60 overflow-y-auto custom-scrollbar">
                  {switchableAccounts.map((acc) => {
                    const isCurrent = acc.email.toLowerCase() === user.email.toLowerCase();
                    const isRemembered = rememberedEmails.includes(acc.email.toLowerCase());
                    
                    return (
                      <button
                        key={acc.email}
                        disabled={isCurrent}
                        onClick={() => handleAccountClick(acc)}
                        className={`w-full text-left px-3 py-2 text-xs rounded-xl flex items-center justify-between transition-colors ${
                          isCurrent 
                            ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-600/20 cursor-default opacity-85' 
                            : 'hover:bg-slate-900 text-slate-300'
                        }`}
                      >
                        <div className="flex flex-col text-left overflow-hidden mr-2">
                          <span className="font-bold truncate text-[11px]">{acc.name}</span>
                          <span className="text-[9px] text-slate-500 font-mono truncate">{acc.email}</span>
                        </div>
                        
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded-md border ${
                            acc.role === 'Admin' 
                              ? 'bg-rose-500/10 border-rose-500/20 text-rose-400'
                              : acc.role === 'Inventory Manager'
                              ? 'bg-blue-500/10 border-blue-500/20 text-blue-400'
                              : acc.role === 'Salesman'
                              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                              : 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                          }`}>
                            {acc.role.replace(' Manager', '').replace(' Engineer', '')}
                          </span>
                          {isCurrent ? (
                            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                          ) : isRemembered ? (
                            <Unlock className="w-3 h-3 text-emerald-400" title="Quick Switch Enabled" />
                          ) : (
                            <Lock className="w-3 h-3 text-slate-600" title="Requires Password" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="p-1 border-t border-slate-800 flex flex-col gap-1 mt-1">
                  <button
                    onClick={handleAnotherAccountClick}
                    className="w-full py-1.5 rounded-lg border border-dashed border-slate-800 hover:border-slate-700 text-[10px] text-slate-400 hover:text-white flex items-center justify-center gap-1 transition-all cursor-pointer"
                  >
                    <PlusCircle className="w-3 h-3" /> Sign In to Another Account
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Non-Admin: Static role badge only */
          <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 border border-slate-200 text-slate-600 rounded-xl font-medium text-xs" id="static-role-badge">
            <Shield className="w-3.5 h-3.5 text-slate-400" />
            <span>Role: <strong className="font-semibold text-slate-800">{user.role}</strong></span>
          </div>
        )}

        {/* Language Selector Pill */}
        <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl p-0.5 shadow-sm mr-1" id="language-toggle-pill">
          <button
            onClick={() => setLanguage('en')}
            className={`px-2.5 py-1 rounded-lg text-[9.5px] font-black transition-all cursor-pointer ${
              language === 'en'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-850'
            }`}
          >
            ENG
          </button>
          <button
            onClick={() => setLanguage('gu')}
            className={`px-2.5 py-1 rounded-lg text-[9.5px] font-black transition-all cursor-pointer ${
              language === 'gu'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-855'
            }`}
          >
            ગુજ
          </button>
        </div>

        {/* Notification Bell */}
        <div className="relative" id="notification-center-bell">
          <button
            id="btn-notifications-toggle"
            onClick={() => {
              setShowNotifications(!showNotifications);
              setShowRoleSwitcher(false);
            }}
            className="p-2.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-slate-600 hover:text-slate-800 transition-colors relative"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center animate-pulse border-2 border-white">
                {unreadCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-2xl border border-slate-100 z-50 animate-in fade-in slide-in-from-top-2 duration-150" id="notification-dropdown">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <span className="font-semibold text-xs text-slate-800">Notifications</span>
                {unreadCount > 0 && (
                  <button onClick={onClearAllNotifications} className="text-[10px] text-blue-600 hover:underline">
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-72 overflow-y-auto custom-scrollbar">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-slate-400 text-xs">
                    No notifications
                  </div>
                ) : (
                  notifications.map((notif, index) => {
                    const typeColors = {
                      info: 'bg-blue-50 text-blue-600 border-blue-100',
                      success: 'bg-emerald-50 text-emerald-600 border-emerald-100',
                      warning: 'bg-amber-50 text-amber-600 border-amber-100',
                      error: 'bg-rose-50 text-rose-600 border-rose-100'
                    };
                    return (
                      <div 
                        key={`${notif.id}-${index}`}
                        id={`notification-item-${notif.id}`}
                        onClick={() => onMarkNotificationRead(notif.id)}
                        className={`p-3.5 border-b border-slate-50 flex gap-3 cursor-pointer hover:bg-slate-50 transition-colors ${!notif.read ? 'bg-slate-50/50' : ''}`}
                      >
                        <span className={`w-2 h-2 rounded-full shrink-0 mt-1.5 ${!notif.read ? 'bg-blue-600' : 'bg-transparent'}`} />
                        <div className="space-y-0.5">
                          <div className="font-semibold text-xs text-slate-800 flex items-center gap-2">
                            {notif.title}
                          </div>
                          <p className="text-[11px] text-slate-500 leading-relaxed">{notif.message}</p>
                          <span className="text-[9px] text-slate-400 font-mono block">{notif.timestamp}</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* User profile dropdown trigger */}
        <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200" id="header-user-profile-badge">
          <div className="w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-xs">
            {user.name.substring(0, 2).toUpperCase()}
          </div>
          <div className="hidden sm:flex flex-col text-left">
            <span className="font-bold text-xs text-slate-800 leading-tight">{user.name}</span>
            <span className="text-[10px] text-slate-400 font-mono leading-none">{user.email}</span>
          </div>
        </div>

      </div>

      {/* Premium Glassmorphic Switch Account Authentication Modal */}
      {showAuthModal && (
        <div className="fixed inset-0 bg-slate-955/65 backdrop-blur-md z-50 flex items-center justify-center p-4" id="auth-switch-modal-overlay" style={{ backgroundColor: 'rgba(2, 6, 23, 0.65)' }}>
          <div 
            className="w-full max-w-sm bg-slate-950 border border-slate-800 text-white rounded-3xl p-6 shadow-2xl space-y-5 relative animate-in fade-in zoom-in duration-200"
            id="auth-switch-modal-container"
          >
            {/* Close Button */}
            <button
              onClick={() => setShowAuthModal(false)}
              className="absolute right-4 top-4 text-slate-400 hover:text-white p-1 hover:bg-slate-900 rounded-full transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Header info */}
            <div className="space-y-1 text-left">
              <h3 className="text-sm font-black flex items-center gap-2">
                <Shield className="w-4 h-4 text-indigo-500" /> Authenticate Switch
              </h3>
              <p className="text-[10px] text-slate-400 leading-normal">
                {selectedEmpForSwitch 
                  ? `Enter the password for ${selectedEmpForSwitch.name} (${selectedEmpForSwitch.role}) to switch securely.`
                  : "Enter the email and password for the corporate account you wish to access."
                }
              </p>
            </div>

            <form onSubmit={handleSwitchSubmit} className="space-y-4">
              {authError && (
                <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs rounded-xl flex items-center gap-2 text-left">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{authError}</span>
                </div>
              )}

              <div className="space-y-3.5 text-xs text-left">
                {/* Email address field */}
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Email Address</label>
                  <div className="relative">
                    <Mail className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
                    <input
                      type="email"
                      required
                      disabled={!!selectedEmpForSwitch}
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      placeholder="e.g. employee@apex.com"
                      className="w-full bg-slate-900 border border-slate-800 text-white rounded-xl pl-9 pr-4 py-2 outline-none focus:border-indigo-500 transition-colors font-medium disabled:opacity-60 disabled:cursor-not-allowed"
                    />
                  </div>
                </div>

                {/* Password field */}
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Password</label>
                  <div className="relative">
                    <Key className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
                    <input
                      type="password"
                      required
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      placeholder="Enter password"
                      className="w-full bg-slate-900 border border-slate-800 text-white rounded-xl pl-9 pr-4 py-2 outline-none focus:border-indigo-500 transition-colors font-medium font-mono"
                    />
                  </div>
                </div>

                {/* Remember me checkbox */}
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="checkbox-auth-remember"
                    checked={authRemember}
                    onChange={(e) => setAuthRemember(e.target.checked)}
                    className="w-3.5 h-3.5 accent-indigo-500 cursor-pointer rounded"
                  />
                  <label htmlFor="checkbox-auth-remember" className="text-[10px] text-slate-400 cursor-pointer select-none">
                    Remember Me (Quick Switch)
                  </label>
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowAuthModal(false)}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-xl text-[10px] font-semibold text-slate-300 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-semibold rounded-xl text-[10px] shadow-md hover:shadow-lg transition-all duration-150 cursor-pointer active:scale-95 disabled:opacity-50"
                >
                  {authLoading ? 'Verifying...' : 'Verify & Switch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </header>
  );
}
