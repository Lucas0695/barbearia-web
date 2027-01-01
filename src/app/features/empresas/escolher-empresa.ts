import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { switchMap } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { Empresa } from '../../core/models/api.models';
import { mascarar } from '../../core/util/mascara';
import { EmpresaForm } from './empresa-form';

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
    MatDialogModule,
  ],
  template: `
    <mat-card>
      <mat-card-header>
        <mat-card-title>Escolha a barbearia</mat-card-title>
        <mat-card-subtitle>
          Você é MASTER: escolha em qual empresa quer trabalhar agora.
        </mat-card-subtitle>
      </mat-card-header>

      <mat-card-content>
        <div class="barra">
          <span class="espaco"></span>
          <button mat-flat-button (click)="cadastrar()">
            <mat-icon>add_business</mat-icon>
            Nova barbearia
          </button>
        </div>

        @if (carregando()) {
          <mat-progress-bar mode="indeterminate" />
        }

        <mat-nav-list>
          @for (empresa of empresas(); track empresa.id) {
            <a mat-list-item (click)="entrar(empresa)">
              <mat-icon matListItemIcon>storefront</mat-icon>
              <span matListItemTitle>{{ empresa.nome }}</span>
              @if (empresa.cnpj) {
                <span matListItemLine>{{ mascarar('cnpj', empresa.cnpj) }}</span>
              }
              <span matListItemMeta><mat-icon>chevron_right</mat-icon></span>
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
  private readonly dialog = inject(MatDialog);

  protected readonly mascarar = mascarar;
  protected readonly empresas = signal<Empresa[]>([]);
  protected readonly carregando = signal(true);

  constructor() {
    this.carregar();
  }

  private carregar(): void {
    this.carregando.set(true);
    this.auth.listarEmpresas().subscribe({
      next: (lista) => {
        this.empresas.set(lista);
        this.carregando.set(false);
      },
      error: () => this.carregando.set(false),
    });
  }

  protected cadastrar(): void {
    this.dialog.open(EmpresaForm, { autoFocus: 'first-tabbable' })
      .afterClosed()
      .subscribe((criada?: Empresa) => {
        if (criada) {
          this.aviso.open(criada.nome + ' cadastrada. O dono já pode entrar.', 'Fechar', { duration: 5000 });
          this.carregar();
        }
      });
  }

  protected entrar(empresa: Empresa): void {
    this.carregando.set(true);

    this.auth.entrarNaEmpresa(empresa.id)
      // O token mudou; recarrega o perfil para o menu refletir o novo contexto.
      .pipe(switchMap(() => this.auth.carregarPerfil()))
      .subscribe({
        next: () => {
          this.aviso.open('Você está em ' + empresa.nome, 'Fechar', { duration: 4000 });
          this.router.navigate(['/inicio']);
        },
        error: () => this.carregando.set(false),
      });
  }
}
