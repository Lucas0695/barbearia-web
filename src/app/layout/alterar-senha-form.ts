import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { AuthService } from '../core/auth/auth.service';
import { ErroApi } from '../core/models/api.models';
import { mostrarPendencias } from '../core/util/pendencias';

/**
 * O usuario trocando a propria senha. Quem esqueceu a atual nao passa por aqui: pede ao
 * ADMIN, que define uma nova na tela de Usuarios.
 */
@Component({
  selector: 'app-alterar-senha-form',
  imports: [
    ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule,
  ],
  template: `
    <h2 mat-dialog-title>Alterar minha senha</h2>

    <mat-dialog-content>
      <form id="alterar-senha" [formGroup]="formulario" (ngSubmit)="salvar()" class="campos">
        <mat-form-field appearance="outline">
          <mat-label>Senha atual</mat-label>
          <input matInput type="password" formControlName="senhaAtual" autocomplete="current-password" />
          @if (formulario.controls.senhaAtual.touched && formulario.controls.senhaAtual.invalid) {
            <mat-error>Informe a senha que você usa hoje</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Nova senha</mat-label>
          <input matInput type="password" formControlName="novaSenha" autocomplete="new-password" />
          @if (formulario.controls.novaSenha.touched && formulario.controls.novaSenha.invalid) {
            <mat-error>De 6 a 72 caracteres</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Repita a nova senha</mat-label>
          <input matInput type="password" formControlName="confirmacao" autocomplete="new-password" />
          @if (formulario.controls.confirmacao.touched && formulario.controls.confirmacao.invalid) {
            <mat-error>Repita a nova senha</mat-error>
          }
        </mat-form-field>

        <p class="dica">Se você estiver logado em outro aparelho, ele vai pedir a senha nova.</p>

        @if (erro()) {
          <p class="erro" role="alert">{{ erro() }}</p>
        }
      </form>
    </mat-dialog-content>

    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close [disabled]="salvando()">Cancelar</button>
      <button mat-flat-button type="submit" form="alterar-senha" [disabled]="salvando()">Salvar</button>
    </mat-dialog-actions>
  `,
  styles: `
    .campos {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      padding-top: 0.5rem;
      min-width: min(26rem, calc(100vw - 6rem));
    }

    .dica {
      margin: 0;
      font-size: 0.8125rem;
      color: var(--mat-sys-on-surface-variant);
    }

    .erro {
      margin: 0;
      color: var(--mat-sys-error);
      font-size: 0.875rem;
    }
  `,
})
export class AlterarSenhaForm {

  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialogRef<AlterarSenhaForm>);

  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);

  protected readonly formulario = this.fb.nonNullable.group({
    senhaAtual: ['', [Validators.required]],
    novaSenha: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(72)]],
    confirmacao: ['', [Validators.required]],
  });

  protected salvar(): void {
    if (this.salvando()) {
      return;
    }
    if (this.formulario.invalid) {
      mostrarPendencias(this.formulario);
      return;
    }

    const { senhaAtual, novaSenha, confirmacao } = this.formulario.getRawValue();
    if (novaSenha !== confirmacao) {
      this.erro.set('A nova senha e a repetição estão diferentes.');
      return;
    }

    this.salvando.set(true);
    this.erro.set(null);

    this.auth.alterarSenha({ senhaAtual, novaSenha }).subscribe({
      next: () => this.dialog.close(true),
      error: (falha: HttpErrorResponse) => {
        this.salvando.set(false);
        const corpo = falha.error as ErroApi | null;
        this.erro.set(corpo?.mensagem ?? 'Não consegui alterar a senha.');
      },
    });
  }
}
