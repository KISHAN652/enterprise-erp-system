import React from 'react';
import Onboarding from '../components/Onboarding';
import { Employee, CompanyInfo, EmployeeRequest } from '../types';

interface LoginPageProps {
  companyExists: boolean;
  employees: Employee[];
  activeCompany: CompanyInfo;
  onSetupComplete: (newCompany: CompanyInfo, adminUser: { name: string; email: string; password?: string }) => Promise<void>;
  onEmployeeRequestSent: (req: EmployeeRequest, pass?: string) => Promise<void>;
  existingRequests: EmployeeRequest[];
  onLoginSubmit: (email: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  onAdminRegisterComplete: (adminUser: { name: string; email: string; password?: string }) => Promise<void>;
  onResetPassword: (email: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  onFinalizeEmployeeRegister: (email: string, code: string) => Promise<{ success: boolean; error?: string }>;
}

export const LoginPage: React.FC<LoginPageProps> = (props) => {
  return <Onboarding {...props} />;
};

export default LoginPage;
