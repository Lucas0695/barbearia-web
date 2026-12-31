import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTabsModule } from '@angular/material/tabs';
import { MatTooltipModule } from '@angular/material/tooltip';

import { AuthService } from '../../core/auth/auth.service';
import { Assinatura, PacoteService, Plano } from '../../core/api/pacote.service';
import { formatarTelefone } from '../../core/util/telefone';
import { AssinaturaDetalhe } from './assinatura-detalhe';
import { AssinaturaForm } from './assinatura-form';
import { PlanoForm } from './plano-form';

type Filtro = 'ATIVA' | 'EM_ATRASO' | 'CANCELADA';

/** Pacote mensal: quem assina, quanto ainda pode usar, quem esta devendo, e os planos a venda. */
@Component({
  selector: 'app-pacotes',
  imports: [
    CurrencyPipe, DatePipe, MatCardModule, MatTabsModule, MatTableModule, MatButtonModule,
    MatIconModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatProgressBarModule,
    MatSlideToggleModule, MatTooltipModule, MatDialogModule,
  ],
  templateUrl: './pacotes.html',
  styles: `
    .aba { padding-top: 1rem; }
    .busca { flex: 1 1 14rem; }
    small { display: block; color: var(--app-texto-fraco); font-size: 0.75rem; }
    .clicavel { cursor: pointer; }
    .clicavel:hover { background: var(--app-cartao-alto); }
  `,
})
export class Pacotes {

  private readonly service = inject(PacoteService);
  private readonly dialog = inject(MatDialog);
  private readonly aviso = inject(MatSnackBar);

  protected readonly podeEditar = inject(AuthService).podeEditar('PACOTES');
  protected readonly formatarTelefone = formatarTelefone;

  protected readonly colunasAssinaturas = ['cliente', 'plano', 'saldo', 'mensalidade', 'acoes'];
  protected readonly colunasPlanos = ['nome', 'servicos', 'usos', 'preco', 'situacao', 'acoes'];

  protected readonly carregando = signal(false);
  protected readonly assinaturas = signal<Assinatura[]>([]);
  protected readonly planos = signal<Plano[]>([]);
  protected readonly filtro = signal<Filtro>('ATIVA');
  protected readonly busca = signal('');
  protected readonly incluirInativos = signal(false);

  protected readonly visiveis = computed(() => {
    const texto = this.busca().trim().toLowerCase();
    return this.assinaturas()
      .filter((a) => this.filtro() !== 'EM_ATRASO' || a.situacao.vencidaDesde !== null)
      .filter((a) => a.clienteNome.toLowerCase().includes(texto));
  });

  constructor() {
    this.carregarAssinaturas();
    this.carregarPlanos();
  }

  protected carregarAssinaturas(): void {
    this.carregando.set(true);
    this.service.listar(this.filtro() === 'CANCELADA' ? 'CANCELADA' : 'ATIVA').subscribe({
      next: (lista) => {
        this.assinaturas.set(lista);
        this.carregando.set(false);
      },
      error: () => this.carregando.set(false),
    });
  }

  protected mudarFiltro(filtro: Filtro): void {
    this.filtro.set(filtro);
    this.carregarAssinaturas();
  }

  protected carregarPlanos(): void {
    this.service.listarPlanos(this.incluirInativos()).subscribe({ next: (lista) => this.planos.set(lista) });
  }

  protected alternarInativos(mostrar: boolean): void {
    this.incluirInativos.set(mostrar);
    this.carregarPlanos();
  }

  protected assinar(): void {
    this.dialog.open(AssinaturaForm, { autoFocus: 'first-tabbable' })
      .afterClosed()
      .subscribe((salvo?: unknown) => {
        if (salvo) {
          this.avisar('Pacote vendido');
          this.carregarAssinaturas();
        }
      });
  }

  /** Recarrega sempre: receber e reajustar acontecem la dentro, sem fechar o dialogo. */
  protected abrir(assinatura: Assinatura): void {
    this.dialog.open(AssinaturaDetalhe, { data: assinatura.id, autoFocus: 'dialog', maxWidth: '95vw' })
      .afterClosed()
      .subscribe(() => this.carregarAssinaturas());
  }

  protected editarPlano(plano: Plano | null): void {
    this.dialog.open(PlanoForm, { data: plano, autoFocus: 'first-tabbable' })
      .afterClosed()
      .subscribe((salvo?: Plano) => {
        if (salvo) {
          this.avisar(plano ? 'Plano atualizado' : 'Plano cadastrado');
          this.carregarPlanos();
          this.carregarAssinaturas();
        }
      });
  }

  /** So sai da lista de venda: quem ja assina continua usando. */
  protected alternarPlano(plano: Plano): void {
    const chamada = plano.ativo ? this.service.inativarPlano(plano.id) : this.service.reativarPlano(plano.id);
    chamada.subscribe({
      next: () => {
        this.avisar(plano.nome + (plano.ativo ? ' nao esta mais a venda' : ' voltou a venda'));
        this.carregarPlanos();
      },
    });
  }

  protected nomesDosServicos(plano: Plano): string {
    return plano.servicos.map((s) => s.nome).join(', ');
  }

  private avisar(texto: string): void {
    this.aviso.open(texto, 'Fechar', { duration: 3000 });
  }
}
