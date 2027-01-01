import { Component, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Observable } from 'rxjs';
import { provideDataBrasileira } from '../../core/i18n/data-pt-br';

import { FormaPagamento } from '../../core/models/api.models';
import { QuitarContaRequest } from '../../core/api/conta.service';
import { paraDataIso } from '../../core/util/data';
import { mensagemDeErro } from '../../core/util/erro';
import { mostrarPendencias } from '../../core/util/pendencias';
import { MascaraDinheiro } from '../../core/util/mascara-dinheiro';
import { RotuloPipe } from '../../core/util/rotulo';

/** Serve para conta do financeiro, mensalidade de pacote e comissao: muda so quem grava. */
export interface DadosDaBaixa {
  titulo: string;
  valor: number;
  /** Nulo quando nao ha vencimento (acerto de comissao). */
  vencimento: string | null;
  diasEmAtraso?: number | null;
  /** Comissao se paga pelo valor calculado: ai o campo fica travado. */
  valorFixo?: boolean;
  enviar: (baixa: QuitarContaRequest) => Observable<unknown>;
}

/**
 * Baixa: pagar ou receber.
 *
 * O valor pago vem preenchido com o da conta, mas e editavel - e assim que se
 * registra juros, multa ou desconto sem mexer no valor original.
 */
@Component({
  selector: 'app-quitar-form',
  providers: [provideDataBrasileira()],
  imports: [
    CurrencyPipe, DatePipe, ReactiveFormsModule, MatDialogModule, MatFormFieldModule,
    MatInputModule, MatButtonModule, MatSelectModule, MatDatepickerModule, MatCheckboxModule,
    MascaraDinheiro,
    RotuloPipe,
  ],
  template: `
    <h2 mat-dialog-title>{{ dados.titulo }}</h2>

    <mat-dialog-content>
      <p class="resumo">
        Valor: <strong>{{ dados.valor | currency: 'BRL' }}</strong>
        @if (dados.vencimento) {
          &nbsp;|&nbsp; vence em {{ dados.vencimento | date: 'dd/MM/yyyy' }}
        }
        @if ((dados.diasEmAtraso ?? 0) > 0) {
          <span class="atraso">({{ dados.diasEmAtraso }} dias de atraso)</span>
        }
      </p>

      <form [formGroup]="formulario" class="campos">
        <div class="lado-a-lado">
          <mat-form-field appearance="outline">
            <mat-label>Valor pago</mat-label>
            <span matTextPrefix>R$&nbsp;</span>
            <input matInput appDinheiro formControlName="valorPago"
                   [readonly]="dados.valorFixo ?? false" />
            @if (!dados.valorFixo) {
              <mat-hint>Mude para registrar juros, multa ou desconto.</mat-hint>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Data</mat-label>
            <input matInput [matDatepicker]="seletor" formControlName="dataPagamento" />
            <mat-datepicker-toggle matIconSuffix [for]="seletor" />
            <mat-datepicker #seletor />
          </mat-form-field>
        </div>

        <mat-form-field appearance="outline">
          <mat-label>Forma de pagamento</mat-label>
          <mat-select formControlName="formaPagamento">
            @for (forma of formas; track forma) {
              <mat-option [value]="forma">{{ forma | rotulo }}</mat-option>
            }
          </mat-select>
        </mat-form-field>

        @if (formulario.controls.formaPagamento.value === 'DINHEIRO') {
          <mat-checkbox formControlName="usarCaixa">
            O dinheiro passou pela gaveta do caixa
          </mat-checkbox>
        }

        @if (erro()) {
          <p class="erro" role="alert">{{ erro() }}</p>
        }
      </form>
    </mat-dialog-content>

    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close [disabled]="salvando()">Cancelar</button>
      <button mat-flat-button (click)="confirmar()" [disabled]="salvando()">Confirmar</button>
    </mat-dialog-actions>
  `,
  styles: `
    .campos {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      padding-top: 0.5rem;
      min-width: min(26rem, 80vw);
    }

    .lado-a-lado {
      display: flex;
      gap: 0.75rem;

      mat-form-field {
        flex: 1;
      }
    }

    .resumo {
      margin: 0 0 0.5rem;
      padding: 0.5rem 0.75rem;
      border-radius: 0.5rem;
      background: var(--mat-sys-surface-container-high);
      font-size: 0.875rem;
    }

    .atraso {
      color: var(--mat-sys-error);
    }

    .erro {
      margin: 0;
      color: var(--mat-sys-error);
      font-size: 0.875rem;
    }
  `,
})
export class QuitarForm {

  private readonly fb = inject(FormBuilder);
  private readonly dialog = inject(MatDialogRef<QuitarForm>);

  protected readonly dados = inject<DadosDaBaixa>(MAT_DIALOG_DATA);
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);

  protected readonly formas: FormaPagamento[] =
    ['DINHEIRO', 'PIX', 'DEBITO', 'CREDITO', 'OUTRO'];

  protected readonly formulario = this.fb.nonNullable.group({
    valorPago: [this.dados.valor, [Validators.required, Validators.min(0)]],
    dataPagamento: [new Date(), Validators.required],
    formaPagamento: ['DINHEIRO' as FormaPagamento, Validators.required],
    usarCaixa: [true],
  });

  protected confirmar(): void {
    if (this.formulario.invalid) {
      mostrarPendencias(this.formulario);
      return;
    }

    this.salvando.set(true);
    this.erro.set(null);

    const valores = this.formulario.getRawValue();
    const corpo: QuitarContaRequest = {
      valorPago: Number(valores.valorPago),
      dataPagamento: paraDataIso(valores.dataPagamento),
      formaPagamento: valores.formaPagamento,
      usarCaixa: valores.usarCaixa,
    };

    this.dados.enviar(corpo).subscribe({
      next: (resposta) => this.dialog.close(resposta),
      error: (falha: HttpErrorResponse) => {
        this.salvando.set(false);
        this.erro.set(mensagemDeErro(falha, 'Não consegui dar baixa.'));
      },
    });
  }
}
