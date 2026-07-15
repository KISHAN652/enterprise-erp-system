import { DatabaseService } from '../types';

export class FirebaseDatabaseService implements DatabaseService {
  async loadAll(
    onSuccess: (data: Record<string, any>) => void,
    onError: (err: any) => void
  ): Promise<void> {
    try {
      const res = await fetch('/api/admin/load-all');
      if (!res.ok) {
        throw new Error(`Failed to load database: ${res.statusText}`);
      }
      const data = await res.json();
      onSuccess(data);
    } catch (err) {
      onError(err);
    }
  }

  async saveDoc(key: string, value: any): Promise<void> {
    const res = await fetch('/api/admin/save-doc', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ key, value })
    });
    if (!res.ok) {
      throw new Error(`Failed to save document "${key}": ${res.statusText}`);
    }
  }

  subscribeToUpdates(
    onUpdate: (key: string, value: any) => void,
    onError: (err: any) => void
  ): () => void {
    const interval = setInterval(async () => {
      if (typeof document !== 'undefined' && document.hidden) {
        return;
      }
      try {
        const res = await fetch('/api/admin/load-all');
        if (res.ok) {
          const data = await res.json();
          Object.keys(data).forEach(key => {
            onUpdate(key, data[key]);
          });
        }
      } catch (err) {
        onError(err);
      }
    }, 10000);

    return () => clearInterval(interval);
  }

  async deleteCompanyData(): Promise<void> {
    const res = await fetch('/api/admin/clear-all', {
      method: 'POST'
    });
    if (!res.ok) {
      throw new Error(`Failed to delete company data: ${res.statusText}`);
    }
    // Clear client-side local storage caches
    localStorage.clear();
  }
}
