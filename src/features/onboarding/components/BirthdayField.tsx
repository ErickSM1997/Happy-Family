import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text, TextField, useTheme } from '@/design';
import { onlyDigits } from '@/lib/digits';

import type { BirthdayParts } from '../birthday';

/** Aniversário opcional em três campos curtos (dia, mês, ano). */
export function BirthdayField({
  parts,
  onChange,
  invalid,
}: {
  parts: BirthdayParts;
  onChange: (parts: BirthdayParts) => void;
  invalid: boolean;
}) {
  const { t } = useTranslation('onboarding');
  const { space } = useTheme();
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="subhead" tone="muted">
        {t('profile.birthdayLabel')}
      </Text>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <TextField
            label={t('profile.birthdayDay')}
            value={parts.day}
            onChangeText={(v) => onChange({ ...parts, day: onlyDigits(v, 2) })}
            keyboardType="number-pad"
            inputMode="numeric"
            maxLength={2}
            autoComplete="birthdate-day"
          />
        </View>
        <View style={{ flex: 1 }}>
          <TextField
            label={t('profile.birthdayMonth')}
            value={parts.month}
            onChangeText={(v) => onChange({ ...parts, month: onlyDigits(v, 2) })}
            keyboardType="number-pad"
            inputMode="numeric"
            maxLength={2}
            autoComplete="birthdate-month"
          />
        </View>
        <View style={{ flex: 1.4 }}>
          <TextField
            label={t('profile.birthdayYear')}
            value={parts.year}
            onChangeText={(v) => onChange({ ...parts, year: onlyDigits(v, 4) })}
            keyboardType="number-pad"
            inputMode="numeric"
            maxLength={4}
            autoComplete="birthdate-year"
          />
        </View>
      </View>
      {invalid ? (
        <Text variant="footnote" tone="danger" accessibilityLiveRegion="polite">
          {t('profile.birthdayInvalid')}
        </Text>
      ) : null}
    </View>
  );
}
