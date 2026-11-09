import { Check } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { useTheme } from '../theme';
import { MIN_TOUCH } from '../tokens';
import { Text } from './Text';

export type CheckboxProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  /** Conteúdo extra abaixo do rótulo (ex.: link para ler o documento). */
  children?: ReactNode;
  /** Mostra, mas não deixa mudar (ex.: tipo de aviso com a chave geral desligada). */
  disabled?: boolean;
  testID?: string;
};

export function Checkbox({ checked, onChange, label, children, disabled, testID }: CheckboxProps) {
  const { colors, radius, space } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'flex-start' }}>
      <Pressable
        testID={testID}
        accessibilityRole="checkbox"
        accessibilityState={{ checked, disabled: Boolean(disabled) }}
        accessibilityLabel={label}
        disabled={disabled}
        onPress={() => onChange(!checked)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, flex: 1, minHeight: MIN_TOUCH, opacity: disabled ? 0.45 : 1 }}
      >
        <View
          style={{
            width: 28,
            height: 28,
            borderRadius: radius.field / 2,
            borderWidth: 2,
            borderColor: checked ? colors.accent : colors.textMuted,
            backgroundColor: checked ? colors.accent : 'transparent',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {checked ? <Check size={18} color={colors.onAccent} strokeWidth={3} /> : null}
        </View>
        <View style={{ flex: 1, gap: space.xxs }}>
          <Text variant="body">{label}</Text>
          {children}
        </View>
      </Pressable>
    </View>
  );
}
