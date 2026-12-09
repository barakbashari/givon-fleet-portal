export interface VehicleImageCandidate {
  title: string;
  thumbUrl: string;
  width: number;
  height: number;
}

const BUILTIN_MODEL_MATCHERS: { keywords: string[]; path: string }[] = [
  { keywords: ['פרואייס', 'proace'], path: 'vehicles/proace-city.jpg' },
  { keywords: ['אלנטרה', 'elantra'], path: 'vehicles/elantra-hybrid.jpg' },
  { keywords: ['היילקס', 'hilux'], path: 'vehicles/hilux-4x4.jpg' },
  { keywords: ['פיקנטו', 'picanto'], path: 'vehicles/kia-picanto.jpg' },
  { keywords: ['ברלינגו', 'berlingo'], path: 'vehicles/citroen-berlingo.jpg' },
  { keywords: ['סיד', 'ceed'], path: 'vehicles/kia-ceed-sw.jpg' },
  { keywords: ['mg 3', 'mg3', 'mg-3'], path: 'vehicles/mg3-hybrid.jpg' },
];

export function findBuiltinImageForModel(model: string): string | null {
  const lower = model.trim().toLowerCase();
  if (!lower) return null;
  for (const entry of BUILTIN_MODEL_MATCHERS) {
    if (entry.keywords.some((kw) => lower.includes(kw))) {
      return entry.path;
    }
  }
  return null;
}

const HEBREW_TO_ENGLISH_TOKENS: [string, string][] = [
  ['לנד קרוזר', 'Land Cruiser'],
  ['יאריס קרוס', 'Yaris Cross'],
  ['קורולה קרוס', 'Corolla Cross'],
  ['די מקס', 'D-Max'],
  ['סוואנה', 'Savana'],
  ['ראב 4', 'RAV4'],
  ['ראב4', 'RAV4'],
  ['טיגו 8', 'Tiggo 8'],
  ['טיגו 7', 'Tiggo 7'],
  ['איוניק 5', 'Ioniq 5'],
  ['איוניק 6', 'Ioniq 6'],
  ['טויוטה', 'Toyota'],
  ['קורולה', 'Corolla'],
  ['יאריס', 'Yaris'],
  ['פרואייס', 'ProAce City'],
  ['היילקס', 'Hilux'],
  ['קאמרי', 'Camry'],
  ['סקודה', 'Skoda'],
  ['אוקטביה', 'Octavia'],
  ['קודיאק', 'Kodiaq'],
  ['קארוק', 'Karoq'],
  ['סופרב', 'Superb'],
  ['פאביה', 'Fabia'],
  ['יונדאי', 'Hyundai'],
  ['אלנטרה', 'Elantra'],
  ['איוניק', 'Ioniq'],
  ['טוסון', 'Tucson'],
  ['קונה', 'Kona'],
  ['סנטה פה', 'Santa Fe'],
  ['קיה', 'Kia'],
  ['נירו', 'Niro'],
  ['ספורטאז', 'Sportage'],
  ['פיקנטו', 'Picanto'],
  ['סיד', 'Ceed'],
  ['סטיישן', 'SW'],
  ['מאזדה', 'Mazda'],
  ['מיצובישי', 'Mitsubishi'],
  ['אאוטלנדר', 'Outlander'],
  ['טרייטון', 'Triton'],
  ['איסוזו', 'Isuzu'],
  ['פיאט', 'Fiat'],
  ['דוקאטו', 'Ducato'],
  ['פורד', 'Ford'],
  ['טרנזיט', 'Transit'],
  ['פוקוס', 'Focus'],
  ['רנו', 'Renault'],
  ['מאסטר', 'Master'],
  ['מגאן', 'Megane'],
  ['קנגו', 'Kangoo'],
  ['סיטרואן', 'Citroen'],
  ['ברלינגו', 'Berlingo'],
  ["ג'אמפי", 'Jumpy'],
  ['גאמפי', 'Jumpy'],
  ['שברולט', 'Chevrolet'],
  ["פיג'ו", 'Peugeot'],
  ['פיגו', 'Peugeot'],
  ['פולקסווגן', 'Volkswagen'],
  ['גולף', 'Golf'],
  ['טיגואן', 'Tiguan'],
  ['קאדי', 'Caddy'],
  ['ניסאן', 'Nissan'],
  ['קשקאי', 'Qashqai'],
  ['גוק', 'Juke'],
  ["ג'וק", 'Juke'],
  ['סוזוקי', 'Suzuki'],
  ['ויטרה', 'Vitara'],
  ['קרוס', 'Cross'],
  ['סובארו', 'Subaru'],
  ['פורסטר', 'Forester'],
  ['טסלה', 'Tesla'],
  ['מודל 3', 'Model 3'],
  ['מודל Y', 'Model Y'],
  ["ג'ילי", 'Geely'],
  ['גילי', 'Geely'],
  ["צ'רי", 'Chery'],
  ['צרי', 'Chery'],
  ['סיאט', 'Seat'],
  ['אטקה', 'Ateca'],
  ['ארונה', 'Arona'],
  ['איביזה', 'Ibiza'],
  ['אופל', 'Opel'],
  ['קורסה', 'Corsa'],
  ['מוקה', 'Mokka'],
];

const NOISE_WORDS_RE =
  /\b(אוט'|אוטומט|אוטומטי|ידני|דיזל|בנזין|היברידי|היבריד|היברידית|חשמלי|חשמלית|פלאג אין|חדש|תא כפול|חליפי|4x4|4\*4|2x4|2\*4|1\.0l|1\.2l|1\.5l|2\.0l|hev|phev|ev)\b/gi;

export function translateHebrewVehicleQuery(model: string, year?: number): string {
  let q = model.trim();
  for (const [he, en] of HEBREW_TO_ENGLISH_TOKENS) {
    if (q.includes(he)) {
      q = q.split(he).join(` ${en} `);
    }
  }
  q = q.replace(NOISE_WORDS_RE, ' ');
  q = q.replace(/[^\p{L}\p{N}\s\-]/gu, ' ').replace(/\s+/g, ' ').trim();
  // Strip any remaining Hebrew characters if English tokens exist
  const latinOnly = q.replace(/[\u0590-\u05FF]+/g, ' ').replace(/\s+/g, ' ').trim();
  const base = latinOnly.length >= 2 ? latinOnly : q;
  if (!base) return '';
  return year ? `${year} ${base} front` : `${base} front`;
}

const EXCLUDED_TITLE_RE =
  /(interior|dashboard|cockpit|engine|logo|emblem|rear|wheel|badge|detail|steering|seat|trunk|wheelcap)/i;

interface CommonsPage {
  title?: string;
  imageinfo?: {
    thumburl?: string;
    url?: string;
    mime?: string;
    width?: number;
    height?: number;
  }[];
}

async function fetchCommonsCandidates(
  searchTerm: string,
  year?: number
): Promise<VehicleImageCandidate[]> {
  if (!searchTerm) return [];
  const encoded = encodeURIComponent(searchTerm);
  const url =
    `https://commons.wikimedia.org/w/api.php?action=query&generator=search` +
    `&gsrnamespace=6&gsrlimit=12&gsrsearch=${encoded}` +
    `&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=960&format=json&origin=*`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Wikimedia HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    query?: { pages?: Record<string, CommonsPage> };
  };
  const pages = Object.values(data.query?.pages ?? {});

  const scored: { item: VehicleImageCandidate; score: number }[] = [];

  for (const p of pages) {
    const title = p.title ?? '';
    const info = p.imageinfo?.[0];
    if (!info) continue;
    const mime = info.mime ?? '';
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(mime)) continue;
    const width = info.width ?? 0;
    const height = info.height ?? 0;
    if (width < 600 || height <= 0 || width <= height) continue;
    const ratio = width / height;
    if (ratio < 1.15 || ratio > 2.3) continue;
    if (EXCLUDED_TITLE_RE.test(title)) continue;

    const thumbUrl = info.thumburl || info.url;
    if (!thumbUrl) continue;

    let score = 0;
    if (/front/i.test(title)) score += 3;
    if (year && title.includes(String(year))) score += 2;
    if (ratio >= 1.33 && ratio <= 1.85) score += 2;
    if (mime === 'image/jpeg') score += 1;

    scored.push({
      item: { title, thumbUrl, width, height },
      score,
    });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 6).map((s) => s.item);
}

export async function searchVehicleImagesOnline(
  model: string,
  year?: number
): Promise<VehicleImageCandidate[]> {
  const withYear = translateHebrewVehicleQuery(model, year);
  if (!withYear) return [];
  const candidates = await fetchCommonsCandidates(withYear, year);
  if (candidates.length >= 2 || !year) {
    return candidates;
  }
  const withoutYear = translateHebrewVehicleQuery(model);
  if (!withoutYear || withoutYear === withYear) return candidates;
  const fallback = await fetchCommonsCandidates(withoutYear, year);
  const merged = [...candidates];
  for (const c of fallback) {
    if (!merged.some((m) => m.thumbUrl === c.thumbUrl)) {
      merged.push(c);
    }
  }
  return merged.slice(0, 6);
}
