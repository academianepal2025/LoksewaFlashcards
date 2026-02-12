import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { COLORS, SIZES, SHADOWS } from '../src/constants/theme';
import { useAuth } from '../src/context/AuthContext';

export default function LoginScreen() {
  const { login, isLoading } = useAuth();
  const [isSigningIn, setIsSigningIn] = React.useState(false);

  const handleGoogleLogin = async () => {
    setIsSigningIn(true);
    await login();
    // Note: setIsSigningIn(false) won't be called as the page will redirect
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
      <View style={styles.content}>
        {/* Logo Section */}
        <View style={styles.logoSection}>
          <Image 
            source={{ uri: 'https://customer-assets.emergentagent.com/job_loksewaflash/artifacts/txn4osqx_Gemini_Generated_Ima..._imresizer-1024x1024.png' }}
            style={styles.logoImage}
            resizeMode="contain"
          />
          <Text style={styles.appName}>LokSewa Flashcards</Text>
          <Text style={styles.tagline}>
            Master GK for LokSewa{'\n'}Anytime and Anywhere
          </Text>
        </View>

        {/* Features Section */}
        <View style={styles.featuresContainer}>
          <View style={styles.featureRow}>
            <View style={styles.featureItem}>
              <View style={[styles.featureIcon, { backgroundColor: '#E3F2FD' }]}>
                <Feather name="layers" size={20} color="#2196F3" />
              </View>
              <Text style={styles.featureText}>Flashcards</Text>
            </View>
            <View style={styles.featureItem}>
              <View style={[styles.featureIcon, { backgroundColor: '#E8F5E9' }]}>
                <Feather name="file-text" size={20} color="#4CAF50" />
              </View>
              <Text style={styles.featureText}>Mock Tests</Text>
            </View>
            <View style={styles.featureItem}>
              <View style={[styles.featureIcon, { backgroundColor: '#FFF3E0' }]}>
                <Feather name="check-circle" size={20} color="#FF9800" />
              </View>
              <Text style={styles.featureText}>Quizzes</Text>
            </View>
          </View>
        </View>

        {/* Login Card */}
        <View style={styles.loginCard}>
          <Text style={styles.welcomeText}>Welcome!</Text>
          <Text style={styles.descriptionText}>
            Sign in with your Google account to start your LokSewa preparation journey.
          </Text>

          {/* Google Sign In Button */}
          <TouchableOpacity 
            style={styles.googleButton} 
            onPress={handleGoogleLogin}
            disabled={isSigningIn}
          >
            {isSigningIn ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <>
                <View style={styles.googleIconContainer}>
                  <Text style={styles.googleG}>G</Text>
                </View>
                <Text style={styles.googleButtonText}>Sign in with Google</Text>
              </>
            )}
          </TouchableOpacity>

          <Text style={styles.trialText}>
            🎁 Get 3 days free trial after signing up!
          </Text>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            Specially Designed For GK section of Pre-Qualification Exams.
          </Text>
          <Text style={styles.subjectCount}>100 Marks • 10 Subjects</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    flex: 1,
    paddingHorizontal: SIZES.xl,
    justifyContent: 'center',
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
    marginBottom: SIZES.xl,
  },
  logoImage: {
    width: 100,
    height: 100,
    borderRadius: 25,
  },
  appName: {
    fontSize: SIZES.xl + 2,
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
  featuresContainer: {
    marginBottom: SIZES.lg,
  },
  featureRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: SIZES.lg,
  },
  featureItem: {
    alignItems: 'center',
  },
  featureIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SIZES.xs,
  },
  featureText: {
    fontSize: SIZES.xs,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  loginCard: {
    backgroundColor: COLORS.white,
    borderRadius: SIZES.radiusLg,
    padding: SIZES.xl,
    ...SHADOWS.medium,
  },
  welcomeText: {
    fontSize: SIZES.lg,
    fontWeight: '700',
    color: COLORS.text,
    textAlign: 'center',
    marginBottom: SIZES.xs,
  },
  descriptionText: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: SIZES.lg,
    lineHeight: 20,
  },
  googleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4285F4',
    paddingVertical: SIZES.md,
    borderRadius: SIZES.radius,
    marginBottom: SIZES.md,
  },
  googleIconContainer: {
    width: 28,
    height: 28,
    borderRadius: 4,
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
    color: COLORS.white,
  },
  trialText: {
    fontSize: SIZES.sm,
    color: COLORS.primary,
    textAlign: 'center',
    fontWeight: '500',
  },
  footer: {
    alignItems: 'center',
    paddingTop: SIZES.xl,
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
