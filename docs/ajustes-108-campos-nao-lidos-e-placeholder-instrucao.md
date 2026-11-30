# Ajuste 108 — Campo que o arquivo não preencheu fica evidente, e o exemplo não parece valor

## Por quê

Vem do teste da Elba (19/nov, 10ª sessão):

- Ela subiu o voucher do voo e foi conferir os campos contra o bilhete, um a um. No Custo apareceu o **"450"** de exemplo, e ela procurou esse valor no bilhete: "Eu fiquei procurando aqui no ticket onde tava o valor de 450". O texto de exemplo parecia um valor que o arquivo tinha lido.
- O campo que o arquivo **não** preencheu não se diferencia de nenhum outro. Hoje só os preenchidos ganham fundo `--accent-soft`, e só por 3 s (`useAutofill`, `HIGHLIGHT_MS`). Quando o destaque some, nada mostra o que falta completar.
- No fim ela pediu: "puxou um dado, não veio, eu puder entrar ali e editar". Os campos já são editáveis. O que falta é **apontar** o que veio vazio.

Decisão da Adriana (26/nov): **o que o arquivo não preencheu tem que ficar mais evidente**, e **o texto de exemplo vira instrução** ("Digite o valor"), não um valor possível.

Vale para os 5 formulários que usam `useAutofill`: `TransportItemForm`, `StayItemForm`, `OtherItemForm`, `ExpenseForm` e `DocumentForm`.

## 1. Campos que o arquivo não preencheu

### Lógica (`src/hooks/useAutofill.ts`)

- `read(apply, expected)` ganha um segundo argumento: `expected: string[]`, as chaves que **aquele tipo** de arquivo/formulário poderia preencher (por exemplo, voo: companhia, nº do voo, origem, destino, partida, chegada, localizador, classe, bagagem, **custo**).
- Depois de `apply()`, guardar `missing = expected − keys preenchidas`. Ao contrário do `highlighted`, **`missing` não expira por tempo**. Só zera em `reset()` (arquivo removido) ou numa nova leitura.
- Expor `af.miss(key)`. No formulário, o campo fica marcado enquanto `af.miss(key) && valor vazio`: digitou, a marca some. Apagou de novo, volta, o que é correto, porque continua faltando.
- Leitura que não preencheu nada (nota ilegível, ajustes-90): **todos** os `expected` ficam como faltando.
- Sem arquivo (preenchimento manual), nada fica marcado. A marca só existe depois de uma leitura.

### Visual (em `TextField` e nos campos irmãos: `DateField`, `TimeField`, `AirportField`, `CurrencySelect`, `HotelSearchField`)

- Nova prop `missing?: boolean`.
- Caixa do campo: **borda 1,5px `--warning` tracejada** e fundo branco. Nada de vermelho: não é erro e não bloqueia salvar.
- Abaixo do campo, texto 13px `text-warning` com ícone `CircleDashed` (lucide): **"Não encontramos no arquivo. Preencha aqui."** Para o custo, a frase fica **"O arquivo não traz o valor. Digite quanto você pagou."**
- Acessibilidade: o texto entra no `aria-describedby` do input. A marca não depende só da cor (tem tracejado e texto). Conferir o contraste de `--warning` no branco e no `stone-100` (o token já indica 5.89:1 e 5.40:1).
- Se o campo também tiver `error`, o erro ganha (some a marca de faltando).
- O destaque verde dos campos preenchidos (`highlight`, 3 s) continua como está.

### Faixa de aviso (`ReadStatus` em `VoucherUpload.tsx`)

- Com `missing` não vazio, a faixa verde continua e ganha uma segunda linha: **"Faltou: Custo, Localizador."**, com os rótulos dos campos na ordem em que aparecem na tela. Cada nome é um botão de texto que leva o foco ao campo (`document.getElementById(id)?.focus()` + `scrollIntoView({ block: 'center' })`).
- Quando todos os campos faltantes forem preenchidos, a segunda linha some sozinha.
- Leitura que não preencheu nada: em vez da faixa verde, uma faixa `--warning` dizendo **"Não conseguimos ler este arquivo. Preencha os campos abaixo."** Conferir se o aviso `amountUnread` do `ExpenseForm` (ajustes-90) já cobre esse caso. Se cobrir, unificar com o novo comportamento em vez de ter duas mensagens.

### Dados de exemplo

- Os vouchers de exemplo (`src/data/mockVouchers.ts`, `mockReceipts.ts`, `mockDocuments.ts`) continuam como estão. O voucher de voo do cenário já vem **sem custo**, e é justamente o caso da Elba. Conferir que, ao enviar esse voucher, o Custo aparece marcado e listado em "Faltou".

## 2. O texto de exemplo vira instrução

Regra nova, para o `CLAUDE.md`: **em formulário que pode ser preenchido por arquivo (Central, Custos, Documentos), o texto de exemplo (placeholder) nunca é um valor possível.** Ele diz o que fazer. Fora desses formulários (nome da viagem, destino, buscas), os exemplos ficam como estão.

Formatos de máscara não são valor e **não mudam**: `dd/mm/aaaa`, `dd/mm/aaaa – dd/mm/aaaa`, `email@exemplo.com`.

| Arquivo | Campo | Hoje | Passa a ser |
|---|---|---|---|
| `TransportItemForm.tsx` | Custo (opcional) | Ex.: 450 | Digite o valor |
| `StayItemForm.tsx` | Custo (opcional) | Ex.: 450 | Digite o valor |
| `OtherItemForm.tsx` | Custo (opcional) | Ex.: 450 | Digite o valor |
| `ExpenseForm.tsx` | Valor | Ex.: 450 | Digite o valor |
| `CurrencyConverter.tsx` | Valor | Ex.: 10000 | Digite o valor |
| `TransportItemForm.tsx` | Localizador | Ex.: EEPMS7 | Digite o código da reserva |
| `TransportItemForm.tsx` | Classe (voo) | Ex.: Econômica | Digite a classe |
| `TransportItemForm.tsx` | Bagagem | Ex.: 1 despachada + 1 de mão | Digite o que está incluído |
| `TransportItemForm.tsx` | Operadora (trem) | Ex.: Tren de la Costa | Digite o nome da operadora |
| `TransportItemForm.tsx` | Classe (trem) | Ex.: Turista | Digite a classe |
| `TransportItemForm.tsx` | Vagão e assento | Ex.: Vagão 2, assento 14 | Digite vagão e assento |
| `TransportItemForm.tsx` | Categoria do veículo | Ex.: Econômico, SUV | Digite a categoria |
| `StayItemForm.tsx` | Cidade / local | Ex.: Viña del Mar | Digite a cidade |
| `StayItemForm.tsx` | Check-in / Check-out | Ex.: 15:00 / Ex.: 11:00 | hh:mm |
| `StayItemForm.tsx` | Tipo de quarto | Ex.: Duplo, Suíte | Digite o tipo de quarto |
| `HotelSearchField.tsx` | Hotel | Ex.: Alvear Palace Hotel | Digite o nome do hotel |
| `OtherItemForm.tsx` | Telefone 24h | Ex.: +55 11 0000-0000 | Digite o telefone |
| `OtherItemForm.tsx` | `titlePlaceholder` (seguro, passeio, ingresso) | Ex.: Mundo, cobertura USD 60 mil · Ex.: Valle de la Luna · Ex.: Show, museu, jogo | Digite o nome do seguro · Digite o nome do passeio · Digite o nome do ingresso |
| `OtherItemForm.tsx` | `timePlaceholder` | 08:00 / 19:00 | hh:mm |
| `OtherItemForm.tsx` | `notesPlaceholder` | Ex.: levar casaco | Digite uma observação |
| `ExpenseForm.tsx` | O que foi? | Ex.: Jantar no Don Julio | Digite o que foi |
| `PaidSplitFields.tsx` | Nome de quem pagou / da pessoa | Ex.: Paula | Digite o nome |
| `DocumentForm.tsx` | Nome completo | Ex.: MARIA DA SILVA SOUZA | Digite como está no documento |
| `DocumentForm.tsx` | `titlePlaceholder` (visto, vacina, seguro anual, outro) | Ex.: Visto americano B1/B2 etc. | Digite o nome do documento |
| `DocumentForm.tsx` | `issuerPlaceholder` | Ex.: SSP-SP · Ex.: SP · Ex.: Estados Unidos | Digite o órgão emissor · Digite o estado · Digite o país |
| `DocumentForm.tsx` | Permanência máxima | Ex.: 90 | Digite o nº de dias |
| `DocumentForm.tsx` | Dose | Ex.: 1ª dose, reforço, dose única | Digite a dose |
| `DocumentForm.tsx` | Telefone 24h | Ex.: +55 11 0000-0000 | Digite o telefone |

Se o `TimeField` aceitar placeholder, "hh:mm" segue o mesmo padrão de máscara de "dd/mm/aaaa". Antes de terminar, rodar `grep -rn 'placeholder' src` e conferir que nenhum desses formulários ficou com "Ex.:".

## Checklist de aceite

- [ ] Central → Transporte → enviar o voucher do voo do cenário: os campos lidos ficam verdes por 3 s; **Custo** fica com borda tracejada âmbar e "O arquivo não traz o valor. Digite quanto você pagou." A marca **não some sozinha**.
- [ ] A faixa diz "Faltou: Custo". Tocar em "Custo" leva o foco ao campo.
- [ ] Digitar o custo: a marca e o "Faltou" somem. Apagar: voltam.
- [ ] Remover o arquivo: nenhuma marca. Preencher à mão sem arquivo: nenhuma marca.
- [ ] Nota ilegível em Custos: faixa âmbar "Não conseguimos ler este arquivo…" e campos esperados marcados (sem duas mensagens repetidas).
- [ ] Mesmo comportamento em Hospedagem, Outros e Documentos.
- [ ] Nenhum campo de Central, Custos e Documentos mostra "Ex.:" com um valor; Custo e Valor mostram "Digite o valor".
- [ ] Leitor de tela lê o aviso do campo junto com o rótulo.
- [ ] Ver a 375px e a 320px: o texto do aviso quebra linha sem cortar.
- [ ] `CLAUDE.md` com a regra nova do texto de exemplo.
- [ ] `npm run lint`, `npm test` e `npm run build` sem erro.

Commit: `ajuste 108: campos que o arquivo não leu em destaque e exemplo como instrução`
