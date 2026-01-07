import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { subscriptionApi } from '../services/api';
import { useAuth } from './AuthContext';

interface SubscriptionStatus {
  status: 'free_trial' | 'trial_expired' | 'payment_pending' | 'premium';
  has_access: boolean;
  trial_end_date: string | null;
  days_remaining: number | null;
  premium_price: number;
}

interface SubscriptionContextType {
  subscriptionStatus: SubscriptionStatus | null;
  isLoading: boolean;
  hasAccess: boolean;
  isPremium: boolean;
  isTrialExpired: boolean;
  isPaymentPending: boolean;
  daysRemaining: number;
  refreshSubscription: () => Promise<void>;
}

const defaultStatus: SubscriptionStatus = {
  status: 'free_trial',
  has_access: true,
  trial_end_date: null,
  days_remaining: 3,
  premium_price: 500
};

const SubscriptionContext = createContext<SubscriptionContextType | undefined>(undefined);

export const useSubscription = () => {
  const context = useContext(SubscriptionContext);
  if (context === undefined) {
    throw new Error('useSubscription must be used within a SubscriptionProvider');
  }
  return context;
};

interface SubscriptionProviderProps {
  children: ReactNode;
}

export const SubscriptionProvider: React.FC<SubscriptionProviderProps> = ({ children }) => {
  const { user, isAuthenticated } = useAuth();
  const [subscriptionStatus, setSubscriptionStatus] = useState<SubscriptionStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshSubscription = async () => {
    if (!user?.user_id) {
      setSubscriptionStatus(defaultStatus);
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      const response = await subscriptionApi.getStatus(user.user_id);
      setSubscriptionStatus(response.data);
    } catch (error) {
      console.error('Error fetching subscription status:', error);
      // Default to free trial on error
      setSubscriptionStatus(defaultStatus);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && user?.user_id) {
      refreshSubscription();
    } else {
      setSubscriptionStatus(null);
      setIsLoading(false);
    }
  }, [isAuthenticated, user?.user_id]);

  const hasAccess = subscriptionStatus?.has_access ?? true;
  const isPremium = subscriptionStatus?.status === 'premium';
  const isTrialExpired = subscriptionStatus?.status === 'trial_expired';
  const isPaymentPending = subscriptionStatus?.status === 'payment_pending';
  const daysRemaining = subscriptionStatus?.days_remaining ?? 0;

  return (
    <SubscriptionContext.Provider
      value={{
        subscriptionStatus,
        isLoading,
        hasAccess,
        isPremium,
        isTrialExpired,
        isPaymentPending,
        daysRemaining,
        refreshSubscription
      }}
    >
      {children}
    </SubscriptionContext.Provider>
  );
};

export default SubscriptionContext;
