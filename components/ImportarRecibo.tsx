'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Camera, FileUp, Fuel, Loader2, X, Zap } from 'lucide-react';
import { textoDoArquivo } from '@/lib/lerArquivo';
import { lerRecibos, ReciboLido } from '@/lib/lerRecibo';
import { Abastecimento, Recarga } from '@/types/database';
import { formatCurrency, formatNumber, parseDate } from '@/lib/utils';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  recargas: Recarga[];
  abastecimentos: Abastecimento[];
  /** Recibo escolhido: abre o formulário já preenchido para conferir */
  onLido: (r: ReciboLido) => void;
}

const mesmoDia = (a: Date, b: Date) => a.toDateString() === b.toDateString();

/** Importa a foto ou o PDF de um recibo de recarga ou abastecimento (leitura no próprio aparelho) */
export default function ImportarRecibo({ isOpen, onClose, recargas, abastecimentos, onLido }: Props) {
  const [lendo, setLendo] = useState('');
  const [erro, setErro] = useState('');
  const [achados, setAchados] = useState<ReciboLido[]>([]);
  const camera = useRef<HTMLInputElement>(null);
  const arquivo = useRef<HTMLInputElement>(null);
  const vez = useRef(0); // fechar a janela descarta a leitura em andamento

  useEffect(() => {
    vez.current++;
    setLendo('');
    setErro('');
    setAchados([]);
  }, [isOpen]);

  if (!isOpen) return null;

  const jaLancado = (r: ReciboLido) => {
    if (!r.dataHora || !r.valor) return false;
    const dia = new Date(r.dataHora);
    const lista: { data_hora: string; data: string; valor: number }[] = r.tipo === 'recarga' ? recargas : abastecimentos;
    return lista.some((x) => Math.abs(Number(x.valor) - r.valor!) < 0.01 && mesmoDia(parseDate(x.data_hora || x.data), dia));
  };

  async function ler(f: File | undefined) {
    if (!f) return;
    const minha = ++vez.current;
    setErro('');
    setAchados([]);
    setLendo('Abrindo…');
    try {
      const texto = await textoDoArquivo(f, (t) => minha === vez.current && setLendo(t));
      if (minha !== vez.current) return;
      const lista = lerRecibos(texto);
      if (!lista.length) setErro('Não achei uma recarga nem um abastecimento nesse arquivo. Tente uma foto mais nítida e reta, ou o PDF do recibo.');
      else if (lista.length === 1 && !jaLancado(lista[0])) onLido(lista[0]);
      else setAchados(lista);
    } catch (e) {
      if (minha !== vez.current) return;
      console.error(e);
      setErro(e instanceof Error && e.message.startsWith('Não consegui') ? e.message : 'Não consegui ler o arquivo. Confira a internet (o leitor é baixado na primeira vez) e tente de novo.');
    } finally {
      if (minha === vez.current) setLendo('');
    }
  }

  const aoEscolher = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    ler(f);
  };

  const botao =
    'flex flex-col items-center gap-2 py-5 rounded-2xl border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#1f1f1f] text-slate-900 dark:text-slate-100 text-xs font-bold hover:border-[#bef264]/50 disabled:opacity-50';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
      <div className="bg-white dark:bg-[#161616] border border-slate-200/80 dark:border-[#2a2a2a] w-full max-w-md rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="bg-[#0a0a0a] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-white/10 text-[#bef264]">
              <FileUp className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-base tracking-tight text-white">Importar recibo</h3>
              <p className="text-[11px] text-slate-300">Recarga ou abastecimento, por foto ou PDF</p>
            </div>
          </div>
          <button onClick={onClose} aria-label="Fechar" className="p-1.5 rounded-full hover:bg-white/10 text-slate-300 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-2 gap-3">
            <button type="button" className={botao} disabled={!!lendo} onClick={() => arquivo.current?.click()}>
              <FileUp className="w-6 h-6 text-[#bef264]" />
              Foto ou PDF salvo
            </button>
            <button type="button" className={botao} disabled={!!lendo} onClick={() => camera.current?.click()}>
              <Camera className="w-6 h-6 text-[#bef264]" />
              Tirar foto
            </button>
          </div>
          <input ref={arquivo} data-testid="recibo-arquivo" type="file" accept="image/*,application/pdf" className="hidden" onChange={aoEscolher} />
          <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" onChange={aoEscolher} />

          {lendo && (
            <p role="status" className="text-xs text-slate-500 dark:text-slate-300 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" /> {lendo}
            </p>
          )}
          {erro && (
            <div role="alert" className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{erro}</span>
            </div>
          )}

          {achados.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs text-slate-500 dark:text-slate-400">Toque no lançamento que quer importar:</p>
              {achados.map((r, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => onLido(r)}
                  className="w-full text-left p-3 rounded-2xl border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#1f1f1f] hover:border-[#bef264]/50 flex items-center gap-3"
                >
                  {r.tipo === 'recarga' ? <Zap className="w-5 h-5 text-blue-500 shrink-0" /> : <Fuel className="w-5 h-5 text-amber-500 shrink-0" />}
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-slate-900 dark:text-white">
                      {r.valor ? formatCurrency(r.valor) : 'Valor não lido'}
                      {r.kwh ? ` · ${formatNumber(r.kwh)} kWh` : r.litros ? ` · ${formatNumber(r.litros)} L` : ''}
                    </span>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {r.dataHora ? new Date(r.dataHora).toLocaleDateString('pt-BR') : 'Sem data'}
                      {r.local ? ` · ${r.local}` : ''}
                    </span>
                    {jaLancado(r) && <span className="block text-[11px] font-bold text-amber-500">Parece que já foi lançado (mesmo dia e valor)</span>}
                  </span>
                </button>
              ))}
            </div>
          )}

          <p className="text-[11px] text-slate-400">A leitura é feita no aparelho; o arquivo não é enviado nem guardado. Você confere os dados antes de salvar.</p>
        </div>
      </div>
    </div>
  );
}
