# Ajuste 113 — Perfil da viagem: orçamento Econômico · Confortável · Luxuoso

Origem: teste da Vera (30/nov), na pergunta de orçamento do Perfil:

> "Eu acharia que o confortável seria o moderado. Confortável dá a sensação de coisa boa, gostosa, mas que não tem luxo. O luxo vai além do confortável."

Já no ensaio de 26/out, o cenário "nem mochilão, nem luxo" virou **Confortável**. A escala de hoje (Econômico · Moderado · Confortável) não tem um topo claro, e a palavra de cima é lida como o meio.

Decisão da Adriana (30/nov): **Econômico · Confortável · Luxuoso**, com Confortável no meio.

Antes de começar: ler o `CLAUDE.md`. Ao terminar: `npm run lint`, `npm test` e `npm run build`. Commit: `ajuste 113: orçamento econômico, confortável e luxuoso`.

---

## 1. Valores e rótulos

Renomear o tipo para os valores baterem com o rótulo (evita "moderado" querer dizer duas coisas no código, já que o ritmo também tem `moderado`):

```ts
// antes
export type QuizBudget = 'economico' | 'moderado' | 'confortavel';
// depois
export type QuizBudget = 'economico' | 'confortavel' | 'luxuoso';
```

| Posição | Antes (valor · rótulo) | Depois (valor · rótulo) |
|---|---|---|
| 1 | `economico` · Econômico | `economico` · Econômico |
| 2 | `moderado` · Moderado | `confortavel` · **Confortável** |
| 3 | `confortavel` · Confortável | `luxuoso` · **Luxuoso** |

**Atenção na troca:** `confortavel` muda de posição (era o topo, vira o meio). Fazer em duas passadas para não trocar errado:
1. `'confortavel'` → `'luxuoso'` em todo o código do orçamento.
2. `'moderado'` → `'confortavel'` **só onde o tipo é `QuizBudget`** (`TripProfileQuiz`, `placeBudget.ts`, testes de orçamento). O `moderado` do **ritmo** (`QuizRhythm`, `dayLoad.ts`) **não muda**.

## 2. Regras que dependem do orçamento

`utils/placeBudget.ts` mantém o mesmo comportamento, com os nomes novos:
- `economico` + `$$$`/`$$$$` → "acima do seu orçamento".
- `confortavel` (o meio) + `$$$$` → "acima do seu orçamento".
- `luxuoso` → nunca avisa.

Atualizar o comentário do topo do arquivo e os testes em `placeDetails.test.ts` (incluindo o título do teste "sem orçamento respondido (ou Luxuoso, …)").

## 3. Textos de apoio

Se houver descrição abaixo de cada opção, usar:
- Econômico: "Gastar pouco, sem abrir mão de conhecer."
- Confortável: "Bom custo-benefício, sem luxo."
- Luxuoso: "Hotéis e restaurantes de alto padrão."

Se não houver descrição hoje, não criar (só os rótulos mudam).

## 4. Fora do app

- `CLAUDE.md`: cenário fixo do Perfil passa a ser "Turístico + Fora do circuito, Moderado (ritmo), **Confortável** (orçamento), Amigos…".
- O roteiro de teste (`../Instrucoes/15-roteiro-teste-usabilidade-mes2.md`) fala em "aceite Moderado ou Confortável". A Adriana atualiza quando for testar de novo. Não mexer no roteiro neste ajuste.

## Checklist de aceite

- [ ] Perfil da viagem mostra Econômico · Confortável · Luxuoso, nessa ordem.
- [ ] Com Confortável, Don Julio (`$$$$`) mostra "acima do seu orçamento"; com Luxuoso, não.
- [ ] O ritmo continua Tranquilo · Moderado · Corrido, e o aviso de dia cheio não muda.
- [ ] `npm run lint`, `npm test` e `npm run build` sem erro.

Commit: `ajuste 113: orçamento econômico, confortável e luxuoso`
