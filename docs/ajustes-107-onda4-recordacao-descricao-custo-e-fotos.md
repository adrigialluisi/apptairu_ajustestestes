# Ajuste 107 — Onda 4: recordação com descrição dos lugares, custo no topo e seleção de fotos explicada

Origem: análise dos 9 testes de usabilidade (`Site_Publicado/15-teste-usabilidade-mes2.html`), Onda 4 · Recordação. Última onda do Mês 3.

- **Descrição de cada lugar** (P0). A viagem passada e a recordação mostram só o nome do lugar. O Nando quer uma memória "precisa": o que era, onde ficava e quanto gastou ali, para poder indicar a amigos.
- **"Quanto custou" escondido** (P1). Luis, Bia, Nelson e Nando procuraram e só acharam no fim da página. "Eu prefiro na lata. Quanto custou deveria estar logo de cara" (Bia). Pri e Lu acharam ok no fim, porque a página é para lembrar. Por isso o bloco fica onde está e ganha um resumo no topo.
- **Critério da pré-seleção de fotos** (P1). O Luis não entendeu por que algumas fotos já vinham marcadas. A Lu não sabia se a recordação fica salva. A Pri pediu "escolher todas", mas **não entra**: o limite de 8 fotos por cidade segura o tamanho da recordação, e o Beto achou ela longa demais ("um vídeo mais curto, tipo Spotify").

Antes de começar: ler o `CLAUDE.md`. Ao terminar: `npm run lint`, `npm test` e `npm run build`. Commit: `ajuste 107: recordação com descrição, custo no topo e fotos sugeridas explicadas`.

---

## 1. Descrição de cada lugar

### Dados
Em `src/data/examplePastTrips.ts`, `PastTripStop` ganha `description: string` (uma frase, o que é). Textos escritos a partir de fatos públicos, sem nota nem opinião:

| id | description |
|---|---|
| lis-comercio | Grande praça à beira do Tejo, reconstruída depois do terremoto de 1755. |
| lis-rua-augusta | Arco triunfal entre a Praça do Comércio e a Baixa, com mirante no topo. |
| lis-time-out | Mercado com bancas de chefs e restaurantes da cidade, em mesas compartilhadas. |
| lis-santa-luzia | Mirante sobre os telhados de Alfama e o Tejo, com painéis de azulejo. |
| lis-termometro | Final de um concurso de bandas novas portuguesas, numa sala de shows de Marvila. |
| lis-se | Catedral mais antiga de Lisboa, do século 12, com cara de fortaleza. |
| lis-castelo | Castelo no alto da colina, com muralhas e vista da cidade inteira. |
| lis-panteao | Igreja de cúpula branca que guarda túmulos de figuras portuguesas, como Amália Rodrigues. |
| lis-ramiro | Marisqueira clássica, famosa pelos frutos do mar e pelo prego (sanduíche de carne) no fim. |
| lis-jeronimos | Mosteiro do século 16 em estilo manuelino, onde está o túmulo de Vasco da Gama. |
| lis-pasteis | Confeitaria de 1837 que faz os pastéis de nata pela receita original. |
| lis-padrao | Monumento aos navegadores portugueses à beira do Tejo, com mirante no topo. |
| lis-torre-belem | Torre de defesa do século 16 na margem do Tejo, de onde saíam as navegações. |
| lis-lx-factory | Antiga fábrica transformada em lojas, livrarias, restaurantes e bares. |
| lis-pena | Palácio colorido do século 19 no alto da serra de Sintra, cercado por um parque. |
| lis-piriquita | Pastelaria tradicional de Sintra, famosa pelos travesseiros e queijadas. |
| lis-regaleira | Quinta com palácio, jardins e um poço com escadaria em espiral debaixo da terra. |
| opo-sao-bento | Estação de trem com o saguão coberto de azulejos que contam a história de Portugal. |
| opo-majestic | Café da belle époque, de 1921, na Rua de Santa Catarina. |
| opo-clerigos | Torre barroca do século 18, símbolo do Porto, com subida até o topo. |
| opo-flamenco | Gala de dança e canto flamenco na Casa da Música, sala de concertos moderna. |
| opo-lello | Livraria de 1906 com escadaria vermelha em curva; a entrada é paga e vira desconto num livro. |
| opo-bolhao | Mercado tradicional reformado, com bancas de peixe, frutas, flores e petiscos. |
| opo-ribeira | Beira-rio do centro histórico, com casas coloridas, bares e barcos rabelos. |
| opo-ponte | Ponte de ferro de dois andares sobre o Douro, entre o Porto e Vila Nova de Gaia. |
| opo-serra-pilar | Mosteiro no alto de Gaia, com mirante sobre a Ribeira e a ponte. |
| opo-caves | Adegas onde o vinho do Porto envelhece, com visita e prova. |
| opo-guedes | Casa de petiscos famosa pela sanduíche de pernil com queijo da serra. |
| opo-serralves | Museu de arte contemporânea com casa art déco e um grande parque. |
| opo-queijo | Pequeno forte do século 17 sobre as pedras à beira-mar, na Foz do Douro. |

Se algum `id` não bater com o arquivo, parar e avisar em vez de inventar um texto.

### Onde aparece
- **Álbum da viagem passada** (`PastTrip.tsx`), abaixo do nome de cada lugar, em 2 linhas no máximo (`muted-foreground`, 14px):
  1. a `description`;
  2. **onde e quanto**: "{bairro}, {cidade} · € 54 (3 ingressos)", ou "· Grátis" quando `cost` é 0. Usar `costNote` quando houver.
- **Recordação** (`StoryPlayer.tsx`), card de destaques do lugar: a `description` numa linha, embaixo do nome, sem o custo. Os gastos continuam ocultos por padrão na recordação (ajuste 65).
- O aviso de que os valores são ilustrativos (ajuste 77) continua valendo e não precisa repetir em cada lugar.

## 2. "Quanto custou" também no topo

No card do topo da viagem passada, entre "datas · quem foi" e o botão "Gerar recordação", entra uma linha:

**[ícone `Wallet`] Custou € 1.234 no total · € 411 por pessoa · Ver detalhes ›** (valores de exemplo; usar os calculados)

- Total e por pessoa calculados com a mesma conta do bloco "Quanto custou" de hoje (somar `cost`, dividir por `travelers`). Não duplicar a lógica: extrair para `utils/pastTrip.ts` se ainda estiver dentro da tela.
- "Ver detalhes" rola até o bloco "Quanto custou", que fica onde está, no fim da página.

## 3. Fotos já marcadas: dizer por quê

Na tela "Escolha as fotos de cada cidade" (`PastTripRecap.tsx`):

1. O texto de apoio passa a explicar o critério de `suggestedSelection`:
   **"Já marcamos até 8 fotos por cidade, uma de cada lugar e alternando quem tirou, para a recordação mostrar a viagem toda e o grupo todo. Desmarque, troque ou adicione do celular."**
2. As fotos que vieram da sugestão do app ganham um selo pequeno **"Sugerida"** no canto (some quando a pessoa desmarca, e não aparece nas que ela marcou à mão).
3. O link do cartão de cada cidade, hoje "Limpar" / "Escolher sugeridas", vira dois links lado a lado, sempre visíveis: **"Desmarcar todas"** e **"Usar sugestão do app"** (o segundo desabilitado quando a seleção já é a sugerida).
4. Sem "selecionar todas", pelo limite de 8 (ver Origem).

## 4. A recordação fica salva

- Ao fechar a recordação (`StoryPlayer`), a viagem passada passa a lembrar a seleção feita, em memória, enquanto o app estiver aberto (estado no `TripContext` ou num contexto próprio das memórias, por `tripId`). "Recomeçar teste" zera.
- No card do topo, depois de gerada uma vez: o botão vira **"Ver recordação"** (primário), com um link **"Trocar fotos"** ao lado, e uma linha **"Sua recordação fica salva aqui na viagem."**
- Antes de gerar: continua "Gerar recordação", como hoje.

## 5. Testes e `CLAUDE.md`

- Teste (`node --test`) do total e por pessoa da viagem de exemplo, e de que todo `PastTripStop` das viagens com roteiro tem `description` preenchida.
- `CLAUDE.md`, seção Memórias: descrição por lugar, custo no topo, selo "Sugerida" e a recordação salva na sessão.

## Checklist de aceite

- [ ] Álbum de Lisboa + Porto: cada lugar mostra o que é e "bairro, cidade · valor" (ou "Grátis").
- [ ] Card de destaques da recordação mostra a descrição do lugar, sem valor.
- [ ] Topo da viagem passada mostra o total e o valor por pessoa; "Ver detalhes" rola até "Quanto custou".
- [ ] Tela de escolher fotos explica o critério; fotos sugeridas têm o selo "Sugerida"; "Desmarcar todas" e "Usar sugestão do app" funcionam.
- [ ] Depois de ver a recordação, o topo mostra "Ver recordação" + "Trocar fotos" e a linha de que ela fica salva; a seleção feita volta igual. "Recomeçar teste" zera.
- [ ] `npm run lint`, `npm test` e `npm run build` sem erro.

Commit: `ajuste 107: recordação com descrição, custo no topo e fotos sugeridas explicadas`
