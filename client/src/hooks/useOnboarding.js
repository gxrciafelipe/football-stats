import { useCallback, useState } from 'react';

/** localStorage key remembering that the visitor closed the guide. */
export const ONBOARDING_KEY = 'action-zones:onboarding-dismissed';

// Storage can be missing or throw (private windows, blocked site data), so every access is
// guarded: without storage the guide simply shows again on the next visit.
function wasDismissed() {
  try {
    return window.localStorage.getItem(ONBOARDING_KEY) === '1';
  } catch {
    return false;
  }
}

function rememberDismissed() {
  try {
    window.localStorage.setItem(ONBOARDING_KEY, '1');
  } catch {
    // Nothing to do: the guide will show again next time
  }
}

/**
 * First-visit guide state: open on a first visit, closed once dismissed (and on later
 * visits), and reopenable at any time from the "How it works" button.
 */
export function useOnboarding() {
  const [open, setOpen] = useState(() => !wasDismissed());

  const dismiss = useCallback(() => {
    rememberDismissed();
    setOpen(false);
  }, []);
  const reopen = useCallback(() => setOpen(true), []);

  return { open, dismiss, reopen };
}
