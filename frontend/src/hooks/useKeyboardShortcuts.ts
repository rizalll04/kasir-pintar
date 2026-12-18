import { useEffect } from 'react';

interface ShortcutHandlers {
  onF2?: () => void;
  onF8?: () => void;
  onEscape?: () => void;
}

export function useKeyboardShortcuts({ onF2, onF8, onEscape }: ShortcutHandlers) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        onF2?.();
      } else if (e.key === 'F8') {
        e.preventDefault();
        onF8?.();
      } else if (e.key === 'Escape') {
        onEscape?.();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onF2, onF8, onEscape]);
}
