# Ajuste 105 — Onda 2: faixa de preço e horário de funcionamento nos lugares

Origem: análise dos 9 testes de usabilidade (`Site_Publicado/15-teste-usabilidade-mes2.html`), item P0 "Atrações sugeridas com preço e horário". A Beta pediu faixa de preço, horário de funcionamento, valor do ingresso e se serve pra jantar ou café. O Emiliano achou o Don Julio caro para um orçamento "moderado" sem que o app avisasse. **Estrelas ficam de fora**: só poderiam vir copiadas do Google, e o protótipo não usa dado que não é nosso nem nota inventada.

Dados novos: `docs/dados/places-horarios-precos.json`, pesquisados na web em 18/nov/2026, com fonte por lugar. Nesta leva, **os 31 lugares de Buenos Aires**. Santiago e San Pedro de Atacama entram depois **no mesmo arquivo, no mesmo formato**: a tela tem que funcionar com lugar sem dado (não mostra nada) e passar a mostrar sozinha quando o dado chegar.

Antes de começar: ler o `CLAUDE.md`. Ao terminar: `npm run lint`, `npm test` e `npm run build`. Commit: `ajuste 105: faixa de preço e horário nos lugares`.

---

## 1. Dados

- Copiar `docs/dados/places-horarios-precos.json` para **`src/data/placeDetails.json`**, como está.
- **Não mexer em `src/data/places.json`**: ele tem `wikiTitle` e fotos corrigidos à mão que não existem no `docs/dados/places.json`.
- Em `src/data/index.ts`:
  - novo tipo `PlaceDetails` (`priceKind`, `hours: string | null`, `openDays?: number[]`, `note?: string`, `sourceUrl: string | null`) e `PriceKind` (`'gratis' | 'gratis-reserva' | 'pago' | '$' | '$$' | '$$$' | '$$$$'`);
  - `getPlaceDetails(id): PlaceDetails | undefined`;
  - `priceLabel(kind)`: usa o mapa `priceKinds` do próprio JSON ("Grátis", "Ingresso pago", "Caro"…).
- **Dias de funcionamento num lugar só**: onde hoje se lê `place.openDays` (aviso `openDaysLine` no Roteiro e divisão por proximidade em `proximityDays.ts`, ajuste 95), passar a usar uma função `effectiveOpenDays(place)`: `openDays` do `placeDetails` se existir, senão o de `places.json`. Hoje só a Feria de Mataderos tem `openDays` em `places.json`, e o dado novo confirma o mesmo valor (`[0]`).
  - Consequência esperada: a divisão por proximidade passa a evitar pôr o Rosedal, a Reserva Costanera Sur, La Brigada e El Desnivel na segunda, e o MALBA e o Museu Gardel na terça. Ela já faz isso para Mataderos. Conferir com o cenário de teste (Buenos Aires de 14 a 19/11).

## 2. Onde aparece

### Card de lugar nas Sugestões
Uma linha nova, logo abaixo do "por que" curto do card:

**[ícone] Ingresso pago · Ter a dom, 10h–18h**

- Ícone `Ticket` para grátis, inscrição ou pago; `Wallet` para `$`…`$$$$`.
- Restaurante: mostrar os cifrões e a palavra, por exemplo **"$$$$ · Muito caro"**. `aria-label`: "Preço: muito caro".
- `hours` nulo: só o preço. Lugar sem dado: a linha não aparece.
- Texto 14px, `muted-foreground`, 1 linha com reticências se não couber. Não aumentar a altura do card do carrossel além do necessário para essa linha.

### Parada no Roteiro (`TimelineStop`)
Dentro do bloco de tags, onde já fica o `openDaysLine`:

1. Mesma linha de preço e horário do card.
2. O aviso de dia fechado (`openDaysLine`) continua como está, agora alimentado por `effectiveOpenDays`. Quando o lugar fecha no dia da parada, o aviso em âmbar substitui o horário (os dois juntos seriam redundantes).
3. `note`, se houver: em texto 13px, `muted-foreground`, até 2 linhas. Exemplo: "Fecha às segundas e em dias de chuva ou vento forte."
4. `sourceUrl`, se houver: link discreto **"Fonte"** (abre em nova aba, `rel="noopener"`), ao fim da nota. Atende ao pedido da Pri de ver de onde veio a informação.

### Prévia da busca (folha "Adicionar")
Na prévia do lugar (ajustes 97/99), mesma linha de preço e horário + `note`. Lugares vindos da busca ao vivo (OpenStreetMap) não têm dado e continuam como hoje.

## 3. Orçamento do perfil

Aviso leve só para restaurante, sem bloquear nada. Perfil com orçamento **"Econômico"** e lugar `$$$` ou `$$$$`, ou orçamento **"Moderado"** e lugar `$$$$`:
- No card das Sugestões, a linha de preço ganha o sufixo **"· acima do seu orçamento"** em `--warning`.
- O lugar continua aparecendo e pode ser adicionado normalmente. Não mexer na ordenação por perfil (`rankPlacesByProfile`).
- Sem orçamento respondido: sem aviso.

## 4. Testes e `CLAUDE.md`

- Teste (`node --test`) de `effectiveOpenDays`: dado novo tem prioridade; sem dado novo, usa `places.json`; sem nenhum, `undefined`.
- Teste do aviso de orçamento: Econômico + `$$$`; Moderado + `$$$$`; Moderado + `$$$` (sem aviso); sem orçamento.
- `CLAUDE.md`: registrar `src/data/placeDetails.json` (origem, data da pesquisa, "estrelas não entram, por princípio") e que Santiago e Atacama serão acrescentados no mesmo arquivo.

## Checklist de aceite

- [ ] Sugestões de Buenos Aires: Teatro Colón mostra "Ingresso pago · Visitas guiadas todos os dias, 9h–17h"; Don Julio mostra "$$$$ · Muito caro · Todos os dias, 12h–16h e 19h–1h".
- [ ] Lugar de Santiago ou Atacama (ainda sem dado): card e parada iguais a antes, sem linha vazia.
- [ ] Roteiro: parada da La Brigada numa segunda mostra o aviso de fechado no lugar do horário.
- [ ] Com orçamento Moderado, o Don Julio mostra "· acima do seu orçamento"; La Cabrera (`$$$`) não mostra.
- [ ] Link "Fonte" abre a página certa em nova aba.
- [ ] Divisão por proximidade não põe na segunda o Rosedal, a Reserva Costanera Sur, La Brigada e El Desnivel; nem na terça o MALBA e o Museu Gardel, quando há outro dia possível.
- [ ] `src/data/places.json` sem alteração.
- [ ] `npm run lint`, `npm test` e `npm run build` sem erro.

Commit: `ajuste 105: faixa de preço e horário nos lugares`
