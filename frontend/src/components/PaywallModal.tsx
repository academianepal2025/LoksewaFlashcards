import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { COLORS, SIZES, SHADOWS } from '../constants/theme';
import { useSubscription } from '../context/SubscriptionContext';

interface PaywallModalProps {
  visible: boolean;
  onClose: () => void;
  featureName?: string;
}

export const PaywallModal: React.FC<PaywallModalProps> = ({ 
  visible, 
  onClose, 
  featureName = 'this feature' 
}) => {
  const router = useRouter();
  const { daysRemaining, isTrialExpired, isPaymentPending } = useSubscription();

  const handleUpgrade = () => {
    onClose();
    router.push('/payment');
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Feather name="x" size={24} color={COLORS.textSecondary} />
          </TouchableOpacity>

          <View style={styles.iconContainer}>
            <Feather name="lock" size={48} color={COLORS.primary} />
          </View>

          <Text style={styles.title}>
            {isTrialExpired ? 'Trial Expired' : 'Premium Feature'}
          </Text>
          
          <Text style={styles.description}>
            {isPaymentPending 
              ? 'Your payment is under review. You\'ll get access once it\'s verified.'
              : isTrialExpired 
                ? `Your free trial has ended. Upgrade to premium to continue using ${featureName}.`
                : `Upgrade to premium to access ${featureName} and all other features.`
            }
          </Text>

          {!isPaymentPending && (
            <>
              <View style={styles.priceContainer}>
                <Text style={styles.priceLabel}>Lifetime Access</Text>
                <Text style={styles.price}>Rs. 500</Text>
                <Text style={styles.priceSubtext}>One-time payment</Text>
              </View>

              <View style={styles.features}>
                {[
                  'Unlimited Flashcard Reviews',
                  'All 25 Mock Tests',
                  'All 25 Quick Quizzes',
                  'Detailed Analytics',
                ].map((feature, index) => (
                  <View key={index} style={styles.featureRow}>
                    <Feather name="check" size={16} color={COLORS.success} />
                    <Text style={styles.featureText}>{feature}</Text>
                  </View>
                ))}
              </View>
            </>
          )}

          <TouchableOpacity style={styles.upgradeButton} onPress={handleUpgrade}>
            <Text style={styles.upgradeButtonText}>
              {isPaymentPending ? 'Check Payment Status' : 'Upgrade Now'}
            </Text>
          </TouchableOpacity>

          {!isPaymentPending && !isTrialExpired && (
            <Text style={styles.trialText}>
              {daysRemaining} days left in your free trial
            </Text>
          )}
        </View>
      </View>
    </Modal>
  );
};

// Hook to easily use paywall check
export const usePaywall = () => {
  const { hasAccess, isTrialExpired, isPaymentPending } = useSubscription();
  const [showPaywall, setShowPaywall] = React.useState(false);

  const checkAccess = (callback?: () => void) => {
    if (!hasAccess) {
      setShowPaywall(true);
      return false;
    }
    callback?.();
    return true;
  };

  return {
    hasAccess,
    showPaywall,
    setShowPaywall,
    checkAccess,
    isTrialExpired,
    isPaymentPending,
  };
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: SIZES.radiusLg,
    borderTopRightRadius: SIZES.radiusLg,
    padding: SIZES.xl,
    paddingBottom: SIZES.xxl,
  },
  closeButton: {
    position: 'absolute',
    top: SIZES.md,
    right: SIZES.md,
    padding: SIZES.sm,
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.primary + '15',
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginBottom: SIZES.lg,
  },
  title: {
    fontSize: SIZES.xl,
    fontWeight: '700',
    color: COLORS.text,
    textAlign: 'center',
    marginBottom: SIZES.sm,
  },
  description: {
    fontSize: SIZES.md,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: SIZES.lg,
  },
  priceContainer: {
    alignItems: 'center',
    marginBottom: SIZES.lg,
  },
  priceLabel: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
  },
  price: {
    fontSize: 32,
    fontWeight: '700',
    color: COLORS.primary,
    marginVertical: SIZES.xs,
  },
  priceSubtext: {
    fontSize: SIZES.sm,
    color: COLORS.textLight,
  },
  features: {
    marginBottom: SIZES.lg,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SIZES.xs,
  },
  featureText: {
    fontSize: SIZES.md,
    color: COLORS.text,
    marginLeft: SIZES.sm,
  },
  upgradeButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: SIZES.md,
    borderRadius: SIZES.radius,
    alignItems: 'center',
  },
  upgradeButtonText: {
    fontSize: SIZES.md,
    fontWeight: '700',
    color: COLORS.white,
  },
  trialText: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: SIZES.md,
  },
});

export default PaywallModal;
