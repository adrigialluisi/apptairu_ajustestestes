# Ajuste 119 — Viagem passada: faixa de dias e Lista | Mapa igual à do Roteiro

Origem: Adriana revendo o protótipo (01/dez). Na aba Roteiro da viagem passada (ajuste 118), o alternador Lista | Mapa é **só ícone** (`iconOnly`), e nos testes as pessoas tiveram dificuldade de entender os ícones. As pílulas de dia ("Dia 1 · 10/05") têm outro desenho e outro comportamento (rolam até o dia) que as do Roteiro da viagem atual.

**Decisão da Adriana (01/dez):** essa faixa fica **igual à do Roteiro** da viagem em andamento (ajuste 103).

Antes de começar: ler o `CLAUDE.md`. Ao terminar: `npm run lint`, `npm test` e `npm run build`. Commit: `ajuste 119: faixa da viagem passada igual à do roteiro`.

---

## 1. Mesma faixa, mesmos componentes

Na aba **Roteiro** de `PastTrip.tsx`, logo abaixo das abas Roteiro · Reservas · Custos (presa no topo junto com elas, como hoje):

**Linha 1**, igual à linha da cidade da Agenda (`Itinerary.tsx`):
- Seletor de **cidade** (`NativeSelect`, com o ícone de pino à esquerda): "Todas as cidades · Lisboa · Porto".
- **Lista | Mapa** com o `Tabs` `variant="soft"`, **com ícone e texto** ("Lista", "Mapa"), sem `iconOnly`. O rótulo "Álbum" de hoje vira "Lista", igual ao Roteiro.

**Linha 2**, as pílulas de dia com o `Tabs` `variant="pill-date"` (as mesmas do Roteiro, 48px):
- Primeira pílula **"Todos"**; depois um dia por pílula, no mesmo formato do Roteiro (ex.: "Dom, 10/05").
- Com uma cidade escolhida na linha 1, só os dias dela.

## 2. Mesmo comportamento

- As pílulas passam a **filtrar** (não rolar): "Todos" mostra o álbum inteiro; um dia mostra só aquele dia, na Lista e no Mapa. É o que o Roteiro faz.
- No **Mapa**, a cidade e o dia vêm da faixa: sai o seletor próprio "Cidade no mapa" (`past-map-city`).
- O filtro "Fotos de quem" continua onde está, acima da lista.
- Saem as pílulas antigas (`styles.dayPill`) e o `IntersectionObserver` que marcava o dia ativo ao rolar, se não sobrar uso pra eles.
- Cidade, dia e Lista/Mapa são estado da tela; voltar da recordação mantém a aba (ajuste 118) e pode voltar a "Todos".

## 3. `CLAUDE.md`

Memórias → viagem passada: a faixa da aba Roteiro reaproveita a da Agenda (cidade + Lista | Mapa com texto; pílulas de dia com "Todos", que filtram).

## Checklist de aceite

- [ ] Na aba Roteiro da viagem "Aniversário de 30 anos", a faixa mostra o seletor de cidade e "Lista | Mapa" com texto, e embaixo as pílulas "Todos", "Dom, 10/05"…, iguais às do Roteiro da viagem atual.
- [ ] Tocar num dia mostra só aquele dia; "Todos" volta ao álbum inteiro.
- [ ] Escolher "Porto" deixa só os dias do Porto nas pílulas, na lista e no mapa.
- [ ] O mapa não tem mais o seletor próprio de cidade.
- [ ] A faixa continua presa ao rolar, abaixo das abas.
- [ ] `npm run lint`, `npm test` e `npm run build` sem erro.

Commit: `ajuste 119: faixa da viagem passada igual à do roteiro`
