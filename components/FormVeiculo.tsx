'use client';

import ComboInput from './ComboInput';
import { MARCAS_VEICULOS, modelosDaMarca, bateriaDoModelo, autonomiaDoModelo } from '@/lib/catalogoVeiculos';
import React, { useState, useEffect } from 'react';
import { Veiculo } from '@/types/database';
import {
  getDefaultVehiclePhoto,
  getVehicleDisplayPhoto,
  searchPublicVehiclePhotos,
  buscarFotoDoModelo,
  PublicPhotoResult,
} from '@/lib/vehiclePhotos';
import {
  Car,
  X,
  Save,
  Trash2,
  AlertCircle,
  Image as ImageIcon,
  Dumbbell,
  Zap,
  Power,
  Search,
  Check,
  Sparkles,
  Loader2,
} from 'lucide-react';

interface FormVeiculoProps {
  veiculoToEdit?: Veiculo | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (veiculo: Partial<Veiculo>, isEdit: boolean) => Promise<void>;
  onDelete?: (placa: string) => Promise<void>;
}

export function FormVeiculo({
  veiculoToEdit,
  isOpen,
  onClose,
  onSave,
  onDelete,
}: FormVeiculoProps) {
  const [placa, setPlaca] = useState('');
  const [marca, setMarca] = useState('');
  const [modelo, setModelo] = useState('');
  const [foto, setFoto] = useState('');
  const [temAcademia, setTemAcademia] = useState(false);
  const [temCarregamento, setTemCarregamento] = useState(true);
  const [ativo, setAtivo] = useState(true);
  const [bateria, setBateria] = useState('');
  const [bateriaManual, setBateriaManual] = useState(false);
  const [autonomia, setAutonomia] = useState(''); // vazio = a do modelo
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);

  // Busca de fotos públicas
  const [searchingPhotos, setSearchingPhotos] = useState(false);
  const [publicPhotos, setPublicPhotos] = useState<PublicPhotoResult[]>([]);
  const [showPhotoPicker, setShowPhotoPicker] = useState(false);

  // Rastreamento para não perder dados digitados quando a janela/celular perde o foco
  const prevOpenRef = React.useRef(false);
  const editingPlacaRef = React.useRef<string | null>(null);

  useEffect(() => {
    const justOpened = isOpen && !prevOpenRef.current;
    const editingChanged = (veiculoToEdit?.placa || null) !== editingPlacaRef.current;
    prevOpenRef.current = isOpen;

    if (!isOpen) return;

    if (justOpened || editingChanged) {
      editingPlacaRef.current = veiculoToEdit?.placa || null;
      if (veiculoToEdit) {
        setPlaca(veiculoToEdit.placa);
        setMarca(veiculoToEdit.marca);
        setModelo(veiculoToEdit.modelo);
        setFoto(veiculoToEdit.foto || '');
        setTemAcademia(Boolean(veiculoToEdit.tem_academia));
        setTemCarregamento(veiculoToEdit.tem_carregamento !== false);
        setAtivo(veiculoToEdit.ativo !== false);
        setBateria(veiculoToEdit.bateria_kwh ? String(veiculoToEdit.bateria_kwh).replace('.', ',') : '');
        setBateriaManual(Boolean(veiculoToEdit.bateria_kwh));
        setAutonomia(veiculoToEdit.autonomia_eletrica ? String(veiculoToEdit.autonomia_eletrica).replace('.', ',') : '');
      } else {
        setPlaca('');
        setMarca('');
        setModelo('');
        setFoto('');
        setTemAcademia(false);
        setTemCarregamento(true);
        setAtivo(true);
        setBateria('');
        setBateriaManual(false);
        setAutonomia('');
      }
      setError(null);
      setShowConfirmDelete(false);
      setPublicPhotos([]);
      setShowPhotoPicker(false);
    }
  }, [veiculoToEdit, isOpen]);

  // bateria sugerida pelo modelo (até o usuário digitar outra)
  const bateriaSugerida = bateriaDoModelo(marca, modelo);
  const autonomiaSugerida = autonomiaDoModelo(marca, modelo);
  useEffect(() => {
    if (!bateriaManual) setBateria(bateriaSugerida ? String(bateriaSugerida).replace('.', ',') : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bateriaSugerida, bateriaManual]);

  if (!isOpen) return null;

  const isEdit = Boolean(veiculoToEdit);
  const displayPhoto = getVehicleDisplayPhoto({ marca, modelo, foto });

  const handleSearchPhotos = async () => {
    const query = `${marca} ${modelo}`.trim();
    if (!query) {
      setError('Preencha a marca ou o modelo antes de buscar fotos.');
      return;
    }
    setError(null);
    setSearchingPhotos(true);
    setShowPhotoPicker(true);
    try {
      const results = await searchPublicVehiclePhotos(query, marca.trim(), modelo.trim());
      setPublicPhotos(results);
    } catch (err: any) {
      console.error(err);
      setError('Não foi possível buscar fotos online no momento.');
    } finally {
      setSearchingPhotos(false);
    }
  };

  const handleSelectPublicPhoto = (url: string) => {
    setFoto(url);
    setShowPhotoPicker(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanPlaca = placa.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    if (!cleanPlaca) {
      setError('Informe a placa do veículo.');
      return;
    }
    if (!marca.trim()) {
      setError('Informe a marca.');
      return;
    }
    if (!modelo.trim()) {
      setError('Informe o modelo.');
      return;
    }

    // Se o usuário não colocou foto própria, busca automaticamente foto pública sem direitos autorais
    // sem foto própria: procura uma foto do modelo exato; só cai na genérica se nada for achado
    let finalFoto = foto.trim();
    if (!finalFoto) {
      setLoading(true);
      finalFoto = (await buscarFotoDoModelo(marca.trim(), modelo.trim())) || getDefaultVehiclePhoto(marca.trim(), modelo.trim());
    }

    try {
      setLoading(true);
      await onSave(
        {
          placa: cleanPlaca,
          marca: marca.trim(),
          modelo: modelo.trim(),
          foto: finalFoto || null,
          tem_academia: temCarregamento && temAcademia,
          tem_carregamento: temCarregamento,
          ativo,
          autonomia_eletrica: temCarregamento && parseFloat(autonomia.replace(',', '.')) > 0 ? parseFloat(autonomia.replace(',', '.')) : null,
          bateria_kwh: temCarregamento && parseFloat(bateria.replace(',', '.')) > 0 ? parseFloat(bateria.replace(',', '.')) : null,
        },
        isEdit
      );
      onClose();
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Erro ao salvar veículo no banco.');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!veiculoToEdit || !onDelete) return;
    try {
      setLoading(true);
      await onDelete(veiculoToEdit.placa);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Erro ao excluir veículo.');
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
            <div className="p-2 rounded-xl bg-white/10 text-[#bef264]">
              <Car className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-base tracking-tight text-white">
                {isEdit ? 'Editar Veículo' : 'Novo Veículo'}
              </h3>
              <p className="text-[11px] text-slate-300">
                {isEdit ? 'Atualize as informações do carro' : 'Cadastre seu carro para gestão individual'}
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

        {/* Formulário com Scroll Suave */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {error && (
            <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Pré-visualização da Foto Atual */}
          <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-[#1f1f1f] border border-slate-200 dark:border-[#2a2a2a]">
            <div className="w-16 h-14 rounded-xl bg-slate-200 dark:bg-slate-800 overflow-hidden relative flex-shrink-0 border border-slate-300/60 dark:border-slate-700">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={displayPhoto}
                alt="Foto do veículo"
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = getDefaultVehiclePhoto(marca, modelo);
                }}
              />
            </div>
            <div className="flex-1 min-w-0">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                Foto do Veículo
              </span>
              <p className="text-xs text-slate-700 dark:text-slate-300 truncate">
                {foto ? 'Foto personalizada' : 'Foto pública automática (sem direitos autorais)'}
              </p>
              <button
                type="button"
                onClick={handleSearchPhotos}
                disabled={searchingPhotos}
                className="mt-1 text-[11px] font-bold text-[#bef264] hover:text-[#d9f99d] flex items-center gap-1"
              >
                {searchingPhotos ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Search className="w-3 h-3" />
                )}
                <span>Buscar foto pública na web</span>
              </button>
            </div>
          </div>

          {/* Seletor de Fotos Públicas Encontradas */}
          {showPhotoPicker && (
            <div className="p-3 rounded-2xl bg-orange-50/50 dark:bg-slate-900 border border-orange-200 dark:border-slate-700 space-y-2 animate-in fade-in">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-[#bef264]" />
                  Fotos públicas sugeridas (Wikimedia):
                </span>
                <button
                  type="button"
                  onClick={() => setShowPhotoPicker(false)}
                  className="text-[10px] text-slate-500 hover:text-slate-800"
                >
                  Fechar
                </button>
              </div>

              {publicPhotos.length === 0 && !searchingPhotos ? (
                <p className="text-xs text-slate-500 py-2">
                  Nenhuma foto deste modelo encontrada. Você pode colar o link de uma foto sua no campo abaixo.
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-2 max-h-36 overflow-y-auto pt-1">
                  {publicPhotos.map((p, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSelectPublicPhoto(p.url)}
                      className="group relative h-16 rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700 hover:border-[#bef264] focus:ring-2 focus:ring-[#bef264] transition-all bg-slate-100 dark:bg-slate-800"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={p.url}
                        alt={p.title}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = getDefaultVehiclePhoto(marca, modelo);
                        }}
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                        <Check className="w-4 h-4 text-white" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Placa */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Placa do Veículo *
            </label>
            <input
              type="text"
              placeholder="Ex: ABC1D23"
              value={placa}
              onChange={(e) => setPlaca(e.target.value.toUpperCase())}
              disabled={isEdit}
              maxLength={8}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-slate-50/50 dark:bg-[#1f1f1f] text-slate-900 dark:text-slate-100 font-mono text-sm uppercase tracking-wider font-bold focus:outline-none focus:ring-2 focus:ring-[#bef264]"
            />
          </div>

          {/* Marca e Modelo (com datalists para sugestão ou valor novo) */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Marca *
              </label>
              <ComboInput
                placeholder="Ex: Geely, BYD"
                value={marca}
                onChange={setMarca}
                options={MARCAS_VEICULOS}
                inputClassName="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-slate-50/50 dark:bg-[#1f1f1f] text-slate-900 dark:text-slate-100 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#bef264]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Modelo *
              </label>
              <ComboInput
                placeholder="Ex: EX5 EM-i, Song Pro"
                value={modelo}
                onChange={setModelo}
                options={modelosDaMarca(marca)}
                inputClassName="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-slate-50/50 dark:bg-[#1f1f1f] text-slate-900 dark:text-slate-100 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#bef264]"
              />
            </div>
          </div>

          {/* Campo de URL Própria para Foto */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 flex items-center justify-between">
              <span>Link da Foto Própria (Opcional)</span>
              {foto && (
                <button
                  type="button"
                  onClick={() => setFoto('')}
                  className="text-[10px] text-[#bef264] hover:underline"
                >
                  Usar pública padrão
                </button>
              )}
            </label>
            <div className="relative">
              <input
                type="url"
                placeholder="Cole URL direta ou do Google Drive"
                value={foto}
                onChange={(e) => setFoto(e.target.value)}
                className="w-full px-3.5 py-2.5 pl-9 rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-slate-50/50 dark:bg-[#1f1f1f] text-slate-900 dark:text-slate-100 text-xs focus:outline-none focus:ring-2 focus:ring-[#bef264]"
              />
              <ImageIcon className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            </div>
            <p className="text-[10px] text-slate-400">
              Se deixar em branco, o LitroWatt IAZ associa automaticamente uma foto pública e sem direitos autorais.
            </p>
          </div>

          {/* VEÍCULO ATIVO: desativar esconde o veículo sem apagar o histórico */}
          {veiculoToEdit && (
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#1f1f1f] border border-slate-200 dark:border-[#2a2a2a]">
              <label className="flex items-center justify-between cursor-pointer">
                <div className="flex items-center gap-2.5">
                  <div className={`p-2 rounded-xl ${ativo ? 'bg-lime-300/15 text-lime-600 dark:text-lime-300' : 'bg-slate-200 dark:bg-slate-800 text-slate-500'}`}>
                    <Power className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block">Veículo ativo</span>
                    <span className="text-[10px] text-slate-500 block">
                      Desmarque para desativar: some do resumo e dos lançamentos, mas o histórico fica guardado
                    </span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={ativo}
                  onChange={(e) => setAtivo(e.target.checked)}
                  className="w-5 h-5 rounded-lg text-[#bef264] focus:ring-[#bef264] border-slate-300 dark:border-slate-600 cursor-pointer"
                />
              </label>
            </div>
          )}

          {/* TEM CARREGAMENTO (parte elétrica) */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#1f1f1f] border border-slate-200 dark:border-[#2a2a2a] space-y-2">
            <label className="flex items-center justify-between cursor-pointer">
              <div className="flex items-center gap-2.5">
                <div className={`p-2 rounded-xl ${temCarregamento ? 'bg-blue-500/10 text-blue-600' : 'bg-slate-200 dark:bg-slate-800 text-slate-500'}`}>
                  <Zap className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block">
                    Tem carregamento (elétrico/híbrido)
                  </span>
                  <span className="text-[10px] text-slate-500 block">
                    Desmarque para carros só a combustão: esconde energia, recargas e academia
                  </span>
                </div>
              </div>
              <input
                type="checkbox"
                checked={temCarregamento}
                onChange={(e) => setTemCarregamento(e.target.checked)}
                className="w-5 h-5 rounded-lg text-[#bef264] focus:ring-[#bef264] border-slate-300 dark:border-slate-600 cursor-pointer"
              />
            </label>
          </div>

          {temCarregamento && (
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 flex items-center justify-between">
                <span>Bateria (kWh)</span>
                {bateriaSugerida && bateriaManual && String(bateriaSugerida).replace('.', ',') !== bateria && (
                  <button type="button" onClick={() => setBateriaManual(false)} className="text-[10px] text-[#bef264] hover:underline">
                    Usar a do modelo ({String(bateriaSugerida).replace('.', ',')} kWh)
                  </button>
                )}
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="Ex: 29,8"
                value={bateria}
                onChange={(e) => (setBateriaManual(true), setBateria(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-slate-50/50 dark:bg-[#1f1f1f] text-slate-900 dark:text-slate-100 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#bef264]"
              />
              <p className="text-[10px] text-slate-400">
                {bateriaSugerida && !bateriaManual
                  ? 'Preenchida pelo modelo. Usada para calcular quanta energia o carro tinha em cada recarga.'
                  : 'Capacidade útil da bateria. Usada para calcular quanta energia o carro tinha em cada recarga.'}
              </p>
            </div>
          )}

          {temCarregamento && (
            <div className="space-y-1">
              <label htmlFor="autonomia-eletrica" className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Autonomia no elétrico (km)
              </label>
              <input
                id="autonomia-eletrica"
                type="text"
                inputMode="decimal"
                placeholder={autonomiaSugerida ? `${autonomiaSugerida} (do modelo)` : 'Ex: 112'}
                value={autonomia}
                onChange={(e) => setAutonomia(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-slate-50/50 dark:bg-[#1f1f1f] text-slate-900 dark:text-slate-100 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#bef264]"
              />
              <p className="text-[10px] text-slate-400">
                Quantos km ele faz com a bateria cheia, sem gasolina. Usada para estimar os km rodados no elétrico.
                {autonomiaSugerida ? ' Em branco, usa a do modelo (Inmetro).' : ''}
              </p>
            </div>
          )}

          {/* CONFIGURAÇÃO DO ITEM ACADEMIA (NOVO REQUISITO) */}
          {temCarregamento && (
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#1f1f1f] border border-slate-200 dark:border-[#2a2a2a] space-y-2">
            <label className="flex items-center justify-between cursor-pointer">
              <div className="flex items-center gap-2.5">
                <div className={`p-2 rounded-xl ${temAcademia ? 'bg-[#bef264]/10 text-[#bef264]' : 'bg-slate-200 dark:bg-slate-800 text-slate-500'}`}>
                  <Dumbbell className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block">
                    Vincular a Recargas na Academia
                  </span>
                  <span className="text-[10px] text-slate-500 block">
                    Exibe a aba de academia e a opção no cadastro de recargas
                  </span>
                </div>
              </div>
              <input
                type="checkbox"
                checked={temAcademia}
                onChange={(e) => setTemAcademia(e.target.checked)}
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
                    Confirmar Exclusão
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
                <span>{loading ? 'Salvando...' : 'Salvar Veículo'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

export default FormVeiculo;
