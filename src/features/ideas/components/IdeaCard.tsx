import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text, useTheme } from '@/design';
import type { IdeaCardRow } from '@/lib/powersync/schema';

import { ideaContent } from '../catalog';

/** Pílulas de tempo, energia, lugar e custo de um cartão. */
export function IdeaTags({ card }: { card: Pick<IdeaCardRow, 'duration' | 'energy' | 'place' | 'cost'> }) {
  const { t } = useTranslation();
  const { colors, radius, space } = useTheme();
  const tags = [
    card.duration ? t(`ideas:duration.${card.duration}`) : null,
    card.energy ? t(`ideas:energy.${card.energy}`) : null,
    card.place ? t(`ideas:place.${card.place}`) : null,
    card.cost ? t(`ideas:cost.${card.cost}`) : null,
  ].filter((tag): tag is string => Boolean(tag));
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
      {tags.map((tag) => (
        <View
          key={tag}
          style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: colors.surfaceBorder, paddingHorizontal: space.sm, paddingVertical: space.xxs }}
        >
          <Text variant="caption">{tag}</Text>
        </View>
      ))}
    </View>
  );
}

/** O cartão inteiro: título, por que funciona e como fazer. */
export function IdeaCardBody({ card, full = true }: { card: IdeaCardRow; full?: boolean }) {
  const { t, i18n } = useTranslation();
  const { space } = useTheme();
  const content = ideaContent(card, i18n.language);
  return (
    <View style={{ gap: space.md }}>
      <Text variant="title2">{content.title}</Text>
      <IdeaTags card={card} />
      <View style={{ gap: space.xxs }}>
        <Text variant="footnote" tone="muted">
          {t('ideas:card.why')}
        </Text>
        <Text>{content.why}</Text>
      </View>
      {full ? (
        <View style={{ gap: space.xxs }}>
          <Text variant="footnote" tone="muted">
            {t('ideas:card.how')}
          </Text>
          <Text>{content.how}</Text>
        </View>
      ) : null}
    </View>
  );
}
