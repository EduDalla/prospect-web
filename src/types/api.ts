export type TipoSite = 'com_site' | 'sem_site';

export type StatusBusca =
  | 'pesquisando'
  | 'em_revisao'
  | 'diagnosticando'
  | 'editando_emails'
  | 'enviando'
  | 'concluida'
  | 'falha'
  | 'aguardando_resultado'
  | 'aguardando_achados';

export type EtapaLead =
  | 'lead_possivel'
  | 'lead'
  | 'em_contato'
  | 'descadastrado';

export interface AuthTokensResponse {
  access_token: string;
  token_type: string;
  expira_em: number;
}

export interface BuscaTotais {
  empresas?: number;
  selecionadas?: number;
}

export interface Busca {
  id: number;
  status: StatusBusca;
  status_alterado_em: string | null;
  pais: string;
  uf: string;
  cidade: string;
  cnae: string;
  descricao_cnae: string | null;
  quantidade: number;
  tipo_site: TipoSite;
  rodadas: number;
  creditos_gastos: number;
  faltaram: number;
  erro: string | null;
  totais?: BuscaTotais;
  criado_em: string | null;
}

/** Resposta de POST /buscas: só o admin recebe o prompt montado (ADR 0028). */
export interface CriarBuscaResponse extends DataResponse<Busca> {
  prompt?: string;
}

export interface CriarBuscaPayload {
  pais?: string;
  uf: string;
  cidade: string;
  cnae: string;
  descricao_cnae?: string | null;
  quantidade: number;
  tipo_site: TipoSite;
}

export interface EmpresaResumo {
  id: number;
  cnpj: string;
  razao_social: string | null;
  nome_fantasia: string | null;
  cnae: string | null;
  endereco: string | null;
  contatos: Record<string, unknown> | null;
  presenca_digital: Record<string, unknown> | null;
}

export interface BuscaEmpresa {
  id: number;
  empresa_id: number;
  rodada: number;
  selecionada: boolean;
  apta_email: boolean;
  site_candidato: string | null;
  fonte_site: string | null;
  fontes: Record<string, unknown> | null;
  empresa: EmpresaResumo | null;
}

export interface AchadoEmail {
  ordem: number;
  tipo: string;
  texto: string;
}

export type TipoModelo = 'padrao' | 'com_achados';

export interface ModeloEmail {
  tipo: TipoModelo;
  assunto: string;
  corpo: string;
  assunto_max: number;
  corpo_max: number;
  variaveis: { nome: string; origem: string }[];
  rascunhos_afetados: number;
}

export interface Remetente {
  seu_nome: string;
  nome_estudio: string;
  instagram_estudio: string;
  telefone_estudio: string;
}

export interface EmailRascunho {
  id: number;
  busca_empresa_id: number;
  destinatario: string;
  assunto: string;
  corpo: string;
  tipo_modelo: TipoModelo;
  status: string;
  bloqueado: boolean;
  variaveis_faltantes: string[];
  texto_longo: boolean;
  variaveis: string[];
  erro: string | null;
  enviado_em: string | null;
  empresa_nome: string | null;
  achados: AchadoEmail[];
}

export interface Lead {
  id: number;
  empresa_id: number;
  etapa: EtapaLead;
  score: number | null;
  faixa: string | null;
  ultimo_contato_em: string | null;
  criado_em: string | null;
  empresa?: EmpresaResumo;
}

export type Criptografia = 'tls' | 'ssl';

export type StatusCaixaEnvio = 'pendente' | 'verificada' | 'falhou';

export interface CaixaEnvio {
  email_remetente: string;
  nome_remetente: string | null;
  smtp_host: string;
  smtp_porta: number;
  imap_host: string;
  imap_porta: number;
  criptografia: Criptografia;
  usuario: string;
  status: StatusCaixaEnvio;
  verificada_em: string | null;
  erro_verificacao: string | null;
  avisos_dominio: string[];
  atualizado_em: string | null;
}

export interface CaixaEnvioResponse {
  data: CaixaEnvio | null;
  meta?: { modo_dev: boolean };
}

export interface SalvarCaixaEnvioPayload {
  email_remetente: string;
  nome_remetente: string | null;
  smtp_host: string;
  smtp_porta: number;
  imap_host: string;
  imap_porta: number;
  criptografia: Criptografia;
  usuario: string;
  senha?: string;
}

export interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta?: PaginationMeta;
  links?: {
    first?: string | null;
    last?: string | null;
    prev?: string | null;
    next?: string | null;
  };
}

export interface DataResponse<T> {
  data: T;
}

export class ApiError extends Error {
  status: number;
  errors?: Record<string, string[]>;

  constructor(message: string, status: number, errors?: Record<string, string[]>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }
}
