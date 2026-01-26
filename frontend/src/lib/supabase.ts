import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://fbcmzbeiblguowwkhnpl.supabase.co';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZiY216YmVpYmxndW93d2tobnBsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjkzMTg2MzMsImV4cCI6MjA4NDg5NDYzM30.FZVlue4n8dIy21SkWsUE9gqKWxQq9b5q1KnAUZJPwBE';

// Google OAuth Client ID
export const GOOGLE_CLIENT_ID = '130944269752-n2pmtf6dlc2s7d41o3gsp47nolir74vo.apps.googleusercontent.com';

// Custom storage adapter that works in both client and server environments
const customStorage = {
  getItem: async (key: string): Promise<string | null> => {
    if (typeof window === 'undefined') {
      return null;
    }
    try {
      return await AsyncStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: async (key: string, value: string): Promise<void> => {
    if (typeof window === 'undefined') {
      return;
    }
    try {
      await AsyncStorage.setItem(key, value);
    } catch {
      // Ignore errors in SSR
    }
  },
  removeItem: async (key: string): Promise<void> => {
    if (typeof window === 'undefined') {
      return;
    }
    try {
      await AsyncStorage.removeItem(key);
    } catch {
      // Ignore errors in SSR
    }
  },
};

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: customStorage,
    autoRefreshToken: true,
    persistSession: typeof window !== 'undefined',
    detectSessionInUrl: Platform.OS === 'web',
  },
});

export default supabase;
