// Pure Indian GST helpers: GSTIN validation (format + Mod-36 checksum), state code lookup,
// automatic intra/inter-state detection, and offline HSN/SAC code search.
import type { GstMode } from './invoice';

export const GST_STATES: Readonly<Record<string, string>> = {
  '01': 'Jammu and Kashmir',
  '02': 'Himachal Pradesh',
  '03': 'Punjab',
  '04': 'Chandigarh',
  '05': 'Uttarakhand',
  '06': 'Haryana',
  '07': 'Delhi',
  '08': 'Rajasthan',
  '09': 'Uttar Pradesh',
  '10': 'Bihar',
  '11': 'Sikkim',
  '12': 'Arunachal Pradesh',
  '13': 'Nagaland',
  '14': 'Manipur',
  '15': 'Mizoram',
  '16': 'Tripura',
  '17': 'Meghalaya',
  '18': 'Assam',
  '19': 'West Bengal',
  '20': 'Jharkhand',
  '21': 'Odisha',
  '22': 'Chhattisgarh',
  '23': 'Madhya Pradesh',
  '24': 'Gujarat',
  '25': 'Daman and Diu',
  '26': 'Dadra and Nagar Haveli and Daman and Diu',
  '27': 'Maharashtra',
  '28': 'Andhra Pradesh (old)',
  '29': 'Karnataka',
  '30': 'Goa',
  '31': 'Lakshadweep',
  '32': 'Kerala',
  '33': 'Tamil Nadu',
  '34': 'Puducherry',
  '35': 'Andaman and Nicobar Islands',
  '36': 'Telangana',
  '37': 'Andhra Pradesh',
  '38': 'Ladakh',
  '97': 'Other Territory',
};

const GSTIN_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const GSTIN_FORMAT = /^(\d{2})([A-Z]{5}\d{4}[A-Z])([1-9A-Z])Z([0-9A-Z])$/;

export function gstinCheckDigit(first14: string): string {
  let sum = 0;
  for (let i = 0; i < 14; i += 1) {
    const ch = first14[i];
    if (!ch) return '';
    const idx = GSTIN_CHARS.indexOf(ch);
    if (idx < 0) return '';
    const factor = i % 2 === 0 ? 1 : 2;
    const product = idx * factor;
    sum += Math.floor(product / 36) + (product % 36);
  }
  return GSTIN_CHARS[(36 - (sum % 36)) % 36] ?? '';
}

export interface GstinInfo {
  readonly raw: string;
  readonly valid: boolean;
  readonly stateCode?: string;
  readonly stateName?: string;
  readonly pan?: string;
  readonly reason?: string;
}

/** Validates a 15-character Indian GSTIN including state code and Mod-36 check digit. */
export function parseGstin(input: string): GstinInfo {
  const raw = input.trim().toUpperCase();
  if (!raw) return { raw, valid: false };
  const match = GSTIN_FORMAT.exec(raw);
  if (!match) {
    return { raw, valid: false, reason: 'GSTIN must be 15 characters (e.g. 27AAPFU0939F1ZV).' };
  }
  const stateCode = match[1];
  const pan = match[2];
  const givenCheck = match[4];
  const stateName = stateCode ? GST_STATES[stateCode] : undefined;
  if (!stateName) {
    return { raw, valid: false, stateCode, pan, reason: `Unknown state code ${stateCode}.` };
  }
  const expected = gstinCheckDigit(raw.slice(0, 14));
  if (expected !== givenCheck) {
    return {
      raw,
      valid: false,
      stateCode,
      stateName,
      pan,
      reason: `Check digit mismatch (expected ${expected}).`,
    };
  }
  return { raw, valid: true, stateCode, stateName, pan };
}

/** Suggests CGST+SGST ('intra') or IGST ('inter') when both GSTINs have recognized state codes. */
export function detectGstMode(fromGstin: string, toGstin: string): GstMode | null {
  const from = parseGstin(fromGstin);
  const to = parseGstin(toGstin);
  if (!from.stateCode || !to.stateCode || !from.stateName || !to.stateName) return null;
  return from.stateCode === to.stateCode ? 'intra' : 'inter';
}

export interface HsnSacEntry {
  readonly code: string;
  readonly kind: 'HSN' | 'SAC';
  readonly description: string;
  readonly taxPct: number;
  readonly keywords: string;
}

/** Common Indian SAC (services) and HSN (goods) codes with standard GST rates. */
export const HSN_SAC_TABLE: readonly HsnSacEntry[] = [
  // Services (SAC 99xxxx)
  {
    code: '998314',
    kind: 'SAC',
    description: 'IT design and software development services',
    taxPct: 18,
    keywords: 'software coding web app developer programming saas',
  },
  {
    code: '998313',
    kind: 'SAC',
    description: 'IT consulting and support services',
    taxPct: 18,
    keywords: 'it consulting tech support devops cloud',
  },
  {
    code: '998315',
    kind: 'SAC',
    description: 'Hosting and IT infrastructure services',
    taxPct: 18,
    keywords: 'hosting server domain cloud infrastructure',
  },
  {
    code: '998316',
    kind: 'SAC',
    description: 'IT infrastructure and network management',
    taxPct: 18,
    keywords: 'network sysadmin maintenance security',
  },
  {
    code: '998311',
    kind: 'SAC',
    description: 'Management consulting services',
    taxPct: 18,
    keywords: 'business strategy advisory management consulting',
  },
  {
    code: '998312',
    kind: 'SAC',
    description: 'Business consulting and HR services',
    taxPct: 18,
    keywords: 'hr staffing recruitment operations',
  },
  {
    code: '998391',
    kind: 'SAC',
    description: 'Specialty design services (UI/UX, graphic, interior)',
    taxPct: 18,
    keywords: 'design ui ux branding logo graphic interior',
  },
  {
    code: '998361',
    kind: 'SAC',
    description: 'Advertising and digital marketing services',
    taxPct: 18,
    keywords: 'marketing seo ads social media campaign',
  },
  {
    code: '998365',
    kind: 'SAC',
    description: 'Sale of internet advertising space',
    taxPct: 18,
    keywords: 'ad space banner sponsorship digital ads',
  },
  {
    code: '998221',
    kind: 'SAC',
    description: 'Financial auditing and accounting services',
    taxPct: 18,
    keywords: 'ca accounting audit bookkeeping gst filing',
  },
  {
    code: '998231',
    kind: 'SAC',
    description: 'Tax consultancy and preparation services',
    taxPct: 18,
    keywords: 'tax itr gst advisory compliance',
  },
  {
    code: '998211',
    kind: 'SAC',
    description: 'Legal advisory and representation services',
    taxPct: 18,
    keywords: 'legal lawyer contract trademark advocate',
  },
  {
    code: '998321',
    kind: 'SAC',
    description: 'Architectural services',
    taxPct: 18,
    keywords: 'architect blueprint building plan',
  },
  {
    code: '998331',
    kind: 'SAC',
    description: 'Engineering advisory and design services',
    taxPct: 18,
    keywords: 'engineering civil mechanical electrical cad',
  },
  {
    code: '998386',
    kind: 'SAC',
    description: 'Photography and videography services',
    taxPct: 18,
    keywords: 'photo video shoot editing film',
  },
  {
    code: '998399',
    kind: 'SAC',
    description: 'Other professional, technical and business services',
    taxPct: 18,
    keywords: 'freelance copywriting writing translation',
  },
  {
    code: '998431',
    kind: 'SAC',
    description: 'Online text, books and digital content',
    taxPct: 18,
    keywords: 'ebook newsletter content digital publication',
  },
  {
    code: '999293',
    kind: 'SAC',
    description: 'Commercial training and coaching services',
    taxPct: 18,
    keywords: 'training workshop course coaching tutoring',
  },
  {
    code: '997212',
    kind: 'SAC',
    description: 'Rental or leasing of commercial property',
    taxPct: 18,
    keywords: 'rent office lease coworking commercial',
  },
  {
    code: '996511',
    kind: 'SAC',
    description: 'Road freight and goods transport (GTA)',
    taxPct: 5,
    keywords: 'freight transport logistics delivery shipping',
  },
  {
    code: '996812',
    kind: 'SAC',
    description: 'Courier and parcel delivery services',
    taxPct: 18,
    keywords: 'courier parcel shipping post',
  },
  {
    code: '995411',
    kind: 'SAC',
    description: 'Construction services of buildings',
    taxPct: 18,
    keywords: 'construction civil contractor renovation',
  },
  {
    code: '998716',
    kind: 'SAC',
    description: 'Maintenance and repair of computers and equipment',
    taxPct: 18,
    keywords: 'repair amc laptop hardware maintenance',
  },
  {
    code: '996331',
    kind: 'SAC',
    description: 'Restaurant and food catering services',
    taxPct: 5,
    keywords: 'food catering restaurant meals',
  },
  {
    code: '996311',
    kind: 'SAC',
    description: 'Hotel and room accommodation services',
    taxPct: 12,
    keywords: 'hotel stay room lodging',
  },
  {
    code: '998596',
    kind: 'SAC',
    description: 'Event organization and management services',
    taxPct: 18,
    keywords: 'event conference wedding exhibition',
  },
  {
    code: '999612',
    kind: 'SAC',
    description: 'Audio-visual production and post-production',
    taxPct: 18,
    keywords: 'audio podcast animation motion graphics',
  },
  {
    code: '999312',
    kind: 'SAC',
    description: 'Medical and healthcare services (exempt)',
    taxPct: 0,
    keywords: 'medical doctor clinic healthcare hospital',
  },
  // Goods (HSN)
  {
    code: '8471',
    kind: 'HSN',
    description: 'Laptops, desktops and computing machines',
    taxPct: 18,
    keywords: 'laptop computer desktop pc server tablet',
  },
  {
    code: '8517',
    kind: 'HSN',
    description: 'Mobile phones, routers and telecom devices',
    taxPct: 18,
    keywords: 'phone smartphone mobile router modem',
  },
  {
    code: '8528',
    kind: 'HSN',
    description: 'Monitors, projectors and displays',
    taxPct: 18,
    keywords: 'monitor screen display projector tv',
  },
  {
    code: '8443',
    kind: 'HSN',
    description: 'Printers, scanners and ink cartridges',
    taxPct: 18,
    keywords: 'printer scanner toner cartridge',
  },
  {
    code: '8504',
    kind: 'HSN',
    description: 'Chargers, UPS, inverters and transformers',
    taxPct: 18,
    keywords: 'charger adapter ups battery power',
  },
  {
    code: '8523',
    kind: 'HSN',
    description: 'SSD, pen drives and packaged software media',
    taxPct: 18,
    keywords: 'ssd usb drive storage license',
  },
  {
    code: '9403',
    kind: 'HSN',
    description: 'Office and wooden/metal furniture',
    taxPct: 18,
    keywords: 'furniture desk table chair cabinet',
  },
  {
    code: '4820',
    kind: 'HSN',
    description: 'Notebooks, registers and stationery',
    taxPct: 12,
    keywords: 'notebook diary register stationery paper',
  },
  {
    code: '4901',
    kind: 'HSN',
    description: 'Printed books and brochures (exempt)',
    taxPct: 0,
    keywords: 'books printed textbook manual',
  },
  {
    code: '4911',
    kind: 'HSN',
    description: 'Printed flyers, catalogues and business cards',
    taxPct: 12,
    keywords: 'printing flyer poster brochure visiting card',
  },
  {
    code: '6109',
    kind: 'HSN',
    description: 'Cotton T-shirts and knitted garments (under ₹1000)',
    taxPct: 5,
    keywords: 'tshirt apparel garment clothing textile',
  },
  {
    code: '6205',
    kind: 'HSN',
    description: 'Shirts and woven garments (above ₹1000)',
    taxPct: 12,
    keywords: 'shirt uniform clothing apparel',
  },
  {
    code: '3004',
    kind: 'HSN',
    description: 'Medicaments and pharmaceutical formulations',
    taxPct: 12,
    keywords: 'medicine pharma drug tablet syrup',
  },
  {
    code: '2106',
    kind: 'HSN',
    description: 'Packaged food preparations',
    taxPct: 18,
    keywords: 'food snacks packaged beverage',
  },
  {
    code: '3923',
    kind: 'HSN',
    description: 'Plastic packaging, boxes and containers',
    taxPct: 18,
    keywords: 'packaging plastic box bottle bag',
  },
  {
    code: '4819',
    kind: 'HSN',
    description: 'Corrugated cartons and paper boxes',
    taxPct: 12,
    keywords: 'carton box cardboard shipping packaging',
  },
  {
    code: '7326',
    kind: 'HSN',
    description: 'Iron and steel hardware articles',
    taxPct: 18,
    keywords: 'steel iron metal hardware fabrication',
  },
  {
    code: '8544',
    kind: 'HSN',
    description: 'Insulated electrical cables and wires',
    taxPct: 18,
    keywords: 'cable wire ethernet electrical',
  },
  {
    code: '9018',
    kind: 'HSN',
    description: 'Medical and surgical instruments',
    taxPct: 12,
    keywords: 'medical device surgical instrument',
  },
  {
    code: '8708',
    kind: 'HSN',
    description: 'Motor vehicle parts and accessories',
    taxPct: 28,
    keywords: 'auto car vehicle spare part',
  },
];

/** Searches the offline HSN/SAC table by code prefix, description, or keywords. */
export function searchHsnSac(query: string, limit = 8): readonly HsnSacEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return HSN_SAC_TABLE.slice(0, limit);
  const terms = q.split(/\s+/).filter(Boolean);
  const scored: { entry: HsnSacEntry; score: number }[] = [];
  for (const entry of HSN_SAC_TABLE) {
    const hay = `${entry.code} ${entry.description} ${entry.keywords}`.toLowerCase();
    if (!terms.every((t) => hay.includes(t))) continue;
    let score = 1;
    if (entry.code.startsWith(q)) score += 10;
    else if (entry.description.toLowerCase().includes(q)) score += 4;
    if (entry.keywords.includes(q)) score += 2;
    scored.push({ entry, score });
  }
  scored.sort((a, b) => b.score - a.score || a.entry.code.localeCompare(b.entry.code));
  return scored.slice(0, limit).map((s) => s.entry);
}
