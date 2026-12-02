'use client';

import { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { STATUS_CAIXA_META, formatDateTimeBr } from '@/lib/formatters';
import {
  ApiError,
  type CaixaEnvio,
  type CaixaEnvioResponse,
  type Criptografia,
  type DataResponse,
  type SalvarCaixaEnvioPayload,
} from '@/types/api';

// ADR 0018: ssl (TLS direto) na 465, tls (STARTTLS) na 587; IMAP só na 993.
const PORTA_SMTP_POR_CRIPTOGRAFIA: Record<Criptografia, number> = { ssl: 465, tls: 587 };
const PORTA_IMAP = 993;
const INTERVALO_VERIFICACAO_MS = 3000;

interface Formulario {
  email_remetente: string;
  nome_remetente: string;
  smtp_host: string;
  imap_host: string;
  criptografia: Criptografia;
  usuario: string;
  senha: string;
}

const FORMULARIO_VAZIO: Formulario = {
  email_remetente: '',
  nome_remetente: '',
  smtp_host: '',
  imap_host: '',
  criptografia: 'tls',
  usuario: '',
  senha: '',
};

function formularioDaCaixa(caixa: CaixaEnvio): Formulario {
  return {
    email_remetente: caixa.email_remetente,
    nome_remetente: caixa.nome_remetente ?? '',
    smtp_host: caixa.smtp_host,
    imap_host: caixa.imap_host,
    criptografia: caixa.criptografia,
    usuario: caixa.usuario,
    senha: '',
  };
}

const inputClass =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20';

function Campo({
  label,
  erro,
  dica,
  children,
}: {
  label: string;
  erro?: string[];
  dica?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-slate-700 mb-1">{label}</span>
      {children}
      {dica && !erro && <span className="block text-xs text-slate-500 mt-1">{dica}</span>}
      {erro && <span className="block text-xs text-red-600 mt-1">{erro[0]}</span>}
    </label>
  );
}

export default function CaixaDeEnvioPage() {
  const [caixa, setCaixa] = useState<CaixaEnvio | null>(null);
  const [form, setForm] = useState<Formulario>(FORMULARIO_VAZIO);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [errosCampos, setErrosCampos] = useState<Record<string, string[]>>({});

  const buscarCaixa = useCallback(async (): Promise<CaixaEnvio | null> => {
    try {
      const res = await apiFetch<CaixaEnvioResponse>('/perfil/caixa-de-envio');
      return res.data;
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) return null;
      throw err;
    }
  }, []);

  useEffect(() => {
    let ativo = true;
    buscarCaixa()
      .then((dados) => {
        if (!ativo) return;
        setCaixa(dados);
        if (dados) setForm(formularioDaCaixa(dados));
      })
      .catch((err) => {
        if (ativo) {
          setErro(err instanceof ApiError ? err.message : 'Não foi possível carregar a caixa de envio.');
        }
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, [buscarCaixa]);

  // O teste de login roda num job: acompanha até sair de pendente.
  const pendente = caixa?.status === 'pendente';
  useEffect(() => {
    if (!pendente) return;
    const timer = setInterval(() => {
      buscarCaixa()
        .then((dados) => {
          if (dados) setCaixa(dados);
        })
        .catch(() => {
          // Mantém o último estado; tenta de novo no próximo ciclo.
        });
    }, INTERVALO_VERIFICACAO_MS);
    return () => clearInterval(timer);
  }, [pendente, buscarCaixa]);

  function atualizar<K extends keyof Formulario>(campo: K, valor: Formulario[K]) {
    setForm((atual) => ({ ...atual, [campo]: valor }));
  }

  async function handleSalvar(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    setErro(null);
    setErrosCampos({});

    const payload: SalvarCaixaEnvioPayload = {
      email_remetente: form.email_remetente.trim(),
      nome_remetente: form.nome_remetente.trim() || null,
      smtp_host: form.smtp_host.trim(),
      smtp_porta: PORTA_SMTP_POR_CRIPTOGRAFIA[form.criptografia],
      imap_host: form.imap_host.trim(),
      imap_porta: PORTA_IMAP,
      criptografia: form.criptografia,
      usuario: form.usuario.trim(),
    };
    if (form.senha !== '') payload.senha = form.senha;

    try {
      const res = await apiFetch<DataResponse<CaixaEnvio>>('/perfil/caixa-de-envio', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setCaixa(res.data);
      setForm(formularioDaCaixa(res.data));
    } catch (err) {
      if (err instanceof ApiError) {
        setErro(err.message);
        setErrosCampos(err.errors ?? {});
      } else {
        setErro('Não foi possível salvar a caixa de envio.');
      }
    } finally {
      setSalvando(false);
    }
  }

  const statusMeta = caixa ? STATUS_CAIXA_META[caixa.status] : null;

  return (
    <AppShell>
      <div className="mb-6 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Caixa de envio</h1>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl">
            Os e-mails da prospecção saem da sua própria caixa, por SMTP, e as respostas são lidas por
            IMAP. Ao salvar, testamos o login; só uma caixa verificada envia e-mails.
          </p>
        </div>
        {statusMeta && (
          <span
            className={`self-start inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${statusMeta.badgeClass}`}
          >
            {pendente && (
              <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
            )}
            {statusMeta.label}
          </span>
        )}
      </div>

      {carregando ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Carregando caixa de envio...
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <form
            onSubmit={handleSalvar}
            className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-6"
            noValidate
          >
            {erro && (
              <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
                {erro}
              </div>
            )}

            <fieldset className="space-y-4">
              <legend className="text-sm font-semibold text-slate-900 mb-2">Remetente</legend>
              <div className="grid gap-4 sm:grid-cols-2">
                <Campo label="E-mail do remetente" erro={errosCampos.email_remetente}>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={form.email_remetente}
                    onChange={(e) => atualizar('email_remetente', e.target.value)}
                    className={inputClass}
                  />
                </Campo>
                <Campo label="Nome do remetente (opcional)" erro={errosCampos.nome_remetente}>
                  <input
                    type="text"
                    maxLength={100}
                    value={form.nome_remetente}
                    onChange={(e) => atualizar('nome_remetente', e.target.value)}
                    className={inputClass}
                  />
                </Campo>
              </div>
            </fieldset>

            <fieldset className="space-y-4">
              <legend className="text-sm font-semibold text-slate-900 mb-2">Servidores</legend>
              <div className="grid gap-4 sm:grid-cols-2">
                <Campo
                  label="Servidor SMTP"
                  erro={errosCampos.smtp_host ?? errosCampos.smtp_porta}
                  dica="Ex.: smtp.seudominio.com.br"
                >
                  <input
                    type="text"
                    required
                    value={form.smtp_host}
                    onChange={(e) => atualizar('smtp_host', e.target.value)}
                    className={inputClass}
                  />
                </Campo>
                <Campo
                  label="Segurança do SMTP"
                  erro={errosCampos.criptografia}
                  dica={`Porta ${PORTA_SMTP_POR_CRIPTOGRAFIA[form.criptografia]}`}
                >
                  <select
                    value={form.criptografia}
                    onChange={(e) => atualizar('criptografia', e.target.value as Criptografia)}
                    className={`${inputClass} bg-white`}
                  >
                    <option value="tls">STARTTLS (porta 587)</option>
                    <option value="ssl">SSL/TLS (porta 465)</option>
                  </select>
                </Campo>
                <Campo
                  label="Servidor IMAP"
                  erro={errosCampos.imap_host ?? errosCampos.imap_porta}
                  dica={`SSL/TLS na porta ${PORTA_IMAP}`}
                >
                  <input
                    type="text"
                    required
                    value={form.imap_host}
                    onChange={(e) => atualizar('imap_host', e.target.value)}
                    className={inputClass}
                  />
                </Campo>
              </div>
            </fieldset>

            <fieldset className="space-y-4">
              <legend className="text-sm font-semibold text-slate-900 mb-2">Login</legend>
              <div className="grid gap-4 sm:grid-cols-2">
                <Campo label="Usuário" erro={errosCampos.usuario}>
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={form.usuario}
                    onChange={(e) => atualizar('usuario', e.target.value)}
                    className={inputClass}
                  />
                </Campo>
                <Campo
                  label="Senha"
                  erro={errosCampos.senha}
                  dica={caixa ? 'Deixe em branco para manter a senha atual.' : 'Use uma senha de aplicativo, se o provedor exigir.'}
                >
                  <input
                    type="password"
                    required={!caixa}
                    autoComplete="new-password"
                    value={form.senha}
                    onChange={(e) => atualizar('senha', e.target.value)}
                    className={inputClass}
                  />
                </Campo>
              </div>
            </fieldset>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={salvando}
                className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
              >
                {salvando ? 'Salvando...' : caixa ? 'Salvar e verificar de novo' : 'Salvar e verificar'}
              </button>
            </div>
          </form>

          <aside className="space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm text-sm">
              <h2 className="font-semibold text-slate-900">Verificação</h2>
              {!caixa && <p className="text-slate-500 mt-2">Nenhuma caixa configurada ainda.</p>}
              {caixa?.status === 'pendente' && (
                <p className="text-slate-600 mt-2">
                  Testando o login no SMTP e no IMAP. Isso costuma levar alguns segundos.
                </p>
              )}
              {caixa?.status === 'verificada' && (
                <p className="text-emerald-700 mt-2">
                  Caixa verificada em {formatDateTimeBr(caixa.verificada_em)}.
                </p>
              )}
              {caixa?.status === 'falhou' && (
                <div className="mt-2 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-red-700">
                  {caixa.erro_verificacao}
                </div>
              )}
              {caixa?.atualizado_em && (
                <p className="text-xs text-slate-400 mt-3">
                  Última alteração: {formatDateTimeBr(caixa.atualizado_em)}
                </p>
              )}
            </div>

            {caixa && caixa.avisos_dominio.length > 0 && (
              <div className="bg-amber-50 rounded-xl border border-amber-200 p-5 text-sm text-amber-800">
                <h2 className="font-semibold">Avisos do domínio</h2>
                <ul className="mt-2 space-y-1.5 list-disc pl-4">
                  {caixa.avisos_dominio.map((aviso) => (
                    <li key={aviso}>{aviso}</li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        </div>
      )}
    </AppShell>
  );
}
