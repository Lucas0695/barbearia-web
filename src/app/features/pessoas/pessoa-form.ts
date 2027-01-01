import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { provideDataBrasileira } from '../../core/i18n/data-pt-br';
import { MatIconModule } from '@angular/material/icon';
import { HttpErrorResponse } from '@angular/common/http';

import { ErroApi, PapelDePessoa, Pessoa } from '../../core/models/api.models';
import { PessoaRequest, PessoaService } from '../../core/api/pessoa.service';
import { Mascara, mascarar } from '../../core/util/mascara';
import { mostrarPendencias } from '../../core/util/pendencias';

export interface DadosDoFormularioDePessoa {
  pessoa: Pessoa | null;
  /** Papel da tela que abriu o formulario: ja vem marcado e nao pode ser desmarcado. */
  papel: PapelDePessoa;
}

/**
 * Cadastro e edicao de pessoa, em dialog. Serve as duas telas (Clientes e Fornecedores);
 * o papel de quem abriu vem marcado e travado, e o outro fica como uma caixa a marcar -
 * e assim que "esse cliente tambem me vende pomada" vira um cadastro so.
 */
@Component({
  selector: 'app-pessoa-form',
  providers: [provideDataBrasileira()],
  imports: [
    ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule,
    MatButtonModule, MatDatepickerModule, MatIconModule, MatCheckboxModule,
    Mascara,
  ],
  templateUrl: './pessoa-form.html',
  styleUrl: './pessoa-form.scss',
})
export class PessoaForm {

  private readonly fb = inject(FormBuilder);
  private readonly service = inject(PessoaService);
  private readonly dialog = inject(MatDialogRef<PessoaForm>);

  private readonly dados = inject<DadosDoFormularioDePessoa>(MAT_DIALOG_DATA);

  protected readonly pessoa = this.dados.pessoa;
  protected readonly ehFornecedor = this.dados.papel === 'FORNECEDOR';
  protected readonly titulo = (this.pessoa ? 'Editar ' : 'Novo ')
    + (this.ehFornecedor ? 'fornecedor' : 'cliente');

  /** Rotulo da caixa do OUTRO papel. */
  protected readonly rotuloDoOutroPapel = this.ehFornecedor
    ? 'Também é cliente da barbearia'
    : 'Também é fornecedor (vende para a barbearia)';

  protected readonly salvando = signal(false);
  protected readonly avisoDeTelefone = signal(false);
  protected readonly avisoDeDocumento = signal<string | null>(null);
  protected readonly erroDaApi = signal<string | null>(null);

  protected readonly formulario = this.fb.nonNullable.group({
    nome: [this.pessoa?.nome ?? '', [Validators.required, Validators.maxLength(150)]],
    documento: [this.pessoa?.documentoFormatado ?? ''],
    outroPapel: [this.ehFornecedor ? (this.pessoa?.ehCliente ?? false) : (this.pessoa?.ehFornecedor ?? false)],
    telefone: [mascarar('telefone', this.pessoa?.telefone)],
    email: [this.pessoa?.email ?? '', [Validators.email]],
    dataNascimento: [this.pessoa?.dataNascimento
      ? new Date(this.pessoa.dataNascimento + 'T00:00:00')
      : null as Date | null],
    observacoes: [this.pessoa?.observacoes ?? '', [Validators.maxLength(500)]],
  });

  /**
   * Avisa se o telefone ja esta em outro cadastro. Nao bloqueia - familia divide
   * numero - mas evita duplicata, que atrapalharia o lembrete de WhatsApp.
   */
  protected conferirTelefone(): void {
    const telefone = this.formulario.controls.telefone.value?.trim();
    if (!telefone) {
      this.avisoDeTelefone.set(false);
      return;
    }

    this.service.telefoneEmUso(telefone, this.pessoa?.id)
      .subscribe({ next: (r) => this.avisoDeTelefone.set(r.emUso) });
  }

  /**
   * Documento, ao contrario do telefone, nao pode repetir. Perguntar aqui no blur deixa
   * a tela dizer "o Joao ja e seu cliente, marque tambem como fornecedor" em vez de o
   * usuario preencher tudo e levar um 409 na cara ao salvar.
   */
  protected conferirDocumento(): void {
    this.avisoDeDocumento.set(null);

    const digitos = (this.formulario.controls.documento.value ?? '').replace(/[^0-9]/g, '');
    if (digitos.length !== 11 && digitos.length !== 14) {
      return;
    }

    this.service.porDocumento(digitos).subscribe({
      next: (encontrada) => {
        if (!encontrada || encontrada.id === this.pessoa?.id) {
          return;
        }
        const papelDela = encontrada.ehCliente && encontrada.ehFornecedor
          ? 'cliente e fornecedor'
          : encontrada.ehCliente ? 'cliente' : 'fornecedor';
        this.avisoDeDocumento.set(
          `${encontrada.nome} já está cadastrado com esse documento, como ${papelDela}.`
          + ' Edite o cadastro dele e marque o outro papel, em vez de criar um novo.');
      },
    });
  }

  protected salvar(): void {
    if (this.formulario.invalid) {
      mostrarPendencias(this.formulario);
      return;
    }

    this.salvando.set(true);
    this.erroDaApi.set(null);
    const valores = this.formulario.getRawValue();

    const corpo: PessoaRequest = {
      nome: valores.nome.trim(),
      // O papel da tela vai sempre marcado; o outro e a caixa do formulario.
      ehCliente: this.ehFornecedor ? valores.outroPapel : true,
      ehFornecedor: this.ehFornecedor ? true : valores.outroPapel,
      documento: vazioViraNulo(valores.documento),
      telefone: vazioViraNulo(valores.telefone),
      email: vazioViraNulo(valores.email),
      // O backend espera uma data ISO simples (yyyy-MM-dd), sem hora.
      dataNascimento: valores.dataNascimento ? formatarData(valores.dataNascimento) : null,
      observacoes: vazioViraNulo(valores.observacoes),
    };

    const requisicao = this.pessoa
      ? this.service.atualizar(this.pessoa.id, corpo)
      : this.service.criar(corpo);

    requisicao.subscribe({
      next: (salva) => this.dialog.close(salva),
      error: (erro: HttpErrorResponse) => {
        this.salvando.set(false);
        // Documento invalido (400) e duplicado (409) sao erros que se corrigem aqui
        // dentro; toast serve para confirmar acao, nao para explicar o que consertar.
        if (erro.status === 400 || erro.status === 409) {
          this.erroDaApi.set((erro.error as ErroApi)?.mensagem ?? 'Não consegui salvar.');
        }
      },
    });
  }
}

function vazioViraNulo(texto: string | null): string | null {
  const limpo = texto?.trim();
  return limpo ? limpo : null;
}

/** toISOString() usaria UTC e poderia voltar um dia; montamos a data local na mao. */
function formatarData(data: Date): string {
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${data.getFullYear()}-${mes}-${dia}`;
}
