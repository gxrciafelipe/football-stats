import { vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useMediaQuery } from './useMediaQuery.js';

describe('useMediaQuery', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is false where matchMedia does not exist', () => {
    vi.stubGlobal('matchMedia', undefined);
    const { result } = renderHook(() => useMediaQuery('(max-width: 600px)'));
    expect(result.current).toBe(false);
  });

  it('follows the media query as it changes', () => {
    let listener;
    const list = {
      matches: true,
      addEventListener: (_type, fn) => {
        listener = fn;
      },
      removeEventListener: vi.fn(),
    };
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => list),
    );

    const { result, unmount } = renderHook(() => useMediaQuery('(max-width: 600px)'));
    expect(result.current).toBe(true);

    list.matches = false;
    act(() => listener());
    expect(result.current).toBe(false);

    unmount();
    expect(list.removeEventListener).toHaveBeenCalled();
  });
});
