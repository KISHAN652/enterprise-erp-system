import { AuthService } from '../types';

export class FirebaseAuthService implements AuthService {
  async signIn(email: string, pass: string): Promise<any> {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ email_or_username: email, password: pass })
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || `Sign in failed: ${res.statusText}`);
    }

    const data = await res.json();
    
    // Store tokens locally
    try {
      localStorage.setItem('nexus_access_token', data.access_token);
      localStorage.setItem('nexus_refresh_token', data.refresh_token);
      localStorage.setItem('nexus_user_role', data.role);
      localStorage.setItem('nexus_user_email', data.email);
      localStorage.setItem('nexus_user_name', data.username);
    } catch (e) {}

    return data;
  }

  async signUp(email: string, pass: string, username?: string, role?: string): Promise<any> {
    const finalUsername = username || (email.split('@')[0] + Math.floor(Math.random() * 100));
    const finalRole = role || "Employee";
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        username: finalUsername,
        email: email,
        password: pass,
        role: finalRole
      })
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || `Sign up failed: ${res.statusText}`);
    }

    return await res.json();
  }

  async signOut(): Promise<void> {
    try {
      localStorage.removeItem('nexus_access_token');
      localStorage.removeItem('nexus_refresh_token');
      localStorage.removeItem('nexus_user_role');
      localStorage.removeItem('nexus_user_email');
      localStorage.removeItem('nexus_user_name');
    } catch (e) {}
  }

  async sendPasswordReset(email: string): Promise<void> {
    const res = await fetch(`/api/auth/send-otp?email=${encodeURIComponent(email)}`, {
      method: 'POST'
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || `Password reset failed: ${res.statusText}`);
    }
  }

  subscribeToAuthChanges(
    onAuthChanged: (userEmail: string | null) => void,
    onError?: (err: any) => void
  ): () => void {
    const token = localStorage.getItem('nexus_access_token');
    const email = localStorage.getItem('nexus_user_email');
    onAuthChanged(token && email ? email : null);
    
    // Return mock unsubscribe
    return () => {};
  }
}
