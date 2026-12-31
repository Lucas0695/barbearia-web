/**
 * O backend guarda telefone so com digitos (formato que a API de WhatsApp espera).
 * A mascara e so exibicao - por isso mora aqui, fora dos componentes, e nao no DTO.
 */
export function formatarTelefone(telefone: string | null): string {
  if (!telefone) {
    return '-';
  }
  if (telefone.length === 11) {
    return '(' + telefone.slice(0, 2) + ') ' + telefone.slice(2, 7) + '-' + telefone.slice(7);
  }
  if (telefone.length === 10) {
    return '(' + telefone.slice(0, 2) + ') ' + telefone.slice(2, 6) + '-' + telefone.slice(6);
  }
  // Numero fora do padrao brasileiro (ex: com codigo de pais): mostra como veio.
  return telefone;
}

/** Abre a conversa no WhatsApp de quem clicou, com o texto pronto. Nao depende de API contratada. */
export function linkDoWhatsapp(telefone: string, mensagem: string): string {
  const numero = telefone.length <= 11 ? '55' + telefone : telefone;
  return 'https://wa.me/' + numero + '?text=' + encodeURIComponent(mensagem);
}
