import { useCallback, useRef, type MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { recordSecretTap, type SecretTapState } from '../utils/adminHelpers';

/**
 * Invisible 5-tap/click shortcut attached to the brand logo.
 * Taps 1–4 behave identically to a normal link; the exact 5th rapid tap opens /admin/login.
 */
export function useSecretAdminShortcut(requiredTaps = 5, windowMs = 2500) {
  const navigate = useNavigate();
  const tapStateRef = useRef<SecretTapState>({ count: 0, lastTapAt: 0 });

  return useCallback(
    (event: MouseEvent<HTMLElement>) => {
      const { nextState, triggered } = recordSecretTap(tapStateRef.current, Date.now(), {
        requiredTaps,
        windowMs,
      });
      tapStateRef.current = nextState;
      if (triggered) {
        event.preventDefault();
        navigate('/admin/login');
      }
    },
    [navigate, requiredTaps, windowMs],
  );
}
