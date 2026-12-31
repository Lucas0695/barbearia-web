import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { catchError, throwError } from 'rxjs';

import { ErroApi } from '../models/api.models';
import { AuthService } from './auth.service';

/**
 * Poe o token em toda chamada e traduz os erros da API.
 *
 * A separacao entre 401 e 403 importa: 401 e "sua sessao acabou, faca login",
 * 403 e "voce esta logado mas nao tem essa tela". Tratar os dois igual mandaria
 * o usuario para a tela de login toda vez que clicasse onde nao tem acesso.
 */
export const authInterceptor: HttpInterceptorFn = (requisicao, proximo) => {
  const auth = inject(AuthService);
  const aviso = inject(MatSnackBar);

  const token = auth.token;
  const comToken = token
    ? requisicao.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : requisicao;

  return proximo(comToken).pipe(
    catchError((erro: HttpErrorResponse) => {
      // O proprio login devolve 400/401; deixar o formulario mostrar a mensagem.
      const ehLogin = requisicao.url.includes('/auth/');

      if (erro.status === 401 && !ehLogin) {
        aviso.open(mensagemDe(erro, 'Sua sessao expirou. Entre de novo.'), 'Fechar', { duration: 6000 });
        auth.sair();

      } else if (erro.status === 403) {
        aviso.open(mensagemDe(erro, 'Voce nao tem acesso a essa funcao.'), 'Fechar', { duration: 6000 });

      } else if (erro.status === 0) {
        aviso.open('Nao consegui falar com o servidor. Ele esta no ar?', 'Fechar', { duration: 8000 });

      } else if (erro.status >= 500) {
        aviso.open('Erro no servidor. Tente de novo em instantes.', 'Fechar', { duration: 8000 });
      }

      return throwError(() => erro);
    }),
  );
};

/** A API devolve { erro, mensagem }; o fallback cobre o que vier fora do padrao. */
function mensagemDe(erro: HttpErrorResponse, padrao: string): string {
  const corpo = erro.error as ErroApi | null;
  return corpo?.mensagem ?? padrao;
}
