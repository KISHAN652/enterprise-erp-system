import { createClient, SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

// Check local storage for dynamic override configs
function cleanSupabaseUrl(url: string): string {
  let clean = url.trim();
  // Remove trailing slashes
  clean = clean.replace(/\/+$/, "");
  // If it ends with /rest/v1 (commonly copied by users), strip it
  if (clean.endsWith("/rest/v1")) {
    clean = clean.slice(0, -8);
  }
  return clean.replace(/\/+$/, "");
}

export function getSavedSupabaseConfig(): SupabaseConfig | null {
  const saved = localStorage.getItem('nexus_supabase_config');
  if (saved) {
    try {
      const config = JSON.parse(saved);
      if (config.url && config.anonKey) {
        return {
          url: cleanSupabaseUrl(config.url),
          anonKey: config.anonKey.trim()
        };
      }
    } catch (e) {
      // Ignored
    }
  }
  
  // Fall back to environment variables
  const envUrl = (import.meta as any).env.VITE_SUPABASE_URL;
  const envKey = (import.meta as any).env.VITE_SUPABASE_ANON_KEY;
  
  if (envUrl && envKey) {
    return {
      url: cleanSupabaseUrl(envUrl),
      anonKey: envKey.trim()
    };
  }
  
  return null;
}

let cachedClient: SupabaseClient | null = null;
let cachedConfigKey = '';

export function getSupabaseClient(): SupabaseClient | null {
  const config = getSavedSupabaseConfig();
  if (!config) {
    cachedClient = null;
    cachedConfigKey = '';
    return null;
  }
  
  const configKey = `${config.url}::${config.anonKey}`;
  if (cachedClient && cachedConfigKey === configKey) {
    return cachedClient;
  }
  
  try {
    cachedClient = createClient(config.url, config.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      }
    });
    cachedConfigKey = configKey;
    return cachedClient;
  } catch (e) {
    console.error('[Supabase Client] Failed to initialize:', e);
    return null;
  }
}

// SQL query needed for setting up the schema
export const SUPABASE_SQL_SCHEMA = `-- 1. Create the central key-value store table for modern, schema-drift-free ERP sync:
CREATE TABLE IF NOT EXISTS nexus_erp_store (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Enable Realtime for this table so all browser tabs sync automatically!
ALTER TABLE nexus_erp_store REPLICA IDENTITY FULL;

-- 3. Disable Row Level Security (RLS) entirely
ALTER TABLE nexus_erp_store DISABLE ROW LEVEL SECURITY;

-- 4. In case RLS is forced or still active by your Supabase project, create a fully permissive public policy:
DROP POLICY IF EXISTS "Allow public read-write access" ON nexus_erp_store;
CREATE POLICY "Allow public read-write access" ON nexus_erp_store
  FOR ALL
  TO public
  USING (true)
  WITH CHECK (true);

-- 5. Explicitly grant read/write permissions to anon, authenticated, and service_role
GRANT ALL ON TABLE nexus_erp_store TO anon;
GRANT ALL ON TABLE nexus_erp_store TO authenticated;
GRANT ALL ON TABLE nexus_erp_store TO service_role;`;
