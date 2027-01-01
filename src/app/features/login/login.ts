import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { switchMap } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { ErroApi } from '../../core/models/api.models';
import { mostrarPendencias } from '../../core/util/pendencias';

@Component({
  selector: 'app-login',
  imports: [
    ReactiveFormsModule, MatCardModule, MatFormFieldModule, MatInputModule,
    MatButtonModule, MatIconModule, MatProgressBarModule,
  ],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {

  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly carregando = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly senhaVisivel = signal(false);

  protected readonly formulario = this.fb.nonNullable.group({
    login: ['', [Validators.required]],
    senha: ['', [Validators.required, Validators.minLength(6)]],
  });

  protected entrar(): void {
    if (this.formulario.invalid) {
      mostrarPendencias(this.formulario);
      return;
    }

    this.carregando.set(true);
    this.erro.set(null);

    this.auth.entrar(this.formulario.getRawValue())
      // Ja carrega o perfil na sequencia: o menu depende das telas do /me.
      .pipe(switchMap(() => this.auth.carregarPerfil()))
      .subscribe({
        next: () => {
          this.carregando.set(false);
          // MASTER sem empresa escolhida vai direto para a selecao.
          this.router.navigate([this.auth.precisaEscolherEmpresa() ? '/empresas' : '/inicio']);
        },
        error: (falha: HttpErrorResponse) => {
          this.carregando.set(false);
          const corpo = falha.error as ErroApi | null;
          this.erro.set(corpo?.mensagem ?? 'Não consegui entrar. Confira o login e a senha.');
        },
      });
  }

  protected alternarSenha(): void {
    this.senhaVisivel.update((visivel) => !visivel);
  }
}
