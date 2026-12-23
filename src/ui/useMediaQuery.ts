import { useEffect, useState } from 'react';

export function useMediaQuery(q: string) {
  const [match, setMatch] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const on = () => setMatch(m.matches);
    on();
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, [q]);
  return match;
}

/** Mesmo ponto de quebra do editor: abaixo disso, painel inferior e edição de texto no topo. */
export const DESKTOP_QUERY = '(min-width: 1024px)';

export function useIsDesktop() {
  return useMediaQuery(DESKTOP_QUERY);
}
