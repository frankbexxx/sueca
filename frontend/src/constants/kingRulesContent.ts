export interface KingRulesSection {
  title: string;
  titleEn: string;
  body: string[];
  bodyEn: string[];
}

export const KING_PT_RULES_SECTIONS: KingRulesSection[] = [
  {
    title: 'Estrutura',
    titleEn: 'Structure',
    body: [
      '4 jogadores individuais; baralho 52; 13 cartas cada.',
      '10 jogos: 6 negativos + 4 festas. King Sintético: 5 jogos, 1 negativo simultâneo + 4 festas.',
      'A partida acaba no último jogo. Vencem todos os que tiverem a pontuação máxima. Não há desempate.',
      'Zero-sum: −1300 + +1300 = 0.',
      'Viragem K♥ define o 1.º beneficiário; 1.º negativo começa no oposto.'
    ],
    bodyEn: [
      '4 individual players; 52-card deck; 13 cards each.',
      '10 games: 6 negative + 4 festas. King Synthetic: 5 games, 1 combined negative + 4 festas.',
      'The match ends on the last game. Everyone with the highest score wins. There is no tie-break.',
      'Zero-sum: −1300 + +1300 = 0.',
      'K♥ draw sets 1st beneficiary; 1st negative starts opposite.'
    ]
  },
  {
    title: 'Negativos (sem trunfo)',
    titleEn: 'Negative games (no trump)',
    body: [
      '1. Não fazer vazas (−20/vaza, total −260)',
      '2. Não fazer copas (−20/copa) — proibido puxar copas com outro naipe',
      '3. Não fazer damas (−50/dama)',
      '4. Não fazer homens (−30, K+V)',
      '5. Não fazer K♥ (−160) — obrigatório jogar K♥ na 1.ª oportunidade legal',
      '6. Não fazer duas últimas (−90 cada)'
    ],
    bodyEn: [
      '1. No tricks (−20/trick)',
      '2. No hearts (−20/heart) — cannot lead hearts with other suits',
      '3. No queens (−50/queen)',
      '4. No men (−30, K+J)',
      '5. No K♥ (−160) — must play K♥ first legal chance',
      '6. No last two (−90 each)'
    ]
  },
  {
    title: 'Festas e leilão',
    titleEn: 'Festas and auction',
    body: [
      'Leilão sempre primeiro. Positivas 1–8, nulos 1–3. 3 nulos superam 8 positivas.',
      'A oferta aceite fixa o preço. A modalidade escolhe-se depois e não o altera.',
      '1–7 positivas e 1–3 nulos: positivas, nulos ou 4×3×3. 8 positivas não se jogam em nulos.',
      'O beneficiário só escolhe 4×3×3 se nenhuma oferta chegou a 100. O comprador pode sempre.',
      'Positivas: +25/vaza. Nulos: 325 − 75×vazas. Transferência: positivas ×25 ou nulos ×75, uma vez.',
      '4×3×3 conclui a festa: 4 vazas a quem escolhe e 3 a cada outro.'
    ],
    bodyEn: [
      'Auction first. Positives 1–8, nulls 1–3. 3 nulls beat 8 positives.',
      'The accepted offer fixes the price. The modality is chosen afterwards and does not change it.',
      '1–7 positives and 1–3 nulls: positives, nulls or 4×3×3. 8 positives cannot be played as nulls.',
      'The beneficiary may choose 4×3×3 only if no offer reached 100. The buyer always may.',
      'Positives: +25/trick. Nulls: 325 − 75×tricks. Transfer: positives ×25 or nulls ×75, once.',
      '4×3×3 ends the festa: 4 tricks to the chooser and 3 to each other.'
    ]
  },
  {
    title: 'Invariantes',
    titleEn: 'Invariants',
    body: [
      'Cada negativo tem total fixo; cada festa +325; soma global 0.',
      'A transferência segue a oferta aceite, não a modalidade. Cada festa soma 325.',
      'Oferta em nulos jogada em nulos: a base de cada um é 325, mais ou menos a transferência.'
    ],
    bodyEn: [
      'Each negative has fixed total; each festa +325; global sum 0.',
      'The transfer follows the accepted offer, not the modality. Each festa sums to 325.',
      'A null offer played as nulls: each base is 325, plus or minus the transfer.'
    ]
  }
];
