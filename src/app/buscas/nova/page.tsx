'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { UFS_BRASIL } from '@/lib/formatters';
import { guardarPromptBusca } from '@/lib/prompt-busca';
import {
  ApiError,
  type CriarBuscaPayload,
  type CriarBuscaResponse,
  type TipoSite,
} from '@/types/api';

export default function NovaBuscaPage() {
  const router = useRouter();

  const [uf, setUf] = useState('SP');
  const [cidade, setCidade] = useState('');
  const [cnae, setCnae] = useState('');
  const [descricaoCnae, setDescricaoCnae] = useState('');
  const [quantidade, setQuantidade] = useState(10);
  const [tipoSite, setTipoSite] = useState<TipoSite>('com_site');
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    setSubmitting(true);

    const payload: CriarBuscaPayload = {
      uf,
      cidade: cidade.trim(),
      cnae: cnae.trim(),
      descricao_cnae: descricaoCnae.trim() || null,
      quantidade: Number(quantidade),
      tipo_site: tipoSite,
    };

    try {
      const res = await apiFetch<CriarBuscaResponse>('/buscas', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      // Admin: a API devolve o prompt só aqui; guarda para a tela da busca.
      if (res.prompt) {
        guardarPromptBusca(res.data.id, res.prompt);
      }
      router.replace(`/buscas/${res.data.id}`);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        if (err.errors) {
          setFieldErrors(err.errors);
        }
      } else {
        setError('Não foi possível criar a busca. Tente novamente.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell>
      <div className="max-w-2xl mx-auto">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">Nova busca</h1>
            <p className="text-sm text-slate-500 mt-1">
              Defina o segmento (CNAE), localidade e se deseja empresas com ou sem site.
            </p>
          </div>

          <Link
            href="/buscas"
            className="text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            Voltar
          </Link>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 sm:p-8">
          {error && (
            <div className="mb-5 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="uf" className="block text-sm font-medium text-slate-700 mb-1">
                  UF
                </label>
                <select
                  id="uf"
                  value={uf}
                  onChange={(e) => setUf(e.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                >
                  {UFS_BRASIL.map((sigla) => (
                    <option key={sigla} value={sigla}>
                      {sigla}
                    </option>
                  ))}
                </select>
                {fieldErrors.uf && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.uf[0]}</p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="cidade" className="block text-sm font-medium text-slate-700 mb-1">
                  Cidade
                </label>
                <input
                  id="cidade"
                  type="text"
                  required
                  value={cidade}
                  onChange={(e) => setCidade(e.target.value)}
                  placeholder="Ex.: São Paulo"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                {fieldErrors.cidade && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.cidade[0]}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cnae" className="block text-sm font-medium text-slate-700 mb-1">
                  CNAE
                </label>
                <input
                  id="cnae"
                  type="text"
                  required
                  value={cnae}
                  onChange={(e) => setCnae(e.target.value)}
                  placeholder="Ex.: 6201-5/01"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 font-mono focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                {fieldErrors.cnae && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.cnae[0]}</p>
                )}
              </div>

              <div>
                <label htmlFor="quantidade" className="block text-sm font-medium text-slate-700 mb-1">
                  Quantidade de leads
                </label>
                <input
                  id="quantidade"
                  type="number"
                  min={1}
                  required
                  value={quantidade}
                  onChange={(e) => setQuantidade(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                {fieldErrors.quantidade && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.quantidade[0]}</p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="descricao_cnae"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Descrição do CNAE <span className="text-slate-400 font-normal">(opcional)</span>
              </label>
              <input
                id="descricao_cnae"
                type="text"
                value={descricaoCnae}
                onChange={(e) => setDescricaoCnae(e.target.value)}
                placeholder="Ex.: Desenvolvimento de programas de computador sob encomenda"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {fieldErrors.descricao_cnae && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.descricao_cnae[0]}</p>
              )}
            </div>

            <div>
              <span className="block text-sm font-medium text-slate-700 mb-2">
                Tipo de prospecção
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label
                  className={`flex items-start gap-3 rounded-lg border p-3.5 cursor-pointer transition-colors ${
                    tipoSite === 'com_site'
                      ? 'border-indigo-600 bg-indigo-50/60'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="tipo_site"
                    value="com_site"
                    checked={tipoSite === 'com_site'}
                    onChange={() => setTipoSite('com_site')}
                    className="mt-0.5 accent-indigo-600"
                  />
                  <div>
                    <div className="text-sm font-medium text-slate-900">Com site</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Inclui diagnóstico técnico do site e achados no e-mail.
                    </div>
                  </div>
                </label>

                <label
                  className={`flex items-start gap-3 rounded-lg border p-3.5 cursor-pointer transition-colors ${
                    tipoSite === 'sem_site'
                      ? 'border-indigo-600 bg-indigo-50/60'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="tipo_site"
                    value="sem_site"
                    checked={tipoSite === 'sem_site'}
                    onChange={() => setTipoSite('sem_site')}
                    className="mt-0.5 accent-indigo-600"
                  />
                  <div>
                    <div className="text-sm font-medium text-slate-900">Sem site</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Empresas sem site ativo; vai direto para edição dos e-mails.
                    </div>
                  </div>
                </label>
              </div>
              {fieldErrors.tipo_site && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.tipo_site[0]}</p>
              )}
            </div>

            <div className="pt-2 flex items-center justify-end gap-3">
              <Link
                href="/buscas"
                className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Cancelar
              </Link>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {submitting ? 'Iniciando busca...' : 'Iniciar busca'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </AppShell>
  );
}
