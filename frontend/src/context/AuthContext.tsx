import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Platform, Alert } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { supabase } from '../lib/supabase';
import { Session, User as SupabaseUser } from '@supabase/supabase-js';
import axios from 'axios';

const API_BASE = process.env.EXPO_PUBLIC_BACKEND_URL || '';

interface User {
  user_id: string;
  email: string;
  name: string;
  picture?: string;
  created_at?: string;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  loginWithEmail: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  signUpWithEmail: (email: string, password: string, name: string) => Promise<{ success: boolean; error?: string }>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  sessionToken: string | null;
  resetPassword: (email: string) => Promise<{ success: boolean; error?: string }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Sync user to our backend database
  const syncUserToBackend = async (supabaseUser: SupabaseUser, accessToken: string) => {
    try {
      const response = await axios.post(`${API_BASE}/api/auth/sync-user`, {
        supabase_user_id: supabaseUser.id,
        email: supabaseUser.email,
        name: supabaseUser.user_metadata?.full_name || supabaseUser.user_metadata?.name || supabaseUser.email?.split('@')[0] || 'User',
        picture: supabaseUser.user_metadata?.avatar_url || supabaseUser.user_metadata?.picture,
        access_token: accessToken
      });

      if (response.data && response.data.user) {
        return response.data.user;
      }
      return null;
    } catch (error) {
      console.error('Error syncing user to backend:', error);
      // Create a minimal user object if backend sync fails
      return {
        user_id: `user_${supabaseUser.id.substring(0, 12)}`,
        email: supabaseUser.email || '',
        name: supabaseUser.user_metadata?.full_name || supabaseUser.user_metadata?.name || supabaseUser.email?.split('@')[0] || 'User',
        picture: supabaseUser.user_metadata?.avatar_url || supabaseUser.user_metadata?.picture
      };
    }
  };

  // Handle Supabase auth state changes
  useEffect(() => {
    setIsLoading(true);

    // Check for existing session
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user) {
        const appUser = await syncUserToBackend(session.user, session.access_token);
        if (appUser) {
          setUser(appUser);
          setSessionToken(session.access_token);
        }
      }
      setIsLoading(false);
    });

    // Listen for auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      console.log('Auth state changed:', event);
      
      if (event === 'SIGNED_IN' && session?.user) {
        const appUser = await syncUserToBackend(session.user, session.access_token);
        if (appUser) {
          setUser(appUser);
          setSessionToken(session.access_token);
        }
      } else if (event === 'SIGNED_OUT') {
        setUser(null);
        setSessionToken(null);
      } else if (event === 'TOKEN_REFRESHED' && session) {
        setSessionToken(session.access_token);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Email/Password Login
  const loginWithEmail = async (email: string, password: string): Promise<{ success: boolean; error?: string }> => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        return { success: false, error: error.message };
      }

      if (data.user && data.session) {
        const appUser = await syncUserToBackend(data.user, data.session.access_token);
        if (appUser) {
          setUser(appUser);
          setSessionToken(data.session.access_token);
        }
        return { success: true };
      }

      return { success: false, error: 'Login failed' };
    } catch (error: any) {
      return { success: false, error: error.message || 'Login failed' };
    }
  };

  // Email/Password Sign Up
  const signUpWithEmail = async (email: string, password: string, name: string): Promise<{ success: boolean; error?: string }> => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: name,
            name: name,
          },
        },
      });

      if (error) {
        return { success: false, error: error.message };
      }

      if (data.user) {
        // Check if email confirmation is required
        if (data.user.identities && data.user.identities.length === 0) {
          return { success: false, error: 'This email is already registered. Please login instead.' };
        }
        
        if (data.session) {
          const appUser = await syncUserToBackend(data.user, data.session.access_token);
          if (appUser) {
            setUser(appUser);
            setSessionToken(data.session.access_token);
          }
          return { success: true };
        } else {
          // Email confirmation required
          return { success: true, error: 'Please check your email to confirm your account.' };
        }
      }

      return { success: false, error: 'Sign up failed' };
    } catch (error: any) {
      return { success: false, error: error.message || 'Sign up failed' };
    }
  };

  // Google OAuth Login
  const loginWithGoogle = async () => {
    try {
      const redirectUrl = Platform.OS === 'web' 
        ? `${window.location.origin}/` 
        : Linking.createURL('/');

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUrl,
          skipBrowserRedirect: Platform.OS !== 'web',
        },
      });

      if (error) {
        console.error('Google OAuth error:', error);
        Alert.alert('Error', error.message);
        return;
      }

      if (Platform.OS !== 'web' && data.url) {
        // For mobile, open the auth URL in a browser
        const result = await WebBrowser.openAuthSessionAsync(data.url, redirectUrl);
        
        if (result.type === 'success' && result.url) {
          // Extract the access token from the URL
          const params = new URLSearchParams(result.url.split('#')[1] || result.url.split('?')[1]);
          const accessToken = params.get('access_token');
          const refreshToken = params.get('refresh_token');
          
          if (accessToken && refreshToken) {
            await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
          }
        }
      }
    } catch (error: any) {
      console.error('Google login error:', error);
      Alert.alert('Error', 'Failed to login with Google');
    }
  };

  // Password Reset
  const resetPassword = async (email: string): Promise<{ success: boolean; error?: string }> => {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: Platform.OS === 'web' 
          ? `${window.location.origin}/reset-password` 
          : Linking.createURL('/reset-password'),
      });

      if (error) {
        return { success: false, error: error.message };
      }

      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message || 'Failed to send reset email' };
    }
  };

  // Logout
  const logout = async () => {
    console.log('Logout initiated...');
    try {
      // Call backend logout if we have a token
      if (sessionToken) {
        try {
          await axios.post(`${API_BASE}/api/auth/logout`, {}, {
            headers: { Authorization: `Bearer ${sessionToken}` }
          });
        } catch (error) {
          console.error('Backend logout error:', error);
        }
      }

      // Sign out from Supabase
      await supabase.auth.signOut();
      
      // Clear state
      setUser(null);
      setSessionToken(null);
      
      console.log('User logged out successfully');
      
      // Force reload on web
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.location.href = '/login';
      }
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        loginWithEmail,
        signUpWithEmail,
        loginWithGoogle,
        logout,
        sessionToken,
        resetPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;
