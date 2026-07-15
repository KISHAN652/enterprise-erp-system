export interface DatabaseService {
  loadAll(
    onSuccess: (data: Record<string, any>) => void,
    onError: (err: any) => void
  ): Promise<void>;
  
  saveDoc(key: string, value: any): Promise<void>;
  
  subscribeToUpdates(
    onUpdate: (key: string, value: any) => void,
    onError: (err: any) => void
  ): () => void;
  
  deleteCompanyData(): Promise<void>;
}

export interface AuthService {
  signIn(email: string, pass: string): Promise<any>;
  signUp(email: string, pass: string, username?: string, role?: string): Promise<any>;
  signOut(): Promise<void>;
  sendPasswordReset(email: string): Promise<void>;
  subscribeToAuthChanges(
    onAuthChanged: (userEmail: string | null) => void,
    onError?: (err: any) => void
  ): () => void;
}
