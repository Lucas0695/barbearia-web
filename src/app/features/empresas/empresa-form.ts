import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { AuthService } from '../../core/auth/auth.service';
import { ErroApi } from '../../core/models/api.models';
import { Mascara } from '../../core/util/mascara';
import { mostrarPendencias } from '../../core/util/pendencias';

/** O MASTER cadastrando uma barbearia e o primeiro acesso dela, que e o do dono. */
@Component({
  selector: 'app-empresa-form',
  imports: [
    ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule,
    Mascara,
  ],
  template: `
    <h2 mat-dialog-title>Nova barbearia</h2>

    <mat-dialog-content>
      <form id="nova-empresa" [formGroup]="formulario" (ngSubmit)="salvar()" class="campos">
        <mat-form-field appearance="outline">
          <mat-label>Nome da barbearia</mat-label>
          <input matInput formControlName="nomeEmpresa" />
          @if (formulario.controls.nomeEmpresa.touched && formulario.controls.nomeEmpresa.invalid) {
            <mat-error>Informe o nome da barbearia</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>CNPJ (opcional)</mat-label>
          <input matInput formControlName="cnpj" appMascara="cnpj" />
          <mat-error>CNPJ tem 14 números</mat-error>
        </mat-form-field>

        <h3>Acesso do dono</h3>

        <mat-form-field appearance="outline">
          <mat-label>Nome do dono</mat-label>
          <input matInput formControlName="nomeAdmin" />
          @if (formulario.controls.nomeAdmin.touched && formulario.controls.nomeAdmin.invalid) {
            <mat-error>Informe o nome</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Login</mat-label>
          <input matInput formControlName="login" autocomplete="off"
                 autocapitalize="none" spellcheck="false" />
          @if (formulario.controls.login.touched && formulario.controls.login.invalid) {
            <mat-error>De 3 a 60 caracteres: letras sem acento, números, ponto, hífen, _ ou &#64;</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>E-mail (opcional)</mat-label>
          <input matInput type="email" formControlName="email" autocomplete="off" />
          @if (formulario.controls.email.touched && formulario.controls.email.invalid) {
            <mat-error>Informe um e-mail válido</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Senha inicial</mat-label>
          <input matInput type="password" formControlName="senha" autocomplete="new-password" />
          @if (formulario.controls.senha.touched && formulario.controls.senha.invalid) {
            <mat-error>De 6 a 72 caracteres</mat-error>
          }
        </mat-form-field>

        <p class="dica">O dono entra como ADMIN, já com todas as telas liberadas.</p>
      </form>
    </mat-dialog-content>

    <!-- Fora da area que rola: o formulario e alto e o erro ficaria escondido no fim. -->
    @if (erro()) {
      <p class="erro" role="alert">{{ erro() }}</p>
    }

    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close [disabled]="salvando()">Cancelar</button>
      <button mat-flat-button type="submit" form="nova-empresa" [disabled]="salvando()">Cadastrar</button>
    </mat-dialog-actions>
  `,
  styles: `
    .campos {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      padding-top: 0.5rem;
      min-width: min(28rem, calc(100vw - 6rem));
    }

    h3 {
      margin: 0.25rem 0;
      font-size: 0.9375rem;
      font-weight: 600;
    }

    .dica {
      margin: 0;
      font-size: 0.8125rem;
      color: var(--mat-sys-on-surface-variant);
    }

    .erro {
      margin: 0;
      padding: 0.75rem 1.5rem 0;
      color: var(--mat-sys-error);
      font-size: 0.875rem;
    }
  `,
})
export class EmpresaForm {

  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialogRef<EmpresaForm>);

  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);

  protected readonly formulario = this.fb.nonNullable.group({
    nomeEmpresa: ['', [Validators.required, Validators.maxLength(150)]],
    cnpj: [''],
    nomeAdmin: ['', [Validators.required, Validators.maxLength(150)]],
    login: ['', [
      Validators.required, Validators.minLength(3), Validators.maxLength(60),
      Validators.pattern(/^[A-Za-z0-9._@-]+$/),
    ]],
    email: ['', [Validators.email, Validators.maxLength(150)]],
    senha: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(72)]],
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

    const valores = this.formulario.getRawValue();
    this.auth.cadastrarEmpresa({
      ...valores,
      cnpj: valores.cnpj.trim() || null,
      email: valores.email.trim() || null,
    }).subscribe({
      next: (criada) => this.dialog.close(criada),
      error: (falha: HttpErrorResponse) => {
        this.salvando.set(false);
        // CNPJ invalido, ou login, e-mail ou CNPJ ja em uso.
        const corpo = falha.error as ErroApi | null;
        this.erro.set(corpo?.mensagem ?? 'Não consegui cadastrar a barbearia.');
      },
    });
  }
}
