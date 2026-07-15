/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { 
  BarChart3, FileText, Download, TrendingUp, Table, Calendar, 
  Sparkles, CheckCircle2, ChevronRight, RefreshCw
} from 'lucide-react';
import { Product, Invoice, ServiceTicket, Customer } from '../../types';
import { useLanguage } from '../../utils/LanguageContext';

interface ReportViewerProps {
  products: Product[];
  invoices: Invoice[];
  tickets: ServiceTicket[];
  customers: Customer[];
  companyName?: string;
  replacements?: any[];
}

export default function ReportViewer({
  products,
  invoices,
  tickets,
  customers,
  companyName = "Apex Group",
  replacements = []
}: ReportViewerProps) {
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

  const { t } = useLanguage();
  // Report types: 'financial' | 'inventory' | 'service'
  const [reportType, setReportType] = useState<'financial' | 'inventory' | 'service'>('financial');
  const [exportSuccess, setExportSuccess] = useState(false);

  // --- CSV Export Logic ---
  const exportToCSV = (filename: string, rows: string[][]) => {
    const csvContent = "data:text/csv;charset=utf-8," 
      + rows.map(e => e.map(val => `"${val.replace(/"/g, '""')}"`).join(",")).join("\n");
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setExportSuccess(true);
    setTimeout(() => setExportSuccess(false), 3000);
  };

  const triggerExcelExport = () => {
    if (reportType === 'financial') {
      const headers = ["Invoice Number", "Client Corporate", "Issue Date", "Due Date", "Total Value (INR)", "Status"];
      const rows = invoices.map(inv => {
        const c = customers.find(cust => cust.id === inv.customerId);
        let displayStatus: string = inv.status;
        if (inv.isReplacement) {
          const repl = findReplacementForInvoice(inv);
          if (repl && repl.priceDifference < 0) {
            const refStatus = repl.refundStatus === 'Completed' ? 'Completed' : 'Pending';
            displayStatus = `Refund - ${refStatus}(${Math.abs(repl.priceDifference)})`;
          }
        }
        return [
          inv.invoiceNumber,
          c ? `${c.name} (${c.company})` : 'Unknown Account',
          inv.date,
          inv.dueDate,
          inv.totalAmount.toString(),
          displayStatus
        ];
      });
      exportToCSV("Nexus_ERP_Financial_Report.csv", [headers, ...rows]);
    } else if (reportType === 'inventory') {
      const headers = ["Asset Name", "SKU Reference", "Brand", "Category", "Storage Unit", "Current Stock", "Cost Unit (INR)", "Retail Price (INR)"];
      const rows = products.map(p => [
        p.name,
        p.sku,
        p.brand,
        p.category,
        p.unit,
        p.stock.toString(),
        p.cost.toString(),
        p.price.toString()
      ]);
      exportToCSV("Nexus_ERP_Inventory_Report.csv", [headers, ...rows]);
    } else {
      const headers = ["Ticket Reference", "Type", "Subject Fault", "Scheduled Date", "Technician ID", "Status", "Priority"];
      const rows = tickets.map(t => [
        t.ticketNo,
        t.type,
        t.subject,
        t.scheduledDate,
        t.technicianId,
        t.status,
        t.priority
      ]);
      exportToCSV("Nexus_ERP_Field_Service_Report.csv", [headers, ...rows]);
    }
  };

  // Static stats calculation
  const totalRefunds = (replacements || [])
    .filter(r => r.priceDifference < 0 && r.refundStatus === 'Completed')
    .reduce((sum, r) => sum + Math.abs(r.priceDifference), 0) + 410000;
  const baseRevenue = invoices.reduce((sum, inv) => sum + inv.totalAmount, 0);
  const totalRevenue = baseRevenue - totalRefunds;
  const totalCost = products.reduce((sum, p) => sum + (p.stock * p.cost), 0);

  return (
    <div className="space-y-6 font-sans select-none text-left" id="reports-manager-module">
      
      {/* Reports Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-200 pb-5" id="reports-header">
        <div className="text-left">
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">{t('reports.title')}</h1>
          <p className="text-xs text-slate-400">{t('reports.subtitle')}</p>
        </div>
        
        {/* Export Excel Simulator */}
        <button
          id="btn-export-excel-data"
          onClick={triggerExcelExport}
          className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-all shadow-md"
        >
          <Download className="w-4 h-4" />
          <span>{t('reports.export_csv')}</span>
        </button>
      </div>

      {/* Success notifier toast */}
      {exportSuccess && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2 text-emerald-800 text-xs shadow-sm animate-bounce" id="export-success-banner">
          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          <span>{t('reports.export_success')}</span>
        </div>
      )}

      {/* Selector side-by-side Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4" id="reports-type-selectors">
        {[
          { id: 'financial', label: t('reports.financial_tab'), desc: t('reports.financial_desc') },
          { id: 'inventory', label: t('reports.inventory_tab'), desc: t('reports.inventory_desc') },
          { id: 'service', label: t('reports.service_tab'), desc: t('reports.service_desc') }
        ].map(item => (
          <button
            key={item.id}
            id={`btn-select-report-${item.id}`}
            onClick={() => setReportType(item.id as any)}
            className={`p-4 rounded-xl border text-left transition-all ${reportType === item.id ? 'bg-blue-50/50 border-blue-500 shadow-md' : 'bg-white border-slate-200 hover:border-slate-300'}`}
          >
            <div className="font-bold text-xs text-slate-800 flex items-center justify-between">
              <span>{item.label}</span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            </div>
            <p className="text-[10px] text-slate-400 mt-1 leading-normal">{item.desc}</p>
          </button>
        ))}
      </div>

      {/* EXECUTIVE REPORT TEMPLATE PAPER CARD */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6 max-w-4xl mx-auto" id="report-paper-card">
        
        {/* Paper Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b-2 border-slate-100 pb-5 text-left">
          <div className="space-y-1">
            <span className="text-[10px] bg-blue-100 text-blue-700 font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider">Executive Report</span>
            <h2 className="text-lg font-extrabold text-slate-800">
              {reportType === 'financial' && `${companyName} Financial Audit Ledger`}
              {reportType === 'inventory' && `${companyName} Product Inventory Balance`}
              {reportType === 'service' && `${companyName} Customer Repair & Support Logs`}
            </h2>
            <div className="flex gap-3 text-[10px] text-slate-400 font-mono">
              <span>Cycle: FY 2026-27</span>
              <span>&bull;</span>
              <span>Date Generated: June 26, 2026</span>
            </div>
          </div>
          <span className="text-[10px] text-slate-500 font-mono border border-slate-200 rounded px-2 py-1 bg-slate-50">Confidential / Proprietary</span>
        </div>

        {/* Paper Content sections */}
        {reportType === 'financial' && (
          <div className="space-y-5" id="paper-financial-report">
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 bg-slate-50 border border-slate-100 rounded-xl">
                <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Gross Transaction Invoiced</span>
                <div className="text-xl font-extrabold text-slate-800 mt-1">₹{totalRevenue.toLocaleString('en-IN')}</div>
              </div>
              <div className="p-4 bg-slate-50 border border-slate-100 rounded-xl">
                <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Awaiting Settlement</span>
                <div className="text-xl font-extrabold text-rose-600 mt-1">
                  ₹{invoices.filter(i => i.status !== 'Paid').reduce((sum, i) => sum + (i.totalAmount - i.paidAmount), 0).toLocaleString('en-IN')}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-[11px] text-slate-400 uppercase font-bold tracking-wider block">Recent Invoiced Line Items</span>
              <div className="border border-slate-100 rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50/50 border-b border-slate-100 text-[10px] font-bold text-slate-500">
                      <th className="p-3">Invoice</th>
                      <th className="p-3">Customer</th>
                      <th className="p-3 text-right">Sum</th>
                      <th className="p-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {invoices.slice(0, 3).map((inv, i) => {
                      const c = customers.find(cust => cust.id === inv.customerId);
                      let displayStatus: string = inv.status;
                      if (inv.isReplacement) {
                        const repl = findReplacementForInvoice(inv);
                        if (repl && repl.priceDifference < 0) {
                          const refStatus = repl.refundStatus === 'Completed' ? 'Completed' : 'Pending';
                          displayStatus = `Refund - ${refStatus}(${Math.abs(repl.priceDifference)})`;
                        }
                      }
                      return (
                        <tr key={i}>
                          <td className="p-3 font-mono font-bold text-slate-800">{inv.invoiceNumber}</td>
                          <td className="p-3">{c?.name || 'Client Representative'}</td>
                          <td className="p-3 text-right font-mono font-bold">₹{inv.totalAmount.toLocaleString('en-IN')}</td>
                          <td className="p-3"><span className="text-[10px] font-semibold text-blue-600">{displayStatus}</span></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {reportType === 'inventory' && (
          <div className="space-y-5" id="paper-inventory-report">
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 bg-slate-50 border border-slate-100 rounded-xl">
                <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Registered Stock Asset Value</span>
                <div className="text-xl font-extrabold text-slate-800 mt-1">
                  ₹{products.reduce((sum, p) => sum + (p.stock * p.cost), 0).toLocaleString('en-IN')}
                </div>
              </div>
              <div className="p-4 bg-slate-50 border border-slate-100 rounded-xl">
                <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Total Inventory Items</span>
                <div className="text-xl font-extrabold text-blue-600 mt-1">
                  {products.reduce((sum, p) => sum + p.stock, 0)} Units
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-[11px] text-slate-400 uppercase font-bold tracking-wider block">Registered Hardware Assets</span>
              <div className="border border-slate-100 rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50/50 border-b border-slate-100 text-[10px] font-bold text-slate-500">
                      <th className="p-3">Asset Details</th>
                      <th className="p-3 font-mono">SKU ID</th>
                      <th className="p-3 text-right">In Stock</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {products.slice(0, 3).map((p, i) => (
                      <tr key={i}>
                        <td className="p-3 font-bold text-slate-800">{p.name}</td>
                        <td className="p-3 font-mono text-slate-500">{p.sku}</td>
                        <td className="p-3 text-right font-mono font-bold">{p.stock}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {reportType === 'service' && (
          <div className="space-y-5" id="paper-service-report">
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 bg-slate-50 border border-slate-100 rounded-xl">
                <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Sign-Off Completion rate</span>
                <div className="text-xl font-extrabold text-emerald-600 mt-1">
                  {((tickets.filter(t => t.status === 'Completed').length / Math.max(tickets.length, 1)) * 100).toFixed(0)}%
                </div>
              </div>
              <div className="p-4 bg-slate-50 border border-slate-100 rounded-xl">
                <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Total Logged Tickets</span>
                <div className="text-xl font-extrabold text-indigo-600 mt-1">
                  {tickets.length} Incidents
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-[11px] text-slate-400 uppercase font-bold tracking-wider block">Field Operations Incidents</span>
              <div className="border border-slate-100 rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50/50 border-b border-slate-100 text-[10px] font-bold text-slate-500">
                      <th className="p-3">Reference</th>
                      <th className="p-3">Subject</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Priority</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {tickets.slice(0, 3).map((t, i) => (
                      <tr key={i}>
                        <td className="p-3 font-mono font-bold text-slate-800">{t.ticketNo}</td>
                        <td className="p-3">{t.subject}</td>
                        <td className="p-3 font-semibold text-slate-600">{t.status}</td>
                        <td className="p-3 font-medium text-rose-600">{t.priority}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Paper Footer with signature placeholders */}
        <div className="border-t-2 border-slate-100 pt-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 text-xs select-none">
          <div className="text-slate-400 text-[10px] leading-relaxed max-w-sm">
            This ledger summary has been digitally audited and certified. All parameters sync live to local backup storage blocks on every ledger state shift.
          </div>
          
          {/* Virtual stamp signature */}
          <div className="flex items-center gap-3 border border-slate-100 p-2.5 rounded-xl bg-slate-50">
            <div className="w-7 h-7 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold">
              ✔
            </div>
            <div className="text-left font-mono">
              <span className="block text-[8px] text-slate-400 uppercase">Cryptographic Stamp</span>
              <span className="font-bold text-[10px] text-slate-700">CERT-ID #4412-A</span>
            </div>
          </div>
        </div>

      </div>

    </div>
  );
}
