import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTabsModule } from '@angular/material/tabs';
import { MatTooltipModule } from '@angular/material/tooltip';
import { provideDataBrasileira } from '../../core/i18n/data-pt-br';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { AuthService } from '../../core/auth/auth.service';
import { ProfissionalService } from '../../core/api/profissional.service';
import { RelatorioService } from '../../core/api/relatorio.service';
import { LinhaDaVenda, Profissional, RelatorioDeProdutos, RelatorioDeVendas } from '../../core/models/api.models';
import { paraDataIso } from '../../core/util/data';
import { baixarCsv, dataHoraParaCsv, dataParaCsv, numeroParaCsv } from '../../core/util/csv';
import { RelatorioAgendaAba } from './relatorio-agenda';
import { RelatorioClientesAba } from './relatorio-clientes';
import { RelatorioComissoesAba } from './relatorio-comissoes';
import { RelatorioFinanceiroAba } from './relatorio-financeiro';
import { RotuloPipe, rotulo } from '../../core/util/rotulo';

/** Vazia = tudo saiu do pacote mensal. */
function formasDaLinha(linha: LinhaDaVenda): string {
  return linha.formasPagamento.join(' + ') || 'PACOTE';
}

/**
 * Relatorios em abas. Produtos e vendas moram aqui; comissoes, financeiro, clientes e
 * agenda tem cada um o seu componente.
 *
 * Cada aba carrega sozinha, na primeira vez que e aberta - abrir a tela nao deve disparar
 * uma consulta de um ano de vendas que talvez ninguem va olhar.
 *
 * Os numeros exibidos vem TODOS do backend, inclusive totais e percentuais. A tela so
 * formata. Relatorio e coisa que se leva para o contador: se a soma do rodape fosse feita
 * aqui, ela poderia discordar da tabela em cima por um arredondamento de JavaScript.
 */
@Component({
  selector: 'app-relatorios',
  providers: [provideDataBrasileira()],
  imports: [
    CurrencyPipe, DatePipe, DecimalPipe, ReactiveFormsModule, MatCardModule, MatTabsModule,
    MatButtonModule, MatIconModule, MatFormFieldModule, MatInputModule, MatSelectModule,
    MatDatepickerModule, MatProgressBarModule, MatSlideToggleModule, MatTooltipModule,
    RelatorioComissoesAba, RelatorioFinanceiroAba, RelatorioClientesAba, RelatorioAgendaAba,
    RotuloPipe,
  ],
  templateUrl: './relatorios.html',
  styleUrl: './relatorios.scss',
})
export class Relatorios {

  private readonly service = inject(RelatorioService);
  private readonly profissionalService = inject(ProfissionalService);
  private readonly auth = inject(AuthService);

  protected readonly produtos = signal<RelatorioDeProdutos | null>(null);
  protected readonly vendas = signal<RelatorioDeVendas | null>(null);
  protected readonly carregandoProdutos = signal(false);
  protected readonly carregandoVendas = signal(false);
  protected readonly profissionais = signal<Profissional[]>([]);

  protected readonly busca = new FormControl('', { nonNullable: true });
  protected readonly incluirInativos = signal(false);
  protected readonly apenasEstoqueBaixo = signal(false);

  protected readonly de = signal(primeiroDiaDoMes());
  protected readonly ate = signal(ultimoDiaDoMes());
  protected readonly filtroDeProfissional = new FormControl<number | null>(null);

  /**
   * Funcionario COMUM amarrado a um profissional so ve o proprio movimento - o seletor
   * some porque nao mudaria nada: a trava esta no backend, nao aqui.
   */
  protected readonly presoNaPropriaAgenda = this.auth.presoNaPropriaAgenda();

  /** Mesma regra do backend: estes tres exigem tambem a tela de onde os dados vem. */
  protected readonly podeVerFinanceiro = this.auth.podeVisualizar('FINANCEIRO');
  protected readonly podeVerClientes = this.auth.podeVisualizar('CLIENTES');
  protected readonly podeVerAgenda = this.auth.podeVisualizar('AGENDA');

  /** So ha o que exportar depois que o relatorio carregou e trouxe alguma linha. */
  protected readonly temProdutos = computed(() => (this.produtos()?.linhas.length ?? 0) > 0);
  protected readonly temVendas = computed(() => (this.vendas()?.linhas.length ?? 0) > 0);

  constructor() {
    if (!this.presoNaPropriaAgenda) {
      this.profissionalService.listar()
        .subscribe({ next: (lista) => this.profissionais.set(lista) });
    }

    this.busca.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe(() => this.carregarProdutos());

    this.filtroDeProfissional.valueChanges.subscribe(() => this.carregarVendas());

    // A aba de produtos abre primeiro; a de vendas carrega quando o usuario for nela.
    this.carregarProdutos();
  }

  protected aoTrocarAba(indice: number): void {
    if (indice === 1 && this.vendas() === null) {
      this.carregarVendas();
    }
  }

  protected carregarProdutos(): void {
    this.carregandoProdutos.set(true);

    this.service.produtos(
      this.busca.value.trim() || undefined, this.incluirInativos(), this.apenasEstoqueBaixo(),
    ).subscribe({
      next: (dados) => {
        this.produtos.set(dados);
        this.carregandoProdutos.set(false);
      },
      error: () => this.carregandoProdutos.set(false),
    });
  }

  protected carregarVendas(): void {
    this.carregandoVendas.set(true);

    this.service.vendas(
      paraDataIso(this.de()), paraDataIso(this.ate()), this.filtroDeProfissional.value,
    ).subscribe({
      next: (dados) => {
        this.vendas.set(dados);
        this.carregandoVendas.set(false);
      },
      error: () => this.carregandoVendas.set(false),
    });
  }

  protected alternarInativos(mostrar: boolean): void {
    this.incluirInativos.set(mostrar);
    this.carregarProdutos();
  }

  protected alternarEstoqueBaixo(somenteBaixo: boolean): void {
    this.apenasEstoqueBaixo.set(somenteBaixo);
    this.carregarProdutos();
  }

  protected escolherDe(data: Date | null): void {
    if (data) {
      this.de.set(data);
      this.carregarVendas();
    }
  }

  protected escolherAte(data: Date | null): void {
    if (data) {
      this.ate.set(data);
      this.carregarVendas();
    }
  }

  protected mesCorrente(): void {
    this.de.set(primeiroDiaDoMes());
    this.ate.set(ultimoDiaDoMes());
    this.carregarVendas();
  }

  protected mesAnterior(): void {
    const inicio = primeiroDiaDoMes();
    inicio.setMonth(inicio.getMonth() - 1);
    const fim = new Date(inicio.getFullYear(), inicio.getMonth() + 1, 0);
    this.de.set(inicio);
    this.ate.set(fim);
    this.carregarVendas();
  }

  protected exportarProdutos(): void {
    const relatorio = this.produtos();
    if (!relatorio) {
      return;
    }

    baixarCsv(`produtos-${paraDataIso(new Date())}.csv`, [
      {
        cabecalho: ['Produto', 'Código de barras', 'Custo', 'Venda', 'Margem', 'Margem %',
                    'Estoque', 'Estoque mínimo', 'Valor ao custo', 'Valor à venda', 'Situação'],
        linhas: relatorio.linhas.map((l) => [
          l.nome, l.codigoBarras ?? '', numeroParaCsv(l.precoCusto), numeroParaCsv(l.precoVenda),
          numeroParaCsv(l.margem), numeroParaCsv(l.margemPercentual), l.estoque, l.estoqueMinimo,
          numeroParaCsv(l.valorAoCusto), numeroParaCsv(l.valorAVenda),
          l.ativo ? (l.estoqueBaixo ? 'Ativo - estoque baixo' : 'Ativo') : 'Inativo',
        ]),
      },
      {
        titulo: 'Totais',
        cabecalho: ['Produtos', 'Ativos', 'Inativos', 'Estoque baixo', 'Sem estoque',
                    'Unidades', 'Valor ao custo', 'Valor à venda', 'Lucro potencial'],
        linhas: [[
          relatorio.totais.produtos, relatorio.totais.ativos, relatorio.totais.inativos,
          relatorio.totais.comEstoqueBaixo, relatorio.totais.semEstoque,
          relatorio.totais.unidadesEmEstoque, numeroParaCsv(relatorio.totais.valorAoCusto),
          numeroParaCsv(relatorio.totais.valorAVenda), numeroParaCsv(relatorio.totais.lucroPotencial),
        ]],
      },
    ]);
  }

  protected readonly formasDaLinha = formasDaLinha;

  protected exportarVendas(): void {
    const r = this.vendas();
    if (!r) {
      return;
    }

    baixarCsv(`vendas-${r.de}-a-${r.ate}.csv`, [
      {
        titulo: `Movimentação de vendas - ${dataParaCsv(r.de)} a ${dataParaCsv(r.ate)}`
          + (r.profissionalNome ? ` - ${r.profissionalNome}` : ''),
        cabecalho: ['Venda', 'Data', 'Cliente', 'Profissional', 'Pagamento', 'Itens',
                    'Subtotal', 'Desconto', 'Total', 'Custo', 'Lucro'],
        linhas: r.linhas.map((l) => [
          l.id, dataHoraParaCsv(l.dataHora), l.clienteNome ?? 'Avulso', l.profissionalNome,
          formasDaLinha(l), l.quantidadeItens, numeroParaCsv(l.subtotal),
          numeroParaCsv(l.desconto), numeroParaCsv(l.total), numeroParaCsv(l.custoTotal),
          numeroParaCsv(l.lucroBruto),
        ]),
      },
      {
        titulo: 'Totais',
        cabecalho: ['Vendas', 'Total', 'Desconto', 'Custo', 'Taxa da maquininha', 'Lucro', 'Ticket médio',
                    'Usos de pacote', 'Margem %', 'Canceladas', 'Valor cancelado'],
        linhas: [[
          r.totais.vendas, numeroParaCsv(r.totais.total), numeroParaCsv(r.totais.desconto),
          numeroParaCsv(r.totais.custo), numeroParaCsv(r.totais.taxas), numeroParaCsv(r.totais.lucro),
          numeroParaCsv(r.totais.ticketMedio), r.totais.usosDePacote,
          numeroParaCsv(r.totais.margemPercentual),
          r.totais.canceladas, numeroParaCsv(r.totais.valorCancelado),
        ]],
      },
      {
        titulo: 'Por forma de pagamento',
        cabecalho: ['Forma', 'Vendas', 'Total', '% do faturamento'],
        linhas: r.porFormaPagamento.map((q) => [
          rotulo(q.formaPagamento), q.quantidade, numeroParaCsv(q.total), numeroParaCsv(q.percentual, 1),
        ]),
      },
      {
        titulo: 'Por profissional',
        cabecalho: ['Profissional', 'Vendas', 'Total', 'Lucro', 'Ticket médio'],
        linhas: r.porProfissional.map((q) => [
          q.nome, q.quantidade, numeroParaCsv(q.total), numeroParaCsv(q.lucro),
          numeroParaCsv(q.ticketMedio),
        ]),
      },
      {
        titulo: 'Por dia',
        cabecalho: ['Dia', 'Vendas', 'Total'],
        linhas: r.porDia.map((q) => [dataParaCsv(q.data), q.quantidade, numeroParaCsv(q.total)]),
      },
      {
        titulo: 'Itens mais vendidos',
        cabecalho: ['Tipo', 'Descrição', 'Quantidade', 'Total'],
        linhas: r.itensMaisVendidos.map((i) => [
          i.tipo, i.descricao, i.quantidade, numeroParaCsv(i.total),
        ]),
      },
    ]);
  }

  /** Altura da barra no grafico de vendas por dia. */
  protected alturaDaBarra(total: number): string {
    const maior = Math.max(...(this.vendas()?.porDia.map((d) => Number(d.total)) ?? [0]), 0);
    if (maior <= 0) {
      return '2%';
    }
    return Math.max(2, Math.round((Number(total) / maior) * 100)) + '%';
  }
}

function primeiroDiaDoMes(): Date {
  const hoje = new Date();
  return new Date(hoje.getFullYear(), hoje.getMonth(), 1);
}

function ultimoDiaDoMes(): Date {
  const hoje = new Date();
  return new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0);
}
