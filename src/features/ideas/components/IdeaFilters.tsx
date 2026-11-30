import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, MultiChipGroup, Text, useTheme } from '@/design';

import { DURATIONS, type Duration, ENERGIES, type Energy, type IdeaFilters as Filters, type Place, PLACES } from '../catalog';

/** Filtros por tempo, energia e lugar (cada um com várias escolhas). */
export function IdeaFilters({ value, onChange }: { value: Filters; onChange: (value: Filters) => void }) {
  const { t } = useTranslation();
  const { space } = useTheme();
  const any = Boolean(value.duration?.length || value.energy?.length || value.place?.length);
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="footnote" tone="muted">
        {t('ideas:duration.label')}
      </Text>
      <MultiChipGroup<Duration>
        options={DURATIONS.map((d) => ({ value: d, label: t(`ideas:duration.${d}`) }))}
        values={value.duration ?? []}
        onChange={(duration) => onChange({ ...value, duration })}
        accessibilityLabel={t('ideas:duration.label')}
        testID="filter-duration"
      />
      <Text variant="footnote" tone="muted">
        {t('ideas:energy.label')}
      </Text>
      <MultiChipGroup<Energy>
        options={ENERGIES.map((e) => ({ value: e, label: t(`ideas:energy.${e}`) }))}
        values={value.energy ?? []}
        onChange={(energy) => onChange({ ...value, energy })}
        accessibilityLabel={t('ideas:energy.label')}
        testID="filter-energy"
      />
      <Text variant="footnote" tone="muted">
        {t('ideas:place.label')}
      </Text>
      <MultiChipGroup<Place>
        options={PLACES.map((p) => ({ value: p, label: t(`ideas:place.${p}`) }))}
        values={value.place ?? []}
        onChange={(place) => onChange({ ...value, place })}
        accessibilityLabel={t('ideas:place.label')}
        testID="filter-place"
      />
      {any ? <Button variant="ghost" label={t('ideas:filters.clear')} onPress={() => onChange({})} /> : null}
    </View>
  );
}
