import { Injectable, Provider } from '@angular/core';
import {
  DateAdapter, MAT_DATE_FORMATS, MAT_NATIVE_DATE_FORMATS, NativeDateAdapter,
} from '@angular/material/core';

/**
 * O adaptador nativo usa Date.parse, que le data digitada no padrao americano: 05/02
 * virava 2 de maio, sem erro nenhum. Aqui o dia vem sempre primeiro.
 */
@Injectable()
export class DataBrasileiraAdapter extends NativeDateAdapter {

  override parse(valor: unknown): Date | null {
    if (typeof valor !== 'string') {
      return super.parse(valor);
    }
    const texto = valor.trim();
    if (!texto) {
      return null;
    }

    // 05/02/2027, 5/2/27, 05-02-2027, 05/02 (ano corrente) ou 05022027.
    const partes = /^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{4}|\d{2}))?$/.exec(texto)
      ?? /^(\d{2})(\d{2})(\d{4})$/.exec(texto);
    if (!partes) {
      return this.invalid();
    }

    const dia = Number(partes[1]);
    const mes = Number(partes[2]) - 1;
    let ano = partes[3] ? Number(partes[3]) : new Date().getFullYear();
    if (partes[3]?.length === 2) {
      ano += 2000;
      // Aniversario digitado como 10/05/85 e de 1985, nao de 2085.
      if (ano > new Date().getFullYear() + 20) {
        ano -= 100;
      }
    }

    // 31/02 "rola" para marco no Date; comparar de volta e o que acusa a data que nao existe.
    const data = new Date(ano, mes, dia);
    return data.getMonth() === mes && data.getDate() === dia ? data : this.invalid();
  }
}

/** Troca do provideNativeDateAdapter() do Material em toda tela com campo de data. */
export function provideDataBrasileira(): Provider[] {
  return [
    { provide: DateAdapter, useClass: DataBrasileiraAdapter },
    { provide: MAT_DATE_FORMATS, useValue: MAT_NATIVE_DATE_FORMATS },
  ];
}
