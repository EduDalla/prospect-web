const PREFIXO = 'prompt_busca_';

/**
 * A API devolve o prompt só na criação da busca pelo admin (ADR 0028).
 * Guarda na sessão da aba para a tela da busca mostrá-lo.
 */
export function guardarPromptBusca(id: number | string, prompt: string): void {
  try {
    sessionStorage.setItem(`${PREFIXO}${id}`, prompt);
  } catch {
    // Armazenamento indisponível: o admin ainda pode gerar o prompt de novo criando outra busca.
  }
}

export function lerPromptBusca(id: number | string): string | null {
  try {
    return sessionStorage.getItem(`${PREFIXO}${id}`);
  } catch {
    return null;
  }
}

export function removerPromptBusca(id: number | string): void {
  try {
    sessionStorage.removeItem(`${PREFIXO}${id}`);
  } catch {
    // ignora
  }
}
