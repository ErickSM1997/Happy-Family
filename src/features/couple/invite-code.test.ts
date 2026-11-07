import { formatInviteCode, INVITE_ALPHABET, inviteLink, isCompleteInviteCode, normalizeInviteCode } from './invite-code';

test('normalizeInviteCode("abc-123 ") === "ABC123"', () => {
  expect(normalizeInviteCode('abc-123 ')).toBe('ABC123');
  expect(normalizeInviteCode(' xk 7 m2q\n')).toBe('XK7M2Q');
});

test('normalizeInviteCode finds the code inside a pasted link or message', () => {
  expect(normalizeInviteCode('https://convite.exemplo.com/c/abc234')).toBe('ABC234');
  expect(normalizeInviteCode('Vem comigo? Use o código XK7 M2Q, ou toque no link: https://x.com/c/XK7M2Q')).toBe('XK7M2Q');
});

test('formatInviteCode("ABC123") === "ABC 123"', () => {
  expect(formatInviteCode('ABC123')).toBe('ABC 123');
});

test('isCompleteInviteCode only accepts six characters from the alphabet', () => {
  expect(INVITE_ALPHABET).toHaveLength(31);
  expect(isCompleteInviteCode('XK7M2Q')).toBe(true);
  expect(isCompleteInviteCode('XK7M2')).toBe(false);
  expect(isCompleteInviteCode('XK7M2O')).toBe(false);
});

test('inviteLink builds <base>/c/<code> without double slashes', () => {
  expect(inviteLink('XK7M2Q', 'https://convite.exemplo.com/')).toBe('https://convite.exemplo.com/c/XK7M2Q');
});
