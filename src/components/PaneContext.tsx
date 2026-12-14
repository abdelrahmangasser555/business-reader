import { createContext, useContext, type RefObject } from 'react';

export interface PaneApi {
  path: string;
  isFocus: boolean;
  /** URL hash, only for the focused pane. */
  hash: string;
  paneRef: RefObject<HTMLElement | null>;
  /** Open a page referenced from this pane on top of it. */
  open: (path: string, hash?: string) => void;
  /** Update the URL hash (scroll anchor) without adding history. */
  replaceHash: (hash: string) => void;
}

export const PaneContext = createContext<PaneApi | null>(null);

export function usePane(): PaneApi {
  const ctx = useContext(PaneContext);
  if (!ctx) throw new Error('usePane must be used within a pane');
  return ctx;
}

export function usePaneOptional(): PaneApi | null {
  return useContext(PaneContext);
}
