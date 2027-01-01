import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';

import { AuthService } from '../../core/auth/auth.service';
import { DashboardService } from '../../core/api/dashboard.service';
import { CodigoTela, Dashboard } from '../../core/models/api.models';
import { apenasHora, paraDataIso } from '../../core/util/data';

interface AcaoRapida {
  titulo: string;
  icone: string;
  rota: string;
  tela: CodigoTela;
  /** Manda o formulario ja abrir na tela de destino (ver "novo" na Agenda e em Clientes). */
  abrirNovo?: boolean;
}

const ACOES: AcaoRapida[] = [
  { titulo: 'Novo cliente', icone: 'person_add', rota: '/clientes', tela: 'CLIENTES', abrirNovo: true },
  { titulo: 'Novo agendamento', icone: 'event_available', rota: '/agenda', tela: 'AGENDA', abrirNovo: true },
  { titulo: 'Ver financeiro', icone: 'account_balance_wallet', rota: '/financeiro', tela: 'FINANCEIRO' },
  { titulo: 'Vendas do dia', icone: 'point_of_sale', rota: '/vendas', tela: 'VENDAS' },
];

/**
 * Painel inicial.
 *
 * Tudo vem de uma chamada so ao /dashboard, e os blocos que o usuario nao pode ver
 * chegam nulos - por isso cada pedaco da tela e condicional em vez de existir sempre
 * e ficar zerado. Quem so tem a tela da Agenda abre o app e ve a agenda dele, sem
 * cartao de faturamento nenhum.
 *
 * O seletor de profissional segue o papel: o funcionario COMUM amarrado a um
 * profissional nem ve o seletor (podeTrocarProfissional vem falso do backend);
 * dono e MASTER trocam a vontade.
 */
@Component({
  selector: 'app-inicio',
  imports: [
    CurrencyPipe, DatePipe, ReactiveFormsModule, MatIconModule, MatButtonModule,
    MatFormFieldModule, MatSelectModule, MatProgressBarModule, MatTooltipModule,
  ],
  templateUrl: './inicio.html',
  styleUrl: './inicio.scss',
})
export class Inicio {

  private readonly service = inject(DashboardService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly perfil = this.auth.perfil;
  protected readonly painel = signal<Dashboard | null>(null);
  protected readonly carregando = signal(true);
  protected readonly erro = signal<string | null>(null);
  protected readonly dia = signal(new Date());

  /**
   * Comeca NULO de proposito: na primeira carga o parametro nem vai na URL, e quem
   * escolhe e o backend (o profissional do proprio usuario, se houver vinculo). Depois
   * da resposta o seletor se ajusta ao que valeu. O 0 e o "Todos" pedido pela tela.
   */
  protected readonly filtroDeProfissional = new FormControl<number | null>(null);

  protected readonly apenasHora = apenasHora;

  protected readonly acoes = computed(() => {
    this.perfil();
    // Atalho que cadastra exige permissao de editar: para quem so ve, o formulario nem
    // abriria na tela de destino, e o botao pareceria quebrado.
    return ACOES.filter((acao) => this.auth.podeVisualizar(acao.tela)
      && (!acao.abrirNovo || this.auth.podeEditar(acao.tela)));
  });

  /** Manha, tarde ou noite - so para a tela nao abrir com um "Ola" seco. */
  protected readonly saudacao = computed(() => {
    const hora = new Date().getHours();
    if (hora < 12) {
      return 'Bom dia';
    }
    return hora < 18 ? 'Boa tarde' : 'Boa noite';
  });

  /** O que ainda esta por vir hoje. Em outro dia, a lista inteira. */
  protected readonly proximos = computed(() => {
    const agenda = this.painel()?.agendaDoDia ?? [];
    const pendentes = agenda.filter((a) => a.status !== 'CANCELADO' && a.status !== 'FALTOU');

    if (!this.ehHoje()) {
      return pendentes.slice(0, 5);
    }
    const agora = new Date();
    return pendentes.filter((a) => new Date(a.inicio) >= agora).slice(0, 5);
  });

  /** Altura das barras do grafico. A maior fica com 100%; sem venda, todas ficam rentes. */
  protected readonly maiorFaturamento = computed(() => {
    const horas = this.painel()?.faturamentoPorHora ?? [];
    return horas.reduce((maior, h) => Math.max(maior, h.total), 0);
  });

  constructor() {
    this.filtroDeProfissional.valueChanges.subscribe(() => this.carregar());
    this.carregar();
  }

  protected carregar(): void {
    this.carregando.set(true);
    this.erro.set(null);

    this.service.carregar(this.dataIso(), this.filtroDeProfissional.value).subscribe({
      next: (dados) => {
        this.painel.set(dados);
        // O backend pode ignorar o filtro pedido (funcionario preso na propria agenda)
        // ou escolher um sozinho na primeira carga: o seletor acompanha o que valeu.
        const aplicado = dados.profissionalId ?? 0;
        if (aplicado !== this.filtroDeProfissional.value) {
          this.filtroDeProfissional.setValue(aplicado, { emitEvent: false });
        }
        this.carregando.set(false);
      },
      error: () => {
        this.erro.set('Não consegui carregar o painel agora.');
        this.carregando.set(false);
      },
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

  protected ehHoje(): boolean {
    return this.dataIso() === this.dataIso(new Date());
  }

  protected executar(acao: AcaoRapida): void {
    this.router.navigate([acao.rota], acao.abrirNovo ? { queryParams: { novo: 1 } } : {});
  }

  /** "Ver agenda completa": abre a Agenda ja no dia que o painel esta mostrando. */
  protected abrirAgendaDoDia(): void {
    this.router.navigate(['/agenda'], { queryParams: { dia: this.dataIso() } });
  }

  /** Percentual da barra no grafico, ja limitado para a menor ainda aparecer. */
  protected alturaDaBarra(total: number): string {
    const maior = this.maiorFaturamento();
    if (maior <= 0) {
      return '2%';
    }
    return Math.max(2, Math.round((total / maior) * 100)) + '%';
  }

  protected rotuloDoStatus(status: string): string {
    switch (status) {
      case 'AGENDADO': return 'Agendado';
      case 'CONFIRMADO': return 'Em andamento';
      case 'CONCLUIDO': return 'Concluído';
      case 'CANCELADO': return 'Cancelado';
      case 'FALTOU': return 'Faltou';
      default: return status;
    }
  }

  private dataIso(dia: Date = this.dia()): string {
    return paraDataIso(dia);
  }
}
