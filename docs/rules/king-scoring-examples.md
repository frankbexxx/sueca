# King — exemplos de pontuação

## Festa negativa (nulos)

Sem transferência de leilão, cada jogador parte de 325 e recebe `325 − 75 × vazas_ganhas`. Quando há oferta aceite, a base deixa de ser 325 para todos: ver as secções seguintes.

Exemplo: A=5 vazas, B=4, C=2, D=2

| Jogador | Vazas | Cálculo | Pontos |
|---------|-------|---------|--------|
| A | 5 | 325 − 375 | −50 |
| B | 4 | 325 − 300 | 25 |
| C | 2 | 325 − 150 | 175 |
| D | 2 | 325 − 150 | 175 |
| **Total** | 13 | | **325** |

## Transferência

A transferência depende só da oferta final aceite e aplica-se uma vez. A modalidade escolhida depois não a altera.

- Oferta em positivas: `oferta × 25`.
- Oferta em nulos: `oferta × 75`.

## Leilão positivo jogado em positivas

Todas as vazas reais valem +25. O valor da oferta passa integralmente do comprador para o beneficiário. Neste caso a oferta e a modalidade coincidem, logo `transferência = oferta × 25`.

### Exemplo canónico

Oferta: **5** vazas (`5 × 25 = 125`).

Vazas reais: beneficiário 2, comprador 3, X 4, Y 4 → brutos `[50, 75, 100, 100]`.

Final:

| Jogador | Bruto | Ajuste | Final |
|---------|-------|--------|-------|
| Beneficiário | 50 | +125 | **175** |
| Comprador | 75 | −125 | **−50** |
| X | 100 | — | **100** |
| Y | 100 | — | **100** |
| **Total** | 325 | 0 | **325** |

O beneficiário pode ficar **acima** do valor nominal da oferta se também ganhou vazas; o comprador paga sempre a oferta completa (pode ficar negativo). Não há top-up parcial nem shortfall por vazas do beneficiário.

### Exemplo legado (beneficiário a 0)

Oferta 6; vazas `[0, 4, 4, 5]` → `[150, −50, 100, 125]` (mesmo par dono/licitante do antigo exemplo resumido).

## Oferta positiva jogada em Nulos

Oferta aceite: **5 positivas**. Transferência: **125**. O comprador escolhe Nulos. A transferência não passa a ser contada em unidades de 75.

Bases, antes de qualquer vaza:

| Jogador | Base |
|---------|------|
| Beneficiário | 450 |
| Comprador | 200 |
| X | 325 |
| Y | 325 |
| **Total** | **1300** |

Cada vaza conquistada desconta 75 a quem a ganhou. Depois das 13 vazas, a soma da Festa é **+325**. A transferência não volta a entrar no fim da ronda.

## Oferta de nulos jogada em Nulos

Oferta aceite: **2 nulos**. Transferência: `2 × 75 = 150`.

Bases: beneficiário 475, comprador 175, restantes 325. Cada vaza desconta 75. A soma final da Festa é +325.

## C — Compra por 2 Nulos, jogo positivo

Regra aprovada em 2026-12-09. O motor aplica esta regra.

Oferta aceite: **2 nulos**. Transferência: `2 × 75 = 150`. O comprador escolhe Positivas. A transferência mantém-se em 150.

Vazas: beneficiário 2, comprador 7, jogador 3: 2, jogador 4: 2.

| Jogador | Vazas | Cálculo | Pontos |
|---------|-------|---------|--------|
| Beneficiário | 2 | 50 + 150 | **200** |
| Comprador | 7 | 175 − 150 | **25** |
| Jogador 3 | 2 | 50 | **50** |
| Jogador 4 | 2 | 50 | **50** |
| **Controlo** | 13 | | **325** |

## E — Compra por 8 positivas

Regra aprovada em 2026-12-09. O motor aplica esta regra.

Oferta aceite: **8 positivas**. Transferência: `8 × 25 = 200`. O comprador não pode escolher Nulos.

Vazas: beneficiário 1, comprador 8, jogador 3: 2, jogador 4: 2.

| Jogador | Vazas | Cálculo | Pontos |
|---------|-------|---------|--------|
| Beneficiário | 1 | 25 + 200 | **225** |
| Comprador | 8 | 200 − 200 | **0** |
| Jogador 3 | 2 | 50 | **50** |
| Jogador 4 | 2 | 50 | **50** |
| **Controlo** | 13 | | **325** |

## 4×3×3

Decisão de 2026-12-11. A festa fica concluída: 4 vazas a quem escolhe e 3 a cada outro. Base 100, 75, 75 e 75. Sem cartas. A liquidação é única.

Sem venda, quem escolhe é o beneficiário: +100, e cada outro +75. Só é legal se nenhuma oferta do leilão tiver atingido 100 pontos.

Com venda, a transferência da oferta aceite soma-se a essa base. Oferta aceite de 3 Nulos, transferência 225, comprador escolhe 4×3×3:

| Jogador | Cálculo | Pontos |
|---------|---------|--------|
| Beneficiário | 75 + 225 | **300** |
| Comprador | 100 − 225 | **−125** |
| Jogador 3 | 75 | **75** |
| Jogador 4 | 75 | **75** |
| **Controlo** | | **325** |
