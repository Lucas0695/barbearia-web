import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { CurrencyPipe } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { provideNativeDateAdapter } from '@angular/material/core';

import { AuthService } from '../../core/auth/auth.service';
import { AgendamentoService } from '../../core/api/agendamento.service';
import { ProfissionalService } from '../../core/api/profissional.service';
import { Agendamento, Profissional, StatusAgendamento } from '../../core/models/api.models';
import { apenasHora, paraDataIso } from '../../core/util/data';
import { Comanda, DadosDaComanda } from '../vendas/comanda';
import { AgendamentoForm, DadosDoAgendamento } from './agendamento-form';

/**
 * Agenda do dia, em lista e nao em grade.
 *
 * Grade de horarios fica ilegivel em celular, que e onde o barbeiro vai abrir isso
 * entre um corte e outro. A lista ordenada por hora resolve a mesma pergunta
 * ("o que vem agora?") e cabe na tela.
 */
@Component({
  selector: 'app-agenda',
  providers: [provideNativeDateAdapter()],
  imports: [
    CurrencyPipe, ReactiveFormsModule, MatCardModule, MatButtonModule, MatIconModule,
    MatFormFieldModule, MatInputModule, MatSelectModule, MatDatepickerModule,
    MatProgressBarModule, MatMenuModule, MatTooltipModule, MatDialogModule,
  ],
  templateUrl: './agenda.html',
  styleUrl: './agenda.scss',
})
export class Agenda {

  private readonly service = inject(AgendamentoService);
  private readonly profissionalService = inject(ProfissionalService);
  private readonly dialog = inject(MatDialog);
  private readonly aviso = inject(MatSnackBar);
  private readonly auth = inject(AuthService);

  protected readonly agendamentos = signal<Agendamento[]>([]);
  protected readonly profissionais = signal<Profissional[]>([]);
  protected readonly carregando = signal(false);
  protected readonly dia = signal(new Date());

  /**
   * Ja abre no profissional de quem esta logado, quando ha vinculo: o barbeiro que abre
   * a agenda quer ver os cortes dele, nao os da barbearia inteira. Dono e MASTER podem
   * trocar para qualquer colega; quem nao atende comeca em "Todos".
   */
  protected readonly filtroDeProfissional = new FormControl<number | null>(this.auth.profissionalId());
  protected readonly podeEditar = this.auth.podeEditar('AGENDA');

  /**
   * Funcionario COMUM amarrado a um profissional nao ganha o seletor. Nao e a trava de
   * verdade - essa esta no backend, que ignora o profissionalId de quem esta nessa
   * situacao. Aqui e so nao oferecer um filtro que nao mudaria nada.
   */
  protected readonly presoNaPropriaAgenda = this.auth.presoNaPropriaAgenda();
  protected readonly nomeDoProfissional = this.auth.profissionalNome();

  protected readonly apenasHora = apenasHora;

  /** Cancelados e faltas nao contam no total do dia. */
  protected readonly totalPrevisto = computed(() =>
    this.agendamentos()
      .filter((a) => a.status !== 'CANCELADO' && a.status !== 'FALTOU')
      .reduce((soma, a) => soma + a.servicoPreco, 0));

  constructor() {
    // Quem esta preso na propria agenda nao tem a tela de Profissionais liberada:
    // pedir a lista so devolveria 403 e um erro na tela sem motivo.
    if (!this.presoNaPropriaAgenda) {
      this.profissionalService.listar()
        .subscribe({ next: (lista) => this.profissionais.set(lista) });
    }

    // O painel inicial manda "?dia=" e "?novo=1" para emendar direto no que o usuario clicou.
    const parametros = inject(ActivatedRoute).snapshot.queryParamMap;
    const diaPedido = parametros.get('dia');
    if (diaPedido) {
      this.dia.set(new Date(diaPedido + 'T00:00:00'));
    }

    this.filtroDeProfissional.valueChanges.subscribe(() => this.carregar());
    this.carregar();

    if (parametros.get('novo') && this.podeEditar) {
      this.abrirFormulario(null);
    }
  }

  protected carregar(): void {
    this.carregando.set(true);
    const data = paraDataIso(this.dia());

    this.service.listar({
      de: data,
      ate: data,
      profissionalId: this.filtroDeProfissional.value ?? undefined,
    }).subscribe({
      next: (lista) => {
        this.agendamentos.set(lista);
        this.carregando.set(false);
      },
      error: () => this.carregando.set(false),
    });
  }

  protected mudarDia(dias: number): void {
    const novo = new Date(this.dia());
    novo.setDate(novo.getDate() + dias);
    this.dia.set(novo);
    this.carregar();
  }

  protected irParaHoje(): void {
    this.dia.set(new Date());
    this.carregar();
  }

  protected escolherDia(data: Date | null): void {
    if (data) {
      this.dia.set(data);
      this.carregar();
    }
  }

  protected abrirFormulario(agendamento: Agendamento | null): void {
    const dados: DadosDoAgendamento = { agendamento, dia: this.dia() };

    this.dialog.open(AgendamentoForm, { data: dados, autoFocus: 'first-tabbable' })
      .afterClosed()
      .subscribe((salvo?: Agendamento) => {
        if (salvo) {
          this.aviso.open(agendamento ? 'Horario reagendado' : 'Horario marcado', 'Fechar', { duration: 3000 });
          // Reagendar pode jogar o horario para outro dia; volta para o dia do salvo.
          this.dia.set(new Date(salvo.inicio));
          this.carregar();
        }
      });
  }

  /**
   * Abre a comanda ja amarrada ao horario: o backend puxa cliente, profissional e
   * servico dele e o marca como CONCLUIDO sozinho. E o fluxo do balcao - terminou
   * o corte, lanca a venda.
   */
  protected lancarVenda(agendamento: Agendamento): void {
    const dados: DadosDaComanda = { agendamentoId: agendamento.id };

    this.dialog.open(Comanda, { data: dados, autoFocus: 'first-tabbable', maxWidth: '95vw' })
      .afterClosed()
      .subscribe((venda?: unknown) => {
        if (venda) {
          this.aviso.open('Venda lancada e horario concluido', 'Fechar', { duration: 4000 });
          this.carregar();
        }
      });
  }

  protected alterarStatus(agendamento: Agendamento, status: StatusAgendamento): void {
    this.service.alterarStatus(agendamento.id, status).subscribe({
      next: () => {
        this.aviso.open(agendamento.clienteNome + ': ' + this.rotuloDoStatus(status), 'Fechar', { duration: 3000 });
        this.carregar();
      },
    });
  }

  /** DELETE cancela: o horario libera para outro cliente, mas o registro fica. */
  protected cancelar(agendamento: Agendamento): void {
    this.service.cancelar(agendamento.id).subscribe({
      next: () => {
        this.aviso.open('Horario de ' + agendamento.clienteNome + ' cancelado', 'Fechar', { duration: 3000 });
        this.carregar();
      },
    });
  }

  protected rotuloDoStatus(status: StatusAgendamento): string {
    switch (status) {
      case 'AGENDADO': return 'Agendado';
      case 'CONFIRMADO': return 'Confirmado';
      case 'CONCLUIDO': return 'Atendido';
      case 'CANCELADO': return 'Cancelado';
      case 'FALTOU': return 'Faltou';
    }
  }

  protected classeDoStatus(status: StatusAgendamento): string {
    switch (status) {
      case 'CONFIRMADO': return 'confirmado';
      case 'CONCLUIDO': return 'concluido';
      case 'CANCELADO': return 'cancelado';
      case 'FALTOU': return 'faltou';
      default: return 'agendado';
    }
  }
}
