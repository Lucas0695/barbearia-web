import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';

import { AuthService } from '../../core/auth/auth.service';
import { ProfissionalService } from '../../core/api/profissional.service';
import { UsuarioService } from '../../core/api/usuario.service';
import { Profissional } from '../../core/models/api.models';
import { formatarTelefone } from '../../core/util/telefone';
import { ProfissionalForm } from './profissional-form';

@Component({
  selector: 'app-profissionais',
  imports: [
    MatCardModule, MatTableModule, MatButtonModule, MatIconModule, MatProgressBarModule,
    MatSlideToggleModule, MatTooltipModule, MatDialogModule,
  ],
  templateUrl: './profissionais.html',
})
export class Profissionais {

  private readonly service = inject(ProfissionalService);
  private readonly usuarioService = inject(UsuarioService);
  private readonly dialog = inject(MatDialog);
  private readonly aviso = inject(MatSnackBar);
  private readonly auth = inject(AuthService);

  protected readonly colunas = ['nome', 'telefone', 'login', 'comissao', 'situacao', 'acoes'];
  protected readonly profissionais = signal<Profissional[]>([]);
  protected readonly carregando = signal(false);
  protected readonly incluirInativos = signal(false);

  /** usuarioId -> nome, para a coluna de login mostrar quem e em vez de um numero. */
  protected readonly nomesDeUsuario = signal<Map<number, string>>(new Map());

  protected readonly podeEditar = this.auth.podeEditar('PROFISSIONAIS');
  protected readonly formatarTelefone = formatarTelefone;

  constructor() {
    this.usuarioService.listar().subscribe({
      next: (lista) => this.nomesDeUsuario.set(new Map(lista.map((u) => [u.id, u.nome]))),
      error: () => this.nomesDeUsuario.set(new Map()),
    });

    this.carregar();
  }

  protected carregar(): void {
    this.carregando.set(true);

    this.service.listar(this.incluirInativos()).subscribe({
      next: (lista) => {
        this.profissionais.set(lista);
        this.carregando.set(false);
      },
      error: () => this.carregando.set(false),
    });
  }

  protected alternarInativos(mostrar: boolean): void {
    this.incluirInativos.set(mostrar);
    this.carregar();
  }

  protected nomeDoLogin(usuarioId: number | null): string {
    if (usuarioId === null) {
      return 'Sem login';
    }
    return this.nomesDeUsuario().get(usuarioId) ?? 'Usuário ' + usuarioId;
  }

  protected abrirFormulario(profissional: Profissional | null): void {
    this.dialog.open(ProfissionalForm, { data: profissional, autoFocus: 'first-tabbable' })
      .afterClosed()
      .subscribe((salvo?: Profissional) => {
        if (salvo) {
          this.aviso.open(profissional ? 'Profissional atualizado' : 'Profissional cadastrado',
            'Fechar', { duration: 3000 });
          this.carregar();
        }
      });
  }

  /** Exclusao logica: preserva a agenda e as vendas lancadas no nome dele. */
  protected inativar(profissional: Profissional): void {
    this.service.inativar(profissional.id).subscribe({
      next: () => {
        this.aviso.open(profissional.nome + ' foi desativado', 'Fechar', { duration: 3000 });
        this.carregar();
      },
    });
  }

  protected reativar(profissional: Profissional): void {
    this.service.reativar(profissional.id).subscribe({
      next: () => {
        this.aviso.open(profissional.nome + ' foi reativado', 'Fechar', { duration: 3000 });
        this.carregar();
      },
    });
  }
}
