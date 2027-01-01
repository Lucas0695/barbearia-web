import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { provideDataBrasileira } from '../../core/i18n/data-pt-br';
import { toSignal } from '@angular/core/rxjs-interop';

import { mensagemDeErro } from '../../core/util/erro';
import { Agendamento, Pessoa, Profissional, Servico } from '../../core/models/api.models';
import { AgendamentoRequest, AgendamentoService } from '../../core/api/agendamento.service';
import { PessoaService } from '../../core/api/pessoa.service';
import { ProfissionalService } from '../../core/api/profissional.service';
import { ServicoService } from '../../core/api/servico.service';
import { paraDataHoraLocal } from '../../core/util/data';
import { mostrarPendencias } from '../../core/util/pendencias';

export interface DadosDoAgendamento {
  agendamento: Agendamento | null;
  /** Dia pre-selecionado quando se cria a partir da agenda aberta. */
  dia: Date;
}

/** Marcar e reagendar horario. O fim do atendimento e calculado pelo backend. */
@Component({
  selector: 'app-agendamento-form',
  providers: [provideDataBrasileira()],
  imports: [
    ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule,
    MatButtonModule, MatSelectModule, MatDatepickerModule, MatCheckboxModule,
  ],
  templateUrl: './agendamento-form.html',
  styles: `
    .campos {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      padding-top: 0.5rem;
      min-width: min(28rem, 82vw);
    }

    .lado-a-lado {
      display: flex;
      gap: 0.75rem;

      mat-form-field {
        flex: 1;
      }
    }

    .previsao {
      margin: 0;
      padding: 0.5rem 0.75rem;
      border-radius: 0.5rem;
      background: var(--mat-sys-surface-container-high);
      font-size: 0.875rem;
    }

    .erro {
      margin: 0;
      color: var(--mat-sys-error);
      font-size: 0.875rem;
    }
  `,
})
export class AgendamentoForm {

  private readonly fb = inject(FormBuilder);
  private readonly service = inject(AgendamentoService);
  private readonly dialog = inject(MatDialogRef<AgendamentoForm>);

  private readonly dados = inject<DadosDoAgendamento>(MAT_DIALOG_DATA);
  protected readonly agendamento = this.dados.agendamento;

  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);
  /** Aparece depois da primeira recusa: encaixe e decisao consciente, nao o caminho normal. */
  protected readonly oferecerEncaixe = signal(false);
  protected readonly clientes = signal<Pessoa[]>([]);
  protected readonly profissionais = signal<Profissional[]>([]);
  protected readonly servicos = signal<Servico[]>([]);

  protected readonly formulario = this.fb.nonNullable.group({
    clienteId: [this.agendamento?.clienteId ?? null as number | null, Validators.required],
    profissionalId: [this.agendamento?.profissionalId ?? null as number | null, Validators.required],
    servicoId: [this.agendamento?.servicoId ?? null as number | null, Validators.required],
    dia: [this.agendamento ? new Date(this.agendamento.inicio) : this.dados.dia, Validators.required],
    hora: [this.agendamento ? this.agendamento.inicio.slice(11, 16) : '09:00', Validators.required],
    observacoes: [this.agendamento?.observacoes ?? ''],
    encaixe: [false],
  });

  private readonly servicoEscolhido = toSignal(this.formulario.controls.servicoId.valueChanges, {
    initialValue: this.formulario.controls.servicoId.value,
  });

  private readonly horaEscolhida = toSignal(this.formulario.controls.hora.valueChanges, {
    initialValue: this.formulario.controls.hora.value,
  });

  /**
   * Mostra o horario final antes de salvar. E so uma previa: quem calcula de
   * verdade e o backend, a partir da duracao do servico.
   */
  protected readonly previsaoDeTermino = computed(() => {
    const servico = this.servicos().find((s) => s.id === this.servicoEscolhido());
    const hora = this.horaEscolhida();
    if (!servico || !hora) {
      return null;
    }

    const [h, m] = hora.split(':').map(Number);
    const fim = new Date(2000, 0, 1, h, m + servico.duracaoMinutos);
    const doisDigitos = (n: number) => String(n).padStart(2, '0');
    return {
      fim: doisDigitos(fim.getHours()) + ':' + doisDigitos(fim.getMinutes()),
      duracao: servico.duracaoMinutos,
    };
  });

  constructor() {
    // Inativos ficam de fora: o backend recusa agendar com cadastro desativado.
    this.pessoaService.listar({ tipo: 'CLIENTE', tamanho: 500 })
      .subscribe({ next: (p) => this.clientes.set(p.conteudo) });
    this.profissionalService.listar()
      .subscribe({ next: (lista) => this.profissionais.set(lista) });
    this.servicoService.listar()
      .subscribe({ next: (lista) => this.servicos.set(lista) });
  }

  private readonly pessoaService = inject(PessoaService);
  private readonly profissionalService = inject(ProfissionalService);
  private readonly servicoService = inject(ServicoService);

  protected salvar(): void {
    if (this.formulario.invalid) {
      mostrarPendencias(this.formulario);
      return;
    }

    this.salvando.set(true);
    this.erro.set(null);

    const valores = this.formulario.getRawValue();
    const corpo: AgendamentoRequest = {
      clienteId: valores.clienteId!,
      profissionalId: valores.profissionalId!,
      servicoId: valores.servicoId!,
      inicio: paraDataHoraLocal(valores.dia, valores.hora),
      observacoes: valores.observacoes.trim() || null,
      permitirForaDoHorario: valores.encaixe,
    };

    const requisicao = this.agendamento
      ? this.service.atualizar(this.agendamento.id, corpo)
      : this.service.criar(corpo);

    requisicao.subscribe({
      next: (salvo) => this.dialog.close(salvo),
      error: (falha: HttpErrorResponse) => {
        this.salvando.set(false);
        // O 409 de conflito de horario ja vem com "fulano tem atendimento entre X e Y".
        this.erro.set(mensagemDeErro(falha, 'Não consegui salvar o horário.'));
        if (falha.status === 409) {
          this.oferecerEncaixe.set(true);
        }
      },
    });
  }
}
