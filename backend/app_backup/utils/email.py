import httpx
from app.config import settings
import logging
import datetime
import json

logger = logging.getLogger(__name__)

def get_company_name_from_db() -> str:
    from app.database import SessionLocal
    from app.models.store import KeyValueStore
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
            <div style="font-size: 32px; margin-bottom: 8px;">✅</div>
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

