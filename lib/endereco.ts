// Endereço aproximado de uma coordenada (OpenStreetMap / Nominatim, gratuito e sem chave).
// Regras do serviço: no máximo 1 consulta por segundo e guardar o resultado. Por isso a fila e o cache.
const CHAVE = 'litrowatt_enderecos';
const memoria = new Map<string, Promise<string | null>>();
let fila: Promise<unknown> = Promise.resolve();

function lerCache(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(CHAVE) || '{}');
  } catch {
    return {};
  }
}

/** "Cometa, Av. Engenheiro Santana Júnior, 699 - Cocó" com o que o mapa souber do ponto */
export function montarEndereco(r: any): string | null {
  const a = r?.address ?? {};
  const rua = a.road || a.pedestrian || a.footway || a.path;
  const bairro = a.suburb || a.neighbourhood || a.quarter || a.city_district;
  const nome = r?.name && r.name !== rua && r.name !== bairro ? r.name : null;
  const linha = [nome, rua, rua && a.house_number].filter(Boolean).join(', ');
  return [linha, bairro || a.city || a.town || a.village].filter(Boolean).join(' - ') || null;
}

export function enderecoAproximado(lat: number, lng: number): Promise<string | null> {
  const id = `${lat.toFixed(5)},${lng.toFixed(5)}`;
  const guardado = lerCache()[id];
  if (guardado) return Promise.resolve(guardado);
  const andamento = memoria.get(id);
  if (andamento) return andamento;

  const consulta = fila.then(async () => {
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&accept-language=pt-BR&lat=${lat}&lon=${lng}`, { signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw new Error(String(r.status));
      const texto = montarEndereco(await r.json());
      if (texto) {
        try {
          localStorage.setItem(CHAVE, JSON.stringify({ ...lerCache(), [id]: texto }));
        } catch {
          // sem espaço: consulta de novo na próxima vez
        }
      }
      return texto;
    } catch {
      memoria.delete(id); // falhou (sem internet?): tenta de novo ao reabrir
      return null;
    }
  });
  memoria.set(id, consulta);
  fila = consulta.then(() => new Promise((ok) => setTimeout(ok, 1100)));
  return consulta;
}
