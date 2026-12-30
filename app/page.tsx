'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { Veiculo, Abastecimento, Recarga, UsuarioLiberado, descricaoCombustivel } from '@/types/database';
import {
  formatCurrency,
  formatNumber,
  calcularMediaKmL,
  temCarregamento,
  formatDateBR,
  parseDate,
  getMonthName,
} from '@/lib/utils';
import { LogoBadge } from '@/components/LogoBadge';
import { TelaAbertura, useAbertura } from '@/components/TelaAbertura';
import { CarCard } from '@/components/CarCard';
import { getVehicleDisplayPhoto, getDefaultVehiclePhoto } from '@/lib/vehiclePhotos';
import { HierarquiaAnoMes } from '@/components/HierarquiaAnoMes';
import { GraficosScreen } from '@/components/GraficosScreen';
import { FormVeiculo } from '@/components/FormVeiculo';
import { FormAbastecimento } from '@/components/FormAbastecimento';
import { FormRecarga } from '@/components/FormRecarga';
import ImportarRecibo from '@/components/ImportarRecibo';
import { kmEletricoPorRecarga, trechosPorOdometro } from '@/lib/kmEletrico';
import type { ReciboLido } from '@/lib/lerRecibo';
import { LoginScreen } from '@/components/LoginScreen';
import { AccessBlockedScreen, BlockReason } from '@/components/AccessBlockedScreen';
import { GerenciarUsuariosModal } from '@/components/GerenciarUsuariosModal';
import {
  Fuel,
  Zap,
  Dumbbell,
  Plus,
  RefreshCw,
  Car,
  TrendingUp,
  Clock,
  Layers,
  Sparkles,
  AlertCircle,
  X,
  CheckCircle2,
  Users,
  LogOut,
  ShieldCheck,
  Search,
  HelpCircle,
  Moon,
  Sun,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  BarChart3,
  Download,
  Filter,
  FileUp,
} from 'lucide-react';

export type IazTab = 'resumo' | 'gasolina' | 'energia' | 'graficos' | 'academia' | 'veiculos';

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<IazTab>('resumo');

  // Estados de Autenticação e Whitelist
  const [authLoading, setAuthLoading] = useState(true);
  const [sessionUser, setSessionUser] = useState<any>(null);
  const [whitelistStatus, setWhitelistStatus] = useState<
    'checking' | 'authorized' | 'unauthorized' | 'expired' | 'not_started' | 'inactive' | 'table_missing'
  >('checking');
  const [whitelistData, setWhitelistData] = useState<UsuarioLiberado | null>(null);
  const [isUsersModalOpen, setIsUsersModalOpen] = useState(false);

  // Modo de visualização para admins: 'my_records' ou 'all_records'
  const [viewAllRecords, setViewAllRecords] = useState(false);

  // Dados do banco Supabase
  const [veiculos, setVeiculos] = useState<Veiculo[]>([]);
  // Desativados somem do resumo, dos filtros e dos lançamentos (o histórico continua guardado)
  const veiculosAtivos = useMemo(() => veiculos.filter((v) => v.ativo !== false), [veiculos]);
  const veiculosInativos = useMemo(() => veiculos.filter((v) => v.ativo === false), [veiculos]);
  const [abastecimentos, setAbastecimentos] = useState<Abastecimento[]>([]);
  const [recargas, setRecargas] = useState<Recarga[]>([]);

  // Filtro de veículo selecionado (null = todos)
  const [selectedPlaca, setSelectedPlaca] = useState<string | null>(null);

  // Estados de controle de UI
  const [loading, setLoading] = useState(true);
  // Abertura até os dados da 1ª tela carregarem
  const abertura = useAbertura(!loading);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<{ text: string; type?: 'success' | 'error' } | null>(null);

  // Padrão IAZ: Ocultar valores monetários (Olho)
  const [hideValues, setHideValues] = useState<boolean>(false);

  // Padrão IAZ: Modo Escuro (.dark-theme)
  const [isDark, setIsDark] = useState<boolean>(false);

  // Padrão IAZ: Menu de Perfil / Avatar Dropdown
  const [isProfileOpen, setIsProfileOpen] = useState<boolean>(false);

  // Padrão IAZ: Barra de Busca Rápida
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Padrão IAZ: Guia de Ajuda Contextual (?)
  const [isHelpOpen, setIsHelpOpen] = useState<boolean>(false);

  // Seletor de Período em Linha Única (Mês Atual por padrão)
  const [selectedPeriodDate, setSelectedPeriodDate] = useState<Date>(new Date());
  const [filterByPeriod, setFilterByPeriod] = useState<boolean>(false);

  // Modais de Criação e Edição
  const [isVehicleModalOpen, setIsVehicleModalOpen] = useState(false);
  const [vehicleToEdit, setVehicleToEdit] = useState<Veiculo | null>(null);

  const [isFuelModalOpen, setIsFuelModalOpen] = useState(false);
  const [fuelToEdit, setFuelToEdit] = useState<Abastecimento | null>(null);

  const [isRechargeModalOpen, setIsRechargeModalOpen] = useState(false);
  const [rechargeToEdit, setRechargeToEdit] = useState<Recarga | null>(null);

  // Importação de recibo (foto ou PDF): os dados lidos abrem o formulário preenchido
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [recibo, setRecibo] = useState<ReciboLido | null>(null);
  const handleReciboLido = (r: ReciboLido) => {
    setIsImportOpen(false);
    setRecibo(r);
    if (r.tipo === 'recarga') {
      setRechargeToEdit(null);
      setIsRechargeModalOpen(true);
    } else {
      setFuelToEdit(null);
      setIsFuelModalOpen(true);
    }
  };

  // Inicialização de Tema e Preferências
  useEffect(() => {
    if (typeof window !== 'undefined') {
      // Tema único: escuro (visual do Pets Saúde)
      setIsDark(true);
      document.documentElement.classList.add('dark', 'dark-theme');
      const savedHide = localStorage.getItem('iaz_hide_values');
      if (savedHide === 'true') {
        setHideValues(true);
      }
    }
  }, []);

  const _toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    if (nextDark) {
      document.documentElement.classList.add('dark', 'dark-theme');
      localStorage.setItem('iaz_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark', 'dark-theme');
      localStorage.setItem('iaz_theme', 'light');
    }
  };

  const toggleHideValues = () => {
    const nextVal = !hideValues;
    setHideValues(nextVal);
    localStorage.setItem('iaz_hide_values', String(nextVal));
  };

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  const isAdmin = useMemo(() => {
    if (!sessionUser) return false;
    const email = sessionUser.email?.toLowerCase();
    return (
      email === 'igoracazevedo@gmail.com' ||
      whitelistData?.role === 'admin'
    );
  }, [sessionUser, whitelistData]);

  // Prevenção de perda de foco e reinicialização de modais
  const hasInitialAuthLoadedRef = React.useRef(false);

  // Checagem de Autenticação e Whitelist de Usuários
  const checkAuthAndWhitelist = useCallback(async (user: any) => {
    if (!user) {
      setSessionUser(null);
      setWhitelistStatus('checking');
      setAuthLoading(false);
      hasInitialAuthLoadedRef.current = false;
      return;
    }

    setSessionUser(user);
    if (!hasInitialAuthLoadedRef.current) {
      setAuthLoading(true);
    }

    const email = user.email?.toLowerCase();
    const isMasterAdmin = email === 'igoracazevedo@gmail.com';

    try {
      const { data, error } = await supabase
        .from('ge_usuarios_liberados')
        .select('*')
        .eq('email', email)
        .maybeSingle();

      if (error) {
        if (
          error.code === '42P01' ||
          error.message?.includes('Could not find the table') ||
          error.message?.includes('schema cache')
        ) {
          if (isMasterAdmin) {
            setWhitelistStatus('authorized');
            setWhitelistData({
              id: 'master-admin',
              email: email,
              nome: user.user_metadata?.full_name || 'Admin',
              data_inicio: '2020-01-01',
              data_fim: '2099-12-31',
              ativo: true,
              role: 'admin',
            });
            hasInitialAuthLoadedRef.current = true;
            setAuthLoading(false);
            return;
          } else {
            setWhitelistStatus('table_missing');
            setAuthLoading(false);
            return;
          }
        }
        throw error;
      }

      if (!data) {
        if (isMasterAdmin) {
          setWhitelistStatus('authorized');
          setWhitelistData({
            id: 'master-admin',
            email: email,
            nome: user.user_metadata?.full_name || 'Admin',
            data_inicio: '2020-01-01',
            data_fim: '2099-12-31',
            ativo: true,
            role: 'admin',
          });
          hasInitialAuthLoadedRef.current = true;
          setAuthLoading(false);
          return;
        }

        setWhitelistStatus('unauthorized');
        setAuthLoading(false);
        return;
      }

      const todayStr = new Date().toISOString().split('T')[0];

      if (!data.ativo) {
        setWhitelistStatus('inactive');
        setWhitelistData(data);
        setAuthLoading(false);
        return;
      }

      if (data.data_fim && data.data_fim < todayStr) {
        setWhitelistStatus('expired');
        setWhitelistData(data);
        setAuthLoading(false);
        return;
      }

      if (data.data_inicio && data.data_inicio > todayStr) {
        setWhitelistStatus('not_started');
        setWhitelistData(data);
        setAuthLoading(false);
      } else {
        setWhitelistStatus('authorized');
        setWhitelistData(data);
        hasInitialAuthLoadedRef.current = true;
        setAuthLoading(false);
      }
    } catch (err: any) {
      console.error('Erro ao verificar usuário liberado:', err);
      if (isMasterAdmin) {
        setWhitelistStatus('authorized');
        hasInitialAuthLoadedRef.current = true;
      } else {
        setWhitelistStatus('unauthorized');
      }
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (mounted) {
        checkAuthAndWhitelist(session?.user ?? null);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (mounted) {
        // Ignorar eventos de atualização silenciosa de token ao alternar abas/foco no navegador
        if (event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
          return;
        }
        checkAuthAndWhitelist(session?.user ?? null);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [checkAuthAndWhitelist]);

  // Carregar dados do Supabase
  const fetchData = useCallback(
    async (isSilent = false) => {
      if (!sessionUser) return;

      try {
        // Se já temos veículos carregados, não exibir skeleton de tela inteira
        if (!isSilent && veiculos.length === 0) setLoading(true);
        setError(null);

        const [vRes, aRes, rRes] = await Promise.all([
          supabase.from('ge_veiculos').select('*').order('created_at', { ascending: false }),
          supabase.from('ge_abastecimentos').select('*').order('created_at', { ascending: false }),
          supabase.from('ge_recargas').select('*').order('created_at', { ascending: false }),
        ]);

        if (vRes.error) throw new Error(`Erro ao carregar veículos: ${vRes.error.message}`);
        if (aRes.error) throw new Error(`Erro ao carregar abastecimentos: ${aRes.error.message}`);
        if (rRes.error) throw new Error(`Erro ao carregar recargas: ${rRes.error.message}`);

        const allV: Veiculo[] = vRes.data || [];
        const allA: Abastecimento[] = aRes.data || [];
        const allR: Recarga[] = rRes.data || [];

        const currentEmail = sessionUser.email?.toLowerCase();
        const filterForUser = !isAdmin || !viewAllRecords;

        const myV = filterForUser
          ? allV.filter(
              (v) =>
                !v.user_email ||
                v.user_email.toLowerCase() === currentEmail
            )
          : allV;

        const myA = filterForUser
          ? allA.filter(
              (a) =>
                !a.user_email ||
                a.user_email.toLowerCase() === currentEmail
            )
          : allA;

        const myR = filterForUser
          ? allR.filter(
              (r) =>
                !r.user_email ||
                r.user_email.toLowerCase() === currentEmail
            )
          : allR;

        setVeiculos(myV);
        setAbastecimentos(myA);
        setRecargas(myR);
      } catch (err: any) {
        console.error(err);
        setError(err?.message || 'Falha ao carregar dados do Supabase.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [sessionUser, isAdmin, viewAllRecords]
  );

  useEffect(() => {
    if (whitelistStatus === 'authorized' && sessionUser) {
      fetchData();
    }
  }, [whitelistStatus, sessionUser, fetchData]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchData(true);
    showToast('Dados sincronizados com sucesso!');
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    window.location.reload();
  };

  // Carregar e persistir o último veículo selecionado no localStorage
  useEffect(() => {
    if (typeof window !== 'undefined' && veiculos.length > 0) {
      const savedPlaca = localStorage.getItem('iaz_selected_placa');
      if (savedPlaca && veiculosAtivos.some((v) => v.placa === savedPlaca)) {
        setSelectedPlaca(savedPlaca);
      } else if (savedPlaca) {
        setSelectedPlaca(null);
      }
    }
  }, [veiculos, veiculosAtivos]);

  const handleSelectPlaca = (placa: string | null) => {
    setSelectedPlaca(placa);
    if (typeof window !== 'undefined') {
      if (placa) {
        localStorage.setItem('iaz_selected_placa', placa);
      } else {
        localStorage.removeItem('iaz_selected_placa');
      }
    }
  };

  // Determinar se o menu Academia deve aparecer:
  // Se houver veículo selecionado, obedece o tem_academia dele;
  // Se não houver, exibe se pelo menos um veículo tiver academia habilitada.
  const hasAcademiaEnabled = useMemo(() => {
    if (selectedPlaca) {
      const v = veiculos.find((veic) => veic.placa === selectedPlaca);
      return Boolean(v?.tem_academia) && temCarregamento(v);
    }
    return veiculosAtivos.some((v) => v.tem_academia && temCarregamento(v));
  }, [veiculos, veiculosAtivos, selectedPlaca]);

  // Parte elétrica (aba Energia, recargas, gráficos de kWh): só aparece se o veículo
  // selecionado tem carregamento; sem seleção, se pelo menos um veículo tiver.
  const hasEletrico = useMemo(() => {
    if (veiculos.length === 0) return true;
    if (selectedPlaca) {
      return temCarregamento(veiculos.find((veic) => veic.placa === selectedPlaca));
    }
    return veiculosAtivos.some((v) => temCarregamento(v));
  }, [veiculos, veiculosAtivos, selectedPlaca]);

  // Se a aba Energia ficou indisponível, volta para o resumo
  useEffect(() => {
    if (activeTab === 'energia' && !hasEletrico) {
      setActiveTab('resumo');
    }
  }, [activeTab, hasEletrico]);

  // Se academia estiver inativa e o usuário estiver nela, redireciona para resumo
  useEffect(() => {
    if (activeTab === 'academia' && !hasAcademiaEnabled) {
      setActiveTab('resumo');
    }
  }, [activeTab, hasAcademiaEnabled]);

  // Filtragem por placa caso selecionado
  const baseFilteredAbastecimentos = useMemo(() => {
    if (!selectedPlaca) return abastecimentos.filter((a) => !veiculosInativos.some((v) => v.placa === a.placa));
    return abastecimentos.filter((a) => a.placa === selectedPlaca);
  }, [abastecimentos, selectedPlaca, veiculosInativos]);

  const baseFilteredRecargas = useMemo(() => {
    if (!selectedPlaca) return recargas.filter((r) => !veiculosInativos.some((v) => v.placa === r.placa));
    return recargas.filter((r) => r.placa === selectedPlaca);
  }, [recargas, selectedPlaca, veiculosInativos]);

  // Filtragem opcional pelo seletor de período (ano e mês)
  const filteredAbastecimentos = useMemo(() => {
    let list = baseFilteredAbastecimentos;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (a) =>
          a.placa.toLowerCase().includes(q) ||
          a.local?.toLowerCase().includes(q) ||
          a.tipo_gasolina.toLowerCase().includes(q) ||
          a.data.includes(q)
      );
    }
    if (!filterByPeriod) return list;
    const targetYear = selectedPeriodDate.getFullYear();
    const targetMonth = selectedPeriodDate.getMonth() + 1;
    return list.filter((a) => {
      const d = parseDate(a.data_hora || a.data);
      return d.getFullYear() === targetYear && d.getMonth() + 1 === targetMonth;
    });
  }, [baseFilteredAbastecimentos, searchQuery, filterByPeriod, selectedPeriodDate]);

  const filteredRecargas = useMemo(() => {
    let list = baseFilteredRecargas;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (r) =>
          r.placa.toLowerCase().includes(q) ||
          r.local?.toLowerCase().includes(q) ||
          r.data.includes(q)
      );
    }
    if (!filterByPeriod) return list;
    const targetYear = selectedPeriodDate.getFullYear();
    const targetMonth = selectedPeriodDate.getMonth() + 1;
    return list.filter((r) => {
      const d = parseDate(r.data_hora || r.data);
      return d.getFullYear() === targetYear && d.getMonth() + 1 === targetMonth;
    });
  }, [baseFilteredRecargas, searchQuery, filterByPeriod, selectedPeriodDate]);

  // Km no elétrico (estimativa): calculado com todas as recargas e somado só no que está filtrado
  const kmEletrico = useMemo(() => kmEletricoPorRecarga(recargas, veiculos), [recargas, veiculos]);
  const trechosKm = useMemo(() => trechosPorOdometro(recargas, kmEletrico), [recargas, kmEletrico]);
  const totalKmEletrico = useMemo(() => {
    const comKm = filteredRecargas.filter((r) => kmEletrico.has(r.id));
    return comKm.length ? comKm.reduce((acc, r) => acc + kmEletrico.get(r.id)!, 0) : null;
  }, [filteredRecargas, kmEletrico]);

  // Recargas da Academia
  const recargasAcademia = useMemo(() => {
    return filteredRecargas.filter((r) => r.academia === true);
  }, [filteredRecargas]);

  // Totais Gerais
  const totalGastoGasolina = useMemo(() => {
    return filteredAbastecimentos.reduce((acc, cur) => acc + (Number(cur.valor) || 0), 0);
  }, [filteredAbastecimentos]);

  const totalLitrosGasolina = useMemo(() => {
    return filteredAbastecimentos.reduce((acc, cur) => acc + (Number(cur.litros) || 0), 0);
  }, [filteredAbastecimentos]);

  const totalGastoEnergia = useMemo(() => {
    return filteredRecargas.reduce((acc, cur) => acc + (Number(cur.valor) || 0), 0);
  }, [filteredRecargas]);

  const totalKwaEnergia = useMemo(() => {
    return filteredRecargas.reduce((acc, cur) => acc + (Number(cur.kwa) || 0), 0);
  }, [filteredRecargas]);

  const totalGeral = totalGastoGasolina + totalGastoEnergia;

  const mediaGeralKmL = useMemo(() => {
    return calcularMediaKmL(filteredAbastecimentos);
  }, [filteredAbastecimentos]);

  const totalIdasAcademia = recargasAcademia.length;
  const valorTotalAcademia = totalIdasAcademia * 60;

  // Atividades Recentes (combinação dos últimos 4 registros)
  const recentActivity = useMemo(() => {
    const list: Array<
      | { type: 'gasolina'; data: Abastecimento; time: number }
      | { type: 'energia'; data: Recarga; time: number }
    > = [];

    for (const a of baseFilteredAbastecimentos) {
      list.push({
        type: 'gasolina',
        data: a,
        time: parseDate(a.data_hora || a.data).getTime(),
      });
    }

    for (const r of hasEletrico ? baseFilteredRecargas : []) {
      list.push({
        type: 'energia',
        data: r,
        time: parseDate(r.data_hora || r.data).getTime(),
      });
    }

    list.sort((a, b) => b.time - a.time);
    return list.slice(0, 5);
  }, [baseFilteredAbastecimentos, baseFilteredRecargas, hasEletrico]);

  // Manipulação do Seletor de Período
  const handlePrevMonth = () => {
    setFilterByPeriod(true);
    setSelectedPeriodDate((prev) => {
      const d = new Date(prev);
      d.setMonth(d.getMonth() - 1);
      return d;
    });
  };

  const handleNextMonth = () => {
    setFilterByPeriod(true);
    setSelectedPeriodDate((prev) => {
      const d = new Date(prev);
      d.setMonth(d.getMonth() + 1);
      return d;
    });
  };

  const handleResetCurrentMonth = () => {
    setSelectedPeriodDate(new Date());
    setFilterByPeriod(false);
  };

  const currentPeriodLabel = useMemo(() => {
    const m = selectedPeriodDate.getMonth() + 1;
    const y = selectedPeriodDate.getFullYear();
    return `${getMonthName(m)} de ${y}`;
  }, [selectedPeriodDate]);

  // CRUD Operations
  const handleSaveVeiculo = async (data: Partial<Veiculo>, isEdit: boolean) => {
    const currentEmail = sessionUser?.email?.toLowerCase() || null;
    const currentUserId = sessionUser?.id || null;

    if (isEdit) {
      const updatePayload: any = {
        marca: data.marca,
        modelo: data.modelo,
        foto: data.foto,
        tem_academia: data.tem_academia ?? false,
        tem_carregamento: data.tem_carregamento ?? true,
      };
      // só manda "ativo" se a coluna já existe no banco (ou se for para desativar)
      if (data.ativo === false || veiculos.some((v) => v.placa === data.placa && 'ativo' in v)) updatePayload.ativo = data.ativo !== false;
      if (currentEmail) updatePayload.user_email = currentEmail;
      if ('bateria_kwh' in data) updatePayload.bateria_kwh = data.bateria_kwh ?? null;

      // só manda a autonomia se foi digitada ou se a coluna já existe no banco
      if (data.autonomia_eletrica || veiculos.some((v) => 'autonomia_eletrica' in v)) updatePayload.autonomia_eletrica = data.autonomia_eletrica ?? null;

      let { error } = await supabase
        .from('ge_veiculos')
        .update(updatePayload)
        .eq('placa', data.placa as string);
      if (error && /autonomia_eletrica/.test(error.message)) throw new Error('Falta rodar o SQL da coluna "autonomia_eletrica" no Supabase. Deixe a autonomia em branco para salvar o resto.');
      // banco ainda sem a coluna da bateria: salva o resto
      if (error && /bateria_kwh/.test(error.message)) {
        delete updatePayload.bateria_kwh;
        ({ error } = await supabase.from('ge_veiculos').update(updatePayload).eq('placa', data.placa as string));
        if (!error) showToast('Falta rodar o SQL da coluna da bateria no Supabase.', 'error');
      }
      if (error) throw /ativo/.test(error.message) ? new Error('Falta rodar o SQL da coluna "ativo" no Supabase para poder desativar.') : error;
      if (data.ativo === false && selectedPlaca === data.placa) setSelectedPlaca(null);
      showToast(data.ativo === false ? `Veículo ${data.placa} desativado.` : 'Veículo atualizado com sucesso!');
    } else {
      const insertPayload: any = {
        placa: data.placa as string,
        marca: data.marca as string,
        modelo: data.modelo as string,
        foto: data.foto,
        tem_academia: data.tem_academia ?? false,
        tem_carregamento: data.tem_carregamento ?? true,
        user_email: currentEmail,
        user_id: currentUserId,
        bateria_kwh: data.bateria_kwh ?? null,
      };

      if (data.autonomia_eletrica) insertPayload.autonomia_eletrica = data.autonomia_eletrica;

      let { error } = await supabase.from('ge_veiculos').insert([insertPayload]);
      if (error && /autonomia_eletrica/.test(error.message)) throw new Error('Falta rodar o SQL da coluna "autonomia_eletrica" no Supabase. Deixe a autonomia em branco para salvar o resto.');
      if (error && /bateria_kwh/.test(error.message)) {
        delete insertPayload.bateria_kwh;
        ({ error } = await supabase.from('ge_veiculos').insert([insertPayload]));
      }
      if (error) throw error;
      showToast('Veículo cadastrado na sua conta!');
    }
    await fetchData(true);
  };

  const handleAtivarVeiculo = async (placa: string, ativo: boolean) => {
    const { error } = await supabase.from('ge_veiculos').update({ ativo }).eq('placa', placa);
    if (error) {
      showToast(/ativo/.test(error.message) ? 'Falta rodar o SQL da coluna "ativo" no Supabase.' : error.message);
      return;
    }
    if (!ativo && selectedPlaca === placa) setSelectedPlaca(null);
    showToast(ativo ? `Veículo ${placa} reativado.` : `Veículo ${placa} desativado.`);
    await fetchData(true);
  };

  const handleDeleteVeiculo = async (placa: string) => {
    const { error } = await supabase.from('ge_veiculos').delete().eq('placa', placa);
    if (error) throw error;
    if (selectedPlaca === placa) setSelectedPlaca(null);
    showToast(`Veículo ${placa} excluído.`);
    await fetchData(true);
  };

  const handleSaveAbastecimento = async (data: Partial<Abastecimento>, isEdit: boolean) => {
    const currentEmail = sessionUser?.email?.toLowerCase() || null;
    const currentUserId = sessionUser?.id || null;

    if (isEdit && data.id) {
      const updatePayload: any = {
        placa: data.placa,
        data_hora: data.data_hora,
        data: data.data,
        km: data.km,
        litros: data.litros,
        valor: data.valor,
        tipo_gasolina: data.tipo_gasolina,
        local: data.local,
      };
      if (currentEmail) updatePayload.user_email = currentEmail;

      const { error } = await supabase
        .from('ge_abastecimentos')
        .update(updatePayload)
        .eq('id', data.id);
      if (error) throw error;
      showToast('Abastecimento atualizado com sucesso!');
    } else {
      const insertPayload: any = {
        placa: data.placa as string,
        data_hora: data.data_hora as string,
        data: data.data as string,
        km: data.km as number,
        litros: data.litros as number,
        valor: data.valor as number,
        tipo_gasolina: data.tipo_gasolina as any,
        local: data.local,
        user_email: currentEmail,
        user_id: currentUserId,
      };

      const { error } = await supabase.from('ge_abastecimentos').insert([insertPayload]);
      if (error) throw error;
      showToast('Abastecimento registrado com sucesso!');
    }
    await fetchData(true);
  };

  const handleDeleteAbastecimento = async (id: string) => {
    const { error } = await supabase.from('ge_abastecimentos').delete().eq('id', id);
    if (error) throw error;
    showToast('Abastecimento excluído.');
    await fetchData(true);
  };

  const handleSaveRecarga = async (data: Partial<Recarga>, isEdit: boolean) => {
    const currentEmail = sessionUser?.email?.toLowerCase() || null;
    const currentUserId = sessionUser?.id || null;

    if (isEdit && data.id) {
      const updatePayload: any = {
        placa: data.placa,
        data_hora: data.data_hora,
        data: data.data,
        perc_inicial: data.perc_inicial,
        perc_final: data.perc_final,
        kwa: data.kwa,
        valor: data.valor,
        local: data.local,
        academia: data.academia ?? false,
      };
      if (currentEmail) updatePayload.user_email = currentEmail;

      if (data.km || recargas.some((r) => 'km' in r)) updatePayload.km = data.km ?? null;

      let { error } = await supabase
        .from('ge_recargas')
        .update(updatePayload)
        .eq('id', data.id);
      // banco ainda sem a coluna do odômetro: salva o resto
      const semKm = !!error && /'km'|\bkm\b.*column|column.*\bkm\b/.test(error.message);
      if (semKm) {
        delete updatePayload.km;
        ({ error } = await supabase.from('ge_recargas').update(updatePayload).eq('id', data.id));
      }
      if (error) throw error;
      if (semKm) showToast('Recarga salva sem o KM: falta rodar o SQL da coluna "km" no Supabase.', 'error');
      else showToast('Recarga atualizada com sucesso!');
    } else {
      const insertPayload: any = {
        placa: data.placa as string,
        data_hora: data.data_hora as string,
        data: data.data as string,
        perc_inicial: data.perc_inicial as number,
        perc_final: data.perc_final as number,
        kwa: data.kwa as number,
        valor: data.valor as number,
        local: data.local,
        academia: data.academia ?? false,
        user_email: currentEmail,
        user_id: currentUserId,
      };

      if (data.km) insertPayload.km = data.km;

      let { error } = await supabase.from('ge_recargas').insert([insertPayload]);
      const semKm = !!error && /'km'|\bkm\b.*column|column.*\bkm\b/.test(error.message);
      if (semKm) {
        delete insertPayload.km;
        ({ error } = await supabase.from('ge_recargas').insert([insertPayload]));
      }
      if (error) throw error;
      if (semKm) showToast('Recarga salva sem o KM: falta rodar o SQL da coluna "km" no Supabase.', 'error');
      else showToast('Recarga registrada com sucesso!');
    }
    await fetchData(true);
  };

  const handleDeleteRecarga = async (id: string) => {
    const { error } = await supabase.from('ge_recargas').delete().eq('id', id);
    if (error) throw error;
    showToast('Recarga excluída.');
    await fetchData(true);
  };

  // Itens de Navegação em Squircles
  const navItems = useMemo(() => {
    const list: Array<{ id: IazTab; label: string; icon: any }> = [
      { id: 'resumo', label: 'Resumo', icon: Layers },
      { id: 'gasolina', label: 'Gasolina', icon: Fuel },
      ...(hasEletrico ? [{ id: 'energia' as IazTab, label: 'Energia', icon: Zap }] : []),
      { id: 'graficos', label: 'Gráficos', icon: BarChart3 },
    ];

    if (hasAcademiaEnabled) {
      list.push({ id: 'academia', label: 'Academia', icon: Dumbbell });
    }

    list.push({ id: 'veiculos', label: 'Veículos', icon: Car });
    return list;
  }, [hasAcademiaEnabled, hasEletrico]);

  // Título da Tela Ativa
  const activeScreenTitle = useMemo(() => {
    switch (activeTab) {
      case 'resumo':
        return 'Resumo Geral';
      case 'gasolina':
        return 'Combustível';
      case 'energia':
        return 'Recargas Elétricas';
      case 'graficos':
        return 'Gráficos & Análise';
      case 'academia':
        return 'Recargas na Academia';
      case 'veiculos':
        return 'Meus Veículos';
      default:
        return 'LitroWatt IAZ';
    }
  }, [activeTab]);

  // Condicionais de Carregamento e Bloqueio
  if (authLoading) {
    return (
      <TelaAbertura texto="Entrando" />
    );
  }

  if (!sessionUser) {
    return <LoginScreen />;
  }

  if (whitelistStatus !== 'authorized') {
    return (
      <AccessBlockedScreen
        userEmail={sessionUser.email || ''}
        userName={sessionUser.user_metadata?.full_name || sessionUser.user_metadata?.name}
        userAvatar={sessionUser.user_metadata?.avatar_url || sessionUser.user_metadata?.picture}
        reason={whitelistStatus as BlockReason}
        whitelistData={whitelistData}
        onRefresh={() => checkAuthAndWhitelist(sessionUser)}
      />
    );
  }

  const userAvatar =
    sessionUser.user_metadata?.avatar_url || sessionUser.user_metadata?.picture;
  const userName =
    sessionUser.user_metadata?.full_name || sessionUser.user_metadata?.name || sessionUser.email;
  const firstName = userName.split(' ')[0];

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#0a0a0a] text-white">
      {abertura.visivel && <TelaAbertura saindo={abertura.saindo} />}
      <div className="aurora" />
      {/* Toast Padrão IAZ: Canto Superior Direito, Azul-Marinho com borda Laranja */}
      {toastMessage && (
        <div className="fixed top-4 right-4 z-50 max-w-sm w-full animate-in slide-in-from-top-3 duration-200">
          <div
            className={`px-4 py-3 rounded-2xl shadow-2xl flex items-center justify-between border ${
              toastMessage.type === 'error'
                ? 'bg-[#161616] text-white border-rose-600'
                : 'bg-[#161616] text-white border-[#bef264]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  toastMessage.type === 'error' ? 'bg-rose-500' : 'bg-[#bef264]'
                }`}
              />
              <span className="text-xs font-semibold">{toastMessage.text}</span>
            </div>
            <button
              onClick={() => setToastMessage(null)}
              className="p-1 rounded-lg hover:bg-white/10 text-slate-300"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* =========================================================================
          1. TOPO AZUL-MARINHO (#0a0a0a, pb-7)
         ========================================================================= */}
      {/* com o menu do perfil aberto o topo sobe de camada: main (z-30) e barra de baixo (z-40) ficam atrás */}
      <header className={`text-white pt-[max(env(safe-area-inset-top),16px)] pb-3 px-4 sm:px-6 relative ${isProfileOpen ? 'z-[45]' : 'z-30'}`}>
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          {/* Esquerda: Avatar do usuário (+ pill com primeiro nome no >=sm) */}
          <div className="relative">
            <button
              onClick={() => setIsProfileOpen(!isProfileOpen)}
              className="flex items-center gap-2.5 p-1 rounded-full hover:bg-white/10 transition-colors focus:outline-none"
              title="Meu perfil"
            >
              {userAvatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={userAvatar}
                  alt={userName}
                  className="w-9 h-9 rounded-full object-cover border-2 border-[#bef264]"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-[#161616] border-2 border-[#bef264] flex items-center justify-center text-xs font-extrabold text-[#bef264]">
                  {sessionUser.email?.slice(0, 2).toUpperCase()}
                </div>
              )}

              {/* Pill com primeiro nome e identificador no >=sm */}
              <div className="hidden sm:flex items-center gap-1.5 bg-white/10 px-2.5 py-1 rounded-full text-xs font-bold text-white">
                <span>{firstName}</span>
                {isAdmin && (
                  <span className="bg-[#bef264] text-white text-[9px] px-1.5 py-0.2 rounded font-extrabold uppercase">
                    Admin
                  </span>
                )}
              </div>
            </button>

            {/* Dropdown do Perfil */}
            {isProfileOpen && (
              <div
                className="absolute left-0 mt-2 w-72 bg-[#161616] text-white rounded-3xl p-4 shadow-2xl border border-white/15 z-50 animate-in fade-in zoom-in-95 duration-150 space-y-3"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center gap-3 pb-3 border-b border-white/10">
                  {userAvatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={userAvatar}
                      alt={userName}
                      className="w-11 h-11 rounded-full object-cover border-2 border-[#bef264]"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-full bg-[#0a0a0a] border-2 border-[#bef264] flex items-center justify-center text-sm font-black text-[#bef264]">
                      {sessionUser.email?.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="truncate">
                    <h4 className="text-sm font-extrabold text-white truncate">{userName}</h4>
                    <p className="text-[11px] text-slate-300 truncate font-mono">{sessionUser.email}</p>
                    <span className="inline-block mt-0.5 text-[10px] font-bold px-1.5 py-0.2 rounded bg-[#bef264]/20 text-[#bef264] uppercase">
                      {isAdmin ? 'Administrador' : 'Usuário Padrão'}
                    </span>
                  </div>
                </div>

                <div className="space-y-1 text-xs">
                  <div className="flex items-center justify-between py-1 text-slate-300">
                    <span>Versão do App:</span>
                    <span className="font-mono text-white font-bold">LitroWatt v{process.env.NEXT_PUBLIC_APP_VERSION}</span>
                  </div>

                  {isAdmin && (
                    <button
                      onClick={() => {
                        setIsProfileOpen(false);
                        setIsUsersModalOpen(true);
                      }}
                      className="w-full text-left py-2 px-3 rounded-xl hover:bg-white/10 text-white font-bold flex items-center justify-between transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <Users className="w-4 h-4 text-[#bef264]" />
                        <span>Painel de Usuários</span>
                      </span>
                      <span className="text-[10px] bg-white/20 px-1.5 py-0.5 rounded font-mono">
                        Gerenciar
                      </span>
                    </button>
                  )}

                  {/* Toggle Exibição Admin */}
                  {isAdmin && (
                    <div className="pt-2 border-t border-white/10 space-y-1.5">
                      <span className="text-[10px] uppercase font-bold text-slate-300 flex items-center gap-1">
                        <Filter className="w-3 h-3 text-[#bef264]" /> Filtro de Registros:
                      </span>
                      <div className="flex bg-[#0a0a0a] p-0.5 rounded-xl border border-white/10">
                        <button
                          onClick={() => setViewAllRecords(false)}
                          className={`flex-1 py-1 rounded-lg text-[11px] font-bold transition-all ${
                            !viewAllRecords ? 'bg-[#bef264] text-white' : 'text-slate-400'
                          }`}
                        >
                          Meus
                        </button>
                        <button
                          onClick={() => setViewAllRecords(true)}
                          className={`flex-1 py-1 rounded-lg text-[11px] font-bold transition-all ${
                            viewAllRecords ? 'bg-[#bef264] text-white' : 'text-slate-400'
                          }`}
                        >
                          Todos
                        </button>
                      </div>
                    </div>
                  )}

                  <button
                    onClick={handleSignOut}
                    className="w-full text-left py-2 px-3 rounded-xl hover:bg-rose-500/20 text-rose-300 font-bold flex items-center gap-2 transition-colors pt-2 border-t border-white/10"
                  >
                    <LogOut className="w-4 h-4 text-rose-400" />
                    <span>Sair da Conta</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Centro: Nome do App sem slogans */}
          <div className="flex items-center gap-2">
            <div className="pilula flex items-center gap-2 rounded-2xl bg-white px-2.5 py-1.5 shadow-sm">
              <LogoBadge size="sm" />
              <span className="pilula-texto text-base sm:text-lg font-black tracking-tight text-[#0a0a0a] leading-none">
                LitroWatt <span className="text-[#bef264]">IAZ</span>
              </span>
            </div>
          </div>

          {/* Direita: Ícones Redondos nesta ordem: Buscar · Ajuda (?) em dourado · Tema · Sincronizar */}
          <div className="flex items-center gap-1 sm:gap-1.5">
            {/* 1. Buscar (lupa) */}
            <button
              onClick={() => setIsSearchOpen(!isSearchOpen)}
              className={`p-2 rounded-full transition-colors ${
                isSearchOpen ? 'bg-[#bef264] text-white' : 'hover:bg-white/10 text-white'
              }`}
              title="Buscar registros"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* 2. Ajuda (?) em dourado #bef264 */}
            <button
              onClick={() => setIsHelpOpen(true)}
              className="p-2 rounded-full hover:bg-white/10 text-white transition-colors"
              title="Como usar esta tela"
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            {/* Ocultar / mostrar valores monetários */}
            <button
              onClick={toggleHideValues}
              className="p-2 rounded-full hover:bg-white/10 text-white transition-colors"
              title={hideValues ? 'Mostrar valores monetários' : 'Ocultar valores monetários'}
              aria-label="Ocultar ou mostrar valores"
            >
              {hideValues ? <EyeOff className="w-4 h-4 text-[#bef264]" /> : <Eye className="w-4 h-4" />}
            </button>

            {/* 4. Sincronizar */}
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="p-2 rounded-full hover:bg-white/10 text-white transition-colors"
              title="Sincronizar dados com o Supabase"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-[#bef264]' : ''}`} />
            </button>
          </div>
        </div>
      </header>

      {/* =========================================================================
          2. FOLHA CURVADA (-mt-4 rounded-t-[26px] bg-[#f4f5f7], max-w-5xl mx-auto)
         ========================================================================= */}
      <main className="relative z-30 px-4 sm:px-6 pt-2 pb-36">
        <div className="max-w-5xl mx-auto space-y-4">
          {/* Barra de Busca Rápida (Expansível ao clicar na lupa) */}
          {isSearchOpen && (
            <div className="iaz-card p-3 animate-in fade-in slide-in-from-top-2 duration-150 flex items-center gap-2">
              <Search className="w-4 h-4 text-slate-400 flex-shrink-0" />
              <input
                type="text"
                autoFocus
                placeholder="Buscar por placa, local, posto, tipo..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-transparent text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
              />
              {searchQuery && (
                <button onClick={() => setSearchQuery('')} className="text-slate-400 hover:text-slate-600">
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          )}

          {/* =========================================================================
              5. SELETOR DE PERÍODO EM UMA ÚNICA LINHA
              ‹ · data início até data fim · › + pill "Mês Atual"
             ========================================================================= */}
          <div className="iaz-card px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <button
                onClick={handlePrevMonth}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 font-bold"
                title="Mês anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-extrabold text-slate-900 dark:text-slate-100">
                {currentPeriodLabel}
              </span>
              <button
                onClick={handleNextMonth}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 font-bold"
                title="Próximo mês"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              onClick={handleResetCurrentMonth}
              className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors ${
                !filterByPeriod
                  ? 'bg-[#bef264]/15 text-[#d9f99d]'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-[#d9f99d]'
              }`}
            >
              Mês Atual
            </button>
          </div>

          {/* Seleção de veículo em bolhas: Todos + cada veículo com foto e placa (como o filtro de pets do Pets Saúde) */}
          {veiculosAtivos.length > 1 && (
            <div className="flex gap-2 overflow-x-auto -mx-4 sm:-mx-6 px-4 sm:px-6 pb-1 [scrollbar-width:none]" role="tablist" aria-label="Escolher veículo">
              <button
                role="tab"
                aria-selected={!selectedPlaca}
                onClick={() => handleSelectPlaca(null)}
                className={`shrink-0 flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium border transition-colors ${
                  !selectedPlaca ? 'bg-white/90 text-black border-transparent' : 'bg-white/[0.06] text-white/85 border-white/10 hover:bg-white/10'
                }`}
              >
                <Car className="w-4 h-4" />
                Todos
              </button>
              {veiculosAtivos.map((v) => {
                const ativo = selectedPlaca === v.placa;
                return (
                  <button
                    key={v.placa}
                    role="tab"
                    aria-selected={ativo}
                    onClick={() => handleSelectPlaca(v.placa)}
                    className={`shrink-0 flex items-center gap-2 rounded-full py-1.5 pl-1.5 pr-4 text-sm font-medium border transition-colors ${
                      ativo ? 'bg-white/90 text-black border-transparent' : 'bg-white/[0.06] text-white/85 border-white/10 hover:bg-white/10'
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getVehicleDisplayPhoto(v)}
                      alt=""
                      className="w-7 h-7 rounded-full object-cover bg-white/10 shrink-0"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = getDefaultVehiclePhoto(v.marca, v.modelo);
                      }}
                    />
                    <span className="font-mono tracking-wider">{v.placa}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Erro de conexão se houver */}
          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
              <button
                onClick={() => fetchData()}
                className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-[11px] font-bold"
              >
                Tentar novamente
              </button>
            </div>
          )}

          {/* Loading Skeleton */}
          {loading && (
            <div className="space-y-4 py-2 animate-pulse">
              <div className="h-44 bg-slate-200 dark:bg-[#161616] rounded-3xl" />
              <div className="grid grid-cols-2 gap-3">
                <div className="h-24 bg-slate-200 dark:bg-[#161616] rounded-3xl" />
                <div className="h-24 bg-slate-200 dark:bg-[#161616] rounded-3xl" />
              </div>
            </div>
          )}

          {/* =========================================================================
              CONTEÚDO DAS TELAS
             ========================================================================= */}
          {!loading && (
            <div className="space-y-4">
              {/* -------------------------------------------------------------------
                  TELA 1: RESUMO (DASHBOARD)
                 ------------------------------------------------------------------- */}
              {activeTab === 'resumo' && (
                <div className="space-y-4">
                  {/* Visão Geral do Investimento */}
                  <div className="iaz-card p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-2xl bg-lime-300/10 text-[#bef264]">
                          <TrendingUp className="w-5 h-5" />
                        </div>
                        <div>
                          <span className="text-[11px] uppercase tracking-wide text-slate-500 font-bold block">
                            Total Investido
                          </span>
                          <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100 leading-tight">
                            {hideValues ? '••••' : formatCurrency(totalGeral)}
                          </h3>
                        </div>
                      </div>

                      {mediaGeralKmL !== null && (
                        <div className="text-right bg-slate-50 dark:bg-slate-900/60 px-3 py-2 rounded-2xl border border-slate-200/80 dark:border-slate-800">
                          <span className="text-[10px] text-slate-500 block font-bold uppercase">
                            Média Global
                          </span>
                          <span className="text-xs font-black text-[#bef264]">
                            {formatNumber(mediaGeralKmL, 2)} km/l
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Sub-cards: Combustível, Energia, Academia */}
                    <div className={`grid grid-cols-1 gap-3 pt-1 ${hasEletrico ? (hasAcademiaEnabled ? "sm:grid-cols-3" : "sm:grid-cols-2") : "sm:grid-cols-1"}`}>
                      <div
                        onClick={() => setActiveTab('gasolina')}
                        className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 cursor-pointer hover:border-amber-500/50 transition-all space-y-1"
                      >
                        <div className="flex items-center justify-between text-amber-600 dark:text-amber-400 font-bold text-xs">
                          <span className="flex items-center gap-1.5">
                            <Fuel className="w-4 h-4" /> Combustível
                          </span>
                          <span className="text-[10px] text-slate-400 font-normal">
                            {filteredAbastecimentos.length} reg.
                          </span>
                        </div>
                        <p className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                          {hideValues ? '••••' : formatCurrency(totalGastoGasolina)}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {formatNumber(totalLitrosGasolina, 1)} L abastecidos
                        </p>
                      </div>

                      {hasEletrico && (
                      <div
                        onClick={() => setActiveTab('energia')}
                        className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 cursor-pointer hover:border-blue-500/50 transition-all space-y-1"
                      >
                        <div className="flex items-center justify-between text-blue-600 dark:text-blue-400 font-bold text-xs">
                          <span className="flex items-center gap-1.5">
                            <Zap className="w-4 h-4" /> Energia Elétrica
                          </span>
                          <span className="text-[10px] text-slate-400 font-normal">
                            {filteredRecargas.length} reg.
                          </span>
                        </div>
                        <p className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                          {hideValues ? '••••' : formatCurrency(totalGastoEnergia)}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {formatNumber(totalKwaEnergia, 1)} kWh recarregados
                        </p>
                        {totalKmEletrico !== null && (
                          <p className="text-[11px] font-bold text-blue-600 dark:text-blue-400" title="Estimativa pela queda da bateria entre as recargas">
                            ≈ {formatNumber(totalKmEletrico, 0, 0)} km no elétrico
                          </p>
                        )}
                      </div>
                      )}

                      {hasAcademiaEnabled && (
                        <div
                          onClick={() => setActiveTab('academia')}
                          className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 cursor-pointer hover:border-[#bef264]/50 transition-all space-y-1"
                        >
                          <div className="flex items-center justify-between text-[#bef264] font-bold text-xs">
                            <span className="flex items-center gap-1.5">
                              <Dumbbell className="w-4 h-4" /> Academia
                            </span>
                            <span className="text-[10px] text-slate-400 font-normal">
                              {totalIdasAcademia} idas
                            </span>
                          </div>
                          <p className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                            {hideValues ? '••••' : formatCurrency(valorTotalAcademia)}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {totalIdasAcademia} idas × R$ 60
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Últimos Lançamentos */}
                  {recentActivity.length > 0 && (
                    <div className="iaz-card p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] uppercase tracking-wide text-slate-500 font-bold flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-slate-400" /> Últimos Lançamentos
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              setFuelToEdit(null);
                              setIsFuelModalOpen(true);
                            }}
                            className="text-[11px] font-bold text-amber-600 hover:underline"
                          >
                            + Abastecer
                          </button>
                          <span>•</span>
                          <button
                            onClick={() => {
                              setRechargeToEdit(null);
                              setIsRechargeModalOpen(true);
                            }}
                            className="text-[11px] font-bold text-blue-600 hover:underline"
                          >
                            + Recarregar
                          </button>
                          <span>•</span>
                          <button onClick={() => setIsImportOpen(true)} className="text-[11px] font-bold text-[#bef264] hover:underline">
                            Importar
                          </button>
                        </div>
                      </div>

                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {recentActivity.map((act, index) => {
                          if (act.type === 'gasolina') {
                            const a = act.data as Abastecimento;
                            return (
                              <div
                                key={a.id || index}
                                onClick={() => {
                                  setFuelToEdit(a);
                                  setIsFuelModalOpen(true);
                                }}
                                className="py-2.5 flex items-center justify-between text-xs hover:bg-slate-50 dark:hover:bg-slate-800/40 px-2 rounded-xl cursor-pointer transition-colors"
                              >
                                <div className="flex items-center gap-2.5">
                                  <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                                    <Fuel className="w-4 h-4" />
                                  </div>
                                  <div>
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-bold text-slate-900 dark:text-slate-100">
                                        {descricaoCombustivel(a.tipo_gasolina)}
                                      </span>
                                      <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-bold">
                                        {a.placa}
                                      </span>
                                    </div>
                                    <span className="text-[11px] text-slate-500 block">
                                      {formatDateBR(a.data_hora || a.data)} • {formatNumber(a.litros, 2)} L
                                    </span>
                                  </div>
                                </div>
                                <span className="font-extrabold text-[#bef264]">
                                  {hideValues ? '••••' : formatCurrency(a.valor)}
                                </span>
                              </div>
                            );
                          } else {
                            const r = act.data as Recarga;
                            return (
                              <div
                                key={r.id || index}
                                onClick={() => {
                                  setRechargeToEdit(r);
                                  setIsRechargeModalOpen(true);
                                }}
                                className="py-2.5 flex items-center justify-between text-xs hover:bg-slate-50 dark:hover:bg-slate-800/40 px-2 rounded-xl cursor-pointer transition-colors"
                              >
                                <div className="flex items-center gap-2.5">
                                  <div className="p-2 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                                    <Zap className="w-4 h-4" />
                                  </div>
                                  <div>
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-bold text-slate-900 dark:text-slate-100">
                                        Recarga Elétrica
                                      </span>
                                      <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-bold">
                                        {r.placa}
                                      </span>
                                      {r.academia && (
                                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-[#bef264]/10 text-[#bef264] font-bold">
                                          Academia
                                        </span>
                                      )}
                                    </div>
                                    <span className="text-[11px] text-slate-500 block">
                                      {formatDateBR(r.data_hora || r.data)} • {formatNumber(r.kwa, 2)} kWh
                                    </span>
                                  </div>
                                </div>
                                <span className="font-extrabold text-[#bef264]">
                                  {hideValues ? '••••' : formatCurrency(r.valor)}
                                </span>
                              </div>
                            );
                          }
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* -------------------------------------------------------------------
                  TELA 2: GASOLINA (COMBUSTÍVEL)
                 ------------------------------------------------------------------- */}
              {activeTab === 'gasolina' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[11px] uppercase tracking-wide text-slate-500 font-bold">
                        Histórico por Ano e Mês
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => setIsImportOpen(true)}
                      title="Importar foto ou PDF do recibo"
                      className="px-3 py-2 rounded-xl border border-slate-200 dark:border-[#2a2a2a] text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 hover:border-[#bef264]/50 transition-all active:scale-95"
                    >
                      <FileUp className="w-4 h-4" />
                      <span>Importar</span>
                    </button>
                    <button
                      onClick={() => {
                        setFuelToEdit(null);
                        setIsFuelModalOpen(true);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#bef264] hover:bg-[#d9f99d] text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-lime-300/20 transition-all active:scale-95"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Novo Abastecimento</span>
                    </button>
                    </div>
                  </div>

                  <HierarquiaAnoMes
                    mode="gasolina"
                    abastecimentos={filteredAbastecimentos}
                    onEditAbastecimento={(item) => {
                      setFuelToEdit(item);
                      setIsFuelModalOpen(true);
                    }}
                    onDeleteAbastecimento={handleDeleteAbastecimento}
                    hideValues={hideValues}
                  />
                </div>
              )}

              {/* -------------------------------------------------------------------
                  TELA 3: ENERGIA (RECARDAS ELÉTRICAS)
                 ------------------------------------------------------------------- */}
              {activeTab === 'energia' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[11px] uppercase tracking-wide text-slate-500 font-bold">
                        Histórico de Recargas por Ano e Mês
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => setIsImportOpen(true)}
                      title="Importar foto ou PDF do recibo"
                      className="px-3 py-2 rounded-xl border border-slate-200 dark:border-[#2a2a2a] text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 hover:border-[#bef264]/50 transition-all active:scale-95"
                    >
                      <FileUp className="w-4 h-4" />
                      <span>Importar</span>
                    </button>
                    <button
                      onClick={() => {
                        setRechargeToEdit(null);
                        setIsRechargeModalOpen(true);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#bef264] hover:bg-[#d9f99d] text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-lime-300/20 transition-all active:scale-95"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Nova Recarga</span>
                    </button>
                    </div>
                  </div>

                  <HierarquiaAnoMes
                    mode="energia"
                    recargas={filteredRecargas}
                    kmEletrico={kmEletrico}
                    trechosKm={trechosKm}
                    onEditRecarga={(item) => {
                      setRechargeToEdit(item);
                      setIsRechargeModalOpen(true);
                    }}
                    onDeleteRecarga={handleDeleteRecarga}
                    hideValues={hideValues}
                  />
                </div>
              )}

              {/* -------------------------------------------------------------------
                  TELA 4: GRÁFICOS (ANÁLISE MÊS A MÊS DE COMBUSTÍVEL E ENERGIA)
                 ------------------------------------------------------------------- */}
              {activeTab === 'graficos' && (
                <div className="space-y-4">
                  <GraficosScreen
                    abastecimentos={baseFilteredAbastecimentos}
                    recargas={hasEletrico ? baseFilteredRecargas : []}
                    veiculos={veiculosAtivos}
                    mostrarEnergia={hasEletrico}
                    selectedPlaca={selectedPlaca}
                    hideValues={hideValues}
                  />
                </div>
              )}

              {/* -------------------------------------------------------------------
                  TELA 5: ACADEMIA (CONDICIONADA AO VEÍCULO)
                 ------------------------------------------------------------------- */}
              {activeTab === 'academia' && hasAcademiaEnabled && (
                <div className="space-y-4">
                  <div className="iaz-card p-4 flex items-center justify-between">
                    <div>
                      <span className="text-[11px] uppercase tracking-wide text-slate-500 font-bold">
                        Saldo Academia
                      </span>
                      <h4 className="text-xl font-black text-slate-900 dark:text-slate-100">
                        {hideValues ? '••••' : formatCurrency(valorTotalAcademia)}
                      </h4>
                      <p className="text-xs text-slate-500">
                        Total de {totalIdasAcademia} idas calculadas a R$ 60,00 cada
                      </p>
                    </div>
                    <div className="p-3 rounded-2xl bg-lime-300/10 text-[#bef264]">
                      <Dumbbell className="w-6 h-6" />
                    </div>
                  </div>

                  <HierarquiaAnoMes
                    mode="academia"
                    recargas={filteredRecargas}
                    onEditRecarga={(item) => {
                      setRechargeToEdit(item);
                      setIsRechargeModalOpen(true);
                    }}
                    onDeleteRecarga={handleDeleteRecarga}
                    hideValues={hideValues}
                  />
                </div>
              )}

              {/* -------------------------------------------------------------------
                  TELA 6: VEÍCULOS (GARAGEM, FOTOS PÚBLICAS, ACADEMIA)
                 ------------------------------------------------------------------- */}
              {activeTab === 'veiculos' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[11px] uppercase tracking-wide text-slate-500 font-bold">
                        Garagem Cadastrada
                      </span>
                      <p className="text-xs text-slate-500">
                        {veiculosAtivos.length} {veiculosAtivos.length === 1 ? 'veículo ativo' : 'veículos ativos'}
                        {veiculosInativos.length > 0 && ` · ${veiculosInativos.length} desativado${veiculosInativos.length > 1 ? 's' : ''}`}
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        setVehicleToEdit(null);
                        setIsVehicleModalOpen(true);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#bef264] hover:bg-[#d9f99d] text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-lime-300/20 transition-all active:scale-95"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Novo Veículo</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {veiculosAtivos.map((v) => (
                      <CarCard
                        key={v.placa}
                        veiculo={v}
                        abastecimentos={abastecimentos}
                        recargas={recargas}
                        isSelected={selectedPlaca === v.placa}
                        onSelect={() =>
                          setSelectedPlaca(selectedPlaca === v.placa ? null : v.placa)
                        }
                        onEdit={(veic) => {
                          setVehicleToEdit(veic);
                          setIsVehicleModalOpen(true);
                        }}
                        onDelete={handleDeleteVeiculo}
                        hideValues={hideValues}
                      />
                    ))}
                  </div>

                  {/* Desativados: ficam aqui só para consulta e para reativar */}
                  {veiculosInativos.length > 0 && (
                    <div className="space-y-3 pt-2">
                      <span className="text-[11px] uppercase tracking-wide text-slate-500 font-bold block">Desativados</span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {veiculosInativos.map((v) => (
                          <div key={v.placa} className="relative">
                            <div className="opacity-50 grayscale pointer-events-none">
                              <CarCard
                                veiculo={v}
                                abastecimentos={abastecimentos}
                                recargas={recargas}
                                isSelected={false}
                                onSelect={() => {}}
                                onEdit={() => {}}
                                onDelete={handleDeleteVeiculo}
                                hideValues={hideValues}
                              />
                            </div>
                            <button
                              onClick={() => handleAtivarVeiculo(v.placa, true)}
                              className="absolute top-3 right-3 px-3 py-1.5 rounded-xl bg-[#bef264] hover:bg-[#d9f99d] text-black text-xs font-bold shadow-md active:scale-95"
                            >
                              Reativar
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* =========================================================================
          MODAIS DE CADASTRO E EDIÇÃO
         ========================================================================= */}
      <FormVeiculo
        isOpen={isVehicleModalOpen}
        onClose={() => setIsVehicleModalOpen(false)}
        veiculoToEdit={vehicleToEdit}
        onSave={handleSaveVeiculo}
        onDelete={handleDeleteVeiculo}
      />

      <FormAbastecimento
        isOpen={isFuelModalOpen}
        onClose={() => (setIsFuelModalOpen(false), setRecibo(null))}
        recibo={recibo?.tipo === 'abastecimento' ? recibo : null}
        abastecimentoToEdit={fuelToEdit}
        veiculos={veiculos.filter((v) => v.ativo !== false || v.placa === fuelToEdit?.placa)}
        defaultPlaca={selectedPlaca || undefined}
        onSave={handleSaveAbastecimento}
        onDelete={handleDeleteAbastecimento}
      />

      <FormRecarga
        isOpen={isRechargeModalOpen}
        onClose={() => (setIsRechargeModalOpen(false), setRecibo(null))}
        recibo={recibo?.tipo === 'recarga' ? recibo : null}
        recargaToEdit={rechargeToEdit}
        veiculos={veiculos.filter((v) => v.ativo !== false || v.placa === rechargeToEdit?.placa)}
        defaultPlaca={selectedPlaca || undefined}
        onSave={handleSaveRecarga}
        onDelete={handleDeleteRecarga}
      />

      <ImportarRecibo
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        recargas={recargas}
        abastecimentos={abastecimentos}
        onLido={handleReciboLido}
      />

      {isAdmin && (
        <GerenciarUsuariosModal
          isOpen={isUsersModalOpen}
          onClose={() => setIsUsersModalOpen(false)}
          currentUserEmail={sessionUser.email || ''}
        />
      )}

      {/* =========================================================================
          MODAL DE AJUDA CONTEXTUAL (?)
         ========================================================================= */}
      {isHelpOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[#161616] border border-slate-200/80 dark:border-[#2a2a2a] w-full max-w-md rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2 text-[#bef264]">
                <HelpCircle className="w-5 h-5 text-[#bef264]" />
                <h3 className="font-extrabold text-base text-slate-900 dark:text-slate-100">
                  Como usar: {activeScreenTitle}
                </h3>
              </div>
              <button
                onClick={() => setIsHelpOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300">
              {activeTab === 'resumo' && (
                <>
                  <p>
                    • <strong>Visão Geral:</strong> Acompanhe o total investido em reais e o consumo médio global em km/l.
                  </p>
                  <p>
                    • <strong>Ocultar Valores:</strong> Clique no botão com o ícone de olho no topo para mascarar os valores monetários quando estiver em público.
                  </p>
                  <p>
                    • <strong>Filtro de Veículo:</strong> Toque na placa de qualquer veículo na barra superior para filtrar os dados exclusivamente para ele.
                  </p>
                </>
              )}

              {activeTab === 'gasolina' && (
                <>
                  <p>
                    • <strong>Histórico Hierárquico:</strong> Os abastecimentos são agrupados automaticamente por Ano e Mês. Toque nas setas para expandir ou recolher.
                  </p>
                  <p>
                    • <strong>Novo Lançamento:</strong> Clique em "+ Novo Abastecimento" para registrar litros, odômetro e valor total pago.
                  </p>
                </>
              )}

              {activeTab === 'energia' && (
                <>
                  <p>
                    • <strong>Recargas Elétricas:</strong> Visualize todas as cargas realizadas com medição de energia (kWh) e porcentagem de bateria.
                  </p>
                  <p>
                    • <strong>Localização:</strong> Você pode usar o botão "GPS Atual" para salvar o local exato da recarga.
                  </p>
                </>
              )}

              {activeTab === 'graficos' && (
                <>
                  <p>
                    • <strong>Comparativo Mensal:</strong> Acompanhe a evolução mês a mês dos seus gastos em R$ ou do volume (Litros x kWh).
                  </p>
                  <p>
                    • <strong>Proporção:</strong> Veja a divisão percentual entre gastos com combustível e eletricidade para mensurar a economia.
                  </p>
                </>
              )}

              {activeTab === 'academia' && (
                <>
                  <p>
                    • <strong>Controle de Idas:</strong> Esta tela contabiliza as recargas associadas aos treinos na academia, multiplicando cada ida por R$ 60,00.
                  </p>
                  <p>
                    • <strong>Configuração:</strong> Esta aba só aparece se o veículo ativo tiver a opção "Academia" marcada no seu cadastro.
                  </p>
                </>
              )}

              {activeTab === 'veiculos' && (
                <>
                  <p>
                    • <strong>Fotos Públicas Automáticas:</strong> Se você não informar uma foto própria, o LitroWatt IAZ busca uma foto pública sem direitos autorais no Wikimedia Commons.
                  </p>
                  <p>
                    • <strong>Opção Academia:</strong> Marque a opção de academia em cada veículo híbrido/elétrico para habilitar o rastreamento correspondente.
                  </p>
                </>
              )}
            </div>

            <div className="pt-2">
              <button
                onClick={() => setIsHelpOpen(false)}
                className="w-full py-2.5 rounded-xl bg-[#bef264] hover:bg-[#d9f99d] text-white font-bold text-xs transition-colors shadow-sm"
              >
                Entendi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Barra inferior flutuante em pílula (visual do Pets Saúde) */}
      <nav className="fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(env(safe-area-inset-bottom),14px)] pointer-events-none">
        <div className="max-w-xl mx-auto pointer-events-auto flex items-center rounded-full p-1.5 nav-flutuante">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            const IconComponent = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                aria-label={item.label}
                title={item.label}
                className={`flex-1 h-12 rounded-full grid place-items-center transition-colors ${
                  isActive ? 'nav-ativa' : 'nav-item'
                }`}
              >
                <IconComponent className="w-[22px] h-[22px]" strokeWidth={1.8} />
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
