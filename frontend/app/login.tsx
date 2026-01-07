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
          <View style={styles.logoContainer}>
            <Feather name="layers" size={60} color={COLORS.white} />
          </View>
          <Text style={styles.appName}>LokSewa Flashcards</Text>
          <Text style={styles.tagline}>
            Master GK for LokSewa{'\n'}anywhere at anytime
          </Text>
        </View>

        {/* Features Section */}
        <View style={styles.featuresSection}>
          <View style={styles.featureItem}>
            <View style={[styles.featureIcon, { backgroundColor: '#E8F5E9' }]}>
              <Feather name="repeat" size={20} color="#4CAF50" />
            </View>
            <View style={styles.featureText}>
              <Text style={styles.featureTitle}>SRS Flashcards</Text>
              <Text style={styles.featureDesc}>Smart spaced repetition</Text>
            </View>
          </View>
          
          <View style={styles.featureItem}>
            <View style={[styles.featureIcon, { backgroundColor: '#E3F2FD' }]}>
              <Feather name="file-text" size={20} color="#2196F3" />
            </View>
            <View style={styles.featureText}>
              <Text style={styles.featureTitle}>Mock Tests</Text>
              <Text style={styles.featureDesc}>25 timed exams</Text>
            </View>
          </View>
          
          <View style={styles.featureItem}>
            <View style={[styles.featureIcon, { backgroundColor: '#FFF3E0' }]}>
              <Feather name="bar-chart-2" size={20} color="#FF9800" />
            </View>
            <View style={styles.featureText}>
              <Text style={styles.featureTitle}>Analytics</Text>
              <Text style={styles.featureDesc}>Track your progress</Text>
            </View>
          </View>
          
          <View style={styles.featureItem}>
            <View style={[styles.featureIcon, { backgroundColor: '#FCE4EC' }]}>
              <Feather name="cloud" size={20} color="#E91E63" />
            </View>
            <View style={styles.featureText}>
              <Text style={styles.featureTitle}>Cloud Sync</Text>
              <Text style={styles.featureDesc}>Access on any device</Text>
            </View>
          </View>
        </View>

        {/* Login Button */}
        <View style={styles.loginSection}>
          <TouchableOpacity style={styles.googleButton} onPress={login}>
            <View style={styles.googleIcon}>
              <Text style={styles.googleG}>G</Text>
            </View>
            <Text style={styles.googleButtonText}>Continue with Google</Text>
          </TouchableOpacity>
          
          <Text style={styles.disclaimer}>
            By continuing, you agree to our Terms of Service and Privacy Policy
          </Text>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            Prepare for Nepal's Public Service Commission Exam
          </Text>
          <Text style={styles.subjectCount}>9 Subjects • 100 Marks</Text>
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
  content: {
    flex: 1,
    paddingHorizontal: SIZES.xl,
    justifyContent: 'space-between',
  },
  logoSection: {
    alignItems: 'center',
    paddingTop: SIZES.xxl,
  },
  logoContainer: {
    width: 120,
    height: 120,
    borderRadius: 30,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    ...SHADOWS.medium,
  },
  appName: {
    fontSize: SIZES.xxl,
    fontWeight: '700',
    color: COLORS.secondary,
    marginTop: SIZES.lg,
  },
  tagline: {
    fontSize: SIZES.md,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: SIZES.xs,
    lineHeight: 22,
  },
  featuresSection: {
    backgroundColor: COLORS.white,
    borderRadius: SIZES.radiusLg,
    padding: SIZES.lg,
    ...SHADOWS.small,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SIZES.sm,
  },
  featureIcon: {
    width: 44,
    height: 44,
    borderRadius: SIZES.radius,
    justifyContent: 'center',
    alignItems: 'center',
  },
  featureText: {
    marginLeft: SIZES.md,
  },
  featureTitle: {
    fontSize: SIZES.md,
    fontWeight: '600',
    color: COLORS.text,
  },
  featureDesc: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  loginSection: {
    alignItems: 'center',
  },
  googleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.white,
    paddingVertical: SIZES.md,
    paddingHorizontal: SIZES.xxl,
    borderRadius: SIZES.radius,
    width: '100%',
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small,
  },
  googleIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SIZES.md,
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
  disclaimer: {
    fontSize: SIZES.xs,
    color: COLORS.textLight,
    textAlign: 'center',
    marginTop: SIZES.md,
    paddingHorizontal: SIZES.lg,
  },
  footer: {
    alignItems: 'center',
    paddingBottom: SIZES.xl,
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
