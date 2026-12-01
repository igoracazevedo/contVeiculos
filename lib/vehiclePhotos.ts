/**
 * Utilitário para busca e fallback de fotos públicas e sem direitos autorais de veículos.
 * Usa Wikimedia Commons (domínio público / Creative Commons) e catálogo curado de alta disponibilidade.
 */

// Catálogo curado de veículos com fotos públicas de alta qualidade e CDN garantido
const CURATED_PUBLIC_PHOTOS: Record<string, string[]> = {
  'TIGGO 5X': [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/7/7b/2020_Chery_Tiggo_5X_%28facelift%2C_front%29.jpg/800px-2020_Chery_Tiggo_5X_%28facelift%2C_front%29.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/c/ce/Chery_Tiggo_5X.jpg/800px-Chery_Tiggo_5X.jpg',
    'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=800&q=80',
  ],
  'SONG PRO': [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d4/BYD_Song_Pro_DM-i_Champion_Edition_001.jpg/800px-BYD_Song_Pro_DM-i_Champion_Edition_001.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a2/BYD_Song_Plus_DM-i_001.jpg/800px-BYD_Song_Plus_DM-i_001.jpg',
    'https://images.unsplash.com/photo-1549399542-7e3f8b79c341?auto=format&fit=crop&w=800&q=80',
  ],
  'SONG PLUS': [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a2/BYD_Song_Plus_DM-i_001.jpg/800px-BYD_Song_Plus_DM-i_001.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d4/BYD_Song_Pro_DM-i_Champion_Edition_001.jpg/800px-BYD_Song_Pro_DM-i_Champion_Edition_001.jpg',
  ],
  'DOLPHIN': [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/9/9f/BYD_Dolphin_001.jpg/800px-BYD_Dolphin_001.jpg',
  ],
  'SEAL': [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/6/6b/BYD_Seal_001.jpg/800px-BYD_Seal_001.jpg',
  ],
  'HAVAL H6': [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4b/Haval_H6_III_01_China_2020-10-06.jpg/800px-Haval_H6_III_01_China_2020-10-06.jpg',
  ],
  'COROLLA CROSS': [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/7/76/Toyota_Corolla_Cross_1.8_Hybrid_Premium_Safety_2020.jpg/800px-Toyota_Corolla_Cross_1.8_Hybrid_Premium_Safety_2020.jpg',
  ],
  'KWID': [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e0/Renault_Kwid_E-Tech_Electric_01.jpg/800px-Renault_Kwid_E-Tech_Electric_01.jpg',
  ],
  'COMPASS': [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/1/14/Jeep_Compass_4xe_IAA_2021_1X7A0086.jpg/800px-Jeep_Compass_4xe_IAA_2021_1X7A0086.jpg',
  ],
  'VOLVO EX30': [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/2/23/Volvo_EX30_Single_Motor_Ultra_Cloud_Blue_2024.jpg/800px-Volvo_EX30_Single_Motor_Ultra_Cloud_Blue_2024.jpg',
  ],
};

// Fotos genéricas de alta qualidade (Unsplash Car Photos)
export const GENERIC_VEHICLE_PHOTOS = [
  'https://images.unsplash.com/photo-1549399542-7e3f8b79c341?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1617788138017-80ad40651399?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1511919884226-fd3cad34687c?auto=format&fit=crop&w=800&q=80',
];

export const GENERIC_VEHICLE_PHOTO = GENERIC_VEHICLE_PHOTOS[0];

/**
 * Retorna uma foto pública sem direitos autorais para a marca/modelo informados.
 */
export function getDefaultVehiclePhoto(marca?: string | null, modelo?: string | null): string {
  const searchKey = `${marca || ''} ${modelo || ''}`.toUpperCase().trim();

  for (const [key, urls] of Object.entries(CURATED_PUBLIC_PHOTOS)) {
    if (searchKey.includes(key)) {
      return urls[0];
    }
  }

  const modeloKey = (modelo || '').toUpperCase().trim();
  if (modeloKey) {
    for (const [key, urls] of Object.entries(CURATED_PUBLIC_PHOTOS)) {
      if (key.includes(modeloKey) || modeloKey.includes(key)) {
        return urls[0];
      }
    }
  }

  return GENERIC_VEHICLE_PHOTO;
}

/**
 * Formata ou provê uma foto pública segura para exibição do veículo.
 */
export function getVehicleDisplayPhoto(veiculo?: {
  marca?: string | null;
  modelo?: string | null;
  foto?: string | null;
}): string {
  if (!veiculo) return GENERIC_VEHICLE_PHOTO;

  const raw = veiculo.foto?.trim();
  if (raw && raw.length > 5) {
    // Caso seja link do Google Drive
    if (raw.includes('drive.google.com') || raw.includes('googleusercontent.com')) {
      const matchFile = raw.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
      if (matchFile && matchFile[1]) {
        return `https://lh3.googleusercontent.com/d/${matchFile[1]}`;
      }
      const matchId = raw.match(/[?&]id=([a-zA-Z0-9_-]+)/);
      if (matchId && matchId[1]) {
        return `https://lh3.googleusercontent.com/d/${matchId[1]}`;
      }
      return raw;
    }
    return raw;
  }

  return getDefaultVehiclePhoto(veiculo.marca, veiculo.modelo);
}

export interface PublicPhotoResult {
  url: string;
  title: string;
  source: string;
}

// Palavras de versão/acabamento que atrapalham a busca da foto (o modelo é o mesmo)
const VERSOES = /\b(ULTRA|PRO|MAX|PREMIUM|PREMIER|LUXURY|SPORT|GS|GL|GT|PLUS|LIMITED|LTD|HIGHLINE|COMFORTLINE|TITANIUM|EXCLUSIVE)\b/i;

/** Consultas da mais específica para a mais genérica: "Geely EX5 EM-i Ultra" → "Geely EX5 EM-i" → "Geely EX5" */
function consultasDoModelo(marca: string, modelo: string): string[] {
  const palavras = modelo.trim().split(/\s+/).filter(Boolean);
  const lista: string[] = [];
  for (let n = palavras.length; n >= 1; n--) {
    const parte = palavras.slice(0, n);
    // não corta só a versão se ela for parte do nome (ex.: "Song Plus"): corta do fim enquanto sobrar ao menos 1 palavra
    lista.push(`${marca} ${parte.join(' ')}`.trim());
  }
  const semVersao = palavras.filter((p) => !VERSOES.test(p)).join(' ');
  if (semVersao && !lista.includes(`${marca} ${semVersao}`.trim())) lista.splice(1, 0, `${marca} ${semVersao}`.trim());
  return [...new Set(lista)];
}

const normalizar = (t: string) => t.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Z0-9]/g, '');

/** O título fala do mesmo carro? Exige a marca e a primeira palavra do modelo (ex.: "EX5", "TIGGO"). */
function tituloCombina(titulo: string, marca: string, modelo: string): boolean {
  const t = normalizar(titulo);
  const tokenModelo = normalizar(modelo.trim().split(/\s+/)[0] || '');
  const tokenMarca = normalizar(marca.trim().split(/\s+/).pop() || '');
  return (!tokenModelo || t.includes(tokenModelo)) && (!tokenMarca || t.includes(tokenMarca) || t.includes(tokenModelo));
}

async function buscarWikipedia(consulta: string, lang: string): Promise<{ titulo: string; url: string }[]> {
  const url = `https://${lang}.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
    consulta
  )}&gsrlimit=6&prop=pageimages&piprop=thumbnail&pithumbsize=800&format=json&origin=*`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const pages = Object.values((await res.json())?.query?.pages || {}) as any[];
  return pages
    .sort((a, b) => (a.index ?? 99) - (b.index ?? 99))
    .filter((p) => p.thumbnail?.source)
    .map((p) => ({ titulo: String(p.title || ''), url: String(p.thumbnail.source) }));
}

async function buscarCommons(consulta: string): Promise<{ titulo: string; url: string }[]> {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
    consulta + ' filetype:bitmap'
  )}&gsrnamespace=6&gsrlimit=15&prop=imageinfo&iiprop=url&iiurlwidth=800&format=json&origin=*`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const pages = Object.values((await res.json())?.query?.pages || {}) as any[];
  return pages
    .sort((a, b) => (a.index ?? 99) - (b.index ?? 99))
    .map((p) => {
      const ii = p?.imageinfo?.[0];
      const u = String(ii?.thumburl || ii?.url || '').split('?')[0].replace('http://', 'https://');
      return { titulo: String(p.title || '').replace('File:', '').replace(/\.[^/.]+$/, ''), url: u };
    })
    .filter((x) => /\.(jpe?g|png|webp)$/i.test(x.url));
}

/**
 * Busca fotos do modelo exato (Wikipedia e Wikimedia Commons, licenças livres).
 * Só aceita resultados cujo título traz a marca e o modelo; não completa com fotos genéricas.
 */
export async function searchPublicVehiclePhotos(query: string, marcaInformada?: string, modeloInformado?: string): Promise<PublicPhotoResult[]> {
  const clean = query.trim();
  if (!clean) return [];
  const marca = (marcaInformada ?? clean.split(/\s+/)[0]).trim();
  const modelo = (modeloInformado ?? clean.split(/\s+/).slice(1).join(' ')).trim() || clean;
  const results: PublicPhotoResult[] = [];
  const add = (url: string, title: string, source: string) => {
    if (url && !results.some((r) => r.url === url)) results.push({ url, title, source });
  };

  // catálogo curado (modelos conhecidos)
  const queryUpper = clean.toUpperCase();
  for (const [key, urls] of Object.entries(CURATED_PUBLIC_PHOTOS)) {
    if (queryUpper.includes(key)) {
      urls.filter((u) => u.includes('wikimedia')).forEach((u) => add(u, `${clean}`, 'Wikimedia (Livre)'));
      break;
    }
  }

  for (const consulta of consultasDoModelo(marca, modelo)) {
    if (results.length >= 8) break;
    const [wikiEn, wikiPt, commons] = await Promise.all([
      buscarWikipedia(consulta, 'en').catch(() => []),
      buscarWikipedia(consulta, 'pt').catch(() => []),
      buscarCommons(consulta).catch(() => []),
    ]);
    // Wikipedia: a busca já casa com o texto do artigo (ex.: "EX5 EM-i" é vendido lá fora com outro nome),
    // então basta o artigo ser de um carro da marca (e não a página da própria marca, que traz o logotipo)
    const marcaN = normalizar(marca);
    [...wikiEn, ...wikiPt]
      .filter((x) => {
        const t = normalizar(x.titulo);
        return tituloCombina(x.titulo, marca, modelo) || (marcaN && t.includes(marcaN) && t !== marcaN && !/LOGO|EMBLEM/.test(t));
      })
      .forEach((x) => add(x.url, x.titulo, 'Wikipedia (Livre)'));
    commons
      .filter((x) => tituloCombina(x.titulo, marca, modelo))
      .forEach((x) => add(x.url, x.titulo, 'Wikimedia Commons (Livre)'));
  }

  return results.slice(0, 8);
}

/** Primeira foto encontrada do modelo exato, ou null se nada combinar. */
export async function buscarFotoDoModelo(marca: string, modelo: string): Promise<string | null> {
  try {
    const r = await searchPublicVehiclePhotos(`${marca} ${modelo}`, marca, modelo);
    return r[0]?.url ?? null;
  } catch {
    return null;
  }
}
