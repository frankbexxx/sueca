# SUECÃO — Estado actual

**Última actualização:** 2026-12-18

F4.2E.2 encerrada; F4.2 Web aceite pelo autor. Validação Android não iniciada; F4.2 global em curso.

## Objectivo actual

Preparar a Release 01: Android, quatro jogos solo, PT e EN, gratuito, sem anúncios, sem contas, IA local. Visão em [product/PRODUCT_VISION.md](product/PRODUCT_VISION.md). Âmbito em [product/RELEASE_01_SCOPE.md](product/RELEASE_01_SCOPE.md).

## Branch activa

`release/01-solo`

Parent de F0.4: `b6ac7fa56d6f9b485b8f189734ed5678127b8f7e`

`v2-main`: `715a57c948534e18939fc7d318b6dfc19f0bbc54`

F1.0D, Continuar de fim de vaza: `7913db27b36fcc1b938a94de4f16fa416e4c0383`. Este alinhamento de renderer segue esse commit.

## Baseline

O commit `715a57c948534e18939fc7d318b6dfc19f0bbc54` é a baseline solo da Release 01. Existir código nesta baseline não significa que os jogos ou o Android estejam validados.

## Preservação

O multiplayer interrompido está preservado, não validado.

- Branch: `preserve/multiplayer-step1c-20261207`
- Commit: `064aa326f83b01961bfbdc2be8d4299df31b4854`

Preservar o trabalho é distinto de o aceitar como comportamento da Release 01. Essa branch não é a linha de desenvolvimento da Release 01.

## Backups

Os backups de 2026-12-07 foram verificados em `E:\SUECAO_BACKUP\2026-12-07` e `G:\SUECAO_BACKUP\2026-12-07`. Incluem o projecto Android sem a chave em claro, o bundle Git, documentação de produto e auditoria, e o arquivo `suecao-signing-backup.7z`.

O arquivo de assinatura está cifrado. A password não está no backup nem nesta documentação. A recuperação da chave depende dessa password.

Os backups não incluem todos os assets originais não versionados. Também não incluem `node_modules`, `dist`, AVD, SDK nem Gradle global.

## Âmbito da Release 01

Solo dos quatro jogos, com IA exclusivamente local. A entrada multiplayer fica visível e indisponível, com a indicação «Brevemente», sem autenticação nem ligações. Fora do lançamento: multiplayer activo, contas, anúncios e compras.

As dez contradições revistas em F0.4B estão resolvidas em [INDEX.md](INDEX.md). `LICENSE` e `NOTICE` mantêm-se intactos. Os direitos de distribuição ainda não estão validados.

## Progresso da F0

| Passo | Estado |
|-------|--------|
| F0.1 | PASS |
| F0.2 | PASS |
| F0.3 | PASS |
| F0.4 | PASS |
| F0.5 | PASS |

F0 está integralmente concluída. F0.5 inclui o restauro do frontend, a baseline visual e o APK debug. A baseline visual foi aceite com reservas; a reserva do Continuar ficou resolvida em F1.0.

## F1.0 — Continuar de fim de vaza

| Passo | Estado |
|-------|--------|
| F1.0A | PASS |
| F1.0B | IMPLEMENTED / AUTHOR ACCEPTED |
| F1.0C | PASS |
| F1.0D | PASS |
| F1.0E | PASS |
| F1.0F | Consolidação neste commit |

F1.0 está integralmente concluída. O autor aceitou visual e funcionalmente o Continuar nos quatro jogos, no renderer Phaser. A suite frontend reportada em F1.0B foi 2106 testes, PASS. Testes automáticos não substituem essa aceitação.

## F1 — Levantamento e roadmap

F0 está concluída. F1.1 a F1.4 estão consolidadas. F1.5 fecha o inventário, a arquitectura e o roadmap, em [audits/2026-12-09_F1.5_ANALISE_INTEGRADA.md](audits/2026-12-09_F1.5_ANALISE_INTEGRADA.md). F1 fica concluída como levantamento. Nenhum jogo está aceite para publicação. F2.1 a F2.6 estão implementadas. A validação técnica está concluída. O autor aceitou funcionalmente os cenários VF01–VF09 em 2026-12-11. A auditoria independente F2.7 correu. A reauditoria F2.7-R4 ficou PASS WITH RESERVATIONS, com P0 0, P1 0 e P2 1. F2.7-R5 fornece remediação e validação técnica dessa reserva; não é uma nova auditoria independente. Em 2026-12-12 o autor aceita a F2, incluindo as reservas de F2.7-R6. F2 fica concluída com reservas aceites. F3.2 implementa a fundação de persistência e F3.2A endurece-a. F3.3 grava automaticamente e F3.4, com F3.4A, F3.4B e F3.4C, retoma a partida. Em 2026-12-14 o autor aceita funcionalmente essa gravação e retoma, 10/10, em Chromium a 360×707. Essa prova é visual. A regressão documentada é 299 ficheiros, 2353 testes passados e 1 ignorado, com TypeScript, build e `git diff --check`. Não certifica as estatísticas. F3.5 grava a conclusão e o abandono. F3.5A não volta a somar um resultado terminal de contabilização desconhecida. Em 2026-12-14 o autor aceita F3.5, F3.5A e F3.5B na validação funcional do cenário de Sueca, incluindo a informação da última partida. Um resultado antigo ambíguo fica fora dos totais e preservado. F3.6 não está feita. F4 a F7 não estão iniciadas.

Foram observados problemas de geometria no renderer DOM. A origem não ficou demonstrada. Esse renderer está descontinuado: não se investe na correcção desses defeitos. O código, o fallback e as dependências do multiplayer existente preservam-se. A remoção do fallback avalia-se em F4, com evidência de estabilidade.

## Validação visual

Identificar URL, renderer, resolução e perfil geométrico. Comparar antes e depois em condições equivalentes. Observar a mesa completa, não apenas o componente. Não confundir testes automáticos com aceitação visual.

## Trabalho pendente

F2 a F7 estão aprovadas em [plan/RELEASE_01_ROADMAP.md](plan/RELEASE_01_ROADMAP.md). F2.1 a F2.8 estão implementadas e a F2 está concluída com reservas aceites. O autor aceitou funcionalmente os nove cenários finais. Em 2026-12-12 o autor manteve a política comum de interacção. Os cenários DEV ficam isolados em memória, incluindo o registo de Card Intelligence. As reservas de apresentação ficam em F4. F3.2 implementa a fundação de persistência e F3.2A endurece-a. F3.3 grava automaticamente e F3.4, com F3.4A, F3.4B e F3.4C, retoma a partida. Em 2026-12-14 o autor aceita funcionalmente essa gravação e retoma, 10/10, em Chromium a 360×707. Essa prova é visual. A regressão documentada é 299 ficheiros, 2353 testes passados e 1 ignorado, com TypeScript, build e `git diff --check`. Não certifica as estatísticas. F3.5 grava a conclusão e o abandono. F3.5A não volta a somar um resultado terminal de contabilização desconhecida. Em 2026-12-14 o autor aceita F3.5, F3.5A e F3.5B na validação funcional do cenário de Sueca, incluindo a informação da última partida. Um resultado antigo ambíguo fica fora dos totais e preservado. F3.6 não está feita. F4 a F7 não estão iniciadas. A sequência anterior, com geometria em F2 e IA em F3, foi substituída em 2026-12-09.

Implementação futura já decidida: persistência em F3; geometria, apresentação e retirada do bloqueio artificial de landscape em F4, no Phaser; IA local e competente em F5, preservando o serviço remoto e sem o tornar obrigatório; acabamento em F6; validação e publicação em F7. O nível Especialista fica para uma release posterior. «Session is full» adia-se para a fase multiplayer futura. PostgreSQL mantém-se, sem classificação de obsoleto. Não há tarefa de melhoria visual do renderer DOM.

Decisão do autor, 2026-12-10: a reserva F2.3-13 fica encerrada. Na Sueca, a apresentação visual não é estado do motor.

Decisão do autor, 2026-12-11: o leilão do King fica em B1–B13, em `docs/rules/king.md`. B1–B13, D1, F1 e o 4×3×3 estão no motor. O empate individual também está no motor: a partida acaba no último jogo e todos os lugares com a pontuação máxima vencem, sem jogo extra e sem desempate. O autor aceitou funcionalmente esse resultado em VF02 e VF03. O histórico e as estatísticas das vitórias partilhadas ficam para F3.

Consolidação de 2026-12-11: VF05–VF09 fecham pelo motor de cada jogo. A ronda de Hearts soma 26, com liquidação de moon quando um jogador leva todas as penalizações. A vaza final é 13/13 em Hearts e Spades e 10/10 na Sueca. Os contratos de Spades da fixture são 3, 4, 3 e 3. As mãos ficam vazias. A regressão final foi 286 ficheiros e 2237 testes, com TypeScript e o build de produção sem falhas. A build não contém `devFinal`.

F2.7-R2, 2026-12-11, foi uma auditoria só de leitura sobre F2.7-03. Não há artefacto original dessa auditoria no repositório. Este parágrafo reconstrói a conclusão da sessão: o DOM, a mão acessível e o multiplayer já jogavam por seleccionar e confirmar; o Phaser solo passou a usar a mesma política; o protocolo multiplayer não mudou.

Decisão do autor, 2026-12-12, sobre F2.7-03: mantém a política comum. Os efeitos transversais do ciclo de vida da selecção e as protecções comuns de pausa ficam aceites. O protocolo multiplayer preserva-se. O DOM legado e o multiplayer permanecem congelados. Este finding não altera código.

F2.7-R4, 2026-12-12: PASS WITH RESERVATIONS. P0 0, P1 0, P2 1. F2.7-01 e F2.7-02 resolvidos. F2.7-03 aceite pelo autor. F2.7-04 parcialmente resolvido, porque uma jogada dentro da fixture ainda podia gravar Card Intelligence como `live_game`.

F2.7-R5, na mesma data: a causa era o wrapper comum de jogadas registar decisões sem receber a autoridade de isolamento da fixture. As acções canónicas humanas e os caminhos locais/alternativos da IA passam agora o sinal de isolamento ao logger; o wrapper omite snapshots e eventos para fixtures, sem bloquear a jogada. C01–C08 passam: jogo real continua a registar; jogada humana canónica e jogada IA em fixture não alteram IndexedDB nem fallback localStorage; os registos reais anteriores mantêm-se; o fallback foi exercitado com IndexedDB a falhar; uma jogada real posterior volta a registar; legalidade e decisão mantêm-se. Não há migração, retenção ou alteração de esquema.

R306–R309 foram exercitados no Chromium real, a 390×844, com Phaser: reload efectivo de VF05; navegação completa VF05→VF02 pelas URLs existentes (não existe selector SPA de fixtures); Pin, Novo jogo e Sair pelos controlos e confirmações da fixture; retoma pela UI de uma sessão Sueca real previamente gravada. As sessões e os contadores de estatísticas permaneceram; a chave de estatísticas actualiza apenas a metadata `lastPlayedAt` ao retomar. Evidência técnica em `E:\SUECAO_EVIDENCE\2026-12-12\F2.7-R5\`.

A regressão da R5 foi 290 ficheiros e 2254 testes; TypeScript e build de produção PASS. A varredura dos JavaScript de produção não encontrou `devFinal`, `devFestaScene`, `devKingNeg` ou `devKingSynthetic`. A remediação foi validada localmente, não constitui uma nova auditoria independente. Nessa data a F2 continuava formalmente pendente.

Validação visual da pausa preparada no mecanismo existente `?ritualDebug=1`, sem alterar durações de produção. URL local: `http://localhost:3000/?ritualDebug=1`. Instruções: iniciar o frontend e abrir a URL num perfil de teste isolado; entrar em Sueca e começar; avançar o ritual pelo Continuar (na escolha do distribuidor, escolher «Pela direita» e «Distribuir»), avançar até «play-ready» e libertar; activar «Pausa auto» e, quando a vaza mostrar Continuar, pausar manualmente durante a animação da última carta. Confirmar congelamento e Continuar indisponível; retomar e observar a animação concluir. Evidência técnica automática confirma tween congelado e retomado.

F2.8, 2026-12-12: o autor aceita formalmente a F2, incluindo as reservas de F2.7-R6. F2.7-R6 ficou PASS WITH RESERVATIONS. P0 0, P1 0, P2 1. F2.7-01 e F2.7-02 resolvidos. F2.7-03 aceite pelo autor. F2.7-04 resolvido. A baseline da F2 está pronta. A APK experimental está pronta; esta intervenção não a gera. A suite completa não foi repetida na R6, porque alguns testes escrevem evidências fora do repositório. A R6 confirmou TypeScript, o build de produção, o isolamento DEV em produção e `git diff --check`. A última suite completa é a da R5, 290 ficheiros e 2254 testes PASS, e não é uma execução da R6.

Reservas aceites, que não bloqueiam a F2 nem a APK experimental: testes que escrevem evidências externas, com separação futura entre essa geração e a regressão; Card Intelligence validada com adaptadores de armazenamento simulados; origem do teste adicional não identificada com certeza; validação visual da pausa aceite; congelamento individual de uma carta demonstrado tecnicamente e não observado manualmente pelo autor.

Validação contínua informal: um jogador externo recebe APKs experimentais quando existirem alterações relevantes. Não é um beta tester formal. A participação é espontânea, sem calendário, obrigações ou planos de testes. O feedback não é um gate do roadmap. Não é um programa beta nem publicação. A autorização para disponibilizar a APK 02 não regista a entrega.

EXP01-ANDROID, 2026-12-13: no OPPO Reno13 5G o HUD portrait cortava pontuações no King Sintético. Área útil medida 360×707 dp, DPR esperado 3, escala de texto 1.15. A correcção adapta a altura do HUD ao conteúdo, inclusive na geometria V3 da Sueca, sem coordenadas do aparelho. O autor validou no browser, viewport 360×707 e DPR 3: Sueca PASS; Hearts e Spades PASS com reservas F4; King normal negativos, King normal Festa e King Sintético PASS. A geometria fica aceite para a APK experimental. Nessa etapa a prova no aparelho ainda estava pendente e a APK 02 ainda não tinha sido gerada.

A Sueca em 320×640 continua sem mesa: a V3 já recusava esse viewport por mínimos, com ou sem a adaptação do HUD.

Durante o King Sintético a consola repetia chaves React iguais (`hearts_Q_…`, `hearts_J_…`) em `UnifiedGameStatusPanel`. A mesma carta entra na lista uma vez por cada penalização simultânea: a Dama de Copas em Copas e Damas, o Valete de Copas em Copas e Homens, o Rei de Copas em Copas, Homens e Rei. As contagens da pontuação não usam o comprimento dessa lista. O total regulamentar dos negativos permanece −1300. A correcção dá a cada entrada uma chave estável com a penalização, sem apagar entradas e sem alterar o motor. A regressão desta etapa foi 291 ficheiros e 2266 testes, com TypeScript e o build de produção sem falhas.

Reservas F4 dessa validação, sem correcção: no Hearts, o painel de passagem sobrepõe a identificação do jogador local; no Spades, a licitação sobrepõe cartas e identificações; no King, abreviaturas, espaços dos painéis e a folha de pontuação.

EXP02-ANDROID, 2026-12-13: o autor aceita a APK 1.0-exp.2, versionCode 2, commit `591192d59c9ddbf41ec69af99d49f4be3f9c69d5`, para utilização experimental informal. No OPPO Reno13 5G (CPH2689, Android 16, 360×707 dp, escala de texto 1.15) a actualização da APK 01, a assinatura, o nome SUECÃO e o arranque sem crash ficaram PASS. Não houve desinstalação nem limpeza de dados. Validação visual: Sueca PASS; King normal negativos PASS; King Sintético PASS; Hearts e Spades PASS com as reservas F4. Os defeitos originais do HUD, o botão Começar e o trunfo da Sueca ficaram visíveis. Não houve regressões bloqueantes neste smoke test. Não é validação exaustiva. O funcionamento offline e a abertura e o fecho da tabela do King não foram confirmados nesta APK. As reservas F3–F7 mantêm-se. Nessa data a F3 ainda não estava iniciada. O autor autoriza a disponibilização ao jogador externo informal. A entrega não está registada.

F3.2, 2026-12-13: o autor aprovou D01–D16. A arquitectura está em [plan/F3_PERSISTENCE_ARCHITECTURE.md](plan/F3_PERSISTENCE_ARCHITECTURE.md). A base `suecaoPersistence`, versão 1, está implementada com identidade permanente, seis modalidades, seis Pins, migração por cópia, um escritor e isolamento das fixtures. Nessa etapa o gameplay ainda gravava no `localStorage`. A migração não corre no arranque e não foi aplicada aos dados reais.

F3.2A, 2026-12-13: a fundação foi endurecida antes de qualquer ligação ao jogo. O `epoch` é o token de fence. Um Pin legado só partilha a partida quando o estado coincide. Uma associação ambígua preserva as duas origens e não conta duas vezes. Quota, abortamento e abertura recusada conservam a última revisão e não usam memória para partidas reais. A identidade pseudónima está registada fora da Release 01, em [product/FUTURE_PSEUDONYMOUS_IDENTITY.md](product/FUTURE_PSEUDONYMOUS_IDENTITY.md), sem implementação.

F3.3, 2026-12-13: a partida solo nova grava automaticamente em IndexedDB, com um coordenador, identidade na primeira escrita e revisões ordenadas. A sessão e o Pin integrados não usam `localStorage`. A migração não corre e os dados reais não foram migrados. O fim da partida não chama a conclusão da fundação; o resultado continua no histórico existente. Uma falha de gravação pausa e o retry não repete a jogada.

F3.4, 2026-12-13: o Continuar lê as seis modalidades activas em IndexedDB e mantém as sessões legadas visíveis. A retoma usa o mesmo `matchId`, abre em pausa e só continua depois de Retomar. O prazo do Hearts não avança durante a pausa. Um snapshot terminal fica guardado e não é jogável. A conclusão integrada não está feita. A validação física no Android está pendente. A aceitação continua a ser do autor.

F3.4A, 2026-12-14: o autor validou visualmente a retoma de uma Sueca e encontrou a indicação insuficiente e a mensagem de outro separador depois da pausa. A retoma pedida passa a assumir a escrita de imediato. A pausa e a inactividade não retiram a autorização. A mesa mostra «Partida recuperada» e «Retomar partida». Essa acção não avança uma vaza já terminada. A conclusão integrada não está feita. A aceitação desta correcção continua a ser do autor.

F3.4B, 2026-12-14: no Spades normal, o painel de licitação cobria «Partida recuperada». Enquanto esse diálogo espera, os painéis de decisão não são montados. A decisão pendente, a IA parada e os temporizadores parados mantêm-se. Depois de «Retomar partida» o painel da fase volta. O autor também viu uma compressão horizontal extrema da mesa Phaser ao iniciar Spades normal; um reload corrigiu-a. Fica para F4. Esta correcção não altera geometria. A aceitação continua a ser do autor.

F3.4C, 2026-12-14: o autor fixou uma Sueca e Fixadas ficou vazia. O clique no Pin cancelava o diálogo antes de gravar. O Pin passa a gravar a mesa e a confirmar só depois.

Fecho funcional F3.3/F3.4, 2026-12-14: o autor valida em Chromium, viewport 360×707, 10/10. Sueca, Hearts, Spades normal, Spades Nil, King normal na viragem e nos negativos, e King Sintético. Coexistência das seis sessões, cancelamento da substituição, retoma de Pin e substituição efectiva. O Pin jogável da partida abandonada não aparece. As seis modalidades e as quatro sessões legadas continuam disponíveis. É aceitação visual do comportamento. A regressão documentada neste fecho não foi repetida: 299 ficheiros, 2353 PASS, 1 skipped, TypeScript PASS, build PASS e `git diff --check` PASS. Não certifica a integridade interna das estatísticas dessa prova. F3.5 grava a conclusão e o abandono. F3.5A não volta a somar um resultado terminal de contabilização desconhecida. Em 2026-12-14 o autor aceita F3.5, F3.5A e F3.5B na validação funcional do cenário de Sueca, incluindo a informação da última partida. Um resultado antigo ambíguo fica fora dos totais e preservado. F3.6 continua por fazer. A migração dos dados reais e a validação no Android continuam pendentes.

Reservas acrescentadas na mesma data, sem implementação: painel de Spades demasiado grande; sobreposição entre Blind Nil e «Ver mão»; no King Sintético o contador passou da vaza 9 para 8 e depois para 10, com pontuação correcta após a liquidação e causa por determinar; simplificação de textos técnicos; apresentação das sessões guardadas. A compressão horizontal intermitente da mesa Phaser, ao iniciar Spades normal, já estava registada. As reservas anteriores mantêm-se.

Reservas de F4 registadas na mesma data, sem implementação: classificação final do Hearts por ordem crescente; substituir «NÓS Venceu!» por «Vencemos!»; uniformizar a comunicação dos resultados. As observações de UX já registadas no roadmap mantêm-se.

F3.6A.1, 2026-12-15: a migração passa a correr no arranque, antes de criar, retomar ou fixar, excepto nas fixtures DEV. A origem fica em bytes. Um registo inválido não apaga os outros. Uma sessão nova da mesma modalidade não é substituída. A partida migrada deixa de ter uma segunda sessão jogável no caminho legado. A base de estatísticas sela-se uma vez. A frase dos totais passa a depender de uma partida concluída, sem alterar contadores. Continuar mostra «Aguarde…» até o catálogo ser lido. `ritualDebug` fica inactivo numa build de produção. A retoma mantém a pausa até «Retomar partida». Esta etapa está implementada. A prova Web usa Chromium isolado, viewport 360×707, e o build de produção. O fecho conjunto está em «Fecho de F3.6A».

F3.6A.1R, 2026-12-15: a substituição confirmada passa a acontecer na aplicação. Depois de um reload, a fechadura deixada pela página anterior já não impede a pergunta «Partida já guardada». A confirmação abandona a partida, invalida o Pin, cria outro `matchId` e toma o escritor na mesma transacção. Uma falha mantém a sessão anterior. A pausa da retoma, com `isPaused` falso no snapshot, mantém-se até «Retomar partida». A prova cobre a sessão migrada e uma sessão criada em IndexedDB. O fecho conjunto está em «Fecho de F3.6A».

Fecho de F3.6A, 2026-12-15: F3.6A.1 PASS, F3.6A.1R PASS e F3.6A.2 PASS WITH RESERVATIONS. A migração corre no arranque e conserva os bytes legados. Um registo ilegível fica em quarentena e não apaga os outros. Uma sessão já ocupada não é substituída pela origem. Há uma autoridade de escrita. A substituição confirmada abandona a partida, invalida o Pin, cria outro `matchId` e toma o escritor na mesma transacção. Em Chromium, viewport 360×707 e build de produção, uma Sueca perto do fim foi retomada, a última carta concluiu a partida, o histórico e as estatísticas mostraram o resultado, o reload não duplicou e uma partida nova começou. O encerramento abrupto devolveu a última revisão confirmada. Com a aplicação já carregada, uma jogada offline gravou. A regressão documentada, não repetida neste fecho, é 303 ficheiros, 2406 PASS, 1 skipped, TypeScript PASS, build PASS e `git diff --check` PASS. A candidatura Android pode ser gerada. A validação Android não está feita. A F3 global não está concluída. F3.6B não está iniciada. A migração dos dados reais do autor não está feita.

Reservas desta prova Web, sem implementação: a licitação de Spades ficou parcialmente demonstrada na Web; a vitória partilhada do King não foi jogada até à conclusão na aplicação real; a falha de quota só foi injectada em desenvolvimento; o histórico pode mostrar-se vazio antes de carregar as conclusões; a cadeia `ritualDebug` permanece no bundle e o controlo não abriu na Web. As reservas de F2, F4 e F6 mantêm-se.

F3.6B, 2026-12-15: a APK Experimental 03, `1.0-exp.3`, `versionCode` 3, commit `dd9ed1323738a650e5c1f633609b3e31930a6c86`, foi gerada e assinada com o certificado das APK anteriores. SHA-256 `6700be3308be8e7c7c1d59b163c092a4dbcafe829bf47677bb728b76384270f1`. O registo está em `E:\SUECAO_BUILDS\experimental\EXPERIMENTAL_BUILDS.md`.

F3.6C, 2026-12-15: o autor aceita a validação física no OPPO Reno13 5G (CPH2689), PASS WITH RESERVATIONS. A actualização da APK 02 para a APK 03 foi por `adb install -r`, sem desinstalação e sem limpeza de dados. A migração dos dados reais preservou a sessão Hearts, o histórico King, as estatísticas e as preferências observadas. A retoma, a gravação automática, o encerramento forçado, o reinício do dispositivo, o arranque a frio offline, o jogo offline e a recuperação offline foram vistos. As seis modalidades, incluindo as decisões de Spades, reapareceram com o diálogo de recuperação. Os totais não mostraram duplicação visível. O relatório está em [audits/2026-12-15_F3.6C_ANDROID_VALIDATION.md](audits/2026-12-15_F3.6C_ANDROID_VALIDATION.md). Esta aceitação é visual. Não é auditoria independente e não declara durabilidade absoluta. A F3 global continua em curso. F3.7 não está iniciada. A APK não está pronta para distribuição.

Reservas que permanecem, sem implementação: vitória partilhada do King não jogada até à conclusão na aplicação real; falha de quota injectada em desenvolvimento; `ritualDebug` no bundle sem controlo activo observado na Web; histórico vazio antes do carregamento; metadata legada da última partida; sem backup independente dos dados internos Android; sem comparação byte a byte no OPPO; sem snapshot visual da mesa Hearts anterior à migração. As reservas de F2, F4 e F6 mantêm-se.

Reservas novas de F4, sem implementação: F4-RECOVERY-TRANSIENT, mesa aparentemente nova durante menos de um segundo antes da mesa recuperada; a F3.7 verifica se há efeito no motor, na identidade, no estado ou na persistência. F4-CARD-RENDER-QUALITY, as cartas da viragem do Rei de Copas são a referência mínima de nitidez face à mesa Phaser. Os painéis de Spades mantêm-se nas reservas F4.

F3.7R1, 2026-12-15: o veredicto original da auditoria independente mantém-se como registo, P0 0, P1 0, P2 2, P3 1, F3.7 PASS WITH RESERVATIONS. A correcção posterior retira a inicialização de uma partida nova na retoma. A Sueca deixa de baralhar ao restaurar. A mesa só aparece com o snapshot recuperado. A metadata legada da última partida não foi reescrita e a apresentação das estatísticas não mudou; essa reserva continua em F6. A prova Chromium está em `E:\SUECAO_EVIDENCE\2026-12-15\F3.7R1\`. O relatório está em [audits/2026-12-15_F3.7_INDEPENDENT_AUDIT.md](audits/2026-12-15_F3.7_INDEPENDENT_AUDIT.md). A F3 global continua em curso. A APK 03 não contém esta correcção. É precisa nova auditoria independente e revalidação no Android. Não há commit nem push.

F3.7R2, 2026-12-15: a reauditoria independente fica PASS WITH RESERVATIONS, P0 0, P1 0, P2 0, P3 1. O veredicto original e a correcção F3.7R1 não são reescritos. Permanecem a quota física, a interrupção antes do commit, a suspensão real do separador, a metadata `lastPlayedAt`, a vitória partilhada do King na aplicação e as restantes reservas de F2, F4 e F6. A F3 global continua em curso. A APK 03 não contém a correcção. A revalidação no Android continua por fazer.

F3.7R3, 2026-12-15: `npm ci` reinstalou o frontend a partir do lockfile, sem mudar versões. `package.json` e `package-lock.json` mantêm o SHA256 de antes. `aria-query` 5.3.2 e a cópia aninhada 5.3.0 vêm do registo. A suite fica 304 ficheiros, 2410 PASS, 1 skipped, igual à regressão anterior. TypeScript e o build Web de produção passam. Não houve alteração funcional. Não há commit nem push.

F3.7R5, 2026-12-15: o autor aprova a APK Experimental 04, `1.0-exp.4`, `versionCode` 4, commit `8d5e29e6f19fef402c23d5a8edf5fa0b522cfdb3`. A actualização da APK 03 preservou as seis modalidades. A mesa transitória não apareceu. A progressão, o encerramento forçado, a recuperação e a substituição foram aprovados. A nova Sueca ficou na vaza 2/10, NÓS 16 — ELES 21, trunfo 4 de copas. Esta aceitação é confirmação escrita do autor. O repositório não guarda fotografias. F4-RECOVERY-TRANSIENT fica resolvida em F3.7R1 e validada nesta APK. F4-CARD-RENDER-QUALITY mantém-se. O menu Histórico mostra sete partidas guardadas e o catálogo Continuar mostra seis. O menu soma a ranhura legada que a migração conserva e o catálogo esconde. Não há sétima sessão no IndexedDB. O contador não foi corrigido. O relatório está em [audits/2026-12-15_F3.7R5_ANDROID_ACCEPTANCE.md](audits/2026-12-15_F3.7R5_ANDROID_ACCEPTANCE.md). A F3 global continua em curso. A APK não está pronta para distribuição.

Fecho da F3, 2026-12-15: a F3 fica encerrada com reservas. O baseline de código é `8d5e29e6f19fef402c23d5a8edf5fa0b522cfdb3`. A suite de fecho é 304 ficheiros, 2410 PASS, 1 skipped. TypeScript, o build de produção e o `npm ci` limpo passam. A auditoria independente e a reauditoria estão concluídas. P0 0, P1 0, P2 0. As reservas P3 ficam documentadas. A Experimental 04, `1.0-exp.4`, `versionCode` 4, tem aceitação física do autor para utilização experimental, com as reservas documentadas. A distribuição geral não está autorizada. A publicação não está pronta. F4-RECOVERY-TRANSIENT está encerrada. F4-CARD-RENDER-QUALITY permanece aberta. A F4 não está iniciada. O contador do Histórico, e o contador de Pins com a mesma soma, passam para F6 como F6-CATALOG-COUNT-CONSISTENCY: contadores de sessões e Pins jogáveis, exclusão dos registos legados arquivados, e a mesma fonte para o contador e o catálogo. Os dados legados não se eliminam. Este P3 não bloqueia o fecho, porque a investigação não encontrou impacto na integridade da persistência. Permanecem a quota física, a interrupção antes do commit, a suspensão real do separador, a metadata `lastPlayedAt`, a vitória partilhada do King na aplicação, F4-CARD-RENDER-QUALITY, os painéis de Spades e as restantes reservas de F2, F4 e F6. Não há commit nem push.

Decisão do autor, 2026-12-10: no Spades, o distribuidor inicial é sorteado e roda no sentido horário. O jogador à sua esquerda licita primeiro e abre a primeira vaza. Só um inteiro de 0 a 13 é aceite. Enquanto as Espadas estão fechadas, não se sai a Espadas, salvo se a mão só tiver Espadas.

A investigação dos requisitos actuais da Google Play está por fazer. A verificação dos direitos de distribuição é obrigatória antes da publicação e ainda não tem evidência.

Nota visual ainda sem aceitação de produto: densidade do HUD no canto superior direito.

F4.1C, 2026-12-16: o autor valida visualmente, num ensaio curto no OPPO Reno13 5G, as densidades 2× e 3× da Experimental 05. A nitidez melhorou. A fluidez e a interacção com as cartas mantiveram-se, sem degradação perceptível nesse ensaio. O consumo energético e o calor prolongado não foram avaliados. A omissão passa a 2×. 3× fica como opção do jogador. 1× sai da interface e permanece só como override interno. Não há adaptação automática da resolução. A consolidação está na árvore de trabalho de `release/01-solo`, HEAD `4d82e2ab`, sem commit e sem nova APK. A F4.1 não fica encerrada. A aceitação visual desta consolidação e a validação Android continuam pendentes. F4-CARD-RENDER-QUALITY permanece aberta. As reservas de F2, F3, F4 e F6 mantêm-se. O relatório está em `E:\SUECAO_EVIDENCE\2026-12-16\F4.1C\`.

F4.1D, 2026-12-16: as lacunas de Chromium da F4.1C foram verificadas. O overflow do diagnóstico a 320 px com texto 1.15 não se repete em desenvolvimento nem na interface de produção. O arrasto da F4.1C falhou na instrumentação: a área de toque da carta legal só fica activa depois de `canDrag`, e o arrasto seguinte apontou à posição antes do levantamento. Com a carta já interactiva, em 2× e em 3×, a selecção, a desselecção, o segundo toque, o cancelamento do arrasto e o arrasto até à mesa funcionam. A vaza chega a 4 e é recolhida. A pausa congela a animação e a retoma conclui a recolha. A recuperação mantém as cartas e o ajuste do HUD. Não há nova APK. A F4.1 não fica encerrada. O relatório está em `E:\SUECAO_EVIDENCE\2026-12-16\F4.1D\`.

F4.1E, 2026-12-16: a Experimental 06, `SUECAO-1.0-exp.6-4d82e2a-dirty.apk`, incorpora a árvore de F4.1A a F4.1D. É candidata, dirty, e não foi instalada. A F4.1 não fica encerrada. O registo está em `E:\SUECAO_BUILDS\experimental\EXPERIMENTAL_BUILDS.md`.

F4.2A, 2026-12-16: protótipo visual isolado da geometria comum, em `http://localhost:3000/?f42a=1` no servidor de desenvolvimento. As decisões D01–D18 estão em [plan/F4.2_COMMON_TABLE_GEOMETRY.md](plan/F4.2_COMMON_TABLE_GEOMETRY.md). As dimensões em píxeis são proposta experimental. O gameplay real não foi alterado. A aceitação visual está pendente. A integração não está iniciada. A evidência está em `E:\SUECAO_EVIDENCE\2026-12-16\F4.2A\`.

F4.2D, 2026-12-17: D19–D36 estão na árvore de trabalho, HEAD `62445d950e7c3c596d20d5f4ea39e8afac8288bf`, sem commit e sem push. A mesa de retrato usa a geometria comum. A última vaza gravada é o campo opcional `lastCompletedTrick`, sem subir o schema 1 nem o schema Sueca 2. A suite de frontend dessa passagem fica 310 ficheiros, 2435 PASS, 1 skipped. TypeScript e o build de produção passam. O bundle de produção não contém `f42a`. A aceitação visual do autor está pendente. O OPPO não começou. A F4.2 não está encerrada. O relatório está em `E:\SUECAO_EVIDENCE\2026-12-17\F4.2D\F4.2D_IMPLEMENTATION_REPORT.md`.

F4.2D.1, 2026-12-17: a mesma árvore, o mesmo HEAD, sem commit. O HUD de retrato passa a ter altura própria: Sueca 88, Spades 116, Copas e King 140, à escala de texto 1. As cartas pedidas continuam 90, 68 e 48. Os painéis de decisão ficam centrados no feltro. O leilão usa as grelhas de positivas e de nulos. O resultado final tem «Menu principal», ligado à saída já existente. A suite fica 311 ficheiros, 2443 PASS, 1 skipped. TypeScript e o build de produção passam. O JavaScript de produção não contém `f42a`. A aceitação visual do autor está pendente. O OPPO não começou. A F4.2 não está encerrada. O relatório está em `E:\SUECAO_EVIDENCE\2026-12-17\F4.2D.1\F4.2D.1_IMPLEMENTATION_REPORT.md`.

F4.2D.2, 2026-12-17: a mesma árvore, o mesmo HEAD, sem commit. A barra de retrato passa a um botão com um único estado visível. O toque curto durante Auto avança uma vaza e cancela o temporizador. A vaza em curso atenua o botão e a vaza concluída ilumina-o. A pressão prolongada deixa de ser desfeita pelo menu de contexto. A suite fica 311 ficheiros, 2445 PASS, 1 skipped. TypeScript e o build de produção passam. O autor valida a D19 no browser. A F4.2 não está encerrada. O relatório está em `E:\SUECAO_EVIDENCE\2026-12-17\F4.2D.2\F4.2D.2_IMPLEMENTATION_REPORT.md`.

D23-R1, 2026-12-17: a mesma árvore, o mesmo HEAD, sem commit. O bloco central da Sueca fica em quatro linhas: jogo, contagem, «Ver última» e trunfo. A contagem deixa de ser o botão. O símbolo do naipe fica maior e guarda a cor. Spades, Hearts e King usam o mesmo botão dentro do HUD que já tinham. As boxes, a altura do HUD, a mesa, a barra D19 e o painel da última vaza mantêm as medidas. TypeScript passa. A suite fica 313 ficheiros, 2452 PASS, 1 skipped. O build de produção passa em 8,33 s. O autor valida a D23-R1. A F4.2 não está encerrada. O relatório está em `E:\SUECAO_EVIDENCE\2026-12-17\D23-R1\D23-R1_IMPLEMENTATION_REPORT.md`.

F4.2D.5, 2026-12-17: a mesma árvore, o mesmo HEAD, sem commit. O ofuscamento da passagem das Copas e da distribuição da Sueca era o véu `::before` da zona de decisão, pintado por cima do painel. O véu sai. Os dois painéis ficam opacos. O HUD das Copas mantém a caixa de 140 px e passa a três faixas: pontuação, contexto e penalizações. As miniaturas do painel de penalizações medem 44×64 e deixam de depender da variável do painel de estado. TypeScript passa. A suite fica 313 ficheiros, 2452 PASS, 1 skipped. O build de produção passa em 6,75 s. A aceitação visual do autor está pendente. A F4.2 não está encerrada. O relatório está em `E:\SUECAO_EVIDENCE\2026-12-17\F4.2D.5\F4.2D.5_IMPLEMENTATION_REPORT.md`.

F4.2D.6, 2026-12-17: a mesma árvore. Só o pop-up de penalizações fica mais denso. As miniaturas passam de 44×64 para 26×37,8. O texto do conteúdo desce para 11 e 12 px. Treze cartas partem em duas linhas e Fechar permanece no ecrã. O HUD, a barra e a última vaza não mudam. A D27 fica compactada. A F4.2 não está encerrada. O relatório está em `E:\SUECAO_EVIDENCE\2026-12-17\F4.2D.6\F4.2D.6_IMPLEMENTATION_REPORT.md`.

Checkpoint Git, 2026-12-17: a F4.2 até à F4.2D.6 entra em `release/01-solo`. A D19 está validada pelo autor no browser. A D23-R1 está validada. A D33 está aprovada visualmente. A D27 está compactada. A F4.2D.6 está implementada. A validação das restantes modalidades está pendente. A validação física no OPPO está pendente. A F4.2 permanece aberta. Reserva visual: a 320×640 o painel de distribuição da Sueca ainda encontra os nomes laterais. O protótipo `?f42a=1` continua limitado ao servidor de desenvolvimento.

F4.2E e F4.2E.1, 2026-12-18: o autor aceita visualmente com reservas. A F4.2E fica encerrada com reservas. A F4.2 permanece em curso. A validação Android não começou. Não há promoção de produção nem APK. Os relatórios estão em `E:\SUECAO_EVIDENCE\2026-12-18\F4.2E\F4.2E_IMPLEMENTATION_REPORT.md` e `E:\SUECAO_EVIDENCE\2026-12-18\F4.2E.1\F4.2E.1_REPORT.md`.

Reservas da F4.2E: no Blind Nil, os nomes laterais longos tocam os cantos superiores do painel e truncam-se; os botões não cobrem os montes. A 320×640, durante a oferta humana, o histórico do leilão mostra cerca de uma linha e desloca-se por dentro. O histórico de onze eventos, com passes, é a fixture de desenvolvimento v08/v09 e não uma partida livre. Um fecho legal com dez ou mais vozes termina em 3 nulos, e essa negociação fica com três botões. O R09 era parcial nesta passagem: as damas apareciam com o rótulo «Damas» e o agrupamento estava demonstrado apenas em teste unitário.

Checkpoint Web F4.2E.2, 2026-12-18: o autor aceita visualmente a F4.2 Web e a F4.2E.2 fica encerrada. O King distingue vencedor do leilão de comprador efectivo, esconde os adversários sob os painéis de decisão da festa e mostra «0 · confere» por inteiro. O Spades mantém 13/13 até começar a ronda seguinte. O R09 fica encerrado: as capturas a 320×640 em classic e midnight mostram um único Rei de Copas com «Copas · Homens · Rei de copas». A configuração da festa requer algum scroll interno a 320×640; é uma reserva menor, não bloqueante. A F4.2 global permanece em curso; a validação Android não começou. Validação existente: 2470 testes passaram, 1 ignorado; TypeScript e build de produção passaram; os cinco parâmetros das fixtures não estão no JavaScript de produção. Relatório e capturas em `E:\SUECAO_EVIDENCE\2026-12-18\F4.2E.2\`, com inventário em `REPORT.md`.

Evolução futura, sem implementação nesta passagem: distinguir o nome completo do jogador do nome de apresentação do avatar. O limite indicativo desse nome de apresentação é 10 caracteres.

F4.2D.3, 2026-12-17: a mesma árvore, o mesmo HEAD, sem commit. O painel da última vaza deixa de usar a carta miniatura das penalizações. As quatro cartas ficam na cruz, com tamanho limitado, e Fechar permanece no ecrã. A Sueca gravava a primeira vaza como 4 porque o estado mutável do motor não tem `variant`. A contagem passa a usar a volta da Sueca quando esse campo falta. O formato de `lastCompletedTrick`, o schema 1 e o schema Sueca 2 mantêm-se. A suite fica 312 ficheiros, 2449 PASS, 1 skipped. TypeScript e o build de produção passam. O autor aprova visualmente a D33. A validação física no OPPO está pendente. A F4.2 não está encerrada. O relatório está em `E:\SUECAO_EVIDENCE\2026-12-17\F4.2D.3\F4.2D.3_IMPLEMENTATION_REPORT.md`.

F4.1F, 2026-12-16: o autor aceita a Experimental 06 no OPPO Reno13 5G (CPH2689) para utilização experimental com reservas. A nitidez das cartas e dos textos melhorou de forma significativa. Alta, 2×, é a omissão. Máxima, 3×, é opcional. 1× saiu da interface pública. As preferências válidas mantêm-se. As definições não mostraram overflow horizontal. O diagnóstico gráfico está ausente da interface de produção. O HUD da Sueca recuperada não mostrou cortes. As seis modalidades foram validadas fisicamente nos cenários observados. A fluidez no uso experimental foi satisfatória. Esta confirmação não cobre cada gesto em cada modalidade. O repositório não guarda fotografias deste ensaio. F4-CARD-RENDER-QUALITY fica encerrada como problema de nitidez insuficiente. A viragem do Rei de Copas mantém-se como referência gráfica. Permanecem por medir o consumo prolongado, a temperatura prolongada e outros aparelhos. A F4.2 não está iniciada. A distribuição geral não está autorizada. A publicação não está pronta. O relatório está em [audits/2026-12-16_F4.1_GRAPHICAL_QUALITY_CLOSURE.md](audits/2026-12-16_F4.1_GRAPHICAL_QUALITY_CLOSURE.md).

## Roadmap

[plan/RELEASE_01_ROADMAP.md](plan/RELEASE_01_ROADMAP.md)
