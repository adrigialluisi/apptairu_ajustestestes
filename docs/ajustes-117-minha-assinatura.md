# Ajuste 117 — "Minha assinatura": acompanhar o valor e cancelar, com aviso de que tudo será apagado

Origem: proposta comercial do Mês 3 (`Site_Publicado/17-modelo-comercial-mes3.html`) e pedido da Adriana (01/dez): o app precisa de uma área para **gerenciar a assinatura, acompanhar os valores e cancelar**. **Ao cancelar, a pessoa tem que ser avisada de que tudo será apagado da conta.**

Modelo de cobrança (valores sugeridos na proposta, num arquivo só para trocar fácil):
- **Primeira viagem grátis**: da criação até o último dia da primeira viagem. Sem cartão.
- **Viagem ativa · R$ 19,90/mês**: enquanto houver uma ou mais viagens em planejamento ou acontecendo. Só quem organiza paga; convidados não pagam.
- **Memórias · R$ 4,90/mês**: sem viagem ativa, para guardar viagens passadas, fotos, recordações, reservas e documentos.
- **Teto**: nunca mais que **R$ 199 em 12 meses**.

É **simulação**: nenhum pagamento de verdade, nenhum dado de cartão real, nada é apagado de verdade.

Antes de começar: ler o `CLAUDE.md`. Ao terminar: `npm run lint`, `npm test` e `npm run build`. Commit: `ajuste 117: minha assinatura, com valores e cancelamento`.

---

## 1. Valores num arquivo só

`src/data/pricing.ts`:

```ts
/** Valores da proposta comercial do Mês 3 (Site_Publicado/17-modelo-comercial-mes3.html). Sugeridos, trocar aqui. */
export const PRICING = {
  activeMonthlyBRL: 19.9,
  memoriesMonthlyBRL: 4.9,
  yearlyCapBRL: 199,
  firstTripFree: true,
  /** dias pra baixar as memórias antes de apagar, quando a pessoa não continua depois da 1ª viagem */
  graceDays: 30,
} as const;
```

Toda tela que mostra valor lê daqui. Formatar com o `formatMoney(…, 'BRL')` de hoje.

## 2. Em que momento a pessoa está

`src/utils/subscription.ts` (módulo puro, testado), `subscriptionState(trip, todayISO)`:

| Momento | Quando | Rótulo |
|---|---|---|
| `primeira-gratis` | a viagem do cenário (primeira) ainda não acabou: `today ≤ fim da viagem` | "Primeira viagem grátis" |
| `escolher` | a primeira viagem acabou e a pessoa ainda não escolheu | "Sua primeira viagem terminou" |
| `memorias` | escolheu manter, e não há viagem ativa | "Memórias · R$ 4,90/mês" |
| `cancelada` | cancelou | "Assinatura cancelada" |

`todayISO`: o `simulatedTodayISO` do moderador; **sem simulação, conta como antes da viagem** (planejamento). As viagens de exemplo da Início ("Réveillon em família", "Aniversário de 30 anos") são ilustrativas e não contam: a viagem do teste é a primeira.

Novo no `TripContext`: `subscriptionChoice: 'manter' | 'cancelada' | null`, com `keepMemories()`, `cancelSubscription()` e `undoCancelSubscription()`. Zera no `resetTrip()`.

## 3. Onde fica

Na **Início**, uma linha nova logo abaixo de "Meus documentos", igual a ela (ícone `CreditCard`, rótulo **"Minha assinatura"**, e embaixo, pequeno, o momento atual: "Primeira viagem grátis até 27/11"). Abre a rota nova **`/assinatura`** (tela com `AppBar` e voltar pra Início, como Documentos; sem menu fixo).

## 4. Tela "Minha assinatura"

De cima pra baixo:

1. **Card do momento atual** (destaque, borda `--accent`):
   - Primeira viagem: "**Primeira viagem grátis**" · "R$ 0 até 27/11, o último dia da viagem Latam."
   - Memórias: "**Memórias**" · "**R$ 4,90/mês**" · "Guarda suas viagens, fotos, recordações, reservas e documentos."
   - Abaixo, sempre, **por que é esse valor**, numa frase.
2. **O que vem depois** (lista curta, ícone `CalendarClock`):
   - Na primeira viagem: "A partir de 28/11: Memórias, R$ 4,90/mês, se você quiser manter tudo guardado." e "Ao criar outra viagem: Viagem ativa, R$ 19,90/mês até o fim dela."
   - Em Memórias: "Ao criar outra viagem: R$ 19,90/mês até o fim dela. Depois, volta pra R$ 4,90."
   - Sempre: "Você nunca paga mais que R$ 199 em 12 meses."
3. **Como funciona** (os 3 valores lado a lado, pequenos, o atual marcado): Primeira viagem · Grátis | Viagem ativa · R$ 19,90/mês | Memórias · R$ 4,90/mês. Linha: "Convidados não pagam."
4. **Pagamento**: na primeira viagem, "Nenhum cartão cadastrado. Você escolhe no fim da viagem." Em Memórias, "Cartão de exemplo" (nunca número de cartão, nem final de 4 dígitos) e "Próxima cobrança: 28/12 · R$ 4,90".
5. **Histórico de cobranças** (`Table` do shadcn ou lista): mês, momento, valor. Ex.: "out/2026 · Primeira viagem · R$ 0,00", "nov/2026 · Primeira viagem · R$ 0,00", "dez/2026 · Memórias · R$ 4,90 (prevista)". Montado a partir das datas da viagem, nunca inventado.
6. **Cancelar assinatura**: botão secundário com texto em `--danger`/accent, no fim da tela, **visível, sem esconder em menu**.

## 5. Cancelar: o aviso de que tudo será apagado

Tocar em "Cancelar assinatura" abre um `AlertDialog`:

- Título: **"Cancelar e apagar tudo?"**
- Texto:
  "Você continua com acesso até {fim do período: 27/11 na primeira viagem, ou o dia antes da próxima cobrança}. **Depois disso, todas as suas viagens, roteiros, reservas, custos, fotos, recordações e documentos serão apagados da sua conta. Isso não pode ser desfeito.**"
  "Seus convidados deixam de ver as viagens que você organizou."
- Botão secundário **"Baixar minhas memórias"** (ícone `Download`): simulação, só um toast "Arquivo com suas fotos e recordações preparado (simulação)".
- Checkbox obrigatório (o `Checkbox` do ajuste 116): **"Entendi que tudo será apagado"**.
- Botões: **"Manter assinatura"** (fecha, é o padrão do foco) e **"Cancelar e apagar tudo"** (destrutivo, **desabilitado até marcar o checkbox**).

Depois de confirmar:
- O card do topo vira **"Assinatura cancelada"**: "Seu acesso vai até {data}. Depois, tudo será apagado." e o botão **"Desfazer cancelamento"** (`undoCancelSubscription`).
- Na Início, a linha "Minha assinatura" mostra "Cancelada · acesso até {data}" em `--warning` com ícone.
- **Nada é apagado de verdade no protótipo.** A viagem continua navegável.

## 6. Fim da primeira viagem

Novo item no menu do moderador (`PlatformSwitcher`): **"Simular: depois da viagem"** (põe o app em 28/11/2026, mesmo mecanismo do "durante a viagem").

Com `subscriptionState === 'escolher'`:
- A Início mostra um card no topo (acima de Avisos): **"Sua primeira viagem terminou"** · "Quer manter suas fotos, recordações e reservas guardadas? Custa R$ 4,90 por mês." Botões **"Manter por R$ 4,90/mês"** (`keepMemories`, toast "Memórias mantidas") e **"Não quero continuar"** (abre o mesmo aviso do item 5, com o texto "Você tem 30 dias pra baixar suas memórias. Depois, tudo será apagado.").
- Durante a viagem (simulação "durante a viagem"), em Avisos da Início: "Sua viagem termina em 27/11. Depois, guardar suas memórias custa R$ 4,90 por mês." com "Ver assinatura".

## 7. Testes e `CLAUDE.md`

- `subscription.test.ts`: momento antes, durante e depois da viagem; `cancelada` com data de acesso; teto de R$ 199 numa conta de 12 meses (`yearlyTotal`).
- `CLAUDE.md`: Início (linha Minha assinatura, card do fim da primeira viagem), rota `/assinatura`, `pricing.ts`, menu do moderador com "depois da viagem", regra de nunca mostrar número de cartão.

## Checklist de aceite

- [ ] Início tem "Minha assinatura" abaixo de "Meus documentos", com "Primeira viagem grátis até 27/11".
- [ ] A tela mostra o momento atual, por que é esse valor, o que vem depois, os 3 valores, pagamento e histórico, tudo lido de `pricing.ts`.
- [ ] "Cancelar assinatura" abre o aviso; "Cancelar e apagar tudo" só fica ativo depois de marcar "Entendi que tudo será apagado".
- [ ] Depois de cancelar: "Assinatura cancelada · acesso até…" e "Desfazer cancelamento" funcionando.
- [ ] "Simular: depois da viagem" mostra o card "Sua primeira viagem terminou" na Início; "Manter por R$ 4,90/mês" passa pra Memórias.
- [ ] Nenhum número de cartão aparece em lugar nenhum.
- [ ] "Recomeçar teste" zera escolha e cancelamento.
- [ ] `npm run lint`, `npm test` e `npm run build` sem erro.

Commit: `ajuste 117: minha assinatura, com valores e cancelamento`
