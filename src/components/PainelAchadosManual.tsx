'use client';

import React, { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { ApiError, type DataResponse } from '@/types/api';

interface Props {
  buscaId: number;
  onColado: () => void;
  onVoltarRevisao: () => void;
}

/**
 * Busca em aguardando_achados, só com IS_DEV (ADR 0035): mostra o prompt dos
 * achados, com as medições, e recebe o JSON colado.
 */
export function PainelAchadosManual({ buscaId, onColado, onVoltarRevisao }: Props) {
  const [prompt, setPrompt] = useState<string | null>(null);
  const [erroPrompt, setErroPrompt] = useState<string | null>(null);
  const [resultado, setResultado] = useState('');
  const [copiado, setCopiado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    apiFetch<DataResponse<{ prompt: string }>>(`/buscas/${buscaId}/achados/prompt`)
      .then((res) => {
        if (ativo) setPrompt(res.data.prompt);
      })
      .catch((err) => {
        if (ativo) {
          setErroPrompt(err instanceof ApiError ? err.message : 'Não foi possível carregar o prompt.');
        }
      });
    return () => {
      ativo = false;
    };
  }, [buscaId]);

  async function copiar() {
    if (!prompt) return;
    try {
      await navigator.clipboard.writeText(prompt);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setErro('Não foi possível copiar. Selecione o texto e copie manualmente.');
    }
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);

    try {
      await apiFetch(`/buscas/${buscaId}/achados`, {
        method: 'POST',
        body: JSON.stringify({ resultado }),
      });
      onColado();
    } catch (err) {
      setErro(
        err instanceof ApiError
          ? (err.errors?.resultado?.[0] ?? err.message)
          : 'Não foi possível enviar os achados. Tente novamente.',
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="bg-white rounded-xl border border-orange-200 shadow-sm p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Aguardando os achados dos sites</h2>
          <p className="text-sm text-slate-500 mt-1">
            As medições terminaram. Rode o prompt abaixo onde preferir e cole o JSON devolvido.
          </p>
        </div>
        <button
          type="button"
          onClick={onVoltarRevisao}
          disabled={enviando}
          className="shrink-0 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
        >
          Voltar para revisão
        </button>
      </div>

      {erroPrompt ? (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {erroPrompt}
        </div>
      ) : prompt === null ? (
        <p className="text-sm text-slate-500">Carregando prompt...</p>
      ) : (
        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor="prompt-achados" className="text-sm font-medium text-slate-700">
              Prompt
            </label>
            <button
              type="button"
              onClick={copiar}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {copiado ? 'Copiado!' : 'Copiar prompt'}
            </button>
          </div>
          <textarea
            id="prompt-achados"
            readOnly
            value={prompt}
            rows={10}
            className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-800"
          />
        </div>
      )}

      <form onSubmit={enviar} className="space-y-3">
        <label htmlFor="achados" className="block text-sm font-medium text-slate-700">
          JSON dos achados
        </label>
        <textarea
          id="achados"
          required
          value={resultado}
          onChange={(e) => setResultado(e.target.value)}
          rows={10}
          placeholder='{"empresas": [...]}'
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        />
        {erro && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            {erro}
          </div>
        )}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={enviando || resultado.trim() === ''}
            className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {enviando ? 'Enviando...' : 'Enviar achados'}
          </button>
        </div>
      </form>
    </div>
  );
}
