import { Component, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { provideDataBrasileira } from '../../core/i18n/data-pt-br';

import { paraDataIso } from '../../core/util/data';

/** Datas em yyyy-MM-dd, prontas para a API. */
export interface Periodo {
  de: string;
  ate: string;
}

/** O periodo com que todo relatorio abre. O filtro abaixo comeca no mesmo. */
export function mesCorrente(): Periodo {
  const { de, ate } = mes(0);
  return { de: paraDataIso(de), ate: paraDataIso(ate) };
}

/** Primeiro e ultimo dia do mes; deslocamento -1 = mes passado. */
function mes(deslocamento: number): { de: Date; ate: Date } {
  const hoje = new Date();
  return {
    de: new Date(hoje.getFullYear(), hoje.getMonth() + deslocamento, 1),
    ate: new Date(hoje.getFullYear(), hoje.getMonth() + deslocamento + 1, 0),
  };
}

/** De / ate com os atalhos de mes, igual nos relatorios financeiro, clientes, agenda e comissoes. */
@Component({
  selector: 'app-filtro-de-periodo',
  providers: [provideDataBrasileira()],
  imports: [MatButtonModule, MatDatepickerModule, MatFormFieldModule, MatInputModule],
  template: `
    <mat-form-field appearance="outline" class="campo-de-data" subscriptSizing="dynamic">
      <mat-label>De</mat-label>
      <input matInput [matDatepicker]="seletorDe" [value]="de()" (dateChange)="escolher($event.value, ate())" />
      <mat-datepicker-toggle matIconSuffix [for]="seletorDe" />
      <mat-datepicker #seletorDe />
    </mat-form-field>

    <mat-form-field appearance="outline" class="campo-de-data" subscriptSizing="dynamic">
      <mat-label>Ate</mat-label>
      <input matInput [matDatepicker]="seletorAte" [value]="ate()" (dateChange)="escolher(de(), $event.value)" />
      <mat-datepicker-toggle matIconSuffix [for]="seletorAte" />
      <mat-datepicker #seletorAte />
    </mat-form-field>

    <button mat-button (click)="irPara(0)">Este mes</button>
    <button mat-button (click)="irPara(-1)">Mes passado</button>
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.75rem;
    }

    .campo-de-data {
      width: 9.5rem;
    }
  `,
})
export class FiltroDePeriodo {

  readonly mudou = output<Periodo>();

  protected readonly de = signal(mes(0).de);
  protected readonly ate = signal(mes(0).ate);

  protected escolher(de: Date | null, ate: Date | null): void {
    // Data apagada ou digitada errada chega nula: espera uma valida em vez de consultar.
    if (de && ate) {
      this.de.set(de);
      this.ate.set(ate);
      this.mudou.emit({ de: paraDataIso(de), ate: paraDataIso(ate) });
    }
  }

  protected irPara(deslocamento: number): void {
    const { de, ate } = mes(deslocamento);
    this.escolher(de, ate);
  }
}
