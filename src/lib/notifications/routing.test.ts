import { notificationUrl } from './routing';

test('só abre caminhos do próprio app', () => {
  expect(notificationUrl({ url: '/task/123' })).toBe('/task/123');
  expect(notificationUrl({ url: '/event/9?date=2026-12-01' })).toBe('/event/9?date=2026-12-01');
  expect(notificationUrl({ url: 'https://exemplo.com' })).toBeNull();
  expect(notificationUrl({ url: '//exemplo.com/x' })).toBeNull();
  expect(notificationUrl({})).toBeNull();
  expect(notificationUrl(undefined)).toBeNull();
});
