# SUECÂO — Sueca e variantes (React + Android)

**Branch activa:** `release/01-solo` · **Estado:** [docs/STATUS.md](docs/STATUS.md) · **Índice:** [docs/INDEX.md](docs/INDEX.md) · **Regras dos agentes:** [AGENTS.md](AGENTS.md)

## O que é

Quatro jogos solo na mesma app: **Sueca**, **Hearts**, **Spades** e **King**. React, TypeScript, Phaser e Capacitor. IA local. Destino da Release 01: Google Play. PT e EN. Gratuito, sem anúncios e sem contas.

A entrada multiplayer fica visível e indisponível, com a indicação «Brevemente». Não há autenticação nem ligações multiplayer nesta release.

## Prioridades agora

1. **Release 01 solo** — roadmap activo em [docs/plan/RELEASE_01_ROADMAP.md](docs/plan/RELEASE_01_ROADMAP.md). F0.4 está fechada. F0.5 ainda não começou.
2. **IA local** — o serviço `sueca-ai` existe e não é dependência desta release.
3. **Adiado:** backend multiplayer (P5), deploy web, monetização (P6) e investigação de «Session is full».

Os prompts P0–P8 e os roadmaps anteriores são referência histórica: [docs/plan/prompts/implementation-prompts.md](docs/plan/prompts/implementation-prompts.md).

## Documentação (núcleo)

| Doc | Para quê |
|-----|----------|
| [docs/STATUS.md](docs/STATUS.md) | Estado actual |
| [docs/plan/RELEASE_01_ROADMAP.md](docs/plan/RELEASE_01_ROADMAP.md) | Roadmap activo |
| [docs/product/PRODUCT_VISION.md](docs/product/PRODUCT_VISION.md) | Visão |
| [docs/product/RELEASE_01_SCOPE.md](docs/product/RELEASE_01_SCOPE.md) | Âmbito |
| [docs/product/DEVELOPMENT_RULES.md](docs/product/DEVELOPMENT_RULES.md) | Regras de desenvolvimento |
| [AGENTS.md](AGENTS.md) | Regras dos agentes |

Histórico: [docs/_archives/](docs/_archives/) e [docs/plan/ROADMAP_TO_RELEASE.md](docs/plan/ROADMAP_TO_RELEASE.md).

## Dev rápido

```bash
cd frontend
npm ci
npm start          # http://localhost:3000
npm test -- --watchAll=false
```

**Android:**

```bash
cd frontend
npx cap add android    # primeira vez
npm run release:android
npm run cap:open:android
```

Ver [docs/ANDROID_SIGNING.md](docs/ANDROID_SIGNING.md).

## Deploy web

Não é prioridade da Release 01. Os guias antigos continuam em [docs/DEPLOY.md](docs/DEPLOY.md) e [docs/DEPLOY_RENDER.md](docs/DEPLOY_RENDER.md).

- **Registo anterior:** [frontend-mu-five-18.vercel.app](https://frontend-mu-five-18.vercel.app) — Vercel Root Directory = `frontend`

```bash
cd ~/projects/sueca
vercel --prod    # ou migrar para Render Static Site
```

## Estrutura

```
sueca/
├── README.md           # Este hub
├── docs/               # Documentação activa + _archives/
├── frontend/           # CRA + Capacitor
├── backend/            # API multiplayer, preservada e fora da Release 01
├── tools/              # map-card-pack.mjs, placeholders
└── sueca-ai/           # Serviço Python existente, não obrigatório
```

## Regras Sueca (resumo)

4 jogadores · 40 cartas · 61/120 pontos · trunfo · equipas. Detalhe: [docs/rules/sueca.md](docs/rules/sueca.md).

## Branding

**Suecão** is the product. **OXS — Oeiras Xtreme Software** is the parent / personal brand of Francisco Bexiga.

## License

This project is released under the **OXS Non-Commercial Source License v1.0**.

**Source Available — Non-Commercial Use Only.**

Source code is available for personal, educational, research, evaluation and other non-commercial use subject to the terms of the licence.

Commercial use, commercial redistribution, SaaS use, incorporation into commercial products, or substantial use in business operations requires prior written permission from the copyright holder.

Copyright © 2026 Francisco Bexiga
Suecão by OXS — Oeiras Xtreme Software

See [LICENSE](LICENSE) for the full terms, [NOTICE](NOTICE) for attribution and third-party notices, and [TRADEMARKS.md](TRADEMARKS.md) for brand usage policy.
