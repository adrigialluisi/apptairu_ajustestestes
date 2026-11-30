# Ajuste 104 — Onda 2: o dia em ordem de verdade, reordenar paradas e aviso de dia cheio

Origem: análise dos 9 testes de usabilidade (`Site_Publicado/15-teste-usabilidade-mes2.html`), Onda 2 · Agenda do dia. A parte de **faixa de preço e horário de funcionamento** das atrações vem num ajuste separado (105), porque depende de pesquisa real lugar por lugar.

O que apareceu no teste:
- **A hora marcada embaralha o dia** (P0). "10h Feira de San Telmo" aparece no topo, mas a Parada 1 é a Recoleta (Pri). O evento das 20h abre o dia (Beta). Hoje o card do dia tem dois blocos separados: "Agenda do dia" (tudo com hora: voo, check-in, evento, passeio) e "Lugares" (rota por proximidade, sem hora). Lendo de cima pra baixo, parece uma sequência, e não é.
- **Querem reordenar as paradas** (P1).
- **Dias cheios demais para o ritmo escolhido** (P1). Nelson, Nando e Beto acharam alguns dias lotados com ritmo "Moderado". A Bia sugeriu avisar.

Antes de começar: ler o `CLAUDE.md`. Ao terminar: `npm run lint`, `npm test` e `npm run build`. Commit: `ajuste 104: dia em ordem por período, reordenar paradas e aviso de dia cheio`.

---

## 1. Uma sequência só por dia, dividida em Manhã, Tarde e Noite

O card do dia deixa de ter os blocos "Agenda do dia" e "Lugares" separados. Vira **uma lista única**, agrupada em até 3 períodos, nessa ordem:

| Período | Itens com hora | Rótulo |
|---|---|---|
| Manhã | antes de 12:00 | Manhã (ícone `Sunrise`) |
| Tarde | 12:00 a 17:59 | Tarde (ícone `Sun`) |
| Noite | 18:00 em diante | Noite (ícone `Moon`) |

Lugares não têm hora, e o app **não inventa hora** para eles (princípio do projeto: nada de dado fingido). O período é o jeito honesto de dar ordem sem horário.

**Regras de distribuição (padrão, antes de qualquer mudança da pessoa):**
1. **Itens com hora** (voo, ônibus, trem, check-in/out, retirada/devolução de carro, passeio, ingresso, evento) vão para o período da hora. Item sem hora (o `time: ""` de hoje) vai para o fim do dia, como já é.
2. **Lugares** seguem a rota por proximidade de hoje e enchem **Manhã e depois Tarde**: a primeira metade (arredondando pra cima) na Manhã, o resto na Tarde.
3. Lugar com categoria `vida-noturna` vai para a **Noite**.
4. **Dentro de cada período**, os itens com hora vêm primeiro, em ordem de horário, e os lugares depois. Se o período tem um item com hora **e coordenada** (evento, por exemplo), a rota dos lugares desse período **começa pelo local dele**, e não pelo hotel. Assim a Feira de San Telmo às 10h puxa os lugares de San Telmo para logo depois dela.
5. Dia com voo/ônibus/trem: os lugares não podem cair num período em que a pessoa está viajando. Se a partida é às 14:00, os lugares ficam na Manhã. Se a chegada é às 15:00, ficam na Tarde depois da chegada ou na Noite. Reaproveitar a lógica do aviso "Nesse horário vocês já vão estar a caminho" (ajustes-94), sem duplicar a regra.
6. Período sem nenhum item **não aparece** (sem "Manhã: nada aqui").

**Visual:**
- Rótulo do período no estilo do `blockLabel` de hoje (texto pequeno, caixa alta, `muted-foreground`), com o ícone.
- Itens com hora continuam com a hora à esquerda, como na Agenda do dia de hoje. Lugares continuam como `TimelineStop`.
- A numeração "Parada N" continua contínua no dia todo e conta só os lugares.
- Linha da timeline (ajustes-27) contínua entre os períodos.
- O "Dia livre" (ajustes-101) e os "Planos do grupo" no fim do dia continuam como estão.

## 2. Reordenar paradas

No menu **Alterar** de cada lugar (`stopControls` em `Itinerary.tsx`), abaixo de "Mudar de dia":

- **Mover para cima** (`ArrowUp`) e **Mover para baixo** (`ArrowDown`). Trocam a posição com o lugar vizinho. Se já é o primeiro ou o último **do período**, o movimento passa para o período vizinho: subir o primeiro da Tarde leva ao fim da Manhã. Desabilitado no primeiro lugar do dia (para cima) e no último (para baixo).
- **Período**: grupo de opções `Manhã` / `Tarde` / `Noite` (radio, igual ao "Mudar de dia"). Escolher manda o lugar para o fim do período.
- Itens com hora **não** se movem por aqui. A hora deles manda, e eles continuam abrindo a Central/Minhas reservas como hoje.

**Comportamento:**
- Mover ou trocar de período **fixa o lugar no dia** (alfinete, igual a "Mudar de dia" desde o ajuste 97). Motivo: quem arrumou a ordem não quer que a divisão por proximidade leve o lugar embora. Toast: **"Ordem salva · fixado neste dia"**.
- A ordem e o período escolhidos ficam guardados no `TripContext` (por lugar: período + posição no dia), em memória como o resto. "Deixar o app escolher o dia" (já existe) também apaga a ordem e o período manuais desse lugar.
- Lugar novo que cai num dia com ordem manual entra no fim do período dele, sem bagunçar a ordem que a pessoa fez.
- No modo **Mapa**, a numeração dos pinos segue a ordem nova.
- Acessibilidade: depois de mover, o foco fica no botão "Alterar" do mesmo lugar, na posição nova, e um aviso `aria-live` diz "{lugar} agora é a parada N".

Sem arrastar e soltar nesta versão. No celular o arraste conflita com a rolagem e é difícil de acertar com o dedo. Os botões resolvem e são acessíveis.

## 3. Aviso de dia cheio

Limite por ritmo do Perfil da viagem (campo `rhythm` das respostas do quiz no `TripContext`):

| Ritmo | Atividades por dia |
|---|---|
| Tranquilo | até 3 |
| Moderado | até 4 |
| Corrido | até 6 |
| (sem resposta) | sem aviso |

- Conta como atividade: **lugar não pulado + passeio + ingresso + evento**. Transporte, check-in/out e carro não contam.
- Dia com voo/ônibus/trem saindo ou chegando: o limite cai pela metade, arredondando pra cima (mesma ideia dos `lightDays` do ajustes-88).
- Passou do limite: uma linha logo abaixo do cabeçalho do dia, no estilo de alerta já usado em `openDaysLine` (ícone `TriangleAlert`, cor `--warning`):
  **"Dia cheio para o ritmo Moderado: 6 atividades (até 4). Dá para mover algum em Alterar → Mudar de dia."**
- A pílula do dia na faixa fixa (ajustes-103) ganha um pontinho de alerta (`--warning`, 6px, canto superior direito), com `aria-label` "{dia}, dia cheio". Assim a pessoa vê o problema sem rolar a agenda.
- Não mexe na divisão por proximidade (`proximityDays.ts`). O aviso informa, e a pessoa decide.
- Novo util puro `src/utils/dayLoad.ts` (`rhythmLimit(rhythm, isTravelDay)`, `countActivities(...)`) com teste em `node --test` (`src/utils/dayLoad.test.ts`): os 3 ritmos, dia de viagem, sem ritmo e pulado não contando.

## 4. Testes automatizados e `CLAUDE.md`

- Teste da distribuição em períodos (novo `src/utils/dayPeriods.ts` + `.test.ts`): evento às 20h fica na Noite depois dos lugares; evento às 10h com coordenada puxa a rota da Manhã; `vida-noturna` na Noite; partida às 14:00 deixa os lugares na Manhã; ordem manual mantida quando entra um lugar novo.
- `CLAUDE.md`, tela Roteiro: o dia agora é uma sequência única em Manhã/Tarde/Noite (sem blocos separados), mais o reordenar pelo Alterar e o aviso de dia cheio.

## Checklist de aceite

- [ ] Card do dia sem os blocos separados "Agenda do dia" e "Lugares": uma lista em Manhã / Tarde / Noite, sem período vazio.
- [ ] Cenário de teste, Buenos Aires: Feira de San Telmo (10h) aparece na Manhã, seguida dos lugares próximos a ela, e não antes de uma parada na Recoleta.
- [ ] Evento das 20h aparece na Noite, depois dos lugares do dia.
- [ ] Dia de voo: nenhum lugar no período em que a pessoa está viajando.
- [ ] Alterar → Mover para cima/baixo e Período funcionam, atravessam períodos, fixam o dia (alfinete) e mostram "Ordem salva · fixado neste dia".
- [ ] "Deixar o app escolher o dia" volta o lugar para a ordem automática.
- [ ] Mapa numera os pinos na ordem nova.
- [ ] Com ritmo Moderado, um dia com 5+ atividades mostra o aviso e um pontinho na pílula do dia; dia de viagem avisa a partir de 3.
- [ ] Sem ritmo respondido no Perfil: nenhum aviso.
- [ ] `npm run lint`, `npm test` (com os testes novos) e `npm run build` sem erro.

Commit: `ajuste 104: dia em ordem por período, reordenar paradas e aviso de dia cheio`
