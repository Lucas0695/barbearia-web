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

import {
  Pessoa, ErroApi, FormaPagamento, Produto, Profissional, Servico, TipoItemVenda, Venda,
} from '../../core/models/api.models';
import { PessoaService } from '../../core/api/pessoa.service';
import { ProdutoService } from '../../core/api/produto.service';
import { ProfissionalService } from '../../core/api/profissional.service';
import { ServicoService } from '../../core/api/servico.service';
import { ItemDeVendaRequest, VendaRequest, VendaService } from '../../core/api/venda.service';

export interface DadosDaComanda {
  /** Quando vem de um horario marcado, o backend puxa cliente/profissional/servico. */
  agendamentoId?: number;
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
  private readonly dialog = inject(MatDialogRef<Comanda>);

  protected readonly dados = inject<DadosDaComanda>(MAT_DIALOG_DATA, { optional: true }) ?? {};

  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly clientes = signal<Pessoa[]>([]);
  protected readonly profissionais = signal<Profissional[]>([]);
  protected readonly servicos = signal<Servico[]>([]);
  protected readonly produtos = signal<Produto[]>([]);

  protected readonly formasDePagamento: FormaPagamento[] =
    ['DINHEIRO', 'PIX', 'DEBITO', 'CREDITO', 'OUTRO'];

  protected readonly formulario = this.fb.nonNullable.group({
    clienteId: [null as number | null],
    profissionalId: [null as number | null, Validators.required],
    formaPagamento: ['DINHEIRO' as FormaPagamento, Validators.required],
    desconto: [0, [Validators.min(0)]],
    observacoes: [''],
    permitirEstoqueNegativo: [false],
    itens: this.fb.array<FormGroup>([]),
  });

  protected get itens(): FormArray<FormGroup> {
    return this.formulario.controls.itens;
  }

  /** Recalcula a previa a cada mudanca de item ou desconto. */
  private readonly valores = toSignal(this.formulario.valueChanges, {
    initialValue: this.formulario.getRawValue(),
  });

  protected readonly subtotal = computed(() => {
    this.valores();
    return this.itens.controls.reduce((soma, item) => {
      const preco = Number(item.get('precoUnitario')?.value ?? 0);
      const qtd = Number(item.get('quantidade')?.value ?? 0);
      return soma + preco * qtd;
    }, 0);
  });

  protected readonly total = computed(() => {
    const desconto = Number(this.valores().desconto ?? 0);
    return this.subtotal() - desconto;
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

    // Comanda vinda de um horario marcado nasce sem item: o backend preenche com
    // o servico do agendamento. Acrescentar itens aqui e opcional.
    if (!this.dados.agendamentoId) {
      this.adicionarItem('SERVICO');
    }
  }

  protected adicionarItem(tipo: TipoItemVenda): void {
    this.itens.push(this.fb.group({
      tipo: [tipo],
      referenciaId: [null as number | null, Validators.required],
      // O backend recusa acima de 999; melhor o usuario saber aqui do que no erro.
      quantidade: [1, [Validators.required, Validators.min(1), Validators.max(999)]],
      precoUnitario: [0, [Validators.required, Validators.min(0)]],
    }));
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
  }

  /** Trocar servico/produto zera a referencia: as listas sao diferentes. */
  protected aoTrocarTipo(item: FormGroup): void {
    item.get('referenciaId')?.setValue(null);
    item.get('precoUnitario')?.setValue(0);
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
    if (this.formulario.invalid || this.descontoExcessivo()) {
      this.formulario.markAllAsTouched();
      return;
    }

    this.salvando.set(true);
    this.erro.set(null);

    const valores = this.formulario.getRawValue();
    const itens: ItemDeVendaRequest[] = this.itens.controls.map((item) => {
      const tipo = item.get('tipo')?.value as TipoItemVenda;
      const id = Number(item.get('referenciaId')?.value);
      return {
        ...(tipo === 'SERVICO' ? { servicoId: id } : { produtoId: id }),
        quantidade: Number(item.get('quantidade')?.value),
        precoUnitario: Number(item.get('precoUnitario')?.value),
      };
    });

    const corpo: VendaRequest = {
      clienteId: valores.clienteId,
      profissionalId: valores.profissionalId,
      agendamentoId: this.dados.agendamentoId ?? null,
      formaPagamento: valores.formaPagamento,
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
        const corpoDoErro = falha.error as ErroApi | null;
        this.erro.set(corpoDoErro?.mensagem ?? 'Nao consegui lancar a venda.');
      },
    });
  }
}
