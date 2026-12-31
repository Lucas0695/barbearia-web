import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { Observable, filter, map } from 'rxjs';

export interface Confirmacao {
  titulo: string;
  texto: string;
  botao: string;
}

/** Pergunta antes de algo que nao se desfaz com um clique. */
@Component({
  selector: 'app-confirmacao',
  imports: [MatDialogModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>{{ dados.titulo }}</h2>
    <mat-dialog-content>{{ dados.texto }}</mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Voltar</button>
      <button mat-flat-button [mat-dialog-close]="true">{{ dados.botao }}</button>
    </mat-dialog-actions>
  `,
})
export class ConfirmacaoDialogo {
  protected readonly dados = inject<Confirmacao>(MAT_DIALOG_DATA);
}

/** So emite quando a pessoa confirma. */
export function confirmar(dialog: MatDialog, dados: Confirmacao): Observable<void> {
  return dialog.open(ConfirmacaoDialogo, { data: dados, maxWidth: '30rem' })
    .afterClosed()
    .pipe(filter((sim) => sim === true), map(() => undefined));
}
