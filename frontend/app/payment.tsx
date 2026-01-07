import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { COLORS, SIZES, SHADOWS } from '../src/constants/theme';
import { useAuth } from '../src/context/AuthContext';
import { useSubscription } from '../src/context/SubscriptionContext';
import { subscriptionApi } from '../src/services/api';

// eSewa QR Code URL
const ESEWA_QR_CODE = 'https://customer-assets.emergentagent.com/job_359c3fa1-fa15-422f-aa34-336ecfd1282f/artifacts/qykdpvs8_viber_image_2026-01-07_15-58-26-892.jpg';

export default function PaymentScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { subscriptionStatus, refreshSubscription, isPaymentPending, isPremium } = useSubscription();
  
  const [receiptImage, setReceiptImage] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [receiptStatus, setReceiptStatus] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkReceiptStatus();
  }, [user?.user_id]);

  // Redirect premium users back
  useEffect(() => {
    if (isPremium) {
      Alert.alert('Premium Active', 'You already have premium access!', [
        { text: 'OK', onPress: () => router.back() }
      ]);
    }
  }, [isPremium]);

  const checkReceiptStatus = async () => {
    if (!user?.user_id) return;
    try {
      const response = await subscriptionApi.getReceiptStatus(user.user_id);
      setReceiptStatus(response.data);
    } catch (error) {
      console.error('Error checking receipt status:', error);
    } finally {
      setLoading(false);
    }
  };

  const pickImage = async () => {
    // Request permissions
    if (Platform.OS !== 'web') {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Please grant camera roll permissions to upload receipt.');
        return;
      }
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.7,
      base64: true,
    });

    if (!result.canceled && result.assets[0].base64) {
      setReceiptImage(`data:image/jpeg;base64,${result.assets[0].base64}`);
    }
  };

  const uploadReceipt = async () => {
    if (!receiptImage) {
      Alert.alert('Error', 'Please select a receipt image first.');
      return;
    }

    if (!user?.email) {
      Alert.alert('Error', 'User email not found. Please login again.');
      return;
    }

    setUploading(true);
    try {
      await subscriptionApi.uploadReceipt(receiptImage, user.email);
      Alert.alert(
        'Success',
        'Receipt uploaded successfully! Please wait for verification (usually within 24 hours).',
        [{ text: 'OK', onPress: () => {
          refreshSubscription();
          checkReceiptStatus();
        }}]
      );
      setReceiptImage(null);
    } catch (error: any) {
      const message = error.response?.data?.detail || 'Failed to upload receipt. Please try again.';
      Alert.alert('Error', message);
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      </SafeAreaView>
    );
  }

  // If payment is pending verification
  if (isPaymentPending || receiptStatus?.status === 'pending') {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()}>
            <Feather name="arrow-left" size={24} color={COLORS.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Payment Status</Text>
          <View style={{ width: 24 }} />
        </View>

        <View style={styles.pendingContainer}>
          <View style={styles.pendingIcon}>
            <Feather name="clock" size={60} color={COLORS.warning} />
          </View>
          <Text style={styles.pendingTitle}>Payment Under Review</Text>
          <Text style={styles.pendingText}>
            Your payment receipt has been submitted and is being reviewed.
            This usually takes 24 hours.
          </Text>
          <View style={styles.statusCard}>
            <View style={styles.statusRow}>
              <Text style={styles.statusLabel}>Status:</Text>
              <View style={styles.statusBadge}>
                <Text style={styles.statusBadgeText}>Pending Verification</Text>
              </View>
            </View>
            {receiptStatus?.submitted_at && (
              <View style={styles.statusRow}>
                <Text style={styles.statusLabel}>Submitted:</Text>
                <Text style={styles.statusValue}>
                  {new Date(receiptStatus.submitted_at).toLocaleString()}
                </Text>
              </View>
            )}
          </View>
          <TouchableOpacity 
            style={styles.refreshButton}
            onPress={() => {
              setLoading(true);
              checkReceiptStatus();
              refreshSubscription();
            }}
          >
            <Feather name="refresh-cw" size={20} color={COLORS.primary} />
            <Text style={styles.refreshButtonText}>Check Status</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Feather name="arrow-left" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Upgrade to Premium</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Price Card */}
        <View style={styles.priceCard}>
          <Text style={styles.priceLabel}>Lifetime Access</Text>
          <View style={styles.priceRow}>
            <Text style={styles.currency}>Rs.</Text>
            <Text style={styles.price}>{subscriptionStatus?.premium_price || 500}</Text>
          </View>
          <Text style={styles.priceSubtext}>One-time payment, no recurring fees</Text>
        </View>

        {/* Features */}
        <View style={styles.featuresCard}>
          <Text style={styles.sectionTitle}>Premium Features</Text>
          {[
            { icon: 'layers', text: 'Unlimited Flashcard Reviews' },
            { icon: 'file-text', text: 'All 25 Mock Tests' },
            { icon: 'zap', text: 'All 25 Quick Quizzes' },
            { icon: 'bar-chart-2', text: 'Detailed Analytics' },
            { icon: 'cloud', text: 'Cloud Sync Across Devices' },
            { icon: 'refresh-cw', text: 'Lifetime Updates' },
          ].map((feature, index) => (
            <View key={index} style={styles.featureRow}>
              <Feather name={feature.icon as any} size={20} color={COLORS.success} />
              <Text style={styles.featureText}>{feature.text}</Text>
            </View>
          ))}
        </View>

        {/* Payment Instructions with QR Code */}
        <View style={styles.instructionsCard}>
          <Text style={styles.sectionTitle}>Pay via eSewa</Text>
          
          {/* QR Code */}
          <View style={styles.qrCodeContainer}>
            <Image 
              source={{ uri: ESEWA_QR_CODE }}
              style={styles.qrCodeImage}
              resizeMode="contain"
            />
            <Text style={styles.qrCodeLabel}>Scan with eSewa App</Text>
          </View>

          <View style={styles.step}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>1</Text>
            </View>
            <View style={styles.stepContent}>
              <Text style={styles.stepTitle}>Scan & Pay</Text>
              <Text style={styles.stepText}>
                Scan the QR code above with your eSewa app and pay Rs. {subscriptionStatus?.premium_price || 500}
              </Text>
            </View>
          </View>

          <View style={styles.step}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>2</Text>
            </View>
            <View style={styles.stepContent}>
              <Text style={styles.stepTitle}>Important: Add Remarks</Text>
              <Text style={styles.stepText}>
                Add your email in the remarks/note section:{'\n'}
                <Text style={styles.emailHighlight}>{user?.email || 'your.email@gmail.com'}</Text>
              </Text>
            </View>
          </View>

          <View style={styles.step}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>3</Text>
            </View>
            <View style={styles.stepContent}>
              <Text style={styles.stepTitle}>Upload Receipt</Text>
              <Text style={styles.stepText}>
                Take a screenshot of your payment confirmation and upload below
              </Text>
            </View>
          </View>
        </View>

        {/* Receipt Upload */}
        <View style={styles.uploadCard}>
          <Text style={styles.sectionTitle}>Upload Payment Receipt</Text>
          
          {receiptImage ? (
            <View style={styles.previewContainer}>
              <Image source={{ uri: receiptImage }} style={styles.previewImage} />
              <TouchableOpacity 
                style={styles.removeButton}
                onPress={() => setReceiptImage(null)}
              >
                <Feather name="x" size={20} color={COLORS.white} />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity style={styles.uploadButton} onPress={pickImage}>
              <Feather name="upload" size={32} color={COLORS.primary} />
              <Text style={styles.uploadButtonText}>Tap to select receipt image</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity 
            style={[styles.submitButton, !receiptImage && styles.submitButtonDisabled]}
            onPress={uploadReceipt}
            disabled={!receiptImage || uploading}
          >
            {uploading ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <>
                <Feather name="send" size={20} color={COLORS.white} />
                <Text style={styles.submitButtonText}>Submit for Verification</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Note */}
        <View style={styles.noteCard}>
          <Feather name="info" size={20} color={COLORS.secondary} />
          <Text style={styles.noteText}>
            Verification usually takes 24 hours. You'll get full access once your payment is verified.
          </Text>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SIZES.lg,
    paddingVertical: SIZES.md,
  },
  headerTitle: {
    fontSize: SIZES.lg,
    fontWeight: '700',
    color: COLORS.text,
  },
  scrollView: {
    flex: 1,
  },
  priceCard: {
    backgroundColor: COLORS.primary,
    marginHorizontal: SIZES.lg,
    padding: SIZES.xl,
    borderRadius: SIZES.radiusLg,
    alignItems: 'center',
    ...SHADOWS.medium,
  },
  priceLabel: {
    fontSize: SIZES.md,
    color: COLORS.white,
    opacity: 0.9,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginVertical: SIZES.sm,
  },
  currency: {
    fontSize: SIZES.xl,
    fontWeight: '600',
    color: COLORS.white,
    marginTop: 8,
  },
  price: {
    fontSize: 56,
    fontWeight: '700',
    color: COLORS.white,
  },
  priceSubtext: {
    fontSize: SIZES.sm,
    color: COLORS.white,
    opacity: 0.8,
  },
  featuresCard: {
    backgroundColor: COLORS.white,
    marginHorizontal: SIZES.lg,
    marginTop: SIZES.lg,
    padding: SIZES.lg,
    borderRadius: SIZES.radius,
    ...SHADOWS.small,
  },
  sectionTitle: {
    fontSize: SIZES.md,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: SIZES.md,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SIZES.sm,
  },
  featureText: {
    fontSize: SIZES.md,
    color: COLORS.text,
    marginLeft: SIZES.md,
  },
  instructionsCard: {
    backgroundColor: COLORS.white,
    marginHorizontal: SIZES.lg,
    marginTop: SIZES.lg,
    padding: SIZES.lg,
    borderRadius: SIZES.radius,
    ...SHADOWS.small,
  },
  qrCodeContainer: {
    alignItems: 'center',
    marginBottom: SIZES.lg,
    padding: SIZES.md,
    backgroundColor: COLORS.background,
    borderRadius: SIZES.radius,
  },
  qrCodeImage: {
    width: 200,
    height: 200,
    borderRadius: SIZES.radius,
  },
  qrCodeLabel: {
    marginTop: SIZES.sm,
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  step: {
    flexDirection: 'row',
    marginBottom: SIZES.md,
  },
  stepNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SIZES.md,
  },
  stepNumberText: {
    fontSize: SIZES.sm,
    fontWeight: '700',
    color: COLORS.white,
  },
  stepContent: {
    flex: 1,
  },
  stepTitle: {
    fontSize: SIZES.md,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 4,
  },
  stepText: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
  emailHighlight: {
    color: COLORS.primary,
    fontWeight: '600',
  },
  uploadCard: {
    backgroundColor: COLORS.white,
    marginHorizontal: SIZES.lg,
    marginTop: SIZES.lg,
    padding: SIZES.lg,
    borderRadius: SIZES.radius,
    ...SHADOWS.small,
  },
  uploadButton: {
    borderWidth: 2,
    borderColor: COLORS.border,
    borderStyle: 'dashed',
    borderRadius: SIZES.radius,
    padding: SIZES.xl,
    alignItems: 'center',
    marginBottom: SIZES.md,
  },
  uploadButtonText: {
    fontSize: SIZES.md,
    color: COLORS.textSecondary,
    marginTop: SIZES.sm,
  },
  previewContainer: {
    position: 'relative',
    marginBottom: SIZES.md,
  },
  previewImage: {
    width: '100%',
    height: 200,
    borderRadius: SIZES.radius,
    backgroundColor: COLORS.border,
  },
  removeButton: {
    position: 'absolute',
    top: SIZES.sm,
    right: SIZES.sm,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.error,
    justifyContent: 'center',
    alignItems: 'center',
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.success,
    paddingVertical: SIZES.md,
    borderRadius: SIZES.radius,
  },
  submitButtonDisabled: {
    backgroundColor: COLORS.border,
  },
  submitButtonText: {
    fontSize: SIZES.md,
    fontWeight: '700',
    color: COLORS.white,
    marginLeft: SIZES.sm,
  },
  noteCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: COLORS.secondary + '10',
    marginHorizontal: SIZES.lg,
    marginTop: SIZES.lg,
    padding: SIZES.md,
    borderRadius: SIZES.radius,
  },
  noteText: {
    flex: 1,
    fontSize: SIZES.sm,
    color: COLORS.secondary,
    marginLeft: SIZES.sm,
    lineHeight: 20,
  },
  // Pending status styles
  pendingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SIZES.xl,
  },
  pendingIcon: {
    marginBottom: SIZES.lg,
  },
  pendingTitle: {
    fontSize: SIZES.xl,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: SIZES.sm,
  },
  pendingText: {
    fontSize: SIZES.md,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: SIZES.xl,
    lineHeight: 22,
  },
  statusCard: {
    backgroundColor: COLORS.white,
    padding: SIZES.lg,
    borderRadius: SIZES.radius,
    width: '100%',
    ...SHADOWS.small,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: SIZES.sm,
  },
  statusLabel: {
    fontSize: SIZES.md,
    color: COLORS.textSecondary,
  },
  statusValue: {
    fontSize: SIZES.md,
    color: COLORS.text,
  },
  statusBadge: {
    backgroundColor: COLORS.warning + '20',
    paddingHorizontal: SIZES.md,
    paddingVertical: SIZES.xs,
    borderRadius: SIZES.radius,
  },
  statusBadgeText: {
    fontSize: SIZES.sm,
    fontWeight: '600',
    color: COLORS.warning,
  },
  refreshButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: SIZES.xl,
    padding: SIZES.md,
  },
  refreshButtonText: {
    fontSize: SIZES.md,
    color: COLORS.primary,
    marginLeft: SIZES.sm,
  },
});
