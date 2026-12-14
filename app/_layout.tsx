import { ThemeProvider } from 'expo-router/react-navigation';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { PaperProvider } from 'react-native-paper';

import { darkTheme, lightTheme, navigationTheme } from '@/constants/theme';
import { ThemePreferenceProvider, useThemePreference } from '@/contexts/ThemePreference';
import { registerServiceWorker } from '@/lib/registerServiceWorker';
import { revealWebApp } from '@/lib/webBoot';
import { applyWebScrollbars } from '@/lib/webScrollbars';

export default function RootLayout() {
  useEffect(registerServiceWorker, []);

  return (
    <ThemePreferenceProvider>
      <ThemedApp />
    </ThemePreferenceProvider>
  );
}

function ThemedApp() {
  const { isDark, ready } = useThemePreference();
  const theme = isDark ? darkTheme : lightTheme;

  useEffect(() => applyWebScrollbars(theme.colors.outlineVariant, theme.colors.outline), [theme]);
  useEffect(() => {
    if (ready) revealWebApp(isDark);
  }, [ready, isDark]);

  return (
    <PaperProvider theme={theme}>
      <ThemeProvider value={navigationTheme(theme)}>
        <StatusBar style={theme.dark ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: theme.colors.background },
          }}
        />
      </ThemeProvider>
    </PaperProvider>
  );
}
