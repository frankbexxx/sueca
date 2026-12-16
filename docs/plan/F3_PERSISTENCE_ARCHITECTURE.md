# SUECÃO — Arquitectura de persistência F3

**Versão:** 1. **Data:** 2026-12-13. **Esquema:** `suecaoPersistence` versão 1.

Decisões aprovadas pelo autor. A fundação está implementada. F3.2A endurece o escritor, a associação dos Pins legados e as falhas de armazenamento. F3.3 grava a partida solo nova. F3.4 retoma essa partida em pausa. F3.4A torna essa retoma perceptível e imediata. F3.4B dá prioridade ao diálogo de recuperação sobre os painéis de decisão. F3.4C grava o Pin e confirma-o só depois da escrita. Em 2026-12-14 o autor aceita visualmente F3.3 e F3.4, 10/10, em Chromium a 360×707. Essa prova não certifica as estatísticas. Nenhum jogador deverá ter de compreender a arquitectura técnica da aplicação para conseguir jogar. F3.5, F3.5A e F3.5B estão aceites pelo autor na validação funcional do cenário de Sueca. Um resultado antigo ambíguo fica fora dos totais e preservado. Em 2026-12-15, F3.6A fecha a prova Web: migração no arranque, preservação legada, quarentena, conflito de sessão ocupada, um escritor e substituição na mesma transacção. F3.6A.1 PASS, F3.6A.1R PASS e F3.6A.2 PASS WITH RESERVATIONS. F3.6B gera a APK Experimental 03. F3.6C tem aceitação física do autor, PASS WITH RESERVATIONS. A auditoria F3.7 e a reauditoria ficam concluídas. Em 2026-12-15 a F3 fica encerrada com reservas. A Experimental 04 está aceite para utilização experimental. A distribuição geral não está autorizada. A publicação não está pronta.

Pin, neste documento, é um snapshot fixado de uma partida. Não é um código de segurança. O seu uso é facultativo. Não há autenticação nem conta.

## Decisões

| Id | Decisão | Estado |
|---|---|---|
| D01 | King normal e King Sintético têm sessões independentes. | Implementado. A partida solo nova usa a ranhura da modalidade. |
| D02 | Spades normal e Spades Nil têm sessões independentes. | Implementado. Igual a D01. |
| D03 | Substituir uma partida guardada exige confirmação. | Implementado para uma partida em curso. Um snapshot terminal fica guardado e não é substituído. |
| D04 | A retoma começa em pausa manual. | Implementado. Nada joga até Retomar. |
| D05 | Abandonar não conta como derrota. | Implementado. A substituição confirmada abandona a partida anterior. Cancelar não escreve. |
| D06 | A migração copia e preserva a origem. | Aprovado e implementado. Desde 2026-12-15 corre no arranque, antes de criar, retomar ou fixar, excepto nas fixtures DEV. No OPPO, a actualização da APK 03 migrou os dados reais observados. A aceitação é visual e com reservas. Não houve comparação byte a byte. |
| D07 | Há contador e registo mínimo de abandono. | Implementado no registo. A apresentação detalhada fica em F6. |
| D08 | Vitória partilhada conta como vitória do lugar local. | Implementado no King. Um `tiedSeats` que inclui o lugar local conta uma vitória e uma vitória partilhada. |
| D09 | Há seis Pins independentes. | Aprovado e implementado na base nova. |
| D10 | Estatísticas por modalidade e globais. | Implementado nos contadores. A base legada não se reparte. A apresentação detalhada fica em F6. |
| D11 | Os temporizadores da fase reconstroem-se depois de Retomar. | Implementado. O prazo absoluto do Hearts não autoriza avançar durante a pausa. O tempo restante arma-se em Retomar. |
| D12 | IndexedDB é o armazenamento principal da partida. | Implementado para a partida solo nova. Uma partida já migrada não volta a aparecer como segunda sessão jogável. Uma origem ainda não migrada, ou ambígua, continua visível. As preferências ficam em `localStorage`. |
| D13 | Os contadores ficam em F3. A apresentação fica em F6. | Aprovado. |
| D14 | Há um único escritor. | Revisto em 2026-12-14. A retoma pedida pelo jogador assume a escrita de imediato e invalida o epoch anterior. A inactividade, a pausa e o background não retiram a autorização. O pulso detecta uma instância abandonada e não bloqueia a retoma. |
| D15 | O Pin conserva o `matchId`. | Aprovado e implementado. Restaurar o Pin aumenta a revisão. |
| D16 | Uma falha persistente de gravação pausa e permite retry. | Implementado na partida solo integrada. A transacção falhada não avança a revisão. O retry grava o snapshot pendente e não repete a jogada. |

## Identidade

Cada partida recebe um UUID no início. A identidade guarda `matchId`, `modalityId`, `schemaVersion`, `revision`, `createdAt`, `updatedAt` e `lifecycleStatus`. O resultado não faz parte da identidade. A revisão só aumenta. Uma escrita com revisão antiga é rejeitada. O Pin guarda a mesma identidade e a revisão do snapshot. Restaurar esse snapshot escreve uma revisão nova, superior à mais alta já usada.

## Modalidades

`sueca`, `hearts`, `spades-normal`, `spades-nil`, `king-normal`, `king-synthetic`. Cada uma corresponde a um `rulesPresetId` já existente. Os presets e as regras não mudam. Uma config sem preset, com preset desconhecido, com `king-simplified`, ou com variante e preset em desacordo, não é convertida.

O arquivo antigo tem uma ranhura por variante. A migração coloca essa ranhura na modalidade indicada pelo preset. A outra modalidade do mesmo jogo fica vazia. Não se inventa a partida que não estava guardada.

## Armazenamento

Base `suecaoPersistence`, versão 1. Object stores: `matches`, `activeSessions`, `pinnedSessions`, `completions`, `abandons`, `statistics`, `migrationLedger`, `meta`.

A conclusão e o abandono do mesmo `matchId` são exclusivos e escrevem-se na mesma transacção que fecha a sessão e actualiza a projecção. Não há journal de operação pendente. Se a transacção aborta, a revisão anterior permanece e nenhum resultado é acrescentado. Uma fase terminal gravada antes da conclusão exigiria uma versão nova do esquema.

As estatísticas novas estão em `byModality`. Os totais antigos copiam-se uma vez para `legacyBaseline` e não se repartem por King normal e Sintético, nem por Spades normal e Nil. Uma segunda migração não substitui essa base.

O histórico, as preferências, os Pins antigos, as sessões antigas e a Card Intelligence não são apagados. A migração recebe uma cópia explícita. Não lê nem escreve o `localStorage` do autor por si. O arranque da aplicação não a chama.

## Escritor

O meta-registo `writer` tem `writerId`, `epoch` e `heartbeatAt`. O `epoch` é o token de fence: cada escrita tem de o apresentar, e a comparação não depende do relógio. Uma retoma explícita lê a revisão mais recente e passa o epoch para a instância que o jogador escolheu, na mesma transacção. A instância anterior deixa de gravar, mesmo que a revisão coincida. Não volta a tomar o controlo por si. Uma gravação normal não toma o controlo de outra instância. O pulso renova-se enquanto a instância está aberta, incluindo pausa e background. Um pulso antigo, por si, não invalida quem ainda tem o epoch. Serve para uma instância abandonada poder ser substituída quando se abre outra partida. A interface não fala de separadores nem de escritores.

## Pins legados

A sessão antiga e o Pin antigo partilham `matchId` só quando o estado guardado é o mesmo. O instante, o nome dos jogadores e a pontuação, por si, não chegam. Se os dois existem e o estado difere, a associação é ambígua: as duas origens ficam guardadas, com `matchId` distintos, e o relatório marca `pin-association-ambiguous`. Esse Pin não entra nas estatísticas. Concluir ou abandonar essa partida é recusado enquanto a ambiguidade se mantiver. Restaurá-lo com confirmação abandona a outra sessão activa, sem a contar como derrota, e passa a ser a partida que pode ser concluída uma vez.

## Falhas de armazenamento

Uma transacção abortada, uma quota excedida, uma abertura rejeitada ou uma base bloqueada não avançam a revisão. A última revisão confirmada mantém-se. Uma partida real não passa para o arquivo em memória. Esse arquivo fica para testes e para fixtures DEV.

## Isolamento

`devFixtureBlocksUserDataWrites` continua a ser a autoridade. Com fixture, a abertura da base devolve um arquivo em memória e não chama `indexedDB.open`. Não migra, não grava sessões, não cria Pins, não regista conclusões e não altera estatísticas nem Card Intelligence no armazenamento real.

## O que a F3.3 faz

Uma partida solo nova, fora de fixture e fora da retoma legada, usa um coordenador. A identidade nasce na primeira gravação. As fronteiras regulamentares seguintes gravam revisões ordenadas, sem debounce. `visibilitychange`, `pagehide`, a saída voluntária, o Android Back e a folha final do King pedem a mesma gravação. A durabilidade não depende desses eventos. Uma escrita começada no fecho da página não fica garantida.

Uma partida integrada não grava a sessão nem o Pin em `localStorage`. A migração não corre no arranque e não foi aplicada aos dados reais. Pins ambíguos ficam guardados e não jogáveis.

A conclusão da fundação não é chamada. O fim da partida continua a escrever o resultado uma vez no histórico e nas estatísticas já existentes. O snapshot final fica na sessão activa.

## O que a F3.4 faz

O Continuar lista as seis modalidades activas em IndexedDB e mantém as sessões legadas à vista. Uma sessão terminal não é oferecida como partida jogável. A retoma usa o mesmo `matchId`. Não cria outra identidade.

A sequência é: identificar a modalidade, ler o snapshot, validar identidade e esquema, adquirir o escritor, reconstruir o motor, activar a pausa manual, reconstruir a mesa e esperar por Retomar. Só depois volta o fluxo regulamentar. Nenhuma IA, temporizador ou callback corre antes disso.

O prazo de troca do Hearts deixa de ser um instante absoluto durante a pausa. Um instante já expirado não avança a fase. O tempo restante, se existir, arma-se quando o jogador carrega Retomar.

Um Pin anterior pede confirmação. A revisão aumenta e o `matchId` mantém-se. A mesa abre em pausa. Um Pin terminado, abandonado ou ambíguo não é jogável e não escreve estatística. Uma gravação inválida fica guardada.

As classes da transição são: A, partida activa; B, terminal com resultado legado já associado a este `matchId`; C, terminal sem essa evidência; D, abandonada. O histórico actual não guarda `matchId`. A presença do resultado no snapshot não prova que ainda não foi contabilizado. F3.5A arquiva esse caso, liberta a modalidade e não soma estatísticas. O resultado associado a este `matchId` também não soma. Um resultado criado no caminho actual, que não escreve o histórico legado, conclui uma vez.

A migração continua fora do arranque e fora dos dados reais. Os testes usam um perfil isolado. Uma falha de abertura não cai para memória.

## O que a F3.4A faz

Em 2026-12-14 o autor retomou uma Sueca real: jogo 1, terceira vaza terminada, NÓS 15, ELES 21, trunfo 6 de Copas, sete cartas, pausa auto activa. A partida voltou. A indicação para continuar era só o triângulo de pausa. Depois de retomar, a mesa avançou de vaza e mostrou uma mensagem de outro separador. A causa no código é o prazo de 15 segundos: durante a pausa não há gravação, o pulso não se renova, e a escrita seguinte trata esse prazo como perda de autoridade. Não é preciso um segundo separador.

A mesa recuperada abre em pausa e mostra «Partida recuperada», «Continua exactamente onde ficaste.» e o botão «Retomar partida». Esse botão confirma a autoridade, termina a pausa da recuperação e rearma os temporizadores. Não começa a vaza seguinte. A pausa auto continua a decidir se a vaza terminada avança sozinha. O controlo manual de pausa mantém-se.

Se outra instância ficou com a escrita, a mesa anterior diz «Esta mesa parou de gravar» e oferece «Retomar aqui», que carrega a revisão mais recente. A mesma frase serve a Web e a WebView Android. Não há um segundo protocolo de concorrência no Android.

F3.5 grava a conclusão. F3.6 valida no browser de jogo e no Android. F3.7 é a auditoria independente. Os fechos posteriores estão em «Fecho de F3.5», «Fecho de F3.6A» e «F3.6B e fecho de F3.6C».

## O que a F3.4B faz

Em 2026-12-14 o autor viu a Sueca e o Hearts recuperados. No Spades normal, durante a licitação, o painel de bid ficava sobre «Partida recuperada» e o botão «Retomar partida» não se conseguia premir. A folha de decisão usa uma camada acima do diálogo. A correcção não troca essa camada: enquanto o diálogo de recuperação, ou outro diálogo bloqueante, está aberto, as folhas de decisão não são montadas. A decisão pendente permanece no motor. A IA e os temporizadores continuam parados. Depois de «Retomar partida» a folha da fase recuperada volta. A aceitação visual do conjunto fica no fecho de F3.3 e F3.4.

Na mesma data o autor viu a mesa Phaser do Spades normal arrancar com compressão horizontal extrema. Um reload corrigiu a geometria. Fica registado para F4. Esta correcção não altera geometria.

## O que a F3.4C faz

Em 2026-12-14 o autor carregou no Pin durante uma Sueca. Não houve confirmação e, depois de recarregar, Fixadas dizia «Nenhuma partida fixada.» O ícone abria um diálogo de confirmação no fim do gesto; o clique seguinte caía nesse diálogo e cancelava-o antes de ser visível. Nada era escrito.

O Pin grava a mesa actual e só depois mostra «Partida fixada com sucesso.» A mensagem desaparece sozinha. Se a escrita não fica confirmada, a mensagem é de falha e não de sucesso. Continuam seis Pins independentes, o mesmo `matchId` e a confirmação antes de voltar a um snapshot anterior.

## Fecho visual de F3.3 e F3.4

Em 2026-12-14 o autor aceita o comportamento visto em Chromium, viewport 360×707, nas dez verificações: Sueca, Hearts, Spades normal, Spades Nil, King normal na viragem e nos negativos, King Sintético, coexistência das seis sessões, cancelamento da substituição, retoma de Pin e substituição efectiva. O Pin jogável da partida abandonada não aparece. As quatro sessões legadas continuam disponíveis.

Esta aceitação é visual. A regressão documentada, 299 ficheiros, 2353 testes passados e 1 ignorado, com TypeScript, build e `git diff --check`, não foi repetida neste fecho e não substitui a prova visual. Nenhuma das duas certifica a integridade interna das estatísticas. F3.6 continua por fazer.

## O que a F3.5 faz

A conclusão de uma partida solo nova deixa o histórico legado e passa por uma transacção. Essa transacção valida o `matchId`, o epoch e a revisão, grava o estado terminal, cria um `CompletionRecord`, actualiza os contadores, marca a partida como concluída, liberta a sessão e invalida o Pin desse `matchId`. Uma segunda conclusão do mesmo `matchId` devolve o registo existente. Dois resultados iguais com `matchId` diferente contam duas vezes. A impressão digital do resultado deixa de ser a identidade IndexedDB.

Uma transacção falhada não avança a revisão, não cria o registo e não soma estatísticas. O resultado pendente pode ser repetido. Se o registo já existe, não se liquida outra vez.

Classe A permanece activa. Classe B, com um registo legado cujo identificador é este `matchId`, liberta a modalidade e não soma outra estatística. Um snapshot terminal sem essa associação fica com contabilização desconhecida: F3.5A arquiva-o, conserva o snapshot e não soma partida concluída, vitória, derrota, abandono nem vitória partilhada. A modalidade fica livre e o Pin desse `matchId` deixa de ser jogável. Uma partida criada neste caminho traz autoridade própria e, se o motor tiver resultado, conclui uma vez. Classe D mantém o abandono. Uma partida marcada concluída pela etapa anterior, sem `CompletionRecord` e sem sessão, não é inventada e não é importada. A migração dos dados reais não corre.

O abandono confirmado cria um `AbandonRecord`, soma o contador próprio e não soma vitória, derrota nem partida concluída. Cancelar a substituição não escreve. O Pin da partida abandonada ou concluída deixa de ser jogável.

Os contadores novos são por modalidade: concluídas, vitórias, derrotas, abandonos e vitórias partilhadas. Os ecrãs existentes somam esses contadores aos totais legados, sem repartir a base antiga. O limite da lista não é o total. O detalhe novo fica para F6.

O fecho de F3.5 está acima. A prova Web posterior está em «Fecho de F3.6A». A APK e a aceitação física estão em «F3.6B e fecho de F3.6C».

## O que a F3.5A faz

Um snapshot terminal gravado antes desta conclusão pode já estar nos totais legados. O histórico não guarda o `matchId`, por isso o resultado dentro do snapshot não chega para provar que ainda não foi contabilizado. Não se associa por nomes, pontuação, datas ou texto.

Se o histórico legado tem este `matchId`, a modalidade liberta-se e as estatísticas não aumentam. Se a partida foi criada no caminho actual, que não escreve o resultado legado, a conclusão transaccional corre uma vez. Nos outros casos terminais o snapshot fica arquivado com estado de reconciliação, a modalidade liberta-se, o Pin deixa de ser jogável e nenhum contador aumenta. Repetir ou recarregar não soma. Os registos antigos mantêm-se.

O jogador não escolhe se a partida já foi contabilizada e pode começar outra de imediato. A migração dos dados reais não corre. A aceitação está no fecho de F3.5.

## O que a F3.5B faz

Os totais do ecrã já somavam as conclusões novas. A frase «Ainda não jogaste» continuava a depender só da data legada, que esta conclusão não escreve. A frase passa a usar a data mais recente entre essa marca e as conclusões. Sem nenhuma das duas, a frase de ausência mantém-se. O desenho de três colunas fica para F6 e não é aplicado aqui.

## Fecho de F3.5

Em 2026-12-14 o autor aceita F3.5, F3.5A e F3.5B. A validação funcional cobre totais iniciais a zero, a conclusão regulamentar da Sueca, um único resultado no histórico, 1 partida e 1 vitória, reload sem duplicação, partida nova e a informação da última partida. A regressão documentada, não repetida neste fecho, é 302 ficheiros, 2384 PASS, 1 skipped, TypeScript, build e `git diff --check`.

A reconciliação conservadora pode deixar um resultado antigo ambíguo fora dos totais. O snapshot e os registos antigos mantêm-se. A apresentação dos indicadores em três colunas horizontais fica para F6: Partidas, Vitórias e Taxa de vitória, com o título acima do valor e os valores destacados e centrados.

A migração dos dados reais e a validação física no Android continuam pendentes. Em 2026-12-14 a F3.6 não estava iniciada. O arranque posterior está em «F3.6A.1», a correcção da substituição em «F3.6A.1R» e o fecho Web em «Fecho de F3.6A».

Reservas mantidas e acrescentadas, sem implementação: compressão horizontal intermitente da mesa Phaser ao iniciar Spades normal; painel de Spades demasiado grande; sobreposição de Blind Nil e «Ver mão»; contador do King Sintético de vaza 9 para 8 e depois para 10, com pontuação correcta após liquidação e causa por determinar; simplificação de textos técnicos; apresentação das sessões guardadas. As reservas anteriores de F2 e de F4 mantêm-se.

## F3.6A.1

Em 2026-12-15 a migração corre no arranque da aplicação, antes de criar, retomar ou fixar uma partida. É uma transacção. Repetir o mesmo arquivo não cria outra partida. Uma transacção interrompida não fica marcada como concluída e não abre um arquivo em memória. Duas instâncias usam o escritor único. As fixtures DEV, incluindo `devFinal` e a mesa de validação do autor, não migram.

A leitura inicial copia os bytes. Um JSON inválido, um envelope inválido, um esquema desconhecido, uma modalidade ambígua, um snapshot sem estado ou um estado regulamentar inválido ficam no ledger, com o valor original. Não apagam os outros registos e não inventam campos. A origem em `localStorage` mantém-se. Os dados reais do autor não foram migrados. Esta prova usa perfis Chromium isolados.

Se já existe uma sessão nova da mesma modalidade, a migração não a substitui. O snapshot legado fica no ledger, com o conflito `slot-occupied`. Não soma abandono nem derrota. Não associa por nomes, datas ou pontuação. Uma partida já concluída ou abandonada não volta a ser importada.

A partida migrada passa a ter uma escrita. O caminho legado deixa de ser uma segunda sessão jogável dessa partida. Uma origem ambígua continua preservada e não é duplicada na repetição. A base legada das estatísticas sela-se uma vez. Os ecrãs somam os contadores novos a essa base e não voltam a somar a base.

A frase junto dos totais usa uma partida concluída. Começar uma partida deixa de escrever `lastPlayedAt`. A metadata já guardada mantém-se. Os contadores não são alterados para corrigir a frase. O desenho de três colunas fica em F6.

Enquanto o catálogo IndexedDB não foi lido, Continuar mostra «Aguarde…». «Nenhuma partida guardada.» só aparece depois dessa leitura. O menu Histórico não foi redesenhado.

`ritualDebug` é o passo de diagnóstico do ritual de distribuição da Sueca. Em desenvolvimento, `?ritualDebug=1` avança a apresentação e pode alterar o estado da mesa; a gravação, se a partida estiver integrada, é a gravação normal. Não escreve o arquivo por si. Numa build de produção a consulta é ignorada.

A retoma continua a chamar a pausa do motor e a reter a IA, as decisões e o temporizador da distribuição até «Retomar partida». A sonda de F3.6A mediu a ausência do botão «Pausar» e um segundo sem mutações. Esse botão é o comando para entrar em pausa. Durante a recuperação o comando visível é «Retomar partida». A ausência de mutações durante um segundo não é a prova.

A implementação está no código. A validação Web desta etapa está em `E:\SUECAO_EVIDENCE\2026-12-15\F3.6A.1\`. A revalidação V01–V25 está no fecho de F3.6A.

## F3.6A.1R

Em 2026-12-15 a substituição confirmada de uma sessão migrada falhou na aplicação. O teste isolado passava porque pedia a substituição já confirmada. Na build de produção, depois de recarregar, a fechadura do escritor da página anterior continuava viva. Começar pedia essa fechadura antes de ler a sessão. A mesa respondia «Esta mesa parou de gravar» e o `matchId` ficava igual.

A leitura da sessão passou a acontecer antes do pedido de escritor. Uma partida activa sem confirmação mostra «Partida já guardada» e não toma a fechadura. A confirmação abandona a partida anterior, invalida o Pin dessa partida, cria outro `matchId` e toma o escritor na mesma transacção. Uma transacção falhada mantém a sessão anterior e a fechadura anterior. Uma instância que ainda grava só perde a autoridade quando a substituição é confirmada.

O snapshot de retoma pode continuar com `isPaused` falso. A progressão, a IA e o temporizador da distribuição ficam retidos até «Retomar partida». Esse comportamento mantém-se.

A prova Web está em `E:\SUECAO_EVIDENCE\2026-12-15\F3.6A.1R\`. Chromium isolado, viewport 360×707, build de produção. Inclui a substituição de uma sessão criada em IndexedDB, sem migração.

## Fecho de F3.6A

Em 2026-12-15 a prova Web fica registada: F3.6A.1 PASS, F3.6A.1R PASS e F3.6A.2 PASS WITH RESERVATIONS. A migração automática corre no arranque e conserva os bytes de origem. Um registo ilegível fica em quarentena. Uma sessão da mesma modalidade já ocupada não é substituída. A escrita tem uma autoridade. A substituição confirmada abandona, invalida o Pin, cria outro `matchId` e toma o escritor na mesma transacção.

A conclusão regulamentar foi feita na aplicação, em build de produção, a partir de um snapshot do motor perto do fim de uma Sueca. A última carta mostrou o resultado. O histórico e as estatísticas reflectiram essa conclusão depois de carregarem. O reload não duplicou o resultado. Uma partida nova começou sem sessão terminal jogável. O encerramento abrupto devolveu a última revisão confirmada. Com a aplicação já carregada, uma jogada offline gravou.

A regressão documentada, não repetida neste fecho, é 303 ficheiros, 2406 PASS, 1 skipped, TypeScript PASS, build PASS e `git diff --check` PASS. A APK e a migração observada no OPPO estão em «F3.6B e fecho de F3.6C». A F3 global não está concluída.

Reservas Web, sem implementação: licitação de Spades parcialmente demonstrada na Web; vitória partilhada do King não jogada até à conclusão na aplicação real; falha de quota injectada só em desenvolvimento; histórico pode aparecer vazio antes de carregar as conclusões; `ritualDebug` permanece no bundle e o controlo não abriu na Web. As reservas de F2, F4 e F6 mantêm-se. A evidência está em `E:\SUECAO_EVIDENCE\2026-12-15\F3.6A.2\`.

## F3.6B e fecho de F3.6C

F3.6B, 2026-12-15, gera a APK release `1.0-exp.3`, `versionCode` 3, a partir de `dd9ed1323738a650e5c1f633609b3e31930a6c86`, com o certificado das APK anteriores. SHA-256 `6700be3308be8e7c7c1d59b163c092a4dbcafe829bf47677bb728b76384270f1`. O ficheiro está em `E:\SUECAO_BUILDS\experimental\SUECAO-1.0-exp.3-dd9ed13.apk`.

F3.6C, no mesmo dia, tem aceitação física do autor no OPPO Reno13 5G (CPH2689): PASS WITH RESERVATIONS. A actualização da APK 02 usou `adb install -r`, sem desinstalação e sem limpeza de dados. A migração dos dados reais preservou a sessão Hearts, o histórico King, as estatísticas e as preferências observadas. A retoma, a gravação, o encerramento forçado, o reinício, o arranque a frio offline, o jogo offline e a recuperação offline foram vistos. As seis modalidades reapareceram com o diálogo de recuperação. Os totais não mostraram duplicação visível.

Esta aceitação é visual. Os testes automatizados da F3.6A não foram repetidos. A auditoria independente é a F3.7 e não está iniciada. Não há durabilidade absoluta declarada. Não houve backup independente nem comparação byte a byte no aparelho. Não há, neste repositório, as imagens validadas pelo autor. O relatório está em [../audits/2026-12-15_F3.6C_ANDROID_VALIDATION.md](../audits/2026-12-15_F3.6C_ANDROID_VALIDATION.md).

Reservas novas de F4, sem implementação: F4-RECOVERY-TRANSIENT e F4-CARD-RENDER-QUALITY. A primeira pede à F3.7 que verifique o motor, a identidade, o estado e a persistência antes de a tratar como só visual. A segunda toma a viragem do Rei de Copas como referência mínima de nitidez da mesa Phaser. Os painéis de Spades mantêm-se. A F3 global continua em curso. A APK não está pronta para distribuição.

## F3.7R1

O veredicto original da auditoria, no mesmo dia, é P0 0, P1 0, P2 2, P3 1, com F3.7 PASS WITH RESERVATIONS. Esse registo não é reescrito.

A correcção posterior separa partida nova e partida recuperada. O snapshot persistido é resolvido e a autoridade é tomada como em D14. O adapter restaurado não passa por `initialize`. Na Sueca, `Game.restore` não cria baralho nem consome `Math.random`. A mesa não é montada enquanto o modelo não é esse snapshot. Uma falha de retoma não abre outra partida. O `matchId` não muda. Não há segunda autoridade. A escrita do escritor é a aquisição da autoridade, não uma jogada.

A metadata legada da última partida fica como está. Não se inventam conclusões antigas. Os contadores e o desenho das estatísticas não mudam. A reserva continua em F6.

A evidência externa é opt-in, com `F37R1_EVIDENCE=1`, em `E:\SUECAO_EVIDENCE\2026-12-15\F3.7R1\`. O relatório está em [../audits/2026-12-15_F3.7_INDEPENDENT_AUDIT.md](../audits/2026-12-15_F3.7_INDEPENDENT_AUDIT.md). A F3 global continua em curso. A APK 03 não contém esta correcção.

## F3.7R2 e F3.7R3

A reauditoria independente F3.7R2 fica PASS WITH RESERVATIONS, P0 0, P1 0, P2 0, P3 1. Não altera o caminho de retoma. O P3 que permanece é a metadata legada. Continuam por demonstrar a quota física, o corte antes do commit e a suspensão real do separador. A vitória partilhada do King na aplicação e as reservas de F2, F4 e F6 mantêm-se.

F3.7R3 reinstala as dependências com `npm ci`, sem mudar o lockfile e sem mudar código funcional. A suite repetida é 2410 PASS, 304 ficheiros, 1 skipped. A F3 global continua em curso.

## F3.7R5

O autor aprova a APK 04. F4-RECOVERY-TRANSIENT fica resolvida na correcção F3.7R1 e validada nessa APK. F4-CARD-RENDER-QUALITY mantém-se.

O menu Histórico soma `localStorage` legado e sessões jogáveis do IndexedDB. O catálogo omite a variante já marcada no ledger como `imported` ou `conflict`. A migração não apaga a ranhura. A diferença observada, sete no menu e seis no catálogo, é essa ranhura. A sessão real migrada na F3.6C foi Hearts. Esta etapa não leu o aparelho. Não há segunda sessão no IndexedDB nem segunda conclusão. O contador não foi alterado. O relatório está em [../audits/2026-12-15_F3.7R5_ANDROID_ACCEPTANCE.md](../audits/2026-12-15_F3.7R5_ANDROID_ACCEPTANCE.md).

## Fecho da F3

Em 2026-12-15 a F3 fica encerrada com reservas. O baseline de código é `8d5e29e6f19fef402c23d5a8edf5fa0b522cfdb3`. A suite registada é 304 ficheiros, 2410 PASS, 1 skipped. TypeScript, o build de produção e o `npm ci` limpo passam. A auditoria independente e a reauditoria estão concluídas. P0 0, P1 0, P2 0. As reservas P3 ficam documentadas.

A Experimental 04, `1.0-exp.4`, `versionCode` 4, está aceite para utilização experimental, com as reservas documentadas. A distribuição geral não está autorizada. A publicação não está pronta.

F4-RECOVERY-TRANSIENT está encerrada. F4-CARD-RENDER-QUALITY permanece aberta. A F4 não está iniciada.

Nota de 2026-12-16: a F4.1 encerra F4-CARD-RENDER-QUALITY como problema de nitidez insuficiente. O registo está em [../audits/2026-12-16_F4.1_GRAPHICAL_QUALITY_CLOSURE.md](../audits/2026-12-16_F4.1_GRAPHICAL_QUALITY_CLOSURE.md). Esta nota não altera o fecho da F3.

F6-CATALOG-COUNT-CONSISTENCY fica para F6, sem implementação neste fecho. Cobre o contador de sessões jogáveis, o contador de Pins jogáveis, a exclusão dos registos legados arquivados e a mesma fonte para o contador e o catálogo. Os dados legados não se eliminam. A investigação não encontrou impacto na integridade da persistência. Este P3 não bloqueia o fecho.

Permanecem a quota física, a interrupção antes do commit, a suspensão real do separador, a metadata `lastPlayedAt`, a vitória partilhada do King na aplicação e as restantes reservas de F2, F4 e F6.
