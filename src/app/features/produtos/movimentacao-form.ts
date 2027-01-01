import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { toSignal } from '@angular/core/rxjs-interop';

import { ErroApi, Produto } from '../../core/models/api.models';
import { MovimentacaoRequest, ProdutoService, TipoMovimentacao } from '../../core/api/produto.service';
import { mostrarPendencias } from '../../core/util/pendencias';
import { MascaraDinheiro } from '../../core/util/mascara-dinheiro';

/**
 * Lancamento manual de estoque.
 *
 * Os tres tipos pedem coisas diferentes: ENTRADA quer quantidade e custo (e e a unica
 * que mexe no custo medio), PERDA quer so quantidade, e AJUSTE quer o saldo CONTADO na
 * prateleira - o backend calcula a diferenca sozinho.
 */
@Component({
  selector: 'app-movimentacao-form',
  imports: [
    ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule,
    MatButtonModule, MatButtonToggleModule,
    MascaraDinheiro, CurrencyPipe,
  ],
  template: `
    <h2 mat-dialog-title>Estoque de {{ produto.nome }}</h2>

    <mat-dialog-content>
      <p class="saldo">
        Saldo atual: <strong>{{ produto.estoque }}</strong>
        &nbsp;|&nbsp; custo médio: <strong>{{ produto.precoCusto | currency: 'BRL' }}</strong>
      </p>

      <form [formGroup]="formulario" class="campos">
        <mat-button-toggle-group formControlName="tipo" aria-label="Tipo de movimentação">
          <mat-button-toggle value="ENTRADA">Entrada</mat-button-toggle>
          <mat-button-toggle value="PERDA">Perda</mat-button-toggle>
          <mat-button-toggle value="AJUSTE">Ajuste</mat-button-toggle>
        </mat-button-toggle-group>

        @if (tipo() === 'AJUSTE') {
          <mat-form-field appearance="outline">
            <mat-label>Quanto você contou na prateleira</mat-label>
            <input matInput type="number" min="0" formControlName="estoqueContado" />
            <mat-hint>O sistema lança sozinho a diferença para o saldo atual.</mat-hint>
          </mat-form-field>
        } @else {
          <mat-form-field appearance="outline">
            <mat-label>Quantidade</mat-label>
            <input matInput type="number" min="1" formControlName="quantidade" />
          </mat-form-field>
        }

        @if (tipo() === 'ENTRADA') {
          <mat-form-field appearance="outline">
            <mat-label>Custo unitário pago</mat-label>
            <span matTextPrefix>R$&nbsp;</span>
            <input matInput appDinheiro formControlName="custoUnitario" />
            <mat-hint>Recalcula o custo médio do produto.</mat-hint>
          </mat-form-field>
        }

        <mat-form-field appearance="outline">
          <mat-label>Observações</mat-label>
          <input matInput formControlName="observacoes" [placeholder]="exemploDeObservacao()" />
        </mat-form-field>

        @if (erro()) {
          <p class="erro" role="alert">{{ erro() }}</p>
        }
      </form>
    </mat-dialog-content>

    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close [disabled]="salvando()">Cancelar</button>
      <button mat-flat-button (click)="lancar()" [disabled]="salvando()">Lançar</button>
    </mat-dialog-actions>
  `,
  styles: `
    .campos {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      padding-top: 0.5rem;
      min-width: min(26rem, 80vw);
    }

    .saldo {
      margin: 0 0 0.5rem;
      padding: 0.5rem 0.75rem;
      border-radius: 0.5rem;
      background: var(--mat-sys-surface-container-high);
      font-size: 0.875rem;
    }

    .erro {
      margin: 0;
      color: var(--mat-sys-error);
      font-size: 0.875rem;
    }
  `,
})
export class MovimentacaoForm {

  private readonly fb = inject(FormBuilder);
  private readonly service = inject(ProdutoService);
  private readonly dialog = inject(MatDialogRef<MovimentacaoForm>);

  protected readonly produto = inject<Produto>(MAT_DIALOG_DATA);
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);

  protected readonly formulario = this.fb.nonNullable.group({
    tipo: ['ENTRADA' as TipoMovimentacao, Validators.required],
    quantidade: [1, [Validators.min(1)]],
    estoqueContado: [this.produto.estoque, [Validators.min(0)]],
    custoUnitario: [this.produto.precoCusto, [Validators.min(0)]],
    observacoes: [''],
  });

  /** Signal do tipo escolhido, para o template trocar os campos exibidos. */
  protected readonly tipo = toSignal(this.formulario.controls.tipo.valueChanges, {
    initialValue: this.formulario.controls.tipo.value,
  });

  protected readonly exemploDeObservacao = computed(() => {
    switch (this.tipo()) {
      case 'ENTRADA': return 'NF 123 - fornecedor X';
      case 'PERDA': return 'Frasco quebrou na prateleira';
      default: return 'Contagem do mês';
    }
  });

  protected lancar(): void {
    if (this.formulario.invalid) {
      mostrarPendencias(this.formulario);
      return;
    }

    this.salvando.set(true);
    this.erro.set(null);

    const valores = this.formulario.getRawValue();
    const corpo: MovimentacaoRequest = {
      produtoId: this.produto.id,
      tipo: valores.tipo,
      observacoes: valores.observacoes.trim() || undefined,
    };

    if (valores.tipo === 'AJUSTE') {
      corpo.estoqueContado = Number(valores.estoqueContado);
    } else {
      corpo.quantidade = Number(valores.quantidade);
    }
    if (valores.tipo === 'ENTRADA') {
      corpo.custoUnitario = Number(valores.custoUnitario);
    }

    this.service.lancarMovimentacao(corpo).subscribe({
      next: (lancada) => this.dialog.close(lancada),
      error: (falha: HttpErrorResponse) => {
        this.salvando.set(false);
        // Ex: ajuste sem diferenca, ou entrada sem quantidade.
        const corpoDoErro = falha.error as ErroApi | null;
        this.erro.set(corpoDoErro?.mensagem ?? 'Não consegui lançar a movimentação.');
      },
    });
  }
}
