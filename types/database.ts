export type TipoGasolina = 'ETANOL' | 'COMUM' | 'ADITIVADA' | 'PODIUM';

/** Ordem e nomes dos combustíveis como aparecem na tela */
export const TIPOS_COMBUSTIVEL: TipoGasolina[] = ['ETANOL', 'COMUM', 'ADITIVADA', 'PODIUM'];
export const NOME_COMBUSTIVEL: Record<TipoGasolina, string> = {
  ETANOL: 'Etanol',
  COMUM: 'Comum',
  ADITIVADA: 'Aditivada',
  PODIUM: 'Podium',
};
/** Ex.: "Etanol", "Gasolina Comum" */
export const descricaoCombustivel = (t: string) =>
  t === 'ETANOL' ? 'Etanol' : `Gasolina ${NOME_COMBUSTIVEL[t as TipoGasolina] ?? t}`;
export type UserRole = 'admin' | 'usuario';

export interface UsuarioLiberado {
  id: string;
  email: string;
  nome?: string | null;
  data_inicio: string; // YYYY-MM-DD
  data_fim: string;    // YYYY-MM-DD
  ativo: boolean;
  role: UserRole;
  created_at?: string;
}

export interface Veiculo {
  placa: string;
  marca: string;
  modelo: string;
  foto?: string | null;
  tem_academia?: boolean | null;
  tem_carregamento?: boolean | null; // false = só combustível (esconde a parte elétrica)
  ativo?: boolean | null; // false = desativado (some das telas e dos lançamentos; os dados ficam guardados)
  autonomia_eletrica?: number | null; // km só no elétrico com a bateria cheia (vazio = a do modelo)
  bateria_kwh?: number | null; // capacidade útil da bateria (calcula a energia que o carro tinha na recarga)
  user_id?: string | null;
  user_email?: string | null;
  created_at?: string;
}

export interface Abastecimento {
  id: string;
  data_hora: string;
  data: string;
  placa: string;
  km: number;
  litros: number;
  valor: number;
  tipo_gasolina: TipoGasolina;
  local?: string | null;
  user_id?: string | null;
  user_email?: string | null;
  created_at?: string;
}

export interface Recarga {
  id: string;
  data_hora: string;
  data: string;
  placa: string;
  perc_inicial: number;
  perc_final: number;
  kwa: number;
  valor: number;
  km?: number | null; // odômetro na recarga (opcional): separa os km na gasolina dos km no elétrico
  local?: string | null;
  academia: boolean;
  user_id?: string | null;
  user_email?: string | null;
  created_at?: string;
}

export interface Database {
  public: {
    Tables: {
      ge_veiculos: {
        Row: Veiculo;
        Insert: Partial<Veiculo>;
        Update: Partial<Veiculo>;
      };
      ge_abastecimentos: {
        Row: Abastecimento;
        Insert: Partial<Abastecimento>;
        Update: Partial<Abastecimento>;
      };
      ge_recargas: {
        Row: Recarga;
        Insert: Partial<Recarga>;
        Update: Partial<Recarga>;
      };
      ge_usuarios_liberados: {
        Row: UsuarioLiberado;
        Insert: Partial<UsuarioLiberado>;
        Update: Partial<UsuarioLiberado>;
      };
    };
  };
}
