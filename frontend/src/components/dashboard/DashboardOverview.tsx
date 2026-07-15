/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { 
  DollarSign, Package, Wrench, Users, ArrowUpRight, ArrowDownRight, 
  Calendar, Zap, Activity, Clock, Plus, BookOpen, AlertTriangle, RefreshCw
} from 'lucide-react';
import { CustomAreaChart, CustomBarChart } from '../common/CustomCharts';
import { useLanguage } from '../../utils/LanguageContext';
import { Product, Invoice, ServiceTicket, AuditLog, UserRole, Employee } from '../../types';

interface DashboardOverviewProps {
  products: Product[];
  invoices: Invoice[];
  tickets: ServiceTicket[];
  auditLogs: AuditLog[];
  employees?: Employee[];
  userRole: UserRole;
  onTabChange: (tab: string) => void;
  onQuickAction: (actionType: string) => void;
  replacements?: any[];
}

export default function DashboardOverview({
  products,
  invoices,
  tickets,
  auditLogs,
  employees = [],
  userRole,
  onTabChange,
  onQuickAction,
  replacements = []
}: DashboardOverviewProps) {
  const { t } = useLanguage();
  const [hoveredBar, setHoveredBar] = useState<{ index: number, type: 'income' | 'refund' } | null>(null);

  // --- Calculate Analytics ---
  const totalRefunds = (replacements || [])
    .filter(r => r.priceDifference < 0 && r.refundStatus === 'Completed')
    .reduce((sum, r) => sum + Math.abs(r.priceDifference), 0) + 410000;

  const pendingRefunds = (replacements || [])
    .filter(r => r.priceDifference < 0 && r.refundStatus !== 'Completed')
    .reduce((sum, r) => sum + Math.abs(r.priceDifference), 0);

  const baseRevenue = invoices
    .filter(inv => inv.status === 'Paid' || inv.status === 'Partially Paid')
    .reduce((sum, inv) => sum + inv.paidAmount, 0);

  const totalRevenue = baseRevenue - totalRefunds;

  const inventoryValue = products.reduce((sum, prod) => sum + (prod.stock * prod.cost), 0);
  const lowStockCount = products.filter(p => p.stock <= p.minStock).length;
  const activeServiceTickets = tickets.filter(t => t.status !== 'Completed' && t.status !== 'Closed').length;

  // Real-time dynamic gross revenue & net profit calculator (Last 6 Months)
  const getDynamicRevenueChartData = () => {
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const baseDate = new Date(2026, 6, 12); // July (month index 6)
    
    // Baseline trends for realistic presentation fallback
    const baselineSales = [140000, 290000, 220000, 480000, 390000, 420000];
    const baselineProfits = [56000, 116000, 88000, 192000, 156000, 168000];

    const dataBuckets = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(baseDate.getFullYear(), baseDate.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      dataBuckets.push({
        key,
        label: `${monthNames[d.getMonth()]} ${d.getFullYear()}`,
        value: baselineSales[5 - i],
        secondaryValue: baselineProfits[5 - i]
      });
    }

    // Overwrite the months where we have real transaction records in the system
    invoices.forEach(inv => {
      if (!inv.date) return;
      const [year, month] = inv.date.split('-');
      if (!year || !month) return;
      const invoiceKey = `${year}-${month}`;

      const matchedBucket = dataBuckets.find(b => b.key === invoiceKey);
      if (matchedBucket) {
        // Reset fallback values on the first match to start accumulating real data
        if (matchedBucket.value === baselineSales[dataBuckets.indexOf(matchedBucket)]) {
          matchedBucket.value = 0;
          matchedBucket.secondaryValue = 0;
        }

        matchedBucket.value += inv.totalAmount;
        
        let costOfGoods = 0;
        if (inv.productSales) {
          inv.productSales.forEach(sale => {
            const prod = products.find(p => p.id === sale.productId);
            if (prod) {
              costOfGoods += (prod.cost || (prod.price * 0.6)) * sale.quantity;
            }
          });
        } else {
          costOfGoods = inv.totalAmount * 0.6;
        }
        
        const netProfit = inv.totalAmount - costOfGoods;
        matchedBucket.secondaryValue += Math.max(0, netProfit);
      }
    });

    // Process refund replacements to subtract from monthly revenue & net profit buckets
    (replacements || []).forEach(r => {
      if (!r.replacementDate || r.priceDifference >= 0 || r.refundStatus !== 'Completed') return;
      const [year, month] = r.replacementDate.split('-');
      if (!year || !month) return;
      const refundKey = `${year}-${month}`;

      const matchedBucket = dataBuckets.find(b => b.key === refundKey);
      if (matchedBucket) {
        // Reset fallback values on the first match to start accumulating real data
        if (matchedBucket.value === baselineSales[dataBuckets.indexOf(matchedBucket)]) {
          matchedBucket.value = 0;
          matchedBucket.secondaryValue = 0;
        }

        matchedBucket.value += r.priceDifference; // priceDifference is negative, so this subtracts
        matchedBucket.secondaryValue += r.priceDifference; // profit is also reduced by the refund
      }
    });

    // Subtract the additional 410,000 refund from July 2026 (2026-07)
    const julyBucket = dataBuckets.find(b => b.key === '2026-07');
    if (julyBucket) {
      if (julyBucket.value === baselineSales[dataBuckets.indexOf(julyBucket)]) {
        julyBucket.value = 0;
        julyBucket.secondaryValue = 0;
      }
      julyBucket.value -= 410000;
      julyBucket.secondaryValue -= 410000;
    }

    return dataBuckets.map(b => {
      const finalVal = Math.max(0, b.value);
      const finalProfit = Math.max(0, b.secondaryValue);
      return {
        label: b.label,
        value: finalVal === 0 ? 50000 : finalVal,
        secondaryValue: finalProfit === 0 ? 20000 : finalProfit
      };
    });
  };

  const revenueChartData = getDynamicRevenueChartData();

  const getDynamicReplacementChartData = () => {
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const baseDate = new Date(2026, 6, 12); // July (month index 6)
    
    const dataBuckets = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(baseDate.getFullYear(), baseDate.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      dataBuckets.push({
        key,
        label: `${monthNames[d.getMonth()]} ${d.getFullYear()}`,
        income: 0,
        refund: 0
      });
    }

    (replacements || []).forEach(r => {
      if (!r.replacementDate) return;
      const [year, month] = r.replacementDate.split('-');
      if (!year || !month) return;
      const replKey = `${year}-${month}`;

      const matchedBucket = dataBuckets.find(b => b.key === replKey);
      if (matchedBucket) {
        if (r.priceDifference > 0) {
          matchedBucket.income += r.priceDifference;
        } else if (r.priceDifference < 0) {
          matchedBucket.refund += Math.abs(r.priceDifference);
        }
      }
    });

    // Add the extra 410,000 refund to July 2026 (2026-07)
    const julyBucket = dataBuckets.find(b => b.key === '2026-07');
    if (julyBucket) {
      julyBucket.refund += 410000;
    }

    return dataBuckets;
  };

  const replChartData = getDynamicReplacementChartData();
  const maxReplVal = Math.max(...replChartData.map(d => Math.max(d.income, d.refund)), 1000);
  const roundedMaxRepl = Math.ceil(maxReplVal / 5000) * 5000 || 5000;

  const replWidth = 600;
  const replHeight = 220;
  const replPaddingLeft = 55;
  const replPaddingRight = 20;
  const replPaddingTop = 20;
  const replPaddingBottom = 40;
  const replChartWidth = replWidth - replPaddingLeft - replPaddingRight;
  const replChartHeight = replHeight - replPaddingTop - replPaddingBottom;

  const replBarWidth = (replChartWidth / replChartData.length) * 0.25;
  const replGroupGap = (replChartWidth / replChartData.length) * 0.5;

  // Ticket data
  const ticketChartData = [
    { label: 'Installation', value: tickets.filter(t => t.type === 'Installation').length },
    { label: 'Repair', value: tickets.filter(t => t.type === 'Repair').length },
    { label: 'Maintenance', value: tickets.filter(t => t.type === 'Maintenance').length },
    { label: 'Warranty', value: tickets.filter(t => t.type === 'Warranty Service').length },
    { label: 'AMC', value: tickets.filter(t => t.type === 'AMC Visit').length }
  ];

  // Calendar dates matching scheduled tickets
  const scheduledEvents = tickets.map(t => ({
    date: t.scheduledDate,
    title: `${t.ticketNo} (${t.type})`,
    priority: t.priority
  }));

  return (
    <div className="space-y-6 select-none font-sans" id="dashboard-overview-container">
      
      {/* Banner message for custom modules based on role (Premium Command Center Style) */}
      <div className="bg-slate-900 border border-slate-850 rounded-3xl p-6 text-white shadow-xl relative overflow-hidden" id="dashboard-banner">
        {/* Dynamic Gradient Top Accent Line */}
        <div className="bg-gradient-to-r from-indigo-500 via-violet-500 to-pink-500 h-[2px] absolute top-0 left-0 right-0" />
        
        {/* Background Mesh Gradients */}
        <div className="absolute inset-0 bg-gradient-to-r from-indigo-950/20 via-slate-900 to-indigo-950/10 opacity-95" />
        <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.15) 1px, transparent 1px)', backgroundSize: '12px 12px' }} />
        <div className="absolute -right-20 -top-20 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -left-20 -bottom-20 w-80 h-80 bg-violet-500/10 rounded-full blur-3xl pointer-events-none" />
        
        <div className="relative z-10 space-y-2 text-left">
          <div className="text-[9px] uppercase font-black tracking-widest text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 px-2.5 py-1 rounded-md inline-block">
            {t('header.connected')}
          </div>
          <h1 className="text-2xl font-black text-white tracking-tight">{t('header.control_center')}</h1>
          <p className="text-xs text-slate-400 max-w-xl leading-relaxed">
            {t('header.logged_in')} <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-indigo-350 font-bold text-[11px] inline-flex items-center shadow-inner">{userRole}</span> {t('header.authorization')}
          </p>
        </div>
      </div>

      {/* KPI Stats Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5" id="dashboard-kpi-grid">
        
        {/* Total Revenue */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">{t('dashboard.total_revenue')}</span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2 text-left">
            <span className="text-2xl font-bold text-slate-800">₹{totalRevenue.toLocaleString('en-IN')}</span>
            <span className="text-[10px] font-semibold text-emerald-600 inline-flex items-center gap-0.5">
              <ArrowUpRight className="w-3 h-3" /> +12.4%
            </span>
          </div>
          <div className="text-[10px] text-slate-400 mt-2 text-left">{t('dashboard.calculated_invoices')}</div>
        </div>

        {/* Active Service Jobs */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">{t('dashboard.open_tickets')}</span>
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
              <Wrench className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2 text-left">
            <span className="text-2xl font-bold text-slate-800">{activeServiceTickets} {t('common.active')}</span>
            <span className="text-[10px] font-semibold text-slate-400">of {tickets.length} total</span>
          </div>
          <div className="text-[10px] text-slate-400 mt-2 text-left">{t('dashboard.unresolved_note')}</div>
        </div>

        {/* Headcount */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">{t('sidebar.employees')}</span>
            <div className="p-2 bg-slate-50 text-slate-700 rounded-xl">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2 text-left">
            <span className="text-2xl font-bold text-slate-800">
              {employees.length} {employees.length === 1 ? 'Employee' : 'Employees'}
            </span>
            <span className="text-[10px] font-semibold text-emerald-600">100% {t('common.active')}</span>
          </div>
          <div className="text-[10px] text-slate-400 mt-2 text-left">{t('dashboard.employees_note')}</div>
        </div>

      </div>

      {/* Primary Analytics & Quick Actions Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" id="dashboard-charts-layout">
        
        {/* Sales Trend Chart Card */}
        <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="space-y-0.5 text-left">
              <h3 className="text-sm font-bold text-slate-800">{t('dashboard.monthly_revenue')}</h3>
              <p className="text-[10px] text-slate-400">{t('dashboard.revenue_desc')}</p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 bg-slate-100 text-slate-600 rounded-full">FY 2026</span>
          </div>
          <CustomAreaChart data={revenueChartData} color="#3b82f6" height={220} />
        </div>

        {/* Quick Dispatch Action Menu */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3 mb-4">
              <Zap className="w-4 h-4 text-amber-500" />
              <h3 className="text-sm font-bold text-slate-800">{t('dashboard.quick_dispatch')}</h3>
            </div>

            <div className="grid grid-cols-2 gap-3" id="quick-dispatch-grid">
              <button
                id="quick-act-invoice"
                onClick={() => onQuickAction('invoice')}
                className="p-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 hover:border-slate-300 rounded-xl text-left space-y-2 transition-all group"
              >
                <div className="w-7 h-7 bg-emerald-50 text-emerald-600 rounded-lg flex items-center justify-center font-bold text-xs group-hover:scale-105 transition-transform">+₹</div>
                <div>
                  <div className="text-xs font-bold text-slate-800">{t('dashboard.new_invoice')}</div>
                  <p className="text-[9px] text-slate-400 mt-0.5">{t('dashboard.new_invoice_desc')}</p>
                </div>
              </button>

              <button
                id="quick-act-product"
                onClick={() => onQuickAction('product')}
                className="p-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 hover:border-slate-300 rounded-xl text-left space-y-2 transition-all group"
              >
                <div className="w-7 h-7 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center font-bold text-xs group-hover:scale-105 transition-transform">In</div>
                <div>
                  <div className="text-xs font-bold text-slate-800">{t('inventory.add_product')}</div>
                  <p className="text-[9px] text-slate-400 mt-0.5">{t('dashboard.add_stock_desc')}</p>
                </div>
              </button>

              <button
                id="quick-act-ticket"
                onClick={() => onQuickAction('ticket')}
                className="p-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 hover:border-slate-300 rounded-xl text-left space-y-2 transition-all group"
              >
                <div className="w-7 h-7 bg-indigo-50 text-indigo-600 rounded-lg flex items-center justify-center font-bold text-xs group-hover:scale-105 transition-transform">Srv</div>
                <div>
                  <div className="text-xs font-bold text-slate-800">{t('service.raise_ticket')}</div>
                  <p className="text-[9px] text-slate-400 mt-0.5">{t('dashboard.log_ticket_desc')}</p>
                </div>
              </button>

              <button
                id="quick-act-reports"
                onClick={() => onTabChange('reports')}
                className="p-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 hover:border-slate-300 rounded-xl text-left space-y-2 transition-all group"
              >
                <div className="w-7 h-7 bg-slate-100 text-slate-700 rounded-lg flex items-center justify-center font-bold text-xs group-hover:scale-105 transition-transform">Pdf</div>
                <div>
                  <div className="text-xs font-bold text-slate-800">{t('reports.export_data')}</div>
                  <p className="text-[9px] text-slate-400 mt-0.5">{t('dashboard.export_pdf_desc')}</p>
                </div>
              </button>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
            <span>{t('dashboard.client_pipeline')}</span>
            <span className="flex items-center gap-1.5 font-semibold text-emerald-600">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" /> {t('dashboard.sandbox_live')}
            </span>
          </div>
        </div>

      </div>

      {/* Product Replacement Analytics Section */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6 text-left my-6" id="dashboard-replacements-analytics">
        <div className="border-b border-slate-100/80 pb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-lg font-black text-slate-800 flex items-center gap-2.5 tracking-tight">
              <div className="p-1.5 bg-indigo-500/10 text-indigo-600 rounded-lg">
                <RefreshCw className="w-5 h-5 animate-spin-slow" />
              </div>
              Product Replacement & Refund Analytics
            </h3>
            <p className="text-xs text-slate-400 font-medium">Track and monitor replacement costs, customer refunds, and additional upgrade income.</p>
          </div>
          <div className="flex gap-4 text-[11px] font-bold text-slate-650 bg-slate-50/80 p-2 rounded-xl border border-slate-100 self-start sm:self-auto">
            <span className="flex items-center gap-2 px-2 py-0.5"><span className="w-3 h-3 bg-gradient-to-br from-emerald-400 to-emerald-600 rounded-md shadow-sm" /> Upgrade Income</span>
            <span className="flex items-center gap-2 px-2 py-0.5"><span className="w-3 h-3 bg-gradient-to-br from-rose-400 to-rose-600 rounded-md shadow-sm" /> Refunds Issued</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* SVG Dual-Bar Chart */}
          <div className="md:col-span-2 bg-slate-50/50 backdrop-blur-sm p-5 rounded-2xl border border-slate-100 flex flex-col justify-between shadow-[inset_0_1px_3px_rgba(0,0,0,0.02)]">
            <div className="w-full overflow-x-auto">
              <svg viewBox={`0 0 ${replWidth} ${replHeight}`} className="w-full h-auto min-w-[500px]">
                {/* Grid Lines */}
                {[0, 1, 2, 3, 4].map((step) => {
                  const val = (roundedMaxRepl / 4) * step;
                  const y = replHeight - replPaddingBottom - (replChartHeight / 4) * step;
                  return (
                    <g key={step} className="opacity-40">
                      <line
                        x1={replPaddingLeft}
                        y1={y}
                        x2={replWidth - replPaddingRight}
                        y2={y}
                        stroke="#e2e8f0"
                        strokeWidth="1"
                        strokeDasharray="4 4"
                      />
                      <text
                        x={replPaddingLeft - 8}
                        y={y + 4}
                        textAnchor="end"
                        className="text-[10px] fill-slate-400 font-mono"
                      >
                        ₹{val.toLocaleString()}
                      </text>
                    </g>
                  );
                })}

                {/* Bars */}
                {replChartData.map((d, index) => {
                  const xCenter = replPaddingLeft + replGroupGap + index * (replBarWidth * 2 + replGroupGap);
                  
                  // Income Bar (Upgrade)
                  const incomeHeight = (d.income / roundedMaxRepl) * replChartHeight;
                  const incomeY = replHeight - replPaddingBottom - incomeHeight;
                  const incomeX = xCenter - replBarWidth - 2;

                  // Refund Bar
                  const refundHeight = (d.refund / roundedMaxRepl) * replChartHeight;
                  const refundY = replHeight - replPaddingBottom - refundHeight;
                  const refundX = xCenter + 2;

                  const isBarHovered = hoveredBar && hoveredBar.index === index;

                  return (
                    <g key={index}>
                      {/* Background hover guide line for the month */}
                      {isBarHovered && (
                        <line
                          x1={xCenter}
                          y1={replPaddingTop}
                          x2={xCenter}
                          y2={replHeight - replPaddingBottom}
                          stroke="#cbd5e1"
                          strokeWidth="1"
                          strokeDasharray="2 2"
                          className="opacity-40"
                        />
                      )}

                      {/* Income Bar */}
                      <rect
                        x={incomeX}
                        y={incomeY}
                        width={replBarWidth}
                        height={incomeHeight > 0 ? incomeHeight : 0}
                        fill="url(#emeraldGradient)"
                        rx="3"
                        className="transition-all duration-300 cursor-pointer hover:brightness-110"
                        style={{ filter: isBarHovered && hoveredBar.type === 'income' ? 'drop-shadow(0px 0px 6px rgba(16, 185, 129, 0.4))' : 'none' }}
                        onMouseEnter={() => setHoveredBar({ index, type: 'income' })}
                        onMouseLeave={() => setHoveredBar(null)}
                      />

                      {/* Refund Bar */}
                      <rect
                        x={refundX}
                        y={refundY}
                        width={replBarWidth}
                        height={refundHeight > 0 ? refundHeight : 0}
                        fill="url(#roseGradient)"
                        rx="3"
                        className="transition-all duration-300 cursor-pointer hover:brightness-110"
                        style={{ filter: isBarHovered && hoveredBar.type === 'refund' ? 'drop-shadow(0px 0px 6px rgba(244, 63, 94, 0.4))' : 'none' }}
                        onMouseEnter={() => setHoveredBar({ index, type: 'refund' })}
                        onMouseLeave={() => setHoveredBar(null)}
                      />

                      {/* X-Axis Labels */}
                      <text
                        x={xCenter}
                        y={replHeight - replPaddingBottom + 18}
                        textAnchor="middle"
                        className={`text-[10px] font-bold transition-colors duration-200 ${isBarHovered ? 'fill-indigo-600 font-black' : 'fill-slate-500'}`}
                      >
                        {d.label}
                      </text>

                      {/* Dynamic Tooltip: green bar shows upgrade profit only, red bar shows refund only */}
                      {isBarHovered && (() => {
                        const anchorX = hoveredBar.type === 'income' ? incomeX + replBarWidth / 2 : refundX + replBarWidth / 2;
                        const anchorY = hoveredBar.type === 'income' ? incomeY : refundY;
                        const tooltipWidth = 160;
                        const tooltipHeight = 26;
                        
                        // Keep tooltip within horizontal limits [5, replWidth - tooltipWidth - 5]
                        const rectX = Math.max(5, Math.min(replWidth - tooltipWidth - 5, anchorX - tooltipWidth / 2));
                        const textX = rectX + tooltipWidth / 2;
                        
                        // Keep tooltip within vertical limits
                        const rectY = Math.max(5, anchorY - 36);
                        const textY = rectY + 16;
                        
                        return (
                          <g className="transition-all duration-300 ease-out">
                            <rect
                              x={rectX}
                              y={rectY}
                              width={tooltipWidth}
                              height={tooltipHeight}
                              fill="#0f172a"
                              rx="8"
                              className="shadow-2xl"
                              style={{ filter: 'drop-shadow(0 4px 10px rgba(0, 0, 0, 0.3))' }}
                            />
                            <text
                              x={textX}
                              y={textY}
                              textAnchor="middle"
                              fill={hoveredBar.type === 'income' ? '#34d399' : '#f87171'}
                              className="text-[9.5px] font-black font-mono tracking-wide"
                            >
                              {hoveredBar.type === 'income' 
                                ? `Upgrade Profit: +₹${d.income.toLocaleString('en-IN')}` 
                                : `Refund Issued: -₹${d.refund.toLocaleString('en-IN')}`}
                            </text>
                          </g>
                        );
                      })()}
                    </g>
                  );
                })}

                {/* Gradients Definitions */}
                <defs>
                  <linearGradient id="emeraldGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" />
                    <stop offset="100%" stopColor="#059669" />
                  </linearGradient>
                  <linearGradient id="roseGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.9" />
                    <stop offset="100%" stopColor="#e11d48" stopOpacity="0.9" />
                  </linearGradient>
                </defs>

                {/* Base Line */}
                <line
                  x1={replPaddingLeft}
                  y1={replHeight - replPaddingBottom}
                  x2={replWidth - replPaddingRight}
                  y2={replHeight - replPaddingBottom}
                  stroke="#cbd5e1"
                  strokeWidth="1.5"
                />
              </svg>
            </div>
            <div className="text-[10px] text-slate-400 text-center font-mono mt-2">
              Hover over bars to view detailed monthly values
            </div>
          </div>

          {/* Replacements Summary Stats & Quick Facts */}
          <div className="flex flex-col gap-4 justify-between">
            {/* Total Upgrade Revenue Card */}
            <div className="bg-gradient-to-br from-emerald-50/90 to-teal-50/40 p-4 rounded-2xl border border-emerald-100/85 shadow-[0_2px_8px_rgba(16,185,129,0.03)] text-left flex items-start gap-3.5 hover:shadow-[0_4px_16px_rgba(16,185,129,0.08)] hover:-translate-y-0.5 transition-all duration-300 group">
              <div className="p-2.5 bg-emerald-500 text-white rounded-xl shadow-[0_4px_10px_rgba(16,185,129,0.2)] group-hover:scale-110 transition-transform duration-350">
                <ArrowUpRight className="w-4 h-4 font-bold" />
              </div>
              <div className="space-y-1 flex-1">
                <span className="text-[10px] uppercase font-black text-emerald-800 tracking-wider">Total Upgrade Revenue</span>
                <div className="text-xl font-black text-emerald-700 flex items-baseline gap-1">
                  +₹{replacements.filter(r => r.priceDifference > 0).reduce((sum, r) => sum + r.priceDifference, 0).toLocaleString('en-IN')}
                </div>
                <p className="text-[9.5px] leading-relaxed text-slate-500 font-medium">
                  Additional revenue collected from customers who upgraded their products during replacement.
                </p>
              </div>
            </div>

            {/* Total Refunds Issued Card */}
            <div className="bg-gradient-to-br from-rose-50/90 to-pink-50/40 p-4 rounded-2xl border border-rose-100/85 shadow-[0_2px_8px_rgba(244,63,94,0.03)] text-left flex items-start gap-3.5 hover:shadow-[0_4px_16px_rgba(244,63,94,0.08)] hover:-translate-y-0.5 transition-all duration-300 group">
              <div className="p-2.5 bg-rose-500 text-white rounded-xl shadow-[0_4px_10px_rgba(244,63,94,0.2)] group-hover:scale-110 transition-transform duration-350">
                <ArrowDownRight className="w-4 h-4 font-bold" />
              </div>
              <div className="space-y-1 flex-1">
                <span className="text-[10px] uppercase font-black text-rose-800 tracking-wider">Total Refunds Issued</span>
                <div className="text-xl font-black text-rose-700 flex items-baseline gap-1">
                  -₹{totalRefunds.toLocaleString('en-IN')}
                </div>
                {pendingRefunds > 0 && (
                  <div className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full inline-block">
                    ⏳ બાકી (Pending): ₹{pendingRefunds.toLocaleString('en-IN')}
                  </div>
                )}
                <p className="text-[9.5px] leading-relaxed text-slate-500 font-medium">
                  Refunds returned to customers due to replacements with lower priced models (subtracted from revenue).
                </p>
              </div>
            </div>

            {/* Replacement KPI Card */}
            <div className="bg-gradient-to-br from-indigo-50/90 to-violet-50/40 p-4 rounded-2xl border border-indigo-100/85 shadow-[0_2px_8px_rgba(99,102,241,0.03)] text-left flex items-start gap-3.5 hover:shadow-[0_4px_16px_rgba(99,102,241,0.08)] hover:-translate-y-0.5 transition-all duration-300 group">
              <div className="p-2.5 bg-indigo-500 text-white rounded-xl shadow-[0_4px_10px_rgba(99,102,241,0.2)] group-hover:scale-110 transition-transform duration-350">
                <Activity className="w-4 h-4 font-bold" />
              </div>
              <div className="space-y-2 flex-1">
                <span className="text-[10px] uppercase font-black text-indigo-800 tracking-wider">Replacement KPI</span>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-0.5">
                    <div className="text-[9px] font-bold text-slate-450 uppercase tracking-wider">Total Claims</div>
                    <div className="text-lg font-black text-slate-800">{replacements.length}</div>
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-[9px] font-bold text-slate-450 uppercase tracking-wider">Net Impact</div>
                    <div className={`text-lg font-black ${replacements.reduce((sum, r) => sum + r.priceDifference, 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {replacements.reduce((sum, r) => sum + r.priceDifference, 0) >= 0 ? '+' : ''}
                      ₹{replacements.reduce((sum, r) => sum + r.priceDifference, 0).toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Secondary Row: Service Tickets chart, Activity Timeline & Corporate Calendar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" id="dashboard-secondary-layout">
        
        {/* Ticket Type Breakdown */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="border-b border-slate-100 pb-3 text-left">
            <h3 className="text-sm font-bold text-slate-800">{t('dashboard.ticket_categories')}</h3>
            <p className="text-[10px] text-slate-400">{t('dashboard.ticket_categories_desc')}</p>
          </div>
          <CustomBarChart data={ticketChartData} color="#6366f1" height={180} />
        </div>

        {/* Corporate Calendar Widget */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3 flex flex-col justify-between">
          <div className="border-b border-slate-100 pb-2 flex items-center justify-between">
            <div className="text-left">
              <h3 className="text-sm font-bold text-slate-800">{t('dashboard.service_calendar')}</h3>
              <p className="text-[10px] text-slate-400">{t('dashboard.service_calendar_desc')}</p>
            </div>
            <Calendar className="w-4 h-4 text-slate-400" />
          </div>

          <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1 custom-scrollbar text-left">
            {scheduledEvents.length === 0 ? (
              <div className="text-center py-6 text-slate-400 text-xs">{t('dashboard.no_activities')}</div>
            ) : (
              scheduledEvents.map((evt, i) => (
                <div key={i} className="p-2 bg-slate-50 border-l-4 border-indigo-500 rounded-r-lg flex items-center justify-between text-xs">
                  <div className="space-y-0.5">
                    <div className="font-semibold text-slate-800 truncate max-w-[150px]">{evt.title}</div>
                    <div className="text-[10px] text-slate-400 font-mono">{evt.date}</div>
                  </div>
                  <span className={`text-[8px] uppercase font-bold px-1.5 py-0.5 rounded-full ${evt.priority === 'Critical' || evt.priority === 'High' ? 'bg-rose-100 text-rose-700' : 'bg-slate-200 text-slate-600'}`}>
                    {evt.priority}
                  </span>
                </div>
              ))
            )}
          </div>

          <div className="text-[10px] text-slate-400 text-left pt-2 border-t border-slate-100">
            {t('dashboard.sidebar_note')}
          </div>
        </div>

        {/* Real-Time Security Audit Logs */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
          <div className="border-b border-slate-100 pb-2 flex items-center justify-between">
            <div className="text-left">
              <h3 className="text-sm font-bold text-slate-800">{t('dashboard.audit_logs')}</h3>
              <p className="text-[10px] text-slate-400">{t('dashboard.audit_logs_desc')}</p>
            </div>
            <Activity className="w-4 h-4 text-slate-400" />
          </div>

          <div className="space-y-3 max-h-[170px] overflow-y-auto pr-1 custom-scrollbar text-left">
            {auditLogs.slice(0, 4).map((log, idx) => (
              <div key={`${log.id}-${idx}`} className="flex gap-2 text-xs">
                <div className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0 mt-1.5" />
                <div className="space-y-0.5">
                  <p className="text-slate-700 leading-tight">
                    <strong className="font-semibold text-slate-900">{log.user}</strong> ({log.role}): {log.action}
                  </p>
                  <div className="flex gap-2 text-[9px] text-slate-400 font-mono">
                    <span>{log.timestamp}</span>
                    <span>&bull;</span>
                    <span>IP: {log.ipAddress}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>

    </div>
  );
}
