import { CurrencyPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { ErroApi, Produto } from '../../core/models/api.models';
import { ProdutoRequest, ProdutoService } from '../../core/api/produto.service';
import { mostrarPendencias } from '../../core/util/pendencias';
import { MascaraDinheiro } from '../../core/util/mascara-dinheiro';

/**
 * Cadastro e edicao de produto.
 *
 * Estoque e custo NAO sao editaveis aqui - so mudam por movimentacao. A excecao e o
 * estoque inicial, que aparece so no cadastro e ja lanca a primeira entrada.
 */
@Component({
  selector: 'app-produto-form',
  imports: [
    ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule,
    MascaraDinheiro, CurrencyPipe,
  ],
  template: `
    <h2 mat-dialog-title>{{ produto ? 'Editar produto' : 'Novo produto' }}</h2>

    <mat-dialog-content>
      <form [formGroup]="formulario" class="campos">
        <mat-form-field appearance="outline">
          <mat-label>Nome</mat-label>
          <input matInput formControlName="nome" />
          @if (formulario.controls.nome.touched && formulario.controls.nome.invalid) {
            <mat-error>Informe o nome</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Descrição</mat-label>
          <input matInput formControlName="descricao" />
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Código de barras</mat-label>
          <input matInput formControlName="codigoBarras" inputmode="numeric" />
          <mat-hint>Opcional. A busca também procura por ele.</mat-hint>
        </mat-form-field>

        <div class="lado-a-lado">
          <mat-form-field appearance="outline">
            <mat-label>Preço de venda</mat-label>
            <span matTextPrefix>R$&nbsp;</span>
            <input matInput appDinheiro formControlName="precoVenda" />
            @if (formulario.controls.precoVenda.touched && formulario.controls.precoVenda.invalid) {
              <mat-error>Informe um preço válido</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Estoque mínimo</mat-label>
            <input matInput type="number" min="0" formControlName="estoqueMinimo" />
          </mat-form-field>
        </div>

        @if (!produto) {
          <p class="dica">
            Já tem esse produto em mãos? Preencha abaixo e o sistema lança a primeira
            entrada de mercadoria.
          </p>

          <div class="lado-a-lado">
            <mat-form-field appearance="outline">
              <mat-label>Estoque inicial</mat-label>
              <input matInput type="number" min="0" formControlName="estoqueInicial" />
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Custo unitário</mat-label>
              <span matTextPrefix>R$&nbsp;</span>
              <input matInput appDinheiro formControlName="custoInicial" />
            </mat-form-field>
          </div>
        } @else {
          <p class="dica">
            Estoque ({{ produto.estoque }}) e custo médio
            ({{ produto.precoCusto | currency: 'BRL' }}) só mudam por movimentação de estoque.
          </p>
        }

        @if (erro()) {
          <p class="erro" role="alert">{{ erro() }}</p>
        }
      </form>
    </mat-dialog-content>

    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close [disabled]="salvando()">Cancelar</button>
      <button mat-flat-button (click)="salvar()" [disabled]="salvando()">Salvar</button>
    </mat-dialog-actions>
  `,
  styles: `
    .campos {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      padding-top: 0.5rem;
      min-width: min(28rem, 82vw);
    }

    .lado-a-lado {
      display: flex;
      gap: 0.75rem;

      mat-form-field {
        flex: 1;
      }
    }

    .dica {
      margin: 0 0 0.5rem;
      font-size: 0.8125rem;
      color: var(--mat-sys-on-surface-variant);
    }

    .erro {
      margin: 0 0 0.5rem;
      color: var(--mat-sys-error);
      font-size: 0.875rem;
    }
  `,
})
export class ProdutoForm {

  private readonly fb = inject(FormBuilder);
  private readonly service = inject(ProdutoService);
  private readonly dialog = inject(MatDialogRef<ProdutoForm>);

  protected readonly produto = inject<Produto | null>(MAT_DIALOG_DATA);
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);

  protected readonly formulario = this.fb.nonNullable.group({
    nome: [this.produto?.nome ?? '', [Validators.required, Validators.maxLength(120)]],
    descricao: [this.produto?.descricao ?? ''],
    codigoBarras: [this.produto?.codigoBarras ?? ''],
    precoVenda: [this.produto?.precoVenda ?? 0, [Validators.required, Validators.min(0)]],
    estoqueMinimo: [this.produto?.estoqueMinimo ?? 0, [Validators.min(0)]],
    estoqueInicial: [0, [Validators.min(0)]],
    custoInicial: [0, [Validators.min(0)]],
  });

  protected salvar(): void {
    if (this.formulario.invalid) {
      mostrarPendencias(this.formulario);
      return;
    }

    this.salvando.set(true);
    this.erro.set(null);

    const valores = this.formulario.getRawValue();
    const corpo: ProdutoRequest = {
      nome: valores.nome.trim(),
      descricao: valores.descricao.trim() || null,
      codigoBarras: valores.codigoBarras.trim() || null,
      precoVenda: Number(valores.precoVenda),
      estoqueMinimo: Number(valores.estoqueMinimo),
    };

    // Estoque inicial so faz sentido no cadastro, e so quando tem quantidade.
    if (!this.produto && Number(valores.estoqueInicial) > 0) {
      corpo.estoqueInicial = Number(valores.estoqueInicial);
      corpo.custoInicial = Number(valores.custoInicial);
    }

    const requisicao = this.produto
      ? this.service.atualizar(this.produto.id, corpo)
      : this.service.criar(corpo);

    requisicao.subscribe({
      next: (salvo) => this.dialog.close(salvo),
      error: (falha: HttpErrorResponse) => {
        this.salvando.set(false);
        // 409 de nome ou codigo de barras repetido na mesma empresa.
        const corpoDoErro = falha.error as ErroApi | null;
        this.erro.set(corpoDoErro?.mensagem ?? 'Não consegui salvar.');
      },
    });
  }
}
