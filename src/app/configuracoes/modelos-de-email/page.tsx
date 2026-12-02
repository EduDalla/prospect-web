'use client';

import { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { FormModeloEmail } from '@/components/FormModeloEmail';
import { FormRemetente } from '@/components/FormRemetente';
import { apiFetch } from '@/lib/api';
import { ApiError, type DataResponse, type ModeloEmail } from '@/types/api';

function ListaModelos() {
  const [modelos, setModelos] = useState<ModeloEmail[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;
    apiFetch<DataResponse<ModeloEmail[]>>('/perfil/modelos-email')
      .then((res) => {
        if (!ativo) return;
        setModelos(res.data);
        setErro(null);
      })
      .catch((err) => {
        if (ativo) setErro(err instanceof ApiError ? err.message : 'Não foi possível carregar os modelos.');
      });
    return () => {
      ativo = false;
    };
  }, [tentativa]);

  if (erro) {
    return (
      <div role="alert" className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
        {erro}{' '}
        <button type="button" onClick={() => setTentativa((n) => n + 1)} className="underline cursor-pointer">
          Tentar de novo
        </button>
      </div>
    );
  }
  if (!modelos) return <p className="text-sm text-slate-500">Carregando modelos...</p>;

  return modelos.map((modelo) => <FormModeloEmail key={modelo.tipo} inicial={modelo} />);
}

export default function ModelosDeEmailPage() {
  return (
    <AppShell>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-slate-900">Modelos de e-mail</h1>
        <p className="text-sm text-slate-500 mt-1 max-w-2xl">
          Os dados entre chaves são trocados em cada e-mail.{' '}
          <span className="rounded bg-emerald-100 px-1 text-emerald-800">Verde</span> é válido e{' '}
          <span className="rounded bg-red-100 px-1 text-red-700">vermelho</span> é inválido.
        </p>
        <p className="text-sm text-slate-500 mt-2 max-w-2xl">
          Para quando faltar o dado, escreva o substituto depois de <code>|</code>, sem espaços:{' '}
          <code>{'{instagram}|google'}</code>, <code>{'{instagram}|{bairro}'}</code> ou{' '}
          <code>{'{instagram}|"uma busca no Google"'}</code> (aspas para mais de uma palavra).
        </p>
      </div>
      <div className="space-y-6">
        <FormRemetente />
        <ListaModelos />
      </div>
    </AppShell>
  );
}
