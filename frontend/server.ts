import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import fs from "fs";

// Load environmental variables
dotenv.config();

// Load firebase config from firebase-applet-config.json
let firebaseConfig: any = null;
try {
  const fileContent = fs.readFileSync(path.join(process.cwd(), "firebase-applet-config.json"), "utf-8");
  firebaseConfig = JSON.parse(fileContent);
} catch (e) {
  console.warn("[Firebase Server] Could not read firebase-applet-config.json:", e);
}

const FIREBASE_PROJECT_ID = process.env.VITE_FIREBASE_PROJECT_ID || firebaseConfig?.projectId || "";
const FIREBASE_DATABASE_ID = process.env.VITE_FIREBASE_DATABASE_ID || firebaseConfig?.firestoreDatabaseId || "(default)";

if (FIREBASE_PROJECT_ID) {
  console.log(`[ERP Backend] Firebase Firestore configured on project "${FIREBASE_PROJECT_ID}" database "${FIREBASE_DATABASE_ID}". Cloud persistence active.`);
} else {
  console.log("[ERP Backend] Running in Local Memory-Only Mode (no Firebase configuration found).");
}

// Simple Firestore fields decoder helper
function decodeFirestoreFields(valueObj: any): any {
  if (!valueObj) return null;
  if ('stringValue' in valueObj) return valueObj.stringValue;
  if ('integerValue' in valueObj) return parseInt(valueObj.integerValue, 10);
  if ('doubleValue' in valueObj) return parseFloat(valueObj.doubleValue);
  if ('booleanValue' in valueObj) return valueObj.booleanValue;
  if ('arrayValue' in valueObj) {
    return (valueObj.arrayValue.values || []).map((v: any) => decodeFirestoreFields(v));
  }
  if ('mapValue' in valueObj) {
    const res: Record<string, any> = {};
    const fields = valueObj.mapValue.fields || {};
    for (const k of Object.keys(fields)) {
      res[k] = decodeFirestoreFields(fields[k]);
    }
    return res;
  }
  return null;
}

// Helper to get a key-value store from Firebase Firestore using REST API
async function getSupabaseKey(key: string): Promise<any | null> {
  if (!FIREBASE_PROJECT_ID) return null;
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/${FIREBASE_DATABASE_ID}/documents/nexus_erp_store/${key}`;
    const res = await fetch(url);
    if (!res.ok) {
      if (res.status === 404) return null;
      console.warn(`[Firebase Server] Error reading key "${key}": ${res.statusText}`);
      return null;
    }
    const doc = await res.json();
    const fields = doc.fields;
    if (!fields) return null;
    
    if (fields.value?.stringValue) {
      try {
        return JSON.parse(fields.value.stringValue);
      } catch (err) {
        return fields.value.stringValue;
      }
    }
    
    return decodeFirestoreFields(fields.value);
  } catch (err) {
    console.error(`[Firebase Server] Exception fetching key "${key}":`, err);
    return null;
  }
}

// Helper to save a key-value store to Firebase Firestore using REST API
async function setSupabaseKey(key: string, value: any): Promise<boolean> {
  if (!FIREBASE_PROJECT_ID) return false;
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/${FIREBASE_DATABASE_ID}/documents/nexus_erp_store/${key}?updateMask.fieldPaths=value`;
    const jsonString = typeof value === 'string' ? value : JSON.stringify(value);
    
    const body = {
      fields: {
        value: {
          stringValue: jsonString
        }
      }
    };
    
    const res = await fetch(url, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    });
    
    if (!res.ok) {
      const errText = await res.text();
      console.error(`[Firebase Server] Error saving key "${key}":`, errText);
      return false;
    }
    return true;
  } catch (err) {
    console.error(`[Firebase Server] Exception saving key "${key}":`, err);
    return false;
  }
}

interface PendingTicket {
  id: string;
  serialNumber: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  productPhotos: string[];
  subject: string;
  description: string;
  timestamp: string;
  productCategory?: string;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Set higher limit for base64 photo uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ extended: true, limit: "50mb" }));

  // Manual CORS middleware to allow the main official website to call these endpoints
  app.use((req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS, PUT, PATCH, DELETE");
    res.setHeader("Access-Control-Allow-Headers", "X-Requested-With,content-type,Authorization");
    res.setHeader("Access-Control-Allow-Credentials", "true");
    if (req.method === "OPTIONS") {
      return res.sendStatus(200);
    }
    next();
  });

  // In-memory server data store (synced from ERP client state)
  let registeredSerialNumbers: Set<string> = new Set([
    // Populate some default ones from INITIAL_PRODUCTS so it works even before first sync
    "m2k 26 june 311",
    "m2k 26 june 312",
    "bfofcaa",
    "bfofcab",
    "bfofcb",
    "bfofcc",
    "bfofcd",
    "bfofce",
    "bfofoa"
  ]);

  let serialToCustomerMap: Record<string, { name: string; phone: string; address: string; email: string; category: string; productName: string; invoiceDate?: string; invoiceNumber?: string }> = {
    "m2k 26 june 311": {
      name: "Titan Industries Ltd",
      phone: "+91 80 4321 0098",
      address: "Electronic City Phase I, Bangalore, KA",
      email: "operations@titan.co",
      category: "Servo Voltage Stabilizer - Three Phase (Square & Tower Model)",
      productName: "Servo Voltage Stabilizer - Three Phase (Square & Tower Model)"
    },
    "bfofcaa": {
      name: "Titan Industries Ltd",
      phone: "+91 80 4321 0098",
      address: "Electronic City Phase I, Bangalore, KA",
      email: "operations@titan.co",
      category: "Servo Voltage Stabilizer - Three Phase (Square & Tower Model)",
      productName: "Servo Voltage Stabilizer - Three Phase (Square & Tower Model)"
    },
    "m2k 26 june 312": {
      name: "Reliance Refineries Corp",
      phone: "+91 288 301 2291",
      address: "Refinery Complex, Moti Khavdi, Jamnagar, GJ",
      email: "info@reliance.co.in",
      category: "Servo Voltage Stabilizer - Three Phase (Square & Tower Model)",
      productName: "Servo Voltage Stabilizer - Three Phase (Square & Tower Model)"
    },
    "bfofcab": {
      name: "Reliance Refineries Corp",
      phone: "+91 288 301 2291",
      address: "Refinery Complex, Moti Khavdi, Jamnagar, GJ",
      email: "info@reliance.co.in",
      category: "Servo Voltage Stabilizer - Three Phase (Square & Tower Model)",
      productName: "Servo Voltage Stabilizer - Three Phase (Square & Tower Model)"
    },
    "bfofcb": {
      name: "Reliance Refineries Corp",
      phone: "+91 288 301 2291",
      address: "Refinery Complex, Moti Khavdi, Jamnagar, GJ",
      email: "info@reliance.co.in",
      category: "Servo Voltage Stabilizer - Three Phase (Square & Tower Model)",
      productName: "Servo Voltage Stabilizer - Three Phase (Square & Tower Model)"
    },
    "bfofcc": {
      name: "Reliance Refineries Corp",
      phone: "+91 288 301 2291",
      address: "Refinery Complex, Moti Khavdi, Jamnagar, GJ",
      email: "info@reliance.co.in",
      category: "Servo Voltage Stabilizer - Three Phase (Square & Tower Model)",
      productName: "Servo Voltage Stabilizer - Three Phase (Square & Tower Model)"
    },
    "bfofcd": {
      name: "Reliance Refineries Corp",
      phone: "+91 288 301 2291",
      address: "Refinery Complex, Moti Khavdi, Jamnagar, GJ",
      email: "info@reliance.co.in",
      category: "Servo Voltage Stabilizer - Three Phase (Square & Tower Model)",
      productName: "Servo Voltage Stabilizer - Three Phase (Square & Tower Model)"
    },
    "bfofce": {
      name: "Reliance Refineries Corp",
      phone: "+91 288 301 2291",
      address: "Refinery Complex, Moti Khavdi, Jamnagar, GJ",
      email: "info@reliance.co.in",
      category: "Servo Voltage Stabilizer - Three Phase (Square & Tower Model)",
      productName: "Servo Voltage Stabilizer - Three Phase (Square & Tower Model)"
    },
    "bfofoa": {
      name: "Titan Industries Ltd",
      phone: "+91 80 4321 0098",
      address: "Electronic City Phase I, Bangalore, KA",
      email: "operations@titan.co",
      category: "ELCB",
      productName: "Heavy Duty ELCB Circuit Breaker"
    }
  };
  
  let pendingTickets: PendingTicket[] = [];

  // ==========================================
  // ERP SYNC & MANAGEMENT API ENDPOINTS
  // ==========================================

  // ERP client posts its list of all valid, registered and sold serial numbers
  app.post("/api/public/sync-data", (req, res) => {
    const { serialNumbers, serialToCustomer } = req.body;
    if (Array.isArray(serialNumbers)) {
      registeredSerialNumbers = new Set(
        serialNumbers.map((s) => String(s).trim().toLowerCase()).filter(Boolean)
      );
    }
    if (serialToCustomer && typeof serialToCustomer === 'object') {
      serialToCustomerMap = { ...serialToCustomerMap, ...serialToCustomer };
    }
    res.json({ success: true, count: registeredSerialNumbers.size });
  });

  // ERP client polls for new tickets submitted from the main website
  app.get("/api/public/pending-tickets", (req, res) => {
    res.json({ tickets: pendingTickets });
  });

  // ERP client acknowledges that tickets have been successfully imported
  app.post("/api/public/acknowledge-tickets", (req, res) => {
    const { ticketIds } = req.body;
    if (Array.isArray(ticketIds)) {
      pendingTickets = pendingTickets.filter((t) => !ticketIds.includes(t.id));
    }
    res.json({ success: true, remainingCount: pendingTickets.length });
  });

  // Real or Simulated Verification Email Dispatcher
  // Real or Simulated Verification Email Dispatcher
  app.post("/api/public/send-verification-email", async (req, res) => {
    const { email, name, code, subject } = req.body;
    if (!email || !code) {
      return res.status(400).json({ error: "Email and code are required." });
    }

    let companyName = "Nexus ERP";
    try {
      const company = await getSupabaseKey('company');
      if (company && company.name) {
        companyName = company.name;
      }
    } catch (err) {
      console.warn("Failed to get company name in server.ts:", err);
    }

    const apiKey = process.env.BREVO_API_KEY;
    if (!apiKey) {
      console.log(`[Email Simulator] Verification code for ${email} (${name || 'User'}): ${code}`);
      return res.json({ 
        success: true, 
        simulated: true, 
        message: "No BREVO_API_KEY set. Simulated email logged.",
        code: code 
      });
    }

    try {
      const senderName = process.env.BREVO_SENDER_NAME || companyName;
      const senderEmail = process.env.BREVO_SENDER_EMAIL || "nexuscore.support@gmail.com";

      const currentYear = new Date().getFullYear();
      const subtitle = "WORKSPACE SECURITY VERIFICATION";
      const messageText = "Your secure workspace verification code is listed below. Please enter this code in the ERP interface to proceed with your action:";
      const noticeText = "This is an automated security transmission. If you did not initiate this request, please ignore this message.";
      const finalSubject = subject || `${companyName} - Workspace Verification Code`;

      const htmlContent = `
        <div style="background-color: #0b0f19; padding: 24px 10px; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; min-height: 100%; box-sizing: border-box; text-align: left;">
          <div style="max-width: 560px; margin: 0 auto; background-color: #1e293b; border-radius: 20px; overflow: hidden; box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.3), 0 10px 10px -5px rgba(0, 0, 0, 0.2); border: 1px solid rgba(255, 255, 255, 0.05);">
            
            <!-- Premium Gradient Header -->
            <div style="background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 50%, #db2777 100%); padding: 32px 20px; text-align: center;">
              <h1 style="color: #ffffff; margin: 0; font-size: 28px; font-weight: 800; letter-spacing: -0.03em; text-shadow: 0 4px 6px rgba(0,0,0,0.15); text-transform: uppercase;">${companyName}</h1>
              <div style="display: inline-block; margin-top: 12px; padding: 6px 14px; background: rgba(255, 255, 255, 0.15); border-radius: 30px; border: 1px solid rgba(255, 255, 255, 0.25);">
                <span style="color: #ffffff; font-size: 11px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase;">${subtitle}</span>
              </div>
            </div>
            
            <!-- Content Card -->
            <div style="padding: 30px 20px; background-color: #0f172a;">
              <p style="margin-top: 0; color: #f8fafc; font-size: 17px; line-height: 26px; font-weight: 600;">Hello ${name || 'User'},</p>
              <p style="color: #94a3b8; font-size: 14.5px; line-height: 24px; margin-bottom: 28px;">${messageText}</p>
              
              <!-- OTP Monospace Container -->
              <div style="background: linear-gradient(135deg, #1e1b4b 0%, #1e293b 100%); border-radius: 16px; padding: 20px 12px; text-align: center; margin: 24px 0; border: 1px solid rgba(79, 70, 229, 0.3); box-shadow: 0 4px 12px 0 rgba(79, 70, 229, 0.15);">
                <div style="font-family: 'Courier New', Courier, monospace; font-size: 38px; font-weight: 800; letter-spacing: 10px; color: #818cf8; line-height: 1; margin-left: 10px;">${code}</div>
              </div>
              
              <p style="font-size: 12.5px; color: #64748b; line-height: 20px; margin-top: 24px; border-left: 3px solid #4f46e5; padding-left: 14px;">${noticeText}</p>
              
              <!-- Regards block -->
              <div style="margin-top: 24px; padding-top: 20px; border-top: 1px solid rgba(255,255,255,0.05);">
                <p style="color: #94a3b8; font-size: 14px; margin: 0; line-height: 22px;">Warm regards,</p>
                <p style="color: #818cf8; font-size: 15px; font-weight: 700; margin: 4px 0 0 0; letter-spacing: 0.05em;">Team Nexus ERP</p>
              </div>
            </div>
            
            <!-- Footer -->
            <div style="background-color: #0b0f19; padding: 30px; text-align: center; border-top: 1px solid rgba(255,255,255,0.05);">
              <p style="margin: 0; font-size: 13px; color: #94a3b8; font-weight: 600;">&copy; ${currentYear} ${companyName} Suite</p>
              <p style="margin: 6px 0 0 0; font-size: 11px; color: #475569; letter-spacing: 0.03em;">All rights reserved. Secure Corporate Communication via Nexus Core.</p>
            </div>
          </div>
        </div>
      `;

      const response = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "api-key": apiKey,
          "content-type": "application/json",
          "accept": "application/json"
        },
        body: JSON.stringify({
          sender: {
            name: senderName,
            email: senderEmail
          },
          to: [
            {
              email: email,
              name: name || email
            }
          ],
          subject: finalSubject,
          htmlContent: htmlContent
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error("[Brevo Error Response]", errorText);
        return res.status(502).json({ error: "Brevo transmission failed", details: errorText });
      }

      const result = await response.json();
      return res.json({ success: true, message: "Real email sent via Brevo successfully!", data: result });
    } catch (error: any) {
      console.error("[Brevo Error]", error);
      return res.status(500).json({ error: "Internal server error during email dispatch", details: error.message });
    }
  });

  // ==========================================
  // NOTIFICATION EMAIL DISPATCHER (Welcome, Password Changed, Email Verified)
  // ==========================================
  app.post("/api/public/send-notification-email", async (req, res) => {
    const { email, name, type, role, companyName: reqCompanyName } = req.body;
    if (!email || !type) {
      return res.status(400).json({ error: "Email and type are required." });
    }

    let companyName = reqCompanyName || "Nexus ERP";
    if (!reqCompanyName) {
      try {
        const company = await getSupabaseKey('company');
        if (company && company.name) companyName = company.name;
      } catch (err) { /* fallback */ }
    }

    const apiKey = process.env.BREVO_API_KEY;
    if (!apiKey) {
      console.log(`[Email Simulator] Notification "${type}" for ${email} (${name || 'User'})`);
      return res.json({ success: true, simulated: true, message: `No BREVO_API_KEY set. Simulated ${type} email logged.` });
    }

    try {
      const senderName = process.env.BREVO_SENDER_NAME || companyName;
      const senderEmail = process.env.BREVO_SENDER_EMAIL || "nexuscore.support@gmail.com";
      const currentYear = new Date().getFullYear();
      const userName = name || "User";

      let subject = "";
      let htmlContent = "";

      // ---- TEMPLATE: WELCOME ADMIN ----
      if (type === "welcome-admin") {
        subject = `Welcome to ${companyName} — Your Workspace is Ready!`;
        htmlContent = `
        <div style="background-color: #0b0f19; padding: 24px 10px; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; min-height: 100%; box-sizing: border-box; text-align: left;">
          <div style="max-width: 580px; margin: 0 auto; background-color: #1e293b; border-radius: 20px; overflow: hidden; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.3), 0 10px 10px -5px rgba(0,0,0,0.2); border: 1px solid rgba(255,255,255,0.05);">
            <div style="background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 50%, #db2777 100%); padding: 32px 20px; text-align: center;">
              <div style="display: inline-block; margin-bottom: 14px; padding: 5px 12px; background: rgba(255,255,255,0.15); border-radius: 30px; border: 1px solid rgba(255,255,255,0.25);">
                <span style="color: #ffffff; font-size: 10px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase;">🎉 Welcome Aboard</span>
              </div>
              <h1 style="color: #ffffff; margin: 0; font-size: 28px; font-weight: 800; letter-spacing: -0.03em; text-shadow: 0 4px 6px rgba(0,0,0,0.15); text-transform: uppercase;">${companyName}</h1>
              <p style="color: rgba(255,255,255,0.7); margin: 8px 0 0 0; font-size: 13px; font-weight: 500;">Enterprise Resource Planning Suite</p>
            </div>
            <div style="padding: 30px 20px; background-color: #0f172a;">
              <p style="margin-top: 0; color: #f8fafc; font-size: 18px; line-height: 28px; font-weight: 700;">Hello ${userName},</p>
              <p style="color: #94a3b8; font-size: 14.5px; line-height: 24px; margin-bottom: 24px;">Congratulations! Your <strong style="color: #818cf8;">${companyName}</strong> workspace has been successfully provisioned and your <strong style="color: #22d3ee;">Administrator</strong> account is now active.</p>
              
              <div style="background: rgba(79,70,229,0.08); border-radius: 16px; padding: 20px 16px; margin: 20px 0; border: 1px solid rgba(79,70,229,0.2);">
                <p style="color: #818cf8; font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; margin: 0 0 12px 0;">✨ What's included in your workspace:</p>
                <table style="width: 100%; border-collapse: collapse;">
                  <tr><td style="padding: 8px 0; color: #cbd5e1; font-size: 13.5px; border-bottom: 1px solid rgba(255,255,255,0.04);">📊 Sales & Revenue Dashboard</td></tr>
                  <tr><td style="padding: 8px 0; color: #cbd5e1; font-size: 13.5px; border-bottom: 1px solid rgba(255,255,255,0.04);">👥 Employee & HR Management</td></tr>
                  <tr><td style="padding: 8px 0; color: #cbd5e1; font-size: 13.5px; border-bottom: 1px solid rgba(255,255,255,0.04);">📦 Product & Inventory Control</td></tr>
                  <tr><td style="padding: 8px 0; color: #cbd5e1; font-size: 13.5px; border-bottom: 1px solid rgba(255,255,255,0.04);">🧾 Invoicing & Quotations</td></tr>
                  <tr><td style="padding: 8px 0; color: #cbd5e1; font-size: 13.5px; border-bottom: 1px solid rgba(255,255,255,0.04);">🎫 Service Ticket System</td></tr>
                  <tr><td style="padding: 8px 0; color: #cbd5e1; font-size: 13.5px;">🔒 Role-Based Access Control</td></tr>
                </table>
              </div>
              
              <div style="background: rgba(34,211,238,0.06); border-radius: 12px; padding: 16px; margin: 20px 0; border-left: 3px solid #22d3ee;">
                <p style="color: #22d3ee; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; margin: 0 0 8px 0;">🔐 Security Tip</p>
                <p style="color: #94a3b8; font-size: 12.5px; line-height: 20px; margin: 0;">Keep your admin credentials secure and enable strong passwords for all team members. As an administrator, you have full access to manage users, permissions, and company settings.</p>
              </div>
              
              <div style="margin-top: 24px; padding-top: 20px; border-top: 1px solid rgba(255,255,255,0.05);">
                <p style="color: #94a3b8; font-size: 14px; margin: 0; line-height: 22px;">Warm regards,</p>
                <p style="color: #818cf8; font-size: 15px; font-weight: 700; margin: 4px 0 0 0; letter-spacing: 0.05em;">Team Nexus ERP</p>
              </div>
            </div>
            <div style="background-color: #0b0f19; padding: 30px 20px; text-align: center; border-top: 1px solid rgba(255,255,255,0.05);">
              <p style="margin: 0; font-size: 13px; color: #94a3b8; font-weight: 600;">&copy; ${currentYear} ${companyName} Suite</p>
              <p style="margin: 6px 0 0 0; font-size: 11px; color: #475569; letter-spacing: 0.03em;">All rights reserved. Secure Corporate Communication via Nexus Core.</p>
            </div>
          </div>
        </div>`;
      }

      // ---- TEMPLATE: WELCOME EMPLOYEE ----
      else if (type === "welcome-employee") {
        subject = `Welcome to ${companyName} — Account Activated!`;
        htmlContent = `
        <div style="background-color: #0b0f19; padding: 24px 10px; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; min-height: 100%; box-sizing: border-box; text-align: left;">
          <div style="max-width: 580px; margin: 0 auto; background-color: #1e293b; border-radius: 20px; overflow: hidden; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.3), 0 10px 10px -5px rgba(0,0,0,0.2); border: 1px solid rgba(255,255,255,0.05);">
            <div style="background: linear-gradient(135deg, #059669 0%, #0d9488 50%, #0891b2 100%); padding: 32px 20px; text-align: center;">
              <div style="display: inline-block; margin-bottom: 14px; padding: 5px 12px; background: rgba(255,255,255,0.15); border-radius: 30px; border: 1px solid rgba(255,255,255,0.25);">
                <span style="color: #ffffff; font-size: 10px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase;">🎉 Welcome to the Team</span>
              </div>
              <h1 style="color: #ffffff; margin: 0; font-size: 28px; font-weight: 800; letter-spacing: -0.03em; text-shadow: 0 4px 6px rgba(0,0,0,0.15); text-transform: uppercase;">${companyName}</h1>
            </div>
            <div style="padding: 30px 20px; background-color: #0f172a;">
              <p style="margin-top: 0; color: #f8fafc; font-size: 18px; line-height: 28px; font-weight: 700;">Hello ${userName},</p>
              <p style="color: #94a3b8; font-size: 14.5px; line-height: 24px; margin-bottom: 24px;">Your account at <strong style="color: #34d399;">${companyName}</strong> has been successfully activated! You are now a registered member of the organization${role ? ` as <strong style="color: #22d3ee;">${role}</strong>` : ''}.</p>
              
              <div style="background: rgba(52,211,153,0.08); border-radius: 16px; padding: 20px 16px; margin: 20px 0; border: 1px solid rgba(52,211,153,0.2);">
                <p style="color: #34d399; font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; margin: 0 0 12px 0;">🚀 Getting Started</p>
                <table style="width: 100%; border-collapse: collapse;">
                  <tr><td style="padding: 7px 0; color: #cbd5e1; font-size: 13px; border-bottom: 1px solid rgba(255,255,255,0.04);">✅ Sign in with your registered email and password</td></tr>
                  <tr><td style="padding: 7px 0; color: #cbd5e1; font-size: 13px; border-bottom: 1px solid rgba(255,255,255,0.04);">✅ Explore your personalized dashboard</td></tr>
                  <tr><td style="padding: 7px 0; color: #cbd5e1; font-size: 13px; border-bottom: 1px solid rgba(255,255,255,0.04);">✅ Access modules assigned to your role</td></tr>
                  <tr><td style="padding: 7px 0; color: #cbd5e1; font-size: 13px;">✅ Contact your admin for additional permissions</td></tr>
                </table>
              </div>
              
              <div style="background: rgba(34,211,238,0.06); border-radius: 12px; padding: 16px; margin: 20px 0; border-left: 3px solid #22d3ee;">
                <p style="color: #22d3ee; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; margin: 0 0 8px 0;">🔐 Security Reminder</p>
                <p style="color: #94a3b8; font-size: 12.5px; line-height: 20px; margin: 0;">Never share your login credentials with anyone. If you suspect unauthorized access, change your password immediately and contact your administrator.</p>
              </div>
              
              <div style="margin-top: 24px; padding-top: 20px; border-top: 1px solid rgba(255,255,255,0.05);">
                <p style="color: #94a3b8; font-size: 14px; margin: 0; line-height: 22px;">Warm regards,</p>
                <p style="color: #34d399; font-size: 15px; font-weight: 700; margin: 4px 0 0 0; letter-spacing: 0.05em;">Team Nexus ERP</p>
              </div>
            </div>
            <div style="background-color: #0b0f19; padding: 30px 20px; text-align: center; border-top: 1px solid rgba(255,255,255,0.05);">
              <p style="margin: 0; font-size: 13px; color: #94a3b8; font-weight: 600;">&copy; ${currentYear} ${companyName} Suite</p>
              <p style="margin: 6px 0 0 0; font-size: 11px; color: #475569; letter-spacing: 0.03em;">All rights reserved. Secure Corporate Communication via Nexus Core.</p>
            </div>
          </div>
        </div>`;
      }

      // ---- TEMPLATE: PASSWORD CHANGED ----
      else if (type === "password-changed") {
        subject = `${companyName} — Password Changed Successfully`;
        htmlContent = `
        <div style="background-color: #0b0f19; padding: 24px 10px; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; min-height: 100%; box-sizing: border-box; text-align: left;">
          <div style="max-width: 560px; margin: 0 auto; background-color: #1e293b; border-radius: 20px; overflow: hidden; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.3), 0 10px 10px -5px rgba(0,0,0,0.2); border: 1px solid rgba(255,255,255,0.05);">
            <div style="background: linear-gradient(135deg, #f59e0b 0%, #ef4444 50%, #dc2626 100%); padding: 32px 20px; text-align: center;">
              <div style="display: inline-block; margin-bottom: 12px; padding: 5px 12px; background: rgba(255,255,255,0.15); border-radius: 30px; border: 1px solid rgba(255,255,255,0.25);">
                <span style="color: #ffffff; font-size: 10px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase;">🔑 Security Alert</span>
              </div>
              <h1 style="color: #ffffff; margin: 0; font-size: 26px; font-weight: 800; letter-spacing: -0.03em; text-shadow: 0 4px 6px rgba(0,0,0,0.15); text-transform: uppercase;">${companyName}</h1>
            </div>
            <div style="padding: 30px 20px; background-color: #0f172a;">
              <p style="margin-top: 0; color: #f8fafc; font-size: 17px; line-height: 26px; font-weight: 600;">Hello ${userName},</p>
              <p style="color: #94a3b8; font-size: 14.5px; line-height: 24px; margin-bottom: 24px;">Your password for <strong style="color: #fbbf24;">${companyName}</strong> has been <strong style="color: #34d399;">successfully changed</strong>.</p>
              
              <div style="background: rgba(52,211,153,0.08); border-radius: 14px; padding: 20px 16px; margin: 20px 0; border: 1px solid rgba(52,211,153,0.2); text-align: center;">
                <div style="font-size: 32px; margin-bottom: 8px;">✅</div>
                <p style="color: #34d399; font-size: 16px; font-weight: 700; margin: 0;">Password Updated Successfully</p>
                <p style="color: #64748b; font-size: 12px; margin: 6px 0 0 0;">Changed on: ${new Date().toLocaleString('en-US', { dateStyle: 'full', timeStyle: 'short' })}</p>
              </div>
              
              <div style="background: rgba(239,68,68,0.06); border-radius: 12px; padding: 16px; margin: 20px 0; border-left: 3px solid #ef4444;">
                <p style="color: #f87171; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; margin: 0 0 10px 0;">⚠️ Security Awareness</p>
                <table style="width: 100%; border-collapse: collapse;">
                  <tr><td style="padding: 5px 0; color: #94a3b8; font-size: 12.5px; line-height: 18px;">• If you did <strong style="color: #fca5a5;">NOT</strong> make this change, contact your administrator immediately.</td></tr>
                  <tr><td style="padding: 5px 0; color: #94a3b8; font-size: 12.5px; line-height: 18px;">• Never share your password or reuse passwords across different platforms.</td></tr>
                  <tr><td style="padding: 5px 0; color: #94a3b8; font-size: 12.5px; line-height: 18px;">• Use a strong, unique password with a mix of letters, numbers, and symbols.</td></tr>
                  <tr><td style="padding: 5px 0; color: #94a3b8; font-size: 12.5px; line-height: 18px;">• Be cautious of phishing emails asking for your credentials.</td></tr>
                </table>
              </div>
              
              <div style="margin-top: 24px; padding-top: 20px; border-top: 1px solid rgba(255,255,255,0.05);">
                <p style="color: #94a3b8; font-size: 14px; margin: 0; line-height: 22px;">Warm regards,</p>
                <p style="color: #818cf8; font-size: 15px; font-weight: 700; margin: 4px 0 0 0; letter-spacing: 0.05em;">Team Nexus ERP</p>
              </div>
            </div>
            <div style="background-color: #0b0f19; padding: 30px 20px; text-align: center; border-top: 1px solid rgba(255,255,255,0.05);">
              <p style="margin: 0; font-size: 13px; color: #94a3b8; font-weight: 600;">&copy; ${currentYear} ${companyName} Suite</p>
              <p style="margin: 6px 0 0 0; font-size: 11px; color: #475569; letter-spacing: 0.03em;">All rights reserved. Secure Corporate Communication via Nexus Core.</p>
            </div>
          </div>
        </div>`;
      }

      // ---- TEMPLATE: EMAIL VERIFIED ----
      else if (type === "email-verified") {
        subject = `${companyName} — Email Successfully Verified ✓`;
        htmlContent = `
        <div style="background-color: #0b0f19; padding: 24px 10px; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; min-height: 100%; box-sizing: border-box; text-align: left;">
          <div style="max-width: 560px; margin: 0 auto; background-color: #1e293b; border-radius: 20px; overflow: hidden; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.3), 0 10px 10px -5px rgba(0,0,0,0.2); border: 1px solid rgba(255,255,255,0.05);">
            <div style="background: linear-gradient(135deg, #059669 0%, #10b981 50%, #34d399 100%); padding: 32px 20px; text-align: center;">
              <div style="display: inline-block; margin-bottom: 12px; padding: 5px 12px; background: rgba(255,255,255,0.15); border-radius: 30px; border: 1px solid rgba(255,255,255,0.25);">
                <span style="color: #ffffff; font-size: 10px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase;">✓ Verified</span>
              </div>
              <h1 style="color: #ffffff; margin: 0; font-size: 26px; font-weight: 800; letter-spacing: -0.03em; text-shadow: 0 4px 6px rgba(0,0,0,0.15); text-transform: uppercase;">${companyName}</h1>
            </div>
            <div style="padding: 30px 20px; background-color: #0f172a;">
              <p style="margin-top: 0; color: #f8fafc; font-size: 17px; line-height: 26px; font-weight: 600;">Hello ${userName},</p>
              <p style="color: #94a3b8; font-size: 14.5px; line-height: 24px; margin-bottom: 24px;">Your email address <strong style="color: #34d399;">${email}</strong> has been successfully verified for your <strong style="color: #818cf8;">${companyName}</strong> workspace account.</p>
              
              <div style="background: rgba(52,211,153,0.08); border-radius: 14px; padding: 20px 16px; margin: 20px 0; border: 1px solid rgba(52,211,153,0.2); text-align: center;">
                <div style="font-size: 38px; margin-bottom: 10px;">🛡️</div>
                <p style="color: #34d399; font-size: 17px; font-weight: 700; margin: 0;">Email Verification Complete</p>
                <p style="color: #64748b; font-size: 12px; margin: 8px 0 0 0;">Your identity has been confirmed and your account is now fully active.</p>
              </div>
              
              <div style="background: rgba(34,211,238,0.06); border-radius: 12px; padding: 16px; margin: 20px 0; border-left: 3px solid #22d3ee;">
                <p style="color: #22d3ee; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; margin: 0 0 8px 0;">💡 What's Next?</p>
                <p style="color: #94a3b8; font-size: 12.5px; line-height: 20px; margin: 0;">You can now proceed with the account setup process. If you're a new admin, you'll configure your company settings next. If you're joining as an employee, your request will be sent to the administrator for approval.</p>
              </div>
              
              <div style="margin-top: 24px; padding-top: 20px; border-top: 1px solid rgba(255,255,255,0.05);">
                <p style="color: #94a3b8; font-size: 14px; margin: 0; line-height: 22px;">Warm regards,</p>
                <p style="color: #34d399; font-size: 15px; font-weight: 700; margin: 4px 0 0 0; letter-spacing: 0.05em;">Team Nexus ERP</p>
              </div>
            </div>
            <div style="background-color: #0b0f19; padding: 30px 20px; text-align: center; border-top: 1px solid rgba(255,255,255,0.05);">
              <p style="margin: 0; font-size: 13px; color: #94a3b8; font-weight: 600;">&copy; ${currentYear} ${companyName} Suite</p>
              <p style="margin: 6px 0 0 0; font-size: 11px; color: #475569; letter-spacing: 0.03em;">All rights reserved. Secure Corporate Communication via Nexus Core.</p>
            </div>
          </div>
        </div>`;
      }

      else {
        return res.status(400).json({ error: `Unknown email type: ${type}` });
      }

      // Send via Brevo
      const response = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "api-key": apiKey,
          "content-type": "application/json",
          "accept": "application/json"
        },
        body: JSON.stringify({
          sender: { name: senderName, email: senderEmail },
          to: [{ email: email, name: userName }],
          subject: subject,
          htmlContent: htmlContent
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error("[Brevo Notification Error]", errorText);
        return res.status(502).json({ error: "Brevo notification failed", details: errorText });
      }

      const result = await response.json();
      return res.json({ success: true, message: `${type} email sent successfully!`, data: result });
    } catch (error: any) {
      console.error("[Brevo Notification Error]", error);
      return res.status(500).json({ error: "Internal server error during notification dispatch", details: error.message });
    }
  });

  // ==========================================
  // PUBLIC API ENDPOINTS FOR EXTERNAL WEBSITE
  // ==========================================

  // Helper to extract active registered sold serial numbers and customer maps dynamically
  async function getActiveSerialsAndCustomers(): Promise<{ serials: Set<string>; serialMap: Record<string, any> }> {
    let activeRegisteredSerialNumbers = new Set(registeredSerialNumbers);
    let activeSerialToCustomerMap: Record<string, any> = { ...serialToCustomerMap };

    if (FIREBASE_PROJECT_ID) {
      try {
        const cloudProducts = await getSupabaseKey("products");
        const cloudCustomers = await getSupabaseKey("customers");
        const cloudInvoices = await getSupabaseKey("invoices");

        if (Array.isArray(cloudProducts) && Array.isArray(cloudCustomers)) {
          const tempSerials = new Set<string>();
          const tempMap: Record<string, any[]> = {};

          const addToMap = (key: string, info: any) => {
            if (!key || !info) return;
            const cleanKey = key.trim().toLowerCase();
            if (!tempMap[cleanKey]) {
              tempMap[cleanKey] = [];
            }
            const isDuplicate = tempMap[cleanKey].some((existing: any) => 
              existing.name === info.name && 
              existing.category === info.category && 
              existing.productName === info.productName
            );
            if (!isDuplicate) {
              tempMap[cleanKey].push(info);
            }
          };

          // 1. Process serialized products
          cloudProducts.forEach((p: any) => {
            const isBattery = p.category && p.category.toLowerCase().includes('battery');
            if (p.isSerialized && p.serialNumbers) {
              p.serialNumbers.forEach((unit: any) => {
                if (unit.status === 'Sold') {
                  const cust = unit.customerId ? cloudCustomers.find((c: any) => c.id === unit.customerId) : undefined;
                  const custInfo = cust ? {
                    name: cust.name,
                    phone: cust.phone,
                    address: cust.address || '',
                    email: cust.email || '',
                    category: p.category,
                    productName: p.name,
                    invoiceDate: '',
                    invoiceNumber: ''
                  } : null;

                  if (unit.serialNumber) {
                    const sTrim = unit.serialNumber.trim().toLowerCase();
                    tempSerials.add(sTrim);
                    if (custInfo) addToMap(sTrim, custInfo);
                  }
                  if (unit.mfgNumber) {
                    const mTrim = unit.mfgNumber.trim().toLowerCase();
                    tempSerials.add(mTrim);
                    if (custInfo) addToMap(mTrim, custInfo);
                  }
                  if (unit.id) {
                    const bTrim = unit.id.trim().toLowerCase();
                    tempSerials.add(bTrim);
                    if (custInfo) addToMap(bTrim, custInfo);
                  }
                }
              });
            } else if (isBattery && p.batteryDate) {
              const bTrim = p.batteryDate.trim().toLowerCase();
              const isSoldInInvoice = Array.isArray(cloudInvoices) && cloudInvoices.some((inv: any) => 
                inv.items?.some((item: any) => 
                  item.description?.toLowerCase().includes(p.name.toLowerCase()) || 
                  item.description?.toLowerCase().includes(p.sku.toLowerCase())
                )
              );
              if (isSoldInInvoice) {
                tempSerials.add(bTrim);
                const soldUnit = p.serialNumbers?.find((u: any) => u.status === 'Sold');
                const cust = soldUnit?.customerId ? cloudCustomers.find((c: any) => c.id === soldUnit.customerId) : undefined;
                if (cust) {
                  addToMap(bTrim, {
                    name: cust.name,
                    phone: cust.phone,
                    address: cust.address || '',
                    email: cust.email || '',
                    category: p.category,
                    productName: p.name,
                    invoiceDate: '',
                    invoiceNumber: ''
                  });
                }
              }
            }
          });

          // 2. Scan all invoices to catch any sold serial numbers (critical for sales-lag recovery)
          if (Array.isArray(cloudInvoices)) {
            cloudInvoices.forEach((inv: any) => {
              const cust = cloudCustomers.find((c: any) => c.id === inv.customerId);
              if (cust && Array.isArray(inv.items)) {
                inv.items.forEach((item: any) => {
                  const prod = cloudProducts.find((p: any) => p.id === item.productId || p.name === item.description);
                  const prodName = prod ? prod.name : (item.description || "Product");
                  const prodCategory = prod ? prod.category : "Equipment";

                  const custInfo = {
                    name: cust.name,
                    phone: cust.phone,
                    address: cust.address || '',
                    email: cust.email || '',
                    category: prodCategory,
                    productName: prodName,
                    invoiceDate: inv.date || '',
                    invoiceNumber: inv.invoiceNumber || ''
                  };

                  if (Array.isArray(item.soldSerials)) {
                    item.soldSerials.forEach((s: any) => {
                      if (s) {
                        const sTrim = String(s).trim().toLowerCase();
                        tempSerials.add(sTrim);
                        addToMap(sTrim, custInfo);
                      }
                    });
                  }

                  // Also match if any of the products' serial numbers are listed in item.soldSerials
                  if (prod && prod.serialNumbers) {
                    prod.serialNumbers.forEach((unit: any) => {
                      const sMatch = unit.serialNumber && item.soldSerials?.some((s: any) => s && String(s).trim().toLowerCase() === unit.serialNumber.trim().toLowerCase());
                      const mMatch = unit.mfgNumber && item.soldSerials?.some((s: any) => s && String(s).trim().toLowerCase() === unit.mfgNumber.trim().toLowerCase());
                      const bMatch = unit.id && item.soldSerials?.some((s: any) => s && String(s).trim().toLowerCase() === unit.id.trim().toLowerCase());

                      if (sMatch || mMatch || bMatch) {
                        if (unit.serialNumber) {
                          const sTrim = unit.serialNumber.trim().toLowerCase();
                          tempSerials.add(sTrim);
                          addToMap(sTrim, custInfo);
                        }
                        if (unit.mfgNumber) {
                          const mTrim = unit.mfgNumber.trim().toLowerCase();
                          tempSerials.add(mTrim);
                          addToMap(mTrim, custInfo);
                        }
                        if (unit.id) {
                          const bTrim = unit.id.trim().toLowerCase();
                          tempSerials.add(bTrim);
                          addToMap(bTrim, custInfo);
                        }
                      }
                    });
                  }
                });
              }
            });
          }

          activeRegisteredSerialNumbers = tempSerials;
          activeSerialToCustomerMap = tempMap;
        }
      } catch (e) {
        console.warn("[Firebase Server] Failed to extract products from cloud database. Falling back to local memory.", e);
      }
    }

    return {
      serials: activeRegisteredSerialNumbers,
      serialMap: activeSerialToCustomerMap
    };
  }

function isServerCategoryMatch(selected: string, actual: string): boolean {
  if (!selected || !actual) return false;
  const sel = selected.toLowerCase().trim();
  const act = actual.toLowerCase().trim();
  
  if (sel === act) return true;
  if (sel.includes("battery") && act.includes("battery")) return true;
  
  if (sel.includes("stabilizer") && act.includes("stabilizer")) {
    if (sel.includes("three phase") && !act.includes("three phase")) return false;
    if (sel.includes("single phase") && !act.includes("single phase")) return false;
    if (sel.includes("ac stabilizer") && !act.includes("ac stabilizer") && !act.includes("single phase")) return false;
    if (sel.includes("mainline stabilizer") && !act.includes("mainline stabilizer")) return false;
    if (sel.includes("rm series") && !act.includes("rm series")) return false;
    return true;
  }
  
  return sel.includes(act) || act.includes(sel);
}

  // Endpoint to verify a serial number in real-time
  app.get("/api/public/verify-serial-number", async (req, res) => {
    const serialNumber = String(req.query.serialNumber || "").trim().toLowerCase();
    const categoryQuery = String(req.query.category || "").trim().toLowerCase();
    if (!serialNumber) {
      return res.status(400).json({ valid: false, error: "Serial number is required." });
    }

    const { serials, serialMap } = await getActiveSerialsAndCustomers();

    let isValid = serials.has(serialNumber);
    let customerInfo = null;
    let mismatchError = false;
    let matchedButMismatchMsg = "";

    if (isValid && serialMap[serialNumber]) {
      const matches = serialMap[serialNumber];
      const matchesArr = Array.isArray(matches) ? matches : [matches];
      
      if (categoryQuery) {
        customerInfo = matchesArr.find((info: any) => {
          return isServerCategoryMatch(categoryQuery, info.category || "");
        });

        if (!customerInfo) {
          isValid = false;
          mismatchError = true;
          const foundCats = Array.from(new Set(matchesArr.map((m: any) => m.category || "Other")));
          matchedButMismatchMsg = `The entered Serial / Manufacturing Number does not match the selected Product Category (${categoryQuery}). It belongs to "${foundCats.join(", ")}". Please select the correct Product Category.`;
        }
      } else {
        customerInfo = matchesArr[0] || null;
      }
    }

    res.json({
      valid: isValid,
      customerInfo,
      message: isValid 
        ? "Serial number verified successfully in Sales database." 
        : (mismatchError && matchedButMismatchMsg 
            ? matchedButMismatchMsg 
            : "Invalid Serial Number / MFG NO / Battery Month-Year Index. This unit is still in stock (Available) or has not been registered as SOLD in our ERP Sales database.")
    });
  });

  // Endpoint to submit a complaint ticket from the official website
  app.post("/api/public/submit-ticket", async (req, res) => {
    const { serialNumber, name, phone, address, photos, subject, description, productCategory } = req.body;

    if (!serialNumber || !name || !phone) {
      return res.status(400).json({ 
        error: "Missing required fields. Serial number, customer name, and phone number are required." 
      });
    }

    const cleanSerial = String(serialNumber).trim().toLowerCase();

    // Verify serial numbers from local or cloud source
    const { serials, serialMap } = await getActiveSerialsAndCustomers();

    if (!serials.has(cleanSerial)) {
      return res.status(400).json({
        error: "Invalid Serial Number / MFG NO / Battery Month-Year Index. This unit is either still in stock (Available) or has not been sold yet in our ERP Sales database!"
      });
    }

    if (productCategory && serialMap[cleanSerial]) {
      const matches = serialMap[cleanSerial];
      const matchesArr = Array.isArray(matches) ? matches : [matches];
      const hasCategoryMatch = matchesArr.some((info: any) => {
        return isServerCategoryMatch(productCategory, info.category || "");
      });

      if (!hasCategoryMatch) {
        const foundCats = Array.from(new Set(matchesArr.map((m: any) => m.category || "Other")));
        return res.status(400).json({
          error: `The entered Serial / Manufacturing Number does not match the selected Product Category (${productCategory}). It belongs to "${foundCats.join(", ")}". Please select the correct Product Category.`
        });
      }
    }

    // Accept photo or photos array
    let photoList: string[] = [];
    if (Array.isArray(photos)) {
      photoList = photos;
    } else if (req.body.photoUrl) {
      photoList = [req.body.photoUrl];
    }

    const newTicket: PendingTicket = {
      id: "ext-" + Math.random().toString(36).substring(2, 11),
      serialNumber: String(serialNumber).trim(),
      customerName: String(name).trim(),
      customerPhone: String(phone).trim(),
      customerAddress: String(address || "").trim(),
      productPhotos: photoList,
      subject: String(subject || `Complaint for Serial Number ${serialNumber}`).trim(),
      description: String(description || "").trim(),
      timestamp: new Date().toISOString(),
      productCategory: productCategory ? String(productCategory).trim() : undefined
    };

    pendingTickets.push(newTicket);

    // Sync directly to Firebase cloud if active
    if (FIREBASE_PROJECT_ID) {
      try {
        const cloudTickets = await getSupabaseKey("tickets") || [];
        const cloudCustomers = await getSupabaseKey("customers") || [];

        // Check/create customer in cloud DB
        let existingCust = cloudCustomers.find((c: any) => 
          c.phone.replace(/\D/g, '') === String(newTicket.customerPhone).replace(/\D/g, '') &&
          c.name.trim().toLowerCase() === String(newTicket.customerName).trim().toLowerCase()
        );

        let targetCustId = '';
        if (!existingCust) {
          targetCustId = `cust-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
          const newCust = {
            id: targetCustId,
            name: newTicket.customerName,
            company: newTicket.customerName,
            email: `${newTicket.customerName.toLowerCase().replace(/\s+/g, '')}@example.com`,
            phone: newTicket.customerPhone,
            address: newTicket.customerAddress || "Address provided via main website",
            balance: 0,
            status: 'Active'
          };
          cloudCustomers.push(newCust);
          await setSupabaseKey("customers", cloudCustomers);
        } else {
          targetCustId = existingCust.id;
        }

        const tNo = `SRV-2026-${900 + cloudTickets.length + 1}`;
        const newSrvTicket = {
          id: newTicket.id,
          ticketNo: tNo,
          customerId: targetCustId || `cust-temp`,
          type: 'Repair',
          subject: newTicket.subject || `Complaint: S/N ${newTicket.serialNumber}`,
          status: 'Open',
          priority: 'High',
          technicianId: '', // Unassigned
          scheduledDate: new Date().toISOString().substring(0, 10),
          warrantyStatus: 'Active',
          amcStatus: 'None',
          serialNumber: newTicket.serialNumber,
          productCategory: newTicket.productCategory,
          visitReport: {
            date: new Date().toISOString().substring(0, 10),
            workDone: newTicket.description || `Customer reported issue with serial number ${newTicket.serialNumber}. Address: ${newTicket.customerAddress}`,
            photoUrl: newTicket.productPhotos && newTicket.productPhotos.length > 0 ? newTicket.productPhotos[0] : undefined,
            customerName: newTicket.customerName
          }
        };

        cloudTickets.push(newSrvTicket);
        await setSupabaseKey("tickets", cloudTickets);
        console.log(`[Firebase Server] Successfully saved new ticket ${tNo} to cloud database.`);
      } catch (err) {
        console.error("[Firebase Server] Failed to sync new ticket to cloud:", err);
      }
    }

    res.json({
      success: true,
      ticketId: newTicket.id,
      message: "Complaint ticket registered successfully in the ERP system."
    });
  });


  // ==========================================
  // VITE DEVELOPMENT / PRODUCTION MIDDLEWARES
  // ==========================================
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[ERP Backend] Full-stack server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start full-stack server:", err);
});
