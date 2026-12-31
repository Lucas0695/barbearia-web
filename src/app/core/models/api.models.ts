/** Espelho dos DTOs do backend. Os nomes seguem exatamente o JSON da API. */

export type Papel = 'MASTER' | 'ADMIN' | 'COMUM';

/** Codigos da tabela "tela" - e por eles que o menu e as permissoes funcionam. */
export type CodigoTela =
  | 'CLIENTES' | 'AGENDA' | 'VENDAS' | 'FINANCEIRO' | 'RELATORIOS'
  | 'CONFIGURACOES' | 'SERVICOS' | 'PROFISSIONAIS' | 'PRODUTOS' | 'LEMBRETES'
  | 'FORNECEDORES' | 'COMPRAS' | 'PACOTES' | 'CAIXA';

/** Filtro de listagem de pessoas. No backend os papeis sao dois booleanos independentes. */
export type PapelDePessoa = 'CLIENTE' | 'FORNECEDOR';

export interface LoginRequest {
  login: string;
  senha: string;
}

export interface AlterarSenhaRequest {
  senhaAtual: string;
  novaSenha: string;
}

/** Barbearia nova e o primeiro ADMIN dela. */
export interface NovaEmpresaRequest {
  nomeEmpresa: string;
  cnpj: string | null;
  nomeAdmin: string;
  login: string;
  email: string | null;
  senha: string;
}

export interface AlterarLoginRequest {
  login: string;
  senhaAtual: string;
}

export interface LoginResponse {
  token: string;
  usuarioId: number;
  nome: string;
  role: Papel;
  /** Nulo para MASTER que ainda nao entrou em nenhuma empresa. */
  empresaId: number | null;
}

export interface TelaPermissao {
  telaId: number;
  codigo: CodigoTela;
  nome: string;
  podeVisualizar: boolean;
  podeEditar: boolean;
}

/** Atencao: aqui o backend usa "id" e "empresaAtual", nao "usuarioId"/"empresaId". */
export interface MeResponse {
  id: number;
  nome: string;
  login: string;
  role: Papel;
  empresaAtual: number | null;
  /** MASTER enxerga tudo sem precisar de permissao atribuida. */
  acessoTotal: boolean;
  /**
   * Qual profissional este usuario e, quando ha vinculo. E por aqui que a agenda e o
   * painel sabem em quem abrir - um barbeiro COMUM nem costuma ter a tela de
   * Profissionais liberada para descobrir isso sozinho.
   */
  profissionalId: number | null;
  profissionalNome: string | null;
  telas: TelaPermissao[];
}

export interface ContextoResponse {
  token: string;
  empresaId: number;
  nomeEmpresa: string;
}

export interface Empresa {
  id: number;
  nome: string;
  cnpj: string | null;
  telefone: string | null;
  plano: string;
}

/** Formato das listagens paginadas (hoje so /clientes usa). */
export interface Pagina<T> {
  conteudo: T[];
  pagina: number;
  tamanho: number;
  totalItens: number;
  totalPaginas: number;
}

/** Corpo de erro da API. Ver README secao 13. */
export interface ErroApi {
  timestamp: string;
  status: number;
  erro: string;
  mensagem: string;
  caminho?: string;
}

/**
 * Cadastro unico: cliente, fornecedor ou os dois. O profissional continua a parte -
 * ele tem agenda e vinculo com login, que nao fazem sentido para quem so vende pomada.
 */
export interface Pessoa {
  id: number;
  nome: string;
  ehCliente: boolean;
  ehFornecedor: boolean;
  /** Somente digitos, como esta gravado. */
  documento: string | null;
  /** 'CPF', 'CNPJ' ou nulo - derivado do tamanho pelo backend. */
  tipoDocumento: string | null;
  /** O mesmo documento com mascara, pronto para exibir. */
  documentoFormatado: string | null;
  telefone: string | null;
  email: string | null;
  dataNascimento: string | null;
  observacoes: string | null;
  ativo: boolean;
  dataCadastro: string;
}

export interface Servico {
  id: number;
  nome: string;
  descricao: string | null;
  preco: number;
  duracaoMinutos: number;
  ativo: boolean;
}

export interface Profissional {
  id: number;
  nome: string;
  telefone: string | null;
  ativo: boolean;
  usuarioId: number | null;
  /** Percentuais (0 a 100). Valem para as proximas vendas; as antigas guardam o da epoca. */
  comissaoServico: number;
  comissaoProduto: number;
}

export interface Produto {
  id: number;
  nome: string;
  descricao: string | null;
  codigoBarras: string | null;
  precoVenda: number;
  precoCusto: number;
  margem: number;
  margemPercentual: number | null;
  estoque: number;
  estoqueMinimo: number;
  estoqueBaixo: boolean;
  ativo: boolean;
}

export interface Usuario {
  id: number;
  nome: string;
  login: string;
  email: string | null;
  role: Papel;
  ativo: boolean;
}

export type StatusAgendamento = 'AGENDADO' | 'CONFIRMADO' | 'CONCLUIDO' | 'CANCELADO' | 'FALTOU';

export interface Agendamento {
  id: number;
  clienteId: number;
  clienteNome: string;
  clienteTelefone: string | null;
  profissionalId: number;
  profissionalNome: string;
  servicoId: number;
  servicoNome: string;
  servicoPreco: number;
  /** Horario local da barbearia, sem fuso: "2026-10-05T09:00:00". */
  inicio: string;
  /** Calculado pelo backend a partir da duracao do servico. */
  fim: string;
  status: StatusAgendamento;
  observacoes: string | null;
}

export type FormaPagamento = 'DINHEIRO' | 'PIX' | 'DEBITO' | 'CREDITO' | 'OUTRO';
export type StatusVenda = 'FINALIZADA' | 'CANCELADA';
export type TipoItemVenda = 'SERVICO' | 'PRODUTO';

export interface ItemDeVenda {
  id: number;
  tipo: TipoItemVenda;
  servicoId: number | null;
  produtoId: number | null;
  /** Nome do servico ou do produto, conforme o tipo. */
  descricao: string;
  quantidade: number;
  precoUnitario: number;
  /** Custo medio do produto na hora da venda. Nulo em servico. */
  custoUnitario: number | null;
  subtotal: number;
  /** Preenchido quando o servico saiu do pacote mensal. */
  assinaturaId: number | null;
  precoTabela: number | null;
}

export interface PagamentoDaVenda {
  formaPagamento: FormaPagamento;
  valor: number;
  /** O que a maquininha descontou. */
  taxaValor: number;
}

export interface Venda {
  id: number;
  clienteId: number | null;
  clienteNome: string | null;
  profissionalId: number;
  profissionalNome: string;
  agendamentoId: number | null;
  dataHora: string;
  subtotal: number;
  desconto: number;
  total: number;
  custoTotal: number;
  taxaTotal: number;
  lucroBruto: number;
  /** Vazio quando tudo saiu do pacote mensal. */
  pagamentos: PagamentoDaVenda[];
  /** Venda com comissao paga nao pode ser estornada antes de desfazer o acerto. */
  comissaoPaga: boolean;
  status: StatusVenda;
  observacoes: string | null;
  itens: ItemDeVenda[];
}

/* --- Painel inicial -------------------------------------------------------- */

/**
 * Um numero do dia com o mesmo numero de ontem. `variacaoPercentual` vem NULA quando
 * ontem foi zero - nao existe "x% a mais que zero", e a tela mostra um traco no lugar.
 */
export interface Indicador {
  valor: number;
  anterior: number;
  variacaoPercentual: number | null;
}

export interface FaturamentoNaHora {
  hora: number;
  total: number;
}

export interface OpcaoProfissional {
  id: number;
  nome: string;
}

/**
 * Tudo que o painel precisa, numa chamada so. Os blocos que o usuario nao tem
 * permissao de ver chegam NULOS - a tela simplesmente nao desenha aquele pedaco.
 */
export interface Dashboard {
  data: string;
  /** Filtro realmente aplicado pelo backend (nulo = a barbearia inteira). */
  profissionalId: number | null;
  profissionalNome: string | null;
  /** Falso para o funcionario COMUM preso na propria agenda: o seletor some. */
  podeTrocarProfissional: boolean;
  profissionais: OpcaoProfissional[];
  agendamentos: Indicador | null;
  faturamento: Indicador | null;
  clientesNovos: Indicador | null;
  profissionaisAtivos: number | null;
  profissionaisCadastrados: number | null;
  agendaDoDia: Agendamento[] | null;
  faturamentoPorHora: FaturamentoNaHora[] | null;
}

/* --- Compra de mercadoria -------------------------------------------------- */

export type StatusCompra = 'FINALIZADA' | 'CANCELADA';

export interface ItemDaCompra {
  id: number;
  produtoId: number;
  produtoNome: string;
  quantidade: number;
  /** O que o fornecedor cobrou pela unidade, do jeito que esta na nota. */
  custoUnitario: number;
  /** Esse custo ja com a parte do frete e do desconto - e o que entra no custo medio. */
  custoRateado: number;
  subtotal: number;
}

export interface Compra {
  id: number;
  fornecedorId: number;
  fornecedorNome: string;
  fornecedorDocumento: string | null;
  numeroDocumento: string | null;
  dataCompra: string;
  valorProdutos: number;
  frete: number;
  desconto: number;
  valorTotal: number;
  formaPagamento: FormaPagamento;
  parcelas: number;
  /** Nulo na compra a vista. */
  primeiroVencimento: string | null;
  status: StatusCompra;
  observacoes: string | null;
  lancadaPor: string | null;
  dataCadastro: string;
  itens: ItemDaCompra[];
}

/* --- Relatorios ------------------------------------------------------------ */

export interface LinhaDoProduto {
  id: number;
  nome: string;
  codigoBarras: string | null;
  precoCusto: number;
  precoVenda: number;
  margem: number;
  margemPercentual: number | null;
  estoque: number;
  estoqueMinimo: number;
  estoqueBaixo: boolean;
  ativo: boolean;
  /** Estoque x custo: e este numero que vai para o balanco. */
  valorAoCusto: number;
  valorAVenda: number;
  dataCadastro: string;
}

export interface TotaisDoEstoque {
  produtos: number;
  ativos: number;
  inativos: number;
  comEstoqueBaixo: number;
  semEstoque: number;
  unidadesEmEstoque: number;
  valorAoCusto: number;
  valorAVenda: number;
  lucroPotencial: number;
}

export interface RelatorioDeProdutos {
  geradoEm: string;
  linhas: LinhaDoProduto[];
  totais: TotaisDoEstoque;
}

export interface LinhaDaVenda {
  id: number;
  dataHora: string;
  clienteNome: string | null;
  profissionalNome: string;
  /** Vazia quando tudo saiu do pacote mensal. */
  formasPagamento: FormaPagamento[];
  quantidadeItens: number;
  subtotal: number;
  desconto: number;
  total: number;
  custoTotal: number;
  lucroBruto: number;
}

export interface TotaisDaVenda {
  vendas: number;
  /** Canceladas ficam fora da lista e dos totais; aparecem so aqui, para o periodo nao
   *  esconder que houve estorno. */
  canceladas: number;
  valorCancelado: number;
  subtotal: number;
  desconto: number;
  total: number;
  custo: number;
  /** Descontos da maquininha. */
  taxas: number;
  /** Servicos feitos pelo pacote mensal; nao somam no total. */
  usosDePacote: number;
  lucro: number;
  ticketMedio: number;
  /** Nulo quando nao houve venda - nao ha o que dividir. */
  margemPercentual: number | null;
}

export interface QuebraPorFormaPagamento {
  formaPagamento: FormaPagamento;
  quantidade: number;
  total: number;
  percentual: number;
}

export interface QuebraPorProfissional {
  profissionalId: number;
  nome: string;
  quantidade: number;
  total: number;
  lucro: number;
  ticketMedio: number;
}

export interface QuebraPorDia {
  data: string;
  quantidade: number;
  total: number;
}

export interface ItemVendido {
  tipo: TipoItemVenda;
  descricao: string;
  quantidade: number;
  total: number;
}

export interface RelatorioDeVendas {
  de: string;
  ate: string;
  geradoEm: string;
  profissionalId: number | null;
  profissionalNome: string | null;
  linhas: LinhaDaVenda[];
  totais: TotaisDaVenda;
  porFormaPagamento: QuebraPorFormaPagamento[];
  porProfissional: QuebraPorProfissional[];
  porDia: QuebraPorDia[];
  itensMaisVendidos: ItemVendido[];
}

export interface LinhaFinanceira {
  id: number;
  /** Pagamento na conta quitada, vencimento na que esta em aberto. */
  data: string;
  tipo: 'PAGAR' | 'RECEBER';
  descricao: string;
  categoria: string | null;
  pessoaNome: string | null;
  parcela: number | null;
  totalParcelas: number | null;
  formaPagamento: FormaPagamento | null;
  valor: number;
  vencida: boolean;
}

export interface RelatorioFinanceiro {
  de: string;
  ate: string;
  geradoEm: string;
  totais: {
    faturamentoDeVendas: number;
    contasRecebidas: number;
    entradas: number;
    saidas: number;
    /** Descontos da maquininha. */
    taxas: number;
    saldo: number;
    aReceber: number;
    aPagar: number;
    /** Os vencidos nao se limitam ao periodo: divida antiga continua sendo divida. */
    vencidoAReceber: number;
    vencidoAPagar: number;
  };
  porCategoria: {
    tipo: 'PAGAR' | 'RECEBER';
    categoria: string;
    quantidade: number;
    total: number;
    percentual: number;
  }[];
  realizadas: LinhaFinanceira[];
  emAberto: LinhaFinanceira[];
}

export interface RelatorioDeClientes {
  de: string;
  ate: string;
  geradoEm: string;
  totais: {
    clientesAtivos: number;
    clientesNovos: number;
    clientesAtendidos: number;
    atendimentos: number;
    total: number;
    mediaPorCliente: number;
    vendasAvulsas: number;
    valorAvulso: number;
  };
  linhas: {
    clienteId: number;
    nome: string;
    telefone: string | null;
    atendimentos: number;
    total: number;
    ticketMedio: number;
    ultimaVisita: string;
    novo: boolean;
  }[];
}

export interface GrupoDaAgenda {
  id: number;
  nome: string;
  agendamentos: number;
  concluidos: number;
  faltas: number;
  cancelados: number;
}

/** "valor" e a hora (0 a 23) ou o dia da semana (1 = segunda ... 7 = domingo). */
export interface ContagemDaAgenda {
  valor: number;
  quantidade: number;
}

export interface RelatorioDaAgenda {
  de: string;
  ate: string;
  geradoEm: string;
  profissionalId: number | null;
  profissionalNome: string | null;
  totais: {
    agendamentos: number;
    concluidos: number;
    emAberto: number;
    faltas: number;
    cancelados: number;
    /** Nulas quando nao ha sobre o que calcular. */
    taxaDeFalta: number | null;
    taxaDeCancelamento: number | null;
  };
  porProfissional: GrupoDaAgenda[];
  porServico: GrupoDaAgenda[];
  porDiaDaSemana: ContagemDaAgenda[];
  porHora: ContagemDaAgenda[];
  linhas: {
    id: number;
    inicio: string;
    clienteNome: string;
    profissionalNome: string;
    servicoNome: string;
    status: StatusAgendamento;
  }[];
}

/** Servicos e produtos ja vem com o desconto da venda abatido. */
export interface ResumoDeComissao {
  vendas: number;
  servicos: number;
  /** Preco de tabela dos servicos feitos pelo pacote mensal. */
  pacotes: number;
  produtos: number;
  comissao: number;
  pago: number;
  aPagar: number;
}

export interface RelatorioDeComissoes {
  de: string;
  ate: string;
  geradoEm: string;
  profissionalId: number | null;
  profissionalNome: string | null;
  totais: ResumoDeComissao;
  porProfissional: { profissionalId: number; nome: string; resumo: ResumoDeComissao }[];
  linhas: {
    vendaId: number;
    dataHora: string;
    clienteNome: string | null;
    profissionalNome: string;
    servicos: number;
    pacotes: number;
    percentualServico: number;
    produtos: number;
    percentualProduto: number;
    comissao: number;
    /** Nulo = ainda nao foi paga. */
    acertoId: number | null;
  }[];
}
