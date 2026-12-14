import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, ScrollView, View } from 'react-native';
import { Avatar, Button, Card, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import ThemeMenu from '@/components/ThemeMenu';
import { TEXTS } from '@/constants/texts';
import { useAppTheme } from '@/constants/theme';
import { useResponsive } from '@/hooks/useResponsive';
import { loadSimulations } from '@/lib/simulations';
import { styles } from '@/styles/index.styles';

type IconProps = { size: number };
// Fica sobre o fundo da marca (theme.colors.hero) nos dois temas.
const CalculatorIcon = (props: IconProps) => (
  <Avatar.Icon {...props} icon="calculator-variant-outline" color="#FFFFFF" style={{ backgroundColor: 'rgba(255,255,255,0.18)' }} />
);
const BookmarkIcon = (props: IconProps) => <Avatar.Icon {...props} icon="bookmark-multiple-outline" />;

export default function HomeScreen() {
  const router = useRouter();
  const theme = useAppTheme();
  const { isWide } = useResponsive();
  const [savedCount, setSavedCount] = useState<number | null>(null);

  useFocusEffect(
    useCallback(() => {
      loadSimulations()
        .then((simulations) => setSavedCount(simulations.length))
        .catch(() => setSavedCount(null));
    }, []),
  );

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <View style={styles.topBar}>
        <ThemeMenu />
      </View>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.hero}>
          <Image source={require('@/assets/images/logo.png')} style={styles.logo} accessibilityIgnoresInvertColors />
          <Text variant="displaySmall" style={[styles.title, { color: theme.colors.primary }]}>
            {TEXTS.APP_NAME.replace(/\+$/, '')}
            <Text style={{ color: theme.colors.brandAccent }}>+</Text>
          </Text>
          <Text variant="bodyLarge" style={[styles.subtitle, { color: theme.colors.onSurfaceVariant }]}>
            {TEXTS.APP_DESCRIPTION}
          </Text>
        </View>

        <View style={[styles.cards, isWide && styles.cardsWide]}>
          <Card mode="contained" style={[styles.card, isWide && styles.cardWide, { backgroundColor: theme.colors.hero }]} onPress={() => router.push('/loan/form')}>
            <Card.Title
              title={TEXTS.HOME_NEW_SIMULATION_TITLE}
              titleVariant="titleLarge"
              titleStyle={{ color: theme.colors.onHero }}
              left={CalculatorIcon}
            />
            <Card.Content>
              <Text variant="bodyMedium" style={{ color: theme.colors.onHeroMuted }}>
                {TEXTS.HOME_NEW_SIMULATION_DESCRIPTION}
              </Text>
            </Card.Content>
            <Card.Actions>
              <Button mode="contained" buttonColor={theme.colors.onHero} textColor={theme.colors.hero} icon="arrow-right" contentStyle={{ flexDirection: 'row-reverse' }} onPress={() => router.push('/loan/form')}>
                {TEXTS.BUTTON_START}
              </Button>
            </Card.Actions>
          </Card>

          <Card mode="elevated" style={[styles.card, isWide && styles.cardWide]} onPress={() => router.push('/loan/saved')}>
            <Card.Title
              title={TEXTS.HOME_SAVED_SIMULATIONS_TITLE}
              titleVariant="titleLarge"
              subtitle={savedCount === null ? undefined : TEXTS.HOME_SAVED_COUNT(savedCount)}
              left={BookmarkIcon}
            />
            <Card.Content>
              <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                {TEXTS.HOME_SAVED_SIMULATIONS_DESCRIPTION}
              </Text>
            </Card.Content>
            <Card.Actions>
              <Button mode="outlined" onPress={() => router.push('/loan/saved')}>
                {TEXTS.BUTTON_VIEW}
              </Button>
            </Card.Actions>
          </Card>
        </View>

        <Text variant="bodySmall" style={[styles.disclaimer, { color: theme.colors.onSurfaceVariant }]}>
          {TEXTS.HOME_DISCLAIMER}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
