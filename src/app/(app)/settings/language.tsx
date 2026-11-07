import { router } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { GlassCard, ScreenHeader, Text, useTheme, useToast } from '@/design';
import { MIN_TOUCH } from '@/design/tokens';
import { updateProfile } from '@/features/couple/couple-api';
import { AppScreen } from '@/features/shell/AppScreen';
import { useMe } from '@/features/shell/useMe';
import { availableLanguages, setLanguage } from '@/lib/i18n';

export default function LanguageScreen() {
  const { t, i18n } = useTranslation();
  const { colors, space } = useTheme();
  const toast = useToast();
  const { data, refresh } = useMe();

  const choose = async (language: string) => {
    if (language === i18n.language) return;
    await setLanguage(language);
    if (data) await updateProfile(data.userId, { locale: language });
    await refresh();
    toast.show({ message: t('profile:language.changed') });
  };

  return (
    <AppScreen
      partnerLight={Boolean(data?.partner)}
      mySlot={data?.couple?.mySlot ?? 1}
      header={<ScreenHeader onBack={() => router.back()} backLabel={t('common:actions.back')} title={t('profile:language.title')} />}
    >
      <View style={{ gap: space.lg }}>
        <GlassCard padding={space.sm}>
          <View accessibilityRole="radiogroup" accessibilityLabel={t('profile:language.title')}>
            {availableLanguages().map((language) => {
              const selected = language === i18n.language;
              return (
                <Pressable
                  key={language}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={t(`common:languages.${language}`)}
                  onPress={() => choose(language)}
                  style={{
                    minHeight: Math.max(56, MIN_TOUCH),
                    flexDirection: 'row',
                    alignItems: 'center',
                    paddingHorizontal: space.md,
                    gap: space.md,
                  }}
                >
                  <Text variant="body" style={{ flex: 1 }}>
                    {t(`common:languages.${language}`)}
                  </Text>
                  {selected ? <Check size={22} color={colors.accentInk} strokeWidth={2.4} /> : null}
                </Pressable>
              );
            })}
          </View>
        </GlassCard>
        <Text variant="footnote" tone="muted">
          {t('profile:language.body')}
        </Text>
      </View>
    </AppScreen>
  );
}
