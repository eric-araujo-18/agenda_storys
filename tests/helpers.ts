import type { Measure } from '../src/engine/calendarLayout';

/** Medição aproximada (testes sem canvas): proporcional ao número de caracteres. */
export const approxMeasure: Measure = (text, font) => text.length * font.size * (font.bold ? 0.62 : 0.56);
