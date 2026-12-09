# King PT · modo normal

Preset id: `king-pt-normal`

Produto irmão: King Sintético (`king-pt-synthetic`). A variante histórica «King simplificado» foi removida do produto.

## Estrutura

- 4 jogadores **individuais**; a soma dos quatro no fim da partida é zero (1300 negativos e 1300 positivos)
- **10 jogos:** 6 negativos fixos + 4 festas (uma por jogador)
- Viragem **K♥** define ordem de festas; primeiro a jogar no 1.º negativo = oposto a quem tirou K♥

## Fase negativa (sem trunfo)

Não se abre de Copas, havendo outro naipe, apenas em Não Fazer Copas, Não Fazer o King e no Negativo Sintético. Se a mão for só Copas, pode abrir-se de Copas. O Rei de Copas joga-se na primeira oportunidade legal nos negativos em que essa obrigação existe. O fim antecipado só se propõe quando a penalização do contrato já foi toda atribuída.

| # | Contrato | Penalização | Total |
|---|----------|-------------|-------|
| 1 | Não fazer vazas | 20/vaza | 260 |
| 2 | Não fazer copas | 20/copa | 260 |
| 3 | Não fazer damas | 50/dama | 200 |
| 4 | Não fazer homens (K+V) | 30/homem | 240 |
| 5 | Não fazer K♥ | 160 | 160 |
| 6 | Não fazer duas últimas | 90/vaza (×2) | 180 |

## Festas (fase positiva)

- Ordem = ordem de jogo (começa quem tirou K♥)
- **Positiva:** +25/vaza (325 total), mais a transferência da oferta quando exista
- **Negativa (nulos):** cada jogador parte de 325 e desconta 75 por vaza; a transferência da oferta entra uma vez nessa base; total da festa = 325
- **Leilão sempre primeiro** (3 licitadores); **13 cartas distribuídas** antes do leilão
- Se **todos passarem**, o beneficiário decide (trunfo / sem trunfo / nulos / 4×3×3)
- Se houver **qualquer oferta**, há negociação. A oferta final aceite não desce.

## Leilão e negociação

Decisão do autor de 2026-12-09. O motor ainda não a cumpre. Este texto não inicia a implementação.

- No leilão é permitido aumentar a oferta de forma estratégica.
- Na negociação final, a oferta pode aumentar e não pode diminuir.
- A oferta final aceite é irrevogável.
- O comprador escolhe Positivas ou Nulos, qualquer que seja o tipo da oferta aceite.
- Se a oferta aceite for de 8 positivas, não pode escolher Nulos.
- Preferência sequencial, pelo jogador a seguir ao beneficiário. A equivalência em vigor é 3 positivas = 1 nulo. A introdução de três Nulos, a equivalência especial de três Nulos e o direito de opção sobre ofertas anteriores continuam por decidir. Não se adoptam regras de outras variantes.
- A transferência depende só do valor da oferta final aceite e aplica-se uma vez. Positivas: `oferta × 25`. Nulos: `oferta × 75`. A modalidade escolhida depois não altera esse valor.
- Festa em positivas: as vazas reais valem +25 e a transferência soma-se uma vez. Total da festa = 325.
- Festa em nulos: a base é 325 por jogador, mais ou menos a transferência, e cada vaza desconta 75. Oferta de 5 positivas jogada em Nulos: transferência 125; bases 450, 200, 325 e 325. Oferta de 2 nulos jogada em Nulos: transferência 150; bases 475 e 175 para beneficiário e comprador.
- **8 ou nulos:** o beneficiário pode exigir 8 positivas. Se essa oferta existir, fica aceite e não se joga em Nulos.

## UI

- Popup viragem K♥ no arranque (automática na mesa, sem contador total)
- Popup **folha de pontuação** 10×4 após cada jogo + detalhe da ronda
- Histórico colapsável in-game
- Leilão: aceitar / recusar / **pedir subida** / 8 ou nulos
- Festa: **bottom sheet** (~45vh) com leilão/negociação; mão de 13 cartas scrollável por cima (consulta read-only)
- **Terminar cedo:** quando a penalização do negativo está esgotada (ex.: K♥ tomado, 13 copas, 4 damas, 8 homens), o jogo pergunta se termina a ronda; recusar = vazas mortas sem alterar pontos
- RulesSheet com secções completas (preset `king-pt-normal`)

## Detalhe contabilístico

Ver exemplos numéricos em [`king-scoring-examples.md`](king-scoring-examples.md), incluindo a oferta positiva jogada em Nulos.
