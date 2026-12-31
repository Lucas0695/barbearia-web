import { Component, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatProgressBarModule } from '@angular/material/progress-bar';

import { TelaPermissao, Usuario } from '../../core/models/api.models';
import { ItemDePermissao, UsuarioService } from '../../core/api/usuario.service';

/**
 * Matriz de permissoes: uma linha por tela, com "ver" e "editar".
 *
 * O PUT do backend SUBSTITUI todas as permissoes do usuario, entao mandamos a lista
 * inteira - nao so o que mudou. Telas sem nenhuma marcacao simplesmente nao vao.
 */
@Component({
  selector: 'app-permissoes-form',
  imports: [MatDialogModule, MatButtonModule, MatCheckboxModule, MatProgressBarModule],
  template: `
    <h2 mat-dialog-title>Permissoes de {{ usuario.nome }}</h2>

    <mat-dialog-content>
      @if (carregando()) {
        <mat-progress-bar mode="indeterminate" />
      }

      <table class="matriz">
        <thead>
          <tr>
            <th>Tela</th>
            <th>Ver</th>
            <th>Editar</th>
          </tr>
        </thead>
        <tbody>
          @for (tela of telas(); track tela.telaId) {
            <tr>
              <td>{{ tela.nome }}</td>
              <td>
                <mat-checkbox [checked]="tela.podeVisualizar"
                              (change)="alternarVer(tela, $event.checked)"
                              [attr.aria-label]="'Ver ' + tela.nome" />
              </td>
              <td>
                <mat-checkbox [checked]="tela.podeEditar"
                              (change)="alternarEditar(tela, $event.checked)"
                              [attr.aria-label]="'Editar ' + tela.nome" />
              </td>
            </tr>
          }
        </tbody>
      </table>

      <p class="dica">
        Marcar "editar" liga o "ver" junto - nao da para gravar numa tela que a pessoa
        nem enxerga.
      </p>

      @if (erro()) {
        <p class="erro" role="alert">{{ erro() }}</p>
      }
    </mat-dialog-content>

    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close [disabled]="salvando()">Cancelar</button>
      <button mat-flat-button (click)="salvar()" [disabled]="salvando() || carregando()">
        Salvar
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .matriz {
      width: 100%;
      border-collapse: collapse;
      min-width: min(24rem, 80vw);
    }

    .matriz th,
    .matriz td {
      padding: 0.375rem 0.5rem;
      text-align: left;
      border-bottom: 1px solid var(--mat-sys-outline-variant);
    }

    .matriz th:not(:first-child),
    .matriz td:not(:first-child) {
      width: 4.5rem;
      text-align: center;
    }

    .dica {
      margin: 0.75rem 0 0;
      font-size: 0.8125rem;
      color: var(--mat-sys-on-surface-variant);
    }

    .erro {
      margin: 0.5rem 0 0;
      color: var(--mat-sys-error);
      font-size: 0.875rem;
    }
  `,
})
export class PermissoesForm {

  private readonly service = inject(UsuarioService);
  private readonly dialog = inject(MatDialogRef<PermissoesForm>);

  protected readonly usuario = inject<Usuario>(MAT_DIALOG_DATA);
  protected readonly telas = signal<TelaPermissao[]>([]);
  protected readonly carregando = signal(true);
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);

  constructor() {
    this.service.listarPermissoes(this.usuario.id).subscribe({
      next: (lista) => {
        this.telas.set(lista);
        this.carregando.set(false);
      },
      error: () => this.carregando.set(false),
    });
  }

  protected alternarVer(tela: TelaPermissao, marcado: boolean): void {
    this.atualizar(tela.telaId, {
      podeVisualizar: marcado,
      // Desmarcar "ver" tem que derrubar "editar", senao sobraria um estado que o
      // backend aceita mas que nao significa nada na pratica.
      podeEditar: marcado ? tela.podeEditar : false,
    });
  }

  protected alternarEditar(tela: TelaPermissao, marcado: boolean): void {
    this.atualizar(tela.telaId, {
      podeEditar: marcado,
      podeVisualizar: marcado ? true : tela.podeVisualizar,
    });
  }

  protected salvar(): void {
    this.salvando.set(true);
    this.erro.set(null);

    // So vai o que tem alguma marcacao: o PUT substitui tudo, e mandar linhas
    // zeradas so encheria a tabela de permissao sem efeito nenhum.
    const itens: ItemDePermissao[] = this.telas()
      .filter((tela) => tela.podeVisualizar || tela.podeEditar)
      .map((tela) => ({
        telaId: tela.telaId,
        podeVisualizar: tela.podeVisualizar,
        podeEditar: tela.podeEditar,
      }));

    this.service.definirPermissoes(this.usuario.id, itens).subscribe({
      next: () => this.dialog.close(true),
      error: () => {
        this.salvando.set(false);
        this.erro.set('Nao consegui salvar as permissoes.');
      },
    });
  }

  private atualizar(telaId: number, mudanca: Partial<TelaPermissao>): void {
    this.telas.update((lista) =>
      lista.map((tela) => (tela.telaId === telaId ? { ...tela, ...mudanca } : tela)));
  }
}
