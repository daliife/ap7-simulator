export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'failed';

const CELLS = 10;

/** The left-lane share as a row of squares, like the bar on the result sign. */
export const emojiBar = (share: number): string => {
  const filled = Math.round(Math.min(1, Math.max(0, share)) * CELLS);
  return '🟨'.repeat(filled) + '⬛'.repeat(CELLS - filled);
};

/**
 * Opens the share sheet on phones and copies the message on computers.
 * The link is part of the text: given separately, many apps keep only the link.
 */
export const share = async (text: string): Promise<ShareResult> => {
  const message = `${text}\n👉 ${location.origin}${location.pathname}`;
  if (typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ text: message });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
      // Some browsers have the API but refuse to use it: copy instead.
    }
  }
  try {
    await navigator.clipboard.writeText(message);
    return 'copied';
  } catch {
    return 'failed';
  }
};
