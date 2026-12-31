import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';

import { AuthService } from '../../core/auth/auth.service';
import { UsuarioService } from '../../core/api/usuario.service';
import { Usuario } from '../../core/models/api.models';
import { PermissoesForm } from './permissoes-form';
import { RedefinirSenhaForm } from './redefinir-senha-form';
import { UsuarioForm } from './usuario-form';

/**
 * Logins da empresa. Diferente das outras telas, aqui quem manda e o PAPEL
 * (ADMIN ou MASTER), nao uma tela atribuida - senao ninguem conseguiria liberar
 * o primeiro acesso de ninguem.
 */
@Component({
  selector: 'app-usuarios',
  imports: [
    MatCardModule, MatTableModule, MatButtonModule, MatIconModule,
    MatProgressBarModule, MatTooltipModule, MatDialogModule,
  ],
  templateUrl: './usuarios.html',
})
export class Usuarios {

  private readonly service = inject(UsuarioService);
  private readonly dialog = inject(MatDialog);
  private readonly aviso = inject(MatSnackBar);
  private readonly auth = inject(AuthService);

  protected readonly colunas = ['nome', 'login', 'nivel', 'situacao', 'acoes'];
  protected readonly usuarios = signal<Usuario[]>([]);
  protected readonly carregando = signal(false);

  /** O id de quem esta logado, para nao oferecer "desativar" em si mesmo. */
  protected readonly meuId = this.auth.perfil()?.id ?? null;

  constructor() {
    this.carregar();
  }

  protected carregar(): void {
    this.carregando.set(true);

    this.service.listar().subscribe({
      next: (lista) => {
        this.usuarios.set(lista);
        this.carregando.set(false);
      },
      error: () => this.carregando.set(false),
    });
  }

  protected abrirFormulario(): void {
    this.dialog.open(UsuarioForm, { autoFocus: 'first-tabbable' })
      .afterClosed()
      .subscribe((criado?: Usuario) => {
        if (criado) {
          this.aviso.open('Usuario criado. Agora libere as telas dele.', 'Fechar', { duration: 5000 });
          this.carregar();
          // Emenda direto nas permissoes: um usuario sem tela nenhuma nao ve nada,
          // e esquecer esse passo e o erro mais facil de cometer aqui.
          this.abrirPermissoes(criado);
        }
      });
  }

  protected abrirPermissoes(usuario: Usuario): void {
    this.dialog.open(PermissoesForm, { data: usuario, autoFocus: 'first-tabbable' })
      .afterClosed()
      .subscribe((salvou?: boolean) => {
        if (salvou) {
          this.aviso.open('Permissoes de ' + usuario.nome + ' atualizadas', 'Fechar', { duration: 3000 });
        }
      });
  }

  protected redefinirSenha(usuario: Usuario): void {
    this.dialog.open(RedefinirSenhaForm, { data: usuario, autoFocus: 'first-tabbable' })
      .afterClosed()
      .subscribe((trocou?: boolean) => {
        if (trocou) {
          this.aviso.open('Senha de ' + usuario.nome + ' trocada', 'Fechar', { duration: 4000 });
        }
      });
  }

  protected inativar(usuario: Usuario): void {
    this.service.inativar(usuario.id).subscribe({
      next: () => {
        this.aviso.open('Acesso de ' + usuario.nome + ' revogado', 'Fechar', { duration: 3000 });
        this.carregar();
      },
    });
  }

  protected reativar(usuario: Usuario): void {
    this.service.reativar(usuario.id).subscribe({
      next: () => {
        this.aviso.open('Acesso de ' + usuario.nome + ' devolvido', 'Fechar', { duration: 3000 });
        this.carregar();
      },
    });
  }
}
