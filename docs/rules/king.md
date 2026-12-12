# King PT · modo normal

Preset id: `king-pt-normal`

Produto irmão: King Sintético (`king-pt-synthetic`). A variante histórica «King simplificado» foi removida do produto.

## Estrutura

- 4 jogadores **individuais**; a soma dos quatro no fim da partida é zero (1300 negativos e 1300 positivos)
- **10 jogos:** 6 negativos fixos + 4 festas (uma por jogador)
- **King Sintético:** 5 jogos, um negativo com os seis contratos em simultâneo e 4 festas
- A partida termina no último jogo, haja ou não empate. Vencem todos os jogadores com a pontuação individual máxima. Não há jogo extra, desempate artificial nem critério secundário. O resultado não é de equipas
- Viragem **K♥**. O jogador que a recebe é o lugar K e o primeiro beneficiário. No primeiro Negativo abre (K+2) mod 4 e o distribuidor é (K+1) mod 4. Na primeira festa o beneficiário é K e o distribuidor é (K+3) mod 4. Distribuidor, primeiro jogador e beneficiário rodam no sentido horário
- Cada mão reparte as 52 cartas, uma a uma e no sentido horário, a começar no jogador imediatamente a seguir ao distribuidor. A última carta fica com o distribuidor. Cada jogador recebe 13. A animação não define esta ordem
- Nas festas, quem abre a primeira vaza pode ser escolhido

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

- Ordem = ordem de jogo. A primeira festa começa em quem tirou K♥. Quem abre a primeira vaza pode ser escolhido
- **Positiva:** +25/vaza (325 total), mais a transferência da oferta quando exista
- **Negativa (nulos):** cada jogador parte de 325 e desconta 75 por vaza; a transferência da oferta entra uma vez nessa base; total da festa = 325
- **Leilão sempre primeiro** (3 licitadores); **13 cartas distribuídas** antes do leilão
- Se **todos passarem**, o beneficiário decide (trunfo / sem trunfo / nulos / 4×3×3)
- Se houver **qualquer oferta**, há negociação. A oferta final aceite não desce.

## Leilão e negociação

Decisão do autor, 2026-12-11, B1–B13. Substitui, nesse ponto, o texto de 2026-12-09 que deixava em aberto três Nulos, a equivalência especial e o direito de opção sobre ofertas anteriores. Também substitui a leitura de «8 ou nulos» em que a recusa devolvia a festa e em que 8 Positivas só ficavam aceites se já existissem. O leilão, B1–B6 e B13, a negociação, B7–B10, a modalidade, D1 e F1, e o 4×3×3, B11 e B12, estão no motor. A modalidade já não segue o tipo da oferta aceite.

Valor: Positivas `n × 25`, de 1 a 8. Nulos `n × 75`, de 1 a 3. Quatro Nulos não existem. Escala: 1P 25, 2P 50, 3P = 1N 75, 4P 100, 5P 125, 6P = 2N 150, 7P 175, 8P 200, 3N 225. Três Nulos superam oito Positivas.

- Quem tem preferência, pela ordem a seguir ao beneficiário, pode igualar o valor e manter ou converter o tipo. Quem não tem preferência tem de superar o valor.
- Quem passa sai daquele leilão. Não volta a licitar nem usa a preferência. O detentor da melhor oferta não é chamado a licitar contra si: o turno dele é ignorado, a oferta mantém-se, e um passe para a retirar é rejeitado. Se outro jogador assumir a liderança, o anterior pode voltar a licitar, desde que não tenha passado.
- O leilão fecha quando nenhum participante ainda activo pode fazer uma oferta legal que mude o vencedor, contando o máximo e a preferência.
- Terminado o leilão, o beneficiário negoceia só com o vencedor. Não recupera ofertas anteriores.
- Na negociação o valor não desce. Conversões equivalentes, como 6P e 2N, exigem acordo. O vencedor não retira a oferta: mantém, converte por acordo ou sobe. Recusar uma contraproposta deixa a oferta de pé, e o beneficiário pode aceitá-la.
- O beneficiário pode pedir 8 ou Nulos. O vencedor recusa, mantém a oferta ou apresenta outra oferta legal. O beneficiário pode aceitar menos de 8 Positivas. Nenhuma oferta em Nulos o obriga a vender.
- Uma oferta vencedora de 8 Positivas obriga a vender, mesmo sem pedido prévio. Não se joga em Nulos.
- A transferência é o valor da oferta aceite, uma vez. A modalidade escolhida depois não a altera. Positivas jogadas: vazas reais a +25, mais a transferência. Nulos jogados: base 325 por jogador, mais ou menos a transferência, e cada vaza desconta 75.
- O beneficiário que fica com a festa só escolhe 4×3×3 se nenhuma oferta do leilão tiver atingido 100 pontos. O comprador pode escolher 4×3×3 com qualquer valor, e a transferência mantém-se. 4×3×3 conclui a festa: 4 vazas a quem escolhe e 3 a cada outro, base 100, 75, 75 e 75, sem cartas, sem trunfo e sem primeiro jogador. A liquidação é única.

Oferta de 3 Nulos jogada em 4×3×3: transferência 225. Beneficiário 75+225=300, comprador 100−225=−125, os outros 75. Total 325.

## Fora da Release 01

A Release 01 usa só estas regras. Configurações alternativas do King, para outras variantes, ficam como possibilidade futura e não entram nesta release.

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
