import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';

import { environment } from '../../../environments/environment';
import { ErroApi } from '../../core/models/api.models';
import { mostrarPendencias } from '../../core/util/pendencias';
import { RotuloPipe } from '../../core/util/rotulo';

type EntidadeAuditavel =
  | 'PESSOA' | 'SERVICO' | 'PROFISSIONAL' | 'AGENDAMENTO'
  | 'VENDA' | 'PRODUTO' | 'CONTA' | 'COMPRA' | 'USUARIO'
  | 'PLANO' | 'ASSINATURA' | 'ACERTO_COMISSAO' | 'BLOQUEIO_AGENDA';

interface Alteracao {
  de: unknown;
  para: unknown;
}

interface Revisao {
  revisao: number;
  dataHora: string;
  operacao: 'CRIACAO' | 'ALTERACAO' | 'EXCLUSAO';
  usuarioId: number | null;
  usuarioNome: string | null;
  alteracoes: Record<string, Alteracao>;
}

const PALAVRAS: Record<string, string> = {
  preco: 'preço', duracao: 'duração', comissao: 'comissão', servico: 'serviço', descricao: 'descrição',
  observacoes: 'observações', inicio: 'início', numero: 'número', codigo: 'código', minimo: 'mínimo',
  usuario: 'usuário', mes: 'mês', situacao: 'situação', periodo: 'período', proximo: 'próximo', medio: 'médio',
};

/**
 * Trilha de auditoria: quem mexeu num registro, quando, e de que valor para qual.
 *
 * Restrita a ADMIN e MASTER no backend - por isso a rota usa a mesma guarda de
 * papel da tela de usuarios, e nao um codigo de tela.
 */
@Component({
  selector: 'app-auditoria',
  imports: [
    ReactiveFormsModule, MatCardModule, MatFormFieldModule, MatInputModule,
    MatSelectModule, MatButtonModule, MatIconModule, MatProgressBarModule,
    RotuloPipe,
  ],
  templateUrl: './auditoria.html',
  styleUrl: './auditoria.scss',
})
export class Auditoria {

  private readonly fb = inject(FormBuilder);
  private readonly http = inject(HttpClient);

  protected readonly entidades: EntidadeAuditavel[] = [
    'PESSOA', 'SERVICO', 'PROFISSIONAL', 'AGENDAMENTO',
    'VENDA', 'PRODUTO', 'CONTA', 'COMPRA', 'USUARIO',
    'PLANO', 'ASSINATURA', 'ACERTO_COMISSAO', 'BLOQUEIO_AGENDA',
  ];

  protected readonly revisoes = signal<Revisao[]>([]);
  protected readonly carregando = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly buscou = signal(false);

  protected readonly formulario = this.fb.nonNullable.group({
    entidade: ['VENDA' as EntidadeAuditavel, Validators.required],
    id: [null as number | null, [Validators.required, Validators.min(1)]],
  });

  protected buscar(): void {
    if (this.formulario.invalid) {
      mostrarPendencias(this.formulario);
      return;
    }

    this.carregando.set(true);
    this.erro.set(null);
    this.revisoes.set([]);

    const { entidade, id } = this.formulario.getRawValue();

    this.http.get<Revisao[]>(`${environment.apiUrl}/auditoria/${entidade}/${id}`).subscribe({
      next: (lista) => {
        this.revisoes.set(lista);
        this.carregando.set(false);
        this.buscou.set(true);
      },
      error: (falha: HttpErrorResponse) => {
        this.carregando.set(false);
        this.buscou.set(true);
        const corpo = falha.error as ErroApi | null;
        this.erro.set(corpo?.mensagem ?? 'Não consegui carregar o histórico.');
      },
    });
  }

  /** Os campos vem como chave do objeto "alteracoes". */
  protected camposDe(revisao: Revisao): string[] {
    return Object.keys(revisao.alteracoes);
  }

  /** null vira "(vazio)" para a tabela nao mostrar celula em branco sem explicacao. */
  /** "precoVenda" vira "Preço venda": o historico guarda o nome do campo do sistema. */
  protected nomeDoCampo(campo: string): string {
    const texto = campo.replace(/([A-Z])/g, ' $1').toLowerCase().split(' ')
      .map((palavra) => PALAVRAS[palavra] ?? palavra).join(' ');
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  }

  protected formatar(valor: unknown): string {
    if (valor === null || valor === undefined || valor === '') {
      return '(vazio)';
    }
    if (typeof valor === 'boolean') {
      return valor ? 'sim' : 'não';
    }
    return String(valor);
  }
}
