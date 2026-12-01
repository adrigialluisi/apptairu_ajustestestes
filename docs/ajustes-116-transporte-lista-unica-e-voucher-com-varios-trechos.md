# Ajuste 116 — Reservas → Transporte: lista única, sem separar por cidade, e comprovante com vários trechos

Origem: teste da Vera (30/nov) e decisão da Adriana (01/dez).

> "Nessa última da Noruega, eu recebi um PDF da agência com todos os voos, eram vários voos. […] Se eu botasse esse PDF, ele montaria toda essa sequência aqui." (Vera)

Hoje a aba Transporte é dividida por destino (Buenos Aires, Santiago, San Pedro), cada um com o seu "Adicionar transporte". Isso obriga a pessoa a decidir "de qual cidade é esse voo?" (o voo BA → Santiago é de Buenos Aires ou de Santiago?). No teste, 2 pessoas tropeçaram em "onde cadastrar cada trecho de transporte". E um comprovante da agência com a viagem inteira não cabe em cidade nenhuma.

**Decisão da Adriana (01/dez):** Transporte vira **uma lista livre**: um texto explicando o que dá pra pôr ali, a escolha do tipo (voo, trem, ônibus, carro alugado) logo de cara, e o comprovante podendo trazer vários trechos, que o app separa sozinho.

Só a aba **Transporte** muda. Hospedagem e Outros continuam por destino.

Antes de começar: ler o `CLAUDE.md`. Ao terminar: `npm run lint`, `npm test` e `npm run build`. Commit: `ajuste 116: transporte em lista única e comprovante com vários trechos`.

---

## 1. Nova aba Transporte

De cima pra baixo (`TransportSection.tsx` reescrito; `TransportDestinationGroup` deixa de ser usado):

1. **Texto de apoio** (`--text-sm`, `--muted`):
   "Coloque aqui todos os deslocamentos da viagem: voos, trens, ônibus e carro alugado. Tem o comprovante? Envie que a gente preenche. Se ele tiver mais de um trecho, cada um vira um item."
2. **Enviar comprovante** (o `VoucherUpload` de hoje, largura cheia). É o caminho principal.
3. **"Ou preencha à mão:"** e os chips do tipo, sempre visíveis (`OptionChipGroup`, os mesmos ícones de `transportTypeIcon`): **Voo · Trem · Ônibus · Carro alugado**. Tocar num chip abre o formulário já com esse tipo escolhido (o seletor de tipo dentro do formulário continua, pra trocar).
4. **A lista**: todos os transportes da viagem, **em ordem de data e hora** (saída; no carro, a retirada), com o card de hoje (`TransportItemCard`). Acima de cada card, o dia ("qua 19/11"), agrupando os do mesmo dia.
5. Sem nenhum transporte: "Nenhum transporte ainda." abaixo dos chips.

Formulário novo ou em edição abre **no lugar** (o novo, logo abaixo dos chips; o em edição, no lugar do card), como hoje.

## 2. O transporte deixa de pertencer a uma cidade escolhida pela pessoa

`TransportItemBase.destinationId` passa a ser **`string | null`** e é **calculado pelo app**, nunca perguntado:

`destinationForTransport(item, destinations)` (novo, em `src/utils/`), nesta ordem:
1. Destino da viagem cuja cidade é a de **chegada** do trecho (aeroporto por `airportFromValue` + `nearCityIds`, ou o nome da cidade no texto), cujas datas incluem o dia de chegada.
2. Senão, destino cujas datas incluem o **dia de saída**.
3. Senão, `null` (vale pra viagem toda; ex.: voo de volta pra São Paulo depois do último dia).

Carro alugado: o destino que inclui o dia da retirada.

Recalcular ao salvar e sempre que os destinos mudarem. Onde o `destinationId` é lido hoje continua funcionando:
- **Custos** (`utils/costs.ts`, `pushCentral`): `null` entra como "Viagem toda", igual a gasto sem destino.
- **Agenda, conflitos de horário, proximidade e simulação dos convidados** já usam datas, aeroportos e texto, não o `destinationId`. Conferir que nada quebra.

Itens já salvos mantêm o `destinationId` que tinham, até a próxima edição.

## 3. Comprovante com vários trechos

Hoje (ajuste 92) o voucher de volta tem 2 trechos: o formulário mostra o 1º e avisa que o 2º "entra junto". Passa a ser assim pra qualquer comprovante com **2 ou mais trechos**:

- Em vez de abrir o formulário, aparece um card de confirmação: **"Encontramos 4 trechos neste arquivo"**, com uma linha por trecho (ícone do tipo, "Buenos Aires (EZE) → Santiago (SCL)", "qua 19/11 · 14:00", "LATAM · LA 4550") e um checkbox marcado em cada um.
- Botões: **"Adicionar 4 trechos"** (o número acompanha os marcados) e "Cancelar".
- Ao adicionar, cada trecho vira um item próprio na lista, com o mesmo arquivo como comprovante (`voucherFileName`), o custo vazio e o selo de campos que o arquivo não leu (ajuste 108) onde faltar algo. Toast: "4 trechos adicionados".
- Depois, cada um se edita sozinho, como qualquer item.
- Comprovante com **1 trecho**: igual a hoje (preenche o formulário, a pessoa confere e salva).

`readTransportFile` passa a devolver **a lista de trechos** (`legs: MockVoucherFields[]`, o 1º incluído) em vez de `fields` + `extraLegs`. `MOCK_TRANSPORT_EXTRA_LEGS` vira parte dessa lista.

**Leitura por contexto (ajuste 96):** como não há mais cidade escolhida, arquivo com nome desconhecido usa o voucher de exemplo do **primeiro destino da viagem** (`TRANSPORT_EXAMPLE_BY_CITY`); sem destino, o voo de exemplo genérico de hoje.

### Comprovante de exemplo novo: o da agência

Criar `public/mock-vouchers/itinerario-voos-agencia.pdf` (gerado de HTML no Chromium, mesmo estilo dos outros vouchers, com "PARTICIPANTE DO TESTE" no nome do passageiro), com os **4 voos que já existem** nos vouchers de exemplo, sem inventar voo novo:

| Trecho | Dado (copiar de `mockVouchers.ts`) |
|---|---|
| Buenos Aires (EZE) → Santiago (SCL), 19/11 | o de `voucher-voo-buenosaires-santiago.pdf` (LA 4550) |
| Santiago (SCL) → Calama (CJC), 23/11 | o de `voucher-voo-santiago-calama.pdf` |
| Calama (CJC) → Santiago (SCL), 27/11 | o 1º de `voucher-voo-volta-calama-saopaulo.pdf` (LA 341) |
| Santiago (SCL) → São Paulo (GRU), 27/11 | o 2º do mesmo (LA 8070) |

Cabeçalho do PDF como de uma agência fictícia, sem logo nem nome de agência real (ex.: "Itinerário de voos · Reserva da viagem Latam").

## 4. Cards e textos

- `TransportItemCard`: mostra o trecho ("Buenos Aires → Santiago") e a data; nada de "cidade do item".
- O "Adicionar transporte" por destino sai.
- `CLAUDE.md`: seção Central/Reservas → Transporte (lista única, `destinationForTransport`, comprovante com vários trechos, o PDF da agência na lista de arquivos de exemplo).

## 5. Testes

- `destinationForTransport`: BA → Santiago no dia 19 cai em Santiago; Calama → São Paulo no dia 27 (último dia) cai em San Pedro ou `null` conforme as datas; carro pela retirada.
- `readTransportFile('itinerario-voos-agencia.pdf')` devolve 4 trechos; o voucher de volta devolve 2; o de BA → Santiago, 1.
- Custos: transporte com `destinationId` null aparece em "Viagem toda".

## Checklist de aceite

- [ ] Reservas → Transporte abre com o texto de apoio, "Enviar comprovante" e os chips Voo · Trem · Ônibus · Carro alugado. Não há mais blocos por cidade.
- [ ] Tocar em "Trem" abre o formulário já como trem.
- [ ] Enviar `itinerario-voos-agencia.pdf` mostra "Encontramos 4 trechos"; desmarcar 1 e tocar em "Adicionar 3 trechos" cria 3 itens, em ordem de data.
- [ ] Enviar o voucher BA → Santiago continua preenchendo o formulário de um voo só.
- [ ] O voo SP → Buenos Aires preenchido à mão entra no topo da lista (dia 14).
- [ ] Custos mostra cada voo com o valor digitado; o de volta pra São Paulo, em "Viagem toda" se for o caso.
- [ ] Agenda do dia 19 continua mostrando o voo das 14h.
- [ ] `npm run lint`, `npm test` e `npm run build` sem erro.

Commit: `ajuste 116: transporte em lista única e comprovante com vários trechos`
