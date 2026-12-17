import React, { useEffect, useMemo, useRef, useState } from 'react';
import Phaser from 'phaser';
import {
  loadPhaserBackingDensity,
  savePhaserBackingDensity,
  type PlayerGraphicsQuality
} from '../../renderers/phaser/phaserBackingResolution';
import { F42A_EXPERIMENTAL_DEFAULTS, defaultGeometryRequest, resolveF42aGeometry } from './geometry';
import { F42A_SCENARIOS, scenarioById, type F42aScenario } from './scenarios';
import { F42aScene, type F42aSceneData } from './F42aScene';
import { getCardImagePath } from '../../constants/cardAssets';
import '../../styles/themes.css';
import './F42aPrototype.css';

const THEME_ID = 'el-dorado';
const LAST_TRICK = [
  { seat: 'Player 3', place: 'north', rank: 'King', suit: 'Hearts', winner: false },
  { seat: 'Player 2', place: 'west', rank: '7', suit: 'Hearts', winner: false },
  { seat: 'Player 4', place: 'east', rank: 'Queen', suit: 'Hearts', winner: false },
  { seat: 'Player 1', place: 'south', rank: 'Ace', suit: 'Hearts', winner: true }
] as const;

function readQuery(): { scenario: string; width: number; height: number; text: number; annotate: boolean } {
  const params = new URLSearchParams(window.location.search);
  const frame = params.get('frame');
  const [w, h] = frame ? frame.split('x').map(Number) : [360, 707];
  return {
    scenario: params.get('scenario') || 'S01',
    width: Number.isFinite(w) ? w : 360,
    height: Number.isFinite(h) ? h : 707,
    text: params.get('text') === '1.15' ? 1.15 : 1,
    annotate: params.get('annotate') === '1'
  };
}

export function F42aPrototype(): React.ReactElement {
  const initial = useMemo(readQuery, []);
  const [scenarioId, setScenarioId] = useState(initial.scenario);
  const [width, setWidth] = useState(initial.width);
  const [height, setHeight] = useState(initial.height);
  const [textScale, setTextScale] = useState(initial.text);
  const [margin, setMargin] = useState<number>(F42A_EXPERIMENTAL_DEFAULTS.margin);
  const [localH, setLocalH] = useState<number>(F42A_EXPERIMENTAL_DEFAULTS.localCardHeight);
  const [trickH, setTrickH] = useState<number>(F42A_EXPERIMENTAL_DEFAULTS.trickCardHeight);
  const [crossGap, setCrossGap] = useState<number>(F42A_EXPERIMENTAL_DEFAULTS.crossGap);
  const [opponentH, setOpponentH] = useState<number>(F42A_EXPERIMENTAL_DEFAULTS.opponentCardHeight);
  const [crossShift, setCrossShift] = useState<number>(F42A_EXPERIMENTAL_DEFAULTS.crossShift);
  const [opponentShift, setOpponentShift] = useState<number>(F42A_EXPERIMENTAL_DEFAULTS.opponentShift);
  const [density, setDensity] = useState<PlayerGraphicsQuality>(loadPhaserBackingDensity);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [paused, setPaused] = useState(false);
  const [panelOverride, setPanelOverride] = useState<'scenario' | 'closed' | 'last'>('scenario');
  const hostRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const scenario = scenarioById(scenarioId);

  useEffect(() => {
    setPaused(scenario.paused);
    setPanelOverride('scenario');
    setMenuOpen(false);
  }, [scenario.id, scenario.paused]);

  const geometry = useMemo(
    () =>
      resolveF42aGeometry(
        defaultGeometryRequest({
          frameWidth: width,
          frameHeight: height,
          textScale,
          margin,
          localCardHeight: localH,
          trickCardHeight: trickH,
          crossGap,
          opponentCardHeight: opponentH,
          crossShift,
          opponentShift,
          modality: scenario.modality,
          handCount: scenario.handCount
        })
      ),
    [width, height, textScale, margin, localH, trickH, crossGap, opponentH, crossShift, opponentShift, scenario]
  );

  const view = useMemo<F42aScenario>(
    () => ({
      ...scenario,
      panel:
        panelOverride === 'closed' ? 'none' : panelOverride === 'last' ? 'last-trick' : scenario.panel
    }),
    [scenario, panelOverride]
  );

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: host,
      width,
      height,
      backgroundColor: '#102018',
      banner: false,
      render: { preserveDrawingBuffer: true, antialias: true },
      audio: { noAudio: true },
      scale: { mode: Phaser.Scale.RESIZE, width, height },
      scene: [F42aScene]
    });
    gameRef.current = game;
    return () => {
      game.destroy(true);
      gameRef.current = null;
    };
  }, [width, height]);

  useEffect(() => {
    const game = gameRef.current;
    if (!game) return;
    const data: F42aSceneData = { geometry, scenario: view, themeId: THEME_ID, density };
    const publish = () => {
      const scene = game.scene.getScene('f42a') as F42aScene | null;
      if (!scene) return;
      game.registry.set('f42a', data);
      scene.show(data);
      (window as unknown as { __F42A_GEOMETRY__?: unknown }).__F42A_GEOMETRY__ = {
        cssPx: geometry,
        logicalPx: geometry,
        backing: {
          density,
          width: Math.round(width * density),
          height: Math.round(height * density)
        },
        scenario: view.id,
        warnings: geometry.warnings
      };
    };
    if (game.scene.getScene('f42a')) publish();
    else game.events.once(Phaser.Core.Events.READY, publish);
  }, [geometry, view, density, width, height]);

  const openLast = view.lastTrickEnabled && view.panel === 'last-trick';

  return (
    <div className="f42a-page" data-testid="f42a-page">
      <div
        className={`app-shell f42a-phone${initial.annotate ? ' f42a-annotate' : ''}`}
        data-theme={THEME_ID}
        data-testid="f42a-phone"
        style={{ width, height, fontSize: `${textScale * 16}px` }}
      >
        <header className="f42a-hud" style={{ height: geometry.zones.hud.height }} data-testid="f42a-hud">
          <div className="f42a-hud__boxes">
            <div className="f42a-hud__box">
              <span>{view.hud.leftLabel}</span>
              <strong>{view.hud.leftValue}</strong>
            </div>
            <button
              type="button"
              className="f42a-hud__box f42a-trick"
              disabled={!view.lastTrickEnabled}
              onClick={() => setPanelOverride(openLast ? 'closed' : 'last')}
            >
              <span>{openLast ? '↶ ' : ''}{view.hud.trickLabel}</span>
              <strong>{view.hud.trickValue}</strong>
            </button>
            <div className="f42a-hud__box">
              <span>{view.hud.rightLabel}</span>
              <strong>{view.hud.rightValue}</strong>
            </div>
          </div>
          <div className="f42a-hud__band" data-testid="f42a-band">
            <span>{view.hud.bandLeft}</span>
            <span>{view.hud.bandCenter}</span>
            <span>{view.hud.bandRight}</span>
          </div>
          {view.hud.extra ? <div className="f42a-hud__band">{view.hud.extra}</div> : null}
        </header>
        <div ref={hostRef} className="f42a-stage" style={{ inset: 0 }} data-testid="f42a-stage" />
        <div
          className={`f42a-local-name${view.active === 'south' ? ' is-active' : ''}`}
          style={{ top: geometry.zones.hand.y + geometry.zones.hand.height - geometry.namePx - 8, height: geometry.namePx }}
          data-testid="f42a-local-name"
        >
          <span>Player 1</span>
        </div>
        {view.panel !== 'none' ? (
          <section
            className="f42a-panel"
            style={{ top: geometry.felt.y, height: geometry.felt.height, left: geometry.felt.x, width: geometry.felt.width }}
            data-testid="f42a-panel"
          >
            <div className="f42a-panel__card">
              <PanelBody scenario={view} geometry={geometry} onClose={() => setPanelOverride('closed')} />
            </div>
          </section>
        ) : null}
        {initial.annotate ? <ZoneMarks geometry={geometry} /> : null}
        <footer className="f42a-controls" style={{ height: geometry.zones.controls.height }} data-testid="f42a-controls">
          <button type="button" className="f42a-pause" onClick={() => {
            const next = !paused;
            setPaused(next);
            const scene = gameRef.current?.scene.getScene('f42a') as F42aScene | null;
            scene?.setPaused(next);
          }}>
            {paused ? '▶ Retomar' : 'Ⅱ Pausa'}
          </button>
          <button type="button" className={`f42a-secondary${pinned ? ' is-on' : ''}`} onClick={() => setPinned((value) => !value)}>
            Pin
          </button>
          <button type="button" className={`f42a-secondary f42a-menu${menuOpen ? ' is-open' : ''}`} onClick={() => setMenuOpen((value) => !value)}>
            ☰
          </button>
          {menuOpen ? (
            <div className="f42a-menu-pop" data-testid="f42a-menu">
              <button type="button">Pausa automática</button>
              <button type="button">Regras do jogo</button>
              <button type="button">Definições</button>
              <button type="button">Sair da mesa</button>
            </div>
          ) : null}
        </footer>
      </div>
      <aside className="f42a-lab" data-testid="f42a-lab">
        <section>
          <h1>F4.2B — protótipo</h1>
          <p>Geometria comum, isolada do jogo. Tema El Dorado. Densidade {density}×.</p>
          <div className="f42a-scenarios">
            {F42A_SCENARIOS.map((item) => (
              <button key={item.id} type="button" className={item.id === scenarioId ? 'is-on' : ''} onClick={() => setScenarioId(item.id)}>
                {item.id} {item.title}
              </button>
            ))}
          </div>
        </section>
        <section>
          <FrameButton label="360 × 707" w={360} h={707} width={width} height={height} onPick={(w, h) => { setWidth(w); setHeight(h); }} />
          <FrameButton label="320 × 640" w={320} h={640} width={width} height={height} onPick={(w, h) => { setWidth(w); setHeight(h); }} />
          <FrameButton label="390 × 844" w={390} h={844} width={width} height={height} onPick={(w, h) => { setWidth(w); setHeight(h); }} />
          <FrameButton label="430 × 932" w={430} h={932} width={width} height={height} onPick={(w, h) => { setWidth(w); setHeight(h); }} />
          <label>Texto {textScale.toFixed(2)}
            <input type="range" min={1} max={1.15} step={0.15} value={textScale} onChange={(event) => setTextScale(Number(event.target.value))} />
          </label>
          <label>Carta local {localH}
            <input type="range" min={72} max={130} value={localH} onChange={(event) => setLocalH(Number(event.target.value))} />
          </label>
          <label>Carta da vaza {trickH}
            <input type="range" min={48} max={110} value={trickH} onChange={(event) => setTrickH(Number(event.target.value))} />
          </label>
          <label>Separação da cruz {crossGap}
            <input type="range" min={8} max={120} value={crossGap} onChange={(event) => setCrossGap(Number(event.target.value))} />
          </label>
          <label>Mão adversária {opponentH}
            <input type="range" min={24} max={64} value={opponentH} onChange={(event) => setOpponentH(Number(event.target.value))} />
          </label>
          <label>Margem {margin}
            <input type="range" min={4} max={24} value={margin} onChange={(event) => setMargin(Number(event.target.value))} />
          </label>
          <label>Cruz vertical {crossShift}
            <input type="range" min={-120} max={120} value={crossShift} onChange={(event) => setCrossShift(Number(event.target.value))} />
          </label>
          <label>Adversários laterais {opponentShift}
            <input type="range" min={-120} max={120} value={opponentShift} onChange={(event) => setOpponentShift(Number(event.target.value))} />
          </label>
          <button
            type="button"
            onClick={() => {
              setMargin(F42A_EXPERIMENTAL_DEFAULTS.margin);
              setLocalH(F42A_EXPERIMENTAL_DEFAULTS.localCardHeight);
              setTrickH(F42A_EXPERIMENTAL_DEFAULTS.trickCardHeight);
              setCrossGap(F42A_EXPERIMENTAL_DEFAULTS.crossGap);
              setOpponentH(F42A_EXPERIMENTAL_DEFAULTS.opponentCardHeight);
              setCrossShift(F42A_EXPERIMENTAL_DEFAULTS.crossShift);
              setOpponentShift(F42A_EXPERIMENTAL_DEFAULTS.opponentShift);
            }}
          >
            Repor valores experimentais
          </button>
          <div className="f42a-scenarios">
            <button type="button" className={density === 2 ? 'is-on' : ''} onClick={() => { savePhaserBackingDensity(2); setDensity(2); }}>Alta 2×</button>
            <button type="button" className={density === 3 ? 'is-on' : ''} onClick={() => { savePhaserBackingDensity(3); setDensity(3); }}>Máxima 3×</button>
          </div>
        </section>
        <pre className="f42a-readout" data-testid="f42a-readout">{formatReadout(width, height, density, geometry)}</pre>
      </aside>
    </div>
  );
}

function FrameButton({ label, w, h, width, height, onPick }: { label: string; w: number; h: number; width: number; height: number; onPick: (w: number, h: number) => void }): React.ReactElement {
  return (
    <button type="button" className={width === w && height === h ? 'is-on' : ''} onClick={() => onPick(w, h)}>
      {label}
    </button>
  );
}

function PanelBody({
  scenario,
  geometry,
  onClose
}: {
  scenario: F42aScenario;
  geometry: ReturnType<typeof resolveF42aGeometry>;
  onClose: () => void;
}): React.ReactElement {
  if (scenario.panel === 'last-trick') {
    const last = geometry.lastTrick;
    const stepX = last.cardWidth + last.gap;
    const stepY = last.cardHeight + last.gap;
    const place = {
      north: { left: stepX, top: 0 },
      west: { left: 0, top: stepY },
      east: { left: stepX * 2, top: stepY },
      south: { left: stepX, top: stepY * 2 }
    };
    return (
      <>
        <h2>Última vaza — 5</h2>
        <div
          className="f42a-last"
          style={{ width: last.cardWidth * 3 + last.gap * 2, height: last.cardHeight * 3 + last.gap * 2 + last.caption }}
          data-testid="f42a-last"
        >
          {LAST_TRICK.map((card) => (
            <figure
              key={card.seat}
              data-seat={card.seat}
              data-testid="f42a-last-card"
              className={card.winner ? 'is-winner' : ''}
              style={{ left: place[card.place].left, top: place[card.place].top, width: last.cardWidth }}
            >
              <img alt="" src={getCardImagePath(card.rank, card.suit, '', THEME_ID)} />
              <figcaption>{card.seat}</figcaption>
            </figure>
          ))}
        </div>
        <button type="button" className="f42a-panel__action" onClick={onClose}>Fechar</button>
      </>
    );
  }
  if (scenario.panel === 'hearts-pass') {
    return (
      <>
        <h2>Passar 3 cartas</h2>
        <p>Três cartas da mão estão levantadas. A mão continua visível.</p>
        <button type="button" className="f42a-panel__action">Passar</button>
      </>
    );
  }
  if (scenario.panel === 'spades-bid' || scenario.panel === 'spades-nil') {
    return (
      <>
        <h2>{scenario.panel === 'spades-nil' ? 'Nil' : 'Licitação'}</h2>
        <div className="f42a-bids">
          {Array.from({ length: 14 }, (_, value) => (
            <button key={value} type="button">{value}</button>
          ))}
        </div>
        <button type="button" className="f42a-panel__action">Confirmar</button>
      </>
    );
  }
  if (scenario.panel === 'blind-nil') {
    return (
      <>
        <h2>Blind Nil</h2>
        <p>A mão fica oculta. Os adversários podem ficar cobertos por este painel.</p>
        <button type="button" className="f42a-panel__action">Confirmar</button>
      </>
    );
  }
  if (scenario.panel === 'king-negative') {
    return (
      <>
        <h2>Não fazer vazas</h2>
        <p>Contrato negativo. A mão continua visível.</p>
        <button type="button" className="f42a-panel__action">Confirmar</button>
      </>
    );
  }
  return (
    <>
      <h2>Leilão</h2>
      <p>As ofertas contam vazas.</p>
      <div className="f42a-bids f42a-bids--offers">
        <button type="button">Passar</button>
        <button type="button">Positivas 4</button>
        <button type="button">Nulos 1</button>
      </div>
      <button type="button" className="f42a-panel__action">Licitar</button>
    </>
  );
}

function ZoneMarks({ geometry }: { geometry: ReturnType<typeof resolveF42aGeometry> }): React.ReactElement {
  const marks = [
    ['A HUD', geometry.zones.hud],
    ['B Mesa', geometry.zones.table],
    ['C Mão', geometry.zones.hand],
    ['D Controlos', geometry.zones.controls]
  ] as const;
  return (
    <>
      {marks.map(([label, rect]) => (
        <div key={label} className="f42a-zone" style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height }}>
          {label} {Math.round(rect.width)}×{Math.round(rect.height)}
        </div>
      ))}
    </>
  );
}

function formatReadout(width: number, height: number, density: number, geometry: ReturnType<typeof resolveF42aGeometry>): string {
  const a = geometry.applied;
  return [
    `Moldura CSS ${width}×${height}`,
    `Mundo lógico ${width}×${height}`,
    `Backing ${density}× ${Math.round(width * density)}×${Math.round(height * density)}`,
    `HUD ${geometry.zones.hud.height}px, ${geometry.hudRows} linhas`,
    `Mesa ${Math.round(geometry.felt.width)}×${Math.round(geometry.felt.height)} em (${geometry.felt.x}, ${geometry.felt.y})`,
    `Mão local ${a.localCardWidth}×${a.localCardHeight}`,
    `Vaza ${a.trickCardWidth}×${a.trickCardHeight}, intervalo ${a.crossGap}`,
    `Última vaza ${geometry.lastTrick.cardWidth}×${geometry.lastTrick.cardHeight}, intervalo ${geometry.lastTrick.gap}`,
    `Cruz vertical ${a.crossShift}, adversários laterais ${a.opponentShift}`,
    `Adversário ${a.opponentCardWidth}×${a.opponentCardHeight}`,
    `Passo da mão ${geometry.handStep}, faixa visível ${geometry.visibleStrip}`,
    `Levantamento ${geometry.liftPx}, avatar reservado ${geometry.avatarSlot.width}×${geometry.avatarSlot.height}`,
    geometry.warnings.length ? `Avisos: ${geometry.warnings.join(', ')}` : 'Avisos: nenhum'
  ].join('\n');
}
