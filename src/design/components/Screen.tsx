import { BlurTargetView } from 'expo-blur';
import { type ComponentRef, type ReactNode, useRef } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackdropProvider } from '../backdrop';
import { useTheme } from '../theme';
import { Glow } from './Glow';

export type ScreenProps = {
  children: ReactNode;
  /** Conteúdo rolável (padrão) ou fixo. */
  scroll?: boolean;
  /** Barra do topo (voltar, título, ações). */
  header?: ReactNode;
  /** Faixa acima do topo (ex.: sem internet). */
  banner?: ReactNode;
  /** Ações fixas no rodapé (ex.: botão principal do onboarding). */
  footer?: ReactNode;
  /** Centraliza o conteúdo na vertical. */
  centered?: boolean;
  /** Luz do par acesa no fundo (apagada no modo solo). */
  partnerLight?: boolean;
  mySlot?: 1 | 2;
  contentStyle?: StyleProp<ViewStyle>;
  /** Espaço extra no fim do conteúdo (ex.: barra de abas flutuante). */
  bottomInset?: number;
  testID?: string;
};

const MAX_CONTENT_WIDTH = 560;

/** Tela com o fundo das duas luzes, áreas seguras, teclado e largura máxima de leitura. */
export function Screen({
  children,
  scroll = true,
  header,
  banner,
  footer,
  centered = false,
  partnerLight = true,
  mySlot = 1,
  contentStyle,
  bottomInset = 0,
  testID,
}: ScreenProps) {
  const { colors, space } = useTheme();
  const insets = useSafeAreaInsets();
  const backdrop = useRef<ComponentRef<typeof View>>(null);

  const content = [
    styles.column,
    { paddingHorizontal: space.gutter },
    centered ? styles.centered : null,
    contentStyle,
  ];

  return (
    <View style={[styles.fill, { backgroundColor: colors.bg }]} testID={testID}>
      <BlurTargetView ref={backdrop} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Glow partnerLight={partnerLight} mySlot={mySlot} />
      </BlurTargetView>
      <BackdropProvider target={backdrop}>
        <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={{ paddingTop: insets.top }}>
            {banner}
            {header ? <View style={[styles.column, { paddingHorizontal: space.lg }]}>{header}</View> : null}
          </View>
          {scroll ? (
            <ScrollView
              style={styles.fill}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{
                flexGrow: 1,
                paddingTop: header ? space.sm : space.xxl,
                paddingBottom: (footer ? space.xl : insets.bottom + space.xxl) + bottomInset,
              }}
            >
              <View style={[content, styles.grow]}>{children}</View>
            </ScrollView>
          ) : (
            <View style={[content, styles.fill]}>{children}</View>
          )}
          {footer ? (
            <View
              style={[
                styles.column,
                { paddingHorizontal: space.gutter, paddingTop: space.md, paddingBottom: insets.bottom + space.lg, gap: space.sm },
              ]}
            >
              {footer}
            </View>
          ) : null}
        </KeyboardAvoidingView>
      </BackdropProvider>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  grow: { flexGrow: 1 },
  column: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' },
  centered: { justifyContent: 'center' },
});
