'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { AvisoCaixaEnvio } from '@/components/AvisoCaixaEnvio';
import { AvisoSemRascunhos } from '@/components/AvisoSemRascunhos';
import { CampoComVariaveis } from '@/components/CampoComVariaveis';
import { EditarContatos } from '@/components/EditarContatos';
import { PainelAchadosManual } from '@/components/PainelAchadosManual';
import { PainelResultadoManual } from '@/components/PainelResultadoManual';
import { apiFetch, fetchBuscaComEtag } from '@/lib/api';
import {
  STATUS_BUSCA_META,
  TIPO_SITE_LABEL,
  formatDateTimeBr,
} from '@/lib/formatters';
import { variaveisInvalidas } from '@/lib/variaveis';
import {
  ApiError,
  type Busca,
  type BuscaEmpresa,
  type DataResponse,
  type EmailRascunho,
  type PaginatedResponse,
  type StatusBusca,
} from '@/types/api';

const STEPPER_STEPS: { key: StatusBusca; label: string }[] = [
  { key: 'pesquisando', label: 'Pesquisando' },
  { key: 'em_revisao', label: 'Em revisão' },
  { key: 'diagnosticando', label: 'Diagnosticando' },
  { key: 'editando_emails', label: 'Editando e-mails' },
  { key: 'enviando', label: 'Enviando' },
  { key: 'concluida', label: 'Concluída' },
];

const ASYNC_POLL_STATUSES = new Set<StatusBusca>([
  'pesquisando',
  'diagnosticando',
  'enviando',
]);

/** A espera dos achados faz parte da etapa de diagnóstico (ADR 0035). */
function etapaDoStepper(status: StatusBusca): StatusBusca {
  return status === 'aguardando_achados' ? 'diagnosticando' : status;
}

function extractEmailContato(contatos: Record<string, unknown> | null): string | null {
  if (!contatos) return null;
  const email = contatos.email ?? contatos.emails;
  if (typeof email === 'string' && email.trim() !== '') return email;
  if (Array.isArray(email) && typeof email[0] === 'string') return email[0];
  return null;
}

export default function BuscaDetalhePage() {
  const params = useParams<{ id: string }>();
  const buscaId = params.id;

  const [busca, setBusca] = useState<Busca | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const etagRef = useRef<string | null>(null);

  // Revisão de empresas
  const [empresas, setEmpresas] = useState<BuscaEmpresa[]>([]);
  const [empresasPage, setEmpresasPage] = useState(1);
  const [empresasLastPage, setEmpresasLastPage] = useState(1);
  // Página de empresas já carregada; enquanto difere da pedida, está carregando.
  const [empresasCarregadas, setEmpresasCarregadas] = useState<number | null>(null);
  const loadingEmpresas = empresasCarregadas !== empresasPage;
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [submittingSelecao, setSubmittingSelecao] = useState(false);

  // Edição de e-mails
  const [emails, setEmails] = useState<EmailRascunho[]>([]);
  const [emailsCarregados, setEmailsCarregados] = useState(false);
  const loadingEmails = !emailsCarregados;
  const [drafts, setDrafts] = useState<Record<number, { assunto: string; corpo: string }>>({});
  const [savingEmailId, setSavingEmailId] = useState<number | null>(null);
  const [savedEmailId, setSavedEmailId] = useState<number | null>(null);
  const [approvingEnvio, setApprovingEnvio] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const carregarBusca = useCallback(async () => {
    try {
      const result = await fetchBuscaComEtag(buscaId, etagRef.current);
      etagRef.current = result.etag;
      if (!result.notModified) {
        setBusca(result.data);
      }
      setError(null);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível carregar os dados da busca.',
      );
    } finally {
      setLoading(false);
    }
  }, [buscaId]);

  useEffect(() => {
    etagRef.current = null;
    carregarBusca();
  }, [carregarBusca]);

  // Polling com ETag/304 nos status assíncronos
  useEffect(() => {
    if (!busca || !ASYNC_POLL_STATUSES.has(busca.status)) {
      return;
    }

    const timer = setInterval(() => {
      carregarBusca();
    }, 3000);

    return () => clearInterval(timer);
  }, [busca, carregarBusca]);

  // Carrega empresas quando em_revisao
  const emRevisao = busca?.status === 'em_revisao';
  useEffect(() => {
    if (!emRevisao) return;
    let ativo = true;
    apiFetch<PaginatedResponse<BuscaEmpresa>>(`/buscas/${buscaId}/empresas?page=${empresasPage}`)
      .then((res) => {
        if (!ativo) return;
        setEmpresas(res.data);
        setEmpresasLastPage(res.meta?.last_page ?? 1);
        setSelectedIds((prev) => {
          const next = new Set(prev);
          for (const item of res.data) {
            if (item.selecionada) {
              next.add(item.id);
            }
          }
          return next;
        });
      })
      .catch((err) => {
        if (ativo) {
          setActionError(
            err instanceof ApiError ? err.message : 'Erro ao carregar empresas encontradas.',
          );
        }
      })
      .finally(() => {
        if (ativo) setEmpresasCarregadas(empresasPage);
      });
    return () => {
      ativo = false;
    };
  }, [emRevisao, buscaId, empresasPage]);

  // Carrega e-mails quando editando_emails
  const editandoEmails = busca?.status === 'editando_emails';
  useEffect(() => {
    if (!editandoEmails) return;
    let ativo = true;
    apiFetch<PaginatedResponse<EmailRascunho>>(`/buscas/${buscaId}/emails`)
      .then((res) => {
        if (!ativo) return;
        setEmails(res.data);
        const initialDrafts: Record<number, { assunto: string; corpo: string }> = {};
        for (const email of res.data) {
          initialDrafts[email.id] = { assunto: email.assunto, corpo: email.corpo };
        }
        setDrafts(initialDrafts);
      })
      .catch((err) => {
        if (ativo) {
          setActionError(
            err instanceof ApiError ? err.message : 'Erro ao carregar os rascunhos de e-mail.',
          );
        }
      })
      .finally(() => {
        if (ativo) setEmailsCarregados(true);
      });
    return () => {
      ativo = false;
    };
  }, [editandoEmails, buscaId]);

  const activeStepIndex = useMemo(() => {
    if (!busca) return -1;
    return STEPPER_STEPS.findIndex((s) => s.key === etapaDoStepper(busca.status));
  }, [busca]);

  function toggleEmpresa(id: number) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function selecionarTodasPagina() {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const item of empresas) {
        next.add(item.id);
      }
      return next;
    });
  }

  function desmarcarTodasPagina() {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const item of empresas) {
        next.delete(item.id);
      }
      return next;
    });
  }

  async function handleEnviarSelecao() {
    if (selectedIds.size === 0) {
      setActionError('Selecione pelo menos uma empresa para continuar.');
      return;
    }

    setSubmittingSelecao(true);
    setActionError(null);
    try {
      const res = await apiFetch<DataResponse<Busca>>(`/buscas/${buscaId}/selecao`, {
        method: 'POST',
        body: JSON.stringify({
          busca_empresa_ids: Array.from(selectedIds),
        }),
      });
      etagRef.current = null;
      setBusca(res.data);
    } catch (err) {
      setActionError(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível enviar a seleção.',
      );
    } finally {
      setSubmittingSelecao(false);
    }
  }

  async function handleVoltarRevisao() {
    if (
      emails.length > 0 &&
      !window.confirm(
        'Ao confirmar a seleção de novo, os rascunhos serão refeitos e as edições manuais serão perdidas. Continuar?',
      )
    ) {
      return;
    }
    setActionError(null);
    try {
      const res = await apiFetch<DataResponse<Busca>>(`/buscas/${buscaId}/revisao`, {
        method: 'POST',
      });
      etagRef.current = null;
      setEmpresasCarregadas(null);
      setEmailsCarregados(false);
      setBusca(res.data);
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : 'Não foi possível voltar para a revisão.',
      );
    }
  }

  async function handleSalvarEmail(emailId: number) {
    const draft = drafts[emailId];
    if (!draft) return;

    setSavingEmailId(emailId);
    setSavedEmailId(null);
    setActionError(null);

    try {
      const res = await apiFetch<DataResponse<EmailRascunho>>(`/emails/${emailId}`, {
        method: 'PUT',
        body: JSON.stringify({
          assunto: draft.assunto,
          corpo: draft.corpo,
        }),
      });

      setEmails((prev) =>
        prev.map((item) =>
          item.id === emailId
            ? { ...res.data, empresa_nome: item.empresa_nome, achados: item.achados }
            : item,
        ),
      );
      setDrafts((prev) => ({
        ...prev,
        [emailId]: { assunto: res.data.assunto, corpo: res.data.corpo },
      }));
      setSavedEmailId(emailId);
    } catch (err) {
      setActionError(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível salvar o rascunho.',
      );
    } finally {
      setSavingEmailId(null);
    }
  }

  const bloqueados = emails.filter((email) => email.bloqueado).length;

  async function handleAprovarEnvio() {
    if (
      bloqueados > 0 &&
      !window.confirm(
        `E-mails bloqueados: ${bloqueados}. Eles não serão enviados e não há como enviá-los depois. Aprovar os demais?`,
      )
    ) {
      return;
    }
    setApprovingEnvio(true);
    setActionError(null);
    try {
      const res = await apiFetch<DataResponse<Busca>>(`/buscas/${buscaId}/envio`, {
        method: 'POST',
      });
      etagRef.current = null;
      setBusca(res.data);
    } catch (err) {
      setActionError(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível aprovar o envio.',
      );
    } finally {
      setApprovingEnvio(false);
    }
  }

  return (
    <AppShell>
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
            <Link href="/buscas" className="hover:text-slate-800">
              Prospecção
            </Link>
            <span>/</span>
            <span>Busca #{buscaId}</span>
          </div>
          <h1 className="text-2xl font-semibold text-slate-900">
            {busca ? `${busca.cidade} / ${busca.uf}` : `Busca #${buscaId}`}
          </h1>
          {busca && (
            <p className="text-sm text-slate-500 mt-1">
              CNAE <span className="font-mono">{busca.cnae}</span>
              {busca.descricao_cnae ? ` — ${busca.descricao_cnae}` : ''} •{' '}
              {TIPO_SITE_LABEL[busca.tipo_site]} • Meta: {busca.quantidade} leads
            </p>
          )}
        </div>

        {busca && (
          <span
            className={`self-start sm:self-auto inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium ${
              STATUS_BUSCA_META[busca.status]?.badgeClass ??
              'bg-slate-100 text-slate-700 border-slate-200'
            }`}
          >
            {STATUS_BUSCA_META[busca.status]?.label ?? busca.status}
          </span>
        )}
      </div>

      {loading && (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Carregando busca...
        </div>
      )}

      {error && (
        <div className="mb-6 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {busca && (
        <div className="space-y-6">
          {/* Stepper visual */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <ol className="flex items-center justify-between min-w-[640px] gap-2">
              {STEPPER_STEPS.map((step, index) => {
                const isDone = activeStepIndex > index || busca.status === 'concluida';
                const isCurrent = etapaDoStepper(busca.status) === step.key;

                return (
                  <li key={step.key} className="flex-1 flex items-center gap-2">
                    <div
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold border ${
                        isCurrent
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : isDone
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-slate-100 text-slate-500 border-slate-200'
                      }`}
                    >
                      {isDone && !isCurrent ? '✓' : index + 1}
                    </div>
                    <span
                      className={`text-xs font-medium whitespace-nowrap ${
                        isCurrent
                          ? 'text-indigo-700'
                          : isDone
                            ? 'text-emerald-700'
                            : 'text-slate-500'
                      }`}
                    >
                      {step.label}
                    </span>
                    {index < STEPPER_STEPS.length - 1 && (
                      <div
                        className={`h-0.5 flex-1 mx-1 ${
                          isDone ? 'bg-emerald-300' : 'bg-slate-200'
                        }`}
                      />
                    )}
                  </li>
                );
              })}
            </ol>
          </div>

          {/* Erro em falha */}
          {busca.status === 'falha' && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-5 text-red-800">
              <h2 className="text-sm font-semibold">A busca falhou</h2>
              <p className="text-sm mt-1">
                {busca.erro || 'Nenhum detalhe adicional informado pelo servidor.'}
              </p>
            </div>
          )}

          {/* Busca de admin: prompt para rodar fora e JSON colado (ADR 0028) */}
          {busca.status === 'aguardando_resultado' && (
            <PainelResultadoManual buscaId={busca.id} onColado={carregarBusca} />
          )}

          {/* IS_DEV: prompt dos achados e JSON colado (ADR 0035) */}
          {busca.status === 'aguardando_achados' && (
            <PainelAchadosManual
              buscaId={busca.id}
              onColado={carregarBusca}
              onVoltarRevisao={handleVoltarRevisao}
            />
          )}

          {/* Status assíncronos com polling */}
          {ASYNC_POLL_STATUSES.has(busca.status) && (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center shadow-sm">
              <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600 mb-3" />
              <h2 className="text-base font-semibold text-slate-900">
                {busca.status === 'pesquisando' && 'Pesquisando empresas...'}
                {busca.status === 'diagnosticando' && 'Diagnosticando sites selecionados...'}
                {busca.status === 'enviando' && 'Enviando e-mails aprovados...'}
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Esta página atualiza automaticamente usando cache ETag.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-4 text-xs text-slate-600">
                <span>Rodadas: {busca.rodadas}</span>
                <span>Créditos gastos: {busca.creditos_gastos}</span>
                {busca.totais?.empresas !== undefined && (
                  <span>Empresas encontradas: {busca.totais.empresas}</span>
                )}
              </div>
            </div>
          )}

          {actionError && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {actionError}
            </div>
          )}

          {/* Etapa em_revisao */}
          {busca.status === 'em_revisao' && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Revisão de empresas encontradas
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Selecione as empresas que seguirão para{' '}
                    {busca.tipo_site === 'com_site'
                      ? 'diagnóstico de site'
                      : 'edição de e-mails'}
                    . Selecionadas: <strong>{selectedIds.size}</strong>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={selecionarTodasPagina}
                    className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Marcar página
                  </button>
                  <button
                    type="button"
                    onClick={desmarcarTodasPagina}
                    className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Desmarcar página
                  </button>
                  <button
                    type="button"
                    onClick={handleEnviarSelecao}
                    disabled={submittingSelecao || selectedIds.size === 0}
                    className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                  >
                    {submittingSelecao
                      ? 'Enviando seleção...'
                      : `Confirmar seleção (${selectedIds.size})`}
                  </button>
                </div>
              </div>

              {loadingEmpresas ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  Carregando empresas...
                </div>
              ) : empresas.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  Nenhuma empresa encontrada nesta busca.
                </div>
              ) : (
                <div className="divide-y divide-slate-200">
                  {empresas.map((item) => {
                    const checked = selectedIds.has(item.id);
                    const emailContato = extractEmailContato(item.empresa?.contatos ?? null);

                    return (
                      <div key={item.id}>
                      <label
                        className={`flex items-start gap-4 p-4 cursor-pointer transition-colors ${
                          checked ? 'bg-indigo-50/40' : 'hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleEmpresa(item.id)}
                          className="mt-1 h-4 w-4 accent-indigo-600"
                        />

                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-sm text-slate-900">
                              {item.empresa?.razao_social ||
                                item.empresa?.nome_fantasia ||
                                `Empresa #${item.empresa_id}`}
                            </span>
                            {item.apta_email ? (
                              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                                Apta a e-mail
                              </span>
                            ) : (
                              <span className="rounded-full bg-slate-100 border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                                Sem e-mail apto
                              </span>
                            )}
                          </div>

                          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                            {item.empresa?.cnpj && (
                              <span className="font-mono">CNPJ: {item.empresa.cnpj}</span>
                            )}
                            {emailContato && <span>E-mail: {emailContato}</span>}
                            {item.site_candidato && (
                              <span>Site: {item.site_candidato}</span>
                            )}
                            <span>Rodada: {item.rodada}</span>
                          </div>
                        </div>
                      </label>
                      <EditarContatos
                        buscaId={buscaId}
                        item={item}
                        onSalvo={(salva) =>
                          setEmpresas((atual) => atual.map((e) => (e.id === salva.id ? salva : e)))
                        }
                      />
                      </div>
                    );
                  })}
                </div>
              )}

              {empresasLastPage > 1 && (
                <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm">
                  <button
                    type="button"
                    disabled={empresasPage <= 1}
                    onClick={() => setEmpresasPage((p) => Math.max(1, p - 1))}
                    className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                  >
                    Anterior
                  </button>
                  <span className="text-xs text-slate-500">
                    Página {empresasPage} de {empresasLastPage}
                  </span>
                  <button
                    type="button"
                    disabled={empresasPage >= empresasLastPage}
                    onClick={() =>
                      setEmpresasPage((p) => Math.min(empresasLastPage, p + 1))
                    }
                    className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                  >
                    Próxima
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Etapa editando_emails */}
          {busca.status === 'editando_emails' && (
            <div className="space-y-4">
              <AvisoCaixaEnvio />

              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Conferência e edição dos e-mails
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Revise os achados e ajuste assunto ou corpo antes de aprovar o envio.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleVoltarRevisao}
                  disabled={approvingEnvio}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                >
                  Voltar para revisão
                </button>
                <button
                  type="button"
                  onClick={handleAprovarEnvio}
                  disabled={approvingEnvio || emails.length === 0 || bloqueados === emails.length}
                  className="rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                >
                  {approvingEnvio ? 'Aprovando...' : 'Aprovar envio'}
                </button>
                </div>
              </div>

              {bloqueados > 0 && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-800">
                  <strong>E-mails bloqueados: {bloqueados} de {emails.length}.</strong> Complete os dados que
                  faltam para enviá-los.
                </div>
              )}

              {loadingEmails ? (
                <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                  Carregando rascunhos...
                </div>
              ) : emails.length === 0 ? (
                <AvisoSemRascunhos tipo={busca.tipo_site === 'com_site' ? 'com_achados' : 'padrao'} />
              ) : (
                emails.map((email) => {
                  const draft = drafts[email.id] ?? {
                    assunto: email.assunto,
                    corpo: email.corpo,
                  };
                  const isEditable = email.status === 'rascunho';

                  return (
                    <div
                      key={email.id}
                      className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-3">
                        <div>
                          <h3 className="text-sm font-semibold text-slate-900">
                            {email.empresa_nome || `Empresa #${email.busca_empresa_id}`}
                          </h3>
                          <p className="text-xs text-slate-500">
                            Para: <span className="font-mono">{email.destinatario}</span>
                          </p>
                        </div>
                        <span className="self-start rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                          {email.status}
                        </span>
                      </div>

                      {email.achados.length > 0 && (
                        <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5">
                          <div className="text-xs font-semibold text-slate-700 mb-2">
                            Achados do diagnóstico
                          </div>
                          <ul className="space-y-1.5 text-xs text-slate-600 list-disc list-inside">
                            {email.achados.map((achado, idx) => (
                              <li key={`${email.id}-${achado.ordem}-${idx}`}>
                                <span className="font-medium text-slate-700">
                                  [{achado.tipo}]
                                </span>{' '}
                                {achado.texto}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {isEditable && email.bloqueado && (
                        <div className="rounded-lg bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800">
                          <strong>Bloqueado.</strong>{' '}
                          {email.variaveis_faltantes.length > 0 &&
                            `Sem dado para: ${email.variaveis_faltantes.map((nome) => `{${nome}}`).join(', ')}. Escreva o valor no lugar e salve. Nas opções separadas por |, basta uma.`}
                          {email.texto_longo && ' O texto ficou longo demais; encurte e salve.'}
                        </div>
                      )}

                      <div className="space-y-3">
                        <CampoComVariaveis
                          label="Assunto"
                          valor={draft.assunto}
                          maximo={255}
                          variaveis={email.variaveis}
                          desabilitado={!isEditable}
                          onChange={(valor) =>
                            setDrafts((prev) => ({ ...prev, [email.id]: { ...draft, assunto: valor } }))
                          }
                        />
                        <CampoComVariaveis
                          label="Corpo do e-mail"
                          valor={draft.corpo}
                          linhas={6}
                          maximo={10000}
                          variaveis={email.variaveis}
                          desabilitado={!isEditable}
                          onChange={(valor) =>
                            setDrafts((prev) => ({ ...prev, [email.id]: { ...draft, corpo: valor } }))
                          }
                        />
                      </div>

                      {isEditable && (
                        <div className="flex items-center justify-end gap-3">
                          {savedEmailId === email.id && (
                            <span className="text-xs text-emerald-600 font-medium">
                              Rascunho salvo!
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleSalvarEmail(email.id)}
                            disabled={
                              savingEmailId === email.id ||
                              variaveisInvalidas(draft.assunto, email.variaveis).length > 0 ||
                              variaveisInvalidas(draft.corpo, email.variaveis).length > 0
                            }
                            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                          >
                            {savingEmailId === email.id ? 'Salvando...' : 'Salvar rascunho'}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Etapa concluida */}
          {busca.status === 'concluida' && (
            <div className="bg-white rounded-xl border border-emerald-200 p-6 shadow-sm">
              <h2 className="text-base font-semibold text-emerald-800">
                Prospecção concluída
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Todos os envios foram processados. Você pode acompanhar os leads no painel de Leads.
              </p>
              <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                  <div className="text-slate-500">Empresas</div>
                  <div className="text-base font-semibold text-slate-900 mt-0.5">
                    {busca.totais?.empresas ?? '—'}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                  <div className="text-slate-500">Selecionadas</div>
                  <div className="text-base font-semibold text-slate-900 mt-0.5">
                    {busca.totais?.selecionadas ?? '—'}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                  <div className="text-slate-500">Créditos gastos</div>
                  <div className="text-base font-semibold text-slate-900 mt-0.5">
                    {busca.creditos_gastos}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                  <div className="text-slate-500">Atualizado em</div>
                  <div className="text-xs font-medium text-slate-900 mt-1">
                    {formatDateTimeBr(busca.status_alterado_em)}
                  </div>
                </div>
              </div>
              <div className="mt-5">
                <Link
                  href="/leads"
                  className="inline-flex items-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
                >
                  Ir para Leads
                </Link>
              </div>
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
