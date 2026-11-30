# Ajuste 103 — Roteiro: Lista | Mapa e dias também presos no topo, numa faixa mais compacta

Origem: Adriana revendo a Agenda depois do ajuste 102 (16/nov/2026). Lista | Mapa e as pílulas de dia rolam com a página. Quem desce a agenda perde a troca de dia e de visualização e precisa voltar ao topo, o mesmo tropeço do teste ("as abas somem ao rolar", Emiliano e Luis; Nelson pediu um índice em vez de rolar a lista inteira). Pedido dela: **deixar Lista | Mapa e os dias fixos** e reorganizar a faixa, por exemplo **diminuindo o select de cidade e pondo Lista | Mapa na mesma linha**.

Recomendação de UX (abaixo): prender as 3 linhas, mas compactar todas, pra faixa fixa não engolir a tela. Hoje a faixa tem ~124px e não inclui nem os dias nem Lista | Mapa. Depois, ~164px com tudo dentro (≈25% de um iPhone de 667px de altura).

Antes de começar: ler o `CLAUDE.md`. Ao terminar: `npm run lint`, `npm test` e `npm run build`. Commit: `ajuste 103: roteiro com lista, mapa e dias fixos numa faixa compacta`.

---

## 1. Faixa fixa da parte Agenda (3 linhas)

Tudo dentro do `.stickyBar` de `src/screens/Itinerary.tsx`. Espaço entre as linhas: `--space-2` (8px, era 12px).

| Linha | Conteúdo | Altura |
|---|---|---|
| 1 | **Sugestões \| Agenda** (`variant="main"`, sem outra mudança visual) | 44px (era 48) |
| 2 | **Select de cidade** (largura flexível) + **Lista \| Mapa** (à direita, largura do conteúdo) | 40px |
| 3 | **Pílulas de dia** (rolagem horizontal) | 48px |

### Linha 2: cidade + Lista | Mapa
- **Select de cidade**: `flex: 1; min-width: 0`, 40px de altura (era 48), pino de 18px, texto 15px semibold com truncamento. A opção "Todas as cidades" passa a dizer **"Todas"**. O pino já dá o contexto, e isso libera espaço.
- **Lista | Mapa**: sai da linha própria e vem pra direita do select. Usar o `Tabs` existente: variante `soft` com um modificador compacto (40px de altura, ícone 16px + texto 15px, `flex: none`, cada aba do tamanho do conteúdo, ~72px). Não criar componente novo.
- Abaixo de 360px de largura (iPhone SE, 320px): Lista | Mapa mostra **só o ícone**, com `aria-label` "Lista" / "Mapa". O texto continua acessível.
- **Guia prático** sai da faixa fixa na Agenda (ver seção 3). Na parte Sugestões, ele continua ao lado do select (seção 2).

### Linha 3: pílulas de dia compactas
- `variant="pill-date"` com altura de **48px** (mês 10px, dia 16px; hoje são maiores). Largura mínima de cada pílula mantida pro alvo de toque ≥44px.
- "Todos os dias" passa a dizer **"Todos"** (pílula de uma linha só, mesma altura das outras).
- Ao tocar numa pílula: a lista volta pro **topo do conteúdo** (o primeiro card do dia logo abaixo da faixa, não escondido atrás dela) e a pílula ativa rola pra dentro da tela se estava cortada.
- Se a viagem tem 1 dia só (`visibleDays.length <= 1`), a linha 3 não aparece, como hoje.

### Separação da faixa
Quando o conteúdo passa por baixo da faixa, aparece uma sombra fina na borda de baixo (`--shadow-sheet` ou equivalente). Sem rolagem, a faixa fica sem sombra, como hoje. Implementar com um elemento sentinela + `IntersectionObserver`, sem escutar `scroll`.

## 2. Faixa fixa da parte Sugestões (2 linhas)

| Linha | Conteúdo | Altura |
|---|---|---|
| 1 | Sugestões \| Agenda | 44px |
| 2 | Select de cidade (sem "Todas", como hoje) + **Guia prático** | 40px |

- O botão "Guia prático" fica com 40px de altura, igual ao select. Abaixo de 360px de largura, mostra só o ícone de livro (`aria-label` "Guia prático de {cidade}").
- Sem pílulas nem Lista | Mapa nas Sugestões, como hoje.

## 3. Guia prático na parte Agenda

Com uma cidade escolhida (não "Todas"), a primeira linha do conteúdo, logo abaixo da faixa e **fora** dela, é um link discreto:

**📖 Guia prático de {cidade} ›** (ícone `BookOpen`, texto 15px cor de link, alvo de toque ≥44px). Ele rola com a página. Com "Todas", o link some, como já some hoje.

Motivo: na Agenda a pessoa navega por dia e visualização. O guia é consulta ocasional e não precisa ocupar espaço fixo. Nas Sugestões, ele continua na faixa, porque é ali que a pessoa está descobrindo a cidade.

## 4. Mapa com a faixa fixa

- No modo Mapa, a faixa (com as pílulas) continua fixa, e as pílulas continuam filtrando o mapa por dia, como hoje.
- A altura do mapa precisa descontar a faixa nova: o mapa ocupa o espaço entre a faixa e o menu fixo, sem ficar atrás de nenhum dos dois e sem rolagem dupla (página + mapa).
- Conferir que o empilhamento do ajuste 101e continua valendo: os botões e o popup do Leaflet não passam por cima da faixa fixa ao rolar.

## 5. Atualizar comentários e o `CLAUDE.md`

- Comentário do `.stickyBar` em `Itinerary.module.css` e o bloco de comentário acima dele em `Itinerary.tsx`: a faixa agora tem 3 linhas na Agenda e 2 nas Sugestões.
- `CLAUDE.md`, descrição da tela Roteiro: registrar a faixa fixa compacta e o lugar do Guia prático em cada parte.

## Checklist de aceite

- [ ] Agenda: rolando a lista até o fim, Sugestões | Agenda, cidade, Lista | Mapa e as pílulas de dia continuam visíveis no topo.
- [ ] Cidade e Lista | Mapa na mesma linha, com 40px; o select mostra "Todas" e trunca nomes longos sem empurrar o Lista | Mapa.
- [ ] Pílulas com 48px e "Todos"; tocar num dia leva ao começo desse dia, visível logo abaixo da faixa.
- [ ] A 320px de largura nada quebra linha nem se sobrepõe: Lista | Mapa e Guia prático viram só ícone.
- [ ] Sombra fina na borda da faixa só depois de começar a rolar.
- [ ] Agenda com uma cidade: link "Guia prático de {cidade} ›" logo abaixo da faixa, rolando com a página; some em "Todas".
- [ ] Sugestões: faixa de 2 linhas, com Guia prático ao lado do select.
- [ ] Mapa: ocupa o espaço entre a faixa e o menu fixo, sem ficar escondido e sem rolagem dupla; controles do Leaflet não passam por cima da faixa.
- [ ] Alvos de toque ≥44px em tudo que é tocável (pílulas, Lista | Mapa, link do guia).
- [ ] `npm run lint`, `npm test` e `npm run build` sem erro.

Commit: `ajuste 103: roteiro com lista, mapa e dias fixos numa faixa compacta`
