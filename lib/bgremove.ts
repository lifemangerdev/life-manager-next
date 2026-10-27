/**
 * ✂️ Background remover: cuts the subject out of a photo, on this device (nothing is uploaded), and returns it as a
 * transparent PNG. The AI model (~40 MB) is downloaded the first time it's used and cached by the browser after that.
 */
export async function removeBg(src: Blob | string, onStep?: (msg: string) => void): Promise<Blob> {
  const { removeBackground } = await import('@imgly/background-removal');
  onStep?.('Getting the background remover ready…');
  return removeBackground(src, {
    output: { format: 'image/png' },
    progress: (key: string, current: number, total: number) => {
      if (key.startsWith('fetch') && total) onStep?.(`Downloading the background remover (first time only)… ${Math.round((current / total) * 100)}%`);
      else if (key.startsWith('compute')) onStep?.('Removing the background…');
    },
  });
}

/** A file name for the cut-out: "bag.jpg" → "bag (no background).png". */
export const cutoutName = (name: string) => `${String(name || 'photo').replace(/\.[a-z0-9]+$/i, '')} (no background).png`;
