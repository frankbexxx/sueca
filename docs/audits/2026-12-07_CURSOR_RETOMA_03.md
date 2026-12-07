Os cinco documentos existem, estão legíveis e foram lidos por inteiro. A análise segue a partir deles.

1. Verificação dos cinco documentos
Ficheiro	Caminho	Existe	Legível	Tamanho	Estado
2026-12-07_COPILOT_RETOMA_01.md
E:\SUECAO\docs\audits\
sim
sim
21 708 B
FOUND
2026-12-07_CURSOR_RETOMA_02.md
E:\SUECAO\docs\audits\
sim
sim
15 498 B
FOUND
PRODUCT_VISION.md
E:\SUECAO\docs\product\
sim
sim
7 450 B
FOUND
RELEASE_01_SCOPE.md
E:\SUECAO\docs\product\
sim
sim
6 511 B
FOUND
DEVELOPMENT_RULES.md
E:\SUECAO\docs\product\
sim
sim
7 271 B
FOUND
Nenhum está vazio. DEVELOPMENT_RULES.md declara que não substitui automaticamente as regras anteriores do repositório.

2. Resumo executivo
A Release 01 está definida: Android, quatro jogos solo, PT e EN, gratuito, sem anúncios, sem contas, offline, IA local em três níveis, multiplayer visível e inactivo. O código no HEAD 715a57c tem motores e Phaser para os quatro jogos, mas não cumpre esse âmbito. A geometria V3 é só Sueca solo em portrait. O landscape de telemóvel está fechado abaixo de 1024×600, o que entra em conflito com o requisito de landscape funcional. O working tree de multiplayer está misturado na UI partilhada e não deve entrar no binário solo sem isolamento.

Não há prova de partidas completas, competência da IA, retoma exacta, estatísticas no formato aprovado, nem build Android reproduzível neste checkout (node_modules e dist ausentes). A assinatura local existe e está fora do Git.

3. Identidade e estado Git
Campo	Valor
Repositório
E:\SUECAO
Branch
v2-main
HEAD
715a57c948534e18939fc7d318b6dfc19f0bbc54
Upstream
origin/v2-main
Index
vazio
Worktrees
só E:/SUECAO
Modificados
34, todos de desenvolvimento (multiplayer, mesa, legalidade Sueca)
Untracked
10 entradas
Desenvolvimento não versionado, já conhecido: .firebaserc, firebase.json, suecaCanPlayCard.ts e teste, tableBoardState.ts e teste, viewerBoardFlow.ts.

Documentos novos do autor, não são código: as duas auditorias e docs/product/ (os três ficheiros de produto). Não há outras alterações inesperadas no git status.

4. Hierarquia documental e regras
Regras que o Cursor tem de aplicar ao trabalho futuro:

docs/product/DEVELOPMENT_RULES.md preserva a RULE 01 (resposta curta, salvo pedido explícito de relatório), a RULE AI-01 e a RULE-AI-02. Diz que, em conflito, decide o autor.
Não há AGENTS.md nem .cursor/rules/ no repositório.
Há README.md, CHANGELOG.md, docs/STATUS.md, docs/rules/ (sueca, hearts, spades, king), docs/ai/, docs/legal/, docs/OFFLINE.md, docs/ANDROID_SIGNING.md, docs/FIREBASE_MULTIPLAYER.md e roadmaps antigos em docs/plan/ (ROADMAP_TO_RELEASE.md, ROADMAP_REBASE_SEPTEMBER_2026.md, PRODUCT_ESSENTIALS.md).
Contradições por resolver pelo autor, não por um agente:

A visão pede landscape funcional e a Release 01 pede ausência de bloqueio arbitrário (R04). O código e a geometria provisória recusam landscape abaixo de 1024×600 (provisionalSceneGeometryConstants.ts linhas 135–137; calculateSceneGeometry.ts linhas 411–418).
A RULE-AI-02 aponta para uma camada comum de inteligência. A visão diz para a preservar sem reescrita antes da Release 01. Os bots por jogo continuam a ser o que corre.
docs/plan/ROADMAP_TO_RELEASE.md e prompts antigos (monetização, backend multiplayer, contas) descrevem um produto anterior. A visão de 2026-12-07 adia isso. Não foi declarado qual roadmap fica obsoleto.
A auditoria Cursor classificou PostgreSQL como potencialmente obsoleto. As regras novas proíbem essa conclusão só por o serviço não ter sido usado na auditoria.
Lacuna: DEVELOPMENT_RULES.md diz que o inventário das rules instaladas no Cursor não foi feito. Neste repo esse inventário continua vazio (sem .cursor/rules/).

5. Comparação Copilot / Cursor
Confirmado pelos dois: HEAD e branch; 34 modificados; index vazio; trabalho local é o Step 1C (vistas por lugar, UID, regras); GameBoard.tsx mistura sessão e apresentação; multiplayer força DOM; vistas locais são Sueca-only; sem execução de testes; Firebase remoto desconhecido; HUD/Continuar e o gate 1024×600 não foram corrigidos; keystore fora do Git.

Complementar: o Copilot descreve a falha de autoridade em applyHostAction.ts linhas 20–26 (seatIndex validado na regra, playerIndex usado pelo host sem os ligar) e a escrita larga de slots enquanto status === 'waiting'. O Cursor não desceu a esse ponto e mediu melhor a geometria, o Android e os quatro motores.

Divergente: o Copilot contou 7 untracked (antes dos documentos de produto e da própria auditoria Cursor). O Cursor contou 8, incluindo o relatório Copilot. Hoje são 10 entradas, por causa de docs/product/ e CURSOR_RETOMA_02. Não é divergência técnica. O Cursor trata «Session is full» como problema ainda presente; o Copilot diz que o texto também é o erro correcto de sala cheia, e que a regra de slots pode recusar reentrada quando a sessão já não está waiting. As duas leituras coexistem: o texto não prova o bug antigo, e também não o elimina.

Insuficiente: competência da IA, retoma exacta, estatísticas, catálogo visual aprovado, estado dos deploys. A classificação de PostgreSQL como legado fica sem fundamento face às regras novas.

Não investigado por nenhum: dispositivos físicos, requisitos Play actuais, limiares de IA, se o solo abre Firebase ao arrancar.

Depende de runtime: sobreposição do Continuar, densidade do HUD, PERMISSION_DENIED no projecto real, compilação depois da migração de props.

6. Matriz de requisitos da Release 01
Prioridades abaixo são proposta técnica.

ID	Requisito	Estado	Evidência	Trabalho em falta	Dependências	Prioridade	Validação
R01
Quatro jogos fiéis
PARTIAL
Motores e testes de contrato no HEAD; King em docs/rules/king.md
Partidas completas observadas; cruzar King com o documento do autor
Isolar o working tree
P0
Humana + contratos
R02
Três níveis, IA sem mãos alheias
PARTIAL
Dificuldades easy/medium/hard no estado; Sueca hard pode chamar serviço (GameBoard.tsx ~1189)
Auditar entradas dos quatro adapters; desligar hard remoto na Release 01; limiares por definir
Decisão de limiares
P0
Torneios + humano; limiar é DECISION REQUIRED
R03
Offline sem conta
PARTIAL
docs/OFFLINE.md; Firebase é lazy em getFirebaseApp (firebaseConfig.ts 50–71)
Provar arranque e partida com rede desligada; a UI de conta ainda existe
R15, R17
P0
Dispositivo, rede off
R04
UI coerente; landscape funcional
CONFLICTING
V3 só Sueca+Phaser (geometryLayoutProfile.ts 13–20); gate 1024×600
Landscape de telemóvel ou aceitar o gate; alinhar os outros três jogos
Decisão do autor sobre o gate
P0
Capturas reais
R05
Dois toques; pausa manual
UNKNOWN
Pausa na InGameBar; gesto de dois toques não confirmado nesta leitura
Verificar selecção/jogada nos quatro
R04
P0
Interacção real
R06
Animações fundamentais
PARTIAL
Rituais Sueca no HEAD; os outros jogos não foram revistos ao mesmo nível
Observar baralhar, dar, corte, jogada, recolha
Motores
P1
Visual
R07
Temas, baralhos, áudio validados
PARTIAL
Assets em public e proveniência em docs/legal/assets/
Catálogo explícito do autor; esconder o resto
Decisão do catálogo
P1
Aceitação do autor
R08
Acessibilidade de base
PARTIAL
AccessibleLocalHand.tsx existe
Contraste, alvos, informação não só por cor
R04
P1
Visual
R09
Retoma exacta
PARTIAL
saveGameSession em GameBoard.tsx ~1773; contratos Sueca
Encerramento, background e reabertura nos quatro, sem duplicar eventos
R01
P0
Dispositivo
R10
Regras, navegação, PT/EN
PARTIAL
docs/rules/; translations.ts PT e EN
Percurso real nos dois idiomas, texto = motor
R01
P0
Humana
R11
Estatísticas locais
UNKNOWN
gameHistoryStorage existe; a auditoria anterior não fechou o formato
Contagens, percentagens, dificuldade, recordes, tempo, métricas por jogo, empates
R12
P1
Partidas de referência
R12
Histórico detalhado
PARTIAL
King guarda gameHistory; formato e retenção por definir na visão
Mãos, vazas e jogadas nos quatro
Decisão de formato
P1
Consistência com o motor
R13
Consulta, exportação, eliminação
NOT IMPLEMENTED
Não há fluxo local encontrado com esses três actos
Definir e implementar sem conta
R11, R12
P1
Humana
R14
Telemetria
NOT IMPLEMENTED
Visão: mecanismo por definir
Não implementar até desenho
Decisão
DECISION REQUIRED
Prova de que não bloqueia offline
R15
Multiplayer visível e morto
CONFLICTING
OnlineScreen.tsx ainda cria/entra em salas e chama Auth
Entrada inactiva, sem ensureAnonymousAuth nem RTDB
Isolar o working tree
P0
Rede observada
R16
Reporte, sugestões, novidades
NOT IMPLEMENTED
Só previsto na visão
Desenho que não exija rede para jogar
Decisão
P1
Humana
R17
Grátis, sem anúncios, sem contas
PARTIAL
ADS_ENABLED depende de VITE_ADS_ENABLED; manifesto remove AD_ID; ecrã de conta existe
Garantir flag off e ausência de login no percurso solo
R03, R15
P0
Build de release
R18
Estabilidade
UNKNOWN
Testes existem; não foram corridos
Sem defeitos bloqueantes; limites por acordar
Quase todos
P0
Físico + testes
R19
Distribuição Android
INCOMPLETE
applicationId com.suecao.cardgames; SDK 22/34/34; AGP 8.2.1; versionCode 1; sem node_modules nem dist
Restaurar deps, AAB assinado, Play
Investigação Play
P0
Build + dispositivos
Fora de lançamento, e por isso não entram como P0: multiplayer activo, contas, anúncios, Especialista, ES, IA remota obrigatória, tutoriais.

7. Estado e trabalho necessário por jogo
Comum aos quatro: isolar a UI do working tree; confirmar dois toques e pausa; retoma; regras no ecrã em PT e EN; três dificuldades locais sem cartas adversárias; estatísticas e histórico; portrait jogável; decidir o landscape; catálogo visual único. O GameBoard.tsx é o ponto de regressão cruzada.

Sueca: motor, ritual e IA local são os mais avançados. Falta validar a partida inteira, o hard sem serviço remoto, e a mesa V3 (Continuar e HUD). A função suecaCanPlayCard está só no working tree; no HEAD a legalidade ainda está dentro de Game.ts.

Hearts: motor e smoke de partida no HEAD; passagem de cartas é específica. Geometria DEFAULT. A migração de props no working tree pode afectar a passagem sem ter sido executada.

Spades: leilão e blind nil no motor. O teste local de blind nil só adapta props. Não há vista multiplayer válida para Spades nas regras locais, o que é irrelevante se a Release 01 não abre salas.

King: variante portuguesa e festas têm suite própria e docs/rules/king.md. Não substituir variantes. Geometria DEFAULT. Continuar de festa é outro CTA que não o de vaza.

IA: a RULE-AI-02 e o catálogo de 2026-05-31 continuam direcção, não trabalho obrigatório de reescrita. A Release 01 avalia os adapters que já jogam. Não proponho trocar a arquitectura.

8. Estratégia de preservação do multiplayer
O risco demonstrado é o GameBoard.tsx monolítico. Uma feature flag em cima desta árvore suja deixaria a apresentação solo dependente de código não validado.

Recomendação, não executada: gravar o working tree inteiro numa branch de preservação (os 34 ficheiros e os 7 de desenvolvimento), sem o misturar com documentos de produto se o autor os quiser noutro commit. A linha da Release 01 parte do HEAD 715a57c. Só se reintegra o que for provado útil ao solo, em mudanças pequenas, com testes. A entrada multiplayer no produto de release é um ecrã ou acção inactiva, sem importar ensureAnonymousAuth nem abrir RTDB. getFirebaseApp já é lazy; o problema é chamá-lo a partir do lobby actual.

Alternativas, piores como plano principal: flag no tree sujo (reversível, mas o solo herda o diff); integrar tudo e esconder o lobby (preserva o trabalho no mesmo sítio e contamina a release); apagar o trabalho (proibido pela visão).

Nada disto foi feito. Não houve branch, stash, nem alteração de ficheiros.

9. Arquitectura e modularidade
Motores por jogo existem e a UI não deve duplicar regras. A extracção suecaCanPlayCard aproxima-se disso, mas está por commit. A IA é sobretudo bot por jogo, com a camada comum como direcção. Phaser é o renderer de omissão; o DOM mantém-se, como as regras pedem, até a substituição estar validada. Persistência solo existe à parte do Firebase. O multiplayer está acoplado ao mesmo GameBoard da mesa solo: isso é risco relevante para a Release 01, não motivo para reescrever o projecto. Refactor futuro: partir o GameBoard quando a release solo estiver estável. Stack mantida: React, TypeScript, Phaser, Capacitor. Nenhuma alternativa é decisão.

10. Android Release Readiness
Trabalho técnico, por ordem: restaurar dependências; build web para dist; sync Capacitor; APK de teste; AAB com o keystore já presente e não aberto; instalação por cima da versão anterior; lifecycle, offline, permissões (INTERNET, anúncios removidos no manifesto), assets e ecrãs pequenos, grandes e tablet. versionCode 1 / versionName 1.0 não são o nome da Release 01. O AVD Suecao_API34 mantém-se intocado. Emulador não substitui o telemóvel do autor. Requisitos Play actualizados são dependência externa, ainda não investigada.

11. Infraestrutura e custos
Necessário ao produto solo: o APK e os assets locais. Necessário ao desenvolvimento: Node, Android SDK, Gradle, o AVD, a assinatura. Telemetria: não definida, logo não necessária até decisão. Fases futuras: Firebase, Render/sueca-ai, Vercel, contas. Potencialmente dispensável na Release 01: qualquer chamada a esses serviços durante o jogo. Estado desconhecido: se estão ligados e a gerar custo. Não proponho desligá-los sem autorização. O solo não deve iniciar Auth nem RTDB; a IA hard da Sueca não deve depender de POST /play.

12. Dados, privacidade e licenças
Há gravação local de sessão e algum histórico (King, gameHistoryStorage). Não há, demonstrado, exportação nem eliminação pelo utilizador no formato de R13. Sem conta está alinhado com a visão; o ecrã de conta existente tem de ficar fora do percurso. Telemetria não está desenhada. Textos em docs/legal/ e proveniência de baralhos existem; isto não é parecer jurídico nem prova de que o catálogo de release está fechado. Música e SFX de public precisam da lista aprovada pelo autor. Investigação externa: Play, privacidade da distribuição, licenças que o autor ainda não tenha aceite.

13. Inventário de unidades de trabalho
ID	Objectivo	Âmbito	Componentes	Dependências	Risco	Aceitação proposta	Validação	Físico	Decisão
U01
Preservar o WIP
Branch com os 34+7
Git, sem mexer no código ainda
Autorização
Perder o tree se se limpar antes
Branch contém o diff actual
git diff contra o HEAD
não
sim, para criar a branch
U02
Linha solo limpa
Release a partir do HEAD
GameBoard, lobby
U01
Reintegrar de mais
Solo não chama Firebase
Rede desligada
sim
não
U03
Entrada multiplayer morta
R15
Ecrã online
U02
Ligação acidental
Sem Auth/RTDB
Proxy ou avião
sim
texto da mensagem
U04
Quatro partidas fiéis
R01
Motores
U02
Regressão cruzada
Partida completa por jogo
Humana
sim
King, se houver dúvida
U05
IA local três níveis
R02
Adapters
U04
Hard remoto
Sem mãos alheias; sem /play
Torneio + humano
não
limiares
U06
Dois toques e pausa
R05
Mesa
U04
Jogada involuntária
Testes de gesto
Humana
sim
não
U07
Landscape
R04
Geometria
Decisão
Partir a V3
Portrait intacto; landscape jogável ou excepção escrita
Capturas
sim
sim
U08
Continuar e HUD
Qualidade Sueca
GameActions, HUD
U07
Sobreposição
Autor vê a mesa
Captura
sim
se bloqueia release
U09
Retoma
R09
saveGameSession
U04
Duplicar vazas
Mesmas cartas e vez
Kill/reopen
sim
não
U10
Regras e PT/EN
R10
i18n, docs/rules
U04
Texto ≠ motor
Dois percursos
Humana
não
não
U11
Histórico e estatísticas
R11–R13
storage
U09
Formato
Consulta, exportação, apagar
Partidas padrão
não
formato e retenção
U12
Catálogo visual/som
R07
public, legal
Autor
Asset fraco na loja
Lista fechada
Olho e ouvido
sim
sim
U13
Sem ads nem conta
R17
features, Account
U03
Flag ligada
Build release limpo
Inspecção
sim
não
U14
Android interno
R19
Capacitor, Gradle
U02, U13
SDK 34 vs Play
APK assinado instala
Dispositivos
sim
não
U15
Play fechado/público
R19
conta Play
U14, investigação externa
Política
Checklist oficial
Consola
sim
países e marca
Paralelo possível depois de U02: U04 com U10 e U12; U14 só depois de U13 e de um web dist estável. U07 bloqueia estimativa visual. U11 bloqueia estimativa até haver formato.

14. Dependências críticas
U01 antes de qualquer limpeza do tree. U02 antes de polir solo. Decisão do landscape antes de fechar R04. Limiares de IA antes de declarar R02 aceite. Investigação Play antes de U15. Backup do keystore antes de tratar a assinatura como pronta para a loja.

15. Potenciais bloqueadores
O diff misturado, se for construído tal como está. O gate de landscape contra R04, até o autor escolher. Ausência de node_modules e dist. Hard da Sueca a depender da rede. Lobby que autentica. Retoma não demonstrada. Requisitos Play desconhecidos. Nenhum destes foi medido em execução nesta tarefa.

16. Decisões necessárias do autor
Autorizar a branch de preservação. Confirmar se o gate 1024×600 cai ou se o landscape de telemóvel fica de fora, por escrito, alterando R04. Limiares de IA e de desempenho. Catálogo de baralhos, temas e áudio. Formato e retenção do histórico. Texto da entrada multiplayer inactiva. Se o Continuar/HUD bloqueia a primeira submissão. Marca e países, quando forem para a ficha da loja. Se PostgreSQL, Firebase, Render e Vercel se mantêm ligados durante o desenvolvimento.

17. Investigações externas necessárias
Requisitos actuais da Google Play (SDK alvo, política de dados, anúncios, contas). Licenças ainda não aceites pelo autor. Custo real dos serviços já configurados, sem os desligar. Nada disto foi pesquisado aqui.

18. Limitações da análise
Leitura de documentos e de código. Sem testes, builds, emulador, ADB ou serviços remotos. As prioridades P0/P1 são proposta. «PARTIAL» significa código ou documento presente, não funcionalidade aceite.

19. Recomendação técnica para o roadmap
A ordem que os documentos suportam é: preservar o multiplayer intacto, construir a Release 01 a partir do HEAD, fechar offline e os quatro solos, e só então o binário Android. O landscape e os limiares de IA são as duas decisões que mais alteram essa ordem. O roadmap com datas fica com o autor e o ChatGPT.

20. Estado Git final
Branch v2-main, HEAD 715a57c948534e18939fc7d318b6dfc19f0bbc54, 34 modified, 10 untracked, index vazio. Igual ao início desta leitura.

AUDIT STATUS: READ-ONLY COMPLETE CODE CHANGES: NONE DOCUMENTATION CHANGES: NONE GIT CHANGES: NONE