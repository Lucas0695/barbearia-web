import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';

import { AuthService } from '../../core/auth/auth.service';
import { ConfiguracaoService } from '../../core/api/configuracao.service';
import { mensagemDeErro } from '../../core/util/erro';
import { mostrarPendencias } from '../../core/util/pendencias';

/** Percentual que a maquininha desconta. Vale dali em diante: venda antiga guarda a taxa do dia. */
@Component({
  selector: 'app-taxas',
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  template: `
    <form [formGroup]="formulario" class="taxas" (ngSubmit)="salvar()">
      <p class="aviso-do-formulario">
        O desconto entra no lucro, no saldo do Financeiro e nos relatórios. Vale para as próximas
        vendas; as antigas continuam com a taxa do dia. Dinheiro não tem taxa.
      </p>

      @for (campo of campos; track campo.nome) {
        <mat-form-field appearance="outline">
          <mat-label>{{ campo.rotulo }}</mat-label>
          <input matInput type="number" step="0.01" min="0" max="100" [formControlName]="campo.nome" />
          <span matTextSuffix>%</span>
          <mat-error>Entre 0 e 100</mat-error>
        </mat-form-field>
      }

      @if (erro()) {
        <p class="erro" role="alert">{{ erro() }}</p>
      }
      @if (podeEditar) {
        <button mat-flat-button type="submit" [disabled]="salvando()">Salvar taxas</button>
      }
    </form>
  `,
  styles: `
    .taxas {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 0.5rem;
      max-width: 30rem;
      padding-top: 1rem;
    }
    .erro { color: var(--app-vermelho); }
  `,
})
export class Taxas {

  private readonly service = inject(ConfiguracaoService);
  private readonly aviso = inject(MatSnackBar);

  protected readonly podeEditar = inject(AuthService).podeEditar('CONFIGURACOES');
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly campos = [
    { nome: 'debito', rotulo: 'Débito' },
    { nome: 'credito', rotulo: 'Crédito' },
    { nome: 'pix', rotulo: 'Pix' },
    { nome: 'outro', rotulo: 'Outro' },
  ];

  private readonly regras = [Validators.required, Validators.min(0), Validators.max(100)];
  protected readonly formulario = inject(FormBuilder).nonNullable.group({
    debito: [0, this.regras], credito: [0, this.regras], pix: [0, this.regras], outro: [0, this.regras],
  });

  constructor() {
    if (!this.podeEditar) {
      this.formulario.disable();
    }
    this.service.taxas().subscribe({ next: (taxas) => this.formulario.patchValue(taxas) });
  }

  protected salvar(): void {
    if (this.formulario.invalid) {
      mostrarPendencias(this.formulario);
      return;
    }
    this.salvando.set(true);
    this.erro.set(null);
    this.service.salvarTaxas(this.formulario.getRawValue()).subscribe({
      next: () => {
        this.salvando.set(false);
        this.aviso.open('Taxas salvas', 'Fechar', { duration: 3000 });
      },
      error: (falha: HttpErrorResponse) => {
        this.salvando.set(false);
        this.erro.set(mensagemDeErro(falha, 'Não consegui salvar as taxas.'));
      },
    });
  }
}
