import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useAppStore } from '../src/store/appStore';
import { COLORS } from '../src/constants/theme';

export default function RootLayout() {
  const initializeUser = useAppStore((state) => state.initializeUser);

  useEffect(() => {
    initializeUser();
  }, []);

  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: COLORS.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="flashcard-study" options={{ presentation: 'modal' }} />
        <Stack.Screen name="mock-test" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="quiz" options={{ presentation: 'fullScreenModal' }} />
      </Stack>
    </>
  );
}
