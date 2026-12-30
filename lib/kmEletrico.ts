// Km rodados no elétrico (estimativa): o quanto a bateria baixou entre o fim de uma recarga e o
// começo da seguinte, vezes a autonomia elétrica do carro. O odômetro não separa elétrico de gasolina.
import { Recarga, Veiculo } from '@/types/database';
import { autonomiaDoModelo } from './catalogoVeiculos';
import { parseDate } from './utils';

/** Autonomia elétrica (km com a bateria cheia): a do cadastro ou, em branco, a do modelo */
export const autonomiaEletrica = (v: Veiculo): number | null => Number(v.autonomia_eletrica) || autonomiaDoModelo(v.marca, v.modelo);

/**
 * Km no elétrico antes de cada recarga (id da recarga -> km).
 * A primeira recarga do carro fica de fora: não dá para saber com quanto a bateria estava antes.
 * Passe sempre TODAS as recargas; o filtro de período vem depois, senão a primeira do mês se perde.
 */
export function kmEletricoPorRecarga(recargas: Recarga[], veiculos: Veiculo[]): Map<string, number> {
  const km = new Map<string, number>();
  for (const v of veiculos) {
    const autonomia = autonomiaEletrica(v);
    if (!autonomia) continue;
    const doCarro = recargas
      .filter((r) => r.placa === v.placa)
      .map((r) => ({ r, t: parseDate(r.data_hora || r.data).getTime() }))
      .sort((a, b) => a.t - b.t);
    for (let i = 1; i < doCarro.length; i++) {
      const baixou = Number(doCarro[i - 1].r.perc_final) - Number(doCarro[i].r.perc_inicial);
      // negativo = faltou lançar uma recarga no meio (ou o motor carregou a bateria)
      if (Number.isFinite(baixou)) km.set(doCarro[i].r.id, (Math.max(0, baixou) / 100) * autonomia);
    }
  }
  return km;
}

export interface TrechoKm {
  /** Km rodados pelo odômetro desde a recarga anterior com KM */
  total: number;
  /** Estimativa no elétrico no mesmo trecho */
  eletrico: number;
}

/**
 * Confere a estimativa com o odômetro (id da recarga -> trecho). Só entre duas recargas com KM;
 * as recargas sem KM no meio entram na soma do elétrico.
 */
export function trechosPorOdometro(recargas: Recarga[], kmEletrico: Map<string, number>): Map<string, TrechoKm> {
  const trechos = new Map<string, TrechoKm>();
  for (const placa of Array.from(new Set(recargas.map((r) => r.placa)))) {
    const doCarro = recargas
      .filter((r) => r.placa === placa)
      .map((r) => ({ r, t: parseDate(r.data_hora || r.data).getTime() }))
      .sort((a, b) => a.t - b.t);
    let kmAnterior: number | null = null;
    let eletrico: number | null = 0; // null = faltou estimativa em alguma recarga do trecho
    for (const { r } of doCarro) {
      const parte = kmEletrico.get(r.id);
      eletrico = eletrico === null || parte === undefined ? null : eletrico + parte;
      const km = Number(r.km) || 0;
      if (!km) continue;
      if (kmAnterior !== null && eletrico !== null && km > kmAnterior) trechos.set(r.id, { total: km - kmAnterior, eletrico });
      kmAnterior = km;
      eletrico = 0;
    }
  }
  return trechos;
}
