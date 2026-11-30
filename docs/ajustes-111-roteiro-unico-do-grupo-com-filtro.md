# Ajuste 111 — Roteiro único do grupo: o que os convidados põem entra no roteiro, com filtro por pessoa e "Eu não vou"

Origem: teste da Vera (30/nov). Ela discordou do modelo atual, em que o plano do convidado fica à parte ("Planos do grupo", ajuste 95b) até quem organiza aceitar ou recusar:

> "Numa viagem em grupo, acho esquisito aparecer para eles e não aparecer para mim. […] Ela queria comprar câmera no Japão, eu não. A gente precisava achar um horário que ela fosse comprar câmera e eu fosse fazer outra coisa. Saber a programação dela era importante pra mim também."

A Pri já tinha pedido "todos veem tudo de todos, com a opção só os meus". A Elba preferia a sugestão à parte, mas para não mexer no dia dela, o que o filtro "Meu roteiro" resolve.

**Decisões da Adriana (30/nov):**
- **Um roteiro só.** O que os convidados adicionam entra direto no roteiro, visível para todos, marcado com quem vai.
- **Filtro:** ver todos juntos, só o meu roteiro, ou o de um convidado.
- **"Não vamos" vira "Eu não vou".** O lugar continua no roteiro como "Só Marina". Ninguém tira do roteiro o que o outro quer fazer.

Substitui: os "Planos do grupo" no fim do dia (95b/101f), o `GroupPlanCard` e o "Não vamos" + "Recusadas" do ajuste 106 (item 1). O rateio e o conversor do 106 não mudam.

Antes de começar: ler o `CLAUDE.md`. Ao terminar: `npm run lint`, `npm test` e `npm run build`. Commit: `ajuste 111: roteiro único do grupo, filtro por pessoa e eu não vou`.

---

## 1. O plano do convidado vira parada

- Em `utils/itinerary.ts`, a divisão de dias por proximidade passa a usar **todas** as paradas do destino (`selectedPlaces`), não só as minhas (`isMyPlace`). Parada fixada (`pinnedDayISO`, "Mudar de dia") continua fixa. Parada pulada continua como hoje.
- `groupPlansByDay` / `groupPlansOfCity` deixam de montar a lista "Planos do grupo". `groupPlansOfCity` pode continuar existindo só para alimentar o bloco do item 4 (pendentes).
- A parada do convidado entra **na Agenda (nos períodos Manhã/Tarde/Noite do ajuste 104), no mapa e na contagem "Parada 1, 2…"**, como qualquer parada.
- Sai do card do dia o bloco "Planos do grupo" e sai o componente `GroupPlanCard`.
- Efeito esperado: quando os convidados entram ("Simular: uma semana antes"), uma parada sua sem dia fixado pode mudar de dia, porque a proximidade agora considera as deles. É o comportamento certo para um roteiro único. A parada do Caminito da Parte 3 do teste continua achável.

## 2. Quem vai, em cada parada

Cada parada mostra quem vai, na linha de meta (reaproveitar `MemberAvatars` + `goersText`):

| Quem vai | O que aparece |
|---|---|
| Todos | nada (é o padrão) |
| Você e parte do grupo | avatares + "Você e Marina" |
| Só você | "Só você" |
| Só convidado(s) | avatar + **"Só Marina"** e o card com **borda tracejada na cor da pessoa** (`memberColors`) |

A cor nunca é o único sinal: sempre há o texto. Conferir contraste do texto da tag (≥4,5:1) com as cores de Marina e Rodrigo.

## 3. "Eu também" e "Eu não vou"

No menu ⋯ / faixa de ações da parada ("Alterar", ajuste 88):

| Situação | Ações |
|---|---|
| Só um convidado vai | **"Eu também"** (você entra) e **"Eu não vou"** (fica "Só Marina", sai das pendentes) |
| Você e outros vão | "Mudar de dia" e **"Eu não vou"**: você sai, a parada fica com quem continua indo |
| Só você vai | "Mudar de dia" e "Tirar do roteiro" (como hoje) |

- "Eu não vou" usa a mesma lógica que hoje passa a parada para o próximo da lista quando você desmarca (`TripContext`, trecho de `addedBy === 'voce'`). Toast: **"Você não vai · Desfazer"**.
- Nada de "Não vamos" nem de "Recusadas". O `declinedPlanIds` do 106 vira **`answeredPlanIds`**: guarda os planos de convidado a que você já respondeu "Eu não vou", só para tirar das pendentes. Ele **não** tira a parada do roteiro. Zera no `resetTrip()`.
- "Tirar do roteiro" só aparece quando você é a única pessoa indo. Lugar de outra pessoa não some por ação sua.

## 4. Pendentes: o que os convidados puseram e você ainda não viu

Em Roteiro → Sugestões, o bloco "Sugestões dos convidados · N" vira **"Novidades dos convidados · N"**:
- Lista os lugares que convidados puseram e a que você ainda não respondeu (nem "Eu também" nem "Eu não vou").
- Cada linha: nome (tocar abre o detalhe do ajuste 110), "Marina vai · qui 16", e os botões **"Eu também"** e **"Eu não vou"**, mais "Ver na agenda" (já existe).
- Respondeu tudo: o bloco some. A contagem do selo do Roteiro no menu e das Novidades da Início desconta os respondidos.
- Na Início, a novidade passa a dizer **"Marina pôs Don Julio no roteiro"** (era "sugeriu").

## 5. Filtro: de quem é o roteiro que estou vendo

Na Agenda e no Mapa, logo abaixo da faixa fixa do ajuste 103, um `ToggleGroup` de seleção única (rolagem horizontal se não couber):

**Todos · Meu roteiro · Marina · Rodrigo**

- Só aparece quando há pelo menos um convidado que já entrou. Sem convidados, o app fica igual a hoje.
- Padrão: **Todos**.
- **Meu roteiro**: paradas em que você vai + eventos que você escolheu + itens de Reservas (voo, hotel, carro, ingressos são do grupo e aparecem em todos os filtros).
- **Marina** (ou Rodrigo): paradas em que ela vai + itens de Reservas. As paradas dela em que você não vai ficam com a tag "Só Marina" de sempre.
- O filtro vale para a lista e para os pinos do mapa, e é lembrado enquanto a pessoa estiver no Roteiro (estado da tela, não do `TripContext`).
- Dia que fica vazio no filtro: "Nada de {nome} neste dia." no lugar das paradas, sem esconder o dia.
- A numeração "Parada 1, 2…" é a do filtro em uso.

## 6. Dia cheio e mapa

- Aviso de dia cheio (ajuste 104): conta **as paradas de quem está no filtro**. Em "Todos" e em "Meu roteiro", conta as suas. O aviso não acende por causa das paradas "Só Marina".
- Mapa: pino de parada só de convidado com **anel na cor da pessoa** e a inicial; a legenda do mapa ganha "Só de convidado".

## 7. Testes e `CLAUDE.md`

- `itinerary.test.ts`: proximidade com paradas de convidado incluídas; parada fixada não se move quando chega parada de convidado.
- Teste do filtro: `stopsFor(filter, members)` com Todos, Meu, Marina; itens de Reservas presentes em todos.
- Teste de "Eu não vou": com Você + Marina, a parada fica "Só Marina"; "Desfazer" volta; `answeredPlanIds` tira das pendentes sem tirar do roteiro.
- `CLAUDE.md`: Roteiro (roteiro único, tags de quem vai, Eu também / Eu não vou, filtro, novidades dos convidados), substituindo o texto de "Planos do grupo" e de "Não vamos".

## Checklist de aceite

- [ ] Depois de "Simular: uma semana antes", Don Julio (Marina) e La Bombonera (Rodrigo) aparecem **na Agenda**, num período do dia, com "Só Marina" / "Só Rodrigo" e borda tracejada.
- [ ] "Eu também" no Don Julio: vira "Você e Marina", sai das Novidades dos convidados.
- [ ] "Eu não vou" na Bombonera: continua na Agenda como "Só Rodrigo", sai das Novidades e o contador cai.
- [ ] Filtro "Meu roteiro" esconde a Bombonera; "Rodrigo" mostra só o que ele vai + voo e hotel.
- [ ] Mapa respeita o filtro; pinos só de convidado têm anel colorido.
- [ ] Um dia que só passaria do limite do ritmo contando as paradas "Só Marina" não acende o aviso de dia cheio em "Todos" nem em "Meu roteiro".
- [ ] Não existe mais "Planos do grupo", "Não vamos" nem "Recusadas".
- [ ] "Recomeçar teste" zera respostas e filtro.
- [ ] `npm run lint`, `npm test` e `npm run build` sem erro.

Commit: `ajuste 111: roteiro único do grupo, filtro por pessoa e eu não vou`
