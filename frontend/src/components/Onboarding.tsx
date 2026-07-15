/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Building2, Shield, ShieldCheck, Mail, ArrowRight, Lock, Key, 
  CheckCircle2, UserCheck, Briefcase, Globe, Landmark,
  MapPin, Phone, Palette, Coins, Clock, CalendarDays, Eye, EyeOff,
  AlertCircle, RefreshCw, Package, Receipt, BarChart3
} from 'lucide-react';
import { CompanyInfo, UserRole, EmployeeRequest, Employee } from '../types';
import nexusBg from '../../assets/nexus_bg.png';
import nexusLogo from '../../assets/nexus_logo.jpeg';

interface OnboardingProps {
  companyExists: boolean;
  employees: Employee[];
  activeCompany: CompanyInfo | null;
  adminsCount?: number;
  onSetupComplete: (company: CompanyInfo, adminUser: { name: string; email: string; password?: string }) => void;
  onEmployeeRequestSent: (req: EmployeeRequest, pass?: string) => void;
  existingRequests: EmployeeRequest[];
  onLoginSubmit: (email: string, pass: string, remember?: boolean) => { success: boolean; error?: string } | Promise<{ success: boolean; error?: string }>;
  onAdminRegisterComplete: (adminUser: { name: string; email: string; password?: string }) => void;
  onResetPassword: (email: string, pass: string) => { success: boolean; error?: string } | Promise<{ success: boolean; error?: string }>;
  onFinalizeEmployeeRegister: (email: string, code: string) => { success: boolean; error?: string } | Promise<{ success: boolean; error?: string }>;
}

const LogoIcon = () => (
  <img 
    src={nexusLogo} 
    className="w-14 h-14 shrink-0 object-contain rounded-xl shadow-md border border-white/20" 
    alt="Nexus Logo" 
  />
);

const SparkleStar = () => (
  <svg className="w-4 h-4 text-[#A78BFA]" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2 L14.5 9.5 L22 12 L14.5 14.5 L12 22 L9.5 14.5 L2 12 L9.5 9.5 Z" />
  </svg>
);

const SVGLaptopMockup = () => (
  <div className="relative w-full max-w-lg mx-auto select-none pointer-events-none animate-float">
    {/* Floating Purple Orb */}
    <div className="absolute -top-12 -left-12 w-28 h-28 bg-gradient-to-br from-[#7F5AF0] to-[#A78BFA] rounded-full blur-sm opacity-60 animate-pulse shadow-[0_0_30px_rgba(127,90,240,0.3)]" />
    {/* Floating Glass Orb (Right side) */}
    <div className="absolute -bottom-6 -right-10 w-24 h-24 bg-gradient-to-tr from-[#FF7EB6] to-[#4CC9F0] rounded-full blur-[2px] opacity-75 shadow-lg animate-bounce" style={{ animationDuration: '8s' }} />

    {/* Laptop SVG */}
    <svg viewBox="0 0 600 400" className="w-full h-auto drop-shadow-[0_25px_50px_rgba(127,90,240,0.15)]">
      {/* Display Lid (Back) */}
      <rect x="70" y="30" width="460" height="290" rx="20" fill="#E2E8F0" stroke="#CBD5E1" strokeWidth="2" />
      {/* Screen Inner Border (Bezel) */}
      <rect x="75" y="35" width="450" height="280" rx="16" fill="#0F172A" />
      {/* Screen Display Content */}
      <rect x="85" y="45" width="430" height="260" rx="8" fill="#F8FAFC" />
      
      {/* Dashboard Preview inside Screen */}
      {/* Sidebar */}
      <rect x="85" y="45" width="60" height="260" fill="#FFFFFF" rx="8" />
      <line x1="145" y1="45" x2="145" y2="305" stroke="#E2E8F0" strokeWidth="1" />
      <rect x="95" y="60" width="40" height="8" rx="4" fill="#E2E8F0" />
      <rect x="95" y="80" width="40" height="6" rx="3" fill="#F1F5F9" />
      <rect x="95" y="95" width="40" height="6" rx="3" fill="#F1F5F9" />
      <rect x="95" y="110" width="40" height="6" rx="3" fill="#F1F5F9" />
      
      {/* Top Navbar */}
      <rect x="145" y="45" width="370" height="40" fill="#FFFFFF" />
      <line x1="145" y1="85" x2="515" y2="85" stroke="#E2E8F0" strokeWidth="1" />
      <circle cx="170" cy="65" r="10" fill="#F1F5F9" />
      <rect x="190" y="60" width="80" height="10" rx="5" fill="#E2E8F0" />
      <circle cx="480" cy="65" r="10" fill="#7F5AF0" opacity="0.8" />
      
      {/* Main Grid Area */}
      {/* Grid Box 1 */}
      <rect x="160" y="100" width="165" height="90" rx="10" fill="#FFFFFF" stroke="#F1F5F9" strokeWidth="1" />
      <rect x="175" y="115" width="60" height="8" rx="4" fill="#E2E8F0" />
      <rect x="175" y="130" width="90" height="14" rx="4" fill="#7F5AF0" opacity="0.15" />
      {/* Chart bars in Grid Box 1 */}
      <rect x="175" y="160" width="10" height="20" rx="2" fill="#7F5AF0" />
      <rect x="190" y="152" width="10" height="28" rx="2" fill="#7F5AF0" />
      <rect x="205" y="145" width="10" height="35" rx="2" fill="#FF7EB6" />
      <rect x="220" y="155" width="10" height="25" rx="2" fill="#7F5AF0" />
      
      {/* Grid Box 2 */}
      <rect x="340" y="100" width="160" height="90" rx="10" fill="#FFFFFF" stroke="#F1F5F9" strokeWidth="1" />
      <rect x="355" y="115" width="50" height="8" rx="4" fill="#E2E8F0" />
      {/* Tiny Pie Chart in Grid Box 2 */}
      <circle cx="420" cy="150" r="22" fill="#F1F5F9" />
      <path d="M 420,150 L 420,128 A 22,22 0 0,1 442,150 Z" fill="#3A86FF" />
      <path d="M 420,150 L 442,150 A 22,22 0 1,1 420,128 Z" fill="#7F5AF0" />

      {/* Grid Box 3 - Long Bottom Box */}
      <rect x="160" y="205" width="340" height="85" rx="10" fill="#FFFFFF" stroke="#F1F5F9" strokeWidth="1" />
      <rect x="175" y="218" width="80" height="8" rx="4" fill="#E2E8F0" />
      <line x1="175" y1="240" x2="485" y2="240" stroke="#F1F5F9" strokeWidth="1" />
      <line x1="175" y1="260" x2="485" y2="260" stroke="#F1F5F9" strokeWidth="1" />
      <rect x="175" y="246" width="30" height="6" rx="3" fill="#E2E8F0" />
      <rect x="230" y="246" width="50" height="6" rx="3" fill="#F1F5F9" />
      <rect x="440" y="244" width="40" height="10" rx="5" fill="#E8F5E9" />
      
      {/* Screen Glare effect */}
      <path d="M85 45 L250 45 L85 210 Z" fill="#FFFFFF" opacity="0.04" />

      {/* Laptop Keyboard Hinge */}
      <rect x="250" y="318" width="100" height="10" fill="#94A3B8" />
      {/* Laptop Keyboard Base (Top view) */}
      <path d="M30,325 L570,325 Q585,325 580,332 L550,378 Q545,385 530,385 L70,385 Q55,385 50,378 L20,332 Q15,325 30,325 Z" fill="#E2E8F0" stroke="#CBD5E1" strokeWidth="2" />
      {/* Laptop keyboard trackpad & recess */}
      <rect x="50" y="329" width="500" height="4" fill="#94A3B8" opacity="0.5" />
      <rect x="245" y="350" width="110" height="30" rx="4" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="1" />
    </svg>

    {/* Floating Card 1: Total Sales */}
    <div className="absolute top-8 -left-8 bg-white/80 backdrop-blur-md border border-white/50 rounded-2xl p-4 shadow-xl w-48 animate-float shadow-indigo-100/50" style={{ animationDelay: '1s' }}>
      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Sales</div>
      <div className="text-lg font-black text-slate-800 mt-0.5">₹12,45,000</div>
      <div className="text-[10px] text-emerald-500 font-bold flex items-center gap-1 mt-1">
        <span>↑ 12.5%</span> <span className="text-slate-400 font-normal">this month</span>
      </div>
      {/* Small sparkline SVG */}
      <div className="h-6 w-full mt-2">
        <svg viewBox="0 0 100 20" className="w-full h-full">
          <path d="M0,15 Q15,8 30,12 T60,5 T90,14 T100,8" fill="none" stroke="#7F5AF0" strokeWidth="2" strokeLinecap="round" />
          <path d="M0,15 Q15,8 30,12 T60,5 T90,14 T100,8 L100,20 L0,20 Z" fill="url(#sales-chart-grad)" opacity="0.1" />
          <defs>
            <linearGradient id="sales-chart-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7F5AF0" />
              <stop offset="100%" stopColor="#FFFFFF" />
            </linearGradient>
          </defs>
        </svg>
      </div>
    </div>

    {/* Floating Card 2: Open Tickets */}
    <div className="absolute bottom-16 -right-6 bg-white/80 backdrop-blur-md border border-white/50 rounded-2xl p-4 shadow-xl w-44 animate-float shadow-pink-100/50" style={{ animationDelay: '2s' }}>
      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Open Tickets</div>
      <div className="flex items-baseline gap-2 mt-0.5">
        <span className="text-lg font-black text-slate-800">18</span>
        <span className="text-[10px] text-slate-500 font-medium">10 do soon</span>
      </div>
      <div className="text-[10px] text-rose-500 font-bold flex items-center gap-1 mt-0.5">
        <span>↑ 2.1%</span> <span className="text-slate-400 font-normal">this week</span>
      </div>
      {/* Tiny bar sparkline SVG */}
      <div className="flex items-end gap-1.5 h-6 mt-2 pt-1">
        <div className="bg-[#FF7EB6] w-2 h-3 rounded-full opacity-60" />
        <div className="bg-[#FF7EB6] w-2 h-4 rounded-full opacity-80" />
        <div className="bg-[#FF7EB6] w-2 h-2 rounded-full opacity-50" />
        <div className="bg-[#FF7EB6] w-2 h-5 rounded-full" />
        <div className="bg-[#FF7EB6] w-2 h-3 rounded-full opacity-70" />
        <div className="bg-[#FF7EB6] w-2 h-4 rounded-full" />
      </div>
    </div>
  </div>
);

export default function Onboarding({ 
  companyExists, 
  employees, 
  activeCompany,
  adminsCount: externalAdminsCount,
  onSetupComplete, 
  onEmployeeRequestSent, 
  existingRequests,
  onLoginSubmit,
  onAdminRegisterComplete,
  onResetPassword,
  onFinalizeEmployeeRegister
}: OnboardingProps) {
  // Flows: 'login' | 'welcome' | 'admin-company-verify' | 'admin-register' | 'admin-verify' | 'admin-wizard' | 'employee-role' | 'employee-register' | 'employee-verify' | 'employee-pending' | 'forgot-password' | 'forgot-verify' | 'forgot-reset' | 'employee-finalize-activation'
  const [flowStep, setFlowStep] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname.replace(/^\/+/, '');
      const validFlows = [
        'welcome', 'login', 'admin-company-verify', 'admin-register', 
        'admin-verify', 'admin-wizard', 'employee-role', 'employee-register', 
        'employee-verify', 'employee-pending', 'forgot-password', 'forgot-verify', 
        'forgot-reset', 'employee-finalize-activation'
      ];
      if (validFlows.includes(path)) {
        if (path === 'admin-wizard' && companyExists) {
          return 'login';
        }
        return path;
      }
    }
    return companyExists ? 'login' : 'welcome';
  });

  // Sync flowStep with browser pathname (popstate) changes
  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname.replace(/^\/+/, '');
      const validFlows = [
        'welcome', 'login', 'admin-company-verify', 'admin-register', 
        'admin-verify', 'admin-wizard', 'employee-role', 'employee-register', 
        'employee-verify', 'employee-pending', 'forgot-password', 'forgot-verify', 
        'forgot-reset', 'employee-finalize-activation'
      ];
      if (validFlows.includes(path)) {
        if (path === 'admin-wizard' && companyExists) {
          setFlowStep('login');
        } else {
          setFlowStep(path);
        }
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [companyExists]);

  // Update pathname when flowStep changes locally
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname.replace(/^\/+/, '');
      if (path !== flowStep) {
        const url = new URL(window.location.href);
        url.pathname = '/' + flowStep;
        window.history.pushState({}, '', url.pathname + url.search);
      }
    }
  }, [flowStep]);

  const [loginMode, setLoginMode] = useState<'admin' | 'employee'>('admin');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [activeSlide, setActiveSlide] = useState(0);
  const [showHelpCenter, setShowHelpCenter] = useState(false);
  const [testEmailAddress, setTestEmailAddress] = useState('');
  const [testEmailType, setTestEmailType] = useState<'welcome-admin' | 'welcome-employee' | 'password-changed' | 'email-verified'>('welcome-admin');
  const [testEmailRole, setTestEmailRole] = useState('Salesman');
  const [testEmailStatus, setTestEmailStatus] = useState('');
  const [testEmailLoading, setTestEmailLoading] = useState(false);
  const [showEmailTestCenter, setShowEmailTestCenter] = useState(false);

  // Auto-sliding interval for left side illustrations (every 5 seconds)
  useEffect(() => {
    if (flowStep === 'admin-wizard') return;
    const interval = setInterval(() => {
      setActiveSlide(prev => (prev + 1) % 3);
    }, 5000);
    return () => clearInterval(interval);
  }, [flowStep]);

  // --- Login State ---
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  // --- Company Pre-Verification State ---
  const [verifyCompanyName, setVerifyCompanyName] = useState('');
  const [verifyGstNumber, setVerifyGstNumber] = useState('');
  const [verifyCompanyCode, setVerifyCompanyCode] = useState('');
  const [companyVerifyError, setCompanyVerifyError] = useState('');

  // --- Admin Registration State ---
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState('');
  const [adminCode, setAdminCode] = useState('');

  // --- Employee State ---
  const [selectedRole, setSelectedRole] = useState<UserRole>('Inventory Manager');
  const [empName, setEmpName] = useState('');
  const [empEmail, setEmpEmail] = useState('');
  const [empPassword, setEmpPassword] = useState('');
  const [empConfirmPassword, setEmpConfirmPassword] = useState('');
  const [empCode, setEmpCode] = useState('');
  const [sentRequest, setSentRequest] = useState<EmployeeRequest | null>(null);

  // --- Employee Activation State ---
  const [activationEmail, setActivationEmail] = useState('');
  const [activationCode, setActivationCode] = useState('');
  const [activationError, setActivationError] = useState('');
  const [activationLoading, setActivationLoading] = useState(false);

  const [companyName, setCompanyName] = useState('My Company Solutions');
  const [gstNumber, setGstNumber] = useState('27AAACA1234F1Z5');
  const [address, setAddress] = useState('Tech Industrial Park, Zone 4, Suite 302, Mumbai, IN');
  const [phone, setPhone] = useState('+91 22 5550 1982');
  const [email, setEmail] = useState('operations@mycompany.com');
  const [website, setWebsite] = useState('www.mycompany.com');
  const [category, setCategory] = useState('Manufacturing & Heavy Equipment Services');
  const [currency, setCurrency] = useState('INR (₹)');
  const [timezone, setTimezone] = useState('UTC+05:30 (IST)');
  const [financialYear, setFinancialYear] = useState(() => {
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();
    return month >= 3 ? `FY ${year}-${String(year + 1).slice(-2)}` : `FY ${year - 1}-${String(year).slice(-2)}`;
  });
  const [primaryColor, setPrimaryColor] = useState('#0f172a');
  const [accentColor, setAccentColor] = useState('#3b82f6');
  const [wizardCompanyCode, setWizardCompanyCode] = useState(() => Math.random().toString(36).substring(2, 8).toUpperCase());

  // --- Password Matching & Verification helpers ---
  const [passwordError, setPasswordError] = useState('');
  const [isRealEmailSent, setIsRealEmailSent] = useState(false);

  // --- Forgot Password State ---
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotCode, setForgotCode] = useState('');
  const [forgotGeneratedCode, setForgotGeneratedCode] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState('');
  const [forgotError, setForgotError] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotStatusMessage, setForgotStatusMessage] = useState('');

  // --- Resend Code State ---
  const [resendCount, setResendCount] = useState(0);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [verifyAttempts, setVerifyAttempts] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => {
      setResendCooldown(prev => prev - 1);
    }, 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const handleResendCode = async (targetEmail: string, userName: string, mailSubject: string) => {
    if (resendCount >= 3 || resendCooldown > 0) return;
    
    const newCode = Math.floor(100000 + Math.random() * 900000).toString();
    setForgotGeneratedCode(newCode);

    setForgotLoading(true);
    try {
      const res = await sendVerificationEmailAPI(targetEmail, userName, newCode, mailSubject);
      if (res && res.success && !res.simulated) {
        setIsRealEmailSent(true);
        setForgotStatusMessage("A new verification code was sent to your email.");
      } else if (res && res.simulated) {
        setForgotStatusMessage("Simulation Mode: A new security code was generated.");
      }
      setResendCount(prev => prev + 1);
      setResendCooldown(60); // 1 minute cooldown
      setVerifyAttempts(0);
    } catch (err) {
      console.error("Resend failed:", err);
    } finally {
      setForgotLoading(false);
    }
  };

  // Security checks
  const adminsCount = externalAdminsCount !== undefined && externalAdminsCount !== null
    ? externalAdminsCount
    : employees.filter(e => e.role === 'Admin').length;
  const isAdminsLimitReached = adminsCount >= 4;

  // Real or Simulated verification email helper
  const sendVerificationEmailAPI = async (targetEmail: string, userName: string, code: string, mailSubject: string) => {
    try {
      const response = await fetch("/api/public/send-verification-email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ email: targetEmail, name: userName, code, subject: mailSubject })
      });
      return await response.json();
    } catch (err) {
      console.error("[Email Dispatch API Error]", err);
      return { success: false, error: "Network error" };
    }
  };

  const sendNotificationEmailAPI = async (targetEmail: string, userName: string, type: string, role?: string, companyName?: string) => {
    try {
      const response = await fetch("/api/public/send-notification-email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ email: targetEmail, name: userName, type, role, companyName })
      });
      return await response.json();
    } catch (err) {
      console.error("[Email Notification API Error]", err);
      return { success: false, error: "Network error" };
    }
  };

  const handleSendTestEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testEmailAddress) {
      setTestEmailStatus("Error: Please enter a target email address.");
      return;
    }
    setTestEmailLoading(true);
    setTestEmailStatus("");
    try {
      const res = await sendNotificationEmailAPI(
        testEmailAddress,
        "Test User",
        testEmailType,
        testEmailType === 'welcome-employee' ? testEmailRole : undefined,
        "Nexus ERP"
      );
      if (res && res.success) {
        if (res.simulated) {
          setTestEmailStatus("Simulated: Check your backend FastAPI terminal or server.ts logs.");
        } else {
          setTestEmailStatus("Success! Real test email sent successfully. Check your inbox.");
        }
      } else {
        setTestEmailStatus(`Error: ${res?.error || 'Failed to dispatch email.'}`);
      }
    } catch (err: any) {
      setTestEmailStatus(`Error: ${err?.message || 'Network error occurred.'}`);
    } finally {
      setTestEmailLoading(false);
    }
  };

  // Actions
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    if (!loginEmail || !loginPassword) {
      setLoginError('Email and Password are required.');
      return;
    }
    setIsLoggingIn(true);
    try {
      const res = await onLoginSubmit(loginEmail, loginPassword, rememberMe);
      if (!res.success) {
        setLoginError(res.error || 'Authentication failed.');
      }
    } catch (err: any) {
      setLoginError(err?.message || 'Authentication failed due to a server error.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleCompanyVerify = (e: React.FormEvent) => {
    e.preventDefault();
    setCompanyVerifyError('');
    if (!activeCompany) {
      setCompanyVerifyError('Company details are not currently loaded on the client side. Please check settings.');
      return;
    }

    const nameMatch = verifyCompanyName.trim().toLowerCase() === activeCompany.name.trim().toLowerCase();
    const gstMatch = verifyGstNumber.trim().toLowerCase() === activeCompany.gstNumber.trim().toLowerCase();
    const codeMatch = !activeCompany.companyCode || (verifyCompanyCode.trim().toUpperCase() === activeCompany.companyCode.trim().toUpperCase());

    if (nameMatch && gstMatch && codeMatch) {
      setFlowStep('admin-register');
    } else if (!nameMatch || !gstMatch) {
      setCompanyVerifyError('Verification failed: Company Name or GST/Tax Number does not match active records.');
    } else {
      setCompanyVerifyError('Verification failed: Company Verification Code is incorrect. Contact an existing Admin to retrieve the correct code from settings.');
    }
  };

  const handleAdminRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    if (isAdminsLimitReached) {
      alert("A maximum of 4 Admin accounts have already been registered for this company.");
      return;
    }

    const emailLower = adminEmail.toLowerCase();
    const alreadyApproved = employees.some(emp => emp.email.toLowerCase() === emailLower);
    const alreadyPending = existingRequests.some(req => req.email.toLowerCase() === emailLower);

    if (alreadyApproved) {
      setPasswordError("An account with this email address already exists. Please Sign In instead.");
      return;
    }
    if (alreadyPending) {
      setPasswordError("An account with this email address is already pending approval by the Admin.");
      return;
    }

    if (adminPassword !== adminConfirmPassword) {
      setPasswordError("Passwords do not match. Please re-type both password fields accurately.");
      return;
    }

    if (adminName && adminEmail && adminPassword) {
      setResendCount(0);
      setResendCooldown(60); // Start 1 minute cooldown immediately
      setVerifyAttempts(0);
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      setAdminCode('');
      setForgotGeneratedCode(code);

      setIsRealEmailSent(false);
      setForgotLoading(true);
      const res = await sendVerificationEmailAPI(
        adminEmail, 
        adminName, 
        code, 
        "Corporate ERP Secondary Admin Registration Verification"
      );
      setForgotLoading(false);

      if (res && res.success && !res.simulated) {
        setIsRealEmailSent(true);
        setForgotStatusMessage("A registration verification code has been dispatched to your email address.");
        setFlowStep('admin-verify');
      } else if (res && res.simulated) {
        setForgotStatusMessage("Simulation Mode: A security verification code has been generated. Use code below or 123456.");
        setFlowStep('admin-verify');
      } else {
        const errorMsg = res.error || "Email delivery failed";
        const detailsMsg = res.details ? ` Details: ${res.details}` : "";
        setPasswordError(`Email Delivery Error: ${errorMsg}.${detailsMsg}`);
      }
    }
  };

  const [tempCompany, setTempCompany] = useState<CompanyInfo | null>(null);

  const handleAdminVerify = (e: React.FormEvent) => {
    e.preventDefault();
    if (resendCooldown <= 0) {
      setPasswordError('This verification code has expired. Please request a new code.');
      return;
    }
    if (adminCode === forgotGeneratedCode || (!isRealEmailSent && adminCode === '123456')) {
      sendNotificationEmailAPI(adminEmail, adminName, 'email-verified');
      if (companyExists) {
        onAdminRegisterComplete({ name: adminName, email: adminEmail, password: adminPassword });
      } else {
        if (tempCompany) {
          onSetupComplete(tempCompany, { name: adminName, email: adminEmail, password: adminPassword });
        } else {
          setFlowStep('admin-wizard');
        }
      }
    } else {
      const nextAttempts = verifyAttempts + 1;
      setVerifyAttempts(nextAttempts);
      if (nextAttempts >= 3) {
        setPasswordError('Maximum 3 verification attempts exceeded. This code is now void. Please register again.');
        setForgotGeneratedCode('');
        setAdminCode('');
        setResendCooldown(0);
        setTimeout(() => setFlowStep('admin-register'), 2000);
      } else {
        setPasswordError(isRealEmailSent 
          ? `Invalid verification code. (${3 - nextAttempts} attempts remaining)` 
          : `Invalid code. Try again or use simulated code 123456. (${3 - nextAttempts} attempts remaining)`
        );
      }
    }
  };

  const handleWizardSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalCompany: CompanyInfo = {
      name: companyName,
      logo: "Cpu",
      gstNumber,
      address,
      phone,
      email,
      website,
      businessCategory: category,
      currency,
      timezone,
      financialYear,
      primaryColor,
      accentColor,
      companyCode: wizardCompanyCode
    };
    if (companyExists) {
      onSetupComplete(finalCompany, { name: adminName, email: adminEmail, password: adminPassword });
    } else {
      setTempCompany(finalCompany);
      setFlowStep('admin-register');
    }
  };

  const handleEmployeeRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');

    const emailLower = empEmail.toLowerCase();
    const alreadyApproved = employees.some(emp => emp.email.toLowerCase() === emailLower);
    const alreadyPending = existingRequests.some(req => req.email.toLowerCase() === emailLower);

    if (alreadyApproved) {
      setPasswordError("An account with this email address already exists. Please Sign In instead.");
      return;
    }
    if (alreadyPending) {
      setPasswordError("A join request for this email address is already pending approval by the Admin.");
      return;
    }

    if (empPassword !== empConfirmPassword) {
      setPasswordError("Passwords do not match. Please re-type both password fields accurately.");
      return;
    }

    if (empName && empEmail && empPassword) {
      setResendCount(0);
      setResendCooldown(60); // Start 1 minute cooldown immediately
      setVerifyAttempts(0);
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      setEmpCode('');
      setForgotGeneratedCode(code);

      setIsRealEmailSent(false);
      setForgotLoading(true);
      const res = await sendVerificationEmailAPI(
        empEmail, 
        empName, 
        code, 
        "ERP Employee Join Request Verification Code"
      );
      setForgotLoading(false);

      if (res && res.success && !res.simulated) {
        setIsRealEmailSent(true);
        setForgotStatusMessage("An employee access request verification code has been dispatched.");
        setFlowStep('employee-verify');
      } else if (res && res.simulated) {
        setForgotStatusMessage("Simulation Mode: A security verification code has been generated. Use code below or 123456.");
        setFlowStep('employee-verify');
      } else {
        const errorMsg = res.error || "Email delivery failed";
        const detailsMsg = res.details ? ` Details: ${res.details}` : "";
        setPasswordError(`Email Delivery Error: ${errorMsg}.${detailsMsg}`);
      }
    }
  };

  const handleEmployeeVerify = (e: React.FormEvent) => {
    e.preventDefault();
    if (resendCooldown <= 0) {
      setPasswordError('This verification code has expired. Please request a new code.');
      return;
    }
    if (empCode === forgotGeneratedCode || (!isRealEmailSent && empCode === '123456')) {
      sendNotificationEmailAPI(empEmail, empName, 'email-verified');
      const newReq: EmployeeRequest = {
        id: `req-${Date.now()}`,
        name: empName,
        email: empEmail,
        role: selectedRole,
        requestedAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
        status: 'Pending'
      };
      setSentRequest(newReq);
      onEmployeeRequestSent(newReq, empPassword);
      setFlowStep('employee-pending');
    } else {
      const nextAttempts = verifyAttempts + 1;
      setVerifyAttempts(nextAttempts);
      if (nextAttempts >= 3) {
        setPasswordError('Maximum 3 verification attempts exceeded. This code is now void. Please register again.');
        setForgotGeneratedCode('');
        setEmpCode('');
        setResendCooldown(0);
        setTimeout(() => setFlowStep('employee-register'), 2000);
      } else {
        setPasswordError(isRealEmailSent 
          ? `Invalid verification code. (${3 - nextAttempts} attempts remaining)` 
          : `Invalid code. Try again or use simulated code 123456. (${3 - nextAttempts} attempts remaining)`
        );
      }
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError('');
    setForgotStatusMessage('');
    if (!forgotEmail) {
      setForgotError('Please enter your work email.');
      return;
    }

    const lower = forgotEmail.toLowerCase();
    const userExists = employees.some(emp => emp.email.toLowerCase() === lower);
    if (!userExists) {
      setForgotError('No workspace account found with this email.');
      return;
    }

    setResendCount(0);
    setResendCooldown(60); // Start 1 minute cooldown immediately
    setVerifyAttempts(0);
    setForgotLoading(true);
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    setForgotGeneratedCode(code);

    const emp = employees.find(emp => emp.email.toLowerCase() === lower);
    setIsRealEmailSent(false);
    const res = await sendVerificationEmailAPI(
      forgotEmail, 
      emp ? emp.name : "Employee", 
      code, 
      "ERP Workspace Password Reset Code"
    );

    setForgotLoading(false);
    if (res && res.success && !res.simulated) {
      setIsRealEmailSent(true);
      setForgotStatusMessage("A password reset verification code was sent to your email.");
      setFlowStep('forgot-verify');
    } else if (res && res.simulated) {
      setForgotStatusMessage("Simulation Mode: A security verification code has been generated. Use code below or 123456.");
      setFlowStep('forgot-verify');
    } else {
      const errorMsg = res.error || "Email delivery failed";
      const detailsMsg = res.details ? ` Details: ${res.details}` : "";
      setForgotError(`Email Delivery Error: ${errorMsg}.${detailsMsg}`);
    }
  };

  const handleForgotVerify = (e: React.FormEvent) => {
    e.preventDefault();
    if (resendCooldown <= 0) {
      setForgotError('This verification code has expired. Please request a new code.');
      return;
    }
    if (forgotCode === forgotGeneratedCode || (!isRealEmailSent && forgotCode === '123456')) {
      const emp = employees.find(emp => emp.email.toLowerCase() === forgotEmail.toLowerCase());
      const userName = emp ? emp.name : "User";
      sendNotificationEmailAPI(forgotEmail, userName, 'email-verified');
      setFlowStep('forgot-reset');
    } else {
      const nextAttempts = verifyAttempts + 1;
      setVerifyAttempts(nextAttempts);
      if (nextAttempts >= 3) {
        setForgotError('Maximum 3 verification attempts exceeded. This code is now void. Please try again.');
        setForgotGeneratedCode('');
        setForgotCode('');
        setResendCooldown(0);
        setTimeout(() => setFlowStep('forgot-password'), 2000);
      } else {
        setForgotError(isRealEmailSent 
          ? `Invalid verification code. (${3 - nextAttempts} attempts remaining)` 
          : `Invalid code. Try again or use simulated code 123456. (${3 - nextAttempts} attempts remaining)`
        );
      }
    }
  };

  const handleForgotReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    if (forgotNewPassword !== forgotConfirmPassword) {
      setPasswordError("Passwords do not match. Please re-type both password fields accurately.");
      return;
    }

    try {
      const res = await onResetPassword(forgotEmail, forgotNewPassword);
      if (res.success) {
        const emp = employees.find(emp => emp.email.toLowerCase() === forgotEmail.toLowerCase());
        const userName = emp ? emp.name : "User";
        sendNotificationEmailAPI(forgotEmail, userName, 'password-changed');
        alert("Password successfully updated. You may now sign in.");
        setFlowStep('login');
        // Clear out fields
        setForgotEmail('');
        setForgotNewPassword('');
        setForgotConfirmPassword('');
        setForgotCode('');
      } else {
        setForgotError(res.error || "Reset failed.");
      }
    } catch (err: any) {
      setForgotError(err?.message || "Reset failed due to a server error.");
    }
  };

  const handleActivationSubmit = async (e: React.FormEvent, directEmail?: string) => {
    e.preventDefault();
    setActivationError('');
    const emailToUse = (directEmail || activationEmail).toLowerCase().trim();
    if (!emailToUse || !activationCode) {
      setActivationError('Please fill out both Email and Activation Code.');
      return;
    }
    setActivationLoading(true);
    try {
      const res = await onFinalizeEmployeeRegister(emailToUse, activationCode.trim());
      if (res && !res.success) {
        setActivationError(res.error || 'Activation failed.');
      } else {
        setActivationEmail('');
        setActivationCode('');
      }
    } catch (err: any) {
      setActivationError(err?.message || 'Activation failed due to server error.');
    } finally {
      setActivationLoading(false);
    }
  };

  return (
    <div 
      className="relative min-h-screen w-full flex flex-col overflow-y-auto select-none font-sans py-4 sm:py-8 lg:py-12 px-4 sm:px-6" 
      id="onboarding-root"
      style={{ backgroundImage: `url(${nexusBg})`, backgroundSize: 'cover', backgroundPosition: 'center' }}
    >
      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-10px); }
        }
        .animate-float {
          animation: float 6s ease-in-out infinite;
        }
      `}</style>

      {/* Main Responsive Grid Container */}
      <div className="relative w-full max-w-7xl my-auto mx-auto flex flex-col lg:flex-row justify-between items-center gap-6 lg:gap-12 z-10 p-1 md:p-6">
        
        {/* Left Side Features Panel (Desktop only) */}
        {flowStep !== 'admin-wizard' && (
          <div className="hidden lg:flex lg:w-[35%] max-w-sm flex-col justify-between self-stretch py-2 z-10" id="onboarding-left-panel" style={{ textShadow: "0 2px 8px rgba(255, 255, 255, 0.95)" }}>
            <div className="space-y-8">
              {/* Logo block */}
              <div className="flex items-center gap-2">
                <LogoIcon />
                <span className="font-sans font-black tracking-widest text-slate-950 text-3xl leading-none">NEXUS <span className="text-[#7F5AF0]">ERP</span></span>
              </div>

              {/* Title & Description */}
              <div className="space-y-3">
                <h1 className="text-4xl font-black tracking-tight text-slate-800 leading-tight">
                  One Platform.<br />
                  <span className="bg-gradient-to-r from-[#7F5AF0] to-[#FF7EB6] bg-clip-text text-transparent" style={{ textShadow: 'none' }}>Unlimited Possibilities.</span>
                </h1>
                <p className="text-slate-700 font-bold text-xs leading-relaxed max-w-md">
                  Manage your inventory, sales, services, customers and teams — all from one smart ERP solution.
                </p>
              </div>

              {/* Feature Items List */}
              <div className="space-y-2.5">
                {[
                  {
                    title: 'Smart Inventory',
                    desc: 'Track stock in real-time and manage products efficiently',
                    icon: <Package className="w-4 h-4 text-white" />,
                    bg: 'bg-[#7F5AF0]'
                  },
                  {
                    title: 'Sales & Customers',
                    desc: 'Generate quotes, invoices and build strong relationships',
                    icon: <Receipt className="w-4 h-4 text-white" />,
                    bg: 'bg-[#FF7EB6]'
                  },
                  {
                    title: 'Service Management',
                    desc: 'Raise tickets, assign technicians and ensure quick resolution',
                    icon: <ShieldCheck className="w-4 h-4 text-white" />,
                    bg: 'bg-[#3A86FF]'
                  },
                  {
                    title: 'Reports & Analytics',
                    desc: 'Get powerful insights and make smarter business decisions',
                    icon: <BarChart3 className="w-4 h-4 text-white" />,
                    bg: 'bg-[#4CC9F0]'
                  }
                ].map((item, i) => (
                  <div 
                    key={i} 
                    className="bg-white/25 backdrop-blur-md border border-white/30 py-2.5 px-3 rounded-xl flex gap-3 items-center shadow-[0_2px_12px_-2px_rgba(127,90,240,0.03)] hover:bg-white/45 hover:scale-[1.015] transition-all duration-200 cursor-pointer animate-fade-in" 
                    style={{ 
                      animationDelay: `${i * 120}ms`,
                      textShadow: 'none'
                    }}
                  >
                    <div className={`p-2 rounded-lg ${item.bg} shadow-sm flex items-center justify-center shrink-0`}>
                      {item.icon}
                    </div>
                    <div className="space-y-0 text-left">
                      <h4 className="font-extrabold text-slate-900 text-xs leading-none">{item.title}</h4>
                      <p className="text-slate-600 font-semibold text-[10.5px] mt-1 max-w-xs leading-tight">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer copyright */}
            <div className="text-[10px] text-slate-700 font-extrabold pt-6 border-t border-slate-300/40">
              © 2026 Nexus ERP. All rights reserved.
            </div>
          </div>
        )}

        {/* Right Action Card Container */}
        <div className={`relative w-full ${flowStep === 'admin-wizard' ? 'max-w-2xl mx-auto' : 'max-w-[440px] lg:mr-0 mx-auto'} bg-white/20 backdrop-blur-3xl border border-white/30 rounded-[2rem] sm:rounded-[2.5rem] p-6 sm:p-8 shadow-[0_20px_50px_rgba(0,0,0,0.12),_0_1px_4px_rgba(0,0,0,0.04)] flex flex-col z-10 transition-all duration-300`}>
          
          {showHelpCenter ? (
            <div className="space-y-4 animate-fade-in" id="help-center-panel">
              {/* Help Center Header */}
              <div className="space-y-1">
                <span className="text-[10px] font-extrabold uppercase tracking-widest font-mono text-[#7F5AF0]">Knowledge Base</span>
                <h2 className="text-2xl font-extrabold tracking-tight text-slate-800 font-sans">Help Center</h2>
                <p className="text-slate-700 text-xs font-semibold leading-relaxed">
                  Find quick answers to common questions about configuring and operating Nexus Core.
                </p>
              </div>

              {/* Help Topics Accordion / List */}
              <div className="space-y-2.5 max-h-[220px] overflow-y-auto pr-1">
                <div className="p-3 bg-white/30 border border-white/30 rounded-xl space-y-1">
                  <h4 className="text-[11px] font-bold text-slate-850">🔑 How do I log in for the first time?</h4>
                  <p className="text-[10px] text-slate-600 leading-relaxed font-sans">
                    Use your corporate email and password assigned by your organization. If you are the owner, register as the primary administrator first.
                  </p>
                </div>

                <div className="p-3 bg-white/30 border border-white/30 rounded-xl space-y-1">
                  <h4 className="text-[11px] font-bold text-slate-850">🔒 How do I reset my password?</h4>
                  <p className="text-[10px] text-slate-600 leading-relaxed font-sans">
                    Click "Forgot Password?" under the password input. Enter your registered corporate email, and check your inbox for the verification security code.
                  </p>
                </div>

                <div className="p-3 bg-white/30 border border-white/30 rounded-xl space-y-1">
                  <h4 className="text-[11px] font-bold text-slate-850">👥 Can we have multiple Administrators?</h4>
                  <p className="text-[10px] text-slate-600 leading-relaxed font-sans">
                    Yes, Nexus Core supports up to 4 registered administrators per company. Click "Register Secondary Administrator" to request enrollment.
                  </p>
                </div>

                <div className="p-3 bg-white/30 border border-white/30 rounded-xl space-y-1">
                  <h4 className="text-[11px] font-bold text-slate-650">📡 What does the green status badge mean?</h4>
                  <p className="text-[10px] text-slate-600 leading-relaxed font-sans">
                    It shows you are connected to the PostgreSQL ERP database. If it reports disconnected, check your backend server terminal log.
                  </p>
                </div>
              </div>

              {/* Support Info */}
              <div className="pt-3 border-t border-white/30 flex justify-between items-center text-[10px] text-slate-500">
                <span>Support: <strong className="text-slate-700">support@nexus-core.com</strong></span>
                <span className="font-mono text-[#7F5AF0] font-bold">v4.2.0-secure</span>
              </div>

              {/* Back Button */}
              <button
                type="button"
                onClick={() => setShowHelpCenter(false)}
                className="w-full flex items-center justify-center gap-2 font-bold py-2.5 px-4 rounded-xl transition-all duration-300 text-xs cursor-pointer shadow-md bg-gradient-to-r from-[#7F5AF0] to-[#FF7EB6] text-white active:scale-95 hover:opacity-95"
              >
                <span>Back to Sign In</span>
              </button>
            </div>
          ) : (
            <>
              {/* Centered Logo & Brand Header */}
              <div className="flex items-center gap-2.5 justify-center mb-4 sm:mb-6">
                <LogoIcon />
                <span className="font-sans font-black tracking-widest text-slate-950 text-2xl leading-none">NEXUS <span className="text-[#7F5AF0]">ERP</span></span>
              </div>

              {flowStep === 'login' && (
                <div className="space-y-4 sm:space-y-5 animate-fade-in" id="step-login">
                  {/* Premium Segmented Tab Selector */}
                  <div className="p-1 bg-white/10 border border-white/20 rounded-2xl grid grid-cols-2 gap-1" id="login-portal-selector">
                    <button
                      type="button"
                      onClick={() => {
                        setLoginMode('admin');
                        setLoginError('');
                      }}
                      className={`py-2 text-xs font-bold rounded-xl transition-all duration-300 flex items-center justify-center gap-1.5 cursor-pointer ${
                        loginMode === 'admin'
                          ? 'text-white bg-gradient-to-r from-[#7F5AF0] to-[#FF7EB6] shadow-md'
                          : 'text-slate-700 hover:text-slate-900 hover:bg-white/10'
                      }`}
                    >
                      <span>Admin</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLoginMode('employee');
                        setLoginError('');
                      }}
                      className={`py-2 text-xs font-bold rounded-lg transition-all duration-300 flex items-center justify-center gap-1.5 cursor-pointer ${
                        loginMode === 'employee'
                          ? 'text-white bg-gradient-to-r from-[#7F5AF0] to-[#FF7EB6] shadow-md'
                          : 'text-slate-700 hover:text-slate-900 hover:bg-white/10'
                      }`}
                    >
                      <span>Employee</span>
                    </button>
                  </div>

                  {/* Centered Welcome Header */}
                  <div className="space-y-1 text-center mb-3.5 sm:mb-5">
                    <h2 className="text-2xl font-extrabold tracking-tight text-slate-800 font-sans">
                      Welcome Back! 👋
                    </h2>
                    <p className="text-slate-600 text-xs font-medium">
                      Sign in to continue to your account
                    </p>
                  </div>

                  {loginError && (
                    <div className="p-2.5 bg-rose-50/50 border border-rose-200/50 text-rose-600 text-xs rounded-xl flex items-center gap-2" id="login-error-msg">
                      <span className="w-1.5 h-1.5 bg-rose-500 rounded-full shrink-0 animate-ping" />
                      <span>{loginError}</span>
                    </div>
                  )}

                  <form onSubmit={handleLoginSubmit} className="space-y-3.5 sm:space-y-4">
                    <div className="space-y-2 sm:space-y-2.5">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-700 tracking-wide font-mono uppercase">Email Address</label>
                        <div className="relative">
                          <input
                            id="login-email"
                            type="email"
                            required
                            value={loginEmail}
                            onChange={(e) => setLoginEmail(e.target.value)}
                            placeholder="Enter your email"
                            className="w-full bg-white/30 border border-white/30 backdrop-blur-md rounded-lg px-3 py-2 pl-9 text-slate-900 text-sm outline-none transition-all duration-200 focus:bg-white/50 focus:border-[#7F5AF0]"
                          />
                          <Mail className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-450" />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-700 tracking-wide font-mono uppercase">Password</label>
                        <div className="relative">
                          <input
                            id="login-password"
                            type={showPassword ? 'text' : 'password'}
                            required
                            value={loginPassword}
                            onChange={(e) => setLoginPassword(e.target.value)}
                            placeholder="Enter your password"
                            className="w-full bg-white/30 border border-white/30 backdrop-blur-md rounded-lg px-3 py-2 pl-9 pr-9 text-slate-900 text-sm outline-none transition-all duration-200 focus:bg-white/50 focus:border-[#7F5AF0]"
                          />
                          <Lock className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-455" />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3 top-2.5 text-slate-455 hover:text-slate-600 transition-colors cursor-pointer"
                          >
                            {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                        
                        {/* Remember me & Forgot Password Row */}
                        <div className="flex items-center justify-between pt-0.5">
                          <label className="flex items-center gap-1.5 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={rememberMe}
                              onChange={(e) => setRememberMe(e.target.checked)}
                              className="accent-[#7F5AF0] rounded border-slate-355 text-[#7F5AF0] focus:ring-[#7F5AF0]/10"
                            />
                            <span className="text-xs text-slate-700 font-bold">Remember me</span>
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              setForgotError('');
                              setForgotStatusMessage('');
                              setFlowStep('forgot-password');
                            }}
                            className="text-xs transition-colors cursor-pointer font-extrabold text-[#7F5AF0] hover:text-[#FF7EB6]"
                          >
                            Forgot Password?
                          </button>
                        </div>
                      </div>
                    </div>

                    <button
                      id="btn-login-submit"
                      type="submit"
                      className="relative w-full flex items-center justify-center gap-1.5 font-bold py-2.5 px-3 rounded-lg text-xs cursor-pointer shadow-md overflow-hidden active:scale-95 bg-gradient-to-r from-[#7F5AF0] to-[#FF7EB6] text-white hover:opacity-95 shadow-[#7F5AF0]/10 hover:shadow-[#7F5AF0]/20 hover:-translate-y-0.5 group/btn"
                    >
                      <span className="relative z-10">{loginMode === 'admin' ? 'Authorize & Connect' : 'Clock In & Enter Workspace'}</span>
                      <ArrowRight className="w-3.5 h-3.5 relative z-10 group-hover/btn:translate-x-1 transition-transform" />
                    </button>

                    {/* Secure Reliable Trusted Badge */}
                    <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 font-semibold pt-3 mt-1 sm:pt-4 sm:mt-1.5 border-t border-white/20">
                      <Shield className="w-3.5 h-3.5 text-[#7F5AF0]" />
                      <span>Secure &bull; Reliable &bull; Trusted</span>
                    </div>

                    {/* Auxiliary separated portal pathways */}
                    <div className="pt-2.5 sm:pt-3 border-t border-white/30 flex flex-col gap-1.5 sm:gap-2">
                      {loginMode === 'admin' ? (
                        <>
                          {isAdminsLimitReached ? (
                            <span className="text-[9px] text-slate-500 font-mono select-none" id="admin-limit-notice">
                              &bull; Admin registration closed (Limit of 4 reached)
                            </span>
                          ) : (
                            <button
                              type="button"
                              id="btn-switch-to-admin-register"
                              onClick={() => {
                                setLoginError('');
                                if (companyExists) {
                                  setFlowStep('admin-company-verify');
                                } else {
                                  setFlowStep('admin-register');
                                }
                              }}
                              className="text-[11px] text-[#7F5AF0] hover:text-[#FF7EB6] transition-colors text-left font-bold flex items-center gap-1.5 cursor-pointer"
                            >
                              <UserCheck className="w-3.5 h-3.5 shrink-0 text-[#7F5AF0]" />
                              <span>Register Secondary Administrator ({adminsCount}/4 active)</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setLoginMode('employee');
                              setLoginError('');
                            }}
                            className="text-[11px] text-slate-500 hover:text-slate-700 transition-colors text-left font-medium flex items-center gap-1.5 cursor-pointer"
                          >
                            <Briefcase className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                            <span>Are you an Employee? Switch to Employee Workspace</span>
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            id="btn-switch-to-employee-join"
                            onClick={() => {
                              setLoginError('');
                              setFlowStep('employee-role');
                            }}
                            className="text-[11px] text-[#7F5AF0] hover:text-[#FF7EB6] transition-colors text-left font-bold flex items-center gap-1.5 cursor-pointer"
                          >
                            <Briefcase className="w-3.5 h-3.5 shrink-0 text-[#7F5AF0]" />
                            <span>Request to join workspace as a new Employee</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActivationEmail('');
                              setActivationCode('');
                              setActivationError('');
                              setFlowStep('employee-finalize-activation');
                            }}
                            className="text-[11px] text-emerald-650 hover:text-emerald-500 transition-colors text-left font-bold flex items-center gap-1.5 cursor-pointer"
                          >
                            <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                            <span>Received Setup Code? Activate Approved Account</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setLoginMode('admin');
                              setLoginError('');
                            }}
                            className="text-[11px] text-slate-500 hover:text-slate-700 transition-colors text-left font-medium flex items-center gap-1.5 cursor-pointer"
                          >
                            <Shield className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                            <span>Are you an Admin? Switch to Admin Console</span>
                          </button>
                        </>
                      )}
                    </div>
                  </form>
                </div>
              )}

              {/* 1. WELCOME SCREEN */}
              {flowStep === 'welcome' && (
                <div className="space-y-3 sm:space-y-4 animate-fade-in" id="step-welcome">
                  <div className="space-y-1">
                    <span className="text-[10px] font-semibold uppercase tracking-widest text-[#7F5AF0]">Welcome Portal</span>
                    <h1 className="text-2xl font-extrabold tracking-tight text-slate-800">Select Access Level</h1>
                    <p className="text-slate-500 text-xs">Choose your onboarding pathway to begin.</p>
                  </div>

                  <div className="grid gap-3 pt-1">
                    <button
                      id="btn-owner-flow"
                      onClick={() => setFlowStep(companyExists ? 'login' : 'admin-wizard')}
                      className="group relative flex items-start gap-3 p-4 bg-white/20 hover:bg-white/40 border border-white/20 hover:border-[#7F5AF0]/40 rounded-xl transition-all duration-300 text-left hover:shadow-sm cursor-pointer"
                    >
                      <div className="p-2.5 rounded-lg bg-[#7F5AF0]/10 text-[#7F5AF0] group-hover:bg-gradient-to-br group-hover:from-[#7F5AF0] group-hover:to-[#FF7EB6] group-hover:text-white transition-all duration-300">
                        <UserCheck className="w-5 h-5 stroke-[1.5]" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-extrabold text-slate-900 text-xs">Continue as Owner / Admin</span>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-450 group-hover:translate-x-0.5 transition-transform" />
                        </div>
                        <p className="text-[10.5px] text-slate-600 mt-0.5">
                          Set up your official company workspace, register GST details, assign corporate settings, and approve staff.
                        </p>
                      </div>
                    </button>

                    <button
                      id="btn-employee-flow"
                      onClick={() => setFlowStep('employee-role')}
                      className="group relative flex items-start gap-3 p-4 bg-white/20 hover:bg-white/40 border border-white/20 hover:border-[#3A86FF]/40 rounded-xl transition-all duration-300 text-left hover:shadow-sm cursor-pointer"
                    >
                      <div className="p-2.5 rounded-lg bg-[#3A86FF]/10 text-[#3A86FF] group-hover:bg-gradient-to-br group-hover:from-[#3A86FF] group-hover:to-[#6EC6FF] group-hover:text-white transition-all duration-300">
                        <Briefcase className="w-5 h-5 stroke-[1.5]" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-extrabold text-slate-900 text-xs">Continue as Employee</span>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-450 group-hover:translate-x-0.5 transition-transform" />
                        </div>
                        <p className="text-[10.5px] text-slate-600 mt-0.5">
                          Select your operational role (Inventory, Sales, or Service), request to join the workspace, and wait for approval.
                        </p>
                      </div>
                    </button>
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-slate-500 pt-3 border-t border-white/30">
                    <span>Direct Access Client</span>
                    <span>Active Session: Standard Sandbox</span>
                  </div>
                </div>
              )}

              {/* ADMIN COMPANY PRE-VERIFICATION */}
              {flowStep === 'admin-company-verify' && (
                <form onSubmit={handleCompanyVerify} className="space-y-3.5 sm:space-y-4 animate-fade-in" id="step-admin-company-verify">
                  <div className="space-y-1">
                    <button onClick={() => setFlowStep('login')} type="button" className="text-xs text-slate-455 hover:text-slate-655 mb-1.5 inline-flex items-center gap-1 cursor-pointer">
                      &larr; Back to Sign In
                    </button>
                    <h2 className="text-xl font-bold text-slate-800 font-sans">Verify Corporate Membership</h2>
                    <p className="text-slate-500 text-[10.5px]">For security, verify association with the active company before registering a Secondary Admin account.</p>
                  </div>

                  {companyVerifyError && (
                    <div className="p-2 bg-rose-50/50 border border-rose-200/50 text-rose-600 text-[11px] rounded-xl flex items-center gap-2" id="company-verify-error">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 animate-pulse" />
                      <span>{companyVerifyError}</span>
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="space-y-0.5">
                      <label className="text-[9px] font-bold text-slate-600 tracking-wide font-mono uppercase">Exact Company Name</label>
                      <input
                        id="verify-company-name"
                        type="text"
                        required
                        value={verifyCompanyName}
                        onChange={(e) => setVerifyCompanyName(e.target.value)}
                        placeholder="Apex Industrial Solutions"
                        className="w-full bg-white/40 border border-white/40 backdrop-blur-md rounded-lg px-3 py-2 text-slate-900 text-sm outline-none focus:bg-white/60 focus:border-[#7F5AF0]"
                      />
                    </div>

                    <div className="space-y-0.5">
                      <label className="text-[9px] font-bold text-slate-600 tracking-wide font-mono uppercase">Official GSTIN / Tax Number</label>
                      <input
                        id="verify-company-gst"
                        type="text"
                        required
                        value={verifyGstNumber}
                        onChange={(e) => setVerifyGstNumber(e.target.value)}
                        placeholder="27AAACA1234F1Z5"
                        className="w-full bg-white/40 border border-white/40 backdrop-blur-md rounded-lg px-3 py-2 text-slate-900 text-sm outline-none focus:bg-white/60 focus:border-[#7F5AF0]"
                      />
                    </div>

                    <div className="space-y-0.5">
                      <label className="text-[9px] font-bold text-slate-600 tracking-wide font-mono uppercase">Company Verification Code</label>
                      <input
                        id="verify-company-code"
                        type="text"
                        required
                        value={verifyCompanyCode}
                        onChange={(e) => setVerifyCompanyCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                        placeholder="E.g. CODE12"
                        className="w-full bg-white/40 border border-white/40 backdrop-blur-md rounded-lg px-3 py-2 text-slate-900 text-sm outline-none focus:bg-white/60 focus:border-[#7F5AF0] font-mono tracking-wider font-bold"
                      />
                    </div>
                  </div>

                  <button
                    id="btn-submit-company-verify"
                    type="submit"
                    className="w-full flex items-center justify-center gap-1.5 bg-gradient-to-r from-[#7F5AF0] to-[#FF7EB6] hover:opacity-95 text-white font-semibold py-2.5 px-4 rounded-xl transition-all shadow-md text-xs cursor-pointer"
                  >
                    <span>Verify Workspace Association</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </form>
              )}

              {/* 2. ADMIN REGISTER */}
              {flowStep === 'admin-register' && (
                <form onSubmit={handleAdminRegister} className="space-y-3.5 sm:space-y-4 animate-fade-in" id="step-admin-register">
                  <div className="space-y-1">
                    <button onClick={() => setFlowStep(companyExists ? 'login' : 'welcome')} type="button" className="text-xs text-slate-455 hover:text-slate-655 mb-1.5 inline-flex items-center gap-1 cursor-pointer">
                      &larr; Back to {companyExists ? 'Sign In' : 'Role Select'}
                    </button>
                    {!companyExists && (
                      <span className="text-[10px] font-semibold text-[#7F5AF0] uppercase tracking-wider block">Step 2 of 3 (Admin Account Details)</span>
                    )}
                    <h2 className="text-xl font-bold text-slate-800">{companyExists ? 'Register Admin Account' : 'Create Admin Account'}</h2>
                    <p className="text-slate-500 text-[10.5px]">{companyExists ? 'Provide credentials to register a secondary Admin account (Max 4).' : 'Set up your owner credentials for Nexus ERP.'}</p>
                  </div>

                  {passwordError && (
                    <div className="p-2.5 bg-rose-50/50 border border-rose-200/50 text-rose-600 text-[11px] rounded-xl flex flex-col gap-1.5" id="admin-pass-error">
                      <div className="flex items-center gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{passwordError}</span>
                      </div>
                      {passwordError.includes("Email Delivery Error") && (
                        <button 
                          type="button" 
                          onClick={() => {
                            setIsRealEmailSent(false);
                            setForgotStatusMessage("Bypassed: Simulation Mode activated.");
                            setFlowStep('admin-verify');
                          }}
                          className="mt-1 self-start text-[9px] bg-white/20 hover:bg-white/40 text-slate-750 font-bold px-2 py-0.5 rounded border border-white/30"
                        >
                          Bypass SMTP & Use Local Code
                        </button>
                      )}
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="space-y-0.5">
                      <label className="text-[9px] font-bold text-slate-600 tracking-wide font-mono uppercase">Full Name</label>
                      <input
                        id="admin-register-name"
                        type="text"
                        required
                        value={adminName}
                        onChange={(e) => setAdminName(e.target.value)}
                        placeholder="Alex Sterling"
                        className="w-full bg-white/40 border border-white/40 backdrop-blur-md rounded-lg px-3 py-2 text-slate-900 text-sm outline-none focus:bg-white/60 focus:border-[#7F5AF0]"
                      />
                    </div>

                    <div className="space-y-0.5">
                      <label className="text-[9px] font-bold text-slate-600 tracking-wide font-mono uppercase">Work Email Address</label>
                      <input
                        id="admin-register-email"
                        type="email"
                        required
                        value={adminEmail}
                        onChange={(e) => setAdminEmail(e.target.value)}
                        placeholder="owner@mycompany.com"
                        className="w-full bg-white/40 border border-white/40 backdrop-blur-md rounded-lg px-3 py-2 text-slate-900 text-sm outline-none focus:bg-white/60 focus:border-[#7F5AF0]"
                      />
                    </div>

                    <div className="space-y-0.5">
                      <label className="text-[9px] font-bold text-slate-655 tracking-wide font-mono uppercase">Password</label>
                      <div className="relative">
                        <input
                          id="admin-register-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          value={adminPassword}
                          onChange={(e) => setAdminPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="w-full bg-white/40 border border-white/40 backdrop-blur-md rounded-lg px-3 py-2 pr-9 text-slate-900 text-sm outline-none focus:bg-white/60 focus:border-[#7F5AF0]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3 top-2 text-slate-455 hover:text-slate-655"
                        >
                          {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-0.5">
                      <label className="text-[9px] font-bold text-slate-655 tracking-wide font-mono uppercase">Confirm Password</label>
                      <div className="relative">
                        <input
                          id="admin-register-confirm-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          value={adminConfirmPassword}
                          onChange={(e) => setAdminConfirmPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="w-full bg-white/40 border border-white/40 backdrop-blur-md rounded-lg px-3 py-2 text-slate-900 text-sm outline-none focus:bg-white/60 focus:border-[#7F5AF0]"
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    id="btn-admin-submit-register"
                    type="submit"
                    disabled={forgotLoading}
                    className="w-full flex items-center justify-center gap-1.5 bg-gradient-to-r from-[#7F5AF0] to-[#FF7EB6] disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-95 text-white font-semibold py-2.5 px-4 rounded-xl transition-all shadow-md text-xs cursor-pointer"
                  >
                    {forgotLoading ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Dispatching Code...</span>
                      </>
                    ) : (
                      <>
                        <span>Continue to Email Verification</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>

                  <div className="text-center pt-2 border-t border-white/30">
                    <button
                      type="button"
                      onClick={() => {
                        setLoginMode('admin');
                        setFlowStep('login');
                      }}
                      className="text-[11px] text-slate-600 hover:text-slate-800 transition-colors cursor-pointer font-semibold"
                    >
                      Already have an admin account? <span className="text-[#7F5AF0] hover:underline">Sign In</span>
                    </button>
                  </div>
                </form>
              )}

              {/* 3. ADMIN VERIFY */}
              {flowStep === 'admin-verify' && (
                <div className="space-y-3.5 sm:space-y-4 animate-fade-in" id="step-admin-verify">
                  <div>
                    <button onClick={() => setFlowStep('admin-register')} type="button" className="text-xs text-slate-455 hover:text-slate-655 mb-1.5 inline-flex items-center gap-1 cursor-pointer">
                      &larr; Back to Signup Form
                    </button>
                    <div className="mx-auto w-10 h-10 bg-[#7F5AF0]/10 rounded-xl flex items-center justify-center text-[#7F5AF0] mb-1.5">
                      <Mail className="w-5 h-5 animate-bounce" />
                    </div>
                    <h2 className="text-xl font-bold text-center text-slate-800">Verify Your Email</h2>
                  </div>

                  {isRealEmailSent ? (
                    <div className="p-2.5 bg-emerald-50/50 border border-emerald-200/50 text-emerald-700 text-[11px] rounded-xl text-center">
                      A real verification code was dispatched to <strong className="text-slate-800">{adminEmail}</strong>.
                    </div>
                  ) : (
                    <div className="p-2.5 bg-amber-50/50 border border-amber-200/50 text-amber-800 text-[10.5px] rounded-xl text-center space-y-0.5">
                      <p>No SMTP Key configured. Active Code logged to Server console.</p>
                      <p className="font-semibold text-slate-800">For fast setup, enter code: <span className="text-[#7F5AF0] text-xs">{forgotGeneratedCode}</span> or bypass with <span className="text-[#7F5AF0] text-xs">123456</span></p>
                    </div>
                  )}

                  <form onSubmit={handleAdminVerify} className="space-y-3">
                    <input
                      id="admin-verification-code"
                      type="text"
                      required
                      maxLength={6}
                      placeholder="000000"
                      value={adminCode}
                      onChange={(e) => setAdminCode(e.target.value.replace(/\D/g, ''))}
                      className="w-full bg-white/40 border border-white/40 backdrop-blur-md text-center tracking-[0.5em] text-xl font-bold rounded-xl py-2.5 text-slate-800 outline-none transition-colors font-mono"
                    />

                    {passwordError && (
                      <div className="p-2 bg-rose-50/60 border border-rose-200/50 text-rose-600 text-[11px] rounded-xl text-center font-semibold">
                        {passwordError}
                      </div>
                    )}

                    <button
                      id="btn-admin-code-verify"
                      type="submit"
                      disabled={adminCode.length !== 6 || resendCooldown <= 0}
                      className="w-full flex items-center justify-center gap-1.5 bg-gradient-to-r from-[#7F5AF0] to-[#FF7EB6] disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-2.5 px-4 rounded-xl transition-all text-xs cursor-pointer shadow-md"
                    >
                      <span>Verify Credentials</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>

                    {/* Resend Code & Expiry Option */}
                    <div className="text-center pt-1.5">
                      {resendCooldown > 0 ? (
                        <div className="flex flex-col items-center justify-center space-y-0.5">
                          <span className={`text-[11px] font-bold font-mono ${resendCooldown <= 15 ? 'text-rose-500 animate-pulse' : 'text-emerald-600'}`}>
                            ⏱ Code expires / Resend in {resendCooldown}s
                          </span>
                          {verifyAttempts > 0 && (
                            <span className="text-[10px] text-slate-500 font-mono">({3 - verifyAttempts} attempts left)</span>
                          )}
                        </div>
                      ) : resendCount >= 3 ? (
                        <span className="text-[11px] text-rose-500 font-semibold block">
                          ⚠ Code expired. Maximum resend limit of 3 reached.
                        </span>
                      ) : (
                        <div className="flex flex-col items-center justify-center space-y-0.5">
                          <span className="text-[11px] text-rose-500 font-bold block">
                            ⚠ Code expired. Please resend a new code.
                          </span>
                          <button
                            type="button"
                            onClick={() => handleResendCode(adminEmail, adminName, "Corporate ERP Secondary Admin Registration Verification")}
                            className="text-[11px] text-[#7F5AF0] hover:text-[#FF7EB6] font-bold transition-colors cursor-pointer"
                          >
                            Didn't receive code? Resend Code ({3 - resendCount} left)
                          </button>
                        </div>
                      )}
                    </div>
                  </form>
                </div>
              )}

              {/* 4. ADMIN COMPANY SETUP WIZARD */}
              {flowStep === 'admin-wizard' && (
                <form onSubmit={handleWizardSubmit} className="space-y-4 sm:space-y-5 animate-fade-in" id="step-admin-wizard">
                  <div className="space-y-0.5">
                    <span className="text-[10px] font-semibold text-[#7F5AF0] uppercase tracking-wider block">Step 1 of 3 (Company Details)</span>
                    <h2 className="text-xl font-bold text-slate-800">Company Setup Wizard</h2>
                    <p className="text-slate-500 text-xs">Configure your organization's legal, financial, and brand attributes.</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[300px] overflow-y-auto pr-1.5 custom-scrollbar space-y-0">
                    
                    {/* Name */}
                    <div className="space-y-0.5">
                      <label className="text-[10px] font-semibold text-slate-700 inline-flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5 text-slate-450" /> Company Name
                      </label>
                      <input
                        id="wizard-company-name"
                        type="text"
                        required
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="Apex Industrial Solutions"
                        className="w-full bg-white/40 border border-white/40 backdrop-blur-md rounded-lg px-2.5 py-1.5 text-slate-900 text-sm outline-none transition-colors focus:bg-white/60"
                      />
                    </div>

                    {/* GST Number */}
                    <div className="space-y-0.5">
                      <label className="text-[10px] font-semibold text-slate-700 inline-flex items-center gap-1">
                        <Landmark className="w-3.5 h-3.5 text-slate-450" /> GST / Corporate ID
                      </label>
                      <input
                        id="wizard-company-gst"
                        type="text"
                        required
                        value={gstNumber}
                        onChange={(e) => setGstNumber(e.target.value)}
                        placeholder="27AAACA1234F1Z5"
                        className="w-full bg-white/40 border border-white/40 backdrop-blur-md rounded-lg px-2.5 py-1.5 text-slate-900 text-sm outline-none transition-colors focus:bg-white/60"
                      />
                    </div>

                    {/* Company Verification Code */}
                    <div className="space-y-0.5">
                      <label className="text-[10px] font-semibold text-slate-700 inline-flex items-center gap-1">
                        <Shield className="w-3.5 h-3.5 text-[#7F5AF0]" /> Admin Verification Code
                      </label>
                      <input
                        id="wizard-company-code"
                        type="text"
                        required
                        value={wizardCompanyCode}
                        onChange={(e) => setWizardCompanyCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                        placeholder="E.g. APEX26"
                        className="w-full bg-white/40 border border-white/40 backdrop-blur-md rounded-lg px-2.5 py-1.5 text-slate-900 text-sm outline-none transition-colors focus:bg-white/60 font-mono font-bold tracking-wider"
                      />
                    </div>

                    {/* Email */}
                    <div className="space-y-0.5">
                      <label className="text-[10px] font-semibold text-slate-700 inline-flex items-center gap-1">
                        <Mail className="w-3.5 h-3.5 text-slate-450" /> Operations Email
                      </label>
                      <input
                        id="wizard-company-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="ops@apexindustrial.com"
                        className="w-full bg-white/40 border border-white/40 backdrop-blur-md rounded-lg px-2.5 py-1.5 text-slate-900 text-sm outline-none transition-colors focus:bg-white/60"
                      />
                    </div>

                    {/* Website */}
                    <div className="space-y-0.5">
                      <label className="text-[10px] font-semibold text-slate-700 inline-flex items-center gap-1">
                        <Globe className="w-3.5 h-3.5 text-slate-455" /> Corporate Website
                      </label>
                      <input
                        id="wizard-company-website"
                        type="text"
                        required
                        value={website}
                        onChange={(e) => setWebsite(e.target.value)}
                        placeholder="www.apexindustrial.com"
                        className="w-full bg-white/40 border border-white/40 backdrop-blur-md rounded-lg px-2.5 py-1.5 text-slate-900 text-sm outline-none transition-colors focus:bg-white/60"
                      />
                    </div>

                    {/* Phone */}
                    <div className="space-y-0.5">
                      <label className="text-[10px] font-semibold text-slate-700 inline-flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5 text-slate-450" /> Phone
                      </label>
                      <input
                        id="wizard-company-phone"
                        type="text"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 22 5550 1982"
                        className="w-full bg-white/40 border border-white/40 backdrop-blur-md rounded-lg px-2.5 py-1.5 text-slate-900 text-sm outline-none transition-colors focus:bg-white/60"
                      />
                    </div>

                    {/* Currency */}
                    <div className="space-y-0.5">
                      <label className="text-[10px] font-semibold text-slate-700 inline-flex items-center gap-1">
                        <Coins className="w-3.5 h-3.5 text-slate-450" /> Base Currency
                      </label>
                      <select
                        id="wizard-company-currency"
                        value={currency}
                        onChange={(e) => setCurrency(e.target.value)}
                        className="w-full bg-white/40 border border-white/40 backdrop-blur-md rounded-lg px-2.5 py-1.5 text-slate-900 text-sm outline-none transition-colors focus:bg-white/60"
                      >
                        <option>INR (₹)</option>
                        <option>USD ($)</option>
                        <option>EUR (€)</option>
                        <option>GBP (£)</option>
                      </select>
                    </div>

                    {/* Timezone */}
                    <div className="space-y-0.5">
                      <label className="text-[10px] font-semibold text-slate-700 inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-450" /> Corporate Timezone
                      </label>
                      <select
                        id="wizard-company-timezone"
                        value={timezone}
                        onChange={(e) => setTimezone(e.target.value)}
                        className="w-full bg-white/40 border border-white/40 backdrop-blur-md rounded-lg px-2.5 py-1.5 text-slate-900 text-sm outline-none transition-colors focus:bg-white/60"
                      >
                        <option>UTC+05:30 (IST)</option>
                        <option>UTC+00:00 (GMT)</option>
                        <option>UTC-05:00 (EST)</option>
                        <option>UTC+08:00 (SGT)</option>
                      </select>
                    </div>

                    {/* Financial Year */}
                    <div className="space-y-0.5">
                      <label className="text-[10px] font-semibold text-slate-700 inline-flex items-center gap-1">
                        <CalendarDays className="w-3.5 h-3.5 text-slate-450" /> Financial Cycle
                      </label>
                      <select
                        id="wizard-company-fy"
                        value={financialYear}
                        onChange={(e) => setFinancialYear(e.target.value)}
                        className="w-full bg-white/40 border border-white/40 backdrop-blur-md rounded-lg px-2.5 py-1.5 text-slate-900 text-sm outline-none transition-colors focus:bg-white/60"
                      >
                        <option>FY 2026-27</option>
                        <option>FY 2027-28</option>
                      </select>
                    </div>

                    {/* Address */}
                    <div className="sm:col-span-2 space-y-0.5">
                      <label className="text-[10px] font-semibold text-slate-700 inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-450" /> Corporate HQ Address
                      </label>
                      <input
                        id="wizard-company-address"
                        type="text"
                        required
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="Tech Industrial Park, Zone 4, Mumbai"
                        className="w-full bg-white/40 border border-white/40 backdrop-blur-md rounded-lg px-2.5 py-1.5 text-slate-900 text-sm outline-none transition-colors focus:bg-white/60"
                      />
                    </div>

                    {/* Branding Choice */}
                    <div className="sm:col-span-2 space-y-1.5 pt-1.5">
                      <label className="text-[10px] font-semibold text-slate-700 inline-flex items-center gap-1">
                        <Palette className="w-3.5 h-3.5 text-slate-450" /> Corporate Theme Accents
                      </label>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setAccentColor('#3b82f6')}
                          className={`flex-1 py-1.5 text-center text-xs font-semibold rounded-lg border transition-all ${accentColor === '#3b82f6' ? 'bg-[#3b82f6] border-[#3b82f6] text-white shadow-sm' : 'bg-white/20 border-white/30 text-slate-650 hover:text-slate-800 hover:bg-white/40'}`}
                        >
                          Cobalt Blue
                        </button>
                        <button
                          type="button"
                          onClick={() => setAccentColor('#10b981')}
                          className={`flex-1 py-1.5 text-center text-xs font-semibold rounded-lg border transition-all ${accentColor === '#10b981' ? 'bg-[#10b981] border-[#10b981] text-white shadow-sm' : 'bg-white/20 border-white/30 text-slate-650 hover:text-slate-800 hover:bg-white/40'}`}
                        >
                          Forest Emerald
                        </button>
                        <button
                          type="button"
                          onClick={() => setAccentColor('#6366f1')}
                          className={`flex-1 py-1.5 text-center text-xs font-semibold rounded-lg border transition-all ${accentColor === '#6366f1' ? 'bg-[#6366f1] border-[#6366f1] text-white shadow-sm' : 'bg-white/20 border-white/30 text-slate-650 hover:text-slate-800 hover:bg-white/40'}`}
                        >
                          Royal Indigo
                        </button>
                      </div>
                    </div>
                  </div>

                  <button
                    id="btn-wizard-submit"
                    type="submit"
                    className="w-full flex items-center justify-center gap-1.5 bg-gradient-to-r from-[#7F5AF0] to-[#FF7EB6] hover:opacity-95 text-white font-semibold py-2 px-4 rounded-xl transition-all shadow-md text-xs cursor-pointer"
                  >
                    <span>Complete Onboarding & Launch ERP</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </form>
              )}

              {/* 5. EMPLOYEE ROLE SELECTION */}
              {flowStep === 'employee-role' && (
                <div className="space-y-3 sm:space-y-4 animate-fade-in" id="step-employee-role">
                  <div className="space-y-1">
                    <button onClick={() => setFlowStep(companyExists ? 'login' : 'welcome')} type="button" className="text-xs text-slate-455 hover:text-slate-655 mb-1.5 inline-flex items-center gap-1 cursor-pointer">
                      &larr; Back to {companyExists ? 'Sign In' : 'Portal'}
                    </button>
                    <h2 className="text-xl font-bold text-slate-800">Select Your Operational Role</h2>
                    <p className="text-slate-500 text-xs">Employees gain access to specialized components based on authorization profiles.</p>
                  </div>

                  <div className="grid gap-2.5 pt-1">
                    {[
                      { role: 'Inventory Manager' as UserRole, desc: 'Suppliers, Stock counts, low alerts, and PO logs' },
                      { role: 'Salesman' as UserRole, desc: 'Invoices, outstanding alerts, customer database, and leads' },
                      { role: 'Service Engineer' as UserRole, desc: 'Field repair tickets, warranties, and client signoff signatures' }
                    ].map((item, i) => (
                      <button
                        key={i}
                        onClick={() => {
                          setSelectedRole(item.role);
                          setFlowStep('employee-register');
                        }}
                        id={`btn-select-role-${item.role.toLowerCase().replace(' ', '-')}`}
                        className="flex items-center justify-between p-3.5 bg-white/20 hover:bg-white/40 border border-white/20 rounded-xl text-left transition-all cursor-pointer shadow-sm hover:shadow"
                      >
                        <div>
                          <h4 className="text-xs font-bold text-slate-800">{item.role}</h4>
                          <p className="text-[10px] text-slate-600 mt-0.5">{item.desc}</p>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 6. EMPLOYEE REGISTER */}
              {flowStep === 'employee-register' && (
                <form onSubmit={handleEmployeeRegister} className="space-y-4 sm:space-y-5 animate-fade-in" id="step-employee-register">
                  <div className="space-y-1">
                    <button onClick={() => setFlowStep('employee-role')} type="button" className="text-xs text-slate-455 hover:text-slate-655 mb-1.5 inline-flex items-center gap-1 cursor-pointer">
                      &larr; Back to Roles
                    </button>
                    <h2 className="text-xl font-bold text-slate-800">Register as {selectedRole}</h2>
                    <p className="text-slate-500 text-xs">Provide credentials to request access to the corporate workspace.</p>
                  </div>

                  {passwordError && (
                    <div className="p-2.5 bg-rose-50/50 border border-rose-200/50 text-rose-600 text-xs rounded-xl flex flex-col gap-1.5" id="employee-pass-error">
                      <div className="flex items-center gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{passwordError}</span>
                      </div>
                      {passwordError.includes("Email Delivery Error") && (
                        <button 
                          type="button" 
                          onClick={() => {
                            setIsRealEmailSent(false);
                            setForgotStatusMessage("Bypassed: Simulation Mode activated.");
                            setFlowStep('employee-verify');
                          }}
                          className="mt-1 self-start text-[9px] bg-white/20 hover:bg-white/40 text-slate-750 font-bold px-2 py-0.5 rounded border border-white/30"
                        >
                          Bypass SMTP & Use Local Code
                        </button>
                      )}
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="space-y-0.5">
                      <label className="text-[9px] font-bold text-slate-655 tracking-wide font-mono uppercase">Your Full Name</label>
                      <input
                        id="employee-register-name"
                        type="text"
                        required
                        value={empName}
                        onChange={(e) => setEmpName(e.target.value)}
                        placeholder="David Lee"
                        className="w-full bg-white/40 border border-white/40 backdrop-blur-md rounded-lg px-3 py-2 text-slate-900 text-sm outline-none focus:bg-white/60 focus:border-[#7F5AF0]"
                      />
                    </div>

                    <div className="space-y-0.5">
                      <label className="text-[9px] font-bold text-slate-655 tracking-wide font-mono uppercase">Email Address</label>
                      <input
                        id="employee-register-email"
                        type="email"
                        required
                        value={empEmail}
                        onChange={(e) => setEmpEmail(e.target.value)}
                        placeholder="david.lee@apexindustrial.com"
                        className="w-full bg-white/40 border border-white/40 backdrop-blur-md rounded-lg px-3 py-2 text-slate-900 text-sm outline-none focus:bg-white/60 focus:border-[#7F5AF0]"
                      />
                    </div>

                    <div className="space-y-0.5">
                      <label className="text-[9px] font-bold text-slate-655 tracking-wide font-mono uppercase">Password</label>
                      <div className="relative">
                        <input
                          id="employee-register-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          value={empPassword}
                          onChange={(e) => setEmpPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="w-full bg-white/40 border border-white/40 backdrop-blur-md rounded-lg px-3 py-2 pr-9 text-slate-900 text-sm outline-none focus:bg-white/60 focus:border-[#7F5AF0]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3 top-2 text-slate-455 hover:text-slate-655"
                        >
                          {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-0.5">
                      <label className="text-[9px] font-bold text-slate-655 tracking-wide font-mono uppercase">Confirm Password</label>
                      <div className="relative">
                        <input
                          id="employee-register-confirm-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          value={empConfirmPassword}
                          onChange={(e) => setEmpConfirmPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="w-full bg-white/40 border border-white/40 backdrop-blur-md rounded-lg px-3 py-2 text-slate-900 text-sm outline-none focus:bg-white/60 focus:border-[#7F5AF0]"
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    id="btn-employee-submit-register"
                    type="submit"
                    disabled={forgotLoading}
                    className="w-full flex items-center justify-center gap-1.5 bg-gradient-to-r from-[#7F5AF0] to-[#FF7EB6] disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-95 text-white font-semibold py-2.5 px-4 rounded-xl transition-all shadow-md text-xs cursor-pointer"
                  >
                    {forgotLoading ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Dispatching Code...</span>
                      </>
                    ) : (
                      <>
                        <span>Send Request & Verify</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>

                  <div className="text-center pt-2 border-t border-white/30">
                    <button
                      type="button"
                      onClick={() => {
                        setLoginMode('employee');
                        setFlowStep('login');
                      }}
                      className="text-xs text-slate-600 hover:text-slate-800 transition-colors cursor-pointer font-semibold"
                    >
                      Already have an account? <span className="text-[#7F5AF0] hover:underline">Sign In</span>
                    </button>
                  </div>
                </form>
              )}

              {/* 7. EMPLOYEE VERIFY */}
              {flowStep === 'employee-verify' && (
                <div className="space-y-4 sm:space-y-5 animate-fade-in" id="step-employee-verify">
                  <div>
                    <button onClick={() => setFlowStep('employee-register')} type="button" className="text-xs text-slate-455 hover:text-slate-655 mb-1.5 inline-flex items-center gap-1 cursor-pointer">
                      &larr; Back to Signup Form
                    </button>
                    <div className="mx-auto w-10 h-10 bg-[#7F5AF0]/10 rounded-xl flex items-center justify-center text-[#7F5AF0] mb-1.5">
                      <Mail className="w-5 h-5 animate-pulse" />
                    </div>
                    <h2 className="text-xl font-bold text-center text-slate-800">Verify Corporate Email</h2>
                  </div>

                  {isRealEmailSent ? (
                    <div className="p-2.5 bg-emerald-50/50 border border-emerald-200/50 text-emerald-700 text-[11px] rounded-xl text-center">
                      A real verification code was dispatched to <strong className="text-slate-800">{empEmail}</strong>.
                    </div>
                  ) : (
                    <div className="p-2.5 bg-amber-50/50 border border-amber-200/50 text-amber-800 text-[10.5px] rounded-xl text-center space-y-0.5">
                      <p>No SMTP Key configured. Active Code logged to Server console.</p>
                      <p className="font-semibold text-slate-800">For fast setup, enter code: <span className="text-[#7F5AF0] text-xs">{forgotGeneratedCode}</span> or bypass with <span className="text-[#7F5AF0] text-xs">123456</span></p>
                    </div>
                  )}

                  <form onSubmit={handleEmployeeVerify} className="space-y-3">
                    <input
                      id="employee-verification-code"
                      type="text"
                      required
                      maxLength={6}
                      placeholder="000000"
                      value={empCode}
                      onChange={(e) => setEmpCode(e.target.value.replace(/\D/g, ''))}
                      className="w-full bg-white/40 border border-white/40 backdrop-blur-md text-center tracking-[0.5em] text-xl font-bold rounded-xl py-2.5 text-slate-800 outline-none transition-colors font-mono"
                    />

                    {passwordError && (
                      <div className="p-2 bg-rose-50/60 border border-rose-200/50 text-rose-600 text-[11px] rounded-xl text-center font-semibold">
                        {passwordError}
                      </div>
                    )}

                    <button
                      id="btn-employee-code-verify"
                      type="submit"
                      disabled={empCode.length !== 6 || resendCooldown <= 0}
                      className="w-full flex items-center justify-center gap-1.5 bg-gradient-to-r from-[#7F5AF0] to-[#FF7EB6] disabled:opacity-50 disabled:text-slate-400 disabled:cursor-not-allowed text-white font-semibold py-2.5 px-4 rounded-xl transition-all text-xs cursor-pointer shadow-md"
                    >
                      <span>Verify Code</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>

                    {/* Resend Code & Expiry Option */}
                    <div className="text-center pt-1.5">
                      {resendCooldown > 0 ? (
                        <div className="flex flex-col items-center justify-center space-y-0.5">
                          <span className={`text-[11px] font-bold font-mono ${resendCooldown <= 15 ? 'text-rose-500 animate-pulse' : 'text-emerald-600'}`}>
                            ⏱ Code expires / Resend in {resendCooldown}s
                          </span>
                          {verifyAttempts > 0 && (
                            <span className="text-[10px] text-slate-500 font-mono">({3 - verifyAttempts} attempts left)</span>
                          )}
                        </div>
                      ) : resendCount >= 3 ? (
                        <span className="text-[11px] text-rose-500 font-semibold block">
                          ⚠ Code expired. Maximum resend limit of 3 reached.
                        </span>
                      ) : (
                        <div className="flex flex-col items-center justify-center space-y-0.5">
                          <span className="text-[11px] text-rose-500 font-bold block">
                            ⚠ Code expired. Please resend a new code.
                          </span>
                          <button
                            type="button"
                            onClick={() => handleResendCode(empEmail, empName, "ERP Employee Join Request Verification Code")}
                            className="text-[11px] text-[#7F5AF0] hover:text-[#FF7EB6] font-bold transition-colors cursor-pointer"
                          >
                            Didn't receive code? Resend Code ({3 - resendCount} left)
                          </button>
                        </div>
                      )}
                    </div>
                  </form>
                </div>
              )}

              {/* FORGOT PASSWORD: ENTER EMAIL */}
              {flowStep === 'forgot-password' && (
                <form onSubmit={handleForgotSubmit} className="space-y-3.5 sm:space-y-4 animate-fade-in" id="step-forgot-password">
                  <div className="space-y-1">
                    <button onClick={() => setFlowStep('login')} type="button" className="text-xs text-slate-455 hover:text-slate-655 mb-1.5 inline-flex items-center gap-1 cursor-pointer">
                      &larr; Back to Sign In
                    </button>
                    <h2 className="text-xl font-bold text-slate-800">Forgot Password</h2>
                    <p className="text-slate-500 text-xs">Enter registered email. We will send you verification code.</p>
                  </div>

                  {forgotError && (
                    <div className="p-2.5 bg-rose-50/50 border border-rose-200/50 text-rose-600 text-xs rounded-xl flex flex-col gap-1.5" id="forgot-error-msg">
                      <div className="flex items-center gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{forgotError}</span>
                      </div>
                      {forgotError.includes("Email Delivery Error") && (
                        <button 
                          type="button" 
                          onClick={() => {
                            setIsRealEmailSent(false);
                            setForgotStatusMessage("Bypassed: Simulation Mode activated.");
                            setFlowStep('forgot-verify');
                          }}
                          className="mt-1 self-start text-[9px] bg-white/20 hover:bg-white/40 text-slate-750 font-bold px-2 py-0.5 rounded border border-white/30"
                        >
                          Bypass SMTP & Use Local Code
                        </button>
                      )}
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="space-y-0.5">
                      <label className="text-[9px] font-bold text-slate-655 tracking-wide font-mono uppercase">Work Email Address</label>
                      <div className="relative">
                        <input
                          id="forgot-email-input"
                          type="email"
                          required
                          value={forgotEmail}
                          onChange={(e) => setForgotEmail(e.target.value)}
                          placeholder="employee@apexindustrial.com"
                          className="w-full bg-white/40 border border-white/40 backdrop-blur-md rounded-xl px-3 py-2.5 pl-9 text-slate-900 text-sm outline-none transition-colors focus:bg-white/60 focus:border-[#7F5AF0]"
                        />
                        <Mail className="absolute left-3.5 top-3.5 w-3.5 h-3.5 text-slate-455" />
                      </div>
                    </div>
                  </div>

                  <button
                    id="btn-forgot-submit"
                    type="submit"
                    disabled={forgotLoading}
                    className="w-full flex items-center justify-center gap-1.5 bg-gradient-to-r from-[#7F5AF0] to-[#FF7EB6] disabled:opacity-50 text-white font-semibold py-2.5 px-4 rounded-xl transition-all shadow-md text-xs cursor-pointer"
                  >
                    {forgotLoading ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Dispatching Code...</span>
                      </>
                    ) : (
                      <>
                        <span>Request Reset Code</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                </form>
              )}

              {/* FORGOT PASSWORD: VERIFY CODE */}
              {flowStep === 'forgot-verify' && (
                <div className="space-y-4 sm:space-y-5 animate-fade-in" id="step-forgot-verify">
                  <div>
                    <button onClick={() => setFlowStep('forgot-password')} type="button" className="text-xs text-slate-455 hover:text-slate-655 mb-1.5 inline-flex items-center gap-1 cursor-pointer">
                      &larr; Back to Email Form
                    </button>
                    <div className="mx-auto w-10 h-10 bg-[#7F5AF0]/10 rounded-xl flex items-center justify-center text-[#7F5AF0] mb-1.5">
                      <Key className="w-5 h-5 animate-pulse" />
                    </div>
                    <h2 className="text-xl font-bold text-center text-slate-800">Enter Reset Code</h2>
                    <p className="text-xs text-slate-500 text-center">{forgotStatusMessage}</p>
                  </div>

                  {!isRealEmailSent && (
                    <div className="p-2.5 bg-amber-50/50 border border-amber-200/50 text-amber-800 text-[11px] rounded-xl text-center">
                      Simulated Code: <span className="font-extrabold text-slate-900 text-xs">{forgotGeneratedCode}</span> or bypass with <span className="font-extrabold text-slate-900 text-xs">123456</span>
                    </div>
                  )}

                  <form onSubmit={handleForgotVerify} className="space-y-3">
                    <input
                      id="forgot-verification-code"
                      type="text"
                      required
                      maxLength={6}
                      placeholder="000000"
                      value={forgotCode}
                      onChange={(e) => setForgotCode(e.target.value.replace(/\D/g, ''))}
                      className="w-full bg-white/40 border border-white/40 backdrop-blur-md text-center tracking-[0.5em] text-xl font-bold rounded-xl py-2.5 text-slate-800 outline-none transition-colors font-mono"
                    />


                    {forgotError && (
                      <div className="p-2 bg-rose-50/60 border border-rose-200/50 text-rose-600 text-[11px] rounded-xl text-center font-semibold">
                        {forgotError}
                      </div>
                    )}

                    <button
                      id="btn-forgot-code-verify"
                      type="submit"
                      disabled={forgotCode.length !== 6 || resendCooldown <= 0}
                      className="w-full flex items-center justify-center gap-1.5 bg-gradient-to-r from-[#7F5AF0] to-[#FF7EB6] disabled:opacity-50 disabled:text-slate-400 disabled:cursor-not-allowed text-white font-semibold py-2.5 px-4 rounded-xl transition-all text-xs cursor-pointer shadow-md"
                    >
                      <span>Verify Verification Code</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>

                    {/* Resend Code & Expiry Option */}
                    <div className="text-center pt-1.5">
                      {resendCooldown > 0 ? (
                        <div className="flex flex-col items-center justify-center space-y-0.5">
                          <span className={`text-[11px] font-bold font-mono ${resendCooldown <= 15 ? 'text-rose-500 animate-pulse' : 'text-emerald-600'}`}>
                            ⏱ Code expires / Resend in {resendCooldown}s
                          </span>
                          {verifyAttempts > 0 && (
                            <span className="text-[10px] text-slate-500 font-mono">({3 - verifyAttempts} attempts left)</span>
                          )}
                        </div>
                      ) : resendCount >= 3 ? (
                        <span className="text-[11px] text-rose-500 font-semibold block">
                          ⚠ Code expired. Maximum resend limit of 3 reached.
                        </span>
                      ) : (
                        <div className="flex flex-col items-center justify-center space-y-0.5">
                          <span className="text-[11px] text-rose-500 font-bold block">
                            ⚠ Code expired. Please resend a new code.
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const emp = employees.find(emp => emp.email.toLowerCase() === forgotEmail.toLowerCase());
                              handleResendCode(forgotEmail, emp ? emp.name : "Employee", "ERP Workspace Password Reset Code");
                            }}
                            className="text-[11px] text-[#7F5AF0] hover:text-[#FF7EB6] font-bold transition-colors cursor-pointer"
                          >
                            Didn't receive code? Resend Code ({3 - resendCount} left)
                          </button>
                        </div>
                      )}
                    </div>
                  </form>
                </div>
              )}

              {/* FORGOT PASSWORD: RESET PASSWORD */}
              {flowStep === 'forgot-reset' && (
                <form onSubmit={handleForgotReset} className="space-y-3.5 sm:space-y-4 animate-fade-in" id="step-forgot-reset">
                  <div className="space-y-1">
                    <h2 className="text-xl font-bold text-slate-800 font-sans">Set New Password</h2>
                    <p className="text-slate-500 text-xs">Enter secure new password.</p>
                  </div>

                  {passwordError && (
                    <div className="p-2.5 bg-rose-50/50 border border-rose-200/50 text-rose-600 text-xs rounded-xl flex items-center gap-1.5" id="forgot-pass-error">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{passwordError}</span>
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="space-y-0.5">
                      <label className="text-[10px] font-bold text-slate-650 tracking-wide font-mono uppercase">New Password</label>
                      <input
                        id="forgot-new-password"
                        type="password"
                        required
                        value={forgotNewPassword}
                        onChange={(e) => setForgotNewPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full bg-white/40 border border-white/40 backdrop-blur-md rounded-xl px-4 py-2 text-slate-900 text-sm outline-none focus:bg-white/60 focus:border-[#7F5AF0]"
                      />
                    </div>

                    <div className="space-y-0.5">
                      <label className="text-[10px] font-bold text-slate-650 tracking-wide font-mono uppercase">Confirm New Password</label>
                      <input
                        id="forgot-confirm-new-password"
                        type="password"
                        required
                        value={forgotConfirmPassword}
                        onChange={(e) => setForgotConfirmPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full bg-white/40 border border-white/40 backdrop-blur-md rounded-xl px-4 py-2 text-slate-900 text-sm outline-none focus:bg-white/60 focus:border-[#7F5AF0]"
                      />
                    </div>
                  </div>

                  <button
                    id="btn-forgot-reset-submit"
                    type="submit"
                    className="w-full flex items-center justify-center gap-1.5 bg-gradient-to-r from-[#7F5AF0] to-[#FF7EB6] hover:opacity-95 text-white font-semibold py-2.5 px-4 rounded-xl transition-all shadow-md text-xs cursor-pointer"
                  >
                    <span>Save New Credentials</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </form>
              )}

              {/* 8. EMPLOYEE PENDING APPROVAL */}
              {flowStep === 'employee-pending' && sentRequest && (
                <div className="space-y-3 sm:space-y-4 text-center animate-fade-in" id="step-employee-pending">
                  <div className="mx-auto w-12 h-12 bg-amber-50/50 border border-amber-200/50 rounded-full flex items-center justify-center text-amber-500 mb-1.5">
                    <Clock className="w-6 h-6 animate-spin" style={{ animationDuration: '6s' }} />
                  </div>

                  <div className="space-y-1">
                    <h2 className="text-xl font-extrabold text-slate-800">Access Request Pending</h2>
                    <p className="text-slate-500 text-[10.5px] leading-relaxed max-w-md mx-auto">
                      Your verification was successful! Your join request as <strong className="text-slate-700">{selectedRole}</strong> has been registered. The Admin has been notified.
                    </p>
                  </div>

                  <div className="p-3 bg-white/20 rounded-xl border border-white/20 text-left space-y-0.5">
                    <div className="text-[9px] uppercase font-bold text-[#7F5AF0] tracking-wider">Ticket Summary</div>
                    <div className="text-[11px] text-slate-850"><strong>Name:</strong> {sentRequest.name}</div>
                    <div className="text-[11px] text-slate-850"><strong>Email:</strong> {sentRequest.email}</div>
                    <div className="text-[11px] text-slate-850"><strong>Role Applied:</strong> {sentRequest.role}</div>
                    <div className="text-[11px] text-slate-850"><strong>Timestamp:</strong> {sentRequest.requestedAt}</div>
                  </div>

                  {/* Enter Setup Code inline form */}
                  <form onSubmit={(e) => {
                    handleActivationSubmit(e, sentRequest.email);
                  }} className="p-3.5 bg-white/40 border border-white/40 rounded-xl text-left space-y-2.5">
                    <div className="text-[10px] font-bold text-emerald-650 uppercase tracking-wider font-mono">Activate Approved Account</div>
                    {activationError && (
                      <div className="p-2 bg-rose-50/50 border border-rose-200/50 text-rose-600 text-[10px] rounded-lg">
                        {activationError}
                      </div>
                    )}
                    <div className="space-y-0.5">
                      <label className="text-[9px] font-bold text-slate-650 tracking-wide font-mono uppercase">Enter 6-Digit Unique Setup Code</label>
                      <input
                        type="text"
                        required
                        maxLength={6}
                        placeholder="000000"
                        value={activationCode}
                        onChange={(e) => setActivationCode(e.target.value.replace(/\D/g, ''))}
                        className="w-full bg-white/50 border border-white/30 rounded-xl px-3 py-2 text-slate-900 text-sm outline-none focus:border-emerald-500 text-center tracking-widest font-mono"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={activationLoading}
                      className="w-full flex items-center justify-center gap-1.5 font-bold py-2 px-3 rounded-lg text-xs bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer active:scale-95 transition-all shadow"
                    >
                      {activationLoading ? 'Activating...' : 'Activate & Enter Workspace'}
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </form>

                  <div className="pt-1.5">
                    <button 
                      onClick={() => setFlowStep(companyExists ? 'login' : 'welcome')}
                      className="text-xs text-slate-500 hover:text-slate-700 underline block mx-auto cursor-pointer"
                    >
                      Back to {companyExists ? 'sign in' : 'welcome portal'}
                    </button>
                  </div>
                </div>
              )}

              {/* 9. STANDALONE EMPLOYEE ACTIVATION SCREEN */}
              {flowStep === 'employee-finalize-activation' && (
                <form onSubmit={handleActivationSubmit} className="space-y-3.5 sm:space-y-4 animate-fade-in" id="step-employee-finalize">
                  <div className="space-y-1">
                    <button onClick={() => setFlowStep('login')} type="button" className="text-xs text-slate-455 hover:text-slate-655 mb-1.5 inline-flex items-center gap-1 cursor-pointer">
                      &larr; Back to Sign In
                    </button>
                    <h2 className="text-xl font-bold text-slate-800 font-sans">Activate Account</h2>
                    <p className="text-slate-500 text-xs">Enter your corporate email and the 6-digit setup code provided by your Admin to activate your account.</p>
                  </div>

                  {activationError && (
                    <div className="p-2.5 bg-rose-50/50 border border-rose-200/50 text-rose-600 text-xs rounded-xl flex items-center gap-2" id="activation-error-msg">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{activationError}</span>
                    </div>
                  )}

                  <div className="space-y-3">
                    <div className="space-y-0.5">
                      <label className="text-[10px] font-bold text-slate-650 tracking-wide font-mono uppercase">Email Address</label>
                      <input
                        type="email"
                        required
                        value={activationEmail}
                        onChange={(e) => setActivationEmail(e.target.value)}
                        placeholder="employee@nexus-erp.com"
                        className="w-full bg-white/40 border border-white/40 backdrop-blur-md rounded-xl px-4 py-2.5 text-slate-900 text-sm outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div className="space-y-0.5">
                      <label className="text-[10px] font-bold text-slate-650 tracking-wide font-mono uppercase">6-Digit Setup Code</label>
                      <input
                        type="text"
                        required
                        maxLength={6}
                        placeholder="000000"
                        value={activationCode}
                        onChange={(e) => setActivationCode(e.target.value.replace(/\D/g, ''))}
                        className="w-full bg-white/40 border border-white/40 backdrop-blur-md rounded-xl px-4 py-2.5 text-slate-900 text-sm outline-none focus:border-emerald-500 font-mono text-center tracking-widest text-sm"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={activationLoading}
                    className="w-full flex items-center justify-center gap-1.5 font-bold py-2.5 px-4 rounded-xl transition-all duration-300 text-xs cursor-pointer shadow-md bg-emerald-600 hover:bg-emerald-500 text-white active:scale-95"
                  >
                    <span>{activationLoading ? 'Activating Account...' : 'Activate & Enter Workspace'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </form>
              )}
            </>
          )}

          {/* Dev Tools: Collapsible Email Test Center */}
          <div className="mt-6 pt-4 border-t border-white/20">
            <button
              type="button"
              onClick={() => setShowEmailTestCenter(!showEmailTestCenter)}
              className="w-full flex items-center justify-between text-xs text-slate-500 hover:text-slate-800 transition-colors font-bold cursor-pointer"
            >
              <span className="flex items-center gap-1.5 font-mono">
                🛠️ DEV TOOLS: Email Test Center
              </span>
              <span>{showEmailTestCenter ? '▼' : '▶'}</span>
            </button>

            {showEmailTestCenter && (
              <form onSubmit={handleSendTestEmail} className="mt-3 p-3.5 bg-slate-900/10 border border-slate-900/10 rounded-2xl text-left space-y-3 animate-fade-in">
                <div className="text-[10px] font-bold text-slate-600 uppercase tracking-wider font-mono">Send Test Premium Emails</div>
                
                {testEmailStatus && (
                  <div className={`p-2 rounded-xl text-[10px] font-semibold border ${
                    testEmailStatus.startsWith('Error') 
                      ? 'bg-rose-50/50 border-rose-200/50 text-rose-600' 
                      : 'bg-emerald-50/50 border-emerald-200/50 text-emerald-600'
                  }`}>
                    {testEmailStatus}
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[9px] font-bold text-slate-500 tracking-wide font-mono uppercase">Target Email Address</label>
                  <input
                    type="email"
                    required
                    placeholder="your.email@gmail.com"
                    value={testEmailAddress}
                    onChange={(e) => setTestEmailAddress(e.target.value)}
                    className="w-full bg-white/40 border border-white/30 rounded-xl px-3 py-2 text-slate-900 text-xs outline-none focus:bg-white/60"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-bold text-slate-500 tracking-wide font-mono uppercase">Email Template Design</label>
                  <select
                    value={testEmailType}
                    onChange={(e) => setTestEmailType(e.target.value as any)}
                    className="w-full bg-white/40 border border-white/30 rounded-xl px-2 py-1.5 text-slate-800 text-xs outline-none cursor-pointer"
                  >
                    <option value="welcome-admin">Welcome Admin (Workspace Setup)</option>
                    <option value="welcome-employee">Welcome Employee (Account Approved)</option>
                    <option value="password-changed">Password Changed (Security Notice)</option>
                    <option value="email-verified">Email Verified (OTP Complete)</option>
                  </select>
                </div>

                {testEmailType === 'welcome-employee' && (
                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-slate-500 tracking-wide font-mono uppercase">Employee Role</label>
                    <select
                      value={testEmailRole}
                      onChange={(e) => setTestEmailRole(e.target.value)}
                      className="w-full bg-white/40 border border-white/30 rounded-xl px-2 py-1.5 text-slate-800 text-xs outline-none cursor-pointer"
                    >
                      <option value="Salesman">Salesman</option>
                      <option value="Inventory Manager">Inventory Manager</option>
                      <option value="Field Engineer">Field Engineer</option>
                    </select>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={testEmailLoading}
                  className="w-full flex items-center justify-center gap-1.5 font-bold py-2 px-3 rounded-lg text-xs bg-slate-800 hover:bg-slate-700 text-white cursor-pointer active:scale-95 transition-all shadow"
                >
                  {testEmailLoading ? 'Sending Test...' : 'Send Test Premium Email'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
