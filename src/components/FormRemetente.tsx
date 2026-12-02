'use client';

import { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { ApiError, type DataResponse, type Remetente } from '@/types/api';

const CAMPOS: { chave: keyof Remetente; label: string; max: number }[] = [
  { chave: 'seu_nome', label: 'Seu nome', max: 100 },
  { chave: 'nome_estudio', label: 'Nome do estúdio', max: 100 },
  { chave: 'instagram_estudio', label: 'Instagram do estúdio', max: 50 },
  { chave: 'telefone_estudio', label: 'Telefone do estúdio', max: 30 },
];

/** Dados do remetente, usados como variáveis dos modelos (ADR 0031). */
export function FormRemetente() {
  const [dados, setDados] = useState<Remetente | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [salvo, setSalvo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [erros, setErros] = useState<Record<string, string[]>>({});

  useEffect(() => {
    let ativo = true;
    apiFetch<DataResponse<Remetente>>('/perfil/remetente')
      .then((res) => {
        if (ativo) setDados(res.data);
      })
      .catch((err) => {
        if (ativo) setErro(err instanceof ApiError ? err.message : 'Não foi possível carregar os dados do remetente.');
      });
    return () => {
      ativo = false;
    };
  }, []);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!dados) return;
    setSalvando(true);
    setSalvo(false);
    setErro(null);
    setErros({});
    try {
      const res = await apiFetch<DataResponse<Remetente>>('/perfil/remetente', {
        method: 'PUT',
        body: JSON.stringify(
          Object.fromEntries(CAMPOS.map(({ chave }) => [chave, dados[chave].trim() || null])),
        ),
      });
      setDados(res.data);
      setSalvo(true);
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : 'Não foi possível salvar os dados do remetente.');
      if (err instanceof ApiError) setErros(err.errors ?? {});
    } finally {
      setSalvando(false);
    }
  }

  return (
    <form onSubmit={salvar} noValidate className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900">Dados do remetente</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Ao salvar, os rascunhos bloqueados por falta destes dados são completados.
        </p>
      </div>
      {erro && (
        <div role="alert" className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {erro}
        </div>
      )}
      {!dados && !erro && <p className="text-sm text-slate-500">Carregando...</p>}
      {dados && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            {CAMPOS.map(({ chave, label, max }) => (
              <label key={chave} className="block text-xs font-medium text-slate-700">
                {label} <span className="font-mono font-normal text-slate-400">{`{${chave}}`}</span>
                <input
                  type="text"
                  maxLength={max}
                  value={dados[chave]}
                  onChange={(e) => {
                    setDados({ ...dados, [chave]: e.target.value });
                    setSalvo(false);
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                {erros[chave] && <span className="block mt-1 text-red-600">{erros[chave][0]}</span>}
              </label>
            ))}
          </div>
          <div className="flex items-center justify-end gap-3">
            {salvo && <span className="text-xs font-medium text-emerald-600">Dados salvos!</span>}
            <button
              type="submit"
              disabled={salvando}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {salvando ? 'Salvando...' : 'Salvar dados'}
            </button>
          </div>
        </>
      )}
    </form>
  );
}
