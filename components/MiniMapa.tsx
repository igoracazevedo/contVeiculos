'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { MapPin, ExternalLink } from 'lucide-react';
import { enderecoAproximado } from '@/lib/endereco';

type Visao = 'satelite' | 'mapa';
const CHAVE = 'litrowatt_visao_mapa';
const AVISO = 'litrowatt:visao-mapa';

// A escolha vale para todos os mapas da tela e fica guardada no aparelho
let visaoAtual: Visao | null = null;
function lerVisao(): Visao {
  if (!visaoAtual) {
    try {
      visaoAtual = localStorage.getItem(CHAVE) === 'mapa' ? 'mapa' : 'satelite';
    } catch {
      visaoAtual = 'satelite';
    }
  }
  return visaoAtual;
}
function trocarVisao(v: Visao) {
  visaoAtual = v;
  try {
    localStorage.setItem(CHAVE, v);
  } catch {
    // sem armazenamento: vale só até fechar o app
  }
  window.dispatchEvent(new Event(AVISO));
}
function ouvirVisao(cb: () => void) {
  window.addEventListener(AVISO, cb);
  return () => window.removeEventListener(AVISO, cb);
}

interface MiniMapaProps {
  /** Sem coordenada, o mapa procura pelo endereço escrito em localName */
  lat?: number;
  lng?: number;
  localName?: string | null;
}

/** Parte que o mapa entende: a partir da rua, se o texto começar pelo nome do lugar */
function paraBusca(texto: string): string {
  const i = texto.search(/(?:^|[\s,(-])(?:av\.?|avenida|r\.|rua|rod\.?|rodovia|travessa|tv\.|alameda|pra[cç]a|estrada)\s/i);
  return (i > 0 ? texto.slice(i + 1) : texto).trim();
}

export function MiniMapa({ lat, lng, localName }: MiniMapaProps) {
  const visao = useSyncExternalStore(ouvirVisao, lerVisao, () => 'satelite' as Visao);
  // local só com coordenada: mostra o endereço aproximado; com nome escrito, fica o nome
  const temPonto = lat !== undefined && lng !== undefined;
  const soCoordenada = !localName || /^[\s\d.,;°-]+$/.test(localName);
  const [endereco, setEndereco] = useState<string | null>(null);
  useEffect(() => {
    if (!soCoordenada || lat === undefined || lng === undefined) return;
    let vivo = true;
    setEndereco(null);
    enderecoAproximado(lat, lng).then((e) => vivo && setEndereco(e));
    return () => {
      vivo = false;
    };
  }, [lat, lng, soCoordenada]);

  const busca = temPonto ? `${lat},${lng}` : encodeURIComponent(paraBusca(localName ?? ''));
  // Google: satélite com nome das ruas (t=h) ou mapa comum (t=m)
  const google = (tipo: 'h' | 'm') => `https://www.google.com/maps?q=${busca}&t=${tipo}&z=${tipo === 'h' ? 18 : 16}&hl=pt-BR&output=embed`;

  // Bounding box para OpenStreetMap (+/- 0.003 graus dá um bom zoom urbano)
  const delta = 0.003;
  const mapaUrl = temPonto
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${lng - delta}%2C${lat - delta}%2C${lng + delta}%2C${lat + delta}&layer=mapnik&marker=${lat}%2C${lng}`
    : google('m'); // o OpenStreetMap só abre com coordenada
  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${busca}`;

  return (
    <div className="mt-2.5 rounded-lg border border-slate-800 bg-slate-950/60 overflow-hidden text-xs">
      <div className="px-3 py-2 space-y-1.5 bg-slate-900/90 border-b border-slate-800 text-slate-400">
        <div className="flex items-start gap-1.5">
          <MapPin className="w-3.5 h-3.5 mt-px text-sky-400 flex-shrink-0" />
          {soCoordenada && endereco ? (
            <span className="text-slate-200" title={`Endereço aproximado de ${lat}, ${lng} (dados © OpenStreetMap)`}>
              {endereco} <span className="text-[10px] text-slate-500">(aprox.)</span>
            </span>
          ) : (
            <span>{localName}</span>
          )}
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex rounded-full bg-white/5 p-0.5" role="group" aria-label="Tipo de mapa">
            {(['satelite', 'mapa'] as Visao[]).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={visao === v}
                onClick={() => trocarVisao(v)}
                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold transition-colors ${visao === v ? 'bg-[#bef264] text-black' : 'text-slate-400 hover:text-white'}`}
              >
                {v === 'satelite' ? 'Satélite' : 'Mapa'}
              </button>
            ))}
          </div>
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sky-400 hover:text-sky-300 transition-colors flex items-center gap-1 text-[11px]"
            title="Abrir no Google Maps"
          >
            Google Maps
            <ExternalLink className="w-2.5 h-2.5" />
          </a>
        </div>
      </div>
      <div className={`relative w-full bg-slate-900 ${visao === 'satelite' ? 'h-48' : 'h-32'}`}>
        <iframe
          key={visao}
          title="Localização no mapa"
          width="100%"
          height="100%"
          frameBorder="0"
          scrolling="no"
          marginHeight={0}
          marginWidth={0}
          src={visao === 'satelite' ? google('h') : mapaUrl}
          className={`w-full h-full ${visao === 'satelite' || !temPonto ? '' : 'opacity-90 contrast-125 saturate-150 filter'}`}
          loading="lazy"
        />
      </div>
    </div>
  );
}
export default MiniMapa;
