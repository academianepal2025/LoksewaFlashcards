import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { COLORS, SIZES, SHADOWS } from '../src/constants/theme';
import { useAuth } from '../src/context/AuthContext';

type AuthMode = 'login' | 'signup' | 'forgot';

export default function LoginScreen() {
  const { loginWithEmail, signUpWithEmail, loginWithGoogle, resetPassword, isLoading } = useAuth();
  
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleEmailLogin = async () => {
    if (!email || !password) {
      setError('Please enter email and password');
      return;
    }
    
    setIsSubmitting(true);
    setError('');
    
    const result = await loginWithEmail(email, password);
    
    if (!result.success) {
      setError(result.error || 'Login failed');
    }
    
    setIsSubmitting(false);
  };

  const handleSignUp = async () => {
    if (!email || !password || !name) {
      setError('Please fill in all fields');
      return;
    }
    
    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    
    setIsSubmitting(true);
    setError('');
    
    const result = await signUpWithEmail(email, password, name);
    
    if (!result.success && result.error !== 'Please check your email to confirm your account.') {
      setError(result.error || 'Sign up failed');
    } else if (result.error === 'Please check your email to confirm your account.') {
      Alert.alert('Check Your Email', 'Please check your email to confirm your account before logging in.');
      setMode('login');
    }
    
    setIsSubmitting(false);
  };

  const handleForgotPassword = async () => {
    if (!email) {
      setError('Please enter your email');
      return;
    }
    
    setIsSubmitting(true);
    setError('');
    
    const result = await resetPassword(email);
    
    if (result.success) {
      Alert.alert('Email Sent', 'Check your email for password reset instructions.');
      setMode('login');
    } else {
      setError(result.error || 'Failed to send reset email');
    }
    
    setIsSubmitting(false);
  };

  const handleGoogleLogin = async () => {
    setIsSubmitting(true);
    setError('');
    await loginWithGoogle();
    setIsSubmitting(false);
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView 
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Logo Section */}
          <View style={styles.logoSection}>
            <Image 
              source={{ uri: 'https://customer-assets.emergentagent.com/job_loksewaflash/artifacts/txn4osqx_Gemini_Generated_Ima..._imresizer-1024x1024.png' }}
              style={styles.logoImage}
              resizeMode="contain"
            />
            <Text style={styles.appName}>LokSewa Flashcards</Text>
            <Text style={styles.tagline}>
              Master GK for LokSewa{'\n'}anywhere at anytime
            </Text>
          </View>

          {/* Auth Form */}
          <View style={styles.formContainer}>
            <Text style={styles.formTitle}>
              {mode === 'login' ? 'Welcome Back' : mode === 'signup' ? 'Create Account' : 'Reset Password'}
            </Text>
            
            {error ? (
              <View style={styles.errorContainer}>
                <Feather name="alert-circle" size={16} color={COLORS.error} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            {mode === 'signup' && (
              <View style={styles.inputContainer}>
                <Feather name="user" size={20} color={COLORS.textSecondary} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Full Name"
                  value={name}
                  onChangeText={setName}
                  autoCapitalize="words"
                  placeholderTextColor={COLORS.textLight}
                />
              </View>
            )}

            <View style={styles.inputContainer}>
              <Feather name="mail" size={20} color={COLORS.textSecondary} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="Email"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                placeholderTextColor={COLORS.textLight}
              />
            </View>

            {mode !== 'forgot' && (
              <View style={styles.inputContainer}>
                <Feather name="lock" size={20} color={COLORS.textSecondary} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Password"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  placeholderTextColor={COLORS.textLight}
                />
                <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeIcon}>
                  <Feather name={showPassword ? 'eye-off' : 'eye'} size={20} color={COLORS.textSecondary} />
                </TouchableOpacity>
              </View>
            )}

            {mode === 'login' && (
              <TouchableOpacity onPress={() => { setMode('forgot'); setError(''); }}>
                <Text style={styles.forgotText}>Forgot Password?</Text>
              </TouchableOpacity>
            )}

            {/* Submit Button */}
            <TouchableOpacity 
              style={[styles.submitButton, isSubmitting && styles.submitButtonDisabled]} 
              onPress={mode === 'login' ? handleEmailLogin : mode === 'signup' ? handleSignUp : handleForgotPassword}
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <ActivityIndicator color={COLORS.white} />
              ) : (
                <Text style={styles.submitButtonText}>
                  {mode === 'login' ? 'Login' : mode === 'signup' ? 'Sign Up' : 'Send Reset Link'}
                </Text>
              )}
            </TouchableOpacity>

            {/* Divider */}
            {mode !== 'forgot' && (
              <>
                <View style={styles.divider}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.dividerText}>OR</Text>
                  <View style={styles.dividerLine} />
                </View>

                {/* Google Sign In */}
                <TouchableOpacity 
                  style={styles.googleButton} 
                  onPress={handleGoogleLogin}
                  disabled={isSubmitting}
                >
                  <View style={styles.googleIcon}>
                    <Text style={styles.googleG}>G</Text>
                  </View>
                  <Text style={styles.googleButtonText}>Continue with Google</Text>
                </TouchableOpacity>
              </>
            )}

            {/* Switch Mode */}
            <View style={styles.switchContainer}>
              {mode === 'login' ? (
                <Text style={styles.switchText}>
                  Don't have an account?{' '}
                  <Text style={styles.switchLink} onPress={() => { setMode('signup'); setError(''); }}>
                    Sign Up
                  </Text>
                </Text>
              ) : mode === 'signup' ? (
                <Text style={styles.switchText}>
                  Already have an account?{' '}
                  <Text style={styles.switchLink} onPress={() => { setMode('login'); setError(''); }}>
                    Login
                  </Text>
                </Text>
              ) : (
                <Text style={styles.switchText}>
                  Remember your password?{' '}
                  <Text style={styles.switchLink} onPress={() => { setMode('login'); setError(''); }}>
                    Login
                  </Text>
                </Text>
              )}
            </View>
          </View>

          {/* Footer */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>
              Specially Designed For GK section of PSC Exams
            </Text>
            <Text style={styles.subjectCount}>100 Marks • 9 Subjects</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: SIZES.xl,
    paddingBottom: SIZES.xl,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: SIZES.md,
    color: COLORS.textSecondary,
    fontSize: SIZES.md,
  },
  logoSection: {
    alignItems: 'center',
    paddingTop: SIZES.xl,
    paddingBottom: SIZES.lg,
  },
  logoImage: {
    width: 100,
    height: 100,
    borderRadius: 25,
  },
  appName: {
    fontSize: SIZES.xl,
    fontWeight: '700',
    color: COLORS.secondary,
    marginTop: SIZES.md,
  },
  tagline: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: SIZES.xs,
    lineHeight: 20,
  },
  formContainer: {
    backgroundColor: COLORS.white,
    borderRadius: SIZES.radiusLg,
    padding: SIZES.lg,
    ...SHADOWS.small,
  },
  formTitle: {
    fontSize: SIZES.lg,
    fontWeight: '700',
    color: COLORS.text,
    textAlign: 'center',
    marginBottom: SIZES.lg,
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFEBEE',
    padding: SIZES.sm,
    borderRadius: SIZES.radius,
    marginBottom: SIZES.md,
  },
  errorText: {
    color: COLORS.error,
    fontSize: SIZES.sm,
    marginLeft: SIZES.xs,
    flex: 1,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    borderRadius: SIZES.radius,
    marginBottom: SIZES.md,
    paddingHorizontal: SIZES.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  inputIcon: {
    marginRight: SIZES.sm,
  },
  input: {
    flex: 1,
    paddingVertical: SIZES.md,
    fontSize: SIZES.md,
    color: COLORS.text,
  },
  eyeIcon: {
    padding: SIZES.xs,
  },
  forgotText: {
    color: COLORS.primary,
    fontSize: SIZES.sm,
    textAlign: 'right',
    marginBottom: SIZES.md,
  },
  submitButton: {
    backgroundColor: COLORS.primary,
    borderRadius: SIZES.radius,
    paddingVertical: SIZES.md,
    alignItems: 'center',
    marginTop: SIZES.sm,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    color: COLORS.white,
    fontSize: SIZES.md,
    fontWeight: '600',
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: SIZES.lg,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border,
  },
  dividerText: {
    color: COLORS.textSecondary,
    fontSize: SIZES.sm,
    marginHorizontal: SIZES.md,
  },
  googleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.white,
    paddingVertical: SIZES.md,
    borderRadius: SIZES.radius,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  googleIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SIZES.sm,
  },
  googleG: {
    fontSize: 18,
    fontWeight: '700',
    color: '#4285F4',
  },
  googleButtonText: {
    fontSize: SIZES.md,
    fontWeight: '600',
    color: COLORS.text,
  },
  switchContainer: {
    marginTop: SIZES.lg,
    alignItems: 'center',
  },
  switchText: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
  },
  switchLink: {
    color: COLORS.primary,
    fontWeight: '600',
  },
  footer: {
    alignItems: 'center',
    paddingTop: SIZES.lg,
    paddingBottom: SIZES.md,
  },
  footerText: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  subjectCount: {
    fontSize: SIZES.sm,
    fontWeight: '600',
    color: COLORS.primary,
    marginTop: 4,
  },
});
