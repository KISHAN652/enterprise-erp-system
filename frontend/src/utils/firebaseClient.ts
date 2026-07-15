import { initializeApp, getApps, getApp } from "firebase/app";
import { initializeFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import appletConfig from "../../firebase-applet-config.json";

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  firestoreDatabaseId?: string;
}

const DEFAULT_CONFIG: FirebaseConfig = {
  apiKey: appletConfig.apiKey || "AIzaSyBysldKIrhQa-X2lnwlAyZhMdMSq1Vv9aU",
  authDomain: appletConfig.authDomain || "gen-lang-client-0411637785.firebaseapp.com",
  projectId: appletConfig.projectId || "gen-lang-client-0411637785",
  storageBucket: appletConfig.storageBucket || "gen-lang-client-0411637785.firebasestorage.app",
  messagingSenderId: appletConfig.messagingSenderId || "914388012643",
  appId: appletConfig.appId || "1:914388012643:web:a8f5d54b475ceaaa36b256",
  firestoreDatabaseId: (appletConfig as any).firestoreDatabaseId || "ai-studio-enterpriseerpsys-123bfa7a-cccb-4665-9c9c-6de8daa936a3"
};

export function getSavedFirebaseConfig(): FirebaseConfig | null {
  // Check local storage for dynamic overrides
  const saved = localStorage.getItem('nexus_firebase_config');
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed.apiKey && parsed.projectId) {
        return {
          apiKey: parsed.apiKey.trim(),
          authDomain: (parsed.authDomain || "").trim(),
          projectId: parsed.projectId.trim(),
          storageBucket: (parsed.storageBucket || "").trim(),
          messagingSenderId: (parsed.messagingSenderId || "").trim(),
          appId: parsed.appId.trim(),
          firestoreDatabaseId: (parsed.firestoreDatabaseId || "").trim()
        };
      }
    } catch (e) {
      console.error('[Firebase Client] Failed to parse custom config:', e);
    }
  }

  // Fallback to environment variables
  const envKey = (import.meta as any).env.VITE_FIREBASE_API_KEY;
  const envProj = (import.meta as any).env.VITE_FIREBASE_PROJECT_ID;
  if (envKey && envProj) {
    return {
      apiKey: envKey,
      authDomain: (import.meta as any).env.VITE_FIREBASE_AUTH_DOMAIN || "",
      projectId: envProj,
      storageBucket: (import.meta as any).env.VITE_FIREBASE_STORAGE_BUCKET || "",
      messagingSenderId: (import.meta as any).env.VITE_FIREBASE_MESSAGING_SENDER_ID || "",
      appId: (import.meta as any).env.VITE_FIREBASE_APP_ID || "",
      firestoreDatabaseId: (import.meta as any).env.VITE_FIREBASE_DATABASE_ID || ""
    };
  }

  return DEFAULT_CONFIG;
}

let app: any = null;
let db: any = null;
let auth: any = null;

export function getFirebaseApp() {
  if (!app) {
    const config = getSavedFirebaseConfig() || DEFAULT_CONFIG;
    const apps = getApps();
    app = apps.length === 0 ? initializeApp(config) : getApp();
  }
  return app;
}

export function getFirebaseFirestore() {
  if (!db) {
    const config = getSavedFirebaseConfig() || DEFAULT_CONFIG;
    const firebaseApp = getFirebaseApp();
    
    // If the project ID is custom but the database ID is our system-managed default (starts with ai-studio-), 
    // ignore it and use the default database (default).
    const isSystemProject = config.projectId === "gen-lang-client-0411637785";
    const dbId = (!isSystemProject && config.firestoreDatabaseId && config.firestoreDatabaseId.startsWith("ai-studio-"))
      ? ""
      : config.firestoreDatabaseId;

    if (dbId) {
      db = initializeFirestore(firebaseApp, {
        ignoreUndefinedProperties: true
      }, dbId);
    } else {
      db = initializeFirestore(firebaseApp, {
        ignoreUndefinedProperties: true
      });
    }
  }
  return db;
}

export function getFirebaseAuth() {
  if (!auth) {
    const firebaseApp = getFirebaseApp();
    auth = getAuth(firebaseApp);
  }
  return auth;
}
