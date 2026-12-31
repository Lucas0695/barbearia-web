import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { CodigoTela } from '../models/api.models';
import { AuthService } from './auth.service';

/** Barra quem nao esta logado. */
export const guardaDeLogin: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (auth.autenticado()) {
    return true;
  }
  return router.createUrlTree(['/login']);
};

/**
 * Barra o acesso a uma tela sem permissao.
 *
 * E so conveniencia de navegacao: quem manda e o backend, que checa a mesma tela
 * em cada endpoint. Aqui evitamos abrir uma pagina que so mostraria erro.
 */
export function guardaDeTela(codigo: CodigoTela): CanActivateFn {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);

    if (auth.podeVisualizar(codigo)) {
      return true;
    }
    return router.createUrlTree(['/inicio']);
  };
}

/**
 * Gestao de usuarios nao tem codigo de tela: o backend controla pelo PAPEL
 * (ADMIN ou MASTER), justamente para nao criar um impasse em que ninguem
 * consegue liberar o primeiro acesso de ninguem.
 */
export const guardaDeGestaoDeUsuarios: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  const papel = auth.perfil()?.role;
  if (papel === 'ADMIN' || papel === 'MASTER') {
    return true;
  }
  return router.createUrlTree(['/inicio']);
};
