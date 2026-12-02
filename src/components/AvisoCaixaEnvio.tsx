'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { ApiError, type CaixaEnvio, type CaixaEnvioResponse } from '@/types/api';

type Estado =
  | { tipo: 'carregando' }
  | { tipo: 'sem_caixa' }
  | { tipo: 'modo_dev' }
  | { tipo: 'caixa'; caixa: CaixaEnvio }
  | { tipo: 'erro' };

/**
 * Sem caixa verificada, aprovar o envio só marca os e-mails como aprovados e
 * nada vai para a fila (ADR 0018). Avisa antes de o usuário aprovar. Com a API
 * em modo de desenvolvimento (ADR 0029) o envio vai ao Mailpit e não há aviso.
 */
export function AvisoCaixaEnvio() {
  const [estado, setEstado] = useState<Estado>({ tipo: 'carregando' });

  useEffect(() => {
    let ativo = true;
    apiFetch<CaixaEnvioResponse>('/perfil/caixa-de-envio')
      .then((res) => {
        if (!ativo) return;
        if (res.meta?.modo_dev) setEstado({ tipo: 'modo_dev' });
        else if (res.data) setEstado({ tipo: 'caixa', caixa: res.data });
      })
      .catch((err) => {
        if (!ativo) return;
        setEstado(err instanceof ApiError && err.status === 404 ? { tipo: 'sem_caixa' } : { tipo: 'erro' });
      });
    return () => {
      ativo = false;
    };
  }, []);

  if (estado.tipo === 'carregando' || estado.tipo === 'erro' || estado.tipo === 'modo_dev') return null;
  if (estado.tipo === 'caixa' && estado.caixa.status === 'verificada') return null;

  const mensagem =
    estado.tipo === 'sem_caixa'
      ? 'Você ainda não configurou a caixa de envio.'
      : estado.caixa.status === 'pendente'
        ? 'A caixa de envio ainda está sendo verificada.'
        : 'A verificação da caixa de envio falhou.';

  return (
    <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-800">
      <p>
        <strong>{mensagem}</strong> Sem caixa verificada, os e-mails aprovados ficam aguardando e não
        são enviados.
      </p>
      <Link
        href="/configuracoes/caixa-de-envio"
        className="mt-2 inline-block font-medium text-amber-900 underline hover:no-underline"
      >
        Configurar caixa de envio
      </Link>
    </div>
  );
}
