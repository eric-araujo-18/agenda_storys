/**
 * Fontes embarcadas no aplicativo (funcionam offline e são idênticas na
 * prévia e na imagem exportada). Antes de compor qualquer arte, as fontes
 * usadas são carregadas explicitamente com document.fonts.load.
 */
import '@fontsource/montserrat/latin-400.css';
import '@fontsource/montserrat/latin-700.css';
import '@fontsource/montserrat/latin-400-italic.css';
import '@fontsource/montserrat/latin-700-italic.css';
import '@fontsource/poppins/latin-400.css';
import '@fontsource/poppins/latin-700.css';
import '@fontsource/poppins/latin-400-italic.css';
import '@fontsource/poppins/latin-700-italic.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/nunito/latin-400.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/raleway/latin-400.css';
import '@fontsource/raleway/latin-700.css';
import '@fontsource/oswald/latin-400.css';
import '@fontsource/oswald/latin-700.css';
import '@fontsource/bebas-neue/latin-400.css';
import '@fontsource/playfair-display/latin-400.css';
import '@fontsource/playfair-display/latin-700.css';
import '@fontsource/playfair-display/latin-400-italic.css';
import '@fontsource/playfair-display/latin-700-italic.css';
import '@fontsource/lora/latin-400.css';
import '@fontsource/lora/latin-700.css';
import '@fontsource/lora/latin-400-italic.css';
import '@fontsource/abril-fatface/latin-400.css';
import '@fontsource/great-vibes/latin-400.css';
import '@fontsource/dancing-script/latin-400.css';
import '@fontsource/dancing-script/latin-700.css';
import '@fontsource/pacifico/latin-400.css';

export interface FontInfo {
  family: string;
  label: string;
  category: 'Sem serifa' | 'Serifa' | 'Display' | 'Manuscrita';
  bold: boolean;
  italic: boolean;
}

export const FONTS: FontInfo[] = [
  { family: 'Montserrat', label: 'Montserrat', category: 'Sem serifa', bold: true, italic: true },
  { family: 'Poppins', label: 'Poppins', category: 'Sem serifa', bold: true, italic: true },
  { family: 'Inter', label: 'Inter', category: 'Sem serifa', bold: true, italic: false },
  { family: 'Nunito', label: 'Nunito', category: 'Sem serifa', bold: true, italic: false },
  { family: 'Raleway', label: 'Raleway', category: 'Sem serifa', bold: true, italic: false },
  { family: 'Oswald', label: 'Oswald', category: 'Display', bold: true, italic: false },
  { family: 'Bebas Neue', label: 'Bebas Neue', category: 'Display', bold: false, italic: false },
  { family: 'Abril Fatface', label: 'Abril Fatface', category: 'Display', bold: false, italic: false },
  { family: 'Playfair Display', label: 'Playfair Display', category: 'Serifa', bold: true, italic: true },
  { family: 'Lora', label: 'Lora', category: 'Serifa', bold: true, italic: true },
  { family: 'Great Vibes', label: 'Great Vibes', category: 'Manuscrita', bold: false, italic: false },
  { family: 'Dancing Script', label: 'Dancing Script', category: 'Manuscrita', bold: true, italic: false },
  { family: 'Pacifico', label: 'Pacifico', category: 'Manuscrita', bold: false, italic: false },
];

const FALLBACK: Record<FontInfo['category'], string> = {
  'Sem serifa': 'sans-serif',
  Serifa: 'serif',
  Display: 'sans-serif',
  Manuscrita: 'cursive',
};

export function fontInfo(family: string): FontInfo {
  return FONTS.find((f) => f.family === family) ?? FONTS[0];
}

/** Valor para a propriedade fontFamily do Konva/CSS, com fallback. */
export function cssFamily(family: string): string {
  return `"${family}", ${FALLBACK[fontInfo(family).category]}`;
}

/** Peso efetivo: famílias sem negrito usam sempre 400 (sem negrito sintético). */
export function effectiveBold(family: string, bold: boolean): boolean {
  return bold && fontInfo(family).bold;
}

export function effectiveItalic(family: string, italic: boolean): boolean {
  return italic && fontInfo(family).italic;
}

export function konvaFontStyle(family: string, bold: boolean, italic: boolean): string {
  const b = effectiveBold(family, bold);
  const i = effectiveItalic(family, italic);
  if (b && i) return 'italic bold';
  if (b) return 'bold';
  if (i) return 'italic';
  return 'normal';
}

export interface FontRequest {
  family: string;
  bold: boolean;
  italic: boolean;
}

const loaded = new Set<string>();

export function fontKey(r: FontRequest): string {
  return `${r.family}|${effectiveBold(r.family, r.bold) ? 7 : 4}|${effectiveItalic(r.family, r.italic) ? 'i' : 'n'}`;
}

export function isFontLoaded(r: FontRequest): boolean {
  return loaded.has(fontKey(r));
}

/** Carrega as fontes pedidas; resolve quando todas estiverem prontas para o canvas. */
export async function ensureFonts(requests: FontRequest[]): Promise<boolean> {
  if (typeof document === 'undefined' || !('fonts' in document)) return false;
  const pending = requests.filter((r) => !loaded.has(fontKey(r)));
  if (!pending.length) return false;
  await Promise.all(
    pending.map(async (r) => {
      const b = effectiveBold(r.family, r.bold);
      const i = effectiveItalic(r.family, r.italic);
      const spec = `${i ? 'italic ' : ''}${b ? 700 : 400} 48px "${r.family}"`;
      try {
        await document.fonts.load(spec, 'AÁÃÇáãçé0123456789:—');
        loaded.add(fontKey(r));
      } catch {
        /* fonte indisponível: o canvas usa a fonte de fallback */
      }
    }),
  );
  return true;
}
