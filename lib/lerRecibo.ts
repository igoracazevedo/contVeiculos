// Tira os dados de uma recarga ou abastecimento do texto de um recibo (PDF ou OCR da foto).
// Só texto entra aqui: a leitura do arquivo está em lib/lerArquivo.ts.
import type { TipoGasolina } from '@/types/database';

export interface ReciboLido {
  tipo: 'recarga' | 'abastecimento';
  /** AAAA-MM-DDTHH:mm (formato do campo de data); null se não achou */
  dataHora: string | null;
  /** false = o recibo só tinha o dia */
  temHora: boolean;
  valor: number | null;
  local: string | null;
  kwh: number | null;
  litros: number | null;
  km: number | null;
  combustivel: TipoGasolina | null;
}

const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const dois = (n: number) => String(n).padStart(2, '0');

/** Quantidade ("25,19", "13.807"): o último separador é sempre o decimal */
const quantidade = (t: string) => {
  const p = t.replace(/\s/g, '').replace(/[.,](?=.*[.,])/g, '').replace(',', '.');
  return Number(p) || null;
};
/** Dinheiro com centavos ("1.234,56" ou "1234.56") */
const DINHEIRO = '(\\d{1,3}(?:[.,]\\d{3})*[.,]\\d{2}|\\d+[.,]\\d{2})(?!\\d)';
const dinheiro = (t: string) => Number(t.replace(/\D/g, '')) / 100 || null;

function acharData(texto: string, agora: Date): { dataHora: string | null; temHora: boolean } {
  const limite = agora.getTime() + 24 * 3600 * 1000;
  const valida = (a: number, m: number, d: number, h: number, min: number) => {
    const x = new Date(a, m - 1, d, h, min);
    return x.getMonth() === m - 1 && x.getDate() === d && h < 24 && min < 60 && a > 2000 && x.getTime() <= limite;
  };
  let soDia: string | null = null;
  const re = /(\d{2})[/.-](\d{2})[/.-](\d{4}|\d{2})(?!\d)(?:[^\d\n]{1,12}(\d{1,2})[:h](\d{2}))?/g;
  for (const m of Array.from(texto.matchAll(re))) {
    const [d, mes, a] = [Number(m[1]), Number(m[2]), m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])];
    const [h, min] = m[4] ? [Number(m[4]), Number(m[5])] : [12, 0];
    if (!valida(a, mes, d, h, min)) continue;
    const dia = `${a}-${dois(mes)}-${dois(d)}`;
    if (m[4]) return { dataHora: `${dia}T${dois(h)}:${dois(min)}`, temHora: true };
    soDia = soDia ?? dia;
  }
  if (!soDia) {
    const ext = semAcento(texto).toLowerCase().match(/(\d{1,2}) de ([a-z]+) de (\d{4})/);
    const mes = ext ? MESES.indexOf(ext[2]) + 1 : 0;
    if (ext && mes && valida(Number(ext[3]), mes, Number(ext[1]), 12, 0)) soDia = `${ext[3]}-${dois(mes)}-${dois(Number(ext[1]))}`;
  }
  return { dataHora: soDia ? `${soDia}T12:00` : null, temHora: false };
}

function acharValor(linhas: string[]): number | null {
  // do rótulo mais certo para o menos certo
  const rotulos = [/total da operacao|valor pago|total pago|valor total|total a pagar|valor a pagar/, /\btotal\b/, /^\W*\w{0,2}\W*valor\W*(?:r|\d)/, /valor da (?:energia|recarga|operacao)/, /cartao|credito|debito|pix|dinheiro/];
  const ignorar = /taxa|tribut|imposto|troco|descont|unit|consumido|itens|litro|\/\s*(?:l|kwh)\b/;
  const re = new RegExp(DINHEIRO, 'g');
  for (const rotulo of rotulos) {
    for (let i = 0; i < linhas.length; i++) {
      const l = semAcento(linhas[i]).toLowerCase();
      if (!rotulo.test(l) || ignorar.test(l)) continue;
      const achados = Array.from(l.matchAll(re));
      if (achados.length) return dinheiro(achados[achados.length - 1][1]);
      // rótulo numa linha e o valor sozinho na de baixo
      const prox = (linhas[i + 1] ?? '').trim().match(new RegExp(`^(?:R\\S?\\s*)?${DINHEIRO}$`));
      if (prox) return dinheiro(prox[1]);
    }
  }
  return null;
}

function acharLocal(linhas: string[], tipo: ReciboLido['tipo']): string | null {
  const limpar = (l: string) => l.replace(/^[^A-Za-zÀ-ÿ0-9]+/, '').replace(/^[a-zA-Z0-9]\s+(?=[A-ZÀ-Ý]{2})/, '').replace(/\s+/g, ' ').trim().slice(0, 160) || null;
  if (tipo === 'recarga') {
    const i = linhas.findIndex((l) => /voc[eê] carregou com/i.test(l));
    const e = linhas.findIndex((l) => /\bCEP\b|(?:^|\s)(?:Av\.|Avenida|Rua|Rod\.|Rodovia)\s/i.test(l));
    // o nome do eletroposto fica depois de "Você carregou com" ou na linha acima do endereço
    const nome = i >= 0 ? linhas[i + 1] : e > 0 && !/\d,\d{2}(?!\d)|\*{3}/.test(linhas[e - 1]) ? linhas[e - 1] : null;
    return [nome && limpar(nome), e >= 0 && limpar(linhas[e])].filter(Boolean).join(', ') || null;
  }
  const p = linhas.find((l) => /\bposto\b|combust[ií]ve|petr[oó]leo/i.test(l) && !/gasolina|etanol/i.test(l));
  return p ? limpar(p) : null;
}

function acharCombustivel(t: string): TipoGasolina | null {
  if (/podium/.test(t)) return 'PODIUM';
  if (/etanol|alcool/.test(t) && !/gasolina/.test(t)) return 'ETANOL';
  if (/aditiv|\bgrid\b|v-?power|dt ?clean/.test(t)) return 'ADITIVADA';
  return /gasolina/.test(t) ? 'COMUM' : null;
}

function lerUm(linhas: string[], agora: Date): ReciboLido | null {
  const texto = linhas.join('\n');
  const t = semAcento(texto).toLowerCase();
  const { dataHora, temHora } = acharData(texto, agora);
  const valor = acharValor(linhas);

  // energia: número antes de "kWh", sem confundir com o preço ("R$ 1,86 /kWh")
  const kwhs = Array.from(t.matchAll(/(r\S?\s*)?(\d{1,3}(?:[.,]\d{1,3})?)\s*k\s?w\s?h\b/g)).filter((m) => !m[1]);
  const kwh = kwhs.length ? quantidade(kwhs[0][2]) : null;
  const ehCombustivel = /gasolina|etanol|diesel|\blitros?\b/.test(t);
  if (kwh || (/recarga|eletroposto/.test(t) && !ehCombustivel)) {
    return { tipo: 'recarga', dataHora, temHora, valor, local: acharLocal(linhas, 'recarga'), kwh, litros: null, km: null, combustivel: null };
  }
  if (!ehCombustivel) return null;

  const N = '(\\d{1,3}[.,]\\d{1,4})';
  const unit = t.match(new RegExp(`(?:unit[a-z]*|preco(?:\\s*/\\s*l[a-z]*)?|\\bx|r\\$\\s*/\\s*l\\S*)\\W*(?:r\\$)?\\s*${N}`)) ?? t.match(new RegExp(`${N}\\s*/\\s*l(?:itro)?\\b`));
  const preco = unit ? quantidade(unit[1]) : null;
  const q = t.match(new RegExp(`${N}\\s*(?:l|lt|lts|litros?)\\b(?!\\s*/)`)) ?? t.match(new RegExp(`(?:qtde?|quantidade|litros?)\\W*${N}`));
  let litros = q ? quantidade(q[1]) : null;
  // confere com valor ÷ preço; se o OCR errou os litros, a conta manda
  const pelaConta = valor && preco && preco > 1 && preco < 20 ? valor / preco : null;
  if (pelaConta && (!litros || Math.abs(litros - pelaConta) / pelaConta > 0.05)) litros = Math.round(pelaConta * 1000) / 1000;
  const k = t.match(/(?:\bkm\b(?!\s*\/)|h?odometro)\W{0,5}(\d[\d.]{2,8})/);
  const km = k ? Number(k[1].replace(/\D/g, '')) || null : null;
  return { tipo: 'abastecimento', dataHora, temHora, valor, local: acharLocal(linhas, 'abastecimento'), kwh: null, litros, km, combustivel: acharCombustivel(t) };
}

/** Todos os lançamentos do texto (a tela de histórico do app de recarga traz vários) */
export function lerRecibos(texto: string, agora = new Date()): ReciboLido[] {
  const linhas = texto.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const cabecalho = /^(?:.{0,8}\s)?\d{2}\/\d{2}\/\d{4}\s*\S?\s*\d{2}:\d{2}\W*$/;
  const inicios = linhas.map((l, i) => (cabecalho.test(l) ? i : -1)).filter((i) => i >= 0);
  const energias = linhas.filter((l) => /\d\s*k\s?w\s?h/i.test(l)).length;
  const blocos = inicios.length > 1 && energias > 1 ? inicios.map((ini, n) => linhas.slice(ini, inicios[n + 1])) : [linhas];
  return blocos.map((b) => lerUm(b, agora)).filter((r): r is ReciboLido => !!r && !!(r.valor || r.kwh || r.litros));
}
