import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../theme';
import { MIN_TOUCH } from '../tokens';
import { Text } from './Text';

export type ToastOptions = {
  message: string;
  /** Ex.: "Desfazer" depois de excluir. */
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
};

type ToastApi = { show: (options: ToastOptions) => void; hide: () => void };

const ToastContext = createContext<ToastApi>({ show: () => undefined, hide: () => undefined });

export function useToast(): ToastApi {
  return useContext(ToastContext);
}

/** Avisos curtos no rodapé, com ação opcional por alguns segundos. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<(ToastOptions & { id: number }) | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hide = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    setToast(null);
  }, []);

  const show = useCallback((options: ToastOptions) => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ ...options, id: Date.now() });
    AccessibilityInfo.announceForAccessibility(options.message);
    timer.current = setTimeout(() => setToast(null), options.durationMs ?? (options.actionLabel ? 6000 : 3500));
  }, []);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const api = useMemo(() => ({ show, hide }), [show, hide]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {toast ? <ToastView key={toast.id} toast={toast} onDone={hide} /> : null}
    </ToastContext.Provider>
  );
}

/** Altura da barra de abas (ou do botão no rodapé de uma folha) que o aviso não pode cobrir. */
const TOAST_LIFT = 72;

function ToastView({ toast, onDone }: { toast: ToastOptions; onDone: () => void }) {
  const { colors, radius, space, shadow } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Animated.View
      entering={FadeInDown}
      exiting={FadeOutDown}
      pointerEvents="box-none"
      // Acima da barra de abas e dos botões fixos no rodapé das folhas.
      style={{ position: 'absolute', start: 0, end: 0, bottom: insets.bottom + space.xl + TOAST_LIFT, alignItems: 'center' }}
    >
      <View
        accessibilityLiveRegion="polite"
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.md,
          maxWidth: 520,
          marginHorizontal: space.gutter,
          paddingStart: space.xl,
          paddingEnd: toast.actionLabel ? space.sm : space.xl,
          paddingVertical: space.sm,
          minHeight: MIN_TOUCH + space.sm,
          borderRadius: radius.pill,
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: colors.surfaceBorder,
          boxShadow: shadow.raised,
        }}
      >
        <Text variant="callout" style={{ flexShrink: 1 }}>
          {toast.message}
        </Text>
        {toast.actionLabel && toast.onAction ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={toast.actionLabel}
            onPress={() => {
              toast.onAction?.();
              onDone();
            }}
            style={{ minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: space.md }}
          >
            <Text variant="headline" tone="accent">
              {toast.actionLabel}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </Animated.View>
  );
}
