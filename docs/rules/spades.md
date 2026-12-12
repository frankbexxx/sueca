# Spades PT · modos normal e nil

Presets: `spades-pt-normal`, `spades-pt-nil`

## Resumo

- 4 jogadores, 2 equipas (parceiros frente a frente)
- Baralho de 52. Cada jogador recebe 13 cartas, uma a uma, começando à esquerda do distribuidor e no sentido horário. O distribuidor recebe a última
- O distribuidor inicial é sorteado. Depois de cada mão, o distribuidor passa ao jogador à sua esquerda
- O primeiro a licitar é o jogador à esquerda do distribuidor. A licitação segue no sentido horário. Esse jogador abre a primeira vaza
- Espadas são trunfo permanente. Seguir naipe quando possível
- Enquanto as Espadas estiverem fechadas, não se pode sair a Espadas, salvo se a mão só tiver Espadas. A primeira Espada jogada abre o naipe; depois disso, a saída é permitida
- **Bids individuais sequenciais**, só inteiros de 0 a 13, somados por equipa antes de cada ronda. Um valor negativo, superior a 13, fraccionário ou que não seja um número é recusado e não altera a licitação
- Zero numérico, Nil e Blind Nil são licitações distintas
- Bids visíveis nos assentos à medida que avançam
- Pontuação US clássica; corrida a **500** (ver fim da partida)
- Bags: cada overtrick conta; a cada 10 bags → **−100**

## Modo normal (`spades-pt-normal`)

- Bids 0–13 por jogador, soma por equipa
- Contrato cumprido: 10×bid + overtricks (bags)
- Falha: −10×bid

## Modo nil (`spades-pt-nil`)

- Inclui tudo do modo normal
- **Nil**: 0 vazas → +100; falha → −100 (não conta no contrato de equipa). Escolhe-se depois de ver a mão.
- **Blind nil**: declara-se antes de ver a mão. 0 vazas → +200; falha → −200 (não conta no contrato de equipa). Se não for escolhido, a mão é revelada e o jogador faz a bid normal, onde Nil continua disponível. Blind nil deixa de poder ser escolhido depois da mão revelada.

## Fim da partida

A partida é avaliada no fim de cada mão, sobre a pontuação acumulada.

- Só uma equipa tem **500** ou mais: essa equipa ganha.
- Ambas têm **500** ou mais e as pontuações são diferentes: ganha a pontuação mais alta.
- Ambas têm **500** ou mais e as pontuações são iguais: a partida não acaba e não há vencedor. Joga-se outra mão. Se a mão seguinte voltar a empatar, continua-se até o empate se desfazer.

## Fora destes modos (variantes futuras)

- Limites 250 / 1000
- Bids só por equipa (sem soma individual)
