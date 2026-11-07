import { fireEvent, render, screen } from '@testing-library/react-native';

import { DateOfStartPicker, type DateOfStartPickerLabels } from './DateOfStartPicker';

const labels: DateOfStartPickerLabels = {
  chooseYear: 'Em que ano?',
  chooseMonth: 'Em que mês?',
  chooseDay: 'Em que dia?',
  year: 'Ano',
  month: 'Mês',
  day: 'Dia',
  decade: (start) => `Anos ${start}`,
};

const renderPicker = (onChange = jest.fn(), value: string | null = null) =>
  render(<DateOfStartPicker value={value} onChange={onChange} today="2026-11-07" locale="pt-BR" labels={labels} />);

test('picker reaches a date in the 1970s in four taps', async () => {
  const onChange = jest.fn();
  await renderPicker(onChange);
  await fireEvent.press(screen.getByRole('button', { name: 'Anos 1970' }));
  await fireEvent.press(screen.getByRole('button', { name: '1975' }));
  await fireEvent.press(screen.getByRole('button', { name: 'março de 1975' }));
  await fireEvent.press(screen.getByRole('button', { name: '1 de março de 1975' }));
  expect(onChange).toHaveBeenCalledWith('1975-03-01');
});

test('future years, months and days are blocked', async () => {
  const onChange = jest.fn();
  await renderPicker(onChange);
  expect(screen.queryByRole('button', { name: '2027' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: '2026' }));
  expect(screen.getByRole('button', { name: 'dezembro de 2026' }).props.accessibilityState).toMatchObject({ disabled: true });
  await fireEvent.press(screen.getByRole('button', { name: 'novembro de 2026' }));
  expect(screen.getByRole('button', { name: '8 de novembro de 2026' }).props.accessibilityState).toMatchObject({
    disabled: true,
  });
  await fireEvent.press(screen.getByRole('button', { name: '8 de novembro de 2026' }));
  expect(onChange).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: '7 de novembro de 2026' }));
  expect(onChange).toHaveBeenCalledWith('2026-11-07');
});

test('february has 29 days only in leap years', async () => {
  await renderPicker();
  await fireEvent.press(screen.getByRole('button', { name: 'Anos 2010' }));
  await fireEvent.press(screen.getByRole('button', { name: '2016' }));
  await fireEvent.press(screen.getByRole('button', { name: 'fevereiro de 2016' }));
  expect(screen.getByRole('button', { name: '29 de fevereiro de 2016' })).toBeTruthy();

  await fireEvent.press(screen.getByRole('button', { name: /^Ano/ }));
  await fireEvent.press(screen.getByRole('button', { name: 'Anos 2010' }));
  await fireEvent.press(screen.getByRole('button', { name: '2015' }));
  await fireEvent.press(screen.getByRole('button', { name: 'fevereiro de 2015' }));
  expect(screen.queryByRole('button', { name: '29 de fevereiro de 2015' })).toBeNull();
});

test('an existing value opens on its month with the day selected', async () => {
  await renderPicker(jest.fn(), '2021-03-14');
  expect(screen.getByRole('button', { name: '14 de março de 2021' }).props.accessibilityState).toMatchObject({
    selected: true,
  });
});
