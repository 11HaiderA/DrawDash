import React, { useEffect } from 'react';
import {
  Fredoka_500Medium,
  Fredoka_600SemiBold,
  Fredoka_700Bold,
} from '@expo-google-fonts/fredoka';
import {
  Nunito_400Regular,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
} from '@expo-google-fonts/nunito';
import { useFonts } from 'expo-font';
import { Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LoadingErrorView } from '@/components/ui/LoadingErrorView';
import { AppProvider, useApp } from '@/context/AppContext';
import { Colors } from '@/theme';

void SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { isReady, loadError, retryInit } = useApp();
  const pathname = usePathname();
  const [fontsLoaded, fontError] = useFonts({
    Fredoka_500Medium,
    Fredoka_600SemiBold,
    Fredoka_700Bold,
    Nunito_400Regular,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
  });

  const startupDone = (fontsLoaded || Boolean(fontError)) && isReady;

  useEffect(() => {
    if (startupDone && (loadError || pathname !== '/')) {
      void SplashScreen.hideAsync();
    }
  }, [loadError, pathname, startupDone]);

  if (!startupDone) {
    return null;
  }

  if (loadError) {
    return <LoadingErrorView error={loadError} onRetry={retryInit} />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: Colors.pureWhite },
        animation: 'fade',
      }}
    />
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <AppProvider>
          <StatusBar style="dark" />
          <RootNavigator />
        </AppProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.pureWhite,
  },
});
