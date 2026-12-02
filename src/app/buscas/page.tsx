'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import {
  STATUS_BUSCA_META,
  TIPO_SITE_LABEL,
  formatDateTimeBr,
} from '@/lib/formatters';
import { ApiError, type Busca, type PaginatedResponse } from '@/types/api';

export default function BuscasPage() {
  const [buscas, setBuscas] = useState<Busca[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [paginaCarregada, setPaginaCarregada] = useState<number | null>(null);
  const loading = paginaCarregada !== page;
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    apiFetch<PaginatedResponse<Busca>>(`/buscas?page=${page}`)
      .then((res) => {
        if (!ativo) return;
        setBuscas(res.data);
        setLastPage(res.meta?.last_page ?? 1);
        setError(null);
      })
      .catch((err) => {
        if (ativo) {
          setError(err instanceof ApiError ? err.message : 'Não foi possível carregar as buscas.');
        }
      })
      .finally(() => {
        if (ativo) setPaginaCarregada(page);
      });
    return () => {
      ativo = false;
    };
  }, [page]);

  return (
    <AppShell>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Prospecção</h1>
          <p className="text-sm text-slate-500 mt-1">
            Acompanhe suas buscas por CNAE, revise empresas e aprove o envio dos e-mails.
          </p>
        </div>

        <Link
          href="/buscas/nova"
          className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
        >
          Nova busca
        </Link>
      </div>

      {error && (
        <div className="mb-6 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Carregando buscas...
        </div>
      ) : buscas.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center">
          <p className="text-slate-700 font-medium">Nenhuma busca encontrada</p>
          <p className="text-sm text-slate-500 mt-1">
            Crie sua primeira busca para encontrar empresas e gerar e-mails personalizados.
          </p>
          <Link
            href="/buscas/nova"
            className="mt-4 inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
          >
            Criar primeira busca
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Localidade</th>
                  <th className="px-4 py-3">CNAE</th>
                  <th className="px-4 py-3">Tipo</th>
                  <th className="px-4 py-3">Quantidade</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Criada em</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {buscas.map((busca) => {
                  const statusMeta = STATUS_BUSCA_META[busca.status] ?? {
                    label: busca.status,
                    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
                  };

                  return (
                    <tr key={busca.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs text-slate-500">
                        #{busca.id}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {busca.cidade} / {busca.uf}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        <div className="font-mono text-xs">{busca.cnae}</div>
                        {busca.descricao_cnae && (
                          <div className="text-xs text-slate-500 truncate max-w-xs">
                            {busca.descricao_cnae}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {TIPO_SITE_LABEL[busca.tipo_site] ?? busca.tipo_site}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {busca.quantidade}
                        {busca.totais?.empresas !== undefined && (
                          <span className="text-xs text-slate-400 ml-1">
                            ({busca.totais.empresas} enc.)
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {formatDateTimeBr(busca.criado_em)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/buscas/${busca.id}`}
                          className="inline-flex items-center rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                        >
                          Abrir
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {lastPage > 1 && (
            <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                Anterior
              </button>
              <span className="text-xs text-slate-500">
                Página {page} de {lastPage}
              </span>
              <button
                type="button"
                disabled={page >= lastPage}
                onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
                className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                Próxima
              </button>
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
