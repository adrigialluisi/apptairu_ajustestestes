# Ajuste 121 — "Ver como convidado" pela setinha (menu do moderador)

**Data:** 06/dez/2026 · **Ramo:** `mes3-ajustes` · **Substitui:** a decisão de 02/out/2026 de fazer a visão do convidado num protótipo separado (o motivo era não confundir o teste de usabilidade; não vai haver nova rodada de teste). O `ajustes-67` antigo ("prévia Ver como convidado", `/convite/:id`) continua superado — este ajuste é outro desenho.

**Já feito antes deste ajuste (só commitar junto):** o ícone de perfil desabilitado saiu do cabeçalho da Início (`Home.tsx`, `Home.module.css`, comentário do `PlatformSwitcher.tsx`, item 0.5 do `CLAUDE.md`). Não vai ter perfil por enquanto.

## Objetivo

Mostrar, no mesmo app e com a mesma viagem, o que a **Marina Duarte** (convidada do cenário fixo) vê e faz depois de aceitar o convite. A organizadora monta a viagem; pelo menu do moderador troca pra visão da Marina; o que a Marina fizer aparece como dela quando volta pra visão da organizadora.

## 1. Entrada e saída (menu do moderador)

No `PlatformSwitcher.tsx` (toque longo na setinha), no grupo "Moderador":

- **Visão da organizadora:** novo item **"Ver como convidado"**, logo depois de "Simular: depois da viagem". Desabilitado com o mesmo `duringHint` ("Cadastre os destinos e as datas primeiro").
  Ao tocar:
  1. se a simulação do grupo ainda não rodou, roda `simulateGroupUpdate()` antes (ela já convida a Marina e o Rodrigo com o e-mail certo via `withScenarioInvites` e os faz entrar — mesmo caminho do "durante a viagem");
  2. troca a perspectiva pra Marina (seção 2);
  3. fecha o menu, vai pra `/inicio` e mostra o toast **"Vendo como Marina (convidada)"**.
- **Visão do convidado:** o menu mostra só **"Voltar como organizadora"**, **"Recomeçar teste"** e, abaixo da linha, "Créditos das fotos". Os três "Simular: …" e o "Ver como convidado" somem.
  "Voltar como organizadora" desfaz a troca, vai pra `/inicio` e mostra o toast **"Vendo como organizadora"**.
  "Recomeçar teste" também sai da visão do convidado (zera tudo como hoje).
- **Sem faixa fixa na tela** indicando o modo: o app tem que parecer o app real da Marina. O indicador é o menu do moderador e o toast.

## 2. Como fazer a troca de perspectiva (sem espalhar `if` por todo lado)

Hoje o app inteiro trata `'voce'` (`MemberId`, `YOU` em `costs.ts`) como "quem está usando o app" — são ~60 usos. **Não trocar esses usos.** Em vez disso, a troca de visão **troca os ids nos dados**:

- Criar `src/utils/perspective.ts` com uma função pura `swapPerspective(state, guestId)` que troca **`'voce'` ↔ `guestId`** (o `TripCompanion.id` da Marina) em **todo campo que guarda um `MemberId`**: `TripPlaceSelection.addedBy` e `alsoWantedBy`, `Expense.paidBy` e `splitWith`, `CentralCostOverride.paidBy` e `splitWith`, fotos (`TripPhoto` — quem adicionou), respostas "Eu não vou"/recusas, `unseenUpdates`/`homeUpdates` que guardem ids de membro, e qualquer outro campo com `MemberId` que aparecer (procurar por `MemberId`, `addedBy`, `paidBy`, `splitWith`, `alsoWantedBy`, `'voce'` em `TripContext.tsx` e nos utils). A função é uma involução: aplicar duas vezes devolve o estado original. **Escrever `perspective.test.ts`** provando isso e cobrindo cada campo.
- **Lista de convidados na visão da Marina:** o registro `TripCompanion` com o id da Marina passa a representar a **organizadora** (`status: 'entrou'`, `name: 'Juliana Prado'`, `initials: 'JP'`, `email: 'juliana.prado@email.com'`, novo campo opcional `role: 'organizadora'`). Rodrigo e os convites pendentes ficam como estão. Ao voltar, o registro volta a ser a Marina. Guardar o nome da organizadora numa constante em `src/data/mockCompanions.ts` (`MOCK_ORGANIZER`), fácil de trocar — é nome fictício, a organizadora não tem nome no app.
- **Estado novo no `TripContext`:** `viewer: 'organizadora' | 'convidado'` (padrão `'organizadora'`), `enterGuestView()` e `exitGuestView()` (aplicam o `swapPerspective` em todos os `useState` envolvidos, de uma vez), zerado no `resetTrip()` (que sai do modo antes de zerar). Um hook `useViewer()` (ou `trip.viewer`) pras telas saberem o papel.
- **Documentos pessoais:** são da pessoa, não da viagem. No `DocumentsContext`, guardar duas listas (a da organizadora e a da Marina) e mostrar a do `viewer` atual. A da Marina começa vazia. "Recomeçar teste" limpa as duas.
- Cor dos avatares: `assignMemberColors` já usa `'voce'`; conferir que a organizadora, na visão da Marina, ganha uma cor de convidado e que as cores do Rodrigo não mudam entre as duas visões.

Resultado esperado: tudo que a Marina adicionar, lançar ou recusar na visão dela fica com `addedBy`/`paidBy` = `'voce'` enquanto ela está lá, e vira "Marina" quando a organizadora volta — sem nenhuma tela saber disso.

## 3. O que a convidada vê e pode fazer

Regra geral: **vê a viagem inteira; colabora no Roteiro e em Custos; não mexe na estrutura da viagem nem nas reservas de outros.** Usar `viewer === 'convidado'` só nos pontos abaixo.

| Seção | Na visão da convidada |
|---|---|
| **Início** | Saudação "Olá, Marina! 👋". Hero card da viagem igual (abre Destinos). Avisos e "Meus documentos" (dela). **Somem:** carrossel "Viagens passadas", card de assinatura/"Sua primeira viagem terminou", "Nova viagem" (o link e o fluxo). Botão do rodapé: "Abrir viagem". Logo abaixo do card, linha discreta "Organizada por Juliana Prado" com o avatar. |
| **Destinos** | Somente leitura: os resumos dos Passos 1 e 2 sem "Editar", sem "Salvar", sem formulário. Sem o card de sugestão "Ir pra Central". |
| **Reservas (Central)** | Vê tudo nas 3 abas. Sem "Adicionar", sem "Editar", sem "Excluir", sem "Enviar voucher". Pode abrir o detalhe e o anexo. Estado vazio da aba: "A organizadora ainda não adicionou reservas aqui." |
| **Convidados** | Lista "Quem vai": Juliana Prado com a tag "Organizadora", Rodrigo, e os convites pendentes só como "Convite enviado" (sem mostrar e-mail). **Sem** campo de convidar, sem remover. |
| **Roteiro** | Igual ao da organizadora, com o filtro Todos/Meu/por convidado funcionando a partir dela. Pode: adicionar lugar (Sugestões, busca, "+ Adicionar"), "Eu também vou", "Eu não vou", fotos e gasto na parada. As sugestões da organizadora aparecem pra ela como sugestões de convidado (é a troca de ids fazendo o trabalho — não escrever código pra isso). **Não pode:** mudar de dia, reordenar, fixar/"Deixar o app escolher o dia" lugares que **não** são dela; nos dela pode. Dicas e conversor iguais. |
| **Custos** | Igual: lança gasto, vê lançamentos e rateio. Gasto lançado por outra pessoa: sem Editar/Excluir. Custos que vêm das reservas da Central: só leitura. |
| **Documentos** | Os da Marina (lista própria, começa vazia), mesmo comportamento de hoje. |
| **Assinatura / Memórias** | Sem acesso a `/assinatura`. Memórias/Recordação da viagem atual seguem como hoje (se a organizadora tiver, ela também vê). |

Selos de progresso do menu fixo e cards de "próximo passo" (`SuggestionCard`): **não aparecem** na visão da convidada (são da trilha de quem monta a viagem).

Rotas que a convidada não pode usar (`/assinatura`) redirecionam pra `/inicio`.

## 4. Não fazer

- Não criar um segundo app, ramo ou repositório.
- Não trocar os usos de `'voce'` espalhados no código (a troca de ids resolve).
- Não persistir nada novo (continua tudo em memória; recarregar apaga tudo, como hoje).
- Não mudar nada na visão da organizadora além do item novo no menu.

## 5. Conferência antes de finalizar

1. `npm run lint`, `npm run build` e os testes (`perspective.test.ts` novo + os existentes).
2. Roteiro manual: criar a viagem do cenário (3 destinos, datas de 14 a 27/11) → adicionar 2 lugares e 1 gasto → "Ver como convidado" → conferir Início ("Olá, Marina!", "Organizada por Juliana Prado", sem viagens passadas e sem "Nova viagem") → no Roteiro, os lugares da organizadora aparecem com a tag da Juliana → adicionar 1 lugar e lançar 1 gasto como Marina → tentar editar Destinos e uma reserva (não pode) → "Voltar como organizadora" → o lugar e o gasto aparecem como da Marina, os da organizadora como "Você".
3. Repetir "Ver como convidado" → "Voltar" duas vezes seguidas e conferir que nada duplica nem troca de dono.
4. Atualizar o `CLAUDE.md`: item 0.5 (Início) e a seção do menu do moderador, citando este doc; tirar a frase "A visão do convidado é outro protótipo" do comentário de `mockCompanions.ts`.
5. Commit no ramo `mes3-ajustes`: "ajuste 121: ver como convidado + sem ícone de perfil".

## Revisão 06/dez

Vale sobre o que está acima onde discordar.

1. **"Ver como convidado" sempre liberado.** O item do menu do moderador não fica mais desativado.
   - **Viagem com destino com datas:** como antes — roda o `simulateGroupUpdate` se ainda não rodou e troca a perspectiva.
   - **Viagem sem destino com datas:** monta antes a **viagem do cenário fixo** (`buildScenarioTrip`, `src/data/mockScenarioTrip.ts`, testado em `mockScenarioTrip.test.ts`) e só então roda o `simulateGroupUpdate` (Marina e Rodrigo entram e trazem os lugares e gastos simulados) e troca a perspectiva. Substitui o nome, os destinos, o perfil, as reservas de Transporte e Hospedagem e os lugares que já existissem sem datas.
   - **O que a viagem do cenário tem** (só dado que já existe no projeto):
     - nome "Latam" e os destinos do `cities.json`: Buenos Aires 14–19/11, Santiago 19–23/11, San Pedro de Atacama 23–27/11/2026; Destinos e Perfil já salvos;
     - perfil da seção 1b do roteiro 15: Turístico + Fora do circuito, Moderado, Confortável, Amigos, Gastronomia + Cultura e história + Natureza, primeira vez;
     - Transporte, pelos vouchers de exemplo (`mockVouchers.ts`): trem Tigre (16/11), voo LA 4550 BA → Santiago, carro Hertz em Santiago (21/11), voo LA 250 Santiago → Calama, transfer Transvip Calama → San Pedro e a volta em 2 trechos (LA 341 + LA 8070), cada um com o comprovante anexado e o destino calculado pelo app. O voo de ida AR 1241 não tem voucher e fica de fora;
     - Hospedagem: Magnolia, Cumbres Lastarria e Casa Solcor (vouchers de exemplo, hotéis do `hotels.json`);
     - custo das reservas vazio: os vouchers não trazem valor, e nada é inventado;
     - lugares da organizadora (`places.json`), nenhum dos que a Marina e o Rodrigo trazem nem das reservas deles: MALBA, Cemitério da Recoleta e Feira de San Telmo; La Moneda, Museu Chileno de Arte Pré-Colombiano e Cerro San Cristóbal; Pukará de Quitor e Iglesia de San Pedro.
   - **Marina saiu da viagem depois da simulação:** é convidada de novo e entra, sem novas contribuições.
2. **Início da Marina:**
   - "Meus documentos" (os dela) e **"Minha assinatura"**, a mesma linha de lista. `/assinatura` abre também na visão da convidada (saiu o redirecionamento pra Início).
   - Rodapé com dois botões: **"Abrir viagem"** (primário, Destinos) e **"Nova viagem"** (secundário, logo abaixo). Com a simulação "durante a viagem", o primário continua "Ver o dia de hoje".
   - "Nova viagem" abre a mesma confirmação da organizadora, com o texto **"Você vai sair da viagem {nome} e começar uma viagem sua."**. Ao confirmar, sai da visão da convidada e começa uma viagem vazia (`resetTrip`, como a "Nova viagem" de sempre: a viagem em memória é uma só).
3. **Roteiro → Sugestões da Marina** (a visão da organizadora não muda):
   - **O que já está na viagem aparece como selecionado.** Lugar que qualquer pessoa do grupo pôs mostra no cartão o mesmo "✓ Na agenda" dos lugares dela (`SuggestionsPanel`, `shownInAgenda`), sem a tag de quem sugeriu e sem "Marina vai · toque + pra ir também". O menu do "✓ Na agenda" tem "Ver na agenda" e, só no que é dela, "Tirar da agenda" (`onRemove` opcional no `AgendaAction`).
   - **Ela não responde ao que os outros puseram.** Somem o bloco "Novidades dos convidados · N" das Sugestões, o "Eu também" e o "Eu não vou" do "Alterar" das paradas (sem nenhum item que caiba a ela, o "Alterar" não aparece; nas dela continua igual), o "Tirar da agenda" do pino no mapa num lugar em que ela não vai (`onRemove` opcional no `MapPinActions`) e o card "… pôs … no roteiro" das Novidades da Início. A folha de detalhe só informa quem vai, sem pedir resposta.
   - **Ela sugere lugares.** O "Adicionar à agenda" dos cartões ainda não escolhidos, a busca e o "+ Adicionar" continuam; o que ela põe é dela (`addedBy` = id da Marina depois da troca) e, na visão da organizadora, aparece em "Novidades dos convidados" com "Marina vai · {dia}", como os lugares simulados.
   - O filtro "Todos · Meu roteiro · Juliana · Rodrigo", a tag "Só Juliana" e a borda tracejada das paradas continuam como estavam.
