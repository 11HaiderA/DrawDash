import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Colors, Spacing, Typography } from '@/theme';
import { Button } from './Button';
import { Card } from './Card';
import { NotebookBackground } from './NotebookBackground';

interface LoadingErrorViewProps {
  error?: string | null;
  onRetry?: () => void;
  message?: string;
}

/**
 * Dedicated Loading & Recoverable Error state screen (GDD Section 3, item 11).
 */
export function LoadingErrorView({
  error,
  onRetry,
  message = 'Preparing your notebook playground...',
}: LoadingErrorViewProps) {
  return (
    <NotebookBackground>
      <View style={styles.container}>
        <Card style={styles.card}>
          {error ? (
            <>
              <Text style={styles.errorTitle}>Something slipped off the page</Text>
              <Text style={styles.body}>{error}</Text>
              {onRetry ? (
                <Button label="Try Again" onPress={onRetry} variant="primary" />
              ) : null}
            </>
          ) : (
            <>
              <ActivityIndicator size="large" color={Colors.brightSkyCyan} />
              <Text style={styles.loadingTitle}>DrawDash</Text>
              <Text style={styles.body}>{message}</Text>
            </>
          )}
        </Card>
      </View>
    </NotebookBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.xl,
  },
  loadingTitle: {
    ...Typography.h2,
    color: Colors.deepCeruleanTeal,
  },
  errorTitle: {
    ...Typography.h2,
    color: Colors.bubblegumPink,
    textAlign: 'center',
  },
  body: {
    ...Typography.body,
    color: Colors.blackMuted,
    textAlign: 'center',
  },
});
