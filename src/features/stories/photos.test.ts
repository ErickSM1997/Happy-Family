import { PhotoOfflineError, storyPhotoPath, uploadStoryPhoto } from './photos';

const mockUpload = jest.fn();
const mockResize = jest.fn();
const mockRender = jest.fn();
jest.mock('@/lib/supabase', () => ({
  supabase: { storage: { from: () => ({ upload: (...args: unknown[]) => mockUpload(...args) }) } },
}));
jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  ImageManipulator: {
    manipulate: () => ({
      resize: (size: unknown) => mockResize(size),
      renderAsync: async () => {
        mockRender();
        return { saveAsync: async () => ({ uri: 'file://small.jpg', width: 1600, height: 1067 }) };
      },
    }),
  },
}));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'foto-1' }));

beforeEach(() => {
  mockUpload.mockReset();
  mockResize.mockReset();
  mockRender.mockReset();
  global.fetch = jest.fn(async () => ({ arrayBuffer: async () => new ArrayBuffer(8) })) as unknown as typeof fetch;
});

test('a foto vai para a pasta do casal, reduzida, e devolve caminho e tamanho', async () => {
  mockUpload.mockResolvedValue({ error: null });
  const result = await uploadStoryPhoto({ coupleId: 'c1', storyId: 's1', uri: 'file://big.jpg', width: 3000, height: 2000 });
  expect(mockResize).toHaveBeenCalledWith({ width: 1600, height: null });
  expect(mockRender).toHaveBeenCalledTimes(1);
  expect(result).toEqual({ path: 'c1/stories/s1/foto-1.jpg', width: 1600, height: 1067 });
  expect(mockUpload.mock.calls[0][0]).toBe(storyPhotoPath('c1', 's1', 'foto-1'));
  expect(storyPhotoPath('c1', 's1', 'foto-1').split('/')[0]).toBe('c1');
});

test('sem internet: erro claro', async () => {
  mockUpload.mockRejectedValue(new TypeError('Network request failed'));
  await expect(uploadStoryPhoto({ coupleId: 'c1', storyId: 's1', uri: 'file://big.jpg' })).rejects.toBeInstanceOf(PhotoOfflineError);
});

test('foto pequena não é ampliada', async () => {
  mockUpload.mockResolvedValue({ error: null });
  await uploadStoryPhoto({ coupleId: 'c1', storyId: 's1', uri: 'file://small.jpg', width: 800, height: 1200 });
  expect(mockResize).not.toHaveBeenCalled();
});
