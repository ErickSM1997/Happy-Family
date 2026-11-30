import { PhotoOfflineError, storyPhotoPath, uploadStoryPhoto } from './photos';

const mockUpload = jest.fn();
jest.mock('@/lib/supabase', () => ({
  supabase: { storage: { from: () => ({ upload: (...args: unknown[]) => mockUpload(...args) }) } },
}));
jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  ImageManipulator: {
    manipulate: () => ({
      resize: jest.fn(),
      renderAsync: async () => ({ width: 3000, height: 2000, saveAsync: async () => ({ uri: 'file://small.jpg', width: 1600, height: 1067 }) }),
    }),
  },
}));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'foto-1' }));

beforeEach(() => {
  mockUpload.mockReset();
  global.fetch = jest.fn(async () => ({ arrayBuffer: async () => new ArrayBuffer(8) })) as unknown as typeof fetch;
});

test('a foto vai para a pasta do casal, reduzida, e devolve caminho e tamanho', async () => {
  mockUpload.mockResolvedValue({ error: null });
  const result = await uploadStoryPhoto({ coupleId: 'c1', storyId: 's1', uri: 'file://big.jpg' });
  expect(result).toEqual({ path: 'c1/stories/s1/foto-1.jpg', width: 1600, height: 1067 });
  expect(mockUpload.mock.calls[0][0]).toBe(storyPhotoPath('c1', 's1', 'foto-1'));
  expect(storyPhotoPath('c1', 's1', 'foto-1').split('/')[0]).toBe('c1');
});

test('sem internet: erro claro', async () => {
  mockUpload.mockRejectedValue(new TypeError('Network request failed'));
  await expect(uploadStoryPhoto({ coupleId: 'c1', storyId: 's1', uri: 'file://big.jpg' })).rejects.toBeInstanceOf(PhotoOfflineError);
});
