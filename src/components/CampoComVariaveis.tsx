'use client';

import { useId, type Ref } from 'react';
import { separarVariaveis, variaveisInvalidas } from '@/lib/variaveis';

const CLASSE_PARTE = {
  texto: '',
  valida: 'rounded bg-emerald-100 text-emerald-800',
  invalida: 'rounded bg-red-100 text-red-700 underline decoration-wavy decoration-red-500',
};

// O espelho e o campo precisam das mesmas medidas para as marcações alinharem.
const CLASSE_MEDIDA =
  'px-3 py-2 text-sm leading-6 font-sans whitespace-pre-wrap [overflow-wrap:anywhere] border tracking-normal';

/**
 * Campo de texto que marca em verde as variáveis válidas e em vermelho as
 * inválidas (ADR 0031). O texto visível é o do espelho; o campo fica por cima,
 * com o texto transparente, e cresce com o conteúdo.
 */
export function CampoComVariaveis({
  label,
  valor,
  onChange,
  variaveis,
  linhas = 1,
  maximo,
  desabilitado = false,
  erro,
  campoRef,
}: {
  label: string;
  valor: string;
  onChange: (valor: string) => void;
  variaveis: string[];
  linhas?: number;
  maximo?: number;
  desabilitado?: boolean;
  erro?: string;
  campoRef?: Ref<HTMLTextAreaElement>;
}) {
  const id = useId();
  const invalidas = variaveisInvalidas(valor, variaveis);
  const mensagem =
    invalidas.length > 0
      ? `${invalidas.length > 1 ? 'Variáveis inválidas' : 'Variável inválida'}: ${invalidas.join(', ')}`
      : erro;
  const umaLinha = linhas === 1;

  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-slate-700 mb-1">
        {label}
      </label>
      <div className={`relative rounded-lg ${desabilitado ? 'bg-slate-50' : 'bg-white'}`}>
        <div
          aria-hidden="true"
          className={`${CLASSE_MEDIDA} border-transparent text-slate-900`}
          style={{ minHeight: `calc(${linhas} * 1.5rem + 1rem + 2px)` }}
        >
          {separarVariaveis(valor, variaveis).map((parte, indice) => (
            <span key={indice} className={CLASSE_PARTE[parte.tipo]}>
              {parte.texto}
            </span>
          ))}
          {/* Mantém a altura da última linha quando o texto termina em quebra. */}
          {'​'}
        </div>
        <textarea
          id={id}
          ref={campoRef}
          rows={1}
          value={valor}
          maxLength={maximo}
          disabled={desabilitado}
          aria-invalid={Boolean(mensagem)}
          aria-describedby={mensagem ? `${id}-erro` : undefined}
          onKeyDown={(e) => {
            if (umaLinha && e.key === 'Enter') e.preventDefault();
          }}
          onChange={(e) => onChange(umaLinha ? e.target.value.replace(/[\r\n]+/g, ' ') : e.target.value)}
          className={`${CLASSE_MEDIDA} absolute inset-0 h-full w-full resize-none overflow-hidden rounded-lg bg-transparent text-transparent caret-slate-900 focus:outline-none focus:ring-2 ${
            mensagem
              ? 'border-red-400 focus:ring-red-500/20'
              : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/20'
          }`}
        />
      </div>
      {mensagem && (
        <p id={`${id}-erro`} role="alert" className="mt-1 text-xs text-red-600">
          {mensagem}
        </p>
      )}
    </div>
  );
}
