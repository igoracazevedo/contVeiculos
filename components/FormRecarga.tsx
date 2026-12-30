'use client';

import React, { useState, useEffect } from 'react';
import { Recarga, Veiculo } from '@/types/database';
import type { ReciboLido } from '@/lib/lerRecibo';
import {
  formatCurrency,
  formatNumber,
  dateToInputDateTime,
  formatToDbDate,
  formatToDbDateTime,
  formatCurrencyMask,
  parseCurrencyMask,
} from '@/lib/utils';
import {
  Zap,
  X,
  Save,
  Trash2,
  MapPin,
  Dumbbell,
  AlertCircle,
  Loader2,
  BatteryCharging,
} from 'lucide-react';

interface FormRecargaProps {
  recargaToEdit?: Recarga | null;
  /** Dados lidos de um recibo importado (lançamento novo já preenchido) */
  recibo?: ReciboLido | null;
  veiculos: Veiculo[];
  defaultPlaca?: string;
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: Partial<Recarga>, isEdit: boolean) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

export function FormRecarga({
  recargaToEdit,
  recibo,
  veiculos,
  defaultPlaca,
  isOpen,
  onClose,
  onSave,
  onDelete,
}: FormRecargaProps) {
  const [placa, setPlaca] = useState('');
  const [dataHora, setDataHora] = useState('');
  const [percInicial, setPercInicial] = useState<string>('');
  const [percFinal, setPercFinal] = useState<string>('');
  const [kwa, setKwa] = useState<string>('');
  const [valorMasked, setValorMasked] = useState<string>('');
  const [local, setLocal] = useState('');
  const [km, setKm] = useState('');
  const [academia, setAcademia] = useState(false);
  // % inicial calculada pela energia recebida (até o usuário digitar a dele)
  const [inicialManual, setInicialManual] = useState(false);

  const [loading, setLoading] = useState(false);
  const [gettingLocation, setGettingLocation] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);

  // Rastreamento para não perder dados digitados quando a janela/celular perde o foco
  const prevOpenRef = React.useRef(false);
  const editingIdRef = React.useRef<string | null>(null);

  useEffect(() => {
    const justOpened = isOpen && !prevOpenRef.current;
    const editingChanged = (recargaToEdit?.id || null) !== editingIdRef.current;
    prevOpenRef.current = isOpen;

    if (!isOpen) return;

    if (justOpened || editingChanged) {
      editingIdRef.current = recargaToEdit?.id || null;
      if (recargaToEdit) {
        setPlaca(recargaToEdit.placa);
        setDataHora(dateToInputDateTime(recargaToEdit.data_hora || recargaToEdit.data));
        setPercInicial(String(recargaToEdit.perc_inicial ?? '').replace('.', ','));
        setPercFinal(String(recargaToEdit.perc_final ?? '').replace('.', ','));
        setKwa(String(recargaToEdit.kwa ?? ''));
        setValorMasked(
          recargaToEdit.valor !== undefined && recargaToEdit.valor !== null
            ? formatCurrencyMask(Math.round(recargaToEdit.valor * 100))
            : ''
        );
        setLocal(recargaToEdit.local || '');
        setKm(recargaToEdit.km ? String(recargaToEdit.km) : '');
        setAcademia(Boolean(recargaToEdit.academia));
        setInicialManual(true);
      } else {
        const eletricos = veiculos.filter((v) => v.tem_carregamento !== false);
        const initialPlaca = defaultPlaca || (eletricos.length > 0 ? eletricos[0].placa : '');
        setPlaca(initialPlaca);
        setDataHora(recibo ? recibo.dataHora || '' : dateToInputDateTime(new Date().toISOString()));
        const bat = veiculos.find((v) => v.placa === initialPlaca)?.bateria_kwh;
        setPercInicial(bat ? '' : '20');
        setInicialManual(!bat);
        setPercFinal('100');
        setKwa(recibo?.kwh ? String(recibo.kwh).replace('.', ',') : '');
        setValorMasked(recibo?.valor ? formatCurrencyMask(Math.round(recibo.valor * 100)) : '0,00');
        setLocal(recibo?.local || '');
        setKm('');
        setAcademia(false);
      }
      setError(null);
      setShowConfirmDelete(false);
    }
  }, [recargaToEdit, isOpen]);

  // energia na bateria: inicial = final − kWh recebidos / capacidade
  const bateriaKwh = Number(veiculos.find((v) => v.placa === placa)?.bateria_kwh) || 0;
  const numKwaCalc = parseFloat(kwa.replace(',', '.'));
  const numFinalCalc = parseFloat(percFinal.replace(',', '.'));
  const inicialCalculada =
    bateriaKwh > 0 && numKwaCalc >= 0 && numFinalCalc >= 0 && numFinalCalc <= 100
      ? Math.max(0, Math.round((numFinalCalc - (numKwaCalc / bateriaKwh) * 100) * 10) / 10)
      : null;
  useEffect(() => {
    if (!isOpen || inicialManual || inicialCalculada === null) return;
    setPercInicial(String(inicialCalculada).replace('.', ','));
  }, [isOpen, inicialManual, inicialCalculada]);

  if (!isOpen) return null;

  // o que o recibo não trouxe
  const faltando = recibo ? [!recibo.dataHora && 'data', !recibo.temHora && recibo.dataHora && 'hora', !recibo.kwh && 'energia', !recibo.valor && 'valor'].filter(Boolean) : [];

  const isEdit = Boolean(recargaToEdit);
  const numInicialView = parseFloat(percInicial.replace(',', '.'));
  const kwhAntes = bateriaKwh > 0 && numInicialView >= 0 ? (numInicialView / 100) * bateriaKwh : null;
  const kwhDepois = bateriaKwh > 0 && numFinalCalc >= 0 ? (numFinalCalc / 100) * bateriaKwh : null;
  const valorNum = parseCurrencyMask(valorMasked);
  const tarifa = numKwaCalc > 0 && valorNum > 0 ? valorNum / numKwaCalc : null;
  const fmtKwh = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  // Verifica se o veículo selecionado possui o recurso de academia habilitado
  const selectedVehicle = veiculos.find((v) => v.placa === placa);
  const vehicleHasAcademia = Boolean(selectedVehicle?.tem_academia);

  const handleGetLocation = () => {
    if (!navigator.geolocation) {
      alert('Geolocalização não é suportada pelo seu navegador.');
      return;
    }
    setGettingLocation(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setLocal(`${latitude.toFixed(6)}, ${longitude.toFixed(6)}`);
        setGettingLocation(false);
      },
      (err) => {
        console.warn('Erro ao obter localização:', err);
        alert('Não foi possível obter a localização atual.');
        setGettingLocation(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleValorChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const masked = formatCurrencyMask(e.target.value);
    setValorMasked(masked);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!placa) {
      setError('Selecione o veículo da recarga.');
      return;
    }
    if (!dataHora) {
      setError('Informe a data da recarga.');
      return;
    }

    const numInicial = parseFloat(percInicial.replace(',', '.'));
    const numFinal = parseFloat(percFinal.replace(',', '.'));
    const numKwa = parseFloat(kwa.replace(',', '.'));
    const numValor = parseCurrencyMask(valorMasked);

    if (isNaN(numInicial) || numInicial < 0 || numInicial > 100) {
      setError('A porcentagem inicial da bateria deve ser entre 0% e 100%.');
      return;
    }
    if (isNaN(numFinal) || numFinal < 0 || numFinal > 100) {
      setError('A porcentagem final da bateria deve ser entre 0% e 100%.');
      return;
    }
    if (numFinal < numInicial) {
      setError('A porcentagem final não pode ser menor que a inicial.');
      return;
    }
    if (isNaN(numKwa) || numKwa < 0) {
      setError('Informe a quantidade de kWh recarregada.');
      return;
    }

    const dateObj = new Date(dataHora || new Date().toISOString());

    try {
      setLoading(true);
      await onSave(
        {
          id: recargaToEdit?.id,
          placa,
          data_hora: formatToDbDateTime(dateObj),
          data: formatToDbDate(dateObj),
          perc_inicial: numInicial,
          perc_final: numFinal,
          kwa: numKwa,
          valor: numValor,
          local: local.trim() || null,
          km: Number(km.split(',')[0].replace(/\D/g, '')) || null,
          // Se o veículo não tiver academia habilitada, salva false
          academia: vehicleHasAcademia ? academia : false,
        },
        isEdit
      );
      onClose();
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Erro ao registrar recarga.');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!recargaToEdit || !onDelete) return;
    try {
      setLoading(true);
      await onDelete(recargaToEdit.id);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Erro ao excluir recarga.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-[#161616] border border-slate-200/80 dark:border-[#2a2a2a] w-full max-w-md rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Cabeçalho Topo Azul-Marinho IAZ */}
        <div className="bg-[#0a0a0a] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-white/10 text-blue-400">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-base tracking-tight text-white">
                {isEdit ? 'Editar Recarga' : 'Nova Recarga Elétrica'}
              </h3>
              <p className="text-[11px] text-slate-300">
                {isEdit ? 'Atualize os dados da recarga' : 'LitroWatt IAZ • Gestão de Energia'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/10 text-slate-300 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {recibo && !isEdit && (
            <div className="p-3 rounded-2xl bg-[#bef264]/10 border border-[#bef264]/30 text-slate-700 dark:text-slate-200 text-xs">
              Lido do recibo. Confira antes de salvar
              {faltando.length > 0 && <b> · falta preencher: {faltando.join(', ')}</b>}
            </div>
          )}

          {error && (
            <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Veículo e Data */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Veículo *
              </label>
              <select
                value={placa}
                onChange={(e) => setPlaca(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-slate-50/50 dark:bg-[#1f1f1f] text-slate-900 dark:text-slate-100 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#bef264]"
              >
                {veiculos.filter((v) => v.tem_carregamento !== false || v.placa === placa).map((v) => (
                  <option key={v.placa} value={v.placa}>
                    {v.placa} - {v.modelo}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Data e Hora *
              </label>
              <input
                type="datetime-local"
                value={dataHora}
                onChange={(e) => setDataHora(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-slate-50/50 dark:bg-[#1f1f1f] text-slate-900 dark:text-slate-100 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#bef264]"
              />
            </div>
          </div>

          {/* Bateria: % Inicial e % Final */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#1f1f1f] border border-slate-200 dark:border-[#2a2a2a] space-y-2.5">
            <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
              <BatteryCharging className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              Nível da Bateria
            </span>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <span className="text-[10px] text-slate-500 font-medium">Bateria Inicial (%)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="20"
                  value={percInicial}
                  onChange={(e) => (setInicialManual(true), setPercInicial(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm font-bold text-center focus:outline-none focus:ring-2 focus:ring-[#bef264]"
                />
              </div>

              <div className="space-y-1">
                <span className="text-[10px] text-slate-500 font-medium">Bateria Final (%)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="100"
                  value={percFinal}
                  onChange={(e) => setPercFinal(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm font-bold text-center focus:outline-none focus:ring-2 focus:ring-[#bef264]"
                />
              </div>
            </div>
          </div>

          {bateriaKwh > 0 ? (
            <div className="p-3 rounded-2xl bg-blue-500/5 border border-blue-500/20 text-[11px] text-slate-600 dark:text-slate-300 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span>
                  Tinha <b className="text-slate-900 dark:text-white">{kwhAntes !== null ? `${fmtKwh(kwhAntes)} kWh` : '—'}</b>
                  {' · '}ficou com <b className="text-slate-900 dark:text-white">{kwhDepois !== null ? `${fmtKwh(kwhDepois)} kWh` : '—'}</b>
                  <span className="text-slate-400"> (bateria de {fmtKwh(bateriaKwh)} kWh)</span>
                </span>
                {inicialManual && inicialCalculada !== null && String(inicialCalculada) !== percInicial.replace(',', '.') && (
                  <button type="button" onClick={() => setInicialManual(false)} className="shrink-0 text-[10px] font-semibold text-blue-600 dark:text-blue-400 hover:underline">
                    Calcular ({String(inicialCalculada).replace('.', ',')}%)
                  </button>
                )}
              </div>
              {!inicialManual && <p className="text-[10px] text-slate-400">% inicial calculada pela energia recebida e pela % final (estimativa: não desconta a perda da recarga).</p>}
            </div>
          ) : (
            <p className="text-[10px] text-slate-400 -mt-1">Informe o tamanho da bateria no cadastro do veículo para calcular a energia que o carro tinha.</p>
          )}

          {/* Energia (kWh) e Valor Total (R$) com Máscara Brasileira */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Energia (kWh) *
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="Ex: 15,5"
                value={kwa}
                onChange={(e) => setKwa(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-slate-50/50 dark:bg-[#1f1f1f] text-slate-900 dark:text-slate-100 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#bef264]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Valor Total (R$) *
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-400">R$</span>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="0,00"
                  value={valorMasked}
                  onChange={handleValorChange}
                  className="w-full px-3.5 py-2.5 pl-9 rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-slate-50/50 dark:bg-[#1f1f1f] text-slate-900 dark:text-slate-100 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#bef264]"
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Tarifa:{' '}
                <b className="text-slate-900 dark:text-white">
                  {tarifa !== null ? `${tarifa.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 3 })}/kWh` : '—'}
                </b>
              </p>
            </div>
          </div>

          {/* Odômetro (opcional) */}
          <div className="space-y-1">
            <label htmlFor="km-recarga" className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              KM do odômetro (opcional)
            </label>
            <input
              id="km-recarga"
              type="text"
              inputMode="numeric"
              placeholder="Ex: 603"
              value={km}
              onChange={(e) => setKm(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-slate-50/50 dark:bg-[#1f1f1f] text-slate-900 dark:text-slate-100 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#bef264]"
            />
            <p className="text-[10px] text-slate-400">Com o KM em duas recargas, o app separa quanto foi no elétrico e quanto foi na gasolina.</p>
          </div>

          {/* Local da Recarga (input + datalist) */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 flex items-center justify-between">
              <span>Local ou Coordenadas (Opcional)</span>
              <button
                type="button"
                onClick={handleGetLocation}
                disabled={gettingLocation}
                className="text-[11px] font-bold text-[#bef264] hover:text-[#d9f99d] flex items-center gap-1"
              >
                {gettingLocation ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <MapPin className="w-3 h-3" />
                )}
                <span>GPS Atual</span>
              </button>
            </label>
            <input
              type="text"
              list="locais-recarga"
              placeholder="Ex: Garagem Residencial, Estação de Recarga..."
              value={local}
              onChange={(e) => setLocal(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-slate-50/50 dark:bg-[#1f1f1f] text-slate-900 dark:text-slate-100 text-xs focus:outline-none focus:ring-2 focus:ring-[#bef264]"
            />
            <datalist id="locais-recarga">
              <option value="Garagem Residencial" />
              <option value="Academia" />
              <option value="Posto Shell Recharge" />
              <option value="Shopping Center" />
              <option value="Trabalho / Escritório" />
            </datalist>
          </div>

          {/* CHECKBOX ACADEMIA: CONDICIONADO AO VEÍCULO SELECIONADO TER ACADEMIA HABILITADA */}
          {vehicleHasAcademia && (
            <div className="p-3.5 rounded-2xl bg-orange-50/60 dark:bg-[#1f1f1f] border border-orange-200/80 dark:border-[#2a2a2a] space-y-2 animate-in fade-in">
              <label className="flex items-center justify-between cursor-pointer">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`p-2 rounded-xl ${
                      academia
                        ? 'bg-[#bef264] text-white shadow-sm'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                    }`}
                  >
                    <Dumbbell className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block">
                      Recarga na Academia
                    </span>
                    <span className="text-[10px] text-slate-500 block">
                      Contabiliza idas e saldo da academia
                    </span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={academia}
                  onChange={(e) => setAcademia(e.target.checked)}
                  className="w-5 h-5 rounded-lg text-[#bef264] focus:ring-[#bef264] border-slate-300 dark:border-slate-600 cursor-pointer"
                />
              </label>
            </div>
          )}

          {/* Botões de Ação */}
          <div className="pt-2 flex items-center justify-between gap-3">
            {isEdit && onDelete ? (
              showConfirmDelete ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={loading}
                    className="px-3 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl transition-all"
                  >
                    Confirmar
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowConfirmDelete(false)}
                    className="px-3 py-2.5 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs rounded-xl"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowConfirmDelete(true)}
                  className="px-3 py-2.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl text-xs font-semibold flex items-center gap-1 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Excluir</span>
                </button>
              )
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-xs rounded-xl hover:bg-slate-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-5 py-2.5 bg-[#bef264] hover:bg-[#d9f99d] text-white font-bold text-xs rounded-xl shadow-md shadow-lime-300/20 flex items-center gap-1.5 transition-all active:scale-95 disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{loading ? 'Salvando...' : 'Salvar Recarga'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

export default FormRecarga;
