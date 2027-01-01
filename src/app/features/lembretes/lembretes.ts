import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTabsModule } from '@angular/material/tabs';
import { MatTooltipModule } from '@angular/material/tooltip';

import { Observable } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import {
  ConfiguracaoLembrete, ConfiguracaoLembreteRequest, LembreteDeHorario, LembreteEnviado,
  LembretePendente, LembreteService, ResultadoDoDisparo,
} from '../../core/api/lembrete.service';
import { ErroApi } from '../../core/models/api.models';
import { formatarTelefone, linkDoWhatsapp } from '../../core/util/telefone';
import { mostrarPendencias } from '../../core/util/pendencias';

/**
 * Regua de lembrete de WhatsApp.
 *
 * O disparo de todo dia roda no cron do Supabase, fora do backend - esta tela serve
 * para configurar a regua, conferir quem entraria nela e dar empurroes manuais.
 */
@Component({
  selector: 'app-lembretes',
  imports: [
    DatePipe, ReactiveFormsModule, MatCardModule, MatTabsModule, MatTableModule, MatButtonModule,
    MatIconModule, MatFormFieldModule, MatInputModule, MatCheckboxModule,
    MatSlideToggleModule, MatProgressBarModule, MatTooltipModule,
  ],
  templateUrl: './lembretes.html',
  styleUrl: './lembretes.scss',
})
export class Lembretes {

  private readonly fb = inject(FormBuilder);
  private readonly service = inject(LembreteService);
  private readonly aviso = inject(MatSnackBar);
  private readonly auth = inject(AuthService);

  protected readonly config = signal<ConfiguracaoLembrete | null>(null);
  protected readonly pendentes = signal<LembretePendente[]>([]);
  protected readonly deAmanha = signal<LembreteDeHorario[]>([]);
  protected readonly enviados = signal<LembreteEnviado[]>([]);
  protected readonly carregando = signal(false);
  protected readonly salvando = signal(false);
  protected readonly disparando = signal(false);
  protected readonly erro = signal<string | null>(null);

  protected readonly colunasPendentes = ['nome', 'telefone', 'diasSemVisita', 'mensagem', 'acoes'];
  protected readonly colunasEnviados = ['dataHora', 'cliente', 'status', 'mensagem'];

  protected readonly podeEditar = this.auth.podeEditar('LEMBRETES');
  protected readonly formatarTelefone = formatarTelefone;
  protected readonly linkDoWhatsapp = linkDoWhatsapp;

  protected readonly formulario = this.fb.nonNullable.group({
    ativo: [false],
    diasSemVisita: [30, [Validators.required, Validators.min(1)]],
    intervaloMinimoDias: [30, [Validators.required, Validators.min(1)]],
    mensagem: ['', [Validators.required, Validators.maxLength(600)]],
    horaEnvio: ['09:00', Validators.required],
    horarioAtivo: [false],
    mensagemHorario: ['', [Validators.required, Validators.maxLength(600)]],
    horaEnvioHorario: ['18:00', Validators.required],
    urlApi: [''],
    tokenApi: [''],
    numeroRemetente: [''],
    modoSimulacao: [true],
  });

  constructor() {
    this.carregar();
  }

  protected carregar(): void {
    this.carregando.set(true);

    this.service.obterConfiguracao().subscribe({
      next: (config) => {
        this.config.set(config);
        this.formulario.patchValue({
          ativo: config.ativo,
          diasSemVisita: config.diasSemVisita,
          intervaloMinimoDias: config.intervaloMinimoDias,
          mensagem: config.mensagem,
          // O backend devolve "09:00:00"; o input time quer "09:00".
          horaEnvio: config.horaEnvio.slice(0, 5),
          horarioAtivo: config.horarioAtivo,
          mensagemHorario: config.mensagemHorario,
          horaEnvioHorario: config.horaEnvioHorario.slice(0, 5),
          urlApi: config.urlApi ?? '',
          numeroRemetente: config.numeroRemetente ?? '',
          modoSimulacao: config.modoSimulacao,
        });
        this.carregando.set(false);
        this.carregarPendentes();
      },
      error: () => this.carregando.set(false),
    });

    this.service.enviados().subscribe({ next: (lista) => this.enviados.set(lista) });
  }

  protected carregarPendentes(): void {
    this.service.horariosDeAmanha().subscribe({ next: (lista) => this.deAmanha.set(lista) });
    this.service.pendentes().subscribe({ next: (lista) => this.pendentes.set(lista) });
  }

  protected salvar(): void {
    if (this.formulario.invalid) {
      mostrarPendencias(this.formulario);
      return;
    }

    this.salvando.set(true);
    this.erro.set(null);

    const valores = this.formulario.getRawValue();
    const corpo: ConfiguracaoLembreteRequest = {
      ativo: valores.ativo,
      diasSemVisita: Number(valores.diasSemVisita),
      intervaloMinimoDias: Number(valores.intervaloMinimoDias),
      mensagem: valores.mensagem.trim(),
      horaEnvio: valores.horaEnvio + ':00',
      horarioAtivo: valores.horarioAtivo,
      mensagemHorario: valores.mensagemHorario.trim(),
      horaEnvioHorario: valores.horaEnvioHorario + ':00',
      urlApi: valores.urlApi.trim() || null,
      // Token em branco nao vai: o backend mantem o que ja estava gravado.
      tokenApi: valores.tokenApi.trim() || null,
      numeroRemetente: valores.numeroRemetente.trim() || null,
      modoSimulacao: valores.modoSimulacao,
    };

    this.service.salvarConfiguracao(corpo).subscribe({
      next: (config) => {
        this.config.set(config);
        this.formulario.controls.tokenApi.setValue('');
        this.salvando.set(false);
        this.aviso.open('Régua salva', 'Fechar', { duration: 3000 });
        this.carregarPendentes();
      },
      error: (falha: HttpErrorResponse) => {
        this.salvando.set(false);
        // Ex: ligar envio real sem as credenciais preenchidas.
        const corpoDoErro = falha.error as ErroApi | null;
        this.erro.set(corpoDoErro?.mensagem ?? 'Não consegui salvar.');
      },
    });
  }

  protected dispararTodos(): void {
    this.disparar(this.service.disparar());
  }

  protected avisarTodosDeAmanha(): void {
    this.disparar(this.service.dispararHorarios());
  }

  /** O link abre o WhatsApp de quem clicou; aqui so anotamos, para ninguem avisar duas vezes. */
  protected marcarAvisado(horario: LembreteDeHorario): void {
    if (!this.podeEditar || horario.avisado) {
      return;
    }
    this.service.marcarAvisado(horario.agendamentoId).subscribe({ next: () => this.carregar() });
  }

  private disparar(chamada: Observable<ResultadoDoDisparo>): void {
    this.disparando.set(true);

    chamada.subscribe({
      next: (resultado) => {
        this.disparando.set(false);
        const detalhe = resultado.simulados > 0
          ? resultado.simulados + ' simulado(s) - nada foi enviado de verdade'
          : resultado.enviados + ' enviado(s), ' + resultado.falhas + ' falha(s)';
        this.aviso.open(detalhe, 'Fechar', { duration: 6000 });
        this.carregar();
      },
      error: () => this.disparando.set(false),
    });
  }

  protected enviarPara(pendente: LembretePendente): void {
    this.service.enviarPara(pendente.clienteId).subscribe({
      next: (lembrete) => {
        this.aviso.open(
          lembrete.status === 'SIMULADO'
            ? 'Simulado para ' + pendente.nome + ' (modo simulação ligado)'
            : 'Enviado para ' + pendente.nome,
          'Fechar', { duration: 4000 });
        this.carregar();
      },
    });
  }
}
