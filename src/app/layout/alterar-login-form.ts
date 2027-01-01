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
 * O usuario trocando o proprio login. Pede a senha atual porque a sessao fica aberta
 * por horas: sem isso, qualquer um no balcao trancaria o dono do lado de fora.
 */
@Component({
  selector: 'app-alterar-login-form',
  imports: [
    ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule,
  ],
  template: `
    <h2 mat-dialog-title>Alterar meu login</h2>

    <mat-dialog-content>
      <form id="alterar-login" [formGroup]="formulario" (ngSubmit)="salvar()" class="campos">
        <p class="dica">Login atual: <strong>{{ loginAtual }}</strong></p>

        <mat-form-field appearance="outline">
          <mat-label>Novo login</mat-label>
          <input matInput formControlName="login" autocomplete="off"
                 autocapitalize="none" spellcheck="false" />
          <mat-hint>É com ele que você vai entrar da próxima vez.</mat-hint>
          @if (formulario.controls.login.touched && formulario.controls.login.invalid) {
            <mat-error>De 3 a 60 caracteres: letras sem acento, números, ponto, hífen, _ ou &#64;</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Senha atual</mat-label>
          <input matInput type="password" formControlName="senhaAtual" autocomplete="current-password" />
          @if (formulario.controls.senhaAtual.touched && formulario.controls.senhaAtual.invalid) {
            <mat-error>Informe a sua senha para confirmar</mat-error>
          }
        </mat-form-field>

        @if (erro()) {
          <p class="erro" role="alert">{{ erro() }}</p>
        }
      </form>
    </mat-dialog-content>

    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close [disabled]="salvando()">Cancelar</button>
      <button mat-flat-button type="submit" form="alterar-login" [disabled]="salvando()">Salvar</button>
    </mat-dialog-actions>
  `,
  styles: `
    .campos {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      padding-top: 0.5rem;
      min-width: min(26rem, 82vw);
    }

    .dica {
      margin: 0 0 0.5rem;
      font-size: 0.875rem;
      color: var(--mat-sys-on-surface-variant);
      overflow-wrap: anywhere;
    }

    .erro {
      margin: 0;
      color: var(--mat-sys-error);
      font-size: 0.875rem;
    }
  `,
})
export class AlterarLoginForm {

  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialogRef<AlterarLoginForm>);

  protected readonly loginAtual = this.auth.perfil()?.login ?? '';
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);

  protected readonly formulario = this.fb.nonNullable.group({
    login: ['', [
      Validators.required, Validators.minLength(3), Validators.maxLength(60),
      Validators.pattern(/^[A-Za-z0-9._@-]+$/),
    ]],
    senhaAtual: ['', [Validators.required]],
  });

  protected salvar(): void {
    if (this.salvando()) {
      return;
    }
    if (this.formulario.invalid) {
      mostrarPendencias(this.formulario);
      return;
    }

    this.salvando.set(true);
    this.erro.set(null);

    this.auth.alterarLogin(this.formulario.getRawValue()).subscribe({
      next: (perfil) => this.dialog.close(perfil.login),
      error: (falha: HttpErrorResponse) => {
        this.salvando.set(false);
        // 400 de senha errada ou 409 de login em uso.
        const corpo = falha.error as ErroApi | null;
        this.erro.set(corpo?.mensagem ?? 'Não consegui alterar o login.');
      },
    });
  }
}
