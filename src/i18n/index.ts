import { es, type Dictionary } from './es.ts';
import { en } from './en.ts';

export type { Dictionary };
export type Locale = 'es' | 'en';

const dictionaries: Record<Locale, Dictionary> = { es, en };

export const useCopy = (locale: string | undefined): Dictionary => dictionaries[locale === 'en' ? 'en' : 'es'];
