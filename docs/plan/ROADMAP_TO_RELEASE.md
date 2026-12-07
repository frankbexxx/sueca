# SUECÃO — ROADMAP TO RELEASE

**Referência histórica desde 2026-12-07.** O roadmap activo da Release 01 é [RELEASE_01_ROADMAP.md](RELEASE_01_ROADMAP.md). O texto abaixo conserva o acompanhamento de 2026-09-24, incluindo a frase em que este ficheiro se declarava canónico.

**Canonical release-tracking document.**
Supersedes `ROADMAP_REBASE_SEPTEMBER_2026.md` for **delivery tracking** (that file remains historical).

**Cross-checked against:** code on `v2-main`, Theme Architecture Stage 14, King Synthetic product docs, Android/web env, prior delivery-gap audit.
**Rule:** code/runtime wins over stale docs (`STATUS.md`, `PRODUCT_ESSENTIALS.md`, parts of the September rebase).

### Printable snapshot

| Role | Path |
|------|------|
| **Canonical live roadmap** | this file (`ROADMAP_TO_RELEASE.md`) |
| **Current printable snapshot** | [`roadmap-snapshots/ROADMAP_SUECAO_VERSAO_1.pdf`](./roadmap-snapshots/ROADMAP_SUECAO_VERSAO_1.pdf) |
| Previous (historical) | [`roadmap-snapshots/ROADMAP_SUECAO_VERSAO_0.pdf`](./roadmap-snapshots/ROADMAP_SUECAO_VERSAO_0.pdf) |

Snapshot index/rules: [`roadmap-snapshots/README.md`](./roadmap-snapshots/README.md).

---

## Estado geral

| Field | Value |
|-------|--------|
| Branch | `v2-main` |
| Commit | `f84201a` (`feat: promote king synthetic to product mode`) |
| Release target | First public release — solo-first product (web + Android) |
| Consolidation date | 2026-09-24 |

**Overall:** Solo engines and Theme Architecture are strong. Release is **yellow** until legal/ship gate and product decisions close.

---

## Regras de prioridade

| Priority | Meaning |
|----------|---------|
| **P0** | Blocks first public release |
| **P1** | Should finish before delivery |
| **P2** | Desirable polish; may defer |
| **FUTURE** | Explicit post-release / extra scope |

**Item workflow states:** `TODO` · `READY FOR DESIGN` · `READY FOR IMPLEMENTATION` · `IN PROGRESS` · `BLOCKED` · `READY FOR TEST` · `DONE` · `DEFERRED` · `SUPERSEDED`

---

## CURRENT RELEASE BLOCKERS

1. **Casino deck commercial licence** — **SUPERSEDED (REL-DECK-01)**: Casino removed; shipping library at **10 fronts / 25 backs** (Batch 4 optional expansion).
2. **Repo legal baseline** — **PARTIAL (REL-LEGAL-01C + 01D1 + 01D2)**: root `LICENSE` · `NOTICE` · `TRADEMARKS.md` · README · Play v1 posture frozen · **Privacy Policy + Terms of Use drafted** (`docs/legal/PRIVACY_POLICY.md`, `TERMS_OF_USE.md`, `/legal/*.html`). Still open: Play Data Safety submission, music formal clearance, in-app OXS branding (`REL-OXS-01`).
3. **Credits / attribution (REL-LEGAL-01B)** — **DONE**: runtime Credits + NOTICE match shipping decks/SFX/music families; Hazmat/DOBO/Casino pack removed from UI. Data Safety remains open under REL-LEGAL-01D3.
4. **Multiplayer production posture** — **DONE (REL-MP-01 Option C)**: public v1 soft-hides Online; Web prod + Android `VITE_MULTIPLAYER_ENABLED=false`; code retained.
5. **Play Store gate** — listing, Data Safety, legal URLs, screenshots incomplete.
6. **QA release gate** — `docs/RELEASE_CHECK.md` major items still unchecked (4 games + King Sintético + Android + web).
7. **Durable local data safety (`REL-DATA-01`)** — **DONE**. **`REL-DATA-02` real match history — DONE** (OPPO `install -r` smoke PASS).
8. **Music store clearance** — historical Pixabay/PeriTune/StockTune notes exist; formal counsel clearance for store redistribution still open (do not treat NOTICE as clearance).

---

## RECENTLY CLOSED

Do **not** reopen without new evidence:

| Item | Notes |
|------|--------|
| Theme Architecture Foundation | Stages 0–9 + 11–14; Stage 14 **PASS** |
| GLOBAL-UI-02 | In-game top bar implemented — device smoke optional |
| GLOBAL-UI-03 | Active player cue implemented — device smoke optional |
| GLOBAL-CARDS-01 | Hand fan layout implemented — device smoke optional |
| King Density | Auction history / Ver tabela / hide unavailable actions |
| King legality hardening | Canonical PT legality |
| King Synthetic combined round | All negatives in one 13-trick round |
| King Synthetic **product** promotion | Preset `king-pt-synthetic` @ `f84201a` |
| **UX-FESTA-01** Festa responsive sheets | Viewport blocker fixed; Phaser integration polished — sheet density syncs table clearance (compact/standard/tall) |
| **UX-FESTA-02** Auction defaults + compact bid control | **DONE** — Positivas=3 / Nulos=1 defaults, compact − value +, legal floor respected |
| **UX-ROUND-01** Synthetic negatives end cue | **DONE** — restrained «Negativos sintéticos concluídos» (~1s) before score sheet |
| **UX-KING-SYN-CARDS** Synthetic special-card miniatures | **DONE** — reuse King normal HUD mosaics via `shouldShowKingPenaltyCards` synthetic gate |
| **UX-KING-CARD-PREVIEW-01** HUD mini press-to-enlarge | **DONE** — press-and-hold preview on penalty mosaics (King normal + Sintético) |
| **UX-SEAT-LABELS-02** Side seat label clipping | **DONE** — inward side anchors + panel clamp inside canvas |
| **UX-KING-01** Remove King Simplificado | Live product presets: `king-pt-normal` + `king-pt-synthetic` only |
| **UX-KING-02** King / Sintético select contrast | Native `<option>` readable on Firefox / Chromium / WebView |
| **UX-SEAT-01** Canonical player orientation | Phaser / DOM / KOH share S→W→N→E relative to local player |
| **UX-CARDS-01** Opponent hand readability | **DONE** — natural overlap + depth occlusion (Spades / Sueca / Hearts approved) |

**AI core (Sueca / Spades / Hearts / King):** DONE for solo finishability — polish only below.

**Normal King:** DONE. **King Sintético:** PRODUCT MODE DONE — do not reopen rules/scoring.

---

## OPEN PRODUCT DECISIONS

- [ ] **v1 Solo vs Multiplayer** (see Multiplayer block)
- [ ] **Personalisation UX / Stage 10** enters v1? (architecture DONE; UX incomplete — **PRODUCT DECISION PENDING**)
- [x] Difficulty on Home vs Setup only → **closed:** Setup only (`REL-DIFF-01` DONE)
- [x] Player names global vs per-setup; bot naming → **closed:** P1 global · P2–P4 per game (`REL-PLAYERS-01` DONE)
- [ ] Stats / continue / history keyed by `rulesPresetId` (King vs Sintético, Spades modes) → tracked under `REL-DATA-02`
- [x] King / King Sintético selector UX on Landing/Home → **closed:** Home King mode sheet (`REL-HOME-01` DONE)
- [ ] Spades variant selector UX (nil vs future COSPE/CPOES naming)
- [ ] COSPE / CPOES in v1 or Future
- [ ] OXS branding mandatory before first release
- [ ] Android portrait lock
- [x] Optional Google account posture (`REL-AUTH-01` DONE) — guest play remains mandatory; login never required · cloud backup → `REL-SYNC-01`

---

## MULTIPLAYER — V1 POSTURE (REL-MP-01)

| Decision | **OPTION C — SOFT HIDE** |
|----------|---------------------------|
| Public v1 | `VITE_MULTIPLAYER_ENABLED=false` (Web production + Android) |
| Navigation | Mais → **Online hidden** when flag is false |
| Code | Multiplayer / Firebase client **retained** for future / internal (`VITE_MULTIPLAYER_ENABLED=true` in `.env.development` / `.env.test`) |
| Full MP | Tracked as `REL-MP-FULL-01` (reconnect, rules harden, multi-device, etc.) |

**Do not reopen Option B for public v1** without a new product decision.

Current facts:

- Android: MP **off** (`.env.android`)
- Web production: MP **off** (`.env.production`) — soft-hide
- Online entry lives under **Mais** (not BottomNav); gated by `MULTIPLAYER_ENABLED`
- Firebase client exists (lazy); Node `backend/` / Python realtime unused by shipping FE MP path

---

## PERSONALISATION vs THEME ARCHITECTURE

| Layer | Status |
|-------|--------|
| **Theme Architecture** (tokens, 30 themes, custom parity, shell/landing theming) | **DONE** |
| **Personalisation UX / Stage 10** (Temas · Mão e Cartas · Música e Som hub) | **DONE** (REL-PERS-01); deck curation remains under REL-DECK; remote music/CDN under REL-AUDIO |

PDF marked the personalisation hub as `FUTURE*`. That is **not definitive**. If product wants the full redesign in v1, promote `REL-PERS-01` to **P1**. Until decided: keep as **DEFERRED / decision pending**, not as architecture debt.

---

## OXS integration

**Reference (do not copy in this task):**

- `E:\APPSHOPLIST\shopping_list` — `LICENSE`, `NOTICE`, `TRADEMARKS.md`, brand guide
- `E:\OXS_brand_review` — logo/mark inventory (2023 + 2026)

**Suecão gaps (REL-OXS-01):** OXS mark/logo import · `Suecão by OXS` in About/UI · favicon · app icon alignment · brand guide. Legal baseline (LICENSE/NOTICE/TRADEMARKS/README) handled under REL-LEGAL-01C.

In-app OXS was previously **removed** (Landing/Credits). Re-adoption is product work (`REL-OXS-01`).

---

## TABELA PRINCIPAL

| ID | Área | Estado | Falta fazer | Prioridade | Decisão produto | Estado |
|----|------|--------|-------------|------------|-----------------|--------|
| REL-LEGAL-01 | Legal / licences | IN PROGRESS | **01B–01D1 DONE · 01D2 Privacy+Terms DRAFTED** (canonical `docs/legal/*` · `/legal/privacy.html` · `/legal/terms.html` · contact `frankbex.dev@gmail.com`). Still open: Play Data Safety submission (01D3) · music rights clearance · REL-OXS-01 UI/assets | P0 | YES (Play v1 posture + policies) | IN PROGRESS |
| REL-DECK-01 | Deck / Card Back | DONE (library) | **Batches 1–3 DONE.** **Batch 4 (REL-DECK-02B) DONE uncommitted:** +openclipart-bordered +minicards +6 OCAL backs (Back01/02 blue+red pair + 4 other motifs) → **10 fronts / 25 backs**. Skipped: Bellot/Knoll/Noto/ornamental; other red twins | P1 | YES | DONE |
| REL-MP-01 | Multiplayer posture | DONE | **Option C soft-hide for public v1**: prod Web + Android `VITE_MULTIPLAYER_ENABLED=false`; Mais → Online hidden; MP code retained; full MP → `REL-MP-FULL-01` | P0 | YES | DONE |
| REL-PLAY-01 | Play Store | TODO | Listing, Data Safety, policies, screenshots, legal URLs | P0 | NO | TODO |
| REL-QA-01 | QA release gate | TODO | Close `RELEASE_CHECK`: 4 games + King Sintético + Android + web + save/resume + audio/themes | P0 | NO | TODO |
| REL-DATA-01 | Durable local data safety | DONE | Versioned envelopes · backup-before-migrate · quarantine/recovery · migration idempotence · King played=160 fixture · corruption + quarantine/backup write-failure protection · full tests/build · OPPO `adb install -r` update PASS (prefs/stats/sessions preserved). Closed on device validation | P0 | NO | DONE |
| REL-DATA-02 | Real match history | DONE | Real per-match durable history (`sueca-match-history-v1`) · migrate ≤3 legacy finished summaries (no fabricated rows from aggregate stats) · retention `MAX_MATCH_HISTORY=2000` · product-history ≠ replay · played=160 → next real match = 161 + exactly 1 history record · corrupt-envelope quarantine · duplicate protection · export helper · OPPO `adb install -r` smoke PASS (stats+1 · history+1 · History UI · reopen idempotent). Closed on device validation | P0 | YES (retention UX) | DONE |
| REL-HOME-01 | Landing / Home | DONE | Production Home approved: Continue strip · Jogar 2×2 Material Classic · King mode sheet · 4-tab nav (Home · Actividade · Personalizar · Mais); legacy remapped via hubs. Setup redesign closed. Remaining product UX: `REL-PERS-01` | P1 | YES | DONE |
| REL-PLAYERS-01 | Player names | DONE | P1 global profile identity · P2–P4 per-game bots (editable, always `IA`) · migration from `sueca-player-names` · Setup + Profile share P1. Closed: focused tests + OPPO Reno13 Setup smoke PASS (`010882f`) | P1 | YES | DONE |
| REL-DIFF-01 | Difficulty UX | DONE | Per-game Easy/Medium/Hard segmented control in Setup · migration from `sueca-ai-difficulty` · Home has no difficulty. Closed: focused tests + OPPO Reno13 Setup smoke PASS (`010882f`) | P1 | YES | DONE |
| REL-KING-01 | King Sintético / Festa smoke | DONE | Full Synthetic smoke + follow-ups closed on OPPO: live Festa HUD · auction ceilings · final sheet until Concluir. Later debt: `AI-KING-FESTA-PLAY-01` (Festa positive card-play strategy review) | P1 | NO | DONE |
| REL-HIST-01 | History / Stats / Persistence | SUPERSEDED | Career history + preset-keyed records absorbed by `REL-DATA-02`. Do not implement separately. | P1 | — | SUPERSEDED |
| REL-REPLAY-01 | Diagnostic match logs / replay foundation | DONE | LEVEL 1 reconstructable diagnostic logs · IndexedDB + LS fallback · newest 50 · King auction/Festa/AI decisions · Hearts PASS · Spades BID · JSON export + anonymise · real OPPO export/share smoke · deterministic LEVEL 2 explicitly NOT implemented. Closed on device validation | P1 | NO | DONE |
| REL-AUTH-01 | Optional account / Google sign-in | DONE | AUTH-01A–F closed. Login optional · LocalGuest · Google proof only · Suecão Account + session · Conta UI · logout · soft-delete Policy B · Web GIS + Android Capgo · secure Android refresh · Web refresh temporary localStorage (XSS caveat). See `AUTH_RELEASE_BASELINE_01F.md` | P1 | YES | DONE |
| REL-SYNC-01 | Cloud backup and sync | IN PROGRESS | **SYNC-01A/01B/01C/01D DONE**. **SYNC-01E MINIMALLY VALIDATED** (Case A OPPO + force-stop/reopen) · multi-device / full A–E device matrix **NOT** done · Auth/Sync parked. See `SYNC_V1_CONTRACT.md` | P1 | YES | IN PROGRESS |
| REL-OXS-01 | OXS branding | TODO | Import OXS brand assets; Suecão by OXS in About/UI; favicon/app-icon alignment; links — legal baseline already under REL-LEGAL-01C | P1 | YES | TODO |
| REL-ANDROID-01 | Android | TODO | Portrait policy; validate release/signing; legal URLs; Capacitor project strategy (gitignored tree) | P1 | YES (portrait) | TODO |
| REL-WEB-01 | Web / Vercel | TODO | Coherent MP flag; favicon/meta; production smoke; remote music on web? | P1 | NO (music optional) | TODO |
| REL-DOCS-01 | Docs / cleanup | TODO | Refresh STATUS / Essentials / README; hide incomplete UX; stale copy | P1 | NO | TODO |
| REL-PERS-01 | Themes / Personalisation UX | DONE | **Temas DONE** · **Mão e Cartas DONE** · **Música e Som DONE** (discrete music/SFX volumes · master mute preserves prefs). Idioma → Mais/Definições gerais; auto-pause → Mão e Cartas. Architecture already DONE. Mesa SFX wire tracked under REL-AUDIO | P2 or P1* | YES | DONE |
| REL-AUDIO-01 | Music / SFX | IN PROGRESS | Personalização volumes DONE. Mesa SFX catalog wired (`card-play`×3 · `error` · `ui-click` + existing table cues). Remaining: web prod remote optional; offline/fallback validation; CDN domain; audible device smoke. **Sons polish (profiles/EQ) not in scope** | P2 | NO | IN PROGRESS |
| REL-AI-01 | AI polish | TODO | Spades nil-aware play; King auction difficulty; Sueca signals/docs; Hearts optional | P2 | YES (nil marketing) | TODO |
| REL-A11Y-01 | Accessibility | TODO | Minimal audit: contrast, focus, labels, touch, keyboard where applicable | P2 | NO | TODO |
| REL-SPADES-01 | Spades COSPE / CPOES | DEFERRED | Spec rules, presets, UI, AI, stats, persistence | FUTURE | YES | DEFERRED |
| REL-MP-FULL-01 | Multiplayer complete | DEFERRED | Lobby/invite/reconnect/sync/authoritative — if not in v1 | FUTURE | Tied to REL-MP-01 | DEFERRED |
| REL-CAP7-01 | Cap 7 / extras | DEFERRED | Capacitor 7, R2 custom domain, monetisation, other extras | FUTURE | NO | DEFERRED |

\*If Personalisation redesign is required for first delivery, promote `REL-PERS-01` to **P1**.

**Already DONE (not reopened as work rows):** Theme Architecture · GLOBAL-UI-02/03 · GLOBAL-CARDS-01 · King Density · King legality · King Synthetic product · Core Game AI · Normal King · Phaser default · Casino runtime deck pipeline · Music hybrid v1 (Android).

---

## PHASE A — LEGAL & SHIP GATE

| ID | Summary | Priority |
|----|---------|----------|
| REL-LEGAL-01 | LICENSE/NOTICE/TRADEMARKS · Play v1 posture · **Privacy/Terms (01D2)** · music clearance · Data Safety submit (01D3) | P0 |
| REL-DECK-01 | Deck library Batches 1–4 · **10 fronts / 25 backs** (Batch 4 optional expansion) | P1 · **DONE (assets)** |
| REL-MP-01 | Solo vs MP decision + env/UI consistency | P0 · **DONE (soft-hide)** |
| REL-PLAY-01 | Play Store listing / Data Safety | P0 |
| REL-QA-01 | RELEASE_CHECK gate | P0 |
| REL-DATA-01 | Durable local data safety (schemas · parse recovery · migration backups) | P0 · DONE |
| REL-DATA-02 | Real match history | P0 · DONE |

**Exit criteria:** legal pack shippable; MP posture explicit; Play policies path clear; smoke checklist green for declared v1 scope; durable local data safety in place before cloud/history expansion.

---

## DATA / AUTH / SYNC / REPLAY

**Product sequence (current):**

1. `REL-DATA-01` — harden local durable storage — **DONE**
2. `REL-DATA-02` — real match history — **DONE**
3. `REL-REPLAY-01` — diagnostic logs — **DONE**
4. `REL-AUTH-01` — optional Google / Suecão account — **DONE** (AUTH-01A–F)
5. `REL-SYNC-01` — cloud backup after AUTH — **IN PROGRESS** (`SYNC-01A`/`01B`/`01C`/`01D` DONE · `SYNC-01E` minimally validated · multi-device deferred)
6. Personalisation redesign (`REL-PERS-01`) resumes afterwards unless priorities change

**Dependency order:**

```
REL-DATA-01
  → REL-DATA-02 → REL-SYNC-01
  → REL-REPLAY-01 (DONE; parallel path closed)
REL-AUTH-01 (DONE) → REL-SYNC-01 (IN PROGRESS · SYNC-01A/01B/01C/01D DONE · SYNC-01E minimally validated · multi-device deferred · Auth/Sync parked)
```

| ID | Summary | Priority | Status |
|----|---------|----------|--------|
| REL-DATA-01 | Durable local data safety | P0 | DONE |
| REL-DATA-02 | Real match history | P0 | DONE |
| REL-REPLAY-01 | Diagnostic match logs / replay foundation | P1 | DONE |
| REL-AUTH-01 | Optional Google / Suecão account | P1 | DONE |
| REL-SYNC-01 | Cloud backup and sync | P1 | IN PROGRESS (SYNC-01A–01D DONE · SYNC-01E minimally validated · multi-device deferred) |

### Persistence audit findings (2026-09-26)

Do **not** overstate the tester “~160 King games lost” report as proven app wipe-on-update.

| Finding | Note |
|---------|------|
| Storage surface | Almost all durable user data is WebView **localStorage**; no cloud history backup today |
| Career counters | `sueca-local-stats` is the main long-term career store (**now versioned envelope under `REL-DATA-01`**) |
| Finished list | `sueca-finished-games-v1` retains only **3** summaries (`MAX_FINISHED`) for recent UI — career archive is now `sueca-match-history-v1` (`REL-DATA-02`) |
| ~160 matches | App never stored ~160 individual King match records; a high King count is only plausible as **stats** (`byVariant.king.played`) |
| Parse failure | Corrupt JSON is **quarantined** (raw preserved); runtime uses safe fallback without overwriting unquarantined originals |
| Update wipe | No evidence of intentional stats wipe on normal `install -r` / same-package update |
| Clear data | Uninstall / Android “Clear storage” / site-data clear **does** remove local data |
| Replay | Production shuffle uses `Math.random()`; deterministic replay capability is incomplete |

**`REL-DATA-01` evidence:** durable envelopes · backup registry `sueca-durable-backup-v1` · quarantine ledger `sueca-durable-quarantine-v1` · King `played=160` migration fixture · write-failure safety · focused + full frontend tests · **OPPO `adb install -r` PASS** — **DONE**.

**`REL-DATA-02` evidence:** `sueca-match-history-v1` real per-match records · migrate ≤3 legacy finished summaries (provenance `finished-games-v1`) · **never** fabricate history from aggregate stats · retention `MAX_MATCH_HISTORY=2000` (newest kept) · product history ≠ replay · `played=160` → next King = `161` + exactly 1 history row · corrupt-envelope quarantine survives subsequent writes · export helper · History UI recent slice · focused + full frontend tests · **OPPO Reno13 `adb install -r` PASS** (prefs/sessions preserved · one completion → stats+1 + history+1 · History UI · nav/reopen no duplicate) — **DONE**.

### Data safety rules (release)

1. Never delete old/unknown durable data before successful migration.
2. Backup raw payload before destructive migration.
3. Durable schemas must have explicit `schemaVersion`.
4. Parse failure must preserve recoverable raw data.
5. Career history must have explicit retention policy.
6. No silent reset-to-zero for recoverable user data.
7. Migration tests must cover old/corrupt representative fixtures.
8. User history and technical replay logs are **separate** concepts.

### Auth / sync product notes (approved architecture)

**Status:** `REL-AUTH-01` → **DONE**. `REL-SYNC-01` → **IN PROGRESS** (`SYNC-01A`/`01B`/`01C`/`01D` DONE · `SYNC-01E` **MINIMALLY VALIDATED** on OPPO Case A + force-stop/reopen · multi-device / broader A–E device matrix **NOT** completed · Auth/Sync work **parked**). Contract: `docs/plan/SYNC_V1_CONTRACT.md`. Auth baseline: `docs/plan/AUTH_RELEASE_BASELINE_01F.md`.

**Android local Account API (dev):** default 1-device path is `adb reverse tcp:8787 tcp:8787` + `http://127.0.0.1:8787` via `npm run android:dev:prepare`. LAN IP + firewall remains optional for multi-device / staging only (`cap:sync:android:lan`).

#### Product decisions

- Login is **optional**; full guest/local play remains available without account.
- Durable **`localGuestId`** is independent of P1 display name (`sueca-setup-prefs-v1`).
- Google is **identity proof only**; Suecão owns **Account + session**.
- Game data (history / stats / prefs) remains **local during AUTH** — **no** upload in AUTH.
- `REL-SYNC-01` owns upload / merge / conflict resolution.
- MP guest JWT (`POST /auth/guest` + WS) remains **separate** from Account auth — do **not** merge semantics.

#### Identity layers (must stay distinct)

```
LocalGuest · Suecão Account · ExternalIdentity(provider + subject) · Gameplay player slot
```

Email is **not** the identity primary key. Unique key: `(provider, provider_subject)`.

#### Backend decision

- Persistent Postgres Account / ExternalIdentity / refresh-session state under `/auth/*`.
- MP guest JWT/WS semantics unchanged and isolated.

#### Session decision (as shipped)

| Token | Rule |
|-------|------|
| Access | Short-lived Suecão JWT; **memory-first**; `token_version` checked |
| Refresh (Android) | **Android Keystore** (`@aparajita/capacitor-secure-storage`). Not Preferences / localStorage |
| Refresh (Web) | **Temporary localStorage** `sueca-auth-refresh-v1` — **XSS caveat**; httpOnly cookie is future (topology-dependent). Access stays memory-first |
| Google ID token | Validate only; **never** persist |
| Refresh DB | Opaque raw · SHA-256 hash only · rotate · replay reject · revoke on logout + soft-delete |

#### Guest → Google rule

```
LocalGuest → user chooses Google → backend validates Google
  → find/create Account → link ExternalIdentity → Suecão session
  → set local linkedAccountId → KEEP all game/history/stats data local
```

- No automatic data merge/upload in AUTH-01.
- Existing Google Account + unrelated rich local data: **preserve local data**, **flag conflict**, defer to `REL-SYNC-01`.
- **Never** auto-delete or destructive-merge guest data.

#### Sub-phases

| Phase | Scope |
|-------|--------|
| **AUTH-01A** | Durable `localGuestId` (DATA-01 envelope) · auth-state facade · signed-out/guest · **no network** — **DONE** |
| **AUTH-01B** | Account backend + Postgres · ExternalIdentity · refresh/session · Google ID-token verify · Suecão token issuance · `/me` · logout/revocation — **DONE** |
| **AUTH-01C** | Web Google Identity Services · backend verify · guest→account link · session restore/logout — **DONE** |
| **AUTH-01D** | Android native Google / Credential Manager · nonce · Android OAuth client · **secure** refresh-token storage · reopen/restore — **DONE** |
| **AUTH-01E** | Mais → Conta UI — Guest / Signed-in · Terminar sessão · Apagar conta (keep-local default + optional local wipe) · pending_delete Policy B — **DONE** |
| **AUTH-01F** | Final auth release validation · architecture/security/release-config audit · docs · automated + device gates — **DONE** |

**AUTH-01A evidence (DONE):** durable key `sueca-local-guest-v1` · DATA-01 envelope · UUID via `crypto.randomUUID` (+ fallback) · no PII · independent of P1 · `linkedAccountId` helpers without inventing accounts · auth-state facade guest-only · no network · existing DATA stores untouched · focused + full suite/tsc/build PASS · OPPO `adb install -r` smoke PASS (stable guest across reload + force-stop/reopen; stats/history preserved; no Conta UI).

**AUTH-01B evidence (DONE):** real local Postgres (`db:up` :5433) · migration `001_auth_accounts.sql` idempotent via `schema_migrations` · tables `accounts` / `external_identities` / `refresh_tokens` with PK + `UNIQUE(provider,provider_subject)` + FKs · Suecão access JWT + opaque refresh hash + rotate/revoke · concurrent first-login → 1 Account · `/me` · soft-delete scaffolding · MP guest JWT/WS isolated · secret/log review PASS · backend auth+MP tests PASS · real-DB smoke PASS.

**AUTH-01C evidence (DONE):** GIS Web ID-token via official `renderButton` (no FedCM / One Tap `prompt()`) · `VITE_GOOGLE_WEB_CLIENT_ID` / `VITE_AUTH_API_BASE_URL` · backend `.env` load for Google audiences · raw Web nonce (Android nonce helper kept separate; Capgo Credential Manager also embeds raw) · Account API client · access memory-first · refresh temporary `sueca-auth-refresh-v1` localStorage (XSS trade-off; httpOnly cookie later) · Google ID token never persisted · Mais → Conta · linkedAccountId on sign-in · logout keeps LocalGuest + DATA + linkedAccountId metadata · session restore via refresh+/me · Mais version/build footer (`-dirty` when worktree dirty) · MP client untouched · automated tests with mocked GIS · **real Google Web smoke PASS** (chooser → Conta ligada · Account+ExternalIdentity+refresh hash · no duplicate provider/sub · DB stores token_hash only).

**AUTH-01C** closed on real Web Google validation (OPPO not required for this phase).

**AUTH-01D** → **DONE** (OPPO Reno13 real-device smoke PASS). Evidence: Capgo Credential Manager native chooser (no Web GIS / no origin_mismatch) · Android OAuth client + Web serverClientId · secure Keystore refresh · force-stop reopen restore · logout/relogin same Account · localGuestId + DATA preserved · ExternalIdentity unique · **cleartext/mixed-content is debug/LAN opt-in only** (`src/debug` cleartext overlay + `SUECAO_ANDROID_ALLOW_MIXED_CONTENT` for sync; release defaults deny global cleartext / mixed content).

**AUTH-01E** → **DONE** (OPPO Reno13 real-device smoke PASS · `adb install -r`). Conta Guest/Auth · logout keeps linkedAccountId + DATA · soft-delete keep-local default · `linkedAccountId` cleared after delete · localGuestId/stats/history/sessions/prefs identical · Account `pending_delete` + token_version++ + refresh revoked · **Policy B** same-Google re-login rejected with user-visible error · no duplicate Account/ExternalIdentity · wipe option shown (`Também apagar dados locais`) but **not executed** on device (automated tests gate wipe).

**AUTH-01F** → **DONE**. Final architecture/security/release-config audit · Policy B lifecycle documented · Web refresh XSS limitation explicit · automated suites green · OPPO non-destructive final gate · Web external-browser Guest Conta + GIS. **Active-login matrix not repeated with a second Google identity** — intentional accepted decision: login/restore/logout evidence carried from AUTH-01C/D/E; 01F focused on install/Guest/chooser/Policy B reject/DATA/release-config/regressions (see `AUTH_RELEASE_BASELINE_01F.md`).

**Account lifecycle (v1):** `active` → `pending_delete` only. **Policy B:** no re-login / no duplicate / no silent reactivation while pending. Hard-delete / retention window = future legal/policy work (not inventing behaviour in AUTH).

#### DONE definition (`REL-AUTH-01`) — met

- Durable LocalGuest identity
- Persistent Account backend
- Google Web auth + Google Android auth
- Suecão-owned session
- Secure Android refresh-token storage
- Conta UI · logout · account deletion (keep-local default + optional wipe)
- Existing local history/stats/preferences **preserved**
- **No** cloud history sync yet
- Web smoke PASS · OPPO smoke PASS

#### Known limitation (do not hide)

- Web refresh remains **temporary localStorage**; final httpOnly-cookie migration depends on production topology / deployment design.

#### Prerequisites / blockers (external — production deploy)

- Dedicated Suecão Google Cloud project (not TVDE)
- Web OAuth client · Android OAuth client for `com.suecao.cardgames`
- Debug SHA · release/Play signing SHA later
- Google consent · privacy URL · support contact · Data Safety review
- Postgres hosting · auth backend deployment/env

#### Sync boundary (`REL-SYNC-01`) — IN PROGRESS

| Slice | Status |
|-------|--------|
| **SYNC-01A** | **DONE** — v1 contract · `sueca-sync-meta-v1` · binding guards · logout keeps bind · delete/wipe clears bind · syncable prefs adapter + `localPrefsRevision` · `legacyStatsSeed` · first-link state model · **zero** client sync HTTP |
| **SYNC-01B** | **DONE** — Postgres `sync_*` tables · `/sync/status|snapshot|history|prefs|legacy-stats-seed` · server revisions · CAS prefs · immutable seed · Account isolation · **no client activation** |
| **SYNC-01C** | **DONE** — sync API client · `sueca-sync-outbox-v1` · engine states · pull/push · retries · account/first-link guards · **no first-link UX** |
| **SYNC-01D** | **DONE** — first-link cases A–E · meaningful data rules · history merge · Conta setup dialog · account Class A snapshots · crash-recoverable session · seed mismatch block · manual sync CTA |
| **SYNC-01E** | **MINIMALLY VALIDATED** — OPPO Case A first-link PASS · force-stop/reopen PASS · no duplicate history · local DATA preserved · Conta “Sincronizado”. **Not done:** multi-device conflict matrix · full real-device Cases B/C/E · account-switch device matrix. Auth/Sync **parked** after this baseline. |
| **SYNC-01E+** | Multi-device polish / remaining outbox UX (later, non-blocking for returning to core game) |

- Class A sync: match history · setup prefs · hand/card/table prefs · active theme.
- Stats **not** synced directly: `legacyStatsSeed + derived history`.
- Do **not** sync: career aggregates · sessions · pinned · finished UI · custom themes · music/SFX · language · diagnostics · LocalGuest · tokens · MP guest · caches · quarantine.
- First-link: history always append+dedupe; prefs single choice (device vs cloud).
- Conflict authority: server monotonic revision (not client wall-clock).
- Mid-game resume sync stays out of v1 unless explicitly promoted.
- `AI-KING-FESTA-PLAY-01` remains later AI quality work (can consume diagnostic exports from `REL-REPLAY-01`).

---

## PHASE B — SOLO PRODUCT

| ID | Summary | Priority |
|----|---------|----------|
| REL-HOME-01 | Landing redesign + mode selectors | P1 · DONE |
| REL-PLAYERS-01 | Names UX | P1 · DONE |
| REL-DIFF-01 | Difficulty UX | P1 · DONE |
| REL-KING-01 | King Sintético / Festa device smoke | P1 · DONE |
| REL-HIST-01 | History / stats / persistence by preset | SUPERSEDED → `REL-DATA-02` |
| REL-OXS-01 | OXS branding | P1 |
| REL-ANDROID-01 | Android release posture | P1 |
| REL-WEB-01 | Web/Vercel production polish | P1 |
| REL-DOCS-01 | Docs cleanup | P1 |

**King notes:**

- Normal King: **DONE**
- King Sintético: **PRODUCT MODE DONE** (`king-pt-synthetic`)
- Full Synthetic smoke (Jogo 1/5 → 5/5) + follow-ups: **REL-KING-01 DONE**
- Later AI debt (not blocking release close): **AI-KING-FESTA-PLAY-01** — Festa positive card-play strategy needs broader review after restyle/app completion (auction ceilings already fixed)

### King smoke findings (REL-KING-01) — baseline `c58675b` → closed

Full King Sintético smoke through **Jogo 5/5** recorded and follow-ups validated on OPPO.

#### Confirmed PASS

- King Synthetic progresses `1/5` → `5/5`
- Synthetic negatives complete correctly
- Intermediate synthetic completion cue works
- Special-card miniatures work
- Mini-card press preview works on phone
- Four Festa rounds start in sequence
- Festa auction state resets correctly between rounds
- Positivas / Nulos legal floors work
- Auction history survives long sequences
- Intermediate score sheets populate the correct Festa row
- Accumulated scores are correct
- No sixth game starts after `5/5`
- Match reaches final result
- Festa live HUD round scores update during play; Total stays at round-start accumulation
- Auction AI no longer mechanically ratchets to 8
- Final 5/5 sheet stays until explicit **Concluir**

#### Follow-ups (closed)

| ID | Finding | Status | Notes |
|----|---------|--------|-------|
| **UX-KING-SCORE-LIVE-01** | Festa HUD round scores stuck at 0 mid-play | **DONE** | Provisional settle into `lastRoundDeltas`; HUD Total = `roundStartScores` |
| **AI-KING-AUCTION-01** | AI escalates too often to 8 positivas | **DONE** | Hand-strength ceilings + pass when over |
| **UX-KING-FINAL-01** | Final sheet auto-dismissed to Home | **DONE** | No King auto-exit; **Concluir** |

#### Later debt

| ID | Notes | Status |
|----|-------|--------|
| **AI-KING-FESTA-PLAY-01** | Festa positive card-play strategy quality review (post restyle/app) | OPEN / later |

**Spades modes architecture (v1):** existing `spades-pt-normal` + `spades-pt-nil` via setup; Home tile → Setup (mode via Setup). COSPE/CPOES remain Phase D unless product promotes them.

**Home notes (`REL-HOME-01`):** **DONE** — compact Suecão header · active-session Continue · 2×2 game grid · King contextual mode sheet · quiet Última actividade line · 4-tab bottom nav.

**Setup redesign:** **DONE** — Compact Confirm + “Preparar a mesa”; King mode read-only after Home; Sueca distribution copy; Spades Normal/Nil in Setup; sticky Começar; bottom nav hidden in Setup. Personalizar hub label: `Mão e Cartas`. Evidence: focused Setup/nav tests + OPPO Reno13 real-device smoke PASS (`010882f`).

**REL-PLAYERS-01 / REL-DIFF-01:** **DONE** — P1 global · TU/IA badges · P2–P4 per game · per-game difficulty · legacy migrations. Evidence: automated prefs/Setup tests + OPPO Reno13 Setup smoke PASS (P1 global, per-game bots/difficulty, start config). Remaining product UX: Personalisation redesign (`REL-PERS-01`) after Data/Auth/Sync sequence unless priorities change.

---

## PHASE C — POLISH

| ID | Summary | Priority |
|----|---------|----------|
| REL-PERS-01 | Personalisation UX / Stage 10 | **DONE** — Temas · Mão e Cartas · Música e Som |
| REL-DECK-01 | Deck / card back curation | P2 |
| REL-AUDIO-01 | Music/SFX web + CDN · mesa SFX wired | P2 · IN PROGRESS |
| REL-AI-01 | AI polish (not core) | P2 |
| REL-A11Y-01 | Accessibility minimum | P2 |

**AI separation (do not mark core AI as pending):**

| Layer | Status |
|-------|--------|
| Core Game AI (legal moves, fallback, difficulty adapters, four games) | **DONE** |
| Polish | Spades nil-aware play · King auction difficulty · Sueca minor signals/docs · Hearts optional |
| Research / Card Intelligence productization | Not required for v1 ship |

Optional device smoke for GLOBAL-UI-02/03 / CARDS / King density may ride with `REL-QA-01` / `REL-KING-01` — implementation already closed.

---

## PHASE D — FUTURE

| ID | Summary |
|----|---------|
| REL-SPADES-01 | COSPE / CPOES |
| REL-MP-FULL-01 | Full multiplayer (if Option A) |
| REL-CAP7-01 | Capacitor 7, R2 custom domain, monetisation, extras |

---

## Counts (tracking rows)

| Priority | Count |
|----------|-------|
| **P0** | 6 (`REL-LEGAL-01`, `REL-MP-01`, `REL-PLAY-01`, `REL-QA-01`, `REL-DATA-01`, `REL-DATA-02`) |
| **P1** | 12 open+done tracking rows (`REL-HOME/PLAYERS/DIFF/KING` DONE · `REL-HIST` SUPERSEDED · `REL-REPLAY/AUTH/SYNC` new · `REL-OXS/ANDROID/WEB/DOCS` open) |
| **P2** | 4 (+ `REL-PERS-01` if kept deferred as P2-class) |
| **FUTURE** | 3 |
| **Product decisions** | open checkboxes reduced (players/difficulty/King Home selector closed); Auth (`REL-AUTH-01`) DONE; Sync IN PROGRESS (01A/01B/01C DONE); MP + Personalisation still pending |

Open Data–Sync set: `REL-DATA-01`/`REL-DATA-02`/`REL-REPLAY-01`/`REL-AUTH-01` DONE · `REL-SYNC-01` IN PROGRESS (`SYNC-01A`–`01D` DONE · `SYNC-01E` minimally validated · multi-device deferred · Auth/Sync parked).

**`REL-REPLAY-01` evidence:** LEVEL 1 reconstruct (not LEVEL 2) · IndexedDB + LS fallback · retention 50 · King auction/Festa/AI · Hearts PASS · Spades BID · Mais → Exportar dados de diagnóstico · Android share sheet · anonymise · OPPO `adb install -r` export smoke.

**`REL-DATA-01` closed evidence:** durable envelopes · `sueca-durable-backup-v1` · `sueca-durable-quarantine-v1` · King `played=160` fixture · quarantine/backup write-failure protection · full frontend tests · OPPO Reno13 `adb install -r` (prefs · stats · sessions preserved; Continue resume OK; reopen idempotent).

---

## Related docs

| Doc | Role |
|-----|------|
| [`roadmap-snapshots/ROADMAP_SUECAO_VERSAO_1.pdf`](./roadmap-snapshots/ROADMAP_SUECAO_VERSAO_1.pdf) | Current printable wall snapshot |
| [`roadmap-snapshots/README.md`](./roadmap-snapshots/README.md) | Snapshot history / rules |
| [`KING_SYNTHETIC_DEV_MODE.md`](./KING_SYNTHETIC_DEV_MODE.md) | King Sintético product mode |
| [`THEME_ARCHITECTURE_MASTER_PLAN.md`](./THEME_ARCHITECTURE_MASTER_PLAN.md) | Theme architecture (DONE) |
| [`THEME_ARCHITECTURE_STAGE_14_RELEASE_GATE.md`](./THEME_ARCHITECTURE_STAGE_14_RELEASE_GATE.md) | Architecture gate PASS |
| [`POST_ARCHITECTURE_UX_DIRECTION.md`](./POST_ARCHITECTURE_UX_DIRECTION.md) | Post-arch UX directions |
| [`ROADMAP_REBASE_SEPTEMBER_2026.md`](./ROADMAP_REBASE_SEPTEMBER_2026.md) | Historical September rebase — **superseded for release tracking** |
| [`SYNC_V1_CONTRACT.md`](./SYNC_V1_CONTRACT.md) | Sync v1 contract (SYNC-01A/01B) |
| [`AUTH_RELEASE_BASELINE_01F.md`](./AUTH_RELEASE_BASELINE_01F.md) | Auth release baseline |
| [`../RELEASE_CHECK.md`](../RELEASE_CHECK.md) | Smoke checklist |
| [`../ASSETS.md`](../ASSETS.md) | Casino licence status |
| [`../ANDROID_SIGNING.md`](../ANDROID_SIGNING.md) | AAB signing |

---

*Consolidated 2026-09-24 from PDF wall checklist + repo audit. Data/Auth/Sync/Replay items added 2026-09-26 from persistence audit. Update this file as items move; keep IDs stable.*
