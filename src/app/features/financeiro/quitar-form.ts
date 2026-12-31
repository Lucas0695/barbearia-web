import { Component, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { provideDataBrasileira } from '../../core/i18n/data-pt-br';

import { ErroApi, FormaPagamento } from '../../core/models/api.models';
import { Conta, ContaService, QuitarContaRequest } from '../../core/api/conta.service';
import { paraDataIso } from '../../core/util/data';

/**
 * Baixa da conta: pagar (se PAGAR) ou receber (se RECEBER).
 *
 * O valor pago vem preenchido com o da conta, mas e editavel - e assim que se
 * registra juros, multa ou desconto sem mexer no valor original.
 */
@Component({
  selector: 'app-quitar-form',
  providers: [provideDataBrasileira()],
  imports: [
    CurrencyPipe, DatePipe, ReactiveFormsModule, MatDialogModule, MatFormFieldModule,
    MatInputModule, MatButtonModule, MatSelectModule, MatDatepickerModule,
  ],
  template: `
    <h2 mat-dialog-title>
      {{ conta.tipo === 'PAGAR' ? 'Pagar' : 'Receber' }}: {{ conta.descricao }}
    </h2>

    <mat-dialog-content>
      <p class="resumo">
        Valor da conta: <strong>{{ conta.valor | currency: 'BRL' }}</strong>
        &nbsp;|&nbsp; vence em {{ conta.dataVencimento | date: 'dd/MM/yyyy' }}
        @if (conta.vencida) {
          <span class="atraso">({{ conta.diasEmAtraso }} dias de atraso)</span>
        }
      </p>

      <form [formGroup]="formulario" class="campos">
        <div class="lado-a-lado">
          <mat-form-field appearance="outline">
            <mat-label>Valor pago</mat-label>
            <span matTextPrefix>R$&nbsp;</span>
            <input matInput type="number" step="0.01" min="0" formControlName="valorPago" />
            <mat-hint>Mude para registrar juros, multa ou desconto.</mat-hint>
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
              <mat-option [value]="forma">{{ forma }}</mat-option>
            }
          </mat-select>
        </mat-form-field>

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
  private readonly service = inject(ContaService);
  private readonly dialog = inject(MatDialogRef<QuitarForm>);

  protected readonly conta = inject<Conta>(MAT_DIALOG_DATA);
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);

  protected readonly formas: FormaPagamento[] =
    ['DINHEIRO', 'PIX', 'DEBITO', 'CREDITO', 'OUTRO'];

  protected readonly formulario = this.fb.nonNullable.group({
    valorPago: [this.conta.valor, [Validators.required, Validators.min(0)]],
    dataPagamento: [new Date(), Validators.required],
    formaPagamento: ['DINHEIRO' as FormaPagamento, Validators.required],
  });

  protected confirmar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    this.salvando.set(true);
    this.erro.set(null);

    const valores = this.formulario.getRawValue();
    const corpo: QuitarContaRequest = {
      valorPago: Number(valores.valorPago),
      dataPagamento: paraDataIso(valores.dataPagamento),
      formaPagamento: valores.formaPagamento,
    };

    this.service.quitar(this.conta.id, corpo).subscribe({
      next: (quitada) => this.dialog.close(quitada),
      error: (falha: HttpErrorResponse) => {
        this.salvando.set(false);
        const corpoDoErro = falha.error as ErroApi | null;
        this.erro.set(corpoDoErro?.mensagem ?? 'Nao consegui dar baixa.');
      },
    });
  }
}
