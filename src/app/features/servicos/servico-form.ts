import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { ErroApi, Servico } from '../../core/models/api.models';
import { ServicoRequest, ServicoService } from '../../core/api/servico.service';

/** Cadastro e edicao de servico. Recebe o servico a editar, ou null para novo. */
@Component({
  selector: 'app-servico-form',
  imports: [
    ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ servico ? 'Editar servico' : 'Novo servico' }}</h2>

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
          <mat-label>Descricao</mat-label>
          <input matInput formControlName="descricao" />
        </mat-form-field>

        <div class="lado-a-lado">
          <mat-form-field appearance="outline">
            <mat-label>Preco</mat-label>
            <span matTextPrefix>R$&nbsp;</span>
            <input matInput type="number" step="0.01" min="0" formControlName="preco" />
            @if (formulario.controls.preco.touched && formulario.controls.preco.invalid) {
              <mat-error>Informe um preco valido</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Duracao</mat-label>
            <input matInput type="number" step="5" min="1" formControlName="duracaoMinutos" />
            <span matTextSuffix>min</span>
            @if (formulario.controls.duracaoMinutos.touched && formulario.controls.duracaoMinutos.invalid) {
              <mat-error>Pelo menos 1 minuto</mat-error>
            }
          </mat-form-field>
        </div>

        <p class="dica">A duracao e o que a Agenda usa para calcular o fim do horario.</p>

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
      min-width: min(26rem, 80vw);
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
export class ServicoForm {

  private readonly fb = inject(FormBuilder);
  private readonly service = inject(ServicoService);
  private readonly dialog = inject(MatDialogRef<ServicoForm>);

  protected readonly servico = inject<Servico | null>(MAT_DIALOG_DATA);
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);

  protected readonly formulario = this.fb.nonNullable.group({
    nome: [this.servico?.nome ?? '', [Validators.required, Validators.maxLength(120)]],
    descricao: [this.servico?.descricao ?? ''],
    preco: [this.servico?.preco ?? 0, [Validators.required, Validators.min(0)]],
    duracaoMinutos: [this.servico?.duracaoMinutos ?? 30, [Validators.required, Validators.min(1)]],
  });

  protected salvar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    this.salvando.set(true);
    this.erro.set(null);

    const valores = this.formulario.getRawValue();
    const corpo: ServicoRequest = {
      nome: valores.nome.trim(),
      descricao: valores.descricao.trim() || null,
      preco: Number(valores.preco),
      duracaoMinutos: Number(valores.duracaoMinutos),
    };

    const requisicao = this.servico
      ? this.service.atualizar(this.servico.id, corpo)
      : this.service.criar(corpo);

    requisicao.subscribe({
      next: (salvo) => this.dialog.close(salvo),
      error: (falha: HttpErrorResponse) => {
        this.salvando.set(false);
        // O 409 de nome repetido merece aparecer no formulario, nao so num toast.
        const corpoDoErro = falha.error as ErroApi | null;
        this.erro.set(corpoDoErro?.mensagem ?? 'Nao consegui salvar.');
      },
    });
  }
}
