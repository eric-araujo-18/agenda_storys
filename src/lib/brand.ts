export interface Brand {
  logoAssetId: string | null;
  professionalName: string;
  companyName: string;
  instagram: string;
  whatsapp: string;
  address: string;
  extraInfo: string;
  watermark: string;
  colors: { primary: string; secondary: string; text: string };
  font: string;
}

export const EMPTY_BRAND: Brand = {
  logoAssetId: null,
  professionalName: '',
  companyName: '',
  instagram: '',
  whatsapp: '',
  address: '',
  extraInfo: '',
  watermark: '',
  colors: { primary: '#7c3aed', secondary: '#db2777', text: '#111111' },
  font: 'Montserrat',
};

export function formatInstagram(v: string): string {
  const t = v.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/\/$/, '');
  if (!t) return '';
  return t.startsWith('@') ? t : `@${t}`;
}

export function formatWhatsapp(v: string): string {
  const digits = v.replace(/\D/g, '');
  if (!digits) return v.trim();
  const local = digits.startsWith('55') && digits.length >= 12 ? digits.slice(2) : digits;
  if (local.length === 11) return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  if (local.length === 10) return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  return v.trim();
}

export const BRAND_TOKENS: Array<{ token: string; label: string }> = [
  { token: '{nome}', label: 'Nome profissional' },
  { token: '{empresa}', label: 'Empresa' },
  { token: '{instagram}', label: 'Instagram' },
  { token: '{whatsapp}', label: 'WhatsApp' },
  { token: '{endereco}', label: 'Endereço' },
  { token: '{info}', label: 'Informações adicionais' },
];
