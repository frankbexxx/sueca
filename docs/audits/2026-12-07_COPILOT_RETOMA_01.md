Vou confirmar primeiro a identidade Git e obter o inventário exacto; depois vou ler apenas os diffs e ficheiros necessários para reconstruir as unidades funcionais.

Já há dois blocos distintos no trabalho local: o novo transporte seguro para joiners e uma camada de adaptação/presentação da mesa. Agora vou ligar estas mudanças aos commits anteriores e aos pontos de entrada reais em `GameBoard` e no cliente.

A revisão estática já mostrou uma lacuna importante: o servidor Firebase valida `uid` por lugar, mas não valida que `playerIndex` da acção corresponde a esse lugar antes de o host executar a acção. Vou fechar o inventário dos ficheiros restantes e confirmar se há alterações fora do âmbito multiplayer.

# 1. Resumo executivo

O working tree continua centrado no trabalho interrompido de multiplayer, mas contém também migrações amplas de apresentação da mesa. O trabalho principal parece ser a conclusão do Step 1C: transporte de estados por lugar, identidade UID/seat, regras Firebase e submissão de acções.

Há **evidência estática clara** de progresso:
- estados completos já não são transportados ao joiner;
- existem snapshots por lugar;
- a UI joiner deixou de restaurar `GameState`;
- a entrada em sala reclama lugares por UID;
- as regras removem leitura global da sessão;
- a continuação sueca usa uma implementação partilhada de legalidade.

Não há evidência de execução validada. O trabalho continua arriscado por lacunas de validação entre `seatIndex` e `playerIndex`, regras Firebase demasiado permissivas em `slots` e ausência de testes integrados Firebase/Auth/RDB. O trabalho visual também alterou componentes centrais e necessita de validação no DOM/Phaser.

# 2. Identidade e estado Git

| Item | Estado observado |
|---|---|
| Repositório | `E:\SUECAO` |
| Branch | `v2-main` |
| Remote | `https://github.com/frankbexxx/sueca.git` |
| HEAD | `715a57c948534e18939fc7d318b6dfc19f0bbc54` |
| Commit | `feat(sueca): adopt portrait V3 canonical geometry` |
| Tracking | `v2-main...origin/v2-main` |
| Staged | Nenhuma alteração staged |
| Modified | 34 ficheiros |
| Untracked | 7 ficheiros |

Os dados confirmam-se. O controlo final devolveu exactamente o mesmo HEAD, branch e contagens.

# 3. Inventário completo das alterações locais

## Multiplayer, Firebase e identidade

| File | Change summary | Functional group | Dependency | Completion status | Risk |
|---|---|---|---|---|---|
| `database.rules.json` | Regras por sessão, lugar, view, acção e estado legado | Firebase/RLS | Firebase RTDB | ALTERADO, NÃO VALIDADO | Alto |
| `.firebaserc` | Projecto Firebase `suecao` | Firebase config | Firebase CLI/project | Configuração local nova | Médio |
| `firebase.json` | Liga regras RTDB | Firebase config | `.firebaserc`, regras | Configuração nova | Médio |
| `frontend/src/services/firebaseAuth.ts` | Não aparece modificado agora; pertence ao commit anterior Step 1B | Anonymous Auth | Firebase Auth | Implementado no HEAD | Médio |
| `frontend/src/services/multiplayerClient.ts` | Migração para views por lugar, join por slots, fetch/subscription por seat | Transport | Firebase Auth/RTDB | Incompleta/validação pendente | Alto |
| `frontend/src/services/multiplayerClient.test.ts` | Testes mocks para claim, join, publish, subscribe | Transport/tests | Vitest mocks | Alterado, não executado | Médio |
| `frontend/src/hooks/useMultiplayer.ts` | Host publica views; joiner subscreve a view; ações incluem seat/UID | React transport hook | Client/RTDB | Necessita integração real | Alto |
| `frontend/src/components/screens/OnlineScreen.tsx` | Create/join usam novo meta/seat; verifica view no lugar atribuído | Lobby | multiplayerClient | Incompleto sem validação real | Médio |
| `frontend/src/types/multiplayerActions.ts` | Não está actualmente modificado; alterado em bca726f | Acções/identity | Firebase action payload | Implementado no HEAD | Alto |
| `frontend/src/multiplayer/applyHostAction.ts` | Não aparece modificado; executado no HEAD | Host authority | adapter, rules | Validação de seat incompleta | Alto |

## Viewer state e mapeamento joiner

| File | Change summary | Functional group | Dependency | Completion status | Risk |
|---|---|---|---|---|---|
| `frontend/src/multiplayer/buildViewerState.ts` | Não modificado agora; adiciona DTO seguro no b39f1ec | Viewer builder | GameState Sueca | Implementado no HEAD | Médio |
| `frontend/src/multiplayer/viewerState.ts` | Não modificado agora; contrato `mp-viewer-v1` no HEAD | Viewer DTO | buildViewer/tableBoard | Implementado no HEAD | Médio |
| `frontend/src/multiplayer/buildViewerState.test.ts` | Não modificado agora; provas de isolamento de mãos | Viewer security/test | buildViewerState | Não executado nesta auditoria | Médio |
| `frontend/src/multiplayer/tableBoardState.ts` | Snapshot estreito comum a host e joiner | Board presentation | viewer DTO/GameState | Completo em estática, não integrado validado | Médio |
| `frontend/src/multiplayer/tableBoardState.test.ts` | Testes host/joiner/sem hands de adversários | Board mapper/tests | tableBoardState | Não executado | Médio |
| `frontend/src/multiplayer/viewerBoardFlow.ts` | Deriva flow Sueca apenas do viewer | Joiner flow | viewerState | Completo em estática | Médio |
| `frontend/src/models/games/suecaCanPlayCard.ts` | Centraliza legalidade sueca para host e joiner | Card legality | Sueca rules | Completo em estática | Médio |
| `frontend/src/models/games/suecaCanPlayCard.test.ts` | Testes turn, pausa, follow-suit e índices | Card legality/tests | suecaCanPlayCard | Não executado | Médio |
| `frontend/src/models/Game.ts` | Remove cópia privada de legalidade sueca | Engine authority | suecaCanPlayCard | Integrado | Médio |

## `GameBoard` e integração de acções

| File | Change summary | Functional group | Dependency | Completion status | Risk |
|---|---|---|---|---|---|
| `frontend/src/components/GameBoard.tsx` | Grande migração mista: viewer, board narrow, flow joiner, host publish, card actions e UI | Core integration | Todos os módulos acima | Misturado e parcialmente validado | Muito alto |
| `frontend/src/table/canonicalCardActions.ts` | Suporta joiner sem adapter via hand/viewer e submitAction | Card actions | viewer, submitAction | Implementação presente | Alto |
| `frontend/src/table/canonicalCardActions.test.ts` | Inclui rota joiner para `playCard` | Card actions/tests | canonicalCardActions | Não executado | Médio |
| `frontend/src/multiplayer/applyHostAction.test.ts` | Não modificado agora; testa validação host | Host authority/tests | applyHostAction | Não executado | Alto |

## Table/DOM/renderer integration

| File | Change summary | Functional group | Dependency | Completion status | Risk |
|---|---|---|---|---|---|
| `frontend/src/table/buildTableRenderModel.ts` | Aceita `TableBoardState` em vez de só `GameState` | Render model | tableBoardState | Integrado no modelo | Médio |
| `frontend/src/table/buildTableRenderModel.test.ts` | Conversão dos fixtures para board snapshot | Render model/tests | buildTableRenderModel | Não executado | Médio |
| `frontend/src/table/mapTableModelToDomProps.ts` | Propaga board em vez de GameState para DOM | DOM mapping | tableBoardState | Integrado | Médio |
| `frontend/src/components/PlayerHand.tsx` | Recebe `cards[]`; no longer GameState | Hand presentation | local viewer hand | Integrado | Médio |
| `frontend/src/components/TrickArea.tsx` | Recebe `board`; remove dependência directa de GameState | Trick presentation | tableBoardState | Integrado | Médio |
| `frontend/src/components/GameInfo.tsx` | Trump/board separado de estado completo | HUD/table | board/GameState | Integrado parcialmente | Médio |
| `frontend/src/components/GameScores.tsx` | Scores vêm de board; Spades mantém GameState específico | HUD | board/Spades | Misturado por variant | Médio |
| `frontend/src/components/GameOverModal.tsx` | Suporta scores/viewer Sueca/Spades sem GameState | End modal | viewer/teamScores | Integrado parcialmente | Médio |
| `frontend/src/components/RoundEndModal.tsx` | Suporta boardScores Sueca/Spades | End modal | board/viewer | Integrado parcialmente | Médio |
| `frontend/src/components/GameActions.tsx` | Estado estreito para CTA continuar trick | Continue flow | continueFlowUi | Integrado | Médio |
| `frontend/src/components/table/LocalPlayerDock.tsx` | Recebe board estreito | Table DOM | TableBoardState | Integrado | Médio |
| `frontend/src/components/table/PlayerInfoBox.tsx` | Recebe board estreito | Seat presentation | TableBoardState | Integrado | Médio |
| `frontend/src/components/table/PlayerSeats.tsx` | Ajuste de props/presentation para table model | Seat presentation | board | Integrado | Médio |
| `frontend/src/components/table/ScoreStrip.tsx` | Ajuste de scores/UI estreita | HUD | board | Integrado | Médio |
| `frontend/src/components/table/TableSurface.tsx` | Ajuste ao board estreito | Table DOM | board | Integrado | Médio |
| `frontend/src/components/table/PlayerInfoBox.test.tsx` | Fixtures migrados de GameState para TableBoardState | Seat tests | PlayerInfoBox | Não executado | Baixo |
| `frontend/src/components/table/activeSeatCue.test.tsx` | Testa cue a partir do board/model | Seat cue/tests | table model | Não executado | Médio |

## Utils e testes complementares

| File | Change summary | Functional group | Dependency | Completion status | Risk |
|---|---|---|---|---|---|
| `frontend/src/utils/continueFlowUi.ts` | Contrato estreito para continue flow | UI flow | board/viewer | Integrado | Médio |
| `frontend/src/utils/handCardVisual.ts` | Ajuste visual de mão | Hand presentation | PlayerHand | Integrado | Médio |
| `frontend/src/utils/playerSeatHelpers.ts` | Ajustes de label/seat | Seat presentation | table model | Integrado | Médio |
| `frontend/src/utils/trickProgress.ts` | Ajuste de progresso de trick | Table presentation | board | Integrado | Médio |
| `frontend/src/components/GameScores.test.tsx` | Fixtures adaptadas ao board | Score tests | GameScores | Não executado | Baixo |
| `frontend/src/components/TrickArea.test.tsx` | Fixtures migradas para board | Trick tests | TrickArea | Não executado | Baixo |
| `frontend/src/components/TrickArea.displayContract.test.tsx` | Fixture migrada para board | Display tests | TrickArea | Não executado | Baixo |
| `frontend/src/models/games/spades/blindNil.test.tsx` | Blind-Nil testa PlayerHand por cards[] | Spades privacy test | PlayerHand | Não executado | Médio |

# 4. Alterações agrupadas por unidade funcional

## Multiplayer transport — KEEP / NEEDS VALIDATION

O host passou de `publishState/full GameState` para `publishViewerStates`, e o joiner passou a `fetchView/subscribeToView`.

A migração está coerente em `useMultiplayer.ts:88-123`, `multiplayerClient.ts:227-272` e `OnlineScreen.tsx:73-82`.

**Facto:** não há APIs públicas antigas de full-state no cliente; os testes procuram explicitamente a sua ausência.

**Limitação:** não foram executados testes nem conectada uma instância real Firebase.

## Firebase rules/configuration — INCOMPLETE

O ficheiro principal está em `database.rules.json:4-38`:
- criação exige UID host;
- sessão root deixou de ser legível globalmente;
- views são legíveis pelo UID ligado ao lugar;
- views só podem ser escritas pelo host;
- ações só podem ser escritas pelo UID ligado ao lugar;
- estado legado está bloqueado a leitura.

O problema da sala cheia é endereçado no código.

**Porém:** `slots` tem `.write` permitido a qualquer utilizador autenticado enquanto `status === 'waiting'`. Isto permite substituir/alterar o conjunto de lugares fora da lógica do cliente. Não existe regra que prove que um utilizador só pode reclamar o seu próprio lugar.

## Viewer state — KEEP / NEEDS VALIDATION

A segurança do DTO está bem definida em `buildViewerState.ts:44-116` e `viewerState.ts:42-98`.

Observado:
- só o lugar viewer recebe identidades privadas da mão;
- restantes lugares recebem `handCount`;
- o transporte não permite `aiDifficulty`;
- runtime rejeita `hand` em lugares adversários;
- estado público continua disponível.

Não há evidência de teste real Firebase para garantir que as regras correspondem ao DTO.

## Identity/seat binding — CONFLICTING

`claimSeatForUid` em `multiplayerClient.ts:58-75` implementa:
- mesma UID → reentra no lugar;
- UID nova → primeiro lugar livre;
- sala cheia → erro.

As regras ligam `actions/$actionId.uid` ao `slots/$seat.uid`, mas não ligam `action.playerIndex` ao `seatIndex`.

Em `applyHostAction.ts:20-26`, o host usa directamente `action.playerIndex`. Assim, uma action com:
- `seatIndex=1`
- UID ligada ao lugar 1
- `playerIndex=0`

pode, em teoria, ser aceite pela regra quando for a vez do lugar 0. Isto é uma lacuna de autoridade.

## Joiner UI — KEEP / NEEDS VALIDATION

`GameBoard.tsx:527-541` usa:
- `viewerState` para flow;
- `tableBoardFromViewer` para renderização;
- hand local apenas do viewer;
- nenhuma tentativa de `restoreState` para o joiner.

A transição está bem encaminhada. Ainda depende do conteúdo real recebido nas views e da sincronização inicial.

## Host authority — INCOMPLETE

Em `GameBoard.tsx:436-452`, o host subscreve ações e executa `applyHostAction`.

A decisão de jogada é delegada ao adapter, mas:
- não valida que o actor coincide com `playerIndex`;
- não valida tipos ou conteúdo específico além das regras de adapter;
- aceita `finishTrick`, `continueRound` e outras ações sem autorização por lugar;
- não existe validação remota adicional no método de host.

## Sueca legality — KEEP

A função partilhada em `suecaCanPlayCard.ts:24-44` cobre:
- índice;
- turno;
- pausa/trick-end;
- follow-suit.

`Game.ts:275-305` passa a usar esta implementação. O joiner usa a mesma função em `GameBoard.tsx:1513-1530`.

A duplicação original da regra foi reduzida.

# 5. Reconstrução do trabalho interrompido

A sequência inferida pelo histórico é:

1. Base de geometria/scene authority.
2. Canonical scene geometry.
3. Card actions canonical.
4. Viewer state seguro.
5. UID/seat binding.
6. Migração local actual para viewer views e TableBoard.

O último commit integrado, `715a57c`, foi exclusivamente o retrato V3. Os commits anteriores já introduziram:
- `b39f1ec`: viewer state;
- `bca726f`: UID/seat binding.

O trabalho local continua a integração desses commits no cliente.

**Último ponto comprovadamente concluído:** não é possível afirmar execução. Os commits adicionaram testes estáticos/unitários, mas a auditoria não executou esses testes.

**Trabalho iniciado mas não validado:**
- publicação/subscrição por lugar;
- lobby com UID;
- host processing;
- migração React;
- regras Firebase;
- configuração Firebase;
- views joiner.

# 6. Estado do multiplayer Step 1C

## Transporte
Implementado em estática:
- `publishViewerStates`;
- `subscribeToView`;
- `fetchView`;
- remoção das APIs full-state.

## Privacidade
Implementado em estática:
- cada lugar recebe own hand;
- opponents têm apenas handCount;
- legacy `state` é apagado.

## Identidade
Implementado parcialmente:
- host seat 0 ligado ao UID;
- joiner recebe seat via slot UID;
- action inclui seatIndex/UID.

## Lacunas
- host não verifica `seatIndex === playerIndex`;
- `slots` tem regra de escrita demasiado ampla;
- reentrada activa pode ficar bloqueada, pois `.write` de slots só é permitido ao host ou enquanto sessão está waiting;
- não há evidência de deploy das regras;
- não há evidência de validação end-to-end.

## `Session is full`
O erro continua a ser apropriado quando não existe lugar disponível. Foi removida a leitura do root da sessão e o join agora faz:
- leitura do variante;
- transacção apenas sobre slots.

O texto não indica, por si só, uma falha do sistema. Pode ocorrer quando o lobby está realmente cheio.

## `PERMISSION_DENIED`
A auditoria não encontrou evidência de que este erro já tenha sido reproduzido ou corrigido no Firebase real.

A mudança torna prováveis correções:
- join já não lê sessão root;
- views usam child paths próprios;
- slots são legíveis por Auth.

Mas não há prova de publicação das novas regras nem de regras no ambiente remoto.

# 7. Conflitos e riscos de regressão

## Alto
- `GameBoard.tsx` é uma alteração monolítica que combina lobby, viewer state, board mapping e presentation.
- Possível mismatch entre TableBoard joiner e data completa usada por Hearts/King/Spades.
- O joiner constrói acções a partir da view, mas a autoridade real continua no host.
- `playerIndex !== seatIndex` não é validado.
- Regras Firebase não são testadas.
- Multiplayer actual parece Sueca-only: `buildViewerState` rejeita outras variantes.

## Médio
- Diversos componentes agora dependem de props estreitas. Chamadas não migradas podem causar falhas de compilação.
- A UI de multiplayer continua ligada ao DOM via `TableBoard`; as alterações não confirmam o Phaser.
- O full-state React pode permanecer em estados de Hearts/Spades/King.
- A migração pode introduzir diferenças em scores, pass flows e modais.

# 8. Classificação das unidades funcionais

| Unit | Classification | Justificação |
|---|---|---|
| V3/landscape/DOM baseline | KEEP | O HEAD confirma preservation; working tree não altera geometria base directamente |
| Viewer DTO/build | KEEP / NEEDS VALIDATION | Código coerente e testes unitários presentes, integração Firebase não validada |
| TableBoard mapper | KEEP / NEEDS VALIDATION | Boa separação; pode afectar vários componentes |
| Joiner board/flow | KEEP / NEEDS VALIDATION | Usa only viewer state, mas sem E2E |
| Host publication | INCOMPLETE | Publica views, mas falta maturidade de erros/React lifecycle |
| Seat binding | KEEP / NEEDS VALIDATION | Claim funciona em estática, rejoin active é incerto |
| Firebase rules | INCOMPLETE | Views seguras em parte, slots permissivo, deployment desconhecido |
| Action authority | CONFLICTING | UID ligado ao slot, mas playerIndex não ligado ao seat |
| Sueca legality | KEEP | Shared implementation coerente |
| Canonical card actions | KEEP / NEEDS VALIDATION | Joiner/host paths separados mas integração ainda ampla |
| Hearts/King/Spades presentation migration | KEEP / NEEDS VALIDATION | Reduz acoplamento, mas não é validado neste diff |
| Blind Nil/Spades tests | KEEP / NEEDS VALIDATION | Cobrem adaptações de props |
| Firebase config | UNKNOWN | Arquivos novos, projecto não verificado |
| Documentation | POTENTIALLY OBSOLETE | Nenhuma documentação local foi modificada; não reflecte este worktree |

# 9. Impacto potencial na publicação Android

## Potenciais bloqueadores
- Nenhum bloqueador Android específico foi observado no working tree.
- Regressões não detectadas em `GameBoard.tsx` podem bloquear execução offline/solo.
- Migrações de props podem causar erro de renderização em builds.
- Sessões multiplayer podem continuar inseguras por host/player seat mismatch.
- A ausência de validação build/test não permite concluir estabilidade.

## Funcionalidades opcionais
- Multiplayer Firebase;
- contas cloud/account;
- IA remota;
- rejoin de sessão.

## Dívida técnica que não impede necessariamente publicação
- ajustes UX do HUD e botão Continue conhecidos no baseline;
- gate landscape below 1024×600;
- concentração visual no HUD;
- alterações broad de componentes;
- complexidade adicional entre DOM/Phaser.

## Offline/solo
Não foram alteradas directamente a maior parte das engines. Porém, `GameBoard.tsx`, `PlayerHand`, table model e legality são superfícies comuns. Uma falha de integração pode afectar solo.

## Segurança
O design viewer melhora privacidade. A regra de slots e a falta de binding `seatIndex/playerIndex` são os riscos relevantes.

# 10. Decisões que pertencem ao autor

- Aceitar ou bloquear multiplayer na primeira publicação Android.
- Priorizar validação real Firebase antes de activar multiplayer.
- Confirmar se rejoin durante sessão activa é necessário.
- Escolher entre reforçar regras Firebase ou simplificar o lobby.
- Confirmar se a UI multiplayer será Sueca-only.
- Decidir entre corrigir o ficheiro monolítico `GameBoard.tsx` ou preservá-lo por compatibilidade.

# 11. Informação ainda não determinada

- Existe staged/future state no index? Não.
- Foram executados testes nesta alteração? Não nesta auditoria.
- Foram alteradas regras no Firebase remoto? Não determinável estaticamente.
- O projeto Firebase remoto corresponde ao `.firebaserc`? Não verificado.
- Existe sessão real onde `joinSession` falhava? Não.
- O joiner recebe dados reais por lugar sem `PERMISSION_DENIED`? Não comprovado.
- O host rejeita acções de seat errado? Não.
- A migração quebra compilação? Não determinado.
- Android Studio/Capacitor estava funcional antes desta alteração? Não determinado nesta auditoria.

# 12. Limitações da auditoria

- Read-only conforme solicitado.
- Não foram executados builds, testes, servidores, Firebase, ADB ou emuladores.
- Não foi observado o browser ou runtime Android.
- Não foi consultado o serviço Firebase remoto.
- Análises de segurança são estáticas.
- Alguns ficheiros já alterados em commits anteriores foram tratados como contexto, não como trabalho local.

# 13. Estado Git final

O HEAD, branch, remote, 34 modified e 7 untracked são os mesmos do início. Não existe staged change.

AUDIT STATUS: READ-ONLY COMPLETE
CODE CHANGES: NONE
GIT CHANGES: NONE