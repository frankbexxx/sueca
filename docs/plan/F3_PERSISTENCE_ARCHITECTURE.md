# SUECÃO — Arquitectura de persistência F3

**Versão:** 1. **Data:** 2026-12-13. **Esquema:** `suecaoPersistence` versão 1.

Decisões aprovadas pelo autor. A fundação está implementada. F3.2A endurece o escritor, a associação dos Pins legados e as falhas de armazenamento. F3.3 grava a partida solo nova. F3.4 retoma essa partida em pausa. F3.4A torna essa retoma perceptível e imediata. F3.4B dá prioridade ao diálogo de recuperação sobre os painéis de decisão. F3.4C grava o Pin e confirma-o só depois da escrita. Em 2026-12-14 o autor aceita visualmente F3.3 e F3.4, 10/10, em Chromium a 360×707. Essa prova não certifica as estatísticas. Nenhum jogador deverá ter de compreender a arquitectura técnica da aplicação para conseguir jogar. F3.5, F3.6, a migração dos dados reais e a validação no Android não estão feitas.

Pin, neste documento, é um snapshot fixado de uma partida. Não é um código de segurança. O seu uso é facultativo. Não há autenticação nem conta.

## Decisões

| Id | Decisão | Estado |
|---|---|---|
| D01 | King normal e King Sintético têm sessões independentes. | Implementado. A partida solo nova usa a ranhura da modalidade. |
| D02 | Spades normal e Spades Nil têm sessões independentes. | Implementado. Igual a D01. |
| D03 | Substituir uma partida guardada exige confirmação. | Implementado para uma partida em curso. Um snapshot terminal fica guardado e não é substituído. |
| D04 | A retoma começa em pausa manual. | Implementado. Nada joga até Retomar. |
| D05 | Abandonar não conta como derrota. | Aprovado. O contrato soma o abandono à parte. O jogo ainda não o chama. |
| D06 | A migração copia e preserva a origem. | Aprovado e implementado. Não corre no arranque e não foi aplicada aos dados reais. |
| D07 | Há contador e registo mínimo de abandono. | Aprovado. Contrato implementado. Apresentação em F6. |
| D08 | Vitória partilhada conta como vitória do lugar local. | Aprovado. O contrato grava `tiedSeats` e `localPlayerWon`. |
| D09 | Há seis Pins independentes. | Aprovado e implementado na base nova. |
| D10 | Estatísticas por modalidade e globais. | Aprovado. A base legada fica selada, sem repartir por modalidade. Apresentação em F6. |
| D11 | Os temporizadores da fase reconstroem-se depois de Retomar. | Implementado. O prazo absoluto do Hearts não autoriza avançar durante a pausa. O tempo restante arma-se em Retomar. |
| D12 | IndexedDB é o armazenamento principal da partida. | Implementado para a partida solo nova. As sessões legadas continuam visíveis. As preferências ficam em `localStorage`. |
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

As classes da transição para F3.5 são: A, partida activa; B, terminal com resultado legado já associado a este `matchId`; C, terminal sem essa evidência; D, abandonada. O histórico actual não guarda `matchId`, por isso um snapshot terminal fica em C. Não se apaga e não se conta outra vez. Uma partida nova da mesma modalidade não liberta esse lugar. F3.5 tem de arquivar o snapshot e escrever o resultado uma só vez.

A migração continua fora do arranque e fora dos dados reais. Os testes usam um perfil isolado. Uma falha de abertura não cai para memória.

## O que a F3.4A faz

Em 2026-12-14 o autor retomou uma Sueca real: jogo 1, terceira vaza terminada, NÓS 15, ELES 21, trunfo 6 de Copas, sete cartas, pausa auto activa. A partida voltou. A indicação para continuar era só o triângulo de pausa. Depois de retomar, a mesa avançou de vaza e mostrou uma mensagem de outro separador. A causa no código é o prazo de 15 segundos: durante a pausa não há gravação, o pulso não se renova, e a escrita seguinte trata esse prazo como perda de autoridade. Não é preciso um segundo separador.

A mesa recuperada abre em pausa e mostra «Partida recuperada», «Continua exactamente onde ficaste.» e o botão «Retomar partida». Esse botão confirma a autoridade, termina a pausa da recuperação e rearma os temporizadores. Não começa a vaza seguinte. A pausa auto continua a decidir se a vaza terminada avança sozinha. O controlo manual de pausa mantém-se.

Se outra instância ficou com a escrita, a mesa anterior diz «Esta mesa parou de gravar» e oferece «Retomar aqui», que carrega a revisão mais recente. A mesma frase serve a Web e a WebView Android. Não há um segundo protocolo de concorrência no Android.

F3.5 não está feita. F3.6 valida no browser de jogo e no Android. F3.7 é a auditoria independente.

## O que a F3.4B faz

Em 2026-12-14 o autor viu a Sueca e o Hearts recuperados. No Spades normal, durante a licitação, o painel de bid ficava sobre «Partida recuperada» e o botão «Retomar partida» não se conseguia premir. A folha de decisão usa uma camada acima do diálogo. A correcção não troca essa camada: enquanto o diálogo de recuperação, ou outro diálogo bloqueante, está aberto, as folhas de decisão não são montadas. A decisão pendente permanece no motor. A IA e os temporizadores continuam parados. Depois de «Retomar partida» a folha da fase recuperada volta. A aceitação visual do conjunto fica no fecho de F3.3 e F3.4.

Na mesma data o autor viu a mesa Phaser do Spades normal arrancar com compressão horizontal extrema. Um reload corrigiu a geometria. Fica registado para F4. Esta correcção não altera geometria.

## O que a F3.4C faz

Em 2026-12-14 o autor carregou no Pin durante uma Sueca. Não houve confirmação e, depois de recarregar, Fixadas dizia «Nenhuma partida fixada.» O ícone abria um diálogo de confirmação no fim do gesto; o clique seguinte caía nesse diálogo e cancelava-o antes de ser visível. Nada era escrito.

O Pin grava a mesa actual e só depois mostra «Partida fixada com sucesso.» A mensagem desaparece sozinha. Se a escrita não fica confirmada, a mensagem é de falha e não de sucesso. Continuam seis Pins independentes, o mesmo `matchId` e a confirmação antes de voltar a um snapshot anterior.

## Fecho visual de F3.3 e F3.4

Em 2026-12-14 o autor aceita o comportamento visto em Chromium, viewport 360×707, nas dez verificações: Sueca, Hearts, Spades normal, Spades Nil, King normal na viragem e nos negativos, King Sintético, coexistência das seis sessões, cancelamento da substituição, retoma de Pin e substituição efectiva. O Pin jogável da partida abandonada não aparece. As quatro sessões legadas continuam disponíveis.

Esta aceitação é visual. A regressão documentada, 299 ficheiros, 2353 testes passados e 1 ignorado, com TypeScript, build e `git diff --check`, não foi repetida neste fecho e não substitui a prova visual. Nenhuma das duas certifica a integridade interna das estatísticas. F3.5 e F3.6 continuam por fazer.

Reservas mantidas e acrescentadas, sem implementação: compressão horizontal intermitente da mesa Phaser ao iniciar Spades normal; painel de Spades demasiado grande; sobreposição de Blind Nil e «Ver mão»; contador do King Sintético de vaza 9 para 8 e depois para 10, com pontuação correcta após liquidação e causa por determinar; simplificação de textos técnicos; apresentação das sessões guardadas. As reservas anteriores de F2 e de F4 mantêm-se.
