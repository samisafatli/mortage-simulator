import { useState } from 'react';
import { Appbar, IconButton, Menu } from 'react-native-paper';

import { TEXTS } from '@/constants/texts';
import { useThemePreference, type ThemePreference } from '@/contexts/ThemePreference';

const OPTIONS: { value: ThemePreference; label: string; icon: string }[] = [
  { value: 'system', label: TEXTS.THEME_SYSTEM, icon: 'theme-light-dark' },
  { value: 'light', label: TEXTS.THEME_LIGHT, icon: 'white-balance-sunny' },
  { value: 'dark', label: TEXTS.THEME_DARK, icon: 'weather-night' },
];

type ThemeMenuProps = Readonly<{
  /** Dentro de um Appbar usa Appbar.Action; fora dele, um IconButton comum. */
  inAppbar?: boolean;
}>;

/** Botão que abre a escolha de tema: sistema, claro ou escuro. */
export default function ThemeMenu({ inAppbar = false }: ThemeMenuProps) {
  const { preference, setPreference, isDark } = useThemePreference();
  const [visible, setVisible] = useState(false);

  const icon = isDark ? 'weather-night' : 'white-balance-sunny';
  const open = () => setVisible(true);
  const anchor = inAppbar ? (
    <Appbar.Action icon={icon} onPress={open} accessibilityLabel={TEXTS.THEME_TITLE} />
  ) : (
    <IconButton icon={icon} onPress={open} accessibilityLabel={TEXTS.THEME_TITLE} />
  );

  return (
    <Menu visible={visible} onDismiss={() => setVisible(false)} anchor={anchor} anchorPosition="bottom">
      {OPTIONS.map((option) => (
        <Menu.Item
          key={option.value}
          leadingIcon={option.icon}
          trailingIcon={preference === option.value ? 'check' : undefined}
          title={option.label}
          onPress={() => {
            setPreference(option.value);
            setVisible(false);
          }}
        />
      ))}
    </Menu>
  );
}
