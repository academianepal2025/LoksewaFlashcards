import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://fbcmzbeiblguowwkhnpl.supabase.co';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZiY216YmVpYmxndW93d2tobnBsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjkzMTg2MzMsImV4cCI6MjA4NDg5NDYzM30.FZVlue4n8dIy21SkWsUE9gqKWxQq9b5q1KnAUZJPwBE';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

export default supabase;
