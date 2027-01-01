import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { toSignal } from '@angular/core/rxjs-interop';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { CaixaService } from '../../core/api/caixa.service';
import { centavos } from '../../core/util/dinheiro';
import { mensagemDeErro } from '../../core/util/erro';
import { mostrarPendencias } from '../../core/util/pendencias';
import { MascaraDinheiro } from '../../core/util/mascara-dinheiro';

export type AcaoDoCaixa = 'ABRIR' | 'SANGRIA' | 'SUPRIMENTO' | 'FECHAR';

const TEXTOS: Record<AcaoDoCaixa, { titulo: string; valor: string; texto: string | null; botao: string }> = {
  ABRIR: { titulo: 'Abrir caixa', valor: 'Troco na gaveta', texto: null, botao: 'Abrir' },
  SANGRIA: { titulo: 'Retirar dinheiro', valor: 'Quanto saiu', texto: 'Motivo', botao: 'Retirar' },
  SUPRIMENTO: { titulo: 'Reforçar troco', valor: 'Quanto entrou', texto: 'Motivo', botao: 'Reforçar' },
  FECHAR: { titulo: 'Fechar caixa', valor: 'Quanto tem na gaveta', texto: 'Observações', botao: 'Fechar caixa' },
};

/** As quatro acoes do caixa sao um valor e um texto: mudam so os rotulos e a chamada. */
@Component({
  selector: 'app-caixa-form',
  imports: [
    CurrencyPipe, ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule,
    MascaraDinheiro,
  ],
  template: `
    <h2 mat-dialog-title>{{ textos.titulo }}</h2>

    <mat-dialog-content>
      <form [formGroup]="formulario" class="formulario" (ngSubmit)="salvar()">
        @if (dados.acao === 'FECHAR') {
          <p class="aviso-do-formulario">
            Conte o dinheiro antes de comparar. Pelo sistema, deve ter
            <strong>{{ dados.esperado | currency: 'BRL' }}</strong>.
          </p>
        }

        <mat-form-field appearance="outline" floatLabel="always">
          <mat-label>{{ textos.valor }}</mat-label>
          <span matTextPrefix>R$&nbsp;</span>
          <input matInput appDinheiro formControlName="valor" />
          <mat-error>Informe o valor</mat-error>
        </mat-form-field>

        @if (textos.texto) {
          <mat-form-field appearance="outline">
            <mat-label>{{ textos.texto }}</mat-label>
            <input matInput formControlName="texto" />
            <mat-error>Informe o motivo</mat-error>
          </mat-form-field>
        }

        @if (diferenca(); as d) {
          <p class="aviso-do-formulario">
            {{ d > 0 ? 'Sobrando' : 'Faltando' }}
            <strong>{{ (d > 0 ? d : -d) | currency: 'BRL' }}</strong>.
          </p>
        }
      </form>
    </mat-dialog-content>

    @if (erro()) {
      <p class="erro-do-formulario" role="alert">{{ erro() }}</p>
    }

    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close [disabled]="salvando()">Cancelar</button>
      <button mat-flat-button (click)="salvar()" [disabled]="salvando()">{{ textos.botao }}</button>
    </mat-dialog-actions>
  `,
})
export class CaixaForm {

  private readonly service = inject(CaixaService);
  private readonly dialog = inject(MatDialogRef<CaixaForm>);

  protected readonly dados = inject<{ acao: AcaoDoCaixa; esperado: number }>(MAT_DIALOG_DATA);
  protected readonly textos = TEXTOS[this.dados.acao];
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);

  private readonly ehMovimento = this.dados.acao === 'SANGRIA' || this.dados.acao === 'SUPRIMENTO';

  protected readonly formulario = inject(FormBuilder).nonNullable.group({
    valor: [null as number | null, [Validators.required, Validators.min(this.ehMovimento ? 0.01 : 0)]],
    texto: ['', this.ehMovimento ? [Validators.required] : []],
  });

  private readonly valor = toSignal(this.formulario.controls.valor.valueChanges, { initialValue: null });

  /** Zero (bateu) e nulo (nao digitou) nao mostram nada. */
  protected readonly diferenca = computed(() => {
    const valor = this.valor();
    return this.dados.acao !== 'FECHAR' || valor === null ? null : centavos(valor - this.dados.esperado);
  });

  protected salvar(): void {
    if (this.formulario.invalid || this.salvando()) {
      mostrarPendencias(this.formulario);
      return;
    }

    this.salvando.set(true);
    this.erro.set(null);

    const { valor, texto } = this.formulario.getRawValue();
    this.chamada(Number(valor), texto.trim()).subscribe({
      next: (caixa) => this.dialog.close(caixa),
      error: (falha: HttpErrorResponse) => {
        this.salvando.set(false);
        this.erro.set(mensagemDeErro(falha, 'Não consegui salvar.'));
      },
    });
  }

  private chamada(valor: number, texto: string) {
    switch (this.dados.acao) {
      case 'ABRIR': return this.service.abrir(valor);
      case 'FECHAR': return this.service.fechar(valor, texto || null);
      default: return this.service.movimentar(this.dados.acao, valor, texto);
    }
  }
}
