# Ajuste 109 — Seção vira "Reservas" (sem A/B) e texto de exemplo "Digite …" em todo o app

Duas decisões da Adriana (26/nov), num ajuste só.

## Parte 1 — "Reservas", nome único

### Por quê

O ajuste 102 deixou o nome da seção `/central` em teste A/B ("Minhas reservas" × "Transporte e hotel"). No menu fixo, os dois ocupam 2 linhas, e o item fica diferente dos outros 4 (Destinos, Convidados, Roteiro, Custos). Decisão: **o nome é "Reservas"**, em uma linha, igual aos outros itens. O seletor A/B sai.

O risco já registrado na análise ("Reservas" sozinho pode soar como algo a reservar, Bia) é aceito: todos os participantes acharam a seção pelo ícone da mala, e o conteúdo foi entendido assim que abriram.

### O que muda

- **`src/utils/reservasLabels.ts`**: sai o tipo `ReservasVariant` e o objeto com A e B. Fica **um conjunto só de textos**, exportado como constante (por exemplo, `RESERVAS_LABELS`):

| Chave | Texto |
|---|---|
| `name` | Reservas |
| rótulo do menu fixo | Reservas (uma linha; `navLines` vira string simples) |
| `screenTitle` | Reservas |
| `tabsLabel` | Seções de Reservas |
| `stayTab` | Hospedagem |
| `inSection` | em Reservas |
| `fromSection` | De Reservas |

  Manter o arquivo como ponto único dos textos da seção: as telas continuam lendo dele, sem escrever "Reservas" direto.
- **`src/context/PlatformContext.tsx`**: tirar `reservasVariant`/`setReservasVariant`. O hook `useReservasLabels` pode continuar existindo e só devolver a constante, para não mexer em todas as telas que o usam. Se ficar mais simples importar a constante direto, tudo bem, mas sem sobrar código morto.
- **`src/components/shell/PlatformSwitcher.tsx`**: sai o bloco "Nome da seção de reservas" (A/B) do menu do moderador. "Recomeçar teste", a linha fina e "Créditos das fotos" continuam como estão.
- **`src/components/shell/BottomNav.tsx`**: o item volta a ter rótulo de 1 linha, como os outros 4. Se o suporte a rótulo em 2 linhas (`NavItem.label` como `[string, string]`, `.labelLine`, espaço `visually-hidden`) não for mais usado por ninguém, remover. O ajuste de `.item` com `justify-content: flex-start` (ícones na mesma altura) pode ficar.
- Rota `/central`, nomes de arquivo, tipos (`CentralTab`, `CentralCostOverride`…) e o valor interno `'estadia'` **não mudam**.
- "Central 24h" (seguro) e "Mercado Central" (Santiago) são outra coisa e não mudam.

## Parte 2 — Texto de exemplo "Digite …" em todo o app

### Por quê

O ajuste 108 trocou os exemplos por instruções só nos formulários que podem ser preenchidos por arquivo. Decisão: **em todo campo do app, o texto de exemplo diz o que o campo pede, sempre começando com "Digite"**. Isso vale também para busca, data e horário.

### O que muda

| Arquivo | Campo | Hoje | Passa a ser |
|---|---|---|---|
| `src/screens/CreateTrip.tsx` | Nome da viagem | Ex.: Réveillon em família | Digite o nome da viagem |
| `src/components/inputs/DestinationField.tsx` | Destinos | Ex.: Buenos Aires | Digite a cidade |
| `src/components/inputs/DateRangeField.tsx` | Período (datas do destino, hospedagem, seguro) | dd/mm/aaaa – dd/mm/aaaa | Digite as datas |
| `src/components/inputs/DateField.tsx` | Data | dd/mm/aaaa | Digite a data |
| `src/components/inputs/TimeField.tsx` (padrão) e `StayItemForm.tsx` (check-in/out) | Horário | hh:mm | Digite o horário |
| `src/screens/InviteCompanions.tsx` | E-mail do convidado | email@exemplo.com | Digite o e-mail |
| `src/components/inputs/AirportField.tsx` | Origem / destino do voo | Cidade, aeroporto ou código | Digite a cidade ou o aeroporto |
| `src/components/inputs/CurrencySelect.tsx` | Busca de moeda | Buscar moeda | Digite a moeda |
| `src/components/itinerary/AddPlacesSheet.tsx` | O que você quer adicionar? | Restaurante, museu, bar, endereço… | Digite o nome ou o endereço do lugar |

### Cuidados

- **Datas e horário:** a máscara continua formatando enquanto a pessoa digita (dd/mm/aaaa e hh:mm), e o calendário continua igual. Só o texto de exemplo muda. Conferir que "Digite as datas" cabe no campo a 320px. Se não couber, use "Digite o período".
- **`StayItemForm.tsx`:** os dois `TimeField` passam `placeholder="hh:mm"` explícito. Tirar a prop para usar o novo padrão do componente.
- **`SearchCombobox` e `TimeField`** recebem o placeholder de quem os usa. Conferir todos os usos.
- Mensagens de erro de formato ("Valor inválido. Ex.: 450 ou 85,50") **continuam com exemplo**. Ali o exemplo ajuda a corrigir.
- O placeholder não substitui o rótulo. Os rótulos visíveis continuam.

## `CLAUDE.md`

- Substituir a seção "Nome da seção de reservas em A/B e 'Guia prático'" por: o nome visível da seção `/central` é **"Reservas"** (desde o ajuste 109; o A/B do ajuste 102 foi encerrado), lido de `reservasLabels.ts`. A parte do "Guia prático" fica igual.
- Corrigir as outras menções ao A/B ("nome visível em A/B desde o ajustes-102…") no bullet do menu fixo e na listagem de telas.
- Trocar a regra de texto de exemplo do ajuste 108 por esta, que vale para o app inteiro:

> **Texto de exemplo (placeholder):** sempre "Digite …" dizendo o que o campo pede ("Digite o valor", "Digite a cidade", "Digite a data"). Nunca um valor de exemplo nem um formato solto (nada de "Ex.: …", "450", "dd/mm/aaaa"). A exceção são as mensagens de erro de formato, que podem trazer um exemplo de como corrigir.

- Adicionar a linha: **"Responda sempre em português do Brasil."**

## Checklist de aceite

- [ ] Menu fixo: "Reservas" em 1 linha, alinhado com os outros 4 itens, a 375px e a 320px.
- [ ] Título da tela "Reservas"; abas Transporte, Hospedagem e Outros; dica da Agenda do dia "em Reservas"; selo do gasto em Custos "De Reservas".
- [ ] O menu do moderador não tem mais o bloco A/B. "Recomeçar teste" e "Créditos das fotos" funcionam.
- [ ] `grep -rn -E "Minhas reservas|Transporte e hotel|reservasVariant" src` não acha nada.
- [ ] `grep -rn 'placeholder' src`: todo texto de exemplo começa com "Digite". Nenhum "Ex.:", número, "dd/mm", "hh:mm" ou "email@".
- [ ] Datas e horários continuam com máscara e calendário funcionando.
- [ ] `CLAUDE.md` atualizado.
- [ ] `npm run lint`, `npm test` e `npm run build` sem erro.

Commit: `ajuste 109: seção Reservas e texto de exemplo "Digite…" em todo o app`
