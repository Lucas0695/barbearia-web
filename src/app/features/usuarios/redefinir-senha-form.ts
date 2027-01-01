import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { UsuarioService } from '../../core/api/usuario.service';
import { ErroApi, Usuario } from '../../core/models/api.models';
import { mostrarPendencias } from '../../core/util/pendencias';

/** Senha nova para quem esqueceu a dele. O sistema nao manda e-mail, entao o ADMIN resolve. */
@Component({
  selector: 'app-redefinir-senha-form',
  imports: [
    ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule,
  ],
  template: `
    <h2 mat-dialog-title>Nova senha de {{ usuario.nome }}</h2>

    <mat-dialog-content>
      <form id="redefinir-senha" [formGroup]="formulario" (ngSubmit)="salvar()" class="campos">
        <mat-form-field appearance="outline">
          <mat-label>Nova senha</mat-label>
          <input matInput type="password" formControlName="novaSenha" autocomplete="new-password" />
          @if (formulario.controls.novaSenha.touched && formulario.controls.novaSenha.invalid) {
            <mat-error>De 6 a 72 caracteres</mat-error>
          }
        </mat-form-field>

        <p class="dica">
          Passe a senha para a pessoa e peça para ela trocar em "Alterar minha senha".
          Se ela estiver logada, a sessão cai agora.
        </p>

        @if (erro()) {
          <p class="erro" role="alert">{{ erro() }}</p>
        }
      </form>
    </mat-dialog-content>

    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close [disabled]="salvando()">Cancelar</button>
      <button mat-flat-button type="submit" form="redefinir-senha" [disabled]="salvando()">Salvar</button>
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
export class RedefinirSenhaForm {

  private readonly fb = inject(FormBuilder);
  private readonly service = inject(UsuarioService);
  private readonly dialog = inject(MatDialogRef<RedefinirSenhaForm>);

  protected readonly usuario = inject<Usuario>(MAT_DIALOG_DATA);
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);

  protected readonly formulario = this.fb.nonNullable.group({
    novaSenha: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(72)]],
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

    this.service.redefinirSenha(this.usuario.id, this.formulario.getRawValue().novaSenha).subscribe({
      next: () => this.dialog.close(true),
      error: (falha: HttpErrorResponse) => {
        this.salvando.set(false);
        const corpo = falha.error as ErroApi | null;
        this.erro.set(corpo?.mensagem ?? 'Não consegui trocar a senha.');
      },
    });
  }
}
