import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { Platform } from 'react-native';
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
  login: () => Promise<void>;
  logout: () => Promise<void>;
  sessionToken: string | null;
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

  // Get redirect URL based on platform
  const getRedirectUrl = () => {
    if (Platform.OS === 'web') {
      return `${window.location.origin}/`;
    }
    return Linking.createURL('/');
  };

  // Parse session_id from URL
  const parseSessionId = (url: string): string | null => {
    // Check hash first (#session_id=...)
    const hashMatch = url.match(/[#?]session_id=([^&]+)/);
    if (hashMatch) return hashMatch[1];
    
    // Check query params (?session_id=...)
    const queryMatch = url.match(/[?&]session_id=([^&#]+)/);
    if (queryMatch) return queryMatch[1];
    
    return null;
  };

  // Exchange session_id for session_token
  const exchangeSession = async (sessionId: string): Promise<boolean> => {
    try {
      console.log('Exchanging session_id for session_token...');
      const response = await axios.post(`${API_BASE}/api/auth/session`, {
        session_id: sessionId
      });

      if (response.data && response.data.user && response.data.session_token) {
        const { user: userData, session_token } = response.data;
        
        // Store session token
        await AsyncStorage.setItem('session_token', session_token);
        await AsyncStorage.setItem('user', JSON.stringify(userData));
        
        setUser(userData);
        setSessionToken(session_token);
        
        console.log('Session exchanged successfully');
        return true;
      }
      return false;
    } catch (error) {
      console.error('Session exchange failed:', error);
      return false;
    }
  };

  // Check existing session
  const checkExistingSession = async (): Promise<boolean> => {
    try {
      const token = await AsyncStorage.getItem('session_token');
      if (!token) return false;

      const response = await axios.get(`${API_BASE}/api/auth/check`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.data.authenticated && response.data.user) {
        setUser(response.data.user);
        setSessionToken(token);
        return true;
      }
      
      // Clear invalid session
      await AsyncStorage.removeItem('session_token');
      await AsyncStorage.removeItem('user');
      return false;
    } catch (error) {
      console.error('Session check failed:', error);
      await AsyncStorage.removeItem('session_token');
      await AsyncStorage.removeItem('user');
      return false;
    }
  };

  // Handle URL for session_id processing
  const handleUrl = async (url: string): Promise<boolean> => {
    const sessionId = parseSessionId(url);
    if (sessionId) {
      console.log('Found session_id in URL');
      const success = await exchangeSession(sessionId);
      
      // Clean URL on web
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.history.replaceState({}, '', window.location.pathname);
      }
      
      return success;
    }
    return false;
  };

  // Initialize auth state
  useEffect(() => {
    const initAuth = async () => {
      setIsLoading(true);
      
      try {
        // Check for session_id in current URL (web)
        if (Platform.OS === 'web' && typeof window !== 'undefined') {
          const url = window.location.href;
          if (url.includes('session_id')) {
            const success = await handleUrl(url);
            if (success) {
              setIsLoading(false);
              return;
            }
          }
        }
        
        // Check for cold start URL (mobile)
        const initialUrl = await Linking.getInitialURL();
        if (initialUrl && initialUrl.includes('session_id')) {
          const success = await handleUrl(initialUrl);
          if (success) {
            setIsLoading(false);
            return;
          }
        }
        
        // Check existing session
        await checkExistingSession();
      } catch (error) {
        console.error('Auth initialization error:', error);
      } finally {
        setIsLoading(false);
      }
    };

    initAuth();

    // Listen for URL events (mobile hot link)
    const subscription = Linking.addEventListener('url', async (event) => {
      if (event.url.includes('session_id')) {
        await handleUrl(event.url);
      }
    });

    return () => {
      subscription?.remove();
    };
  }, []);

  // Login function
  const login = async () => {
    try {
      const redirectUrl = getRedirectUrl();
      const authUrl = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
      
      console.log('Starting auth flow...');
      console.log('Redirect URL:', redirectUrl);
      
      if (Platform.OS === 'web') {
        // Web: direct navigation
        window.location.href = authUrl;
      } else {
        // Mobile: use WebBrowser
        const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUrl);
        
        if (result.type === 'success' && result.url) {
          await handleUrl(result.url);
        }
      }
    } catch (error) {
      console.error('Login error:', error);
    }
  };

  // Logout function
  const logout = async () => {
    console.log('Logout initiated...');
    try {
      const token = sessionToken || await AsyncStorage.getItem('session_token');
      
      if (token) {
        try {
          await axios.post(`${API_BASE}/api/auth/logout`, {}, {
            headers: { Authorization: `Bearer ${token}` }
          });
          console.log('Logout API call successful');
        } catch (error) {
          console.error('Logout API error:', error);
        }
      }
    } catch (error) {
      console.error('Logout error:', error);
    }
    
    // Always clear local state regardless of API call success
    try {
      await AsyncStorage.removeItem('session_token');
      await AsyncStorage.removeItem('user');
      console.log('AsyncStorage cleared');
    } catch (e) {
      console.error('Error clearing AsyncStorage:', e);
    }
    
    // Clear state
    setUser(null);
    setSessionToken(null);
    console.log('State cleared, user logged out');
    
    // Force reload on web to ensure clean state
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      // Clear any cached data
      try {
        localStorage.clear();
        sessionStorage.clear();
      } catch (e) {
        console.error('Error clearing browser storage:', e);
      }
      window.location.href = '/login';
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        login,
        logout,
        sessionToken
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;
