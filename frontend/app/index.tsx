import { Redirect } from 'expo-router';
import { View, ActivityIndicator } from 'react-native';
import { useAuth } from '../src/context/AuthContext';
import { COLORS } from '../src/constants/theme';

export default function Index() {
  const { isAuthenticated, isLoading } = useAuth();

  console.log('Index - Auth state:', { isAuthenticated, isLoading });

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.background }}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (!isAuthenticated) {
    console.log('Redirecting to login from Index');
    return <Redirect href="/login" />;
  }

  console.log('Redirecting to tabs from Index');
  return <Redirect href="/(tabs)" />;
}
