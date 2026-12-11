import { useEffect, useState } from 'react';

/**
 * Thumbnails of files picked in the browser (object URLs), freed when the selection changes or
 * the window closes. `imagesSeulement`: an empty string for a file that is not an image.
 */
export function useApercus(fichiers: readonly File[], imagesSeulement = false): string[] {
  const [apercus, setApercus] = useState<string[]>([]);
  useEffect(() => {
    const urls = fichiers.map((f) => (!imagesSeulement || f.type.startsWith('image/') ? URL.createObjectURL(f) : ''));
    // An object URL is a browser resource: it is created and freed here, which is what an effect
    // is for (synchronising with something outside React). Created during render, the URLs of the
    // second render of StrictMode would never be freed.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setApercus(urls);
    return () => urls.forEach((u) => u && URL.revokeObjectURL(u));
  }, [fichiers, imagesSeulement]);
  return apercus;
}
