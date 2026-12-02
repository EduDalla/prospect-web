// Mesmo padrão da API (ADR 0031 e 0033): variáveis entre chaves ligadas por |,
// com um texto opcional no fim. Grupos: 1, as variáveis;
// 2, o | sem substituto válido.
const PADRAO_SEQUENCIA =
  /(\{[^{}\r\n]*\}(?:\|\{[^{}\r\n]*\})*)(?:\|(?:"(?!\s*")[^"{}\r\n]+"|[\p{L}\p{M}\p{N}_\-]+))?(\|[^\s{}]*)?/gu;

export interface ParteTexto {
  texto: string;
  tipo: 'texto' | 'valida' | 'invalida';
}

/** Separa o texto em trechos comuns e sequências válidas ou inválidas. */
export function separarVariaveis(texto: string, validas: string[]): ParteTexto[] {
  const partes: ParteTexto[] = [];
  let fim = 0;

  for (const achada of texto.matchAll(PADRAO_SEQUENCIA)) {
    if (achada.index > fim) partes.push({ texto: texto.slice(fim, achada.index), tipo: 'texto' });
    const nomes = achada[1].slice(1, -1).split('}|{');
    const valida = achada[2] === undefined && nomes.every((nome) => validas.includes(nome));
    partes.push({ texto: achada[0], tipo: valida ? 'valida' : 'invalida' });
    fim = achada.index + achada[0].length;
  }

  if (fim < texto.length) partes.push({ texto: texto.slice(fim), tipo: 'texto' });
  return partes;
}

/** Devolve as sequências inválidas do texto, sem repetição. */
export function variaveisInvalidas(texto: string, validas: string[]): string[] {
  const invalidas = separarVariaveis(texto, validas).filter((parte) => parte.tipo === 'invalida');
  return [...new Set(invalidas.map((parte) => parte.texto))];
}
