import { GameVariant } from '../types/game';

export type RulesPresetId =
  | 'sueca-pt-normal'
  | 'spades-pt-normal'
  | 'spades-pt-nil'
  | 'hearts-us-normal'
  | 'king-pt-normal'
  | 'king-pt-synthetic';

/** Legacy ids that must never launch a product mode. Mapped only at resolve/migration. */
export const OBSOLETE_KING_PRESET_IDS = ['king-simplified'] as const;

export type ObsoleteKingPresetId = (typeof OBSOLETE_KING_PRESET_IDS)[number];

export function isObsoleteKingPresetId(value?: string | null): value is ObsoleteKingPresetId {
  return value === 'king-simplified';
}

export interface RulesPreset {
  id: RulesPresetId;
  variant: GameVariant;
  name: string;
  namePt: string;
  description: string;
  descriptionPt: string;
  isDefault: boolean;
  bullets: string[];
  bulletsPt: string[];
}

export const RULES_PRESETS: Record<RulesPresetId, RulesPreset> = {
  'sueca-pt-normal': {
    id: 'sueca-pt-normal',
    variant: 'sueca',
    name: 'Sueca PT · normal mode',
    namePt: 'Sueca PT · modo normal',
    description: 'Portuguese Sueca — 40 cards, teams, first to 4 hand wins.',
    descriptionPt: 'Sueca portuguesa — 40 cartas, equipas, primeiro a 4 mãos.',
    isDefault: true,
    bullets: [
      '4 players, 2 teams (N↔S, E↔W). 40-card deck.',
      'Follow suit; trump wins if you cannot follow.',
      'Hand scoring: 61–90→1, 91–119→2, 120→4 (capote).',
      '60–60 carry: next hand worth double.',
      'First team to 4 hand wins. Dealing chosen before each deal.'
    ],
    bulletsPt: [
      '4 jogadores, 2 equipas (N↔S, E↔W). Baralho de 40 cartas.',
      'Seguir naipe; trunfo ganha se não puderes seguir.',
      'Pontuação: 61–90→1, 91–119→2, 120→4 (capote).',
      '60–60 transporta: mão seguinte vale o dobro.',
      'Primeiro a 4 mãos. Distribuição escolhida antes de cada deal.'
    ]
  },
  'spades-pt-normal': {
    id: 'spades-pt-normal',
    variant: 'spades',
    name: 'Spades PT · normal mode',
    namePt: 'Spades PT · modo normal',
    description: 'Classic Spades — individual bids summed per team, race to 500.',
    descriptionPt: 'Spades clássico — licitações individuais somadas por equipa, corrida a 500.',
    isDefault: true,
    bullets: [
      '4 players, 2 teams. Spades are trump; follow suit. While spades are closed, a spade cannot be led unless the hand is all spades.',
      'The opening dealer is drawn and then rotates clockwise. The player to the dealer’s left bids first, clockwise, and leads the first trick.',
      'Bids are integers from 0 to 13. Any other value is rejected. Made bid: 10×bid + overtricks (bags). Miss: −10×bid.',
      'Every 10 bags → −100. First team to 500 wins. If both reach 500 on the same hand, the higher score wins; an exact tie plays another hand.'
    ],
    bulletsPt: [
      '4 jogadores, 2 equipas. Espadas trunfo; seguir naipe. Fechadas, não se sai a Espadas salvo se a mão só tiver Espadas.',
      'O distribuidor inicial é sorteado e roda no sentido horário. Quem está à sua esquerda licita primeiro, no sentido horário, e abre a primeira vaza.',
      'Licitações inteiras de 0 a 13. Qualquer outro valor é recusado. Contrato cumprido: 10×bid + overtricks (bags). Falha: −10×bid.',
      'A cada 10 bags → −100. Primeira equipa a 500 ganha. Se ambas atingem 500 na mesma mão, ganha a maior pontuação; um empate exato joga outra mão.'
    ]
  },
  'spades-pt-nil': {
    id: 'spades-pt-nil',
    variant: 'spades',
    name: 'Spades PT · nil mode',
    namePt: 'Spades PT · modo nil',
    description: 'Classic Spades with nil and blind nil bids, race to 500.',
    descriptionPt: 'Spades clássico com nil e blind nil, corrida a 500.',
    isDefault: false,
    bullets: [
      'Same as normal mode, including the closed-spades lead, plus nil (+100/−100) after seeing the hand, and blind nil (+200/−200) only before the hand is revealed.',
      'The player to the dealer’s left bids first and leads the first trick. The dealer rotates clockwise. A bid outside the integers 0–13 is rejected.',
      'Nil and blind nil add 0 to the team contract; the bonus is scored for that player. Numeric zero stays a normal bid.',
      'Made bid: 10×bid + bags. Every 10 bags → −100. First team to 500 wins. If both reach 500 on the same hand, the higher score wins; an exact tie plays another hand.'
    ],
    bulletsPt: [
      'Igual ao modo normal, incluindo a saída com Espadas fechadas, mais nil (+100/−100) depois de ver a mão, e blind nil (+200/−200) só antes de a mão ser revelada.',
      'Quem está à esquerda do distribuidor licita primeiro e abre a primeira vaza. O distribuidor roda no sentido horário. Um valor fora dos inteiros 0–13 é recusado.',
      'Nil e Blind Nil contam 0 no contrato de equipa; o bónus é do jogador. O zero numérico continua a ser uma licitação normal.',
      'Contrato: 10×bid + bags. A cada 10 bags → −100. Primeira equipa a 500 ganha. Se ambas atingem 500 na mesma mão, ganha a maior pontuação; um empate exato joga outra mão.'
    ]
  },
  'hearts-us-normal': {
    id: 'hearts-us-normal',
    variant: 'hearts',
    name: 'Hearts US · normal mode',
    namePt: 'Hearts US · modo normal',
    description: 'Classic Hearts — 4 individuals, pass 3 cards, lowest score wins.',
    descriptionPt: 'Hearts clássico — 4 individuais, passar 3 cartas, menor total ganha.',
    isDefault: true,
    bullets: [
      '4 individual players. Avoid hearts (1 pt) and Q♠ (13 pts).',
      'Pass 3 cards: left → right → across → hold.',
      '2♣ opens; on first trick, hearts/Q♠ may not be discarded while another legal card exists; if void in clubs with only penalty cards, one of them may be played.',
      'Shoot the moon: 26 pts → shooter 0, others +26. The match ends only at 100+ with a single lowest score. A shared lowest score continues with all four players.'
    ],
    bulletsPt: [
      '4 jogadores individuais. Evitar copas (1 pt) e Q♠ (13 pts).',
      'Passar 3 cartas: esquerda → direita → frente → sem passagem.',
      '2♣ abre; na 1ª vaza, Copas/Q♠ só são legais se não houver outra carta legal (void em ♣ só com cartas de penalização).',
      'Shoot the moon: 26 pts → shooter 0, outros +26. A partida acaba só com 100+ e um único menor total. Se esse menor estiver empatado, continua com os quatro.'
    ]
  },
  'king-pt-normal': {
    id: 'king-pt-normal',
    variant: 'king',
    name: 'King',
    namePt: 'King',
    description: 'Full Portuguese King — 6 negative contracts, 4 festas with auction, zero-sum.',
    descriptionPt: 'King português completo — 6 negativos, 4 festas com leilão, zero-sum.',
    isDefault: true,
    bullets: [
      '4 individual players. K♥ draw sets festa order; zero-sum (1300 neg + 1300 pos).',
      '6 negative games (no trump): tricks, hearts, queens, men, K♥, last two.',
      'Hearts lead ban (with other suits); forced K♥ play in NO_KING.',
      '4 festas: auction first; positives 1–8, nulls 1–3; modality is independent of the offer; 8 positives cannot be nulls; buyer 4×3×3 is always legal.',
      'Positive +25/trick; nulls 325−75×tricks; contract settlement preserves +325/round.',
      'The match ends after 10 games. Every player with the highest score wins. No tie-break.'
    ],
    bulletsPt: [
      '4 jogadores individuais. Viragem K♥ define ordem; zero-sum (1300 neg + 1300 pos).',
      '6 negativos (sem trunfo): vazas, copas, damas, homens, K♥, duas últimas.',
      'Proibido puxar Copas (com outro naipe); obrigação de jogar K♥ no negativo King.',
      '4 festas: leilão primeiro; positivas 1–8, nulos 1–3; a modalidade é independente da oferta; 8 positivas não se jogam em nulos; o comprador pode sempre escolher 4×3×3.',
      'Positivo +25/vaza; nulos 325−75×vazas; contratos preservam +325/ronda.',
      'A partida acaba ao fim de 10 jogos. Vencem todos os que tiverem a pontuação máxima. Não há desempate.'
    ]
  },
  'king-pt-synthetic': {
    id: 'king-pt-synthetic',
    variant: 'king',
    name: 'King Synthetic',
    namePt: 'King Sintético',
    description:
      'Portuguese King shortened — one combined negatives round, then 4 festas (5 games).',
    descriptionPt:
      'King português abreviado — uma ronda com todos os negativos, depois 4 festas (5 jogos).',
    isDefault: false,
    bullets: [
      '5 games: 1 combined negatives (all six scorers) + 4 festas with auction.',
      'Same legality/scoring as King PT (composed penalties); no early end on game 1.',
      'K♥ draw sets festa order; zero-sum preserved across the match.',
      'The match ends after 5 games. Every player with the highest score wins. No tie-break.'
    ],
    bulletsPt: [
      '5 jogos: 1 ronda com todos os negativos + 4 festas com leilão.',
      'Mesma legalidade/pontuação do King PT (penalizações compostas); sem fim antecipado no jogo 1.',
      'Viragem K♥ define ordem das festas; zero-sum preservado.',
      'A partida acaba ao fim de 5 jogos. Vencem todos os que tiverem a pontuação máxima. Não há desempate.'
    ]
  }
};

const PRESETS_BY_VARIANT: Record<GameVariant, RulesPresetId[]> = {
  sueca: ['sueca-pt-normal'],
  spades: ['spades-pt-normal', 'spades-pt-nil'],
  hearts: ['hearts-us-normal'],
  king: ['king-pt-normal', 'king-pt-synthetic']
};

export function getPreset(id: RulesPresetId): RulesPreset {
  return RULES_PRESETS[id];
}

export function getDefaultPresetId(variant: GameVariant): RulesPresetId {
  return PRESETS_BY_VARIANT[variant].find((pid) => RULES_PRESETS[pid].isDefault) ?? PRESETS_BY_VARIANT[variant][0];
}

export function getPresetsForVariant(variant: GameVariant): RulesPreset[] {
  return PRESETS_BY_VARIANT[variant].map((id) => RULES_PRESETS[id]);
}

/**
 * Resolve a product preset. Obsolete ids (e.g. deleted `king-simplified`) map to the
 * variant default — never reintroduced as selectable product modes.
 */
export function resolvePresetId(variant: GameVariant, presetId?: string): RulesPresetId {
  if (variant === 'king' && isObsoleteKingPresetId(presetId)) {
    return getDefaultPresetId(variant);
  }
  const allowed = PRESETS_BY_VARIANT[variant];
  if (presetId && allowed.includes(presetId as RulesPresetId)) {
    return presetId as RulesPresetId;
  }
  return getDefaultPresetId(variant);
}

export function isValidPresetId(value: string): value is RulesPresetId {
  return value in RULES_PRESETS;
}
