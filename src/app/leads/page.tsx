'use client';

import { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import {
  ETAPAS_LEAD,
  ETAPA_LEAD_BADGE,
  ETAPA_LEAD_LABEL,
  formatDateTimeBr,
} from '@/lib/formatters';
import {
  ApiError,
  type DataResponse,
  type EtapaLead,
  type Lead,
  type PaginatedResponse,
  type PaginationMeta,
} from '@/types/api';

function getLeadDisplayName(lead: Lead): string {
  return lead.empresa?.razao_social || lead.empresa?.nome_fantasia || `Lead #${lead.id}`;
}

function getLeadEmail(lead: Lead): string | null {
  const contatos = lead.empresa?.contatos;
  if (!contatos) return null;
  const email = contatos.email ?? contatos.emails;
  if (typeof email === 'string' && email.trim() !== '') return email;
  if (Array.isArray(email) && typeof email[0] === 'string') return email[0];
  return null;
}

const DEBOUNCE_BUSCA_MS = 350;

export default function LeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [etapaFiltro, setEtapaFiltro] = useState<EtapaLead | 'todas'>('todas');
  const [buscaTexto, setBuscaTexto] = useState('');
  const [buscaAplicada, setBuscaAplicada] = useState('');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  // Filtros da última resposta; enquanto diferem dos atuais, está carregando.
  const [chaveCarregada, setChaveCarregada] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  // Evita uma requisição por tecla digitada.
  useEffect(() => {
    const timer = setTimeout(() => {
      setBuscaAplicada(buscaTexto.trim());
      setPage(1);
    }, DEBOUNCE_BUSCA_MS);
    return () => clearTimeout(timer);
  }, [buscaTexto]);

  const params = new URLSearchParams({ page: String(page) });
  if (etapaFiltro !== 'todas') params.set('etapa', etapaFiltro);
  if (buscaAplicada !== '') params.set('busca', buscaAplicada);
  const chave = params.toString();
  const loading = chaveCarregada !== chave;

  useEffect(() => {
    let ativo = true;
    apiFetch<PaginatedResponse<Lead>>(`/leads?${chave}`)
      .then((res) => {
        if (!ativo) return;
        setLeads(res.data);
        setMeta(res.meta ?? null);
        setError(null);
      })
      .catch((err) => {
        if (ativo) {
          setError(err instanceof ApiError ? err.message : 'Não foi possível carregar os leads.');
        }
      })
      .finally(() => {
        if (ativo) setChaveCarregada(chave);
      });
    return () => {
      ativo = false;
    };
  }, [chave]);

  function trocarFiltroEtapa(etapa: EtapaLead | 'todas') {
    setEtapaFiltro(etapa);
    setPage(1);
  }

  async function handleTrocarEtapa(leadId: number, novaEtapa: EtapaLead) {
    setUpdatingId(leadId);
    setError(null);
    try {
      const res = await apiFetch<DataResponse<Lead>>(`/leads/${leadId}`, {
        method: 'PATCH',
        body: JSON.stringify({ etapa: novaEtapa }),
      });
      setLeads((prev) =>
        etapaFiltro !== 'todas' && res.data.etapa !== etapaFiltro
          ? prev.filter((item) => item.id !== leadId)
          : prev.map((item) => (item.id === leadId ? res.data : item)),
      );
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Não foi possível atualizar a etapa do lead.',
      );
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <AppShell>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-slate-900">Leads</h1>
        <p className="text-sm text-slate-500 mt-1">
          Acompanhe e atualize a etapa dos leads cadastrados nas suas prospecções.
        </p>
      </div>

      {/* Filtros */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 mb-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => trocarFiltroEtapa('todas')}
            className={`rounded-full px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
              etapaFiltro === 'todas'
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            Todas
          </button>
          {ETAPAS_LEAD.map((etapa) => (
            <button
              key={etapa}
              type="button"
              onClick={() => trocarFiltroEtapa(etapa)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                etapaFiltro === etapa
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {ETAPA_LEAD_LABEL[etapa]}
            </button>
          ))}
        </div>

        <div className="w-full md:w-72">
          <input
            type="search"
            value={buscaTexto}
            onChange={(e) => setBuscaTexto(e.target.value)}
            placeholder="Buscar por empresa ou CNPJ..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
      </div>

      {error && (
        <div className="mb-6 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Carregando leads...
        </div>
      ) : leads.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center">
          <p className="text-slate-700 font-medium">Nenhum lead encontrado</p>
          <p className="text-sm text-slate-500 mt-1">
            Ajuste os filtros ou inicie uma nova busca em Prospecção.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Empresa</th>
                  <th className="px-4 py-3">CNPJ</th>
                  <th className="px-4 py-3">Score / Faixa</th>
                  <th className="px-4 py-3">Último contato</th>
                  <th className="px-4 py-3">Etapa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {leads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {getLeadDisplayName(lead)}
                      </div>
                      {getLeadEmail(lead) && (
                        <div className="text-xs text-slate-500">{getLeadEmail(lead)}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {lead.empresa?.cnpj || '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      {lead.score !== null ? (
                        <span>
                          {lead.score}
                          {lead.faixa ? ` (Faixa ${lead.faixa})` : ''}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatDateTimeBr(lead.ultimo_contato_em)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                            ETAPA_LEAD_BADGE[lead.etapa] ??
                            'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {ETAPA_LEAD_LABEL[lead.etapa] ?? lead.etapa}
                        </span>
                        <select
                          aria-label={`Etapa de ${getLeadDisplayName(lead)}`}
                          value={lead.etapa}
                          disabled={updatingId === lead.id}
                          onChange={(e) =>
                            handleTrocarEtapa(lead.id, e.target.value as EtapaLead)
                          }
                          className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none disabled:opacity-50"
                        >
                          {ETAPAS_LEAD.map((etapa) => (
                            <option key={etapa} value={etapa}>
                              {ETAPA_LEAD_LABEL[etapa]}
                            </option>
                          ))}
                        </select>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {meta && meta.last_page > 1 && (
            <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
              <span>
                Página {meta.current_page} de {meta.last_page} • {meta.total} leads
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={loading || meta.current_page <= 1}
                  className="rounded-md border border-slate-200 px-3 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(meta.last_page, p + 1))}
                  disabled={loading || meta.current_page >= meta.last_page}
                  className="rounded-md border border-slate-200 px-3 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                >
                  Próxima
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
