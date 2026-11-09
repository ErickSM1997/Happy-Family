/**
 * Ilustrações originais do app: traço arredondado, formas simples e as duas cores do casal.
 * Decorativas: o texto ao lado diz o que importa, então ficam ocultas do leitor de tela.
 */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import { useTheme } from '../theme';

type IllustrationProps = { size?: number };

function useInk() {
  const { colors, scheme } = useTheme();
  return {
    line: colors.text,
    soft: colors.textMuted,
    one: colors.person1,
    two: colors.person2,
    accent: colors.accent,
    fillOpacity: scheme === 'dark' ? 0.32 : 0.28,
  };
}

function Frame({ size = 200, children }: IllustrationProps & { children: ReactNode }) {
  return (
    <View aria-hidden>
      <Svg width={size} height={size * 0.8} viewBox="0 0 200 160">
        <G strokeLinecap="round" strokeLinejoin="round" fill="none">
          {children}
        </G>
      </Svg>
    </View>
  );
}

/** Nosso espaço: uma casa com duas luzes na janela. */
export function IllustrationHome(props: IllustrationProps) {
  const ink = useInk();
  return (
    <Frame {...props}>
      <Path d="M30 140 H170" stroke={ink.soft} strokeWidth={3} />
      <Path d="M50 140 V78 L100 38 L150 78 V140" stroke={ink.line} strokeWidth={4} />
      <Path d="M128 60 V44 H140 V70" stroke={ink.line} strokeWidth={4} />
      <Circle cx={92} cy={96} r={16} fill={ink.one} fillOpacity={ink.fillOpacity + 0.2} />
      <Circle cx={108} cy={96} r={16} fill={ink.two} fillOpacity={ink.fillOpacity + 0.2} />
      <Rect x={74} y={78} width={52} height={36} rx={12} stroke={ink.line} strokeWidth={4} />
      <Path d="M88 140 V124 a12 12 0 0 1 24 0 V140" stroke={ink.line} strokeWidth={4} />
      <Path d="M146 30 c4 -6 12 -6 12 1 c0 6 -12 12 -12 12 c0 0 -12 -6 -12 -12 c0 -7 8 -7 12 -1z" fill={ink.accent} stroke={ink.accent} strokeWidth={2} />
    </Frame>
  );
}

/** Organizar a dois: uma lista com um item de cada um e um calendário. */
export function IllustrationPlan(props: IllustrationProps) {
  const ink = useInk();
  return (
    <Frame {...props}>
      <Rect x={36} y={28} width={92} height={112} rx={18} stroke={ink.line} strokeWidth={4} />
      <Circle cx={60} cy={62} r={10} fill={ink.one} fillOpacity={ink.fillOpacity + 0.3} />
      <Path d="M55 62 l4 4 l7 -8" stroke={ink.line} strokeWidth={3} />
      <Path d="M78 62 H110" stroke={ink.soft} strokeWidth={4} />
      <Circle cx={60} cy={92} r={10} fill={ink.two} fillOpacity={ink.fillOpacity + 0.3} />
      <Path d="M55 92 l4 4 l7 -8" stroke={ink.line} strokeWidth={3} />
      <Path d="M78 92 H104" stroke={ink.soft} strokeWidth={4} />
      <Circle cx={60} cy={120} r={10} stroke={ink.soft} strokeWidth={3} />
      <Path d="M78 120 H112" stroke={ink.soft} strokeWidth={4} />
      <Rect x={118} y={70} width={52} height={50} rx={12} fill={ink.accent} fillOpacity={0.18} stroke={ink.line} strokeWidth={4} />
      <Path d="M118 86 H170 M132 62 V76 M156 62 V76" stroke={ink.line} strokeWidth={4} />
      <Path d="M144 99 c3 -5 10 -5 10 1 c0 5 -10 10 -10 10 c0 0 -10 -5 -10 -10 c0 -6 7 -6 10 -1z" fill={ink.accent} stroke={ink.accent} strokeWidth={2} />
    </Frame>
  );
}

/** Rituais: dois balões de conversa que se encontram. */
export function IllustrationRitual(props: IllustrationProps) {
  const ink = useInk();
  return (
    <Frame {...props}>
      <Path
        d="M30 52 a22 22 0 0 1 22 -22 H102 a22 22 0 0 1 22 22 V74 a22 22 0 0 1 -22 22 H64 L44 112 V94 a22 22 0 0 1 -14 -20 z"
        fill={ink.one}
        fillOpacity={ink.fillOpacity}
        stroke={ink.line}
        strokeWidth={4}
      />
      <Path
        d="M170 88 a22 22 0 0 0 -22 -22 H98 a22 22 0 0 0 -22 22 V108 a22 22 0 0 0 22 22 H136 L156 146 V128 a22 22 0 0 0 14 -20 z"
        fill={ink.two}
        fillOpacity={ink.fillOpacity}
        stroke={ink.line}
        strokeWidth={4}
      />
      <Circle cx={60} cy={58} r={4} fill={ink.line} />
      <Circle cx={77} cy={58} r={4} fill={ink.line} />
      <Circle cx={94} cy={58} r={4} fill={ink.line} />
      <Path d="M123 92 c4 -7 14 -7 14 1 c0 8 -14 15 -14 15 c0 0 -14 -7 -14 -15 c0 -8 10 -8 14 -1z" fill={ink.accent} stroke={ink.accent} strokeWidth={2} />
    </Frame>
  );
}

/** Privacidade: um cadeado com fechadura de coração. */
export function IllustrationPrivacy(props: IllustrationProps) {
  const ink = useInk();
  return (
    <Frame {...props}>
      <Path d="M76 70 V52 a24 24 0 0 1 48 0 V70" stroke={ink.line} strokeWidth={5} />
      <Rect x={58} y={70} width={84} height={70} rx={20} fill={ink.one} fillOpacity={ink.fillOpacity} stroke={ink.line} strokeWidth={4} />
      <Path d="M100 98 c5 -8 16 -8 16 1 c0 9 -16 17 -16 17 c0 0 -16 -8 -16 -17 c0 -9 11 -9 16 -1z" fill={ink.two} fillOpacity={0.9} stroke={ink.line} strokeWidth={3} />
      <Path d="M40 40 v12 M34 46 h12" stroke={ink.accent} strokeWidth={3} />
      <Path d="M160 30 v10 M155 35 h10" stroke={ink.accent} strokeWidth={3} />
      <Path d="M166 110 v8 M162 114 h8" stroke={ink.soft} strokeWidth={3} />
    </Frame>
  );
}

/** Convite: um envelope a caminho, entre as duas luzes. */
export function IllustrationInvite(props: IllustrationProps) {
  const ink = useInk();
  return (
    <Frame {...props}>
      <Circle cx={28} cy={120} r={12} fill={ink.one} fillOpacity={ink.fillOpacity + 0.35} />
      <Circle cx={172} cy={44} r={12} fill={ink.two} fillOpacity={ink.fillOpacity + 0.35} />
      <Path d="M40 116 C70 100 70 60 100 60 C130 60 140 52 160 46" stroke={ink.soft} strokeWidth={3} strokeDasharray="2 9" />
      <Rect x={66} y={70} width={72} height={52} rx={12} fill={ink.accent} fillOpacity={0.16} stroke={ink.line} strokeWidth={4} />
      <Path d="M68 74 L102 100 L136 74" stroke={ink.line} strokeWidth={4} />
      <Path d="M102 108 c3 -5 10 -5 10 1 c0 5 -10 10 -10 10 c0 0 -10 -5 -10 -10 c0 -6 7 -6 10 -1z" fill={ink.accent} stroke={ink.accent} strokeWidth={2} />
    </Frame>
  );
}

/** Conectados: as duas luzes se encontram. */
export function IllustrationCelebrate(props: IllustrationProps) {
  const ink = useInk();
  return (
    <Frame {...props}>
      <Circle cx={84} cy={84} r={36} fill={ink.one} fillOpacity={ink.fillOpacity + 0.25} stroke={ink.line} strokeWidth={4} />
      <Circle cx={116} cy={84} r={36} fill={ink.two} fillOpacity={ink.fillOpacity + 0.25} stroke={ink.line} strokeWidth={4} />
      <Path d="M100 74 c4 -7 14 -7 14 1 c0 8 -14 15 -14 15 c0 0 -14 -7 -14 -15 c0 -8 10 -8 14 -1z" fill={ink.accent} stroke={ink.line} strokeWidth={3} />
      <Path d="M100 24 V36 M100 132 V144 M40 84 H28 M172 84 H160 M58 42 L50 34 M142 42 L150 34 M58 126 L50 134 M142 126 L150 134" stroke={ink.soft} strokeWidth={3} />
    </Frame>
  );
}

/** Agenda livre: um calendário com dois dias marcados, um de cada. */
export function IllustrationCalendar(props: IllustrationProps) {
  const ink = useInk();
  return (
    <Frame {...props}>
      <Rect x={40} y={34} width={120} height={104} rx={18} stroke={ink.line} strokeWidth={4} />
      <Path d="M40 62 H160 M70 24 V44 M130 24 V44" stroke={ink.line} strokeWidth={4} />
      <Circle cx={66} cy={86} r={4} fill={ink.soft} />
      <Circle cx={100} cy={86} r={4} fill={ink.soft} />
      <Circle cx={134} cy={86} r={11} fill={ink.one} fillOpacity={ink.fillOpacity + 0.3} />
      <Circle cx={66} cy={114} r={11} fill={ink.two} fillOpacity={ink.fillOpacity + 0.3} />
      <Circle cx={100} cy={114} r={4} fill={ink.soft} />
      <Path d="M134 108 c3 -5 10 -5 10 1 c0 5 -10 10 -10 10 c0 0 -10 -5 -10 -10 c0 -6 7 -6 10 -1z" fill={ink.accent} stroke={ink.accent} strokeWidth={2} />
    </Frame>
  );
}

/** Afazeres em dia: uma prancheta com dois itens feitos, um de cada. */
export function IllustrationTasks(props: IllustrationProps) {
  const ink = useInk();
  return (
    <Frame {...props}>
      <Rect x={52} y={30} width={96} height={114} rx={18} stroke={ink.line} strokeWidth={4} />
      <Rect x={80} y={22} width={40} height={18} rx={8} fill={ink.accent} fillOpacity={0.25} stroke={ink.line} strokeWidth={4} />
      <Circle cx={76} cy={70} r={10} fill={ink.one} fillOpacity={ink.fillOpacity + 0.3} />
      <Path d="M71 70 l4 4 l7 -8" stroke={ink.line} strokeWidth={3} />
      <Path d="M94 70 H128" stroke={ink.soft} strokeWidth={4} />
      <Circle cx={76} cy={100} r={10} fill={ink.two} fillOpacity={ink.fillOpacity + 0.3} />
      <Path d="M71 100 l4 4 l7 -8" stroke={ink.line} strokeWidth={3} />
      <Path d="M94 100 H122" stroke={ink.soft} strokeWidth={4} />
      <Path d="M150 46 l6 -10 M160 58 l12 -4 M156 72 l10 6" stroke={ink.accent} strokeWidth={3} />
    </Frame>
  );
}

/** Listas: uma sacola com dois itens saindo, um de cada. */
export function IllustrationLists(props: IllustrationProps) {
  const ink = useInk();
  return (
    <Frame {...props}>
      <Path d="M50 70 H150 L140 140 H60 Z" stroke={ink.line} strokeWidth={4} />
      <Path d="M78 70 V58 a22 22 0 0 1 44 0 V70" stroke={ink.line} strokeWidth={4} />
      <Rect x={70} y={40} width={22} height={44} rx={8} fill={ink.one} fillOpacity={ink.fillOpacity + 0.3} stroke={ink.line} strokeWidth={3} />
      <Circle cx={122} cy={58} r={16} fill={ink.two} fillOpacity={ink.fillOpacity + 0.3} stroke={ink.line} strokeWidth={3} />
      <Path d="M76 104 H124 M84 122 H116" stroke={ink.soft} strokeWidth={4} />
    </Frame>
  );
}
