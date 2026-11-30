/**
 * Nome visível da seção de reservas (rota `/central`): "Reservas", nome único desde o ajustes-109
 * (o teste A/B de nomes do ajustes-102 foi encerrado). Nenhuma tela
 * escreve o nome direto: todas leem daqui. Rota, arquivos, tipos e o valor interno `'estadia'`
 * não mudam.
 */
export interface ReservasLabels {
  /** nome da seção numa frase só (leitor de tela, textos corridos) */
  name: string;
  /** rótulo do menu fixo, uma linha como os outros 4 itens */
  navLabel: string;
  /** título da tela (AppBar) */
  screenTitle: string;
  /** aria-label das abas da tela */
  tabsLabel: string;
  /** aba do meio (valor interno 'estadia') */
  stayTab: string;
  /** "em Reservas" — dica da Agenda do dia, textos corridos */
  inSection: string;
  /** selo do gasto que veio da seção, em Custos */
  fromSection: string;
}

export const RESERVAS_LABELS: ReservasLabels = {
  name: 'Reservas',
  navLabel: 'Reservas',
  screenTitle: 'Reservas',
  tabsLabel: 'Seções de Reservas',
  stayTab: 'Hospedagem',
  inSection: 'em Reservas',
  fromSection: 'De Reservas',
};
