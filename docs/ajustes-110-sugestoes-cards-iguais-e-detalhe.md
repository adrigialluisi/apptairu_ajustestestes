# Ajuste 110 — Sugestões: eventos e perfil em blocos com título, cards do mesmo tamanho e detalhe ao tocar

Origem: teste da Vera (30/nov) somado ao que a Adriana observou nas 10 sessões anteriores (`Site_Publicado/15-teste-usabilidade-mes2.html`).

- **Os eventos escondem o resto.** Quase todos olharam "Eventos nas suas datas", que vem primeiro, e não perceberam que, embaixo, estavam as sugestões do perfil (Pontos turísticos, Fora do circuito, Gastronomia…). A Vera perguntou "cadê as sugestões?" e só achou rolando.
- **Pouca informação sobre o lugar.** "Festival Sabores… sabores de quê?", "El Desnivel, não sei nem o que é. Precisava de um link ou mais informação" (Vera). Beta, Elba e Pri pediram o mesmo: o que é, preço, horário, de onde veio. Os dados **já têm** `description` (inclusive os dois que a Vera não reconheceu), preço, horário, recorrência, nota e fonte. O card do lugar não mostra a descrição, e o do evento mostra tudo de uma vez.
- **Cada card de evento tem uma altura.** Evento com recorrência, nota, fonte ou selo de conflito fica bem mais alto que os outros. O card de lugar tem 200px de largura e o de evento, 240px.

Decisões da Adriana (30/nov): **eventos em primeiro, com título que diga o que são, e o perfil num bloco próprio logo abaixo**; **padronizar as informações do card, todos do mesmo tamanho, e o detalhe completo ao tocar**, para lugar e para evento.

Antes de começar: ler o `CLAUDE.md`. Ao terminar: `npm run lint`, `npm test` e `npm run build`. Commit: `ajuste 110: sugestões em dois blocos, cards iguais e detalhe ao tocar`.

---

## 1. Dois blocos com título próprio: eventos primeiro, perfil depois

Decisão da Adriana (30/nov): **os eventos continuam em primeiro**, mas a tela precisa deixar claro que são duas coisas diferentes e que há mais embaixo. A aba Sugestões passa a ter **dois blocos**, cada um com título grande (mesmo nível de título, `--text-lg`, semibold) e um respiro maior entre eles (`--space-8`):

**Bloco 1 · Eventos**
- Título: **"O que está acontecendo em {cidade} nos seus dias de viagem"** (ex.: "…em Buenos Aires nos seus dias de viagem").
- Linha de apoio: "Festivais, feiras e shows de {data início} a {data fim}." (as datas do destino, ex.: "de 14 a 19/11").
- Embaixo, o carrossel de eventos (hoje a seção "Eventos nas suas datas", que deixa de ter título próprio: o título do bloco já diz o que é). Contagem ao lado do título: "4 eventos".
- Sem eventos na cidade: o estado vazio de hoje, dentro do bloco.

**Bloco 2 · Perfil**
- Título: **"Sugestões para conhecer de acordo com seu perfil"**.
- Logo abaixo do título entram o que hoje fica no topo da aba: as tags do perfil (`CategoryTags`) + "Editar perfil" (ou, sem perfil, "Responda o perfil da viagem…" + "Responder perfil"). O texto "Sugestões com base no seu perfil" sai, porque o título já diz isso.
- Depois, os **atalhos** só das seções do perfil (Pontos turísticos, Fora do circuito, Gastronomia…). O atalho "Eventos" sai: os eventos já estão no topo.
- Depois, as seções do perfil, cada uma com o cabeçalho de hoje (`SuggestionSection`: ícone, título, contagem, descrição).

**Ordem final da aba:** Novidades dos convidados (se houver, ajuste 111) → "Buscar um lugar em {cidade}" → Bloco 1 (eventos) → Bloco 2 (perfil).

Para o bloco 2 não passar despercebido:
- No carrossel de eventos, o último card visível fica **cortado na borda** (largura do card + gap menor que a tela), para mostrar que o carrossel rola para o lado e não é a tela inteira. Conferir em 360px e 390px.
- Entre os blocos, uma linha fina (`Separator`) acima do título do bloco 2.
- Os dois títulos são `h2`, com `aria-labelledby` no `<section>` de cada bloco. As seções do perfil ficam `h3`.

## 2. Um card só, do mesmo tamanho para lugar e evento

Criar `SuggestionCard` (ou adaptar `PlaceCard` e `EventCard` para a mesma casca). Os dois passam a ter **largura e altura fixas, iguais**: largura 220px, altura definida pela anatomia abaixo, e textos com corte em reticências para nada empurrar a altura.

| Faixa | Lugar | Evento |
|---|---|---|
| Topo (120px) | Foto (ou ícone da categoria, como hoje) com a tag de quem sugeriu no canto | Bloco da data (dia da semana, dia, mês) sobre fundo `--accent` suave, com o ícone do tipo de evento. Selo "Depois do seu voo" no canto, se houver |
| Nome | 2 linhas no máximo | 2 linhas no máximo |
| Linha 1 | Bairro | Data curta · horário |
| Linha 2 | Descrição, **2 linhas** no máximo | Descrição, **2 linhas** no máximo |
| Linha 3 | Preço e horário (`PriceHoursLine truncate`); sem dado, a linha fica vazia mas **ocupa o espaço** | Preço; idem |
| Rodapé | `AgendaAction` (Adicionar à agenda / ✓ Na agenda) | igual |

**Saem do card e vão para o detalhe:** categorias (`CategoryTags`), "Só aos domingos", quem do grupo vai (no card fica só o avatar no canto, junto da tag), recorrência, local completo do evento, nota, "Fonte".

Nada de altura mínima "chutada": a altura sai das linhas reservadas (cada linha com `line-clamp` e altura fixa). Conferir com o card mais carregado da cidade (evento com conflito, recorrência e nota) e o mais vazio (lugar sem foto e sem preço): **os dois têm a mesma altura**.

## 3. Tocar no card abre o detalhe

- O card inteiro (menos o botão do rodapé) é um `<button>` com `aria-label` "Ver detalhes de {nome}". Alvo ≥44px e foco visível, como no resto do app.
- Abre uma folha de baixo (`Sheet` do shadcn, `side="bottom"`, altura até 85% da tela, rolável), com título = nome.

**Detalhe do lugar**
1. Foto grande (com o crédito da foto, como em `PhotoCredits`), ou ícone.
2. Nome, bairro e categorias (`CategoryTags`).
3. **"O que é"**: a `description` inteira.
4. Preço e horário completos (`PriceHoursLine` sem `truncate`), dias em que abre e o aviso "acima do seu orçamento", se valer.
5. Quem do grupo quer ir (`MemberAvatars` + `goersText`).
6. Mini-mapa com o ponto (reaproveitar `MiniMap`), se tiver lat/lng.
7. Links: **"Fonte"** (quando o dado de preço/horário tiver `sourceUrl`) e **"Ler mais na Wikipedia"** quando houver `wikiTitle` (abre em nova aba, `rel="noopener"`).
8. Botão fixo no pé da folha: o mesmo `AgendaAction` do card (Adicionar à agenda / ✓ Na agenda · dom 15).

**Detalhe do evento**
1. Bloco da data grande, tipo do evento com ícone, nome.
2. Data por extenso e horário, local (`venue` + bairro), preço.
3. **"O que é"**: a `description` inteira. Recorrência ("Sábados e domingos").
4. Selo "Depois do seu voo", com uma linha explicando o conflito.
5. `note` (ex.: "Evento comunitário, sem site oficial…").
6. Mini-mapa, se tiver lat/lng.
7. "Fonte: {sourceLabel}" (evento simulado não tem fonte e continua sem selo de fictício, regra do ajuste 80).
8. Botão fixo no pé: `AgendaAction`.

Lugar sem `description` (lugares achados na busca ao vivo, por exemplo): a seção "O que é" não aparece. Não inventar texto.

## 4. Onde mais o detalhe abre

- Tocar no nome de uma parada na Agenda (`TimelineStop`/`AgendaRow`) também abre a mesma folha. Hoje o nome não faz nada.
- "Sugestões dos convidados": tocar no nome do lugar abre a folha.

## 5. Dados

Todos os lugares do `places.json` já têm `description` (conferido em 30/nov). O que falta é **mostrar**. Ex.: El Desnivel já diz "Parrilla simples e despretensiosa, favorita entre moradores do bairro", mas a Vera nunca viu essa frase.

O mesmo vale para os eventos: o **Festival Sabores de Buenos Aires** (`cityEventTemplates.json`) já diz "barracas de chefs portenhos, empanadas, parrilla, doce de leite…", e a Vera perguntou "sabores de quê?". Conferir que todo evento de `events.json` e `cityEventTemplates.json` tem `description`. Se algum não tiver, escrever uma frase objetiva (o que é, para quem), sem inventar atração, artista ou preço que não esteja no dado.

## 6. `CLAUDE.md`

Seção Roteiro → Sugestões: os dois blocos (eventos, depois perfil) e seus títulos, anatomia fixa do card, folha de detalhe e onde ela abre.

## Checklist de aceite

- [ ] Em Buenos Aires, a aba começa por "O que está acontecendo em Buenos Aires nos seus dias de viagem" (eventos) e, abaixo, "Sugestões para conhecer de acordo com seu perfil", com as tags do perfil, os atalhos (sem "Eventos") e as seções.
- [ ] Rolando a aba em 390px, dá para ver o título do bloco do perfil sem ter rolado o carrossel de eventos.
- [ ] Lugar e evento lado a lado têm a mesma largura e a mesma altura, inclusive o evento com conflito e o lugar sem foto.
- [ ] Todo card mostra 2 linhas de descrição; El Desnivel diz o que é.
- [ ] Tocar no card abre o detalhe com descrição inteira, preço/horário, mapa e fonte; "Adicionar à agenda" funciona de dentro da folha.
- [ ] Tocar no nome de uma parada na Agenda abre o mesmo detalhe.
- [ ] Teclado: Tab chega ao card e ao botão do rodapé separadamente; Esc fecha a folha e o foco volta ao card.
- [ ] `npm run lint`, `npm test` e `npm run build` sem erro.

Commit: `ajuste 110: sugestões em dois blocos, cards iguais e detalhe ao tocar`
