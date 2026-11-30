# Ajuste 106 — Onda 3: recusar sugestão de convidado, "você deve pra quem" e conversor que não vira gasto

Origem: análise dos 9 testes de usabilidade (`Site_Publicado/15-teste-usabilidade-mes2.html`), Onda 3 · Grupo e custos.

- **Recusar sugestão** (P0). "Faltou eu poder falar: não vamos" (Beta, Nando, Beto). Hoje uma sugestão de convidado só pode ser aceita (✓) ou ignorada, e a ignorada fica pendente para sempre. Decisão da Adriana (16/nov): **"Não vamos" simples**. Quem organiza tira a sugestão, sem votação.
- **"Devo para quem?"** (P0). Com 3 ou mais pessoas, o cartão de cada um diz "deve R$ X" sem dizer a quem (Lu). A lista "Pra acertar as contas" existe, mas fica embaixo e ninguém ligou uma coisa à outra. O Beto não entendeu "Paguei 4.708 e minha parte foi 4.741".
- **Filtrar pelos próprios gastos** (Pri): tocar no próprio nome deveria mostrar só os lançamentos dele.
- **Conversor ≠ gasto** (P1). A Beta converteu o dinheiro que ia sacar e isso virou gasto: "é o dinheiro que estou levando". O botão "Lançar como gasto", largo e logo abaixo do resultado, parece o próximo passo natural da conversão.

Antes de começar: ler o `CLAUDE.md`. Ao terminar: `npm run lint`, `npm test` e `npm run build`. Commit: `ajuste 106: recusar sugestão, você deve pra quem e conversor sem gasto`.

---

## 1. "Não vamos" nas sugestões dos convidados

### Onde aparece
1. **Roteiro → Sugestões → "Sugestões dos convidados"** (`GuestChoicesList`): cada linha ganha, ao lado do ✓ atual, um botão **"Não vamos"** (ícone `X`, variante secundária, alvo ≥44px, `aria-label` "Não vamos a {lugar}").
2. **Agenda → card do dia → "Planos do grupo"**: o mesmo botão em cada plano.

### O que acontece
- O plano sai das duas listas e **não conta mais** como pendente: o número de "Sugestões dos convidados · N", o selo de novidade do Roteiro no menu fixo e as Novidades da Início descontam ele.
- Toast: **"Sugestão recusada · Desfazer"**. "Desfazer" volta o plano exatamente para onde estava.
- Lugar que você já tinha marcado como seu (✓) não mostra "Não vamos". Para tirar, continua valendo o "Tirar do roteiro" de hoje.
- No fim de "Sugestões dos convidados", uma linha recolhida **"Recusadas · N"** (`Collapsible`, fechada por padrão) lista as recusadas, cada uma com **"Reconsiderar"**, que volta a pendente. Sem recusadas, a linha não aparece.
- Não simular o lado do convidado (a visão dele é outro protótipo, decisão de 02/out). Nada de "Marina foi avisada".

### Dados
- `TripContext`: `declinedPlanIds: string[]` (id da seleção do convidado), com `declinePlan(id)` e `undoDeclinePlan(id)`. Zera no `resetTrip()` (ou seja, no "Recomeçar teste").
- Onde se monta `guestRows`, `plansByDestination` e a contagem de novidades (`unseenUpdates.roteiro`), filtrar os recusados.

## 2. Rateio: cada um sabe pra quem deve

Aba **Rateio** de Custos (`SettlementPanel.tsx`):

1. **Seu cartão primeiro**, destacado (borda `--accent` fina), antes dos outros membros.
2. No cartão de **cada membro que deve**, abaixo do saldo, as transferências dele, tiradas da mesma `computeTransfers` que já monta "Pra acertar as contas":
   - "Você deve R$ 120,00 **pra Marina**" / "e R$ 80,00 **pra Rodrigo**".
   - Para quem vai receber: "Vai receber R$ 200,00 **de Rodrigo**".
   - Cada linha com o botão **"Registrar pagamento"**, que abre o mesmo `PaymentForm` de hoje. Não duplicar a lógica: o bloco "Pra acertar as contas" continua embaixo, para a visão do grupo inteiro.
3. **Conta explicada em uma linha**, no lugar de "Pagou X" e "Sua parte Y" soltos:
   **"Você pagou R$ 4.708,00 e sua parte é R$ 4.741,00: faltam R$ 33,00."**
   (Ou "…sua parte é R$ 4.500,00: sobram R$ 208,00 pra receber.") Valores iguais: "Você pagou exatamente a sua parte." Para outros membros, o mesmo texto na 3ª pessoa ("Marina pagou… a parte dela…").
4. "Fora do acerto (quem não está no app)" continua igual, abaixo dessa linha.

## 3. Tocar num nome filtra os lançamentos

- No Rateio, o nome de cada membro vira um link: **"Ver lançamentos de {nome}"** (para você: "Ver meus lançamentos").
- Tocar troca para a aba **Lançamentos** filtrada: aparecem os gastos que a pessoa **pagou ou em que tem parte**. No topo, um chip **"Só de {nome} ✕"** (ou "Só os meus ✕"); tocar no ✕ tira o filtro.
- O filtro vale só enquanto a pessoa está em Custos (estado da tela, não do `TripContext`). Lista vazia com filtro: "Nenhum lançamento de {nome} ainda."

## 4. Conversor não puxa para gasto

Aba **Conversor** (`CurrencyConverter.tsx`):

- O botão largo **"Lançar como gasto" sai**. A conversão termina na tabela, e esse é o resultado.
- No lugar dele, abaixo da tabela, um link discreto (variante `link`, ícone `Plus`): **"Gastou esse valor? Lançar como gasto"**. Ele continua abrindo o formulário de "Lançar gasto" pré-preenchido (`handleLaunchFromConverter`, sem mudança).
- Formulário aberto pelo conversor: título **"Novo gasto"** e uma linha de apoio "Valor trazido do conversor. Confira antes de salvar." Nada é salvo sem tocar em "Salvar".
- Vale também para o atalho do Guia prático → Dinheiro e câmbio (ajuste 62), que abre o conversor.

## 5. Testes e `CLAUDE.md`

- `settlement.test.ts`: função nova `transfersOf(memberId, transfers)` (devo pra / recebo de), com 3 pessoas e um acerto parcial já registrado.
- Teste dos planos recusados: recusado sai da contagem de pendentes; "Desfazer" e "Reconsiderar" voltam; `resetTrip` zera.
- `CLAUDE.md`: Roteiro (Não vamos e Recusadas), Custos (rateio por pessoa, filtro por nome, conversor sem botão de gasto).

## Checklist de aceite

- [ ] Depois de "Simular: uma semana antes", uma sugestão da Marina recebe "Não vamos": some de Sugestões dos convidados e de Planos do grupo, o contador cai em 1, e o toast permite desfazer.
- [ ] "Recusadas · 1" aparece recolhida; "Reconsiderar" volta a sugestão para pendente.
- [ ] "Recomeçar teste" zera as recusadas.
- [ ] Rateio com você, Marina e Rodrigo: seu cartão vem primeiro e diz pra quem você deve ou de quem vai receber, com "Registrar pagamento" ali mesmo.
- [ ] A linha da conta explica o saldo ("…faltam R$ 33,00").
- [ ] "Ver meus lançamentos" leva para Lançamentos filtrado, com o chip "Só os meus ✕".
- [ ] Conversor: converter um valor não mostra mais o botão largo; o link "Gastou esse valor?" abre "Novo gasto" pré-preenchido, que só é salvo ao tocar em "Salvar".
- [ ] `npm run lint`, `npm test` e `npm run build` sem erro.

Commit: `ajuste 106: recusar sugestão, você deve pra quem e conversor sem gasto`
