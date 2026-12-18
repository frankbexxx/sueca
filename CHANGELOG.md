# Changelog

All notable changes to the Sueca Card Game project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### F4.2E.2 Web checkpoint (2026-12-18)
- King distinguishes the auction winner from the effective buyer in setup, review, HUD and player labels. Opponent elements hide under festa decision panels and return during play. The final score sheet shows the full «0 · confere» at 320×640. Auction history and scoring rules are unchanged.
- Spades holds 13/13 on the completed-round panel and resets to 1/13 when the next round starts.
- The author accepted F4.2 Web and F4.2E.2 is closed. R09 is closed with screenshots of a single King of Hearts carrying all three penalty labels in classic and midnight. Internal scrolling in King festa setup at 320×640 is a minor, non-blocking reservation.
- Existing validation: 2470 tests passed, 1 skipped; TypeScript, production build and development fixture entry-point exclusion passed. Evidence: `E:\SUECAO_EVIDENCE\2026-12-18\F4.2E.2\REPORT.md`. Android validation has not started; F4.2 overall remains in progress.

### F4.2E and F4.2E.1 (2026-12-18)
- Consolidates the Spades and King visual pass with the F4.2E.1 refinement on `release/01-solo`. Author visual acceptance is with reservations. F4.2E is closed with reservations. F4.2 stays in progress. Android validation has not started. No production promotion and no APK.
- Reservations at that checkpoint: long side names meet the top corners of the Blind Nil panel; at 320×640 the human auction history shows about one line; the eleven-event chronicle is a development fixture. R09 was partially validated: queens were labelled «Damas»; grouping several penalties on one card was shown only in a unit test.
- Future evolution, not implemented: a full player name distinct from the avatar presentation name, with an indicative limit of 10 characters.
- Reports: `E:\SUECAO_EVIDENCE\2026-12-18\F4.2E\F4.2E_IMPLEMENTATION_REPORT.md` and `E:\SUECAO_EVIDENCE\2026-12-18\F4.2E.1\F4.2E.1_REPORT.md`.

### F4.2 checkpoint (2026-12-17)
- Commits the portrait table work from F4.2A through F4.2D.6 on `release/01-solo` so it can be previewed. No merge. F4.2 stays open.
- The author validated D19 in the browser and validated D23-R1. D33 is visually approved. D27 is compacted in F4.2D.6.
- Validation of the remaining modalities is pending. Physical validation on the OPPO is pending.
- The F4.2A prototype still mounts only when `import.meta.env.DEV` is true and the page is opened with `?f42a=1`.
- The Sueca deal panel still meets the side names at 320×640. That reservation stays open.

### F4.2D.6 compact penalty consult (2026-12-17)
- Compacts only the penalty consult on the same dirty tree. HEAD stays `62445d950e7c3c596d20d5f4ea39e8afac8288bf`. No commit and no push. Author visual acceptance is pending. F4.2 is not closed.
- Miniatures in that panel are 26×37.8 instead of 44×64. The lead, the empty line and the player names are smaller. Thirteen cards wrap onto two rows. Fechar stays inside the screen. The HUD, the bottom bar and the last-trick panel are unchanged.
- The report is `E:\SUECAO_EVIDENCE\2026-12-17\F4.2D.6\F4.2D.6_IMPLEMENTATION_REPORT.md`.

### F4.2D.5 Hearts HUD and penalty consult (2026-12-17)
- Corrects the Hearts HUD, the pass panel and the penalty consult on the same dirty tree. HEAD stays `62445d950e7c3c596d20d5f4ea39e8afac8288bf`. No commit and no push. Author visual acceptance is pending. F4.2 is not closed.
- The dark wash on the Hearts pass and the Sueca deal was the decision-sheet `::before` scrim painting over the panel. That rule is removed. Both panels use the opaque modal surface. The pass button is solid only when three cards are selected. Opponents are hidden during the pass and return after it. A selected card still lifts by the approved amount; the local name moves clear of that face.
- The Hearts HUD keeps the 140px shell and splits the content into the score table, the context line and the penalty summary. The penalty consult draws its own 44px cards. The old mini, which sized itself from a variable that exists only inside the status panel, stays on that panel.
- TypeScript passed. The frontend suite is 313 files, 2452 PASS, 1 skipped. `npx vite build` passed in 6.75 s.
- The report is `E:\SUECAO_EVIDENCE\2026-12-17\F4.2D.5\F4.2D.5_IMPLEMENTATION_REPORT.md`.

### D23-R1 HUD content (2026-12-17)
- Reorganises the existing HUD text on the same dirty tree. HEAD stays `62445d950e7c3c596d20d5f4ea39e8afac8288bf`. No commit and no push. Author visual acceptance is pending. F4.2 is not closed.
- Sueca's centre block is four lines: the game, the trick count, «Ver última», and the trump. The count is no longer a link. The consult sits on the button, which stays dimmed when no trick is stored. The trump mark is larger than the word and keeps the suit colour.
- Spades, Hearts and King use the same button inside their own HUD. Box size, HUD height, the table, the D19 bar and the last-trick panel stay as they were.
- TypeScript passed. The frontend suite is 313 files, 2452 PASS, 1 skipped. `npx vite build` passed in 8.33 s.
- The report is `E:\SUECAO_EVIDENCE\2026-12-17\D23-R1\D23-R1_IMPLEMENTATION_REPORT.md`.

### F4.2D.3 last trick panel (2026-12-17)
- Corrects the last-trick consult on the same dirty tree. HEAD stays `62445d950e7c3c596d20d5f4ea39e8afac8288bf`. No commit and no push. Author visual acceptance is pending. F4.2 is not closed.
- The panel no longer draws the four cards through the penalty mini. Those images used a width that exists only inside the penalty sheet, so each PNG laid out at its intrinsic size, the panel left the viewport and Fechar could not be reached.
- The consult is a centered panel with four real cards in an open cross, player names, the winning card outlined, and Fechar kept inside the screen. Sueca and Hearts show the sum of the stored cards. Spades and King do not invent a trick total.
- Sueca's engine records the trick from a state that has no `variant`. The first trick was stored as 4. The count now uses the Sueca walk when that field is absent. The snapshot shape, schema 1 and Sueca schema 2 stay as they are. A number already stored is not rewritten until the next trick is collected.
- Frontend suite: 312 files, 2449 PASS, 1 skipped. TypeScript passed. `npx vite build` passed in 10.10 s.
- The report is `E:\SUECAO_EVIDENCE\2026-12-17\F4.2D.3\F4.2D.3_IMPLEMENTATION_REPORT.md`.

### F4.2D.2 bottom bar (2026-12-17)
- Corrects the portrait continue bar on the same dirty tree. HEAD stays `62445d950e7c3c596d20d5f4ea39e8afac8288bf`. No commit and no push. Author visual acceptance is pending. F4.2 is not closed.
- One button shows only the active mode: Continuar, Auto, or Auto 5 through Auto 1. A short tap during the Auto countdown advances once and cancels that timer. A finished trick lights the button. A trick in progress stays muted, ignores a short tap, and still accepts the long press that toggles Manual and Auto.
- The long-press toggle no longer also runs from the context menu, so the mode no longer flips back. Pause and resume stay icon-only and independent of that mode.
- Frontend suite: 311 files, 2445 PASS, 1 skipped. TypeScript and the production build passed.
- The report is `E:\SUECAO_EVIDENCE\2026-12-17\F4.2D.2\F4.2D.2_IMPLEMENTATION_REPORT.md`.

### F4.2D.1 portrait completion (2026-12-17)
- Completes the interrupted F4.2D on the same dirty tree. HEAD stays `62445d950e7c3c596d20d5f4ea39e8afac8288bf`. No commit and no push. Author visual acceptance is pending. F4.2 is not closed.
- Sueca, Spades, Hearts and King each have their own portrait HUD height. Decision panels sit on the felt. The King auction uses the positive and null grids. The final result can return to the main menu through the existing leave path. `lastCompletedTrick` stays optional. Persistence schema stays 1 and the Sueca schema stays 2.
- Frontend suite: 311 files, 2443 PASS, 1 skipped. TypeScript and the production build passed. Production JavaScript does not contain `f42a`.
- The report is `E:\SUECAO_EVIDENCE\2026-12-17\F4.2D.1\F4.2D.1_IMPLEMENTATION_REPORT.md`.

### F4.2D portrait table (2026-12-17)
- D19–D36 are in the dirty tree of `release/01-solo`, HEAD `62445d950e7c3c596d20d5f4ea39e8afac8288bf`. No commit and no push. Author visual acceptance is pending. F4.2 is not closed. OPPO is not started.
- One bottom row: Continuar/Auto, pause, pin, menu. The HUD is modality-specific. The last collected trick is an optional `lastCompletedTrick` record. Persistence schema stays 1 and the Sueca schema stays 2.
- The report is `E:\SUECAO_EVIDENCE\2026-12-17\F4.2D\F4.2D_IMPLEMENTATION_REPORT.md`.

### F4.2A common table geometry prototype (2026-12-16)
- Isolated DEV prototype for the approved D01–D18 composition. Phaser draws the table and the cards. React draws the HUD, the controls and the decision panels. The live tables are unchanged.
- Open it from the frontend dev server at `/?f42a=1`. Pixel sizes are an experimental proposal. Author visual acceptance is pending. Gameplay integration is not started.
- The decisions are in `docs/plan/F4.2_COMMON_TABLE_GEOMETRY.md`. Evidence is in `E:\SUECAO_EVIDENCE\2026-12-16\F4.2A\`.

### F4.1 graphical quality closure (2026-12-16)
- F4.1 closes with reservations. The code baseline remains `4d82e2ab0178c19225525fc477e07b552a4e05af` plus the uncommitted high-DPI tree. The documented suite, from F4.1D and not repeated here, is 2416 PASS, 1 skipped. TypeScript and the production build passed in that check.
- Experimental APK 1.0-exp.6, versionCode 6, build `4d82e2a-dirty`, is accepted by the author for experimental use with reservations. SHA-256 `8e2d336d8615278c4eda0ee20381579f92e19967047c50f3a72278381a0127f2`. The APK stays dirty relative to `4d82e2ab`. A later commit is not the APK commit. General distribution is not authorised. Publication is not ready.
- High is 2× and is the default. Maximum is 3× and is optional. 1× stays an internal override. Stored 1× and invalid values become 2×. Valid 2× and 3× stay. A quality change applies on return to the table and does not restart the match.
- F4-CARD-RENDER-QUALITY closes as an insufficient-sharpness problem, on the author's visual acceptance of Experimental 06 on the OPPO Reno13 5G. Energy, prolonged temperature and other devices stay unmeasured. The King of Hearts reveal remains the graphical quality reference. F4.2, table geometry, is not started.
- The report is `docs/audits/2026-12-16_F4.1_GRAPHICAL_QUALITY_CLOSURE.md`. Evidence is in `E:\SUECAO_EVIDENCE\2026-12-16\`. The repository has no photographs of the Experimental 06 device session.

### F3 closure (2026-12-15)
- F3 closes with reservations. The code baseline is `8d5e29e6f19fef402c23d5a8edf5fa0b522cfdb3`. The recorded suite is 304 files, 2410 PASS, 1 skipped. TypeScript, the production build and the clean `npm ci` pass. The independent audit and the reaudit are complete. P0 0, P1 0, P2 0. Documented P3 reservations remain.
- Experimental APK 1.0-exp.4, versionCode 4, is accepted for experimental use with those reservations. General distribution is not authorised. Publication is not ready.
- F4-RECOVERY-TRANSIENT is closed. F4-CARD-RENDER-QUALITY stays open. F4 is not started.
- The History count, and the same Pin count, move to F6 as F6-CATALOG-COUNT-CONSISTENCY. Legacy records stay. The count is not a persistence defect and does not block this closure.

### F3.7R5 Android acceptance (2026-12-15)
- The author approves experimental APK 1.0-exp.4. The update from APK 03 kept the six modes. The transient table did not appear. Progression, forced close, recovery and replacement were approved. The new Sueca was at trick 2/10, 16–21, hearts trump 4. This is the author's written confirmation. The repository has no photographs of it.
- F4-RECOVERY-TRANSIENT is closed by the F3.7R1 correction and this physical check. F4-CARD-RENDER-QUALITY stays.
- The History menu counts seven saved matches while Continue shows six. The menu adds the legacy slot that migration keeps and the catalog hides. IndexedDB does not hold a seventh session. The counter was not changed. F3 stays in progress.

### F3.7R2 reaudit and F3.7R3 clean regression (2026-12-15)
- The independent reaudit F3.7R2 is PASS WITH RESERVATIONS: P0 0, P1 0, P2 0, P3 1. The original audit verdict and the F3.7R1 correction stay as separate records.
- Reservations that remain: physical quota, interruption before an IndexedDB commit, a real suspended tab, legacy `lastPlayedAt`, the King shared win in the app, and the other F2, F4 and F6 reservations. F3 stays in progress. APK 03 does not contain the correction.
- F3.7R3 ran `npm ci` without version changes. `aria-query` 5.3.2 and the nested 5.3.0 come from the registry. The suite is again 304 files, 2410 PASS, 1 skipped. TypeScript and the production web build pass. No functional change in this step.

### F3.7R1 recovery path (2026-12-15)
- Recovery no longer paints an empty table or, in Sueca, constructs a shuffled game before the persisted snapshot is the model. A failed recovery does not start a new match. The writer claim remains the authority write. The manual resume dialog stays.
- The independent audit's original verdict was P0 0, P1 0, P2 2, P3 1, with F3.7 PASS WITH RESERVATIONS. That verdict is unchanged as a record. The later correction is in `docs/audits/2026-12-15_F3.7_INDEPENDENT_AUDIT.md`. Legacy last-played metadata was not rewritten and the statistics layout stays in F6.
- F3 remains in progress. The experimental APK does not contain this correction. No commit and no push in this change.

### F3.6C physical acceptance (2026-12-15)
- The author accepts the physical validation of experimental APK 1.0-exp.3, versionCode 3, on the OPPO Reno13 5G (CPH2689): PASS WITH RESERVATIONS. The update from APK 02 used `adb install -r`, without uninstall and without clearing data.
- Real-data migration kept the observed Hearts session, King history, statistics and the observed preferences. Resume, autosave, forced close, full reboot, cold offline start, offline play and offline recovery were seen. All six modes, including Spades decisions, returned behind the recovery dialog. Visible totals did not duplicate.
- This is the author's visual acceptance. It is not an independent audit and it does not declare absolute durability. There was no separate backup of internal Android data and no byte-for-byte comparison on the device. F3 remains in progress. F3.7 is not started. The APK is not ready for distribution.
- New F4 reservations, without implementation: F4-RECOVERY-TRANSIENT, a brief apparently new table before the recovered table; F3.7 checks the engine, identity, state and persistence. F4-CARD-RENDER-QUALITY, the King of Hearts reveal is the minimum card sharpness reference for the Phaser table. Earlier Spades panel reservations stay.
- The report is `docs/audits/2026-12-15_F3.6C_ANDROID_VALIDATION.md`.

### F3.6A closure (2026-12-15)
- F3.6A.1 PASS, F3.6A.1R PASS, F3.6A.2 PASS WITH RESERVATIONS. Startup migration preserves legacy bytes, quarantines unreadable records and does not replace an occupied session. Confirmed replacement abandons, releases the pin, creates a new match id and takes the writer in one transaction.
- Production Chromium at 360×707 resumed a near-end Sueca, played the last card, showed history and statistics, reloaded without duplication and started a new match. An abrupt process kill restored the last confirmed revision. A play after the app was loaded saved while offline.
- Documented regression, not repeated in this closure: 303 files, 2406 PASS, 1 skipped, TypeScript PASS, build PASS, `git diff --check` PASS.
- Android candidate build readiness is yes. Android validation is not done. Global F3 is not complete. F3.6B is not started. The author's real data was not migrated.
- Reservations, without implementation: Spades bidding only partly shown; King shared win not played in the app; quota fault injected only in development; a valid preferences document still to be shown; Android cold offline start pending; history can paint empty before conclusions load; `ritualDebug` remains in the production bundle and the control does not open. F2, F4 and F6 reservations stay.

### F3.5 closure (2026-12-14)
- The author accepts F3.5, F3.5A and F3.5B. The functional checks are a zero start, one regulatory Sueca conclusion, one history row, 1 match and 1 win, reload without a duplicate, a new match, and the correct last-played line.
- Documented regression, not repeated in this closure: 302 files, 2384 PASS, 1 skipped, TypeScript PASS, build PASS, `git diff --check` PASS.
- An ambiguous old result can stay out of the totals and remains preserved. The three-column statistics layout stays for F6. Real-data migration and physical Android validation remain pending. F3.6 is not started. Earlier reservations stay.

### F3.5B statistics display consistency (2026-12-14)
- The totals already added indexed conclusions. The sentence "not played yet" still looked only at the legacy timestamp. The sentence now uses the later of that timestamp and the indexed conclusions.
- The three-column statistics layout is recorded for F6 and is not applied here. Acceptance is in the F3.5 closure of the same date.

### F3.5A legacy completion reconciliation (2026-12-14)
- A terminal snapshot from the earlier autosave can already be in the legacy totals without a matching match id. The result in the snapshot is not proof that it was never counted. That case is archived, the mode is freed, and the pin is not playable. Completed matches, wins, losses, abandons and shared wins stay unchanged. The snapshot and the legacy rows stay.
- A result whose legacy id is this match is not counted again. A match created on the current path, which does not write a legacy result, still completes once. The player is not asked to decide. Real data is not migrated or deleted.
- Acceptance is in the F3.5 closure of the same date. F3.6 is not started.

### F3.5 transactional completion (2026-12-14)
- A new solo match completes or is abandoned in one transaction. The permanent match id is the result identity. Repeating it does not add another win, loss or completion. Equal results with different ids stay distinct.
- Legacy history remains. New indexed results are not keyed by the result fingerprint. Screens add the new counters to the existing totals and do not split the legacy baseline. The history cap is not the accumulated total.
- A legacy row with this match id releases the mode without another statistic. A result only present in the snapshot is not counted again; F3.5A archives it. A completed match without a record and without that result is left as evidence. Real data is not migrated.
- Acceptance is in the F3.5 closure of the same date. F3.6 is not started. Earlier reservations stay.

### F3.3 / F3.4 closure (2026-12-14)
- F3.3 autosaves a new solo match. F3.4 restores that match in a manual pause. F3.4A takes write authority on explicit resume. F3.4B keeps the recovery dialog exclusive of decision sheets. F3.4C writes the pin and confirms only after the transaction.
- Author visual acceptance, Chromium, 360×707: 10/10. Sueca, Hearts, Spades normal, Spades Nil, King normal reveal and negatives, King Synthetic, six sessions together, cancelled replacement, pin restore and completed replacement. The abandoned match has no playable pin. The six modalities and four legacy sessions remain available.
- This is a visual acceptance of behaviour. It does not certify statistics. Documented regression, not repeated in this closure: 299 files, 2353 PASS, 1 skipped, TypeScript PASS, build PASS, `git diff --check` PASS.
- F3.5 and F3.6 are not started. Real-data migration and Android validation remain pending. Earlier reservations stay.
- Added, without implementation: intermittent Phaser horizontal compression on Spades start; Spades panel too large; Blind Nil overlapping “Ver mão”; King Synthetic trick counter 9 then 8 then 10, with a correct score after settlement and an undetermined cause; simpler technical wording; presentation of saved sessions.

### F2 functional foundation (2026-12-11)
- F2.1–F2.6 are implemented on `release/01-solo`. Technical validation is the frontend suite, TypeScript and the production build.
- The author functionally accepted DEV scenes VF01–VF09. VF02 and VF03 were corrected and revalidated: King totals come from the engine and sum to 0.
- VF05–VF09 now finish through the Hearts, Spades and Sueca engines. The Hearts round is a complete 26-point moon. The final trick is 13/13 or 10/10. Spades bids are 3, 4, 3 and 3. Hands are empty.
- Final regression: 286 files, 2237 tests, TypeScript and the production build clean. `?devFinal=` is absent from the production build.
- F3 and F4 reservations are unchanged. F4 also records, without implementation: Hearts ranking in ascending order, «Vencemos!» in place of «NÓS Venceu!», and one result wording across the four games.
- At that date the independent audit had not started. No APK. F2 is not accepted for publication.

### F2.7 DEV isolation (2026-12-12)
- F2.7-R2 was a read-only review of the shared tap policy. There is no original audit file; this is a reconstruction of the session, not the original artifact. DOM, accessible hand and multiplayer already confirmed a selected card; solo Phaser moved to that policy; the multiplayer protocol did not change. The author explicitly kept the common policy and accepted its shared selection/pause effects; DOM and multiplayer remain frozen. No code change for this finding.
- F2.7-R4: PASS WITH RESERVATIONS. P0 0, P1 0, P2 1. Pause findings resolved. The tap-policy finding accepted. Fixture isolation partial, because a fixture play could still be stored as a live Card Intelligence event.
- F2.7-R5: the shared play logger now receives the existing DEV-fixture isolation authority through canonical human actions and AI play paths. Fixture plays remain legal and do not write Card Intelligence to IndexedDB or the localStorage fallback; real play still logs, including after a fixture. Existing records remain intact. C01–C08 PASS, including a forced IndexedDB failure to exercise fallback protection.
- R306–R309 were exercised in Chromium at 390×844 with Phaser: actual fixture reload; full URL navigation VF05→VF02 (no SPA fixture switcher exists); Pin, New Game and Exit via UI; UI resume of a saved real Sueca match. Session and statistics counters remained; `lastPlayedAt` metadata refreshed on resume. Evidence: `E:\SUECAO_EVIDENCE\2026-12-12\F2.7-R5\`.
- R5 regression: 290 files, 2254 tests, global TypeScript and production build PASS. Production JavaScript contains none of the `devFinal`, `devFestaScene`, `devKingNeg` or `devKingSynthetic` query strings. R5 is local remediation/validation, not a new independent audit. At that date F2 remained pending. Scenario: `http://localhost:3000/?ritualDebug=1` (steps in `docs/STATUS.md`). No APK.

### F2.8 formal baseline closure (2026-12-12)
- The author accepts F2, including the F2.7-R6 reservations. F2 is concluded with accepted reservations. F3 is not started.
- F2.7-R6: PASS WITH RESERVATIONS. P0 0, P1 0, P2 1. F2.7-01 and F2.7-02 resolved. F2.7-03 accepted by the author. F2.7-04 resolved. F2 baseline readiness and experimental APK readiness are yes. This closure does not build an APK.
- R6 did not repeat the full suite, because some tests write evidence outside the repository. R6 confirmed TypeScript, the production build, DEV production isolation and `git diff --check`. The 290-file, 2254-test run belongs to R5 and is not an R6 execution.
- Accepted reservations, which do not block F2 or an experimental APK: external evidence writes, to be separated from regression later; Card Intelligence checked with simulated storage adapters; the extra test's origin not identified with certainty; visual pause validation accepted; an individual card freeze shown technically and not watched manually by the author.
- Informal continuous validation: an external player receives experimental APKs when relevant product changes exist. This is not a formal beta tester, not a beta programme and not publication. Participation is spontaneous, with no calendar, duties or assigned test plans. Feedback is not a roadmap gate.

### EXP01-ANDROID portrait HUD (2026-12-13)
- On the OPPO Reno13 5G the portrait HUD clipped King Synthetic scores. The measured useful area is 360×707 dp, expected DPR 3, font scale 1.15. The HUD band now follows measured content, including Sueca V3, without device coordinates.
- The author accepted that geometry in the browser at 360×707, DPR 3: Sueca PASS; Hearts and Spades PASS with F4 reservations; King normal negatives, King normal Festa and King Synthetic PASS. Physical validation of the correction is still pending. Experimental APK 02 is not validated and was not built.
- Sueca at 320×640 stays unsupported. V3 already rejected that viewport on minimums, with or without the HUD fit.
- King Synthetic logged repeated React keys (`hearts_Q_…`, `hearts_J_…`). The same card is stored once per simultaneous penalty: the Queen of Hearts for hearts and queens, the Jack of Hearts for hearts and men, the King of Hearts for hearts, men and the King. Scoring uses the counts, not the list length. The regulatory negative total stays −1300. Each mosaic entry now has a stable key naming that penalty. The engine is unchanged.
- F4 reservations from this pass stay unimplemented: Hearts pass panel over the local player, Spades bidding over cards and names, and King abbreviations, panel spacing and the score sheet.
- Regression for this step: 291 files, 2266 tests, TypeScript and the production build clean. No APK in this step.

### EXP02-ANDROID physical acceptance (2026-12-13)
- The author accepts experimental APK 1.0-exp.2, versionCode 2, commit `591192d59c9ddbf41ec69af99d49f4be3f9c69d5`, for informal experimental use. This is not publication.
- On the OPPO Reno13 5G (CPH2689, Android 16, 360×707 dp, font scale 1.15): update from APK 01 PASS, signature PASS, displayed name SUECÃO PASS, startup without crash PASS. The app was not uninstalled and its data was not cleared.
- Author visual check: Sueca PASS; King normal negatives PASS; King Synthetic PASS; Hearts and Spades PASS with the existing F4 reservations. The original HUD clipping, the Começar button and the Sueca trump were fully visible. No new blocking regression was seen in this smoke test.
- The check is not exhaustive. Offline behaviour and opening or closing the King score table were not expressly confirmed on this APK. F3–F7 reservations remain. F3 is not started.
- The author authorizes making this APK available to the informal external player. Delivery is not recorded. That player joins spontaneously, receives a new APK when the product has a relevant change, and the feedback is not a roadmap gate.

### Trick continue placement
- Place the shared trick-end Continue and auto-pause bar in the canonical `actionStatusRect`.
- Author accepted the correction on Sueca, Hearts, Spades and King, Phaser renderer.
- Frontend suite reported with that change: 2106 tests, PASS. Automated tests are not visual acceptance.
- DOM geometry problems were observed. Their origin was not demonstrated. DOM renderer follow-up is F4, after the 2026-12-09 roadmap.

### F1 close
- Consolidate F1.1–F1.4, the integrated inventory and the approved architecture.
- Replace the provisional F2–F7 order. Functional foundation, persistence, geometry, local competent AI, finish, then publication validation.
- Record the King auction, negotiation and transfer decisions of 2026-12-09 in the King analysis addendum. Author originals are unchanged.
- No game is accepted for publication. F2.1–F2.6 are recorded above; F2 is not accepted for publication.

### Sueca portrait geometry V3
- Adopt approved Sueca Phaser portrait V3 canonical geometry (`layoutProfile: suecaPortraitV3`).
- DOM / multiplayer Sueca and all landscape / other-variant layouts remain on DEFAULT geometry.
- Audit package + runtime validation screenshots under `docs/sueca-table-audit/`.
- Deferred visual follow-up: top-right HUD/chrome crowding.

## [0.1.0-alpha] - 2025-12

### 🎮 Features Added

#### Core Gameplay
- ✅ Full 4-player game implementation (2 teams of 2 players)
- ✅ Complete game logic following traditional Sueca rules
- ✅ Two dealing methods: Method A (Standard) and Method B (Dealer First)
- ✅ Counterclockwise rotation throughout gameplay
- ✅ Team selection via card draw (highest + lowest card)
- ✅ Dealer selection and rotation
- ✅ Trump suit determination and display
- ✅ Complete trick evaluation logic
- ✅ Scoring system (points, game wins, pente tracking)
- ✅ Round management (multiple rounds per game)

#### AI System
- ✅ Intelligent AI opponents with strategic gameplay
- ✅ Card tracking system (knows which cards have been played)
- ✅ AI difficulty levels (easy, medium, hard)
- ✅ Strategic card selection based on game state
- ✅ Fallback to external AI service (optional)

#### User Interface
- ✅ Modern React + TypeScript frontend
- ✅ Responsive design (desktop and mobile)
- ✅ Game board with visual card table
- ✅ Player hand display with card selection
- ✅ Trick visualization (cards in cross formation)
- ✅ Score display (points and game wins)
- ✅ Round and dealer information
- ✅ Dark mode support

#### Game Controls
- ✅ Start menu with game configuration
- ✅ Pause/Resume functionality
- ✅ Quit game with confirmation
- ✅ Settings menu (player names, AI difficulty, dealing method)
- ✅ New game option
- ✅ Player name customization

#### Modals
- ✅ Round end modal (shows scores and progress)
- ✅ Game start modal (shows trump card)
- ✅ Game over modal (shows final results)
- ✅ All modals with clean CSS styling

#### Code Quality
- ✅ Modular component architecture
- ✅ Centralized constants (`gameConstants.ts`)
- ✅ TypeScript with strict typing (no `any` types)
- ✅ Clean code with removed dead code
- ✅ Organized CSS with reusable classes
- ✅ No linter errors

### 🔧 Technical Improvements

- ✅ Refactored modals into separate components
- ✅ Extracted magic numbers to constants
- ✅ Moved inline styles to CSS classes
- ✅ Improved code organization and readability
- ✅ Better separation of concerns

### 🐛 Bugs Fixed

- ✅ Fixed trump card not appearing in Method A
- ✅ Fixed user not always being "You" (index 0)
- ✅ Fixed trump card visibility issues
- ✅ Fixed cards accumulating between rounds
- ✅ Fixed game state management issues

### 📦 Deployment

- ✅ Production deployment on Vercel
- ✅ Build optimization for production
- ✅ Asset path corrections for production
- ✅ Error handling improvements

### 📚 Documentation

- ✅ Comprehensive project documentation
- ✅ Game rules documentation
- ✅ Development guides
- ✅ Deployment guides

---

## [Unreleased] - Beta Phase

### Planned Features

- [ ] Unit tests for game logic
- [ ] Integration tests
- [ ] E2E tests
- [ ] Card animations
- [ ] Sound effects
- [ ] Improved mobile responsiveness
- [ ] Accessibility improvements (ARIA labels, keyboard navigation)
- [ ] Performance optimizations
- [ ] Code splitting and lazy loading

### Known Issues

- [ ] UI alignment issues on Android (mentioned in PROJECT_STATUS.md)
- [ ] Need testing on different browsers and devices

---

## Version History

- **v0.1.0-alpha** (2025-12): Initial alpha release with core functionality
