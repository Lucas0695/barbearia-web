import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { switchMap } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { Empresa } from '../../core/models/api.models';

/**
 * Tela do MASTER: escolher em qual barbearia trabalhar.
 *
 * Um MASTER loga sem empresa nenhuma no token. Entrar no contexto reemite o token
 * com o empresaId dentro - por isso, depois de escolher, o perfil e recarregado.
 */
@Component({
  selector: 'app-escolher-empresa',
  imports: [
    MatCardModule, MatListModule, MatButtonModule, MatIconModule, MatProgressBarModule,
  ],
  template: `
    <mat-card>
      <mat-card-header>
        <mat-card-title>Escolha a barbearia</mat-card-title>
        <mat-card-subtitle>
          Voce e MASTER: escolha em qual empresa quer trabalhar agora.
        </mat-card-subtitle>
      </mat-card-header>

      <mat-card-content>
        @if (carregando()) {
          <mat-progress-bar mode="indeterminate" />
        }

        <mat-nav-list>
          @for (empresa of empresas(); track empresa.id) {
            <a mat-list-item (click)="entrar(empresa)">
              <mat-icon matListItemIcon>storefront</mat-icon>
              <span matListItemTitle>{{ empresa.nome }}</span>
              @if (empresa.cnpj) {
                <span matListItemLine>{{ empresa.cnpj }}</span>
              }
              <mat-icon matListItemMeta>chevron_right</mat-icon>
            </a>
          }
        </mat-nav-list>

        @if (!carregando() && empresas().length === 0) {
          <p class="vazio">Nenhuma barbearia cadastrada ainda.</p>
        }
      </mat-card-content>
    </mat-card>
  `,
  styles: `
    mat-nav-list a {
      cursor: pointer;
    }
  `,
})
export class EscolherEmpresa {

  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly aviso = inject(MatSnackBar);

  protected readonly empresas = signal<Empresa[]>([]);
  protected readonly carregando = signal(true);

  constructor() {
    this.auth.listarEmpresas().subscribe({
      next: (lista) => {
        this.empresas.set(lista);
        this.carregando.set(false);
      },
      error: () => this.carregando.set(false),
    });
  }

  protected entrar(empresa: Empresa): void {
    this.carregando.set(true);

    this.auth.entrarNaEmpresa(empresa.id)
      // O token mudou; recarrega o perfil para o menu refletir o novo contexto.
      .pipe(switchMap(() => this.auth.carregarPerfil()))
      .subscribe({
        next: () => {
          this.aviso.open('Voce esta em ' + empresa.nome, 'Fechar', { duration: 4000 });
          this.router.navigate(['/inicio']);
        },
        error: () => this.carregando.set(false),
      });
  }
}
