import type { EtapaLead, StatusBusca, StatusCaixaEnvio, TipoSite } from '@/types/api';

export const UFS_BRASIL = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO',
  'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI',
  'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
] as const;

export const STATUS_BUSCA_META: Record<
  StatusBusca,
  { label: string; badgeClass: string }
> = {
  pesquisando: {
    label: 'Pesquisando',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  em_revisao: {
    label: 'Em revisão',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  diagnosticando: {
    label: 'Diagnosticando',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  editando_emails: {
    label: 'Editando e-mails',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
  },
  enviando: {
    label: 'Enviando',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  concluida: {
    label: 'Concluída',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  falha: {
    label: 'Falhou',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
  },
  aguardando_resultado: {
    label: 'Aguardando resultado',
    badgeClass: 'bg-orange-50 text-orange-700 border-orange-200',
  },
  aguardando_achados: {
    label: 'Aguardando achados',
    badgeClass: 'bg-orange-50 text-orange-700 border-orange-200',
  },
};

export const TIPO_SITE_LABEL: Record<TipoSite, string> = {
  com_site: 'Com site',
  sem_site: 'Sem site',
};

export const ETAPAS_LEAD: EtapaLead[] = [
  'lead_possivel',
  'lead',
  'em_contato',
  'descadastrado',
];

export const ETAPA_LEAD_LABEL: Record<EtapaLead, string> = {
  lead_possivel: 'Lead possível',
  lead: 'Lead',
  em_contato: 'Em contato',
  descadastrado: 'Descadastrado',
};

export const ETAPA_LEAD_BADGE: Record<EtapaLead, string> = {
  lead_possivel: 'bg-slate-100 text-slate-700 border-slate-200',
  lead: 'bg-sky-50 text-sky-700 border-sky-200',
  em_contato: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  descadastrado: 'bg-red-50 text-red-700 border-red-200',
};

export function formatDateTimeBr(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
}

export const STATUS_CAIXA_META: Record<
  StatusCaixaEnvio,
  { label: string; badgeClass: string }
> = {
  pendente: {
    label: 'Verificando',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  verificada: {
    label: 'Verificada',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  falhou: {
    label: 'Falhou',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
  },
};
