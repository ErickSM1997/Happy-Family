import { composeBirthday, splitBirthday } from './birthday';

const today = '2026-11-07';

test('all empty means no birthday (it is optional)', () => {
  expect(composeBirthday({ day: '', month: '', year: '' }, today)).toEqual({ value: null, valid: true });
});

test('a real date becomes AAAA-MM-DD', () => {
  expect(composeBirthday({ day: '1', month: '2', year: '1994' }, today)).toEqual({ value: '1994-02-01', valid: true });
  expect(composeBirthday({ day: '29', month: '02', year: '1996' }, today)).toEqual({ value: '1996-02-29', valid: true });
});

test('impossible, partial, future or too old dates are invalid', () => {
  expect(composeBirthday({ day: '31', month: '02', year: '1994' }, today).valid).toBe(false);
  expect(composeBirthday({ day: '29', month: '02', year: '1995' }, today).valid).toBe(false);
  expect(composeBirthday({ day: '10', month: '', year: '1994' }, today).valid).toBe(false);
  expect(composeBirthday({ day: '08', month: '11', year: '2026' }, today).valid).toBe(false);
  expect(composeBirthday({ day: '01', month: '01', year: '1899' }, today).valid).toBe(false);
});

test('splitBirthday fills the fields back from a saved date', () => {
  expect(splitBirthday('1994-02-01')).toEqual({ day: '01', month: '02', year: '1994' });
  expect(splitBirthday(null)).toEqual({ day: '', month: '', year: '' });
});
