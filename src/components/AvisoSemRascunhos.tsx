'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import type { DataResponse, ModeloEmail, TipoModelo } from '@/types/api';

/**
 * Explica por que a busca não tem rascunhos: falta o modelo ou não há empresa
 * selecionada e apta (ADR 0031).
 */
export function AvisoSemRascunhos({ tipo }: { tipo: TipoModelo }) {
  const [semModelo, setSemModelo] = useState<boolean | null>(null);

  useEffect(() => {
    let ativo = true;
    apiFetch<DataResponse<ModeloEmail[]>>('/perfil/modelos-email')
      .then((res) => {
        if (ativo) setSemModelo(!res.data.find((modelo) => modelo.tipo === tipo)?.corpo);
      })
      .catch(() => {
        // Sem a resposta, mostra só o texto geral.
      });
    return () => {
      ativo = false;
    };
  }, [tipo]);

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
      <p>Nenhum rascunho de e-mail disponível para esta busca.</p>
      {semModelo === true && (
        <p className="mt-2">
          O modelo de e-mail ainda não foi preenchido.{' '}
          <Link href="/configuracoes/modelos-de-email" className="font-medium text-indigo-600 hover:underline">
            Configurar modelo
          </Link>
        </p>
      )}
      {semModelo === false && (
        <p className="mt-2">
          Nenhuma empresa selecionada está apta a receber e-mail. Volte para a revisão e complete os contatos.
        </p>
      )}
    </div>
  );
}
