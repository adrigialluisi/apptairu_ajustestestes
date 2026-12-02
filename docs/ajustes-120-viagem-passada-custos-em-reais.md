# Ajuste 120 — Viagem passada: custos em euro, com o valor em reais na época e hoje

Origem: Adriana revendo o protótipo (02/dez). Na aba Custos da viagem passada ("Aniversário de 30 anos", Lisboa e Porto), tudo aparece em euro, e o único valor em reais ("≈ R$ …", ao lado do total) usa a cotação fixa do app (02/out/2026), sem dizer isso. Como a moeda varia, uma viagem do ano passado custaria outro valor em reais hoje.

**Decisão da Adriana (02/dez):** continuar mostrando **quanto pagou em euro** (a moeda em que pagou) e ter um **conversor** pra saber **quanto isso representou em reais**, deixando claro que a cotação muda com o tempo.

Antes de começar: ler o `CLAUDE.md`. Ao terminar: `npm run lint`, `npm test` e `npm run build`. Commit: `ajuste 120: custos da viagem passada em reais na época e hoje`.

---

## 1. Cotação da época da viagem (dado real)

Novo `src/data/pastTripRates.json` (fonte em `docs/dados/past-trip-rates.json`):

```json
{
  "note": "Cotação do euro na época da viagem de exemplo Aniversário de 30 anos (10 a 18/05/2026): média da PTAX de fechamento do Banco Central nos dias úteis 11 a 18/05/2026 (5,7678 · 5,7453 · 5,7510 · 5,8155 · 5,8883 · 5,8341). Conferido em 02/dez/2026.",
  "trips": {
    "exemplo-2": { "currency": "EUR", "rateBRL": 5.8003, "periodLabel": "maio/2026", "sourceLabel": "PTAX de fechamento, Banco Central do Brasil" }
  }
}
```

"Hoje" usa a cotação que o app já tem (`src/data/exchangeRates.json`, fixa de 02/out/2026, via `toBRL`), **sempre com a data escrita**. Nunca chamar de "hoje" sem a data: o protótipo não tem câmbio ao vivo.

No app real, cada gasto seria convertido pela cotação do **dia em que foi pago**. No protótipo, uma cotação média da viagem, dita na tela.

## 2. Bloco "Em reais", no topo da aba Custos

Logo abaixo do total em euro (que continua como está, em destaque):

```
Em reais
Na época da viagem      R$ 59.046,81
  € 1 = R$ 5,80 · média de maio/2026 (PTAX, Banco Central)
Com a cotação de 02/10/2026   R$ 59.721,92
  € 1 = R$ 5,87
A mesma viagem custaria R$ 675,11 a mais (+1,1%)
```

- Os números saem do cálculo, não são escritos à mão (os acima são do total de hoje, € 10.179,90, pra conferência).
- A frase da diferença muda com o sinal: "a mais" (subiu) ou "a menos" (caiu). Igual (diferença menor que R$ 1): "Custaria praticamente o mesmo hoje."
- Por pessoa, numa linha pequena embaixo: "Por pessoa: R$ 19.682,27 na época".
- Sai o "≈ R$ …" solto ao lado do total.

## 3. Conversor: ver tudo em reais

Abaixo do bloco, um interruptor (`Switch` do shadcn, rótulo à esquerda): **"Mostrar os valores em reais (cotação da época)"**. Desligado por padrão.

Ligado:
- Cada valor em euro da aba (No roteiro, Reservas, por tipo, por dia, cada lugar) ganha, logo abaixo e em `--muted`, o valor em reais pela **cotação da época** ("R$ 261,01").
- O euro continua em primeiro: o real é referência.
- O estado é da tela (não precisa ir pra URL).

## 4. Testes e `CLAUDE.md`

- Teste da conversão: total × 5,8003; total × cotação de 02/out; diferença e sinal da frase.
- `CLAUDE.md`: Memórias → viagem passada → aba Custos: euro como valor pago, bloco "Em reais" (época × data da cotação do app), interruptor, `pastTripRates.json` com fonte, e a regra de nunca chamar a cotação fixa de "hoje" sem data.

## Checklist de aceite

- [ ] Aba Custos: total em euro em destaque; logo abaixo, "Em reais" com o valor na época (€ 1 = R$ 5,80, maio/2026, PTAX) e com a cotação de 02/10/2026.
- [ ] A frase da diferença aparece com o valor e a porcentagem certos.
- [ ] O interruptor mostra o valor em reais embaixo de cada valor em euro, e desligado volta ao normal.
- [ ] Nenhum "≈ R$" sem dizer de qual cotação é.
- [ ] `npm run lint`, `npm test` e `npm run build` sem erro.

Commit: `ajuste 120: custos da viagem passada em reais na época e hoje`
