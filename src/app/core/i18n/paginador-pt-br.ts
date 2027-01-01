import { MatPaginatorIntl } from '@angular/material/paginator';

/** Traduz o paginador do Material, que vem em ingles por padrao. */
export function paginadorEmPortugues(): MatPaginatorIntl {
  const intl = new MatPaginatorIntl();

  intl.itemsPerPageLabel = 'Itens por página:';
  intl.nextPageLabel = 'Próxima página';
  intl.previousPageLabel = 'Página anterior';
  intl.firstPageLabel = 'Primeira página';
  intl.lastPageLabel = 'Última página';

  intl.getRangeLabel = (pagina: number, tamanho: number, total: number) => {
    if (total === 0) {
      return '0 de 0';
    }
    const inicio = pagina * tamanho + 1;
    const fim = Math.min(inicio + tamanho - 1, total);
    return inicio + ' - ' + fim + ' de ' + total;
  };

  return intl;
}
