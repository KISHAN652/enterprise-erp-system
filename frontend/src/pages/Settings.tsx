import React from 'react';
import SettingsManager from '../components/settings/SettingsManager';
import { CompanyInfo } from '../types';

interface SettingsPageProps {
  company: CompanyInfo;
  onUpdateCompany: (newComp: CompanyInfo) => Promise<boolean>;
  rolePermissions: Record<string, string[]>;
  onUpdatePermissions: (newPerms: Record<string, string[]>) => Promise<boolean>;
  supabaseConnected: boolean;
  supabaseLoading: boolean;
  onSyncLocalToCloud: () => Promise<boolean>;
  onDeleteCompany: () => Promise<boolean>;
}

export const SettingsPage: React.FC<SettingsPageProps> = (props) => {
  return <SettingsManager {...props} />;
};

export default SettingsPage;
