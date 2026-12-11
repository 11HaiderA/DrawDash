import React, { useCallback } from 'react';
import { useRouter } from 'expo-router';
import DrawDashSplash from '@/components/brand/DrawDashSplash';
import { useApp } from '@/context/AppContext';

/**
 * Animated DrawDash splash intro entry screen.
 * Hands straight off from native SplashScreen and navigates to the home menu on completion or tap.
 */
export default function SplashIntroScreen() {
  const router = useRouter();
  const { markBrandIntroSeen } = useApp();

  const handleFinish = useCallback(() => {
    void markBrandIntroSeen();
    router.replace('/menu');
  }, [markBrandIntroSeen, router]);

  return <DrawDashSplash onFinish={handleFinish} />;
}
