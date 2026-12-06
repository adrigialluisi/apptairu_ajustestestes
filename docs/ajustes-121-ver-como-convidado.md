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
