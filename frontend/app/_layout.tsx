import React, { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View, ActivityIndicator } from 'react-native';
import { useAppStore } from '../src/store/appStore';
import { COLORS } from '../src/constants/theme';
import { AuthProvider, useAuth } from '../src/context/AuthContext';
import { SubscriptionProvider, useSubscription } from '../src/context/SubscriptionContext';

function RootLayoutContent() {
  const { isAuthenticated, isLoading, user } = useAuth();
  const { isTrialExpired, hasAccess, isLoading: subscriptionLoading } = useSubscription();
  const { setUserId } = useAppStore();
  const router = useRouter();
  const segments = useSegments();

  // Sync auth user ID with app store
  useEffect(() => {
    if (user?.user_id) {
      setUserId(user.user_id);
    }
  }, [user?.user_id]);

  // Handle auth redirects
  useEffect(() => {
    console.log('Auth state:', { isAuthenticated, isLoading, segments });
    
    if (isLoading || subscriptionLoading) return;

    const inAuthGroup = segments[0] === 'login';
    const inPaymentScreen = segments[0] === 'payment';
    console.log('In auth group:', inAuthGroup, 'In payment screen:', inPaymentScreen);

    if (!isAuthenticated && !inAuthGroup) {
      // Redirect to login
      console.log('Redirecting to login...');
      router.replace('/login');
    } else if (isAuthenticated && inAuthGroup) {
      // Redirect to home
      console.log('Redirecting to home...');
      router.replace('/');
    }
  }, [isAuthenticated, isLoading, segments, subscriptionLoading]);

  if (isLoading || subscriptionLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.background }}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: COLORS.background },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="flashcard-study" options={{ presentation: 'modal' }} />
        <Stack.Screen name="mock-test" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="quiz" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="payment" options={{ presentation: 'modal' }} />
        <Stack.Screen name="admin" options={{ presentation: 'modal' }} />
        <Stack.Screen name="admin-cms" options={{ presentation: 'modal' }} />
        <Stack.Screen name="admin-users" options={{ presentation: 'modal' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <SubscriptionProvider>
        <RootLayoutContent />
      </SubscriptionProvider>
    </AuthProvider>
  );
}
