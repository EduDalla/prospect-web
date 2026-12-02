'use client';

import { useRef, useState } from 'react';
import { CampoComVariaveis } from '@/components/CampoComVariaveis';
import { apiFetch } from '@/lib/api';
import { variaveisInvalidas } from '@/lib/variaveis';
import { ApiError, type DataResponse, type ModeloEmail } from '@/types/api';

const TITULO = {
  padrao: 'Empresas sem site',
  com_achados: 'Empresas com site (com achados)',
};

/** Edição de um modelo de e-mail, com as variáveis marcadas (ADR 0031). */
export function FormModeloEmail({ inicial }: { inicial: ModeloEmail }) {
  const [assunto, setAssunto] = useState(inicial.assunto);
  const [corpo, setCorpo] = useState(inicial.corpo);
  const [salvando, setSalvando] = useState(false);
  const [salvo, setSalvo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [erros, setErros] = useState<Record<string, string[]>>({});
  const corpoRef = useRef<HTMLTextAreaElement>(null);

  const nomes = inicial.variaveis.map((variavel) => variavel.nome);
  const invalido =
    !assunto.trim() ||
    !corpo.trim() ||
    variaveisInvalidas(assunto, nomes).length > 0 ||
    variaveisInvalidas(corpo, nomes).length > 0;

  function inserir(nome: string) {
    const campo = corpoRef.current;
    const inicio = campo?.selectionStart ?? corpo.length;
    const fim = campo?.selectionEnd ?? corpo.length;
    setCorpo(`${corpo.slice(0, inicio)}{${nome}}${corpo.slice(fim)}`);
    setSalvo(false);
    const posicao = inicio + nome.length + 2;
    requestAnimationFrame(() => {
      campo?.focus();
      campo?.setSelectionRange(posicao, posicao);
    });
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    setSalvo(false);
    setErro(null);
    setErros({});
    try {
      const atual = await apiFetch<DataResponse<ModeloEmail[]>>('/perfil/modelos-email');
      const afetados = atual.data.find((modelo) => modelo.tipo === inicial.tipo)?.rascunhos_afetados ?? 0;
      if (
        afetados > 0 &&
        !window.confirm(
          `Rascunhos que podem ser refeitos: ${afetados}. Se o modelo mudou, as edições manuais deles serão perdidas. Continuar?`,
        )
      ) {
        return;
      }
      const res = await apiFetch<DataResponse<ModeloEmail>>(`/perfil/modelos-email/${inicial.tipo}`, {
        method: 'PUT',
        body: JSON.stringify({ assunto, corpo }),
      });
      setAssunto(res.data.assunto);
      setCorpo(res.data.corpo);
      setSalvo(true);
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : 'Não foi possível salvar o modelo.');
      if (err instanceof ApiError) setErros(err.errors ?? {});
    } finally {
      setSalvando(false);
    }
  }

  return (
    <form onSubmit={salvar} noValidate className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
      <h2 className="text-base font-semibold text-slate-900">{TITULO[inicial.tipo]}</h2>
      {erro && (
        <div role="alert" className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {erro}
        </div>
      )}
      <CampoComVariaveis
        label="Assunto"
        valor={assunto}
        maximo={inicial.assunto_max}
        variaveis={nomes}
        erro={erros.assunto?.[0]}
        onChange={(valor) => {
          setAssunto(valor);
          setSalvo(false);
        }}
      />
      <CampoComVariaveis
        label="Corpo do e-mail"
        valor={corpo}
        linhas={8}
        maximo={inicial.corpo_max}
        variaveis={nomes}
        erro={erros.corpo?.[0]}
        campoRef={corpoRef}
        onChange={(valor) => {
          setCorpo(valor);
          setSalvo(false);
        }}
      />
      <div>
        <p className="text-xs text-slate-500 mb-1.5">Clique para inserir no corpo:</p>
        <div className="flex flex-wrap gap-1.5">
          {nomes.map((nome) => (
            <button
              key={nome}
              type="button"
              onClick={() => inserir(nome)}
              className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 font-mono text-xs text-emerald-800 hover:bg-emerald-100 cursor-pointer"
            >
              {`{${nome}}`}
            </button>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-end gap-3">
        {salvo && <span className="text-xs font-medium text-emerald-600">Modelo salvo!</span>}
        <button
          type="submit"
          disabled={salvando || invalido}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
        >
          {salvando ? 'Salvando...' : 'Salvar modelo'}
        </button>
      </div>
    </form>
  );
}
