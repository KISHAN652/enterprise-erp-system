/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { 
  Search, Users, CalendarCheck, FolderHeart, Activity, Check, 
  X, LogIn, LogOut, FileCheck, CheckCircle2, AlertCircle, Trash2
} from 'lucide-react';
import { Employee, AttendanceRecord, LeaveRequest, UserRole } from '../../types';
import { useLanguage } from '../../utils/LanguageContext';

interface EmployeeManagerProps {
  employees: Employee[];
  attendance: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  userRole: UserRole;
  currentUserEmail: string;
  onClockIn: (employeeId: string) => void;
  onClockOut: (employeeId: string) => void;
  onApproveLeave: (id: string) => void;
  onRejectLeave: (id: string) => void;
  onApproveEmployeeRequest: (id: string) => void; // for onboarding request queue
  pendingJoinRequests?: any[]; // pass requests
  onDeleteEmployee?: (id: string) => void;
}

export default function EmployeeManager({
  employees,
  attendance,
  leaveRequests,
  userRole,
  currentUserEmail,
  onClockIn,
  onClockOut,
  onApproveLeave,
  onRejectLeave,
  onApproveEmployeeRequest,
  pendingJoinRequests = [],
  onDeleteEmployee
}: EmployeeManagerProps) {
  const { t } = useLanguage();
  // Tabs: 'directory' | 'requests'
  const [empTab, setEmpTab] = useState<'directory' | 'requests'>('directory');
  const [search, setSearch] = useState('');

  // Find the currently active user to offer direct Clock In / Clock Out simulation!
  const currentEmployee = employees.find(e => e.email === currentUserEmail) || employees[0];

  // Check current employee status today
  const todayStr = '2026-06-26';
  const todayRecord = attendance.find(a => a.employeeId === currentEmployee?.id && a.date === todayStr);

  return (
    <div className="space-y-6 font-sans select-none" id="employee-manager-module">
      
      {/* Module Title */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-200 pb-5" id="employee-header">
        <div className="text-left">
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">{t('employees.title')}</h1>
          <p className="text-xs text-slate-400">{t('employees.subtitle')}</p>
        </div>
      </div>

      {/* Module Subtabs selector */}
      <div className="flex border-b border-slate-200" id="employee-subtabs">
        {[
          { id: 'directory', label: t('employees.directory'), count: employees.length },
          { id: 'requests', label: t('employees.join_requests_tab'), count: pendingJoinRequests.length }
        ].map(tab => (
          <button
            key={tab.id}
            id={`emp-subtab-${tab.id}`}
            onClick={() => setEmpTab(tab.id as any)}
            className={`px-5 py-3 text-xs font-semibold border-b-2 transition-all flex items-center gap-2 ${empTab === tab.id ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
          >
            <span>{tab.label}</span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${empTab === tab.id ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-500'}`}>{tab.count}</span>
          </button>
        ))}
      </div>

      {/* SEARCH OR FILTERS TOOLBAR */}
      <div className="flex items-center gap-3 bg-white p-3 rounded-xl border border-slate-200" id="employee-search-toolbar">
        <Search className="w-4 h-4 text-slate-400" />
        <input
          id="employee-search-input"
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={`Search ${empTab}...`}
          className="w-full bg-transparent text-slate-700 text-xs outline-none"
        />
      </div>

      {/* SUB-TAB CONTENTS (TABLES) */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm text-left">
        
        {/* Tab 1: DIRECTORY TABLE */}
        {empTab === 'directory' && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left" id="employee-directory-table">
               <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50 text-[11px] text-slate-500 font-semibold">
                  <th className="p-4">Employee Full Name</th>
                  <th className="p-4">Official Email</th>
                  <th className="p-4">Authorized Access Role</th>
                  <th className="p-4">Corporate Department</th>
                  <th className="p-4">Joined Date</th>
                  <th className="p-4">Active Status</th>
                  <th className="p-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                {employees
                  .filter(e => e.name.toLowerCase().includes(search.toLowerCase()) || e.role.toLowerCase().includes(search.toLowerCase()))
                  .map(e => {
                    const isSelf = e.email.toLowerCase() === currentUserEmail.toLowerCase();
                    return (
                      <tr key={e.id} className="hover:bg-slate-50/50 transition-colors" id={`employee-row-${e.id}`}>
                        <td className="p-4 font-bold text-slate-800">{e.name}</td>
                        <td className="p-4 text-slate-500 font-mono">{e.email}</td>
                        <td className="p-4">
                          <span className="px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-100 rounded-full font-semibold text-[10px]">
                            {e.role}
                          </span>
                        </td>
                        <td className="p-4 text-slate-600 font-medium">{e.department}</td>
                        <td className="p-4 text-slate-500 font-mono">{e.joinedDate}</td>
                        <td className="p-4">
                          <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-full text-[10px] font-semibold">
                            {e.status}
                          </span>
                        </td>
                        <td className="p-4 text-center">
                          {!isSelf && (
                            <button
                              id={`btn-delete-employee-${e.id}`}
                              onClick={() => onDeleteEmployee && onDeleteEmployee(e.id)}
                              className="p-2 hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-transparent hover:border-rose-100 rounded-xl transition-all cursor-pointer"
                              title="Delete Employee"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}



        {/* Tab 4: WORKSPACE REQUESTS QUEUE */}
        {empTab === 'requests' && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left" id="workspace-join-requests-table">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50 text-[11px] text-slate-500 font-semibold">
                  <th className="p-4">Applicant Full Name</th>
                  <th className="p-4">Proposed Corporate Email</th>
                  <th className="p-4">Target operational Role</th>
                  <th className="p-4">Request Timestamp</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-center">Owner Approval Shifting</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                {pendingJoinRequests.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-12 text-center text-slate-400">
                      No active workspace join requests are pending approval. 
                      <p className="text-[10px] text-slate-400 mt-1">To test this, log out and complete the Employee Onboarding pipeline.</p>
                    </td>
                  </tr>
                ) : (
                  pendingJoinRequests.map(req => (
                    <tr key={req.id} className="hover:bg-slate-50/50 transition-colors" id={`join-request-row-${req.id}`}>
                      <td className="p-4 font-bold text-slate-800">{req.name}</td>
                      <td className="p-4 text-slate-500 font-mono">{req.email}</td>
                      <td className="p-4">
                        <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-100 rounded-full font-semibold text-[10px]">
                          {req.role}
                        </span>
                      </td>
                      <td className="p-4 text-slate-400 font-mono">{req.requestedAt}</td>
                      <td className="p-4">
                        {req.status === 'Pending' ? (
                          <span className="px-2 py-0.5 bg-amber-50 text-amber-700 border border-amber-100 rounded-full text-[10px] font-semibold animate-pulse">
                            Pending Approval
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-full text-[10px] font-semibold animate-pulse">
                            Approved - Share Code
                          </span>
                        )}
                      </td>

                      {/* Admin Approve Trigger / Code display */}
                      <td className="p-4 text-center">
                        {req.status === 'Pending' ? (
                          <button
                            id={`btn-approve-request-${req.id}`}
                            onClick={() => onApproveEmployeeRequest(req.id)}
                            className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-lg text-[10px] shadow-sm flex items-center gap-1 mx-auto cursor-pointer"
                          >
                            <FileCheck className="w-3 h-3" /> Approve & Issue Profile
                          </button>
                        ) : (
                          <div className="flex items-center justify-center gap-1.5">
                            <span className="px-2.5 py-1 bg-emerald-600 text-white font-mono font-bold rounded text-xs select-all">
                              {req.approvalCode}
                            </span>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

      </div>

    </div>
  );
}
