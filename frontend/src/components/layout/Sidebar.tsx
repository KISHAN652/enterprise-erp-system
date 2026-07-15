/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { 
  LayoutDashboard, Package, ShoppingBag, Users, Wrench, 
  UserSquare2, BarChart3, Settings, User, LogOut, ChevronLeft, ChevronRight, Cpu,
  ChevronsLeft
} from 'lucide-react';
import { UserRole } from '../../types';
import nexusLogo from '../../../assets/nexus_logo.jpeg';
import { useLanguage } from '../../utils/LanguageContext';

interface SidebarProps {
  currentTab: string;
  onTabChange: (tab: string) => void;
  userRole: UserRole;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onLogout: () => void;
  companyName: string;
  rolePermissions: Record<string, UserRole[]>;
}

export default function Sidebar({
  currentTab,
  onTabChange,
  userRole,
  isCollapsed,
  onToggleCollapse,
  onLogout,
  companyName,
  rolePermissions
}: SidebarProps) {
  const { t } = useLanguage();

  // Modules: Dashboard | Inventory | Sales | Customers | Service | Employees | Reports | Settings | Profile | Logout
  const allMenuItems = [
    { id: 'dashboard', label: t('sidebar.dashboard'), icon: LayoutDashboard, roles: ['Admin', 'Inventory Manager', 'Salesman', 'Service Engineer'] },
    { id: 'inventory', label: t('sidebar.inventory'), icon: Package, roles: ['Admin', 'Inventory Manager'] },
    { id: 'sales', label: t('sidebar.sales'), icon: ShoppingBag, roles: ['Admin', 'Salesman'] },
    { id: 'service', label: t('sidebar.service'), icon: Wrench, roles: ['Admin', 'Service Engineer'] },
    { id: 'employees', label: t('sidebar.employees'), icon: UserSquare2, roles: ['Admin'] },
    { id: 'reports', label: t('sidebar.reports'), icon: BarChart3, roles: ['Admin', 'Inventory Manager', 'Salesman', 'Service Engineer'] },
    { id: 'settings', label: t('sidebar.settings'), icon: Settings, roles: ['Admin'] },
  ];

  const visibleItems = allMenuItems.filter(item => {
    const allowed = rolePermissions?.[item.id] || item.roles;
    return allowed.includes(userRole);
  });

  return (
    <aside 
      id="sidebar-container"
      className={`h-screen bg-slate-950 border-r border-slate-900/60 flex flex-col justify-between transition-all duration-300 relative select-none shrink-0 z-40 shadow-[6px_0_36px_rgba(0,0,0,0.3)] ${isCollapsed ? 'w-20' : 'w-64'}`}
    >
      {/* Floating Collapse toggle on the right border line (Auto-hiding Framer/Linear Style vertical capsule) */}
      <div 
        className="absolute top-1/2 -translate-y-1/2 w-8 h-32 flex items-center justify-center z-50 group/trigger cursor-pointer"
        style={{ right: '-13px' }}
      >
        {/* Normal state: 3px glow line indicator */}
        <div className="w-[3px] h-10 bg-indigo-500/50 rounded-full shadow-[0_0_8px_rgba(99,102,241,0.6)] transition-all duration-300 group-hover/trigger:opacity-0 group-hover/trigger:scale-y-50 pointer-events-none" />

        {/* Hover state: Framer/Linear Glass capsule toggle button */}
        <button 
          id="btn-sidebar-toggle"
          type="button"
          onClick={onToggleCollapse}
          className="absolute w-8 h-20 rounded-full flex items-center justify-center transition-all duration-300 ease-in-out cursor-pointer opacity-0 scale-95 translate-x-1 pointer-events-none group-hover/trigger:opacity-100 group-hover/trigger:scale-100 group-hover/trigger:translate-x-0 group-hover/trigger:pointer-events-auto hover:shadow-[0_0_20px_rgba(99,102,241,0.35)] active:scale-95 hover:scale-102"
          style={{
            background: 'rgba(25, 35, 65, 0.55)',
            backdropFilter: 'blur(18px)',
            WebkitBackdropFilter: 'blur(18px)',
            border: '1px solid rgba(255, 255, 255, 0.08)'
          }}
          title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
        >
          <ChevronsLeft className={`w-4 h-4 text-slate-400 group-hover:text-indigo-300 transition-transform duration-300 ease-in-out ${isCollapsed ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {/* Top Brand Logo */}
      <div className={`p-4 flex items-center ${isCollapsed ? 'justify-center' : 'justify-start'} border-b border-slate-900/80 shrink-0`} id="sidebar-header">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="w-8 h-8 rounded-xl overflow-hidden shrink-0 flex items-center justify-center border border-slate-800 shadow-xs bg-slate-900">
            <img 
              src={nexusLogo} 
              alt="Nexus Logo" 
              className="w-full h-full object-cover"
            />
          </div>
          {!isCollapsed && (
            <div className="flex flex-col text-left">
              <span className="font-black text-sm tracking-tight text-white whitespace-nowrap">
                NEXUS <span className="bg-gradient-to-r from-indigo-400 via-indigo-500 to-violet-400 bg-clip-text text-transparent font-black">ERP</span>
              </span>
              <span className="text-[10px] text-slate-500 font-mono tracking-wider truncate max-w-[110px]">{companyName}</span>
            </div>
          )}
        </div>
      </div>

      {/* Menu Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto overflow-x-hidden custom-scrollbar" id="sidebar-nav">
        {visibleItems.map((item) => {
          const IconComponent = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              id={`sidebar-nav-${item.id}`}
              onClick={() => onTabChange(item.id)}
              className={`w-full flex items-center rounded-xl font-bold text-xs transition-all duration-200 group relative cursor-pointer active:scale-98 ${
                isCollapsed ? 'justify-center px-0 py-3' : 'gap-3 px-3.5 py-3'
              } ${
                isActive 
                  ? 'bg-slate-900 border border-slate-850/80 text-white shadow-inner shadow-slate-950/40' 
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/40'
              }`}
            >
              {/* Active Indicator Line */}
              {isActive && (
                <span className="absolute left-0 w-[3px] h-5 bg-gradient-to-b from-indigo-500 to-violet-500 rounded-r-full shadow-[0_0_10px_rgba(99,102,241,0.5)] animate-in slide-in-from-left-1 duration-200" />
              )}
              
              <IconComponent className={`w-4 h-4 shrink-0 transition-transform duration-200 ${isActive ? 'text-indigo-400 scale-105' : 'text-slate-400 group-hover:text-slate-250 group-hover:scale-105'}`} />
              
              {!isCollapsed && <span className="whitespace-nowrap transition-opacity duration-200">{item.label}</span>}

              {/* Collapsed Tooltip */}
              {isCollapsed && (
                <div className="absolute left-16 bg-slate-900 text-white text-[10px] font-semibold px-2.5 py-1.5 rounded-lg border border-slate-800 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-30 shadow-xl">
                  {item.label}
                </div>
              )}
            </button>
          );
        })}
      </nav>

      {/* Profile & Logout Section */}
      <div className="p-3 border-t border-slate-900/80 space-y-1" id="sidebar-footer">
        <button
          id="sidebar-nav-profile"
          onClick={() => onTabChange('profile')}
          className={`w-full flex items-center rounded-xl font-bold text-xs transition-all duration-200 group relative cursor-pointer active:scale-98 ${
            isCollapsed ? 'justify-center px-0 py-3' : 'gap-3 px-3.5 py-3'
          } ${
            currentTab === 'profile' 
              ? 'bg-slate-900 border border-slate-850/80 text-white shadow-inner shadow-slate-950/40' 
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/40'
          }`}
        >
          {currentTab === 'profile' && (
            <span className="absolute left-0 w-[3px] h-5 bg-gradient-to-b from-indigo-500 to-violet-500 rounded-r-full shadow-[0_0_10px_rgba(99,102,241,0.5)] animate-in slide-in-from-left-1 duration-200" />
          )}
          <User className={`w-4 h-4 shrink-0 transition-transform duration-200 ${currentTab === 'profile' ? 'text-indigo-400 scale-105' : 'text-slate-400 group-hover:text-slate-200'}`} />
          {!isCollapsed && <span className="whitespace-nowrap">{t('sidebar.profile')}</span>}
          {isCollapsed && (
            <div className="absolute left-16 bg-slate-900 text-white text-[10px] font-semibold px-2.5 py-1.5 rounded-lg border border-slate-800 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-30 shadow-xl">
              {t('sidebar.profile')}
            </div>
          )}
        </button>

        <button
          id="btn-sidebar-logout"
          onClick={onLogout}
          className={`w-full flex items-center rounded-xl font-extrabold text-xs text-rose-400 hover:text-white hover:bg-rose-500/10 transition-all duration-300 group active:scale-95 cursor-pointer ${
            isCollapsed ? 'justify-center px-0 py-3' : 'gap-3.5 px-3.5 py-3'
          }`}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!isCollapsed && <span className="whitespace-nowrap">{t('sidebar.logout')}</span>}
          {isCollapsed && (
            <div className="absolute left-16 bg-slate-900 text-rose-500 text-[10px] font-semibold px-2.5 py-1.5 rounded-lg border border-rose-950 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-30 shadow-xl">
              {t('sidebar.logout')}
            </div>
          )}
        </button>
      </div>
    </aside>
  );
}
