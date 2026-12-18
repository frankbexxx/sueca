# SUECÃO — Roadmap da Release 01

**Data:** 2026-12-15. **Estado:** F0 concluída. F1 concluída. F2 concluída com reservas aceites. F3.2 implementada e F3.2A endurecida. F3.3 e F3.4, com F3.4A, F3.4B e F3.4C, têm aceitação funcional visual do autor. F3.5, F3.5A e F3.5B estão aceites pelo autor na validação funcional do cenário de Sueca. F3.6A fecha a prova Web com reservas. F3.6B gera a APK Experimental 03. F3.6C tem aceitação física do autor, PASS WITH RESERVATIONS. A auditoria independente registou P0 0, P1 0, P2 2 e P3 1. F3.7R1 corrige a inicialização transitória da retoma. A reauditoria F3.7R2 fica PASS WITH RESERVATIONS, P0 0, P1 0, P2 0, P3 1. A regressão limpa F3.7R3 repete 2410 PASS. A Experimental 04 tem aceitação física do autor. F4-RECOVERY-TRANSIENT fica resolvida e validada. O menu Histórico soma uma ranhura legada que o catálogo esconde. Esse P3 passa para F6 como F6-CATALOG-COUNT-CONSISTENCY e não bloqueia o fecho. A F3 fica encerrada com reservas. A Experimental 04 está aceite para utilização experimental. A distribuição geral não está autorizada. A publicação não está pronta. A F4 não está iniciada. Em 2026-12-16 a F4.1 fica encerrada com reservas e a F4.2 não está iniciada. Nenhum jogo está aceite para publicação. A APK experimental 02 está aceite para utilização experimental informal.

Este ficheiro é o roadmap definitivo da Release 01, por decisão R1 do autor em 2026-12-09. Não é calendário e não tem estimativas. Não autoriza, por si, a implementação de F2.

A sequência anterior, em que F2 era geometria, F3 era IA e F4 era persistência, fica substituída. O registo de F0 e de F1.0 mantém-se. Os roadmaps anteriores a 2026-12-08 continuam históricos. Ver [../INDEX.md](../INDEX.md) e [../audits/2026-12-09_F1.5_ANALISE_INTEGRADA.md](../audits/2026-12-09_F1.5_ANALISE_INTEGRADA.md).

## Fases

| Fase | Nome | Estado |
|------|------|--------|
| F0 | Preservação e baseline | Concluída |
| F1 | Levantamento funcional dos quatro jogos | Concluída, com reservas. Não é aceitação de produto. |
| F2 | Fundação funcional | Concluída com reservas aceites, em 2026-12-12. F2.7-R6: PASS WITH RESERVATIONS. Baseline pronta. APK experimental pronta. |
| F3 | Persistência e integridade | Encerrada com reservas. F3.2 e F3.2A implementadas. F3.3 e F3.4, com F3.4A, F3.4B e F3.4C, aceites visualmente pelo autor em 2026-12-14. F3.5, F3.5A e F3.5B aceites pelo autor na validação funcional do cenário de Sueca. Um resultado antigo ambíguo fica fora dos totais e preservado. A apresentação em três colunas fica para F6. F3.6A.1 PASS, F3.6A.1R PASS e F3.6A.2 PASS WITH RESERVATIONS na prova Web de 2026-12-15. F3.6B gera a APK 1.0-exp.3. F3.6C PASS WITH RESERVATIONS na aceitação física do autor, no OPPO, em 2026-12-15. A auditoria independente registou P0 0, P1 0, P2 2 e P3 1. F3.7R1 corrige a retoma para não inicializar uma partida nova. A reauditoria F3.7R2 fica PASS WITH RESERVATIONS, P0 0, P1 0, P2 0, P3 1. A regressão limpa F3.7R3 repete 2410 PASS. A Experimental 04 tem aceitação física do autor. F4-RECOVERY-TRANSIENT fica resolvida e validada. O menu Histórico soma uma ranhura legada que o catálogo esconde. Esse P3 passa para F6 como F6-CATALOG-COUNT-CONSISTENCY e não bloqueia o fecho. A F3 fica encerrada com reservas. A Experimental 04 está aceite para utilização experimental. A distribuição geral não está autorizada. A publicação não está pronta. A F4 não está iniciada. |
| F4 | Geometria, UX e apresentação | F4.1 encerrada com reservas em 2026-12-16. F4-RECOVERY-TRANSIENT encerrada. F4-CARD-RENDER-QUALITY encerrada como nitidez insuficiente. Em 2026-12-18 a F4.2E.2 fica encerrada em `release/01-solo` e o autor aceita a F4.2 Web. R09 encerrado. A validação Android não começou. A F4.2 global permanece em curso. |
| F5 | Inteligência artificial | Aprovada. Não iniciada. |
| F6 | Histórico, estatísticas e acabamento | Aprovada. Não iniciada. Recebe F6-CATALOG-COUNT-CONSISTENCY no fecho da F3. |
| F7 | Validação e publicação | Aprovada. Não iniciada. |

Um teste automático que passe não fecha a fase. A aprovação visual e a aceitação final pertencem ao autor.

## F0 — Preservação e baseline

| Passo | Estado | Registo |
|-------|--------|---------|
| F0.1 | PASS | Branch local `preserve/multiplayer-step1c-20261207`, commit `064aa326f83b01961bfbdc2be8d4299df31b4854` |
| F0.2 | PASS | Backups verificados em `E:\SUECAO_BACKUP\2026-12-07` e `G:\SUECAO_BACKUP\2026-12-07` |
| F0.3 | PASS | Branch local `release/01-solo` a partir de `715a57c948534e18939fc7d318b6dfc19f0bbc54` |
| F0.4 | PASS | Fundação documental e resolução dos dez conflitos |
| F0.5 | PASS | Restauro do frontend, baseline visual e APK debug |

F0 está integralmente concluída. Preserva trabalho e fixa a baseline. Não valida, por si, os jogos nem a aplicação Android.

## F1.0 — Continuar de fim de vaza

| Passo | Estado | Registo |
|-------|--------|---------|
| F1.0A | PASS | Diagnóstico do Continuar partilhado |
| F1.0B | AUTHOR ACCEPTED | Barra colocada em `actionStatusRect` |
| F1.0C | PASS | Diagnóstico da rejeição visual intermédia |
| F1.0D | PASS | Consolidação, documentação e commit local |
| F1.0E | PASS | Diagnóstico de alinhamento Phaser / DOM |
| F1.0F | PASS | Renderer DOM de gameplay descontinuado como desenvolvimento activo |

F1.0 está integralmente concluída. O autor aceitou a correcção nos quatro jogos, em Phaser. A suite reportada foi 2106 testes, PASS. Essa suite não é a aceitação visual.

Problemas de geometria DOM foram observados. A origem não ficou demonstrada. Não há tarefa para os corrigir. A avaliação da remoção do fallback passa para F4, com evidência de estabilidade da mesa Phaser. Nenhum agente retoma o renderer DOM sem autorização do autor.

## F1 — Levantamento dos quatro jogos

F1.1 Sueca, F1.2 Hearts, F1.3 Spades e F1.4 King estão consolidados. F1.5 fecha o inventário, a arquitectura e este roadmap. O Hearts não teve partida até 100. Nenhum jogo fica pronto para publicação.

Decisões de arquitectura e de prioridade: R1 a R5, em [../audits/2026-12-09_F1.5_ANALISE_INTEGRADA.md](../audits/2026-12-09_F1.5_ANALISE_INTEGRADA.md).

## Renderer de gameplay

Phaser é o único renderer de gameplay em desenvolvimento activo. React cobre menus, HUD, modais, overlays e acessibilidade. O renderer DOM está descontinuado: o código, o fallback e as dependências do multiplayer existente preservam-se e não se evoluem. `PHASER_ANDROID_VALIDATION_2026.md` permanece como relatório histórico de 2026-09-07.

## Decisões já aprovadas

- R1. A ordem de execução é a desta tabela.
- R2. A Release 01 exige IA competente, não apenas legal. Não se inventam limiares numéricos.
- R3. O nível Especialista fica para uma release posterior.
- R4. O empate individual do King corrige-se em F2. A correcção está no motor. O autor aceitou funcionalmente o vencedor único e a vitória partilhada em 2026-12-11. O histórico das vitórias partilhadas fica para F3.
- R5. Os seis originais em `docs/reference/originals/` preservam-se, sem mudança de nome nem de conteúdo.
- D1 e F1 do King, de 2026-12-09, estão aprovadas. O aditamento está na análise do King. O motor cumpre-as.
- D2 e D3 do King mantêm-se. O motor já as cumpre, segundo o levantamento.
- A entrada multiplayer fica visível, indisponível e com «Brevemente», sem autenticação nem ligações. «Session is full» fica para a fase multiplayer futura.
- PostgreSQL permanece. Não se elimina nem se classifica como obsoleto sem evidência.
- A IA da Release 01 é local. O serviço remoto existente preserva-se e não se torna obrigatório. A garantia de que o jogo não depende dele avalia-se em F5.
- O bloqueio artificial de landscape sai em F4, na mesa Phaser. Não inclui melhoria visual do renderer DOM.

## F2 — Fundação funcional

Objectivo: jogar sem toque involuntário, com pausa que congela o ritual, e com os motores alinhados às regras já aprovadas.

Requisitos: T09, T10, T14, T15, T17a, T36, K12, K13.

Dependências: nenhuma fase posterior. O gesto de cancelamento espera a decisão do autor e não bloqueia os dois toques.

Exclusões: geometria definitiva, persistência nova e IA.

Entregáveis: uma política comum de interacção; pausa manual e Pausa auto; Continuar preservado; empate individual do King corrigido; leilão, negociação e transferência do King conforme D1 e F1.

Gates: primeiro toque selecciona e segundo joga, no Phaser; troca de selecção; toques repetidos não jogam duas vezes; a pausa da Sueca não deixa o ritual avançar; uma festa de Nulos escolhida depois de uma oferta positiva transfere só o valor da oferta, uma vez, e a ronda soma +325. Testes automáticos não fecham o gate visual.

Riscos: a política de toque capturar a passagem do Hearts ou os contratos de Spades e King; a pausa prender o Continuar; a correcção do empate alterar a pontuação.

Decisões pendentes: gesto de cancelamento. Não as regras D1 e F1, que já estão aprovadas.

Decisão do autor, 2026-12-10: na Sueca, `startRound` abre a ronda no motor e a apresentação visual continua fechada. A interface e a IA não jogam até essa apresentação acabar. A reserva F2.3-13 fica encerrada. Não se acrescenta estado de apresentação ao motor.

Decisão do autor, 2026-12-10: no Spades, o distribuidor inicial é sorteado e roda no sentido horário. Licita e abre a primeira vaza o jogador à sua esquerda. Uma licitação fora dos inteiros 0–13 é recusada. A saída a Espadas fechadas mantém a excepção de quem só tem Espadas.

Decisão do autor, 2026-12-11: leilão e negociação do King em B1–B13, regras oficiais. B1–B13, D1, F1 e o 4×3×3 estão no motor. O empate individual está no motor: a partida acaba no último jogo e todos os lugares com a pontuação máxima vencem, sem jogo extra e sem desempate. O autor aceitou funcionalmente VF02 e VF03. O histórico e as estatísticas das vitórias partilhadas, a persistência e a idempotência dos registos ficam para F3. Configurações alternativas do King ficam fora da Release 01.

Estado em 2026-12-11, consolidação F2.6: F2.1 a F2.6 estão implementadas. O autor observou e aceitou funcionalmente VF01–VF09. VF02 e VF03 foram corrigidas e revalidadas: os totais saem do motor e somam zero. VF05–VF09 fecham pelos motores de Hearts, Spades e Sueca, com ronda completa, vaza final e mãos vazias. A regressão final foi 286 ficheiros e 2237 testes, com TypeScript e o build de produção sem falhas. A build não contém `devFinal`. Nessa data a auditoria independente ainda não tinha começado. A aceitação de F2 para publicação não está fechada. As reservas de F3 e de F4 mantêm-se.

F2.7-R2, 2026-12-11: auditoria só de leitura de F2.7-03. Não existe artefacto original no repositório; o que se segue é a reconstrução da sessão. O DOM, a mão acessível e o multiplayer já confirmavam a carta seleccionada. O Phaser solo passou a essa política. O protocolo multiplayer não mudou.

Decisão do autor, 2026-12-12, F2.7-03: a política comum mantém-se. Ficam aceites os efeitos transversais do ciclo de vida da selecção e as protecções comuns de pausa. O protocolo multiplayer preserva-se. O DOM legado e o multiplayer continuam congelados. Sem alteração de código para este finding.

F2.7-R4, 2026-12-12: PASS WITH RESERVATIONS. P0 0, P1 0, P2 1. F2.7-01 e F2.7-02 resolvidos. F2.7-03 aceite pelo autor. F2.7-04 parcialmente resolvido.

F2.7-R5, na mesma data: a remediação do isolamento Card Intelligence bloqueia eventos de fixtures antes dos destinos IndexedDB e localStorage, mantendo jogadas e logging de partidas reais. C01–C08 PASS. R306–R309 PASS no Chromium/Phaser: reload real, navegação completa entre URLs existentes, Pin/Novo jogo/Sair por UI e retoma de uma partida Sueca real; dados de sessão e contadores preservados. Não existe navegação SPA entre fixtures. A metadata `lastPlayedAt` é actualizada ao retomar. Regressão da R5: 290 ficheiros, 2254 testes; TypeScript e build de produção PASS; queries das fixtures ausentes dos JavaScript de produção. Evidência técnica em `E:\SUECAO_EVIDENCE\2026-12-12\F2.7-R5\`. Isto não é uma nova auditoria independente. A pausa visual está preparada em `http://localhost:3000/?ritualDebug=1`; instruções e evidência estão em `docs/STATUS.md`. Nessa data a aceitação visual ainda pertencia ao autor e a F2 continuava formalmente pendente.

F2.8, 2026-12-12: o autor aceita a F2, incluindo as reservas de F2.7-R6. F2.7-R6 ficou PASS WITH RESERVATIONS. P0 0, P1 0, P2 1. F2.7-01 e F2.7-02 resolvidos. F2.7-03 aceite pelo autor. F2.7-04 resolvido. A suite completa não foi repetida na R6. A R6 confirmou TypeScript, build de produção, isolamento DEV em produção e `git diff --check`. A suite de 290 ficheiros e 2254 testes é a da R5 e não uma execução da R6. A baseline da F2 está pronta. A APK experimental está pronta. As reservas de F3, F4, F5, F6 e F7 mantêm-se. F3 não está iniciada.

Reservas aceites, sem bloqueio da F2 nem da APK experimental: escrita externa de evidências por alguns testes, a separar no futuro da regressão; Card Intelligence validada com adaptadores simulados; origem do teste adicional não identificada com certeza; validação visual da pausa aceite; congelamento individual de uma carta demonstrado tecnicamente e não observado manualmente pelo autor.

Validação contínua informal: um jogador externo recebe APKs experimentais quando houver alterações relevantes. Não é beta tester formal. A participação é espontânea, sem calendário, obrigações ou planos de testes. O feedback não é gate do roadmap. Não é publicação.

EXP01-ANDROID, 2026-12-13: o HUD portrait cortava no OPPO (360×707 dp, DPR 3, escala de texto 1.15). A altura do HUD passa a seguir o conteúdo, também na V3 da Sueca. O autor aceitou essa geometria no browser para a APK experimental: Sueca, King normal e King Sintético PASS; Hearts e Spades PASS com reservas F4. Nessa etapa a prova no aparelho ainda estava pendente e a APK 02 ainda não tinha sido gerada. Sueca em 320×640 permanece sem mesa. As chaves repetidas do mosaico sintético eram a mesma carta em penalizações simultâneas; a lista e a pontuação (−1300) mantêm-se. F3 e F4 não começam. As reservas F4 desta validação ficam para a fase de apresentação: passagem do Hearts, licitação do Spades, e abreviaturas, painéis e folha do King.

EXP02-ANDROID, 2026-12-13: o autor aceita a APK 1.0-exp.2, versionCode 2, commit `591192d59c9ddbf41ec69af99d49f4be3f9c69d5`, para utilização experimental informal. No OPPO Reno13 5G (CPH2689, Android 16, 360×707 dp, escala de texto 1.15) a actualização da APK 01, a assinatura, o nome SUECÃO e o arranque sem crash ficaram PASS. Não houve desinstalação nem limpeza de dados. Validação visual: Sueca PASS; King normal negativos PASS; King Sintético PASS; Hearts e Spades PASS com as reservas F4. Os defeitos originais do HUD, o botão Começar e o trunfo da Sueca ficaram visíveis. Não houve regressões bloqueantes neste smoke test. Não é validação exaustiva. O funcionamento offline e a abertura e o fecho da tabela do King não foram confirmados nesta APK. As reservas F3–F7 mantêm-se. F3 não está iniciada. O autor autoriza a disponibilização ao jogador externo informal. A entrega não está registada.

## F3 — Persistência e integridade

Objectivo: interromper e reabrir a mesma partida, sem perder progresso e sem duplicar o fim.

Requisitos: T18, T19, T20, T23.

Dependências: o estado do motor, estável depois de F2 nas regras que F2 alterar. A animação não é a fonte do que se grava.

Exclusões: formato detalhado do histórico, que espera T21; geometria; estratégia.

Entregáveis: gravação ao longo da partida; retoma da fase, das cartas, dos pontos e da vez; quatro partidas activas acessíveis; um fim, um histórico e uma estatística. Sessões antigas compatíveis, ou migração explícita.

Gates: sair da aplicação a meio de uma vaza e reabrir o mesmo estado nos quatro jogos; repetir a conclusão não incrementa estatísticas. O restauro só em memória não chega.

Riscos: conviver dois caminhos de gravação; apagar a ranhura no fim antes de escrever o histórico.

Decisões pendentes: nenhuma de regras. D06 escolhe a migração por cópia, por escrito, em [F3_PERSISTENCE_ARCHITECTURE.md](F3_PERSISTENCE_ARCHITECTURE.md).

F3.2, 2026-12-13: D01–D16 estão aprovadas. A base `suecaoPersistence`, versão 1, implementa identidade permanente, seis modalidades, seis Pins, ledger de migração, escritor único e isolamento DEV. Nessa etapa o caminho de gravação do jogo manteve-se. A migração não foi aplicada aos dados reais. F3.4 trata a retoma em pausa. F3.5 trata a conclusão durante a partida e a projecção apresentada fica para F6. A validação no Android está pendente.

F3.2A, 2026-12-13: o `epoch` é o token de fence. Um escritor expirado ou substituído não grava, mesmo com a revisão certa. Um Pin legado só partilha a partida quando o estado guardado coincide. Uma associação ambígua preserva as duas origens e não conta duas vezes. Quota, abortamento e abertura recusada não mudam a revisão e não caem para memória. A identidade pseudónima fica registada fora desta release, em [../product/FUTURE_PSEUDONYMOUS_IDENTITY.md](../product/FUTURE_PSEUDONYMOUS_IDENTITY.md), sem implementação.

F3.3, 2026-12-13: a gravação automática da partida solo nova está ligada ao coordenador IndexedDB. A identidade nasce na primeira escrita. A migração dos dados reais não foi activada. A conclusão da fundação não é chamada, para não duplicar o resultado que o histórico já grava. F3.5 tem de mudar as duas escritas no mesmo passo.

F3.4, 2026-12-13: o Continuar apresenta as seis modalidades e as sessões legadas. A retoma reconstrói a mesma partida em pausa manual. O temporizador da fase só se arma em Retomar. Um resultado terminal sem evidência de registo legado fica guardado e não é jogável. A validação no Android está pendente.

F3.4A, 2026-12-14: D14 revista. A retoma pedida pelo jogador assume a escrita sem esperar 15 segundos. A inactividade não retira a autorização. A indicação é «Partida recuperada» / «Retomar partida».

F3.4B, 2026-12-14: o diálogo «Partida recuperada» fica sozinho enquanto espera «Retomar partida». Os painéis de decisão não são montados nesse intervalo e a decisão pendente mantém-se.

F3.4C, 2026-12-14: o Pin deixa de depender de um diálogo que o próprio clique cancelava. A confirmação «Partida fixada com sucesso.» aparece depois da escrita.

Fecho funcional F3.3/F3.4, 2026-12-14: o autor aceita visualmente, em Chromium a 360×707, 10/10: Sueca, Hearts, Spades normal, Spades Nil, King normal na viragem e nos negativos, King Sintético, as seis sessões em coexistência, o cancelamento da substituição, a retoma de Pin e a substituição efectiva. O Pin jogável da partida abandonada não aparece. As quatro sessões legadas continuam disponíveis. A prova visual não certifica as estatísticas. A regressão documentada é 299 ficheiros, 2353 PASS, 1 skipped, TypeScript, build e `git diff --check`. Este fecho não a repete. F3.5, 2026-12-14: a conclusão e o abandono de uma partida solo nova ficam numa transacção. O `matchId` é a identidade do resultado. Uma repetição não soma outra vez. A base legada mantém-se e não se reparte. F3.5A, 2026-12-14: um resultado terminal sem associação ao `matchId` fica arquivado e não soma estatísticas. A modalidade liberta-se. No mesmo dia o autor passou as 6 verificações funcionais do cenário de Sueca. F3.5B alinha a frase da última partida com os totais. Fecho de F3.5, no mesmo dia: o autor aceita F3.5, F3.5A e F3.5B nessa validação funcional, incluindo a informação da última partida. A regressão documentada é 302 ficheiros, 2384 PASS, 1 skipped, TypeScript, build e `git diff --check`. Este fecho não a repete. Um resultado antigo ambíguo pode ficar fora dos totais e preservado. A disposição em três colunas fica para F6. A migração dos dados reais e a validação física no Android continuam pendentes. F3.6A, 2026-12-15: a prova Web fecha com reservas. A migração corre no arranque, preserva a origem, coloca em quarentena o ilegível e não substitui uma sessão ocupada. A substituição confirmada é uma transacção. A conclusão regulamentar, o histórico, as estatísticas, o reload, a partida nova, o encerramento abrupto e a jogada offline com a aplicação já carregada foram vistos em Chromium, viewport 360×707, build de produção. A regressão documentada é 303 ficheiros, 2406 PASS, 1 skipped, TypeScript, build e `git diff --check`. Este fecho não a repete. Reservas: licitação de Spades parcial; vitória partilhada do King não jogada na aplicação; falha de quota só em desenvolvimento; preferências válidas por demonstrar; arranque a frio offline no Android pendente; histórico vazio antes de carregar; `ritualDebug` no bundle sem controlo em produção. As reservas de F2, F4 e F6 mantêm-se. A F3 global não está concluída. F3.6B, 2026-12-15, gera a APK 1.0-exp.3, versionCode 3, SHA-256 `6700be3308be8e7c7c1d59b163c092a4dbcafe829bf47677bb728b76384270f1`. F3.6C, no mesmo dia: o autor aceita a validação física no OPPO Reno13 5G, PASS WITH RESERVATIONS, após actualização da APK 02 sem desinstalar e sem limpar dados. A migração real, a retoma, a gravação, as interrupções, o offline e as seis modalidades foram vistos. É aceitação visual, não auditoria independente e não durabilidade absoluta. F3.7 não está iniciada. Reservas novas de F4, sem implementação: F4-RECOVERY-TRANSIENT e F4-CARD-RENDER-QUALITY. O relatório está em [../audits/2026-12-15_F3.6C_ANDROID_VALIDATION.md](../audits/2026-12-15_F3.6C_ANDROID_VALIDATION.md). A APK não está pronta para distribuição.

## F4 — Geometria, UX e apresentação

F4.1, 2026-12-16, fica encerrada com reservas. No fecho da F3, F4-RECOVERY-TRANSIENT já estava encerrada. F4-CARD-RENDER-QUALITY fica encerrada como problema de nitidez insuficiente, pela aceitação visual do autor na Experimental 06. A viragem do Rei de Copas permanece a referência gráfica de qualidade. A F4.2, geometria das mesas, não está iniciada. A geometria actual não fica como restrição definitiva. As decisões geométricas serão discutidas e aprovadas pelo autor antes da implementação. O relatório está em [../audits/2026-12-16_F4.1_GRAPHICAL_QUALITY_CLOSURE.md](../audits/2026-12-16_F4.1_GRAPHICAL_QUALITY_CLOSURE.md).

Pontos identificados para a F4.2, sem implementação: aproveitamento da área útil; dimensões e proporções das cartas; geometria comum às seis modalidades; posições dos quatro jogadores; organização das mãos adversárias e da mão local; geometria central das vazas; separação entre HUD, mesa, mão e controlos; sobreposições dos painéis de decisão; espaços verticais desaproveitados; consistência tipográfica; compressão horizontal intermitente. A Sueca V3 e a viragem do Rei de Copas são referências distintas.

F4.2A, 2026-12-16: protótipo visual isolado, sem substituir as mesas. As decisões D01–D18 estão aprovadas e registadas em [F4.2_COMMON_TABLE_GEOMETRY.md](F4.2_COMMON_TABLE_GEOMETRY.md). As dimensões em píxeis continuam por aprovar. A aceitação visual está pendente. A integração no gameplay não está iniciada.

F4.2D, 2026-12-17: a mesa de retrato das seis modalidades usa a geometria comum e os HUD D19–D36. Continua na árvore de trabalho, sem commit. A aceitação visual do autor está pendente. O OPPO não começou. A F4.2 não está encerrada. O relatório está em `E:\SUECAO_EVIDENCE\2026-12-17\F4.2D\F4.2D_IMPLEMENTATION_REPORT.md`.

F4.2D.1, 2026-12-17: a conclusão da F4.2D mede o HUD por modalidade e completa os painéis de decisão, o leilão, a negociação, a configuração da Festa e o regresso ao menu principal. Continua na mesma árvore, sem commit. A aceitação visual do autor está pendente. O OPPO não começou. A F4.2 não está encerrada. O relatório está em `E:\SUECAO_EVIDENCE\2026-12-17\F4.2D.1\F4.2D.1_IMPLEMENTATION_REPORT.md`.

F4.2D.2, 2026-12-17: a barra inferior de retrato fica com um botão e o modo activo. O toque curto na contagem Auto avança uma vaza. A vaza em curso e a vaza concluída distinguem-se. Continua na mesma árvore, sem commit. A aceitação visual do autor está pendente. O OPPO não começou. A F4.2 não está encerrada. O relatório está em `E:\SUECAO_EVIDENCE\2026-12-17\F4.2D.2\F4.2D.2_IMPLEMENTATION_REPORT.md`.

D23-R1, 2026-12-17: o texto do HUD é reorganizado dentro das boxes. A Sueca mostra jogo, contagem, «Ver última» e trunfo. A barra D19 e o painel da última vaza não mudam. Continua na mesma árvore, sem commit. A aceitação visual do autor está pendente. A F4.2 não está encerrada. O relatório está em `E:\SUECAO_EVIDENCE\2026-12-17\D23-R1\D23-R1_IMPLEMENTATION_REPORT.md`.

F4.2D.5, 2026-12-17: o HUD das Copas fica em três faixas dentro da caixa de 140 px. O véu da passagem e da distribuição sai. O painel de penalizações usa miniaturas próprias. Continua na mesma árvore, sem commit. A aceitação visual do autor está pendente. A F4.2 não está encerrada. O relatório está em `E:\SUECAO_EVIDENCE\2026-12-17\F4.2D.5\F4.2D.5_IMPLEMENTATION_REPORT.md`.

F4.2D.6, 2026-12-17: o pop-up de penalizações fica mais denso, sem mudar a caixa exterior. Miniaturas de 26 px, texto de 11 e 12 px, quebra de linha até 13 cartas. A D27 fica compactada. A F4.2 não está encerrada. O relatório está em `E:\SUECAO_EVIDENCE\2026-12-17\F4.2D.6\F4.2D.6_IMPLEMENTATION_REPORT.md`.

F4.2E e F4.2E.1, 2026-12-18: o autor aceita visualmente com reservas. A F4.2E fica encerrada com reservas. O R09 era parcial neste checkpoint. Fica registada, sem implementação, a distinção entre o nome completo do jogador e o nome de apresentação do avatar, com limite indicativo de 10 caracteres. Os relatórios estão em `E:\SUECAO_EVIDENCE\2026-12-18\F4.2E\F4.2E_IMPLEMENTATION_REPORT.md` e `E:\SUECAO_EVIDENCE\2026-12-18\F4.2E.1\F4.2E.1_REPORT.md`.

Checkpoint Web F4.2E.2, 2026-12-18: F4.2E.2 encerrada; F4.2 Web aceite pelo autor; validação Android não iniciada; F4.2 global em curso. R09 encerrado com evidência visual do Rei de Copas e das três penalizações agrupadas. O scroll interno na configuração da festa a 320×640 é uma reserva menor, não bloqueante. Ver [plano da F4.2](F4.2_COMMON_TABLE_GEOMETRY.md#f42e2--checkpoint-web) e `E:\SUECAO_EVIDENCE\2026-12-18\F4.2E.2\REPORT.md`.

Checkpoint Git, 2026-12-17: a F4.2 até à F4.2D.6 fica em `release/01-solo`, para preview. A D19 está validada pelo autor no browser. A D23-R1 está validada. A D33 está aprovada visualmente. A D27 está compactada e a F4.2D.6 está implementada. A validação das restantes modalidades está pendente. A validação física no OPPO está pendente. A F4.2 permanece aberta. O painel de distribuição da Sueca ainda encontra os nomes laterais a 320×640. O protótipo F4.2A só abre em desenvolvimento com `?f42a=1`.

F4.2D.3, 2026-12-17: o painel da última vaza cabe no ecrã, com as quatro cartas da vaza gravada e Fechar acessível. A primeira vaza da Sueca deixa de ser numerada como 4. Continua na mesma árvore, sem commit. A aceitação visual do autor está pendente. O OPPO não começou. A F4.2 não está encerrada. O relatório está em `E:\SUECAO_EVIDENCE\2026-12-17\F4.2D.3\F4.2D.3_IMPLEMENTATION_REPORT.md`.

Objectivo: uma autoridade geométrica comum, depois de comparar as três referências, e a apresentação já aprovada nas análises.

Referências, sem escolha antecipada: `portraitStandard`, `suecaPortraitV3`, pequena mesa da viragem do King.

Requisitos: T04, T05, T06, T07, T08, T11, T12, T13, T16, T37, S01–S07, H01–H06, P01–P06, K01–K10.

Dependências: a política de toque de F2, para a prova visual não misturar causas. A remoção do bloqueio de landscape é desta fase. A avaliação da remoção do fallback DOM também, e só com estabilidade demonstrada.

Exclusões: um quarto layout; copiar coordenadas da V3 para mãos de 13 cartas; evoluir o renderer DOM; escolher a geometria neste roadmap.

Entregáveis: portrait prioritário; landscape funcional; HUD, jogadores, mãos de 10 e 13; animações; configuração; passagem do Hearts; contratos do Spades; Negativos, Festas e folhas do King; resultados intermédios.

Gates: comparação visual das três referências; mesa completa em Phaser; landscape observado sem o bloqueio; decisões A/B/C das quatro análises reconhecíveis no ecrã. A aceitação visual é do autor.

Riscos: regressão da Sueca, que hoje ocupa melhor o portrait; painéis a tapar lugares e contratos.

Decisões pendentes: a geometria definitiva, só depois da comparação. Proposta não definitiva do autor, 2026-12-10, sem implementação: explorar a concentração de Continuar, Pausa auto, Pausa manual, Pin e Menu numa zona comum, possivelmente inferior, e a libertação do canto superior direito para o HUD.

Observações de UX do autor, 2026-12-13, para F4, sem implementação e sem agravar o que já estava aceite: no Hearts, o painel de passagem sobrepõe a identificação do jogador local; no Spades, a licitação sobrepõe cartas e identificações; no King, abreviaturas, espaços dos painéis e a folha de pontuação.

Observação do autor, 2026-12-14, para F4, sem implementação: ao iniciar Spades normal, a mesa Phaser apareceu com compressão horizontal extrema. Um reload corrigiu a geometria. O defeito é intermitente. A F3.4B não o corrige.

Observações do autor, 2026-12-14, no fecho de F3.3/F3.4, sem implementação: o painel de Spades está demasiado grande; Blind Nil sobrepõe «Ver mão»; no King Sintético o contador passou da vaza 9 para 8 e depois para 10, a pontuação ficou correcta após a liquidação e a causa não está determinada; os textos técnicos devem ser simplificados; a apresentação das sessões guardadas fica por tratar. As observações anteriores mantêm-se.

Observações do autor, 2026-12-15, na aceitação física da APK 03, sem implementação nessa data: F4-RECOVERY-TRANSIENT, durante Continuar aparece por menos de um segundo uma mesa aparentemente nova antes da mesa recuperada; a F3.7 verifica o motor, a identidade, o estado e a persistência antes de a classificar como só visual. F3.7R1, no mesmo dia, corrige essa inicialização. A Experimental 04, no mesmo dia, valida fisicamente a ausência da mesa transitória. F4-RECOVERY-TRANSIENT fica encerrada. F4-CARD-RENDER-QUALITY, as cartas da viragem do Rei de Copas são a referência mínima de nitidez face à mesa Phaser; a investigação posterior cobre React e Phaser, texturas, escala do canvas, densidade de píxeis, filtragem, interpolação e redimensionamentos. Os painéis de Spades mantêm-se. A F4 não está iniciada.

Observações de UX do autor, 2026-12-11, para F4, sem implementação: estado permanente dos ofertadores e dos passes; contraste do diálogo de negociação; histórico cortado durante contrapropostas; comunicação explícita da aquisição da festa; identificação do comprador e do beneficiário; apresentação e ritmo das decisões da IA; folha de pontuação e coluna de controlo; apresentação da mesa após 4×3×3; justificação da disponibilidade do 4×3×3. A estas junta-se a proposta já registada de os passes do leilão permanecerem visíveis sem abrir o histórico.

Observações acrescentadas na consolidação de F2.6, na mesma data, sem implementação: classificação final do Hearts por ordem crescente; substituir «NÓS Venceu!» por «Vencemos!»; uniformizar a comunicação dos resultados entre os quatro jogos. As observações anteriores mantêm-se.

Intenção do autor, 2026-12-11, sem execução: gerar uma APK experimental depois de concluída a F2.7, para teste por um jogador experiente de King.

## F5 — Inteligência artificial

Objectivo: IA local, competente para o contrato que declarou, sem ler cartas privadas alheias.

Requisitos: T24, T25, T26.1, T26.2, T27, S08.1, H07.1, P07.1, K11.1. T26.3, T26.4, S08.2, H07.2, P07.2 e K11.2 são evolução desejável, não condição mínima.

Dependências: regras de F2, em especial D1 e F1, antes de avaliar leilão e negociação do King. Gravação de F3, antes de medir partidas. Limiares definidos com o autor, antes de declarar competência. Os seis originais de `docs/reference/originals/` estão disponíveis e não se reconstituem por inferência.

Exclusões: nível Especialista; serviço remoto obrigatório; substituição integral dos bots; limiares inventados.

Entregáveis: vista de decisão sem cartas alheias; memória das cartas já jogadas; dedução elementar; dificuldades diferenciadas; estratégias próprias, incluindo Nil que não procura ganhar vazas e King Sintético que pondera as seis penalizações. Os bots actuais podem continuar como executores.

Gates: teste de isolamento; os quatro perfis não colapsam numa só heurística; avaliação humana e torneios com o critério que o autor tiver definido. Uma jogada legal não passa este gate.

Riscos: a vista partilhada deixar passar a mão alheia; apagar as diferenças actuais entre jogos ao extrair código comum.

Decisões pendentes: os limiares numéricos de T27.

## F6 — Histórico, estatísticas e acabamento

Objectivo: fechar a informação do produto e o acabamento que depende de decisão do autor.

Requisitos: T21, T22, T28, T29, T31, T32, T33, T34, e R16 na medida do desenho que o autor aprovar.

Dependências: F3 para a chave única. T21, T32, T33 e T34 não se implementam para além do que a decisão respectiva autorizar. R16 não acrescenta canais por iniciativa própria.

Exclusões: análise avançada do histórico; telemetria que impeça o jogo offline; assets não aceites.

Entregáveis: histórico com o detalhe aprovado; estatísticas por jogo e modalidade; resultados completos; consulta e gestão dos dados, se decididas; PT e EN; acessibilidade de base; temas, baralhos e áudio do catálogo aceite; comunicação com o utilizador no desenho aprovado.

Gates: um percurso PT e outro EN; estatísticas conferidas com partidas de referência; empates, equipas e contratos respeitados. Onde a decisão ainda não existir, o gate é não inventar o comportamento.

Riscos: duplicar contagens ao separar modalidades; expor assets incompletos.

Decisões pendentes: detalhe e retenção do histórico; consulta, exportação e eliminação; telemetria; catálogo; desenho de R16.

Em 2026-12-14 o autor decide o bloco dos totais, para implementação em F6 e sem o aplicar agora. Três colunas horizontais: Partidas, Vitórias e Taxa de vitória. O título fica acima do valor. Os valores ficam destacados e centrados.

F6-CATALOG-COUNT-CONSISTENCY, transferida no fecho da F3, em 2026-12-15, sem implementação. O contador de sessões jogáveis e o contador de Pins jogáveis excluem os registos legados arquivados. O contador e o catálogo usam a mesma fonte. Os dados legados não se eliminam. Este item não inicia a F6.

## F7 — Validação e publicação

Objectivo: prova integrada e condições de publicação. Não declara os jogos prontos antes da aceitação do autor.

Requisitos: T30, T35, e a prova final de R01–R19 no que já estiver decidido.

Dependências: F2 a F6. Direitos de distribuição e requisitos Play são dependências externas e ainda não estão feitos.

Exclusões: publicação iOS e Windows; multiplayer activo; contas, anúncios e compras.

Entregáveis: partidas completas dos quatro jogos e das variantes incluídas; regressão; Android físico; offline com rede desligada; interrupção e retoma; portrait e landscape; percurso PT/EN; avaliação da competência da IA; direitos; requisitos Google Play; aceitação final.

Gates: distinguir implementação, teste automático, validação funcional, validação visual e aceitação. Emulador não substitui dispositivo. `LICENSE` e `NOTICE` não se alteram.

Riscos: tratar o levantamento F1 como aceitação; publicar sem a investigação Play ou sem os direitos.

Decisões pendentes: as que F6 ainda não tiver fechado, mais marca, territórios e limites de desempenho, que o âmbito já reservava ao autor.

## Dependência externa

A investigação dos requisitos actuais da Google Play não foi feita. Documentos Play já existentes no repositório não a substituem.

## Direitos de distribuição

Antes da publicação é obrigatório verificar os direitos de distribuição de código de terceiros, fontes, imagens, baralhos, música, efeitos sonoros e restantes assets. `LICENSE` e `NOTICE` permanecem intactos. Esta verificação não está feita.
