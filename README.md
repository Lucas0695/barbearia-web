# Frontend - Sistema para Barbearia

PWA em Angular que consome a API do `barbearia-sistema`.

Stack: **Angular 21 + Angular Material + PWA**, standalone components e **zoneless**
(o Angular 21 nao usa mais zone.js por padrao, entao o estado e feito com signals).

## Estado atual

A Fase 9 foi dividida em duas. A **9A** entregou a fundacao e o cadastro de Clientes;
a **9B** entregou os demais cadastros e as telas de operacao. **O sistema esta completo**
em relacao ao backend das Fases 1 a 8:

### Fundacao

- Login e sessao (token no localStorage), guardas de rota, por tela e por papel
- Interceptor com tratamento de 401/403, layout com menu montado pelas permissoes
- PWA (manifest + service worker), locale pt-BR
- Troca de contexto do MASTER
- "Alterar meu login" e "Alterar minha senha" no menu da conta (pedem a senha atual)
- MASTER cadastra barbearia nova na propria tela de escolha

### Cadastros

| Tela | Destaque |
| --- | --- |
| **Clientes** | Busca, paginacao, aviso de telefone duplicado |
| **Fornecedores** | Mesma tela dos clientes, com CPF/CNPJ conferido e aviso de documento ja usado |
| **Servicos** | O 409 de nome repetido aparece no proprio formulario |
| **Profissionais** | Vinculo opcional com o login, percentual de comissao em servicos e produtos |
| **Produtos** | Lista de reposicao e movimentacao de estoque (entrada/perda/ajuste) |
| **Usuarios** | Criar login, matriz de permissoes por tela e senha nova para quem esqueceu |

### Operacao

| Tela | Destaque |
| --- | --- |
| **Agenda** | Lista por dia (nao grade), previsao de termino, conflito no formulario, aviso de folga e encaixe |
| **Vendas** | Comanda com servico e produto, uso do pacote mensal, pagamento dividido e fechamento por forma |
| **Pacotes** | Planos a venda, clientes que assinam, saldo de usos, mensalidades e atraso |
| **Caixa** | Abertura com troco, retirada, reforco e fechamento com a diferenca |
| **Configuracoes** | Horario de funcionamento, folgas e taxas da maquininha |
| **Financeiro** | Painel previsto x realizado, parcelamento, baixa e estorno |
| **Lembretes** | Horarios de amanha com botao que abre o WhatsApp, regua de quem sumiu, previa de quem entraria na fila com a mensagem montada, historico |
| **Auditoria** | Linha do tempo de um registro, com o antes e o depois de cada campo |
| **Compras** | Entrada de mercadoria com frete rateado no custo, a vista ou a prazo, e contas a pagar automaticas |
| **Relatorios** | Produtos, vendas, comissoes (com o pagamento ao profissional), financeiro, clientes e agenda, com exportacao CSV |
| **Inicio** | Painel do dia: numeros com comparativo, agenda, grafico de faturamento e atalhos |

As telas que ainda nao existem aparecem no menu marcadas como "em breve", sem link -
assim da para ver o desenho do sistema sem cair numa rota que nao existe.

Depois disso vieram o **tema escuro com dourado**, o **painel inicial** (com a regra de qual
agenda cada papel enxerga), o cadastro unico de **pessoas** (cliente e fornecedor na mesma
tabela) e a tela de **compras** - cada um com sua secao mais abaixo.

## Rodando

Precisa do backend no ar em `http://localhost:8080` (veja o README de lá).

```bash
npm install
npm start
```

Abre em `http://localhost:4200`.

> **Precisa de npm 11.19.1 ou mais novo.** O npm 11.1.0 quebra o `npm install` deste
> projeto com `Cannot read properties of null (reading .edgesOut.)` - um bug de
> resolucao de dependencias que o grafo do Angular 21 dispara. Se aparecer, atualize
> com `npm install -g npm@11.19.1`. (Na maquina do Lucas isso ja foi feito.)

## Como o menu e as permissoes funcionam

Nao existe lista de telas por papel no frontend. Logo apos o login, o `/me` devolve
**todas** as telas do sistema com `podeVisualizar` e `podeEditar` para aquele usuario,
e e disso que sai tudo:

- **o menu** mostra so o que tem `podeVisualizar`;
- **o botao de salvar** so aparece com `podeEditar` (veja `Pessoas.podeEditar`);
- **a guarda de rota** (`guardaDeTela`) evita abrir uma pagina que so mostraria erro.

Isso e **conveniencia de navegacao, nao seguranca**: quem decide e o backend, que checa
a mesma tela em cada endpoint. Esconder o botao evita frustracao; nao protege nada.

O perfil e carregado num `provideAppInitializer`, **antes** do roteamento - senao um F5
em `/clientes` cairia no inicio, porque a guarda rodaria sem conhecer as permissoes.

## Tratamento de erro

O interceptor traduz o que a API devolve (veja a secao 13 do README do backend):

| Status | O que o app faz |
| --- | --- |
| 401 | Avisa que a sessao expirou e manda para o login |
| 403 | Mostra a mensagem da API e **fica na tela** |
| 0 | "Nao consegui falar com o servidor" - tipicamente o backend fora do ar |
| 5xx | Mensagem generica de erro no servidor |

A diferenca entre 401 e 403 e proposital: tratar os dois igual jogaria o usuario na tela
de login toda vez que ele clicasse onde nao tem acesso.

## Tema: escuro com dourado

O sistema tem um tema so, escuro, com dourado como cor de destaque. Nao ha alternancia
clara/escura: e uma decisao de identidade da barbearia, nao uma preferencia do usuario.

A montagem esta toda em `src/styles.scss` e funciona em duas camadas:

1. O `mat.theme()` gera as variaveis `--mat-sys-*` e o `color-scheme: dark` escolhe a
   versao escura delas;
2. logo abaixo, as variaveis que importam sao **sobrescritas** com os tons exatos do
   sistema - a paleta amarela pronta do Material puxa para um amarelo aberto demais.

Como sao custom properties, a ultima declaracao vence e todo componente do Material passa
a usar esses valores. Nenhuma tela precisa de `::ng-deep` para acertar cor.

Use sempre as variaveis `--app-*` nas telas (`--app-dourado`, `--app-cartao`, `--app-borda`,
`--app-texto-fraco`, `--app-verde`...), nunca hex solto - senao um ajuste de paleta vira
uma cacada por arquivo.

Duas coisas que so aparecem no escuro e ja estao resolvidas no `styles.scss`:

- **Dialogo colado na pagina.** O Material separa o dialogo do fundo so com sombra, e no
  escuro a sombra some. Por isso `.mat-mdc-dialog-surface` ganhou borda e o veu ficou mais
  fechado.
- **Etiqueta de situacao.** `.situacao.CONCLUIDO` / `.CONFIRMADO` / `.CANCELADO` ficam no
  `styles.scss`, e nao em cada tela, porque a cor ali e parte do significado: verde e
  "atendido" na agenda e no painel, sempre.

## Painel inicial

O `/inicio` e a tela que o app abre. Tudo vem de **uma** chamada ao `GET /dashboard`, e a
regra que organiza a tela inteira e esta:

> bloco que o usuario nao pode ver chega **nulo**, e simplesmente nao e desenhado.

Por isso cada pedaco do template e condicional (`@if (p.faturamento; as i)`) em vez de
existir sempre e mostrar zero. O barbeiro que so tem a tela da Agenda abre o app e ve a
agenda dele - sem cartao de faturamento, sem erro, sem 403.

### Qual agenda aparece

| Quem | Abre em | Seletor de profissional |
| --- | --- | --- |
| Funcionario **COMUM** vinculado a um profissional | A propria agenda | Nao aparece |
| **COMUM** sem vinculo (recepcao) | A barbearia toda | Aparece |
| **ADMIN** que tambem atende | A propria agenda | Aparece, com todos os colegas |
| **ADMIN** que so administra | A barbearia toda | Aparece |
| **MASTER** | A barbearia toda | Aparece |

Quem sabe disso e o backend - o `/me` passou a devolver `profissionalId` e
`profissionalNome`, e e de la que a Agenda e o painel descobrem em quem abrir. Sem isso
nao daria: um barbeiro COMUM quase nunca tem a tela de Profissionais liberada para
consultar o proprio cadastro.

**Esconder o seletor do funcionario COMUM e conveniencia, nao a trava.** A trava esta no
backend, que ignora o `profissionalId` da requisicao para quem esta nessa situacao - em
`/dashboard`, `/agendamentos` e `/vendas`. Trocar o id na URL nao mostra a agenda do colega.

### Detalhes que valem explicar

**O filtro comeca nulo, nao em "Todos".** Na primeira carga o parametro nem vai na URL, e
quem escolhe e o backend; depois da resposta o seletor se ajusta ao que realmente valeu.
"Todos" e o valor `0`, um pedido explicito - se ele fosse o padrao, o dono que tambem
atende abriria o app na barbearia inteira em vez de na agenda dele.

**Variacao percentual some quando ontem foi zero.** A tela escreve "nenhum no dia anterior"
no lugar do numero. Nao existe "x% a mais que zero", e mostrar 100% ali daria uma leitura
falsa de crescimento.

**O grafico e CSS, nao biblioteca.** Doze barras com `height` em porcentagem resolvem o
mesmo que uma lib de grafico, sem 100 kB a mais no bundle de uma tela que abre em 4G.

**Os atalhos abrem o formulario, nao so a tela.** "Novo cliente" e "Novo agendamento"
navegam com `?novo=1`, e a tela de destino abre o dialogo sozinha. Levar o usuario ate a
lista e deixa-lo procurar o botao seria meio atalho.

## Pessoas: Clientes e Fornecedores sao a mesma tela

No banco existe uma tabela `pessoa` com dois papeis independentes (`ehCliente`,
`ehFornecedor`), e a mesma pessoa pode ser os dois. No frontend, a consequencia e que
**Clientes e Fornecedores sao o mesmo componente**, parametrizado pela rota:

```ts
{ path: 'clientes',     data: { papel: 'CLIENTE' },    loadComponent: ... Pessoas },
{ path: 'fornecedores', data: { papel: 'FORNECEDOR' }, loadComponent: ... Pessoas },
```

As duas fazem exatamente a mesma coisa com o mesmo registro; duplicar o componente so
criaria dois lugares para corrigir o mesmo bug. O que muda e o titulo, a coluna de
CPF/CNPJ (so em Fornecedores), a tela cobrada na permissao e o `tipo` mandado na API.

**O formulario marca o papel de quem abriu e oferece o outro numa caixa.** Abrindo por
Clientes, `ehCliente` vai sempre `true` e existe um "Tambem e fornecedor"; por
Fornecedores, o contrario. E assim que "esse cliente tambem me vende pomada" vira um
cadastro so em vez de dois.

Quem tem os dois papeis ganha uma etiqueta na listagem ("tambem fornecedor"), senao
pareceria cadastro duplicado.

### CPF/CNPJ: perguntar antes de salvar

Documento nao pode repetir - o backend devolve 409. Em vez de deixar o usuario preencher
o formulario inteiro e levar o erro no fim, o campo consulta `/pessoas/por-documento` no
blur e mostra *"Fulano ja esta cadastrado com esse documento, como cliente. Edite o
cadastro dele e marque o outro papel"*.

O telefone, ao contrario, so **avisa**: familia divide numero, e bloquear ali atrapalharia
mais do que ajudaria.

## Compras

A tela de Compras lista o mes, com cada compra abrindo para mostrar os itens. Tres coisas
valem explicar:

**A tabela do item mostra dois custos.** "Custo da nota" e o que o fornecedor cobrou;
"custo com rateio" e esse valor ja com a parte do frete e do desconto - e o segundo que
entrou no custo medio do produto. Sem essa distincao na tela, o operador olharia o custo
do produto e nao entenderia de onde veio o numero.

**O formulario mostra totais, mas nunca os envia.** Igual a comanda de venda: a previa e
para conferir contra a nota na mao; quem calcula, rateia e grava e o backend. Mandar total
do frontend seria confiar no navegador para dizer quanto a barbearia gastou.

**Escolher o produto ja preenche o custo** com o ultimo custo conhecido. Na maioria das
compras o preco nao mudou; quando mudou, e so digitar por cima.

**Compra a prazo** e uma chave no formulario: ligada, pede parcelas e primeiro vencimento, e as
parcelas entram em aberto no Financeiro. Desligada, os dois campos ficam desabilitados, para um valor
invalido escondido nao travar o salvar.

Nao ha "editar compra" - so estornar e lancar de novo, porque editar significaria desfazer
entrada de estoque e custo medio no meio do caminho.

## Relatorios

Seis abas: produtos, vendas, comissoes, financeiro, clientes e agenda. As quatro ultimas sao um
componente cada, com o filtro de periodo em comum (`filtro-de-periodo.ts`). Financeiro, clientes e
agenda so aparecem para quem tambem tem a tela correspondente, igual ao backend. Cada aba **carrega sozinha
na primeira vez que e aberta** - abrir a tela nao deve disparar uma consulta de um ano de
vendas que talvez ninguem va olhar.

**Todos os numeros vem do backend, inclusive totais e percentuais.** A tela so formata.
Relatorio e coisa que se leva para o contador: se a soma do rodape fosse feita aqui, ela
poderia discordar da tabela logo acima por um arredondamento de JavaScript.

### Exportacao CSV

O botao "Exportar CSV" monta o arquivo a partir do relatorio ja carregado (`core/util/csv`),
com duas escolhas feitas para ele abrir certo no Excel em portugues, que e onde vai parar:

- **separador `;` e decimal com virgula** - com `,` de separador e `.` de decimal, o Excel
  pt-BR joga a linha inteira numa celula so;
- **BOM no comeco do arquivo** - sem ele, "Servico" e "R$" viram caracteres estranhos.

O CSV de vendas sai com os seis blocos separados por linha em branco (lista, totais, por
forma de pagamento, por profissional, por dia, mais vendidos) - e assim que um relatorio
chega utilizavel na planilha, em vez de virar seis exportacoes.

Ha tambem um `@media print` que esconde filtros e grafico, para o Ctrl+P sair so com o
relatorio. Nao ha botao de imprimir: o do navegador ja faz isso, e um botao a mais na tela
so ocuparia espaco.

## Estrutura

```
core/
  models/     - interfaces espelhando os DTOs da API
  auth/       - AuthService (sessao + permissoes), interceptor e guardas
  api/        - um service por recurso da API
  i18n/       - Material em portugues (paginador e data digitada)
layout/       - casca: barra, menu lateral, conteudo
features/     - uma pasta por tela
environments/ - apiUrl por ambiente
```

## Testar no celular, pela rede de casa

Com o backend no ar, `npm run celular` sobe as telas na porta 4300 para a rede local. No celular, no
mesmo Wi-Fi, abra `http://IP-DO-NOTEBOOK:4300`. O `proxy.celular.mjs` repassa `/api` para o backend, entao
nao e preciso mexer no CORS. O firewall do Windows precisa liberar a porta 4300 em redes privadas.

## Publicar no Render

*Static Site*, gratis e sem dormir:

| Campo | Valor |
| --- | --- |
| Build Command | `npm ci && npm run build` |
| Publish Directory | `dist/barbearia-web/browser` |
| Redirects/Rewrites | `/*` para `/index.html`, acao **Rewrite** (sem isso, atualizar a pagina da 404) |

O endereco do backend fica em `src/environments/environment.ts`, e o destas telas entra no `CORS_ORIGENS` de la.

## Configuracao por ambiente

`src/environments/environment.development.ts` aponta para `http://localhost:8080`.
O `environment.ts` (producao) tem um placeholder que precisa virar o dominio real da
API no deploy da Fase 10 - e o dominio do PWA precisa entrar na variavel `CORS_ORIGENS`
do backend, senao o navegador barra as chamadas.

## Convencoes

- **Signals** para estado de componente; `zoneless` nao reage a mutacao fora de signals.
- **Sintaxe nova de controle de fluxo** (`@if`, `@for`) - nada de `*ngIf`.
- Nomes de campo dos DTOs seguem **exatamente** o JSON da API, sem traduzir. Repare que
  o `/me` usa `id` e `empresaAtual`, enquanto o login usa `usuarioId` e `empresaId`.
- Tela com campo de data usa `provideDataBrasileira()`, **nunca** o `provideNativeDateAdapter()` do
  Material: o nativo le data digitada no padrao americano, e 05/02 vira 2 de maio sem avisar.
- Telefone e CPF/CNPJ sao gravados **so com digitos** pelo backend. Na digitacao, use `appMascara="telefone"`
  (ou `documento`, `cnpj`): formata, limita o tamanho e recusa valor incompleto. Na lista, `formatarTelefone`.
- **Texto que aparece na tela leva acento**; comentario e codigo, nao. Codigo gravado sem acento (`DEBITO`,
  `COMISSAO`) passa pelo pipe `rotulo` na hora de mostrar.
- Dinheiro usa `appDinheiro` no input, sem `type="number"`: os centavos entram pela direita e o formulario
  continua guardando `number` (ou `null`, vazio). Na tela, sempre `currency: 'BRL'`.
- Erro do servidor em dialog vai em `role="alert"`: o `styles.scss` gruda ele acima dos botoes, sempre visivel.
  Campo faltando: chame `mostrarPendencias(formulario)`, que rola ate o primeiro.
- Coluna de tabela leva `data-rotulo` (e `data-cartao` no titulo e no destaque): no celular a linha vira cartao.

## Gestao de usuarios: por que fica fora do sistema de telas

Todas as telas seguem o codigo da tabela `tela` (`CLIENTES`, `AGENDA`...). **Usuarios e a
excecao**: o backend controla por PAPEL (`ADMIN` ou `MASTER`), nao por tela atribuida, e o
frontend faz igual (`guardaDeGestaoDeUsuarios`).

A razao e um impasse: se a gestao de usuarios dependesse de uma tela atribuida, e ninguem
comeca com tela nenhuma, nao haveria como liberar o primeiro acesso de ninguem.

Por isso tambem o formulario de novo usuario **emenda direto na tela de permissoes** depois
de criar - um usuario sem tela liberada nao enxerga absolutamente nada, e esquecer esse
passo e o erro mais facil de cometer ali.

## Decisoes de tela que valem explicar

**Agenda em lista, nao em grade.** Grade de horarios fica ilegivel em celular, que e onde
o barbeiro abre isso entre um corte e outro. A lista ordenada por hora responde a mesma
pergunta ("o que vem agora?") e cabe na tela.

**A agenda emenda na comanda.** O menu do horario tem "Lancar venda", que abre a comanda ja
preenchida com cliente, profissional e servico; ao salvar, o backend marca o horario como
CONCLUIDO sozinho. E o fluxo do balcao: terminou o corte, lanca a venda.

**A comanda mostra totais, mas nunca os envia.** Subtotal e total na tela sao previa para o
operador conferir; quem calcula e grava e o backend. Mandar total do frontend seria confiar
no cliente para dizer quanto custou.

**O pacote ja vem marcado na comanda.** Quem paga mensalidade espera usar; o operador desmarca se for o
caso. Com mensalidade vencida ou sem saldo, a comanda diz o motivo e cobra o preco normal.

**A ultima forma de pagamento nunca e digitada.** Ela fica com o que falta para fechar o total, entao a
soma nao tem como dar errado.

**O financeiro separa previsto de realizado.** Misturar os dois e o jeito classico de achar
que tem dinheiro em caixa que ainda nao chegou. Por isso "Ja entrou" soma recebimentos mais
faturamento de vendas, e "A receber" fica em outro cartao.

**Erros de negocio aparecem no formulario, nao em toast.** Conflito de horario, nome de
servico repetido, estoque insuficiente, desconto maior que os itens - todos sao mostrados
dentro do dialogo, onde da para corrigir. Toast serve para confirmar acao, nao para explicar
erro que exige conserto.
