import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, distinctUntilChanged, of, startWith, switchMap } from 'rxjs';

import {
  Agendamento, FormaPagamento, Produto, Servico, TipoItemVenda, Venda,
} from '../../core/models/api.models';
import { Assinatura, PacoteService } from '../../core/api/pacote.service';
import { PessoaService } from '../../core/api/pessoa.service';
import { ProdutoService } from '../../core/api/produto.service';
import { ProfissionalService } from '../../core/api/profissional.service';
import { ServicoService } from '../../core/api/servico.service';
import { ItemDeVendaRequest, VendaRequest, VendaService } from '../../core/api/venda.service';
import { centavos } from '../../core/util/dinheiro';
import { mensagemDeErro } from '../../core/util/erro';
import { mostrarPendencias } from '../../core/util/pendencias';
import { MascaraDinheiro } from '../../core/util/mascara-dinheiro';
import { RotuloPipe } from '../../core/util/rotulo';

export interface DadosDaComanda {
  /** Quando vem de um horario marcado, a comanda ja abre preenchida e o conclui ao salvar. */
  agendamento?: Agendamento;
}

interface Opcao {
  id: number;
  nome: string;
}

/** O pacote do cliente que cobre um item, e por que nao da para usar (nulo = da). */
interface Cobertura {
  assinatura: Assinatura;
  impedimento: string | null;
}

/**
 * Comanda: o que foi feito, por quem, e como foi pago.
 *
 * Os totais mostrados aqui sao previa para o operador conferir - quem calcula de
 * verdade e o backend, que soma os itens e abate o desconto. Nunca mandamos total.
 */
@Component({
  selector: 'app-comanda',
  imports: [
    CurrencyPipe, ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule,
    MatButtonModule, MatSelectModule, MatIconModule, MatCheckboxModule,
    MascaraDinheiro,
    RotuloPipe,
  ],
  templateUrl: './comanda.html',
  styleUrl: './comanda.scss',
})
export class Comanda {

  private readonly fb = inject(FormBuilder);
  private readonly service = inject(VendaService);
  private readonly pessoaService = inject(PessoaService);
  private readonly profissionalService = inject(ProfissionalService);
  private readonly servicoService = inject(ServicoService);
  private readonly produtoService = inject(ProdutoService);
  private readonly pacoteService = inject(PacoteService);
  private readonly dialog = inject(MatDialogRef<Comanda>);

  protected readonly dados = inject<DadosDaComanda>(MAT_DIALOG_DATA, { optional: true }) ?? {};

  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);
  // Quem veio do horario marcado ja aparece pelo nome, antes de as listas chegarem.
  protected readonly clientes = signal<Opcao[]>(this.dados.agendamento
    ? [{ id: this.dados.agendamento.clienteId, nome: this.dados.agendamento.clienteNome }] : []);
  protected readonly profissionais = signal<Opcao[]>(this.dados.agendamento
    ? [{ id: this.dados.agendamento.profissionalId, nome: this.dados.agendamento.profissionalNome }] : []);
  protected readonly assinaturas = signal<Assinatura[]>([]);
  protected readonly servicos = signal<Servico[]>([]);
  protected readonly produtos = signal<Produto[]>([]);

  protected readonly formasDePagamento: FormaPagamento[] =
    ['DINHEIRO', 'PIX', 'DEBITO', 'CREDITO', 'OUTRO'];

  protected readonly formulario = this.fb.nonNullable.group({
    clienteId: [this.dados.agendamento?.clienteId ?? null as number | null],
    profissionalId: [this.dados.agendamento?.profissionalId ?? null as number | null, Validators.required],
    desconto: [0, [Validators.min(0)]],
    observacoes: [''],
    permitirEstoqueNegativo: [false],
    itens: this.fb.array<FormGroup>([]),
    /** A ultima forma nunca e digitada: fica sempre com o que falta para fechar o total. */
    pagamentos: this.fb.array<FormGroup>([this.novoPagamento('DINHEIRO')]),
  });

  protected get itens(): FormArray<FormGroup> {
    return this.formulario.controls.itens;
  }

  protected get pagamentos(): FormArray<FormGroup> {
    return this.formulario.controls.pagamentos;
  }

  /** Recalcula a previa a cada mudanca de item ou desconto. */
  private readonly valores = toSignal(this.formulario.valueChanges, {
    initialValue: this.formulario.getRawValue(),
  });

  protected readonly subtotal = computed(() => {
    this.valores();
    return this.itens.controls.reduce((soma, item) => {
      const preco = item.get('assinaturaId')?.value ? 0 : Number(item.get('precoUnitario')?.value ?? 0);
      const qtd = Number(item.get('quantidade')?.value ?? 0);
      return soma + preco * qtd;
    }, 0);
  });

  protected readonly total = computed(() => {
    const desconto = Number(this.valores().desconto ?? 0);
    return centavos(this.subtotal() - desconto);
  });

  /** O que sobra para a ultima forma de pagamento. */
  protected readonly restante = computed(() => {
    this.valores();
    const digitado = this.pagamentos.controls.slice(0, -1)
      .reduce((soma, p) => soma + Number(p.get('valor')?.value ?? 0), 0);
    return centavos(this.total() - digitado);
  });

  protected readonly divisaoInvalida = computed(() => {
    this.valores();
    return this.total() > 0 && (this.restante() <= 0
      || this.pagamentos.controls.slice(0, -1).some((p) => Number(p.get('valor')?.value ?? 0) <= 0));
  });

  /** Desconto maior que os itens e 400 no backend; avisamos antes de tentar. */
  protected readonly descontoExcessivo = computed(() => this.total() < 0);

  constructor() {
    this.pessoaService.listar({ tipo: 'CLIENTE', tamanho: 500 })
      .subscribe({ next: (p) => this.clientes.set(p.conteudo) });
    this.profissionalService.listar()
      .subscribe({ next: (lista) => this.profissionais.set(lista) });
    this.servicoService.listar()
      .subscribe({ next: (lista) => this.servicos.set(lista) });
    this.produtoService.listar()
      .subscribe({ next: (lista) => this.produtos.set(lista) });

    this.adicionarItem('SERVICO');
    const agendamento = this.dados.agendamento;
    if (agendamento) {
      this.servicos.set([{ id: agendamento.servicoId, nome: agendamento.servicoNome,
        preco: agendamento.servicoPreco } as Servico]);
      this.itens.at(0).patchValue({
        referenciaId: agendamento.servicoId, precoUnitario: agendamento.servicoPreco,
      });
    }

    this.formulario.controls.clienteId.valueChanges.pipe(
      startWith(this.formulario.controls.clienteId.value),
      distinctUntilChanged(),
      switchMap((id) => {
        // O pacote do cliente anterior nao pode sobrar na comanda do proximo.
        this.assinaturas.set([]);
        this.itens.controls.forEach((item) => item.get('assinaturaId')?.setValue(null));
        return id === null ? of([]) : this.pacoteService.doCliente(id).pipe(catchError(() => of([])));
      }),
    ).subscribe((lista) => {
      this.assinaturas.set(lista);
      this.itens.controls.forEach((item) => this.aplicarPacote(item));
    });
  }

  protected adicionarItem(tipo: TipoItemVenda): void {
    this.itens.push(this.fb.group({
      tipo: [tipo],
      referenciaId: [null as number | null, Validators.required],
      // O backend recusa acima de 999; melhor o usuario saber aqui do que no erro.
      quantidade: [1, [Validators.required, Validators.min(1), Validators.max(999)]],
      precoUnitario: [0, [Validators.required, Validators.min(0)]],
      assinaturaId: [null as number | null],
    }));
  }

  private novoPagamento(forma: FormaPagamento): FormGroup {
    return this.fb.group({ forma: [forma], valor: [null as number | null] });
  }

  protected dividirPagamento(): void {
    this.pagamentos.push(this.novoPagamento('PIX'));
  }

  protected removerPagamento(indice: number): void {
    this.pagamentos.removeAt(indice);
  }

  /** Nulo quando nenhum pacote do cliente cobre o servico do item. */
  protected cobertura(item: FormGroup): Cobertura | null {
    if (item.get('tipo')?.value !== 'SERVICO') {
      return null;
    }
    const servicoId = item.get('referenciaId')?.value as number | null;
    const emUso = item.get('assinaturaId')?.value as number | null;
    const opcoes = this.assinaturas()
      .filter((a) => a.servicos.some((s) => s.id === servicoId))
      .filter((a) => emUso === null || a.id === emUso)
      .map((assinatura) => ({ assinatura, impedimento: this.impedimento(assinatura, item) }));
    return opcoes.find((o) => o.impedimento === null) ?? opcoes[0] ?? null;
  }

  private impedimento(assinatura: Assinatura, item: FormGroup): string | null {
    if (assinatura.situacao.motivoDoBloqueio) {
      return assinatura.situacao.motivoDoBloqueio;
    }
    if (assinatura.situacao.saldo === null) {
      return null;
    }
    // Os outros itens desta mesma comanda tambem gastam o saldo.
    const nosOutros = this.itens.controls
      .filter((i) => i !== item && i.get('assinaturaId')?.value === assinatura.id)
      .reduce((soma, i) => soma + Number(i.get('quantidade')?.value ?? 0), 0);
    const disponivel = assinatura.situacao.saldo - nosOutros;
    return disponivel >= Number(item.get('quantidade')?.value ?? 0)
      ? null : 'só tem ' + Math.max(disponivel, 0) + ' uso(s) disponível(is)';
  }

  /** Quem tem pacote espera usar: ja vem marcado, e da para desmarcar. */
  private aplicarPacote(item: FormGroup): void {
    item.get('assinaturaId')?.setValue(null);
    const cobertura = this.cobertura(item);
    if (cobertura && cobertura.impedimento === null) {
      item.get('assinaturaId')?.setValue(cobertura.assinatura.id);
    }
  }

  protected alternarPacote(item: FormGroup, assinatura: Assinatura, usar: boolean): void {
    item.get('assinaturaId')?.setValue(usar ? assinatura.id : null);
  }

  protected pacoteEstourado(item: FormGroup): boolean {
    return item.get('assinaturaId')?.value !== null && this.cobertura(item)?.impedimento !== null;
  }

  protected removerItem(indice: number): void {
    this.itens.removeAt(indice);
  }

  /** Ao escolher o item, traz o preco de tabela - que o operador ainda pode mudar. */
  protected aoEscolherReferencia(item: FormGroup): void {
    const tipo = item.get('tipo')?.value as TipoItemVenda;
    const id = item.get('referenciaId')?.value as number | null;
    if (id === null) {
      return;
    }

    const preco = tipo === 'SERVICO'
      ? this.servicos().find((s) => s.id === id)?.preco
      : this.produtos().find((p) => p.id === id)?.precoVenda;

    item.get('precoUnitario')?.setValue(preco ?? 0);
    this.aplicarPacote(item);
  }

  /** Trocar servico/produto zera a referencia: as listas sao diferentes. */
  protected aoTrocarTipo(item: FormGroup): void {
    item.get('referenciaId')?.setValue(null);
    item.get('precoUnitario')?.setValue(0);
    item.get('assinaturaId')?.setValue(null);
  }

  protected estoqueDoProduto(item: FormGroup): number | null {
    if (item.get('tipo')?.value !== 'PRODUTO') {
      return null;
    }
    const id = item.get('referenciaId')?.value as number | null;
    return id === null ? null : this.produtos().find((p) => p.id === id)?.estoque ?? null;
  }

  /**
   * Avisa antes de tentar salvar: o backend devolve 409 quando falta saldo, e
   * descobrir isso so depois de preencher a comanda inteira e irritante.
   */
  protected faltaEstoque(item: FormGroup): boolean {
    const estoque = this.estoqueDoProduto(item);
    if (estoque === null) {
      return false;
    }
    return estoque < Number(item.get('quantidade')?.value ?? 0);
  }

  protected salvar(): void {
    if (this.formulario.invalid || this.descontoExcessivo() || this.divisaoInvalida()
        || this.itens.controls.some((item) => this.pacoteEstourado(item))) {
      mostrarPendencias(this.formulario);
      return;
    }

    this.salvando.set(true);
    this.erro.set(null);

    const valores = this.formulario.getRawValue();
    const itens: ItemDeVendaRequest[] = this.itens.controls.map((item) => {
      const tipo = item.get('tipo')?.value as TipoItemVenda;
      const id = Number(item.get('referenciaId')?.value);
      const assinaturaId = item.get('assinaturaId')?.value as number | null;
      return {
        ...(tipo === 'SERVICO' ? { servicoId: id } : { produtoId: id }),
        quantidade: Number(item.get('quantidade')?.value),
        precoUnitario: assinaturaId ? 0 : Number(item.get('precoUnitario')?.value),
        assinaturaId,
      };
    });
    const ultimo = this.pagamentos.length - 1;
    const pagamentos = this.total() === 0 ? [] : this.pagamentos.controls.map((p, i) => ({
      formaPagamento: p.get('forma')?.value as FormaPagamento,
      valor: i === ultimo ? this.restante() : centavos(Number(p.get('valor')?.value)),
    }));

    const corpo: VendaRequest = {
      clienteId: valores.clienteId,
      profissionalId: valores.profissionalId,
      agendamentoId: this.dados.agendamento?.id ?? null,
      pagamentos,
      desconto: Number(valores.desconto),
      observacoes: valores.observacoes.trim() || null,
      permitirEstoqueNegativo: valores.permitirEstoqueNegativo,
      itens,
    };

    this.service.criar(corpo).subscribe({
      next: (venda: Venda) => this.dialog.close(venda),
      error: (falha: HttpErrorResponse) => {
        this.salvando.set(false);
        // 409 de estoque insuficiente, 400 de desconto maior que o subtotal...
        this.erro.set(mensagemDeErro(falha, 'Não consegui lançar a venda.'));
      },
    });
  }
}
