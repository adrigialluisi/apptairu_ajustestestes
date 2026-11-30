# Ajuste 112 — Reservas na viagem passada (voo, trem, hospedagem e ingressos) e "Onde ficamos" na recordação

Origem: teste da Vera (30/nov), na viagem "Aniversário de 30 anos":

> "Se alguém fala: você foi pra Buenos Aires, onde você ficou? Putz, não lembro. O nome do hotel de Tóquio, não lembro mais. Isso ajuda se você for fazer indicação ou se for de novo."
> "Aqui eu não vejo as passagens, o hotel. Só tem dia a dia."

Decisão da Adriana (30/nov): **a viagem passada guarda todas as reservas, não só o hotel: voo, trem, hospedagem e ingressos.**

Antes de começar: ler o `CLAUDE.md`. Ao terminar: `npm run lint`, `npm test` e `npm run build`. Commit: `ajuste 112: reservas na viagem passada e onde ficamos na recordação`.

---

## 1. Dados da viagem de exemplo

Em `src/data/examplePastTrips.ts`, `ExamplePastTrip` ganha `reservations?: PastTripReservation[]`:

```ts
export type PastTripReservationKind = 'voo' | 'trem' | 'hospedagem' | 'ingresso';

export interface PastTripReservation {
  id: string;
  kind: PastTripReservationKind;
  /** "TAP Air Portugal", "Hotel Avenida Palace", "Palácio da Pena" */
  title: string;
  /** voo/trem: "São Paulo (GRU) → Lisboa (LIS)"; hospedagem: endereço; ingresso: local */
  detail: string;
  cityId: string;            // 'lisboa' | 'porto' (PastTripCity.id); voo de ida/volta: a cidade de chegada/saída
  startISO: string;          // ida / check-in / dia do ingresso
  endISO?: string;           // check-out
  time?: string;             // "21h40", "check-in 15h"
  code?: string;             // localizador — fictício, marcado como exemplo
  cost: number;              // EUR, ILUSTRATIVO (mesma regra dos custos do ajuste 77)
  costNote?: string;         // "3 passageiros", "4 noites, 2 quartos"
  stopId?: string;           // ingresso: a parada do roteiro a que ele pertence
  sourceUrl?: string;        // hospedagem: página que confirma nome e endereço
}
```

Reservas da viagem "Aniversário de 30 anos" (10 a 18/05/2026, Lisboa 10–13, Porto 14–18). Nomes e endereços dos hotéis **conferidos na web em 30/nov/2026**; horários, localizadores e valores são ilustrativos:

| kind | title | detail | datas | extra |
|---|---|---|---|---|
| voo | TAP Air Portugal | São Paulo (GRU) → Lisboa (LIS) | ida 09/05, chega 10/05 | código fictício |
| hospedagem | Hotel Avenida Palace | Rua 1º de Dezembro, 123, Baixa, Lisboa | 10/05 → 14/05 | `sourceUrl`: https://www.visitportugal.com/en/node/164528 |
| ingresso | Final do Festival Termómetro | LAV – Lisboa ao Vivo | 10/05, 16h | `stopId: 'lis-termometro'` |
| ingresso | Palácio da Pena · Sintra | Sintra | 13/05 | `stopId: 'lis-pena'` |
| trem | CP · Alfa Pendular | Lisboa (Santa Apolónia) → Porto (Campanhã) | 14/05 | |
| hospedagem | PortoBay Flores | Rua das Flores, 27, Baixa, Porto | 14/05 → 18/05 | `sourceUrl`: https://guide.michelin.com/en/hotels-stays/porto/portobay-flores-12216 |
| ingresso | Grande Gala de Baile e Cante Flamenco | Casa da Música | 14/05 | `stopId: 'opo-flamenco'` |
| ingresso | Livraria Lello | Rua das Carmelitas, Porto | 15/05 | `stopId: 'opo-lello'` |
| voo | TAP Air Portugal | Porto (OPO) → Lisboa (LIS) → São Paulo (GRU), com conexão | 18/05 | |

- **Não inventar número de voo.** Sem número conferido, o campo fica de fora (o título já diz a companhia).
- O **custo dos ingressos** já está nas paradas (`cost` + `costNote`). A reserva de ingresso **não repete o valor**: mostra o da parada (`stopId`) e não entra de novo na soma.
- A viagem "Réveillon em família" continua sem roteiro e sem reservas (card só ilustrativo).

## 2. Seção "Reservas" na tela da viagem passada

Em `PastTrip.tsx`, logo **depois do topo** (custo + Gerar recordação) e **antes do álbum dia a dia**:

- Card `Collapsible`, **aberto por padrão**: título "Reservas · 9", ícone `Luggage` (o mesmo da seção Reservas do app).
- Agrupado em **Transporte · Hospedagem · Ingressos**, cada grupo com subtítulo e as linhas em ordem de data.
- Linha compacta: ícone do tipo, título, `detail` numa linha com reticências, datas ("10 a 14/05 · 4 noites" / "14/05 · 16h").
- Tocar na linha expande (ou abre uma folha, mesma do ajuste 110): endereço completo, horário, localizador (com selo "exemplo"), custo + `costNote`, "Ver no mapa" (hospedagem), "Fonte" (hospedagem) e, no ingresso, **"Ver no roteiro"** que rola até a parada (`stopId`).
- Na âncora de dias do topo da página, entra um atalho **"Reservas"** antes do "Dia 1".

## 3. "Quanto custou" passa a contar as reservas

Hoje o rodapé diz "Não inclui passagens nem hospedagem". Agora inclui:

- No topo (ajuste 107): "Custou **€ X** no total · € Y por pessoa" passa a somar **paradas + voos + trem + hospedagem** (ingressos já estão nas paradas, sem somar duas vezes).
- Em "Quanto custou", duas linhas antes do detalhe por dia: **"No roteiro: € A"** e **"Reservas: € B (voos, trem e hospedagem)"**.
- A frase "Não inclui passagens nem hospedagem" sai. A fonte da cotação continua.

## 4. "Onde ficamos" na recordação

No `StoryPlayer` (recordação), depois do card de cada cidade e antes dos destaques dela, um card **"Onde ficamos"**: nome do hotel, bairro e as noites ("4 noites na Baixa"), com a foto da primeira parada da cidade ao fundo (escurecida, como os outros cards) ou o ícone `BedDouble`. Usa só os dados de `reservations` do tipo `hospedagem`.

- No modo Editar da recordação, o card pode ser ocultado como os outros.
- Sem hospedagem na cidade, o card não aparece.

## 5. Testes e `CLAUDE.md`

- Teste da soma: total = paradas + reservas que não são ingresso; ingresso com `stopId` não soma duas vezes.
- `CLAUDE.md`: Memórias → viagem passada (seção Reservas, custo com reservas, "Onde ficamos" na recordação). Registrar que hotéis são reais e conferidos, e localizador/valores são ilustrativos.

## Checklist de aceite

- [ ] Na viagem "Aniversário de 30 anos", "Reservas · 9" aparece aberto, logo abaixo do topo, com Transporte, Hospedagem e Ingressos.
- [ ] O hotel de Lisboa mostra Hotel Avenida Palace, Rua 1º de Dezembro, 123, 10 a 14/05, 4 noites.
- [ ] "Ver no roteiro" de um ingresso leva até a parada certa.
- [ ] O total do topo agora inclui voos, trem e hospedagem, e "Quanto custou" separa No roteiro × Reservas.
- [ ] A recordação mostra "Onde ficamos" em Lisboa e no Porto.
- [ ] Nenhum número de voo inventado.
- [ ] `npm run lint`, `npm test` e `npm run build` sem erro.

Commit: `ajuste 112: reservas na viagem passada e onde ficamos na recordação`
