import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Platform } from 'react-native';
import * as Linking from 'expo-linking';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import { router } from 'expo-router';

const API_BASE = process.env.EXPO_PUBLIC_BACKEND_URL || '';

// Emergent OAuth URL - CORRECT URL
const OAUTH_URL = "https://auth.emergentagent.com/";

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

  // Check for existing session on mount
  useEffect(() => {
    checkExistingSession();
  }, []);

  // Handle OAuth callback
  useEffect(() => {
    const handleUrl = async (event: { url: string }) => {
      console.log('Received URL:', event.url);
      await handleOAuthCallback(event.url);
    };

    const subscription = Linking.addEventListener('url', handleUrl);

    // Check if app was opened with a URL (for mobile)
    Linking.getInitialURL().then((url) => {
      if (url) {
        console.log('Initial URL:', url);
        handleOAuthCallback(url);
      }
    });

    // For web, check URL parameters on mount (both hash and query)
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const hash = window.location.hash;
      const search = window.location.search;
      
      // Check hash for session_id (Emergent returns #session_id=...)
      if (hash && hash.includes('session_id')) {
        console.log('Found session_id in hash:', hash);
        handleOAuthCallback(window.location.href);
      }
      // Also check query params
      else if (search && search.includes('session_id')) {
        console.log('Found session_id in query:', search);
        handleOAuthCallback(window.location.href);
      }
    }

    return () => {
      subscription.remove();
    };
  }, []);

  const checkExistingSession = async () => {
    try {
      const storedToken = await AsyncStorage.getItem('session_token');
      if (storedToken) {
        const response = await axios.get(`${API_BASE}/api/auth/check`, {
          headers: { Authorization: `Bearer ${storedToken}` }
        });
        
        if (response.data.authenticated && response.data.user) {
          setUser(response.data.user);
          setSessionToken(storedToken);
        } else {
          await AsyncStorage.removeItem('session_token');
        }
      }
    } catch (error) {
      console.error('Session check failed:', error);
      await AsyncStorage.removeItem('session_token');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOAuthCallback = async (url: string) => {
    try {
      // Try to extract session_id from hash (#session_id=...) or query (?session_id=...)
      let sessionId: string | null = null;
      
      // Check hash first (Emergent Auth uses hash)
      if (url.includes('#session_id=')) {
        const hashParams = new URLSearchParams(url.split('#')[1]);
        sessionId = hashParams.get('session_id');
      } 
      // Check query params as fallback
      else if (url.includes('?')) {
        const parsedUrl = Linking.parse(url);
        sessionId = parsedUrl.queryParams?.session_id as string;
      }
      
      if (sessionId) {
        console.log('Found session_id, exchanging for token...');
        const response = await axios.post(`${API_BASE}/api/auth/session`, {
          session_id: sessionId
        });
        
        if (response.data.user && response.data.session_token) {
          setUser(response.data.user);
          setSessionToken(response.data.session_token);
          await AsyncStorage.setItem('session_token', response.data.session_token);
          console.log('Login successful!');
          
          // Clean URL fragment on web
          if (Platform.OS === 'web' && typeof window !== 'undefined') {
            window.history.replaceState({}, document.title, window.location.pathname);
          }
        }
      }
    } catch (error) {
      console.error('OAuth callback error:', error);
    }
  };

  const login = async () => {
    try {
      let redirectUri: string;
      
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        // For web, redirect to the home page (tabs) after login
        redirectUri = `${window.location.origin}/`;
      } else {
        // For mobile, use Expo's linking
        redirectUri = Linking.createURL('/');
      }
      
      // Emergent Auth URL format: https://auth.emergentagent.com/?redirect=ENCODED_URL
      const authUrl = `${OAUTH_URL}?redirect=${encodeURIComponent(redirectUri)}`;
      
      console.log('Opening OAuth URL:', authUrl);
      console.log('Redirect URI:', redirectUri);
      
      if (Platform.OS === 'web') {
        window.location.href = authUrl;
      } else {
        await Linking.openURL(authUrl);
      }
    } catch (error) {
      console.error('Login error:', error);
    }
  };

  const logout = async () => {
    console.log('Logout initiated...');
    try {
      if (sessionToken) {
        try {
          await axios.post(`${API_BASE}/api/auth/logout`, {}, {
            headers: { Authorization: `Bearer ${sessionToken}` }
          });
        } catch (error) {
          console.error('Backend logout error:', error);
        }
      }

      await AsyncStorage.removeItem('session_token');
      setUser(null);
      setSessionToken(null);
      
      console.log('User logged out successfully');
      
      // Navigate to login
      router.replace('/login');
      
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
        login,
        logout,
        sessionToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;
