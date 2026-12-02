'use client';

import React, { useState } from 'react';
import { apiFetch } from '@/lib/api';
import { lerPromptBusca, removerPromptBusca } from '@/lib/prompt-busca';
import { ApiError } from '@/types/api';

interface Props {
  buscaId: number;
  onColado: () => void;
}

/**
 * Busca de admin em aguardando_resultado (ADR 0028): mostra o prompt para
 * rodar fora do sistema e recebe o JSON colado pela rota de admin.
 */
export function PainelResultadoManual({ buscaId, onColado }: Props) {
  const [prompt] = useState<string | null>(() => lerPromptBusca(buscaId));
  const [resultado, setResultado] = useState('');
  const [copiado, setCopiado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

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
      await apiFetch(`/admin/buscas/${buscaId}/resultado`, {
        method: 'POST',
        body: JSON.stringify({ resultado }),
      });
      removerPromptBusca(buscaId);
      onColado();
    } catch (err) {
      setErro(
        err instanceof ApiError
          ? (err.errors?.resultado?.[0] ?? err.message)
          : 'Não foi possível enviar o resultado. Tente novamente.',
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="bg-white rounded-xl border border-orange-200 shadow-sm p-6 space-y-5">
      <div>
        <h2 className="text-base font-semibold text-slate-900">Aguardando o resultado da pesquisa</h2>
        <p className="text-sm text-slate-500 mt-1">
          Como admin, esta busca não chama o Gemini. Rode o prompt abaixo onde preferir e cole o JSON
          devolvido.
        </p>
      </div>

      {prompt ? (
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-sm font-medium text-slate-700">Prompt</span>
            <button
              type="button"
              onClick={copiar}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {copiado ? 'Copiado!' : 'Copiar prompt'}
            </button>
          </div>
          <textarea
            readOnly
            value={prompt}
            rows={10}
            className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-800"
          />
        </div>
      ) : (
        <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800">
          O prompt só é exibido logo após criar a busca e não está disponível nesta sessão. Se já
          tem o JSON, cole abaixo; senão, crie uma nova busca com os mesmos parâmetros.
        </div>
      )}

      <form onSubmit={enviar} className="space-y-3">
        <label htmlFor="resultado" className="block text-sm font-medium text-slate-700">
          JSON do resultado
        </label>
        <textarea
          id="resultado"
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
            {enviando ? 'Enviando...' : 'Enviar resultado'}
          </button>
        </div>
      </form>
    </div>
  );
}
