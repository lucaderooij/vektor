import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../../shared/settings.ts';
import { MIRROR_KEY, readMirror, writeMirror } from './mirror.ts';

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => {
      data.clear();
    },
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => {
      data.delete(key);
    },
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

describe('the settings mirror on this device', () => {
  it('reads back what was written', () => {
    const storage = memoryStorage();
    const settings = { ...DEFAULT_SETTINGS, theme: 'light', language: 'nl' } as const;
    writeMirror(settings, storage);
    expect(readMirror(storage)).toEqual(settings);
  });

  it('is empty before anything is written', () => {
    expect(readMirror(memoryStorage())).toBeNull();
  });

  it.each([['not json'], ['{"theme":"pink"}'], ['null'], ['[]']])(
    'ignores a broken value: %s',
    (raw) => {
      const storage = memoryStorage();
      storage.setItem(MIRROR_KEY, raw);
      expect(readMirror(storage)).toBeNull();
    },
  );

  it('survives storage that throws (private mode)', () => {
    const throwing = memoryStorage();
    throwing.getItem = () => {
      throw new Error('blocked');
    };
    throwing.setItem = () => {
      throw new Error('blocked');
    };
    expect(readMirror(throwing)).toBeNull();
    expect(() => {
      writeMirror(DEFAULT_SETTINGS, throwing);
    }).not.toThrow();
  });
});
