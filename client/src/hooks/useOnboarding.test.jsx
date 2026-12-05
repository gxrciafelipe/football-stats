import { vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { ONBOARDING_KEY, useOnboarding } from './useOnboarding.js';

describe('useOnboarding', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('opens on a first visit and stays closed once dismissed', () => {
    const first = renderHook(() => useOnboarding());
    expect(first.result.current.open).toBe(true);

    act(() => first.result.current.dismiss());
    expect(first.result.current.open).toBe(false);
    expect(window.localStorage.getItem(ONBOARDING_KEY)).toBe('1');

    const later = renderHook(() => useOnboarding());
    expect(later.result.current.open).toBe(false);
  });

  it('can be reopened', () => {
    window.localStorage.setItem(ONBOARDING_KEY, '1');
    const { result } = renderHook(() => useOnboarding());

    act(() => result.current.reopen());
    expect(result.current.open).toBe(true);
  });

  it('still works when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const { result } = renderHook(() => useOnboarding());

    expect(result.current.open).toBe(true);
    act(() => result.current.dismiss());
    expect(result.current.open).toBe(false);
  });
});
