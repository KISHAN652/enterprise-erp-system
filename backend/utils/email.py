import httpx
from config import settings
import logging
import datetime
import json

logger = logging.getLogger(__name__)

def get_company_name_from_db() -> str:
    from database import SessionLocal
    from models.store import KeyValueStore
    db = SessionLocal()
    try:
        row = db.query(KeyValueStore).filter(KeyValueStore.key == "company").first()
        if row and row.value:
            company_val = row.value if isinstance(row.value, dict) else json.loads(row.value)
            return company_val.get("name", "Nexus ERP")
    except Exception:
        pass
    finally:
        db.close()
    return "Nexus ERP"

def get_premium_html_template(company_name: str, subtitle: str, username: str, message_text: str, code: str, notice_text: str) -> str:
    current_year = datetime.datetime.now().year
    return f"""
    <div style="background-color: #0b0f19; padding: 24px 10px; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; min-height: 100%; box-sizing: border-box; text-align: left;">
      <div style="max-width: 560px; margin: 0 auto; background-color: #1e293b; border-radius: 20px; overflow: hidden; box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.3), 0 10px 10px -5px rgba(0, 0, 0, 0.2); border: 1px solid rgba(255, 255, 255, 0.05);">
        
        <!-- Premium Gradient Header -->
        <div style="background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 50%, #db2777 100%); padding: 32px 20px; text-align: center;">
          <h1 style="color: #ffffff; margin: 0; font-size: 28px; font-weight: 800; letter-spacing: -0.03em; text-shadow: 0 4px 6px rgba(0,0,0,0.15); text-transform: uppercase;">{company_name}</h1>
          <div style="display: inline-block; margin-top: 12px; padding: 6px 14px; background: rgba(255, 255, 255, 0.15); border-radius: 30px; border: 1px solid rgba(255, 255, 255, 0.25);">
            <span style="color: #ffffff; font-size: 11px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase;">{subtitle}</span>
          </div>
        </div>
        
        <!-- Content Card -->
        <div style="padding: 30px 20px; background-color: #0f172a;">
          <p style="margin-top: 0; color: #f8fafc; font-size: 17px; line-height: 26px; font-weight: 600;">Hello {username or 'User'},</p>
          <p style="color: #94a3b8; font-size: 14.5px; line-height: 24px; margin-bottom: 28px;">{message_text}</p>
          
          <!-- OTP Monospace Container -->
          <div style="background: linear-gradient(135deg, #1e1b4b 0%, #1e293b 100%); border-radius: 16px; padding: 20px 12px; text-align: center; margin: 24px 0; border: 1px solid rgba(79, 70, 229, 0.3); box-shadow: 0 4px 12px 0 rgba(79, 70, 229, 0.15);">
            <div style="font-family: 'Courier New', Courier, monospace; font-size: 38px; font-weight: 800; letter-spacing: 10px; color: #818cf8; line-height: 1; margin-left: 10px;">{code}</div>
          </div>
          
          <p style="font-size: 12.5px; color: #64748b; line-height: 20px; margin-top: 24px; border-left: 3px solid #4f46e5; padding-left: 14px;">{notice_text}</p>
          
          <!-- Regards block -->
          <div style="margin-top: 24px; padding-top: 20px; border-top: 1px solid rgba(255,255,255,0.05);">
            <p style="color: #94a3b8; font-size: 14px; margin: 0; line-height: 22px;">Warm regards,</p>
            <p style="color: #818cf8; font-size: 15px; font-weight: 700; margin: 4px 0 0 0; letter-spacing: 0.05em;">Team Nexus ERP</p>
          </div>
        </div>
        
        <!-- Footer -->
        <div style="background-color: #0b0f19; padding: 30px 20px; text-align: center; border-top: 1px solid rgba(255,255,255,0.05);">
          <p style="margin: 0; font-size: 13px; color: #94a3b8; font-weight: 600;">&copy; {current_year} {company_name} Suite</p>
          <p style="margin: 6px 0 0 0; font-size: 11px; color: #475569; letter-spacing: 0.03em;">All rights reserved. Secure Corporate Communication via Nexus Core.</p>
        </div>
      </div>
    </div>
    """

async def send_brevo_email(to_email: str, subject: str, html_content: str) -> bool:
    if not settings.BREVO_API_KEY:
        logger.warning(f"[Brevo Email] API key is missing. Simulation: Email to {to_email} with subject '{subject}' not sent.")
        print(f"[Brevo Email SIMULATED] to: {to_email}, subject: {subject}")
        return True

    url = "https://api.brevo.com/v3/smtp/email"
    headers = {
        "api-key": settings.BREVO_API_KEY,
        "content-type": "application/json",
        "accept": "application/json"
    }
    
    payload = {
        "sender": {
            "name": settings.BREVO_SENDER_NAME,
            "email": settings.BREVO_SENDER_EMAIL
        },
        "to": [{"email": to_email}],
        "subject": subject,
        "htmlContent": html_content
    }

    try:
        async with httpx.AsyncClient() as client:
            res = await client.post(url, headers=headers, json=payload, timeout=10.0)
            if res.status_code in [200, 201, 202]:
                logger.info(f"[Brevo Email] Email sent successfully to {to_email}.")
                return True
            else:
                logger.error(f"[Brevo Email] Failed to send email to {to_email}: {res.status_code} - {res.text}")
                return False
    except Exception as e:
        logger.exception(f"[Brevo Email] Exception sending email to {to_email}: {e}")
        return False

async def send_otp_email(to_email: str, username: str, otp: str) -> bool:
    company_name = get_company_name_from_db()
    subject = f"{company_name} - Authentication One-Time Password (OTP)"
    
    subtitle = "SECURITY VERIFICATION CODE"
    message_text = "Your security verification One-Time Password (OTP) code is listed below. Please enter this code on the verification screen to proceed:"
    notice_text = "This code is valid for 10 minutes. For security reasons, please do not share this verification code with anyone."
    
    html_content = get_premium_html_template(
        company_name=company_name,
        subtitle=subtitle,
        username=username,
        message_text=message_text,
        code=otp,
        notice_text=notice_text
    )
    return await send_brevo_email(to_email, subject, html_content)

def get_premium_welcome_admin_template(company_name: str, username: str) -> str:
    current_year = datetime.datetime.now().year
    return f"""
    <div style="background-color: #0b0f19; padding: 24px 10px; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; min-height: 100%; box-sizing: border-box; text-align: left;">
      <div style="max-width: 580px; margin: 0 auto; background-color: #1e293b; border-radius: 20px; overflow: hidden; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.3), 0 10px 10px -5px rgba(0,0,0,0.2); border: 1px solid rgba(255,255,255,0.05);">
        <div style="background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 50%, #db2777 100%); padding: 32px 20px; text-align: center;">
          <div style="display: inline-block; margin-bottom: 14px; padding: 5px 12px; background: rgba(255,255,255,0.15); border-radius: 30px; border: 1px solid rgba(255,255,255,0.25);">
            <span style="color: #ffffff; font-size: 10px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase;">🎉 Welcome Aboard</span>
          </div>
          <h1 style="color: #ffffff; margin: 0; font-size: 28px; font-weight: 800; letter-spacing: -0.03em; text-shadow: 0 4px 6px rgba(0,0,0,0.15); text-transform: uppercase;">{company_name}</h1>
          <p style="color: rgba(255,255,255,0.7); margin: 8px 0 0 0; font-size: 13px; font-weight: 500;">Enterprise Resource Planning Suite</p>
        </div>
        <div style="padding: 30px 20px; background-color: #0f172a;">
          <p style="margin-top: 0; color: #f8fafc; font-size: 18px; line-height: 28px; font-weight: 700;">Hello {username},</p>
          <p style="color: #94a3b8; font-size: 14.5px; line-height: 24px; margin-bottom: 24px;">Congratulations! Your <strong style="color: #818cf8;">{company_name}</strong> workspace has been successfully provisioned and your <strong style="color: #22d3ee;">Administrator</strong> account is now active.</p>
          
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
          <p style="margin: 0; font-size: 13px; color: #94a3b8; font-weight: 600;">&copy; {current_year} {company_name} Suite</p>
          <p style="margin: 6px 0 0 0; font-size: 11px; color: #475569; letter-spacing: 0.03em;">All rights reserved. Secure Corporate Communication via Nexus Core.</p>
        </div>
      </div>
    </div>
    """

def get_premium_welcome_employee_template(company_name: str, username: str, role: str = "") -> str:
    current_year = datetime.datetime.now().year
    role_str = f" as <strong style='color: #22d3ee;'>{role}</strong>" if role else ""
    return f"""
    <div style="background-color: #0b0f19; padding: 24px 10px; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; min-height: 100%; box-sizing: border-box; text-align: left;">
      <div style="max-width: 580px; margin: 0 auto; background-color: #1e293b; border-radius: 20px; overflow: hidden; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.3), 0 10px 10px -5px rgba(0,0,0,0.2); border: 1px solid rgba(255,255,255,0.05);">
        <div style="background: linear-gradient(135deg, #059669 0%, #0d9488 50%, #0891b2 100%); padding: 32px 20px; text-align: center;">
          <div style="display: inline-block; margin-bottom: 14px; padding: 5px 12px; background: rgba(255,255,255,0.15); border-radius: 30px; border: 1px solid rgba(255,255,255,0.25);">
            <span style="color: #ffffff; font-size: 10px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase;">🎉 Welcome to the Team</span>
          </div>
          <h1 style="color: #ffffff; margin: 0; font-size: 28px; font-weight: 800; letter-spacing: -0.03em; text-shadow: 0 4px 6px rgba(0,0,0,0.15); text-transform: uppercase;">{company_name}</h1>
        </div>
        <div style="padding: 30px 20px; background-color: #0f172a;">
          <p style="margin-top: 0; color: #f8fafc; font-size: 18px; line-height: 28px; font-weight: 700;">Hello {username},</p>
          <p style="color: #94a3b8; font-size: 15px; line-height: 25px; margin-bottom: 28px;">Your account at <strong style="color: #34d399;">{company_name}</strong> has been successfully activated! You are now a registered member of the organization{role_str}.</p>
          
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
          <p style="margin: 0; font-size: 13px; color: #94a3b8; font-weight: 600;">&copy; {current_year} {company_name} Suite</p>
          <p style="margin: 6px 0 0 0; font-size: 11px; color: #475569; letter-spacing: 0.03em;">All rights reserved. Secure Corporate Communication via Nexus Core.</p>
        </div>
      </div>
    </div>
    """

def get_premium_password_changed_template(company_name: str, username: str) -> str:
    current_year = datetime.datetime.now().year
    time_str = datetime.datetime.now().strftime("%B %d, %Y at %I:%M %p")
    return f"""
    <div style="background-color: #0b0f19; padding: 24px 10px; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; min-height: 100%; box-sizing: border-box; text-align: left;">
      <div style="max-width: 560px; margin: 0 auto; background-color: #1e293b; border-radius: 20px; overflow: hidden; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.3), 0 10px 10px -5px rgba(0,0,0,0.2); border: 1px solid rgba(255,255,255,0.05);">
        <div style="background: linear-gradient(135deg, #f59e0b 0%, #ef4444 50%, #dc2626 100%); padding: 32px 20px; text-align: center;">
          <div style="display: inline-block; margin-bottom: 12px; padding: 5px 12px; background: rgba(255,255,255,0.15); border-radius: 30px; border: 1px solid rgba(255,255,255,0.25);">
            <span style="color: #ffffff; font-size: 10px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase;">🔑 Security Alert</span>
          </div>
          <h1 style="color: #ffffff; margin: 0; font-size: 26px; font-weight: 800; letter-spacing: -0.03em; text-shadow: 0 4px 6px rgba(0,0,0,0.15); text-transform: uppercase;">{company_name}</h1>
        </div>
        <div style="padding: 30px 20px; background-color: #0f172a;">
          <p style="margin-top: 0; color: #f8fafc; font-size: 17px; line-height: 26px; font-weight: 600;">Hello {username},</p>
          <p style="color: #94a3b8; font-size: 14.5px; line-height: 24px; margin-bottom: 24px;">Your password for <strong style="color: #fbbf24;">{company_name}</strong> has been <strong style="color: #34d399;">successfully changed</strong>.</p>
          
          <div style="background: rgba(52,211,153,0.08); border-radius: 14px; padding: 20px 16px; margin: 20px 0; border: 1px solid rgba(52,211,153,0.2); text-align: center;">
            <div style="font-size: 32px; margin-bottom: 8px;">%#9989;</div>
            <p style="color: #34d399; font-size: 16px; font-weight: 700; margin: 0;">Password Updated Successfully</p>
            <p style="color: #64748b; font-size: 12px; margin: 6px 0 0 0;">Changed on: {time_str}</p>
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
          <p style="margin: 0; font-size: 13px; color: #94a3b8; font-weight: 600;">&copy; {current_year} {company_name} Suite</p>
          <p style="margin: 6px 0 0 0; font-size: 11px; color: #475569; letter-spacing: 0.03em;">All rights reserved. Secure Corporate Communication via Nexus Core.</p>
        </div>
      </div>
    </div>
    """

def get_premium_email_verified_template(company_name: str, username: str, email: str) -> str:
    current_year = datetime.datetime.now().year
    return f"""
    <div style="background-color: #0b0f19; padding: 24px 10px; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; min-height: 100%; box-sizing: border-box; text-align: left;">
      <div style="max-width: 560px; margin: 0 auto; background-color: #1e293b; border-radius: 20px; overflow: hidden; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.3), 0 10px 10px -5px rgba(0,0,0,0.2); border: 1px solid rgba(255,255,255,0.05);">
        <div style="background: linear-gradient(135deg, #059669 0%, #10b981 50%, #34d399 100%); padding: 32px 20px; text-align: center;">
          <div style="display: inline-block; margin-bottom: 12px; padding: 5px 12px; background: rgba(255,255,255,0.15); border-radius: 30px; border: 1px solid rgba(255,255,255,0.25);">
            <span style="color: #ffffff; font-size: 10px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase;">✓ Verified</span>
          </div>
          <h1 style="color: #ffffff; margin: 0; font-size: 26px; font-weight: 800; letter-spacing: -0.03em; text-shadow: 0 4px 6px rgba(0,0,0,0.15); text-transform: uppercase;">{company_name}</h1>
        </div>
        <div style="padding: 30px 20px; background-color: #0f172a;">
          <p style="margin-top: 0; color: #f8fafc; font-size: 17px; line-height: 26px; font-weight: 600;">Hello {username},</p>
          <p style="color: #94a3b8; font-size: 14.5px; line-height: 24px; margin-bottom: 24px;">Your email address <strong style="color: #34d399;">{email}</strong> has been successfully verified for your <strong style="color: #818cf8;">{company_name}</strong> workspace account.</p>
          
          <div style="background: rgba(52,211,153,0.08); border-radius: 14px; padding: 20px 16px; margin: 24px 0; border: 1px solid rgba(52,211,153,0.2); text-align: center;">
            <div style="font-size: 38px; margin-bottom: 10px;">🛡️</div>
            <p style="color: #34d399; font-size: 17px; font-weight: 700; margin: 0;">Email Verification Complete</p>
            <p style="color: #64748b; font-size: 12px; margin: 8px 0 0 0;">Your identity has been confirmed and your account is now fully active.</p>
          </div>
          
          <div style="background: rgba(34,211,238,0.06); border-radius: 12px; padding: 16px; margin: 24px 0; border-left: 3px solid #22d3ee;">
            <p style="color: #22d3ee; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; margin: 0 0 8px 0;">💡 What's Next?</p>
            <p style="color: #94a3b8; font-size: 12.5px; line-height: 20px; margin: 0;">You can now proceed with the account setup process. If you're a new admin, you'll configure your company settings next. If you're joining as an employee, your request will be sent to the administrator for approval.</p>
          </div>
          
          <div style="margin-top: 24px; padding-top: 20px; border-top: 1px solid rgba(255,255,255,0.05);">
            <p style="color: #94a3b8; font-size: 14px; margin: 0; line-height: 22px;">Warm regards,</p>
            <p style="color: #34d399; font-size: 15px; font-weight: 700; margin: 4px 0 0 0; letter-spacing: 0.05em;">Team Nexus ERP</p>
          </div>
        </div>
        <div style="background-color: #0b0f19; padding: 30px 20px; text-align: center; border-top: 1px solid rgba(255,255,255,0.05);">
          <p style="margin: 0; font-size: 13px; color: #94a3b8; font-weight: 600;">&copy; {current_year} {company_name} Suite</p>
          <p style="margin: 6px 0 0 0; font-size: 11px; color: #475569; letter-spacing: 0.03em;">All rights reserved. Secure Corporate Communication via Nexus Core.</p>
        </div>
      </div>
    </div>
    """

async def send_onfield_review_email(to_email: str, customer_name: str, ticket_no: str, product_name: str) -> bool:
    company_name = get_company_name_from_db()
    subject = f"Service Completed successfully - Write a Review for {company_name} (Ticket #{ticket_no})"
    current_year = datetime.datetime.now().year
    review_link = "https://g.page/r/CcJ8CMxRuqFaEAE/review"
    
    html_content = f"""
    <div style="background-color: #080b11; padding: 32px 10px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; min-height: 100%; box-sizing: border-box; text-align: left;">
      <div style="width: 100%; max-width: 640px; margin: 0 auto; background-color: #111622; border-radius: 24px; overflow: hidden; box-shadow: 0 20px 40px -15px rgba(0, 0, 0, 0.6); border: 1px solid rgba(255,255,255,0.06); border-top: 4px solid #6366f1;">
        
        <!-- Premium Gradient Top Header -->
        <div style="background: linear-gradient(135deg, #3b82f6 0%, #6366f1 50%, #8b5cf6 100%); padding: 44px 24px; text-align: center; color: #ffffff; border-bottom: 1px solid rgba(255,255,255,0.05);">
          <div style="display: inline-block; margin-bottom: 16px; padding: 6px 14px; background: rgba(255,255,255,0.12); border-radius: 30px; border: 1px solid rgba(255,255,255,0.2);">
            <span style="font-size: 10px; font-weight: 800; color: #ffffff; letter-spacing: 0.12em; text-transform: uppercase;">&#x2728; On-Field Resolution</span>
          </div>
          <h1 style="margin: 0; font-size: 30px; font-weight: 900; letter-spacing: -0.03em; color: #ffffff; text-transform: uppercase; text-shadow: 0 4px 10px rgba(0,0,0,0.15);">{company_name}</h1>
          <p style="margin: 6px 0 0 0; font-size: 13.5px; color: rgba(255,255,255,0.85); font-weight: 600; letter-spacing: 0.05em;">SERVICE TICKET COMPLETED</p>
        </div>

        <!-- Body Content -->
        <div style="padding: 40px 24px;">
          <p style="margin-top: 0; color: #ffffff; font-size: 18px; line-height: 28px; font-weight: 750;">Dear {customer_name},</p>
          <p style="color: #94a3b8; font-size: 14.5px; line-height: 24px; margin-bottom: 32px;">We are pleased to inform you that our service engineer has successfully resolved the reported issue for your product <strong style="color: #ffffff;">{product_name}</strong> at your location.</p>
          
          <!-- Luxury Incident Summary Card (2-Column Responsive Layout) -->
          <div style="background-color: #1a1f2c; border-radius: 16px; border: 1px solid rgba(255,255,255,0.08); border-left: 4px solid #6366f1; padding: 24px; margin-bottom: 32px; box-shadow: 0 4px 20px rgba(0,0,0,0.2);">
            <table style="width: 100%; border-collapse: collapse;">
              <tr>
                <td style="padding-bottom: 16px; border-bottom: 1px solid rgba(255,255,255,0.06);">
                  <table style="width: 100%; border-collapse: collapse;">
                    <tr>
                      <td style="width: 20px; font-size: 16px; line-height: 1;">&#x1f4cb;</td>
                      <td style="padding-left: 8px; color: #ffffff; font-size: 12px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.1em; line-height: 1;">Incident Summary</td>
                    </tr>
                  </table>
                </td>
              </tr>
              <tr>
                <td style="padding: 16px 0 12px 0; border-bottom: 1px solid rgba(255,255,255,0.04); vertical-align: top;">
                  <span style="display: block; font-size: 9px; text-transform: uppercase; color: #64748b; font-weight: 700; letter-spacing: 0.08em; margin-bottom: 4px;">Ticket Identifier</span>
                  <span style="font-family: monospace; font-size: 14px; font-weight: 700; color: #ffffff; letter-spacing: 0.02em;">#{ticket_no}</span>
                </td>
              </tr>
              <tr>
                <td style="padding: 12px 0; border-bottom: 1px solid rgba(255,255,255,0.04); vertical-align: top;">
                  <span style="display: block; font-size: 9px; text-transform: uppercase; color: #64748b; font-weight: 700; letter-spacing: 0.08em; margin-bottom: 4px;">Equipment Category</span>
                  <span style="font-size: 14px; font-weight: 700; color: #ffffff; line-height: 20px; word-break: break-word;">{product_name}</span>
                </td>
              </tr>
              <tr>
                <td style="padding-top: 16px;">
                  <span style="display: block; font-size: 9px; text-transform: uppercase; color: #64748b; font-weight: 700; letter-spacing: 0.08em; margin-bottom: 8px;">Service Resolution Status</span>
                  <table style="border-collapse: collapse;">
                    <tr>
                      <td style="padding: 5px 14px; background-color: rgba(99, 102, 241, 0.15); border: 1px solid rgba(99, 102, 241, 0.3); border-radius: 30px; font-size: 10px; font-weight: 800; color: #a5b4fc; text-transform: uppercase; letter-spacing: 0.05em; line-height: 1;">
                        On-Field Completed
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>
          </div>

          <p style="color: #94a3b8; font-size: 14.5px; line-height: 24px; margin-bottom: 32px;">We are committed to delivering exceptional support. If you are satisfied with our assistance, we would be incredibly grateful if you could share your feedback on Google.</p>
          
          <!-- Luxury Google Review Box -->
          <div style="background: linear-gradient(135deg, rgba(245,158,11,0.08) 0%, rgba(245,158,11,0.03) 100%); border-radius: 20px; padding: 32px 16px; border: 1px solid rgba(245,158,11,0.25); text-align: center; margin-bottom: 24px;">
            <div style="color: #f59e0b; font-size: 28px; margin-bottom: 12px; letter-spacing: 5px;">&#9733;&#9733;&#9733;&#9733;&#9733;</div>
            <h4 style="color: #fef08a; font-size: 16px; font-weight: 800; margin: 0 0 4px 0; letter-spacing: -0.01em;">Google Review Request</h4>
            <p style="color: #94a3b8; font-size: 13.5px; margin: 0 0 24px 0; line-height: 20px;">Your feedback makes a major difference to our field engineering team.</p>
            <div style="text-align: center;">
              <a href="{review_link}" style="background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); color: #080b11; padding: 12px 24px; font-size: 13px; font-weight: 900; text-decoration: none; border-radius: 12px; display: inline-block; box-shadow: 0 8px 25px rgba(245,158,11,0.35); text-transform: uppercase; letter-spacing: 0.05em; max-width: 100%; box-sizing: border-box; text-align: center;">Write a Review</a>
            </div>
          </div>
          
          <!-- Premium Signature Block -->
          <div style="margin-top: 48px; padding-top: 24px; border-top: 1px solid rgba(255,255,255,0.05);">
            <table style="width: 100%; border-collapse: collapse;">
              <tr>
                <td>
                  <p style="color: #64748b; font-size: 13.5px; margin: 0; line-height: 22px;">Sincerely,</p>
                  <div style="font-family: 'Georgia', serif; font-style: italic; font-size: 22px; font-weight: 700; color: #818cf8; margin: 8px 0; letter-spacing: 0.05em;">Nexus Support</div>
                  <p style="color: #ffffff; font-size: 13px; font-weight: 700; margin: 4px 0 0 0;">Customer Care Operations</p>
                  <p style="color: #64748b; font-size: 11px; margin: 2px 0 0 0; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em;">{company_name}</p>
                </td>
              </tr>
            </table>
          </div>
        </div>

        <!-- Footer -->
        <div style="background-color: #0d111b; padding: 32px 24px; text-align: center; border-top: 1px solid rgba(255,255,255,0.05);">
          <p style="margin: 0; font-size: 12px; color: #64748b; font-weight: 600;">&copy; {current_year} {company_name} Support Suite</p>
          <p style="margin: 6px 0 0 0; font-size: 11px; color: #64748b; font-weight: 500;">Website: <a href="https://microsystem.net.in" style="color: #3b82f6; text-decoration: none; font-weight: 700;">microsystem.net.in</a></p>
        </div>
      </div>
    </div>
    """
    return await send_brevo_email(to_email, subject, html_content)

async def send_inhouse_collection_review_email(to_email: str, customer_name: str, ticket_no: str, product_name: str) -> bool:
    company_name = get_company_name_from_db()
    subject = f"Your Product is Ready for Collection & Write a Review - {company_name} (Ticket #{ticket_no})"
    current_year = datetime.datetime.now().year
    review_link = "https://g.page/r/CcJ8CMxRuqFaEAE/review"
    
    html_content = f"""
    <div style="background-color: #080b11; padding: 32px 10px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; min-height: 100%; box-sizing: border-box; text-align: left;">
      <div style="width: 100%; max-width: 640px; margin: 0 auto; background-color: #111622; border-radius: 24px; overflow: hidden; box-shadow: 0 20px 40px -15px rgba(0, 0, 0, 0.6); border: 1px solid rgba(255,255,255,0.06); border-top: 4px solid #10b981;">
        
        <!-- Premium Gradient Top Header -->
        <div style="background: linear-gradient(135deg, #059669 0%, #10b981 50%, #34d399 100%); padding: 44px 32px; text-align: center; color: #ffffff; border-bottom: 1px solid rgba(255,255,255,0.05);">
          <div style="display: inline-block; margin-bottom: 16px; padding: 6px 14px; background: rgba(255,255,255,0.12); border-radius: 30px; border: 1px solid rgba(255,255,255,0.25);">
            <span style="font-size: 10px; font-weight: 700; color: #ffffff; letter-spacing: 0.12em; text-transform: uppercase;">&#x1f4e6; Ready for Collection</span>
          </div>
          <h1 style="margin: 0; font-size: 30px; font-weight: 900; letter-spacing: -0.03em; color: #ffffff; text-transform: uppercase; text-shadow: 0 4px 10px rgba(0,0,0,0.15);">{company_name}</h1>
          <p style="margin: 6px 0 0 0; font-size: 13px; color: rgba(255,255,255,0.85); font-weight: 500;">In-House Service Ticket #{ticket_no}</p>
        </div>

        <!-- Body Content -->
        <div style="padding: 40px 24px;">
          <p style="margin-top: 0; color: #ffffff; font-size: 18px; line-height: 28px; font-weight: 750;">Dear {customer_name},</p>
          <p style="color: #94a3b8; font-size: 14.5px; line-height: 24px; margin-bottom: 24px;">We are pleased to inform you that the repair service for your product <strong style="color: #ffffff;">{product_name}</strong> has been completed at our service center.</p>
          
          <!-- Collection Alert Box -->
          <div style="background-color: rgba(16,185,129,0.04); border-radius: 14px; padding: 18px 20px; border-left: 4px solid #10b981; border-top: 1px solid rgba(16,185,129,0.08); border-right: 1px solid rgba(16,185,129,0.08); border-bottom: 1px solid rgba(16,185,129,0.08); margin-bottom: 24px;">
            <p style="color: #34d399; font-size: 13px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; margin: 0 0 6px 0;">&#x1f4e2; Collection Notice</p>
            <p style="color: #94a3b8; font-size: 13px; line-height: 20px; margin: 0; font-weight: 500;">Your product is fully repaired and tested. Please visit our office / service center to collect your product at your earliest convenience.</p>
          </div>

          <!-- Luxury Incident Summary Card (Stacked Layout) -->
          <div style="background-color: #1a1f2c; border-radius: 16px; border: 1px solid rgba(255,255,255,0.08); border-left: 4px solid #10b981; padding: 24px; margin-bottom: 32px; box-shadow: 0 4px 20px rgba(0,0,0,0.2);">
            <table style="width: 100%; border-collapse: collapse;">
              <!-- Header Row -->
              <tr>
                <td style="padding-bottom: 16px; border-bottom: 1px solid rgba(255,255,255,0.05);">
                  <table style="width: 100%; border-collapse: collapse;">
                    <tr>
                      <td style="width: 20px; font-size: 16px; line-height: 1;">&#x1f4cb;</td>
                      <td style="padding-left: 8px; color: #10b981; font-size: 12px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.1em; line-height: 1;">Incident Details</td>
                    </tr>
                  </table>
                </td>
              </tr>
              <!-- Ticket ID Row -->
              <tr>
                <td style="padding: 16px 0 12px 0; border-bottom: 1px solid rgba(255,255,255,0.04); vertical-align: top;">
                  <span style="display: block; font-size: 9px; text-transform: uppercase; color: #64748b; font-weight: 700; letter-spacing: 0.08em; margin-bottom: 4px;">Ticket Identifier</span>
                  <span style="font-family: monospace; font-size: 14px; font-weight: 700; color: #ffffff; letter-spacing: 0.02em;">#{ticket_no}</span>
                </td>
              </tr>
              <!-- Product Category Row -->
              <tr>
                <td style="padding: 12px 0; border-bottom: 1px solid rgba(255,255,255,0.04); vertical-align: top;">
                  <span style="display: block; font-size: 9px; text-transform: uppercase; color: #64748b; font-weight: 700; letter-spacing: 0.08em; margin-bottom: 4px;">Equipment Category</span>
                  <span style="font-size: 14px; font-weight: 700; color: #ffffff; line-height: 20px; word-break: break-word;">{product_name}</span>
                </td>
              </tr>
              <!-- Resolution Type Row -->
              <tr>
                <td style="padding-top: 16px;">
                  <span style="display: block; font-size: 9px; text-transform: uppercase; color: #64748b; font-weight: 700; letter-spacing: 0.08em; margin-bottom: 8px;">Service Resolution Status</span>
                  <table style="border-collapse: collapse;">
                    <tr>
                      <td style="padding: 5px 14px; background-color: rgba(16, 185, 129, 0.12); border: 1px solid rgba(16, 185, 129, 0.25); border-radius: 30px; font-size: 10px; font-weight: 800; color: #6ee7b7; text-transform: uppercase; letter-spacing: 0.04em; line-height: 1;">
                        In-House Completed
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>
          </div>

          <p style="color: #94a3b8; font-size: 14.5px; line-height: 24px; margin-bottom: 32px;">We highly appreciate your trust in our services. Please consider sharing a feedback review on Google based on your experience.</p>
          
          <!-- Luxury Google Review Box -->
          <div style="background: linear-gradient(135deg, rgba(234,179,8,0.08) 0%, rgba(245,158,11,0.03) 100%); border-radius: 20px; padding: 32px 16px; border: 1px solid rgba(234,179,8,0.25); text-align: center; margin-bottom: 24px;">
            <div style="color: #f59e0b; font-size: 28px; margin-bottom: 12px; letter-spacing: 5px;">&#9733;&#9733;&#9733;&#9733;&#9733;</div>
            <h4 style="color: #fef08a; font-size: 16px; font-weight: 800; margin: 0 0 4px 0; letter-spacing: -0.01em;">Google Review Request</h4>
            <p style="color: #94a3b8; font-size: 13.5px; margin: 0 0 24px 0; line-height: 20px;">Your feedback helps us continuously improve our repair and support services.</p>
            <div style="text-align: center;">
              <a href="{review_link}" style="background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); color: #080b11; padding: 12px 24px; font-size: 13px; font-weight: 900; text-decoration: none; border-radius: 30px; display: inline-block; box-shadow: 0 10px 25px rgba(245,158,11,0.35); letter-spacing: 0.05em; max-width: 100%; box-sizing: border-box; text-align: center;">Write a Review</a>
            </div>
          </div>
          
          <!-- Premium Signature Block -->
          <div style="margin-top: 48px; padding-top: 24px; border-top: 1px solid rgba(255,255,255,0.05);">
            <table style="width: 100%; border-collapse: collapse;">
              <tr>
                <td>
                  <p style="color: #64748b; font-size: 13.5px; margin: 0; line-height: 22px;">Warm regards,</p>
                  <div style="font-family: 'Georgia', serif; font-style: italic; font-size: 22px; font-weight: 700; color: #10b981; margin: 8px 0; letter-spacing: 0.05em;">Nexus Support</div>
                  <p style="color: #ffffff; font-size: 13px; font-weight: 700; margin: 4px 0 0 0;">Customer Care Operations</p>
                  <p style="color: #64748b; font-size: 11px; margin: 2px 0 0 0; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em;">{company_name}</p>
                </td>
              </tr>
            </table>
          </div>
        </div>

        <!-- Footer -->
        <div style="background-color: #0d111b; padding: 32px 24px; text-align: center; border-top: 1px solid rgba(255,255,255,0.05);">
          <p style="margin: 0; font-size: 12px; color: #64748b; font-weight: 600;">&copy; {current_year} {company_name} Corporation</p>
          <p style="margin: 4px 0 0 0; font-size: 11px; color: #cbd5e1;">Official Website: <a href="https://microsystem.net.in" style="color: #10b981; text-decoration: none; font-weight: 600;">microsystem.net.in</a></p>
        </div>
      </div>
    </div>"""
    return await send_brevo_email(to_email, subject, html_content)
