import { TextField } from '@/design';

/** "2000" → "20:00" enquanto a pessoa digita. */
export function maskTime(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
}

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  error?: string | null;
  testID?: string;
};

/** Hora no formato 24 h (HH:MM), digitada: funciona igual no celular e na web. */
export function TimeField({ label, value, onChange, placeholder, error, testID }: Props) {
  return (
    <TextField
      label={label}
      value={value}
      onChangeText={(text) => onChange(maskTime(text))}
      placeholder={placeholder}
      keyboardType="numbers-and-punctuation"
      maxLength={5}
      error={error}
      testID={testID}
    />
  );
}
