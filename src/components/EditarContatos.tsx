'use client';

import { useState } from 'react';
import { apiFetch } from '@/lib/api';
import { ApiError, type BuscaEmpresa, type DataResponse } from '@/types/api';

const CAMPOS = [
  { chave: 'email', label: 'E-mail', grupo: 'contatos', exemplo: 'contato@empresa.com.br' },
  { chave: 'instagram', label: 'Instagram', grupo: 'contatos', exemplo: '@empresa' },
  { chave: 'google_maps_url', label: 'Google Maps', grupo: 'presenca_digital', exemplo: 'https://maps.google.com/...' },
] as const;

/**
 * Botão e formulário para corrigir os contatos de uma empresa na revisão (ADR 0030).
 */
export function EditarContatos({
  buscaId,
  item,
  onSalvo,
}: {
  buscaId: string;
  item: BuscaEmpresa;
  onSalvo: (item: BuscaEmpresa) => void;
}) {
  const [valores, setValores] = useState<Record<string, string> | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  function abrir() {
    setErro(null);
    setValores(
      Object.fromEntries(
        CAMPOS.map((campo) => [campo.chave, String(item.empresa?.[campo.grupo]?.[campo.chave] ?? '')]),
      ),
    );
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!valores) return;
    setSalvando(true);
    setErro(null);
    try {
      const res = await apiFetch<DataResponse<BuscaEmpresa>>(`/buscas/${buscaId}/empresas/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify(
          Object.fromEntries(Object.entries(valores).map(([chave, valor]) => [chave, valor.trim() || null])),
        ),
      });
      onSalvo(res.data);
      setValores(null);
    } catch (err) {
      setErro(
        err instanceof ApiError
          ? Object.values(err.errors ?? {})[0]?.[0] ?? err.message
          : 'Não foi possível salvar os contatos.',
      );
    } finally {
      setSalvando(false);
    }
  }

  if (!valores) {
    return (
      <div className="px-4 pb-3 pl-12">
        <button type="button" onClick={abrir} className="text-xs font-medium text-indigo-600 hover:underline cursor-pointer">
          Editar contatos
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={salvar} noValidate className="px-4 pb-4 pl-12 space-y-2">
      <div className="grid gap-2 sm:grid-cols-3">
        {CAMPOS.map((campo) => (
          <label key={campo.chave} className="block text-xs font-medium text-slate-700">
            {campo.label}
            <input
              type="text"
              placeholder={campo.exemplo}
              value={valores[campo.chave]}
              onChange={(e) => setValores({ ...valores, [campo.chave]: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-normal text-slate-900"
            />
          </label>
        ))}
      </div>
      {erro && <p className="text-xs text-red-600">{erro}</p>}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={salvando}
          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50 cursor-pointer"
        >
          {salvando ? 'Salvando...' : 'Salvar contatos'}
        </button>
        <button
          type="button"
          onClick={() => setValores(null)}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 cursor-pointer"
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}
