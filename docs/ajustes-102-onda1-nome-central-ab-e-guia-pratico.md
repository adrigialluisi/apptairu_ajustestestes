# Ajuste 102 — Onda 1: dois nomes para a "Central" (A/B) e "Dicas" vira "Guia prático"

Origem: análise dos 9 testes de usabilidade (27/out a 02/nov/2026, página `Site_Publicado/15-teste-usabilidade-mes2.html`). Primeira onda do Mês 3 · Ajuste do protótipo, a de **nomes e onde achar as coisas**.

- **"Central" não é claro** para 8 de 9 participantes. Todos acharam a seção pelo ícone da malinha, não pela palavra. Decisão da Adriana (16/nov): **ver duas versões do nome lado a lado** no próprio app, e então escolher uma.
  - **A — "Minhas reservas"** (sugestão da Bia; "Reservas" sozinho soa como algo que ainda vai ser reservado).
  - **B — direta, dizendo o que tem dentro**: "Transporte e hotel".
- **"Sugestões" × "Dicas" parecem a mesma coisa** (Nando, Beta, Pri, Lu). O conteúdo das Dicas é prático (transporte, dinheiro e câmbio, segurança…). Decisão: **"Dicas" vira "Guia prático"**.
- Fora deste ajuste: as abas do Roteiro já ficam fixas no topo desde o ajuste 101 (conferido, nada a fazer).

Antes de começar: ler o `CLAUDE.md`. Ao terminar: `npm run lint`, `npm test` e `npm run build`. Commit: `ajuste 102: nome da Central em A/B e Guia prático`.

---

## 1. Seletor A/B no menu do moderador

O nome da seção é configuração de teste, não dado da viagem: **não** vai no `TripContext` e **não** volta ao padrão no "Recomeçar teste".

- Em `src/context/PlatformContext.tsx` (já guarda a outra configuração de teste, iOS/Android), adicionar:
  - `reservasVariant: 'a' | 'b'` (padrão `'a'`) e `setReservasVariant`.
- Novo `src/utils/reservasLabels.ts` com uma função `reservasLabels(variant)` que devolve **todos** os textos visíveis da seção (tabela da seção 2). Nenhuma tela escreve o nome direto; todas leem daqui.
- Em `src/components/shell/PlatformSwitcher.tsx`, no menu "Moderador", **entre "Recomeçar teste" e a linha fina dos créditos**:
  - Um pequeno título `Nome da seção de reservas` (mesmo estilo do título "Moderador").
  - Duas opções, uma embaixo da outra: `A · Minhas reservas` e `B · Transporte e hotel`. A ativa tem um ✓ (`Check` do lucide) à direita e `aria-pressed="true"`. Tocar troca na hora e **não fecha** o menu (pra comparar rápido).
- Rota (`/central`), nomes de arquivo, tipos (`CentralTab`, `CentralCostOverride`…) e o valor interno `'estadia'` **não mudam**. É só texto visível.

## 2. Textos por versão

| Onde | Hoje | A | B |
|---|---|---|---|
| Menu fixo (`BottomNav.tsx`) | Central | Minhas / reservas (2 linhas) | Transporte / e hotel (2 linhas) |
| Título da tela (`Central.tsx`, `AppBar`) | Central da viagem | Minhas reservas | Transporte, hotel e outros |
| `label` (aria) das abas (`Central.tsx`) | Seções da Central | Seções de Minhas reservas | Seções de Transporte e hotel |
| Aba do meio (`Central.tsx`) | Hospedagem | Hospedagem | **Hotel** |
| Dica ao tocar num item da Agenda do dia (`Itinerary.tsx`, `openHint`) | abrir na Central | abrir em Minhas reservas | abrir em Transporte e hotel |
| Selo do gasto que veio da seção (`ExpenseCard.tsx`) | Da Central | De Minhas reservas | De Transporte e hotel |
| Estado vazio de Custos (`CostSummary.tsx`) | …colocar na Central aparecem aqui… | …colocar em Minhas reservas aparecem aqui… | …colocar em Transporte e hotel aparecem aqui… |

Os textos de dentro das abas ("Adicionar hospedagem" etc.) ficam como estão nas duas versões.

## 3. Rótulo em 2 linhas no menu fixo (o ajuste de tamanho)

Cada item do menu tem ~71px úteis (375px ÷ 5, menos o padding). "Minhas reservas" e "Transporte e hotel" não cabem em 1 linha a 11px. Encurtar a fonte deixaria esse item diferente dos outros. Por isso: **2 linhas, quebra controlada**.

- `NavItem.label` passa a aceitar `string | [string, string]`. Com array, renderiza as duas partes em `<span>` separados (`display: block`), sem depender da quebra automática do navegador.
- `BottomNav.module.css`:
  - `.item`: `justify-content: flex-start` (os ícones dos 5 itens ficam na mesma altura, tenha o rótulo 1 ou 2 linhas).
  - `.label`: continua `white-space: nowrap` em cada linha; `line-height: 1.15`.
  - A altura do menu cresce só o necessário pra 2 linhas (~13px). Conferir que continua ≥ 44px de alvo de toque e que o `padding-bottom` da área segura do iPhone segue funcionando.
- Leitor de tela lê o nome inteiro numa frase só ("Minhas reservas"), não duas palavras soltas: `aria-label` no link com o nome completo, ou a segunda linha precedida de um espaço `visually-hidden`.
- Conferir nas duas versões a 375px e a 320px (iPhone SE): nenhuma linha pode cortar nem encostar no item vizinho. Se a 320px "Transporte" encostar, reduzir o `letter-spacing` só dessa linha (não a fonte).

## 4. "Dicas" vira "Guia prático"

- `Itinerary.tsx`, botão ao lado do select de cidade: texto **"Guia prático"**, ícone `BookOpen` (lucide) no lugar da lâmpada, `aria-label` **"Guia prático de {cidade}"**. Conferir se o botão continua cabendo na linha com o select a 375px; se apertar, o select encolhe (o botão não quebra linha).
- `LocalTips.tsx`:
  - título: **"Guia prático de {cidade}"** (sem cidade: "Guia prático");
  - sem dados: **"Guia prático ainda não disponível pra {cidade}."**
- Rota (`/roteiro/dicas/:destinationId`), nome do arquivo e dados (`localTips.json`) não mudam.
- Atualizar no `CLAUDE.md` as menções de tela a "Dicas"/"Dicas locais" e "Central" (registrar que o nome visível agora vem de `reservasLabels` e que existe o seletor A/B no menu do moderador).

## Checklist de aceite

- [ ] Toque longo no seletor iOS/Android abre o menu do moderador com "Nome da seção de reservas", A e B, e a A marcada por padrão.
- [ ] Trocar A ↔ B muda na hora: menu fixo, título da tela, aba Hospedagem/Hotel, dica da Agenda do dia, selo do gasto em Custos e estado vazio de Custos. O menu do moderador continua aberto.
- [ ] "Recomeçar teste" zera a viagem mas **mantém** a versão escolhida.
- [ ] A palavra "Central" não aparece em nenhum texto visível do app (fora "Central 24h" do seguro e "Mercado Central" de Santiago, que são outra coisa).
- [ ] Menu fixo: ícones alinhados na mesma altura; rótulo de 2 linhas sem cortar a 375px e a 320px, nas duas versões; os outros 4 itens com 1 linha.
- [ ] Leitor de tela anuncia "Minhas reservas" / "Transporte e hotel" como um nome só.
- [ ] Botão "Guia prático" com ícone de livro no Roteiro (nas partes Sugestões e Agenda); a tela abre com "Guia prático de {cidade}".
- [ ] `npm run lint`, `npm test` e `npm run build` sem erro.

Commit: `ajuste 102: nome da Central em A/B e Guia prático`
