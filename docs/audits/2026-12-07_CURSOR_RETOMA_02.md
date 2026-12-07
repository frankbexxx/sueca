SUECÃO — Auditoria de retoma 02
1. Resumo executivo
O repositório está no commit esperado, com o mesmo working tree de multiplayer por cima da geometria V3. O que mudou face à memória de há semanas é um oitavo ficheiro untracked: uma nota de auditoria em docs/audits/. Não há nada staged e não há conflitos Git.

O solo dos quatro jogos está no HEAD, com motores, testes e Phaser por omissão. A geometria V3 continua limitada a Sueca solo em Phaser. O multiplayer Sueca (vistas por lugar, regras Firebase, UI do joiner) está quase todo por commit e não foi executado nesta auditoria. Os problemas «Session is full» e PERMISSION_DENIED continuam possíveis no código actual; não há prova de que estejam resolvidos.

Para gerar um Android instalável faltam, neste checkout, frontend/node_modules e frontend/dist. O material de assinatura existe no disco e está fora do Git. Nada disto foi alterado.

2. Identidade e estado Git
Campo	Valor lido
Path
E:\SUECAO
Branch
v2-main
HEAD
715a57c948534e18939fc7d318b6dfc19f0bbc54
Subject
feat(sueca): adopt portrait V3 canonical geometry
Upstream
origin/v2-main
Worktrees
só E:/SUECAO
Index
vazio
Modificados
34
Untracked
8, não 7
O oitavo untracked, já presente no início desta leitura, é docs/audits/2026-12-07_COPILOT_RETOMA_01.md. Os outros sete são .firebaserc, firebase.json e cinco ficheiros de Sueca/multiplayer. frontend/node_modules e backend/node_modules não existem.

3. Inventário do trabalho local
34 ficheiros, +1084 / −576, mais 5 módulos novos. Nada disto está no HEAD. Agrupamento por função:

Vistas de multiplayer (núcleo). database.rules.json fecha a leitura da sessão inteira e exige Auth. O host escreve views/{seat}; cada lugar só lê a sua vista. useMultiplayer.ts e multiplayerClient.ts deixam de publicar sessions/{code}/state e passam a publishViewerStates, anulando o nó state. Ficheiros novos: viewerBoardFlow.ts, tableBoardState.ts e o respectivo teste. buildViewerState já existia no HEAD e é reutilizado.

Legalidade Sueca partilhada. suecaCanPlayCard.ts é a única implementação de vez, pausa, fim de vaza e seguir naipe. Game.canPlayCard e Game.playCard (Game.ts linhas 275–300) delegam nela. Facto: é o motor de Sueca, não um segundo motor para Hearts, Spades ou King.

UI a aceitar estado de joiner. continueFlowUi.ts, handCardVisual.ts, playerSeatHelpers.ts, trickProgress.ts, canonicalCardActions.ts, buildTableRenderModel.ts e mapTableModelToDomProps.ts passam a aceitar um estado mínimo (mão completa ou só handCount). Os componentes de mesa (GameScores, PlayerInfoBox, ScoreStrip, TrickArea, LocalPlayerDock, PlayerHand, modais) acompanham esse alargamento. GameBoard.tsx concentra o ramo host/joiner: +573 linhas no diff, mistura de apresentação e sessão.

Contratos de teste. Ajustes em testes de mesa, Spades blind nil e cliente multiplayer para o novo formato. Não são regras novas de Spades; o diff de blindNil.test.tsx são 6 linhas de expectativa.

Não há marcadores de conflito. O trabalho de vistas está encadeado (regras, cliente, hook, DTO, GameBoard), mas fica incompleto enquanto não estiver commitado, as regras não estiverem publicadas, e não houver uma partida real. A inferência de «experimental» aplica-se ao multiplayer local, não à geometria V3, que já está no HEAD.

GameBoard.tsx não separa geometria de multiplayer em módulos. A geometria entra nas linhas 329–336; a sessão, nas linhas 230 e 390–456; o botão Continuar, nas linhas 2295–2314. Um joiner nunca mede Phaser: isMultiplayerActive força o perfil DOM.

4. Estado individual dos quatro jogos
Nenhum jogo foi executado. Testes no repositório não contam como validação de produto.

Sueca — IMPLEMENTED / NEEDS VALIDATION no solo; PARTIAL no multiplayer. Há motor (SuecaGame.ts, suecaRules.ts), distribuição e ritual (suecaDeal.ts, suecaHandRitual.ts), IA local (ai/games/sueca) e cliente remoto opcional (aiClient.ts → POST /play). A sequência solo, pontuação de equipas e retoma têm testes de contrato no HEAD (suecaRules.contract.test.ts, migrateSuecaPersistedState.ts). O renderer de omissão é Phaser. Offline não depende do serviço Python. O diff local só extrai a legalidade e liga o joiner a essa função. O multiplayer de Sueca não está no HEAD.

Hearts — IMPLEMENTED / NEEDS VALIDATION. HeartsGame.ts cobre passagem de cartas, vaza e pontuação; há smoke de partida (heartsH15FullMatch.smoke.test.ts) e teste de restauro. O diff local não muda o motor. A UI de passagem continua no fluxo solo. Phaser é o renderer de omissão; a geometria é a DEFAULT, não a V3.

Spades — IMPLEMENTED / NEEDS VALIDATION. SpadesGame.ts e spadesRules.ts tratam leilão, blind nil e vazas. O diff local no teste de blind nil não altera a regra. O GameBoard local envia submitBid / declineBlindNil também pelo joiner, mas o validador de vistas em database.rules.json exige variant == 'sueca'. Facto: uma sala Spades não passa nessa validação. Inferência: o multiplayer local está desenhado para Sueca.

King — IMPLEMENTED / NEEDS VALIDATION no solo. KingPtGame.ts, leilão, festas e folha de pontuação têm suite própria, incluindo smoke de partida. O diff local não mexe no motor. Copy sintética de «continuar» existe à parte do Continuar de vaza. Geometria DEFAULT.

Persistência solo (sair e retomar) está referida em GameBoard.tsx por volta da linha 1768 e não foi seguida até ao armazenamento nesta leitura. Não há evidência de retoma de uma sala Firebase.

5. Renderização e geometria
Factos no HEAD:

resolveTableRenderer (resolveTableRenderer.ts linhas 72–92) põe Sueca, Hearts, Spades e King em Phaser, salvo ?renderer=dom ou VITE_TABLE_RENDERER. O comentário na linha 74 diz que o caller é que força DOM no multiplayer.
GameBoard.tsx linhas 329–331 faz isso: Phaser só se o variant resolver Phaser, não houver multiplayer e o init não tiver falhado.
resolveGeometryLayoutProfile linhas 13–20 devolve suecaPortraitV3 só para Sueca com esse renderer. Os outros jogos e a Sueca DOM ficam em default.
calculateSceneGeometry.ts linhas 411–418 recusa landscape quando a largura é menor que 1024 ou a altura menor que 600. As constantes estão em provisionalSceneGeometryConstants.ts linhas 135–137, com o comentário de que o landscape de telemóvel é de propósito unsupported.
Safe area entra por readSafeAreaInsets.ts e pelo safeRect em calculateSceneGeometry.ts linhas 394–398. A escala é a razão entre esse rect e o design frame.
O Continuar de vaza não é uma zona da geometria. É o componente DOM GameActions, montado em GameBoard.tsx linha 2296, irmão do HUD canónico (in-game-hud-chrome, linha 2100). O HUD de scores e a barra de pausa/regras partilham esse chrome. Não há, nesta leitura, um deslocamento do Continuar para fora do HUD. O sobreposição e a concentração no canto superior direito continuam por confirmar em runtime; o código não mostra uma correcção.

Acessibilidade de mão existe em AccessibleLocalHand.tsx no HEAD. Não foi revista contra o estado de joiner.

Diferença visual entre jogos: a V3 não se aplica a Hearts, Spades nem King. Qualquer mesa coerente entre os quatro exige trabalho novo de perfil, que esta auditoria não desenha.

6. Multiplayer
No HEAD já há Auth anónimo (ensureAnonymousAuth), criação de sala e buildViewerState. O que está só no working tree é o fecho das regras, a publicação por lugar, a subscrição do joiner e a adaptação da mesa.

Peça	Onde está	Estado
Auth anónimo e hostUid
createSession, linhas 103–118
no cliente local; regras locais exigem auth.uid
Lugares
joinSession, transacção nas linhas 137–144
escrita de slots
Host / joiner
GameBoard.tsx linhas 232–233
host = índice 0
Vistas
publishViewerStates, subscribeToView
host escreve; joiner lê views/{seat}
Mãos
buildViewerState + suecaCanPlayCard
a vista não deve levar as outras mãos; não revi o DTO linha a linha
Acções
regras: actions/$actionId só se o uid do lugar coincidir
cliente envia seatIndex e uid
Regras
database.rules.json modificado; firebase.json untracked aponta para esse ficheiro
não publicado a partir daqui
Reconexão
não encontrada como fluxo completo
UNKNOWN
DOM / Phaser
multiplayer força DOM
facto no GameBoard
joinSession linha 147 ainda lança Session is full — no open human slots quando a transacção não faz commit ou não atribui lugar. O teste local espera essa excepção. Não está resolvido por ausência do texto: o texto mantém-se. Inferência, não medida: com as regras novas, um não-host só escreve slots se status == 'waiting'. Se a transacção for recusada, o utilizador vê a mesma mensagem de sala cheia.

PERMISSION_DENIED na publicação de vistas: as regras locais põem .write de views só no host (database.rules.json). O cliente local publica a partir do host. Não consultei o Firebase. Se o projecto suecao (.firebaserc) ainda tiver as regras antigas, ou se um joiner escrever vistas, a negação mantém-se. Não há evidência de resolução.

O multiplayer não é necessário para jogar solo. As regras de validação recusam vistas que não sejam variant == 'sueca'.

7. Arquitectura e infraestrutura
Componente	Função	No código	Offline	Classificação
Frontend React/Vite
aplicação
frontend/
sim, solo
activo; dependências não instaladas neste checkout
Phaser 3
mesa
renderer de omissão dos quatro jogos
sim
activo no HEAD
DOM
mesa alternativa e todo o multiplayer
?renderer=dom ou sessão activa
sim
activo
Backend Node/Express
presente em backend/
sem node_modules
não verificado
UNKNOWN quanto ao uso actual pelo cliente
PostgreSQL
não há referência de runtime no frontend lido
—
—
LEGACY / POTENTIALLY OBSOLETE até prova em contrário
Firebase Auth + RTDB
salas
cliente e database.rules.json
não
opcional; regras locais por publicar
sueca-ai
POST /play
aiClient.ts; render.yaml aponta a sueca-ai/ e a um origin Vercel
não precisa para a IA local
opcional
IA local Sueca
escolher carta
SuecaStrategy
sim
usada pelo motor solo
Vercel
alojamento web referido no render.yaml
sem consulta ao serviço
—
configuração, não disponibilidade
Render
processo Python
render.yaml
—
idem
Música
frontend/public/assets/music e staging _temp/r2-upload
assets locais de core
o core local sim
o catálogo R2 não está em public
Conta
AccountScreen.tsx chama deleteAccount
fluxo de UI presente
parcial
não demonstrado contra um servidor
Nenhum serviço remoto foi contactado. Existir render.yaml ou .firebaserc não prova que o deploy esteja saudável.

8. Preparação técnica Android
Item	Valor lido
Capacitor appId / appName
com.suecao.cardgames / SUECÂO (capacitor.config.ts linhas 20–22)
applicationId
com.suecao.cardgames (app/build.gradle linha 37)
versionCode / versionName
1 / "1.0" (linhas 40–41)
min / compile / target
22 / 34 / 34 (variables.gradle linhas 2–4)
Android Gradle Plugin
8.2.1 (frontend/android/build.gradle linha 10)
Permissões
INTERNET; permissões de anúncio removidas no manifesto (linhas 40–45)
Orientação
sem screenOrientation fixo; configChanges inclui orientation
webDir
dist, que não existe
Keystore
frontend/android/suecao-release.keystore e keystore.properties existem; ambos estão no .gitignore da raiz (*.keystore, keystore.properties). Não foram abertos
Plugins
capacitor-cordova-android-plugins está no .gitignore do Android
local.properties
presente e ignorado (SDK local)
Builds
app/build e .gradle do módulo ausentes
O AVD Suecao_API34 não foi tocado. Um APK de release não é reproduzível neste checkout sem instalar dependências e gerar dist. Isso é um bloqueio técnico de construção, não uma avaliação das regras actuais da Play.

9. Funcionalidades transversais do produto
Área	Classificação	Evidência
Navegação e menus
IMPLEMENTED / NEEDS VALIDATION
ecrãs de setup, online, conta, no HEAD
Regras, pausa, nova partida
IMPLEMENTED / NEEDS VALIDATION
InGameBar no HUD
Temas e baralhos
IMPLEMENTED / NEEDS VALIDATION
registry de baralhos no HEAD; assets em public
Música e SFX
PARTIAL
core e SFX em public; catálogo remoto só em _temp
Estatísticas
UNKNOWN
não isoladas nesta leitura
Idiomas
IMPLEMENTED / NEEDS VALIDATION
translations.ts tem pelo menos PT e EN
Conta e apagar conta
PARTIAL
UI em AccountScreen.tsx linha 225; efeito no servidor não verificado
Privacidade
PARTIAL
strings privacyPolicy; texto legal não revisto
Anúncios
desactivados salvo flag
ADS_ENABLED lê VITE_ADS_ENABLED; o manifesto remove AD_ID
Compras
NOT IMPLEMENTED
sem fluxo encontrado
Licenças de assets
IMPLEMENTED / NEEDS VALIDATION
créditos e docs/legal no HEAD; não foi feita revisão jurídica
10. Riscos e potenciais bloqueadores
Afectam o produto base solo: Continuar e densidade do HUD por resolver em runtime; landscape de telemóvel recusado de propósito (1024×600); quatro jogos com geometrias diferentes.

Afectam só o opcional: multiplayer por commit, regras possivelmente diferentes das que estão no Firebase, «Session is full» ainda lançado, vistas válidas só para Sueca.

Impedem um binário Android a partir desta árvore: ausência de node_modules e de dist. A assinatura existe só na máquina.

Dívida: GameBoard.tsx mistura geometria, DOM, Phaser e sessão; versionCode 1; keystore fora do Git (correcto como segredo, frágil como único exemplar).

Decisão do autor, não defeito: se a primeira pública inclui os quatro jogos, só Sueca, e se inclui salas.

11. Dependências entre unidades funcionais
O solo não depende do Firebase nem do sueca-ai. O multiplayer depende de Auth, das regras publicadas e do ramo joiner do GameBoard, e desliga a V3. A legalidade extraída é dependência do motor Sueca e do joiner. O Android depende do build web (dist) e do keystore local. Hearts, Spades e King não dependem do diff actual dos motores; a UI partilhada pode regressar porque os tipos de mesa foram alargados.

12. Decisões que pertencem ao autor
Âmbito da primeira versão: que jogos, se há salas, se há conta.
Se o working tree de multiplayer entra nessa versão ou fica de fora do que se constrói.
Se o landscape de telemóvel continua fechado.
Se o Continuar sobre o HUD é bloqueio de release.
Onde guardar uma cópia do keystore fora desta máquina.
13. Informação não determinada
Estado real do projecto Firebase suecao e do serviço em Render/Vercel. Se buildViewerState esconde sempre as mãos alheias em todos os ritmos de Sueca. Retoma solo ponta a ponta. Conteúdo de docs/audits/2026-12-07_COPILOT_RETOMA_01.md (não foi usado como fonte). Requisitos actuais da Play, de propósito fora desta leitura.

14. Limitações da auditoria
Só leitura de ficheiros e de Git local. Sem testes, sem browser, sem emulador, sem ADB, sem Firebase, sem installs. «Needs validation» significa que o código e os testes existem, não que a partida tenha sido jogada. Inferências estão marcadas como tal.

15. Estado Git final
Branch v2-main
HEAD 715a57c948534e18939fc7d318b6dfc19f0bbc54
34 modified, 8 untracked, index vazio
Coincide com o estado lido no início desta auditoria.

AUDIT STATUS: READ-ONLY COMPLETE CODE CHANGES: NONE GIT CHANGES: NONE