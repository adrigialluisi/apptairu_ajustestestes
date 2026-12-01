# Ajuste 118 — Viagem passada em abas: Roteiro · Reservas · Custos

Origem: Adriana revendo o protótipo ajustado (01/dez). Na viagem passada ("Aniversário de 30 anos"), o custo continua no fim da página e o "Ver detalhes" do topo só rola até lá (âncora). Hoje a tela é uma página longa: topo → Reservas → álbum dia a dia → Quanto custou.

**Decisão da Adriana (01/dez):** em vez de âncora, a viagem passada se divide em **abas**:
- **Roteiro**: as fotos e os lugares, dia a dia. O lugar mostra **só o nome e a localização** (sai a descrição).

**Decisão da Adriana com o Nando (01/dez):** a descrição dos lugares sai **também da recordação**. O pedido do Nando (ajuste 107) era uma memória "precisa", mas, revendo juntos, acharam que a recordação ficou com informação demais. Em todo lugar da viagem passada, o lugar é **nome + localização**.
- **Reservas**: tudo o que foi reservado (o card do ajuste 112).
- **Custos**: os custos da viagem (o "Quanto custou" de hoje).

Antes de começar: ler o `CLAUDE.md`. Ao terminar: `npm run lint`, `npm test` e `npm run build`. Commit: `ajuste 118: viagem passada em abas roteiro, reservas e custos`.

---

## 1. Estrutura da tela (`PastTrip.tsx`)

1. **Topo, sem mudança de conteúdo**: nome, cidades, datas, quem viajou, "Custou € X no total · € Y por pessoa" e "Gerar recordação" / "Ver recordação".
   - O "Ver detalhes" do custo deixa de rolar a página: **abre a aba Custos** (e rola só até o topo das abas, se elas estiverem fora da tela).
2. **Abas** logo abaixo do topo, com o componente `Tabs` de sempre (o mesmo de Reservas e do Roteiro): **Roteiro · Reservas · Custos**, com ícones (`MapPin` ou `Route`, `Luggage`, `Wallet`). Abre em **Roteiro**.
   - A aba escolhida vai pra URL (`/viagem-passada/:id?aba=custos`), pra voltar da recordação na mesma aba e pro "Ver detalhes" funcionar por link.
   - A faixa das abas fica **presa no topo** ao rolar, como a faixa do Roteiro da viagem atual (ajuste 103). As pílulas de dia e o Lista | Mapa da aba Roteiro ficam presos logo abaixo dela.
3. Saem da página longa: o card "Reservas" no topo (vira a aba) e a seção "Quanto custou" no fim (vira a aba). Sai também o atalho "Reservas" das âncoras de dia do ajuste 112.

## 2. Aba Roteiro

O álbum de hoje, sem mudança de comportamento: filtro "Fotos de quem", pílulas de dia, Lista | Mapa, fotos por lugar, "+ Foto".

No card de cada lugar (`styles.place`):
- **Fica**: ícone do tipo, **nome** e **localização** numa linha só: bairro e cidade ("Baixa · Lisboa"; no evento, o local: "LAV – Lisboa ao Vivo · Lisboa").
- **Sai**: a descrição ("o que é", `stop.description`) e o custo da linha `stopWhereAndCost` (o custo de cada lugar continua na aba Custos, no detalhe por dia).
- A `description` continua nos dados (`examplePastTrips.ts`), mas **nenhuma tela da viagem passada a mostra** (ver item 5).

## 3. Aba Reservas

O conteúdo do card "Reservas · 9" do ajuste 112, **sem o Collapsible** (a aba já é o lugar dele): agrupado em Transporte · Hospedagem · Ingressos, linhas em ordem de data, tocar abre a folha de detalhe. No ingresso, "Ver no roteiro" **troca pra aba Roteiro** e rola até a parada, que pisca.

## 4. Aba Custos

O conteúdo de "Quanto custou" de hoje, no topo da aba:
1. Total e por pessoa, em destaque.
2. "No roteiro: € A" e "Reservas: € B (voos, trem e hospedagem)".
3. O detalhe por dia (cada lugar com o que custou e o `costNote`), como hoje.
4. A fonte da cotação, como hoje.

Em cada linha de lugar no detalhe por dia, tocar no nome troca pra aba Roteiro e rola até ele.

## 5. Recordação sem descrição

No `StoryPlayer`, card "O dia mais cheio" (`highlightList`): cada lugar mostra **o nome e, embaixo, a localização** (bairro · cidade; no evento, o local), no lugar da `description` (`styles.highlightDesc` passa a receber a localização). Usar a mesma função de localização da aba Roteiro, pra os dois lugares escreverem igual. As legendas das fotos continuam como estão ("Castelo de São Jorge · por Camila").

## 6. `CLAUDE.md`

Seção Memórias → viagem passada e recordação: as 3 abas, `?aba=`, o lugar sempre como nome + localização, sem descrição (decisão de 01/dez, que revê a parte de descrição do ajuste 107).

## Checklist de aceite

- [ ] "Aniversário de 30 anos" abre na aba Roteiro, com as abas Roteiro · Reservas · Custos logo abaixo do topo, presas ao rolar.
- [ ] Os lugares mostram só nome e localização ("Arco da Rua Augusta · Baixa · Lisboa"), sem descrição e sem custo.
- [ ] "Ver detalhes" do custo, no topo, abre a aba Custos (não rola a página até o fim).
- [ ] A aba Reservas mostra as 9 reservas agrupadas; "Ver no roteiro" leva ao lugar na aba Roteiro.
- [ ] A aba Custos mostra total, por pessoa, roteiro × reservas e o detalhe por dia.
- [ ] Voltar da recordação mantém a aba em que a pessoa estava.
- [ ] Na recordação, "O dia mais cheio" mostra nome e localização dos lugares, sem descrição.
- [ ] `npm run lint`, `npm test` e `npm run build` sem erro.

Commit: `ajuste 118: viagem passada em abas roteiro, reservas e custos`
