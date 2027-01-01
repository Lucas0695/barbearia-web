import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

import { ErroApi, Papel, Usuario } from '../../core/models/api.models';
import { UsuarioRequest, UsuarioService } from '../../core/api/usuario.service';
import { mostrarPendencias } from '../../core/util/pendencias';

/**
 * Criacao de login para um funcionario. So criacao: o backend nao expoe edicao de
 * usuario. A senha nova para quem esqueceu fica no RedefinirSenhaForm.
 */
@Component({
  selector: 'app-usuario-form',
  imports: [
    ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule,
    MatButtonModule, MatSelectModule,
  ],
  template: `
    <h2 mat-dialog-title>Novo usuário</h2>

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
          <mat-label>Login</mat-label>
          <input matInput formControlName="login" autocomplete="off"
                 autocapitalize="none" spellcheck="false" />
          <mat-hint>É com ele que a pessoa entra no sistema.</mat-hint>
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

        <mat-form-field appearance="outline">
          <mat-label>Nível</mat-label>
          <mat-select formControlName="role">
            <mat-option value="COMUM">Comum - só as telas que você liberar</mat-option>
            <mat-option value="ADMIN">Admin - também gerencia usuários e permissões</mat-option>
          </mat-select>
        </mat-form-field>

        <p class="dica">
          Depois de criar, use o botão de permissões na lista para liberar as telas.
          Um usuário novo não enxerga nada até isso ser feito.
        </p>

        @if (erro()) {
          <p class="erro" role="alert">{{ erro() }}</p>
        }
      </form>
    </mat-dialog-content>

    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close [disabled]="salvando()">Cancelar</button>
      <button mat-flat-button (click)="salvar()" [disabled]="salvando()">Criar</button>
    </mat-dialog-actions>
  `,
  styles: `
    .campos {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      padding-top: 0.5rem;
      min-width: min(28rem, 82vw);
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
export class UsuarioForm {

  private readonly fb = inject(FormBuilder);
  private readonly service = inject(UsuarioService);
  private readonly dialog = inject(MatDialogRef<UsuarioForm>);

  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);

  protected readonly formulario = this.fb.nonNullable.group({
    nome: ['', [Validators.required, Validators.maxLength(150)]],
    login: ['', [
      Validators.required, Validators.minLength(3), Validators.maxLength(60),
      Validators.pattern(/^[A-Za-z0-9._@-]+$/),
    ]],
    email: ['', [Validators.email, Validators.maxLength(150)]],
    senha: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(72)]],
    role: ['COMUM' as Papel, Validators.required],
  });

  protected salvar(): void {
    if (this.formulario.invalid) {
      mostrarPendencias(this.formulario);
      return;
    }

    this.salvando.set(true);
    this.erro.set(null);

    const valores = this.formulario.getRawValue();
    const corpo: UsuarioRequest = {
      nome: valores.nome.trim(),
      login: valores.login.toLowerCase(),
      email: valores.email.trim().toLowerCase() || null,
      senha: valores.senha,
      role: valores.role,
    };

    this.service.criar(corpo).subscribe({
      next: (criado: Usuario) => this.dialog.close(criado),
      error: (falha: HttpErrorResponse) => {
        this.salvando.set(false);
        // 409 de login (ou e-mail) ja cadastrado.
        const corpoDoErro = falha.error as ErroApi | null;
        this.erro.set(corpoDoErro?.mensagem ?? 'Não consegui criar o usuário.');
      },
    });
  }
}
