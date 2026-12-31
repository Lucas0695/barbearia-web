/**
 * Exportacao de relatorio para CSV.
 *
 * Duas escolhas feitas para o arquivo abrir certo no Excel em portugues, que e onde ele
 * vai parar (contador, planilha do dono):
 *
 * - separador ";" e decimal com virgula. Com "," de separador e "." de decimal, o Excel
 *   pt-BR joga a linha inteira numa celula so;
 * - BOM no comeco. Sem ele, "Servico" e "R$" viram caracteres estranhos.
 */

/** Numero no formato brasileiro, para a celula vir como numero e nao como texto. */
export function numeroParaCsv(valor: number | null | undefined, casas = 2): string {
  if (valor === null || valor === undefined) {
    return '';
  }
  return Number(valor).toFixed(casas).replace('.', ',');
}

/** "2026-09-13T14:30:00" -> "13/09/2026 14:30". Sem criar Date, para nao arrastar fuso. */
export function dataHoraParaCsv(dataHora: string | null | undefined): string {
  if (!dataHora) {
    return '';
  }
  const [data, hora] = dataHora.split('T');
  const [ano, mes, dia] = data.split('-');
  return `${dia}/${mes}/${ano}` + (hora ? ' ' + hora.slice(0, 5) : '');
}

/** "2026-09-13" -> "13/09/2026". */
export function dataParaCsv(data: string | null | undefined): string {
  if (!data) {
    return '';
  }
  const [ano, mes, dia] = data.split('-');
  return `${dia}/${mes}/${ano}`;
}

function escapar(valor: string | number | null | undefined): string {
  const texto = valor === null || valor === undefined ? '' : String(valor);
  // Aspas duplas dobradas e o escape do proprio CSV; sem isso um nome com ";" quebra a linha.
  return /[";\n]/.test(texto) ? '"' + texto.replace(/"/g, '""') + '"' : texto;
}

/**
 * Monta o CSV e dispara o download. `blocos` permite varias tabelas no mesmo arquivo
 * (a lista de vendas e as quebras por dia, por forma de pagamento...), separadas por uma
 * linha em branco - e assim que um relatorio de verdade chega na planilha.
 */
export function baixarCsv(
  nomeDoArquivo: string,
  blocos: { titulo?: string; cabecalho: string[]; linhas: (string | number | null)[][] }[],
): void {
  const partes: string[] = [];

  for (const bloco of blocos) {
    if (bloco.titulo) {
      partes.push(escapar(bloco.titulo));
    }
    partes.push(bloco.cabecalho.map(escapar).join(';'));
    for (const linha of bloco.linhas) {
      partes.push(linha.map(escapar).join(';'));
    }
    partes.push('');
  }

  const conteudo = '﻿' + partes.join('\r\n');
  const arquivo = new Blob([conteudo], { type: 'text/csv;charset=utf-8;' });

  const link = document.createElement('a');
  link.href = URL.createObjectURL(arquivo);
  link.download = nomeDoArquivo;
  link.click();
  URL.revokeObjectURL(link.href);
}
