# SUECÃO — Arquitectura de persistência F3

**Versão:** 1. **Data:** 2026-12-13. **Esquema:** `suecaoPersistence` versão 1.

Decisões aprovadas pelo autor. A fundação está implementada. F3.2A endurece o escritor, a associação dos Pins legados e as falhas de armazenamento. Não está ligada ao gameplay. A gravação automática, a retoma e a conclusão durante a partida continuam por fazer. A validação no browser de jogo e no Android está pendente.

Pin, neste documento, é um snapshot fixado de uma partida. Não é um código de segurança. O seu uso é facultativo. Não há autenticação nem conta.

## Decisões

| Id | Decisão | Estado |
|---|---|---|
| D01 | King normal e King Sintético têm sessões independentes. | Aprovado. Seis ranhuras implementadas. O jogo ainda usa a ranhura antiga. |
| D02 | Spades normal e Spades Nil têm sessões independentes. | Igual a D01. |
| D03 | Substituir uma partida guardada exige confirmação. | Aprovado. A API recusa a substituição sem `confirmReplace`. A interface ainda não pergunta. |
| D04 | A retoma começa em pausa manual. | Aprovado. Fica para F3.4. |
| D05 | Abandonar não conta como derrota. | Aprovado. O contrato soma o abandono à parte. O jogo ainda não o chama. |
| D06 | A migração copia e preserva a origem. | Aprovado e implementado. Não corre no arranque e não foi aplicada aos dados reais. |
| D07 | Há contador e registo mínimo de abandono. | Aprovado. Contrato implementado. Apresentação em F6. |
| D08 | Vitória partilhada conta como vitória do lugar local. | Aprovado. O contrato grava `tiedSeats` e `localPlayerWon`. |
| D09 | Há seis Pins independentes. | Aprovado e implementado na base nova. |
| D10 | Estatísticas por modalidade e globais. | Aprovado. A base legada fica selada, sem repartir por modalidade. Apresentação em F6. |
| D11 | Os temporizadores da fase reconstroem-se depois de Retomar. | Aprovado. O campo `phaseTimer` existe. O rearme fica para F3.4. |
| D12 | IndexedDB é o armazenamento principal da partida. | Aprovado. `localStorage` mantém-se para preferências e para o caminho actual do jogo. |
| D13 | Os contadores ficam em F3. A apresentação fica em F6. | Aprovado. |
| D14 | Há um único escritor. | Aprovado e implementado. O segundo separador fica em leitura. Pode assumir o controlo quando o escritor deixa de pulsar. |
| D15 | O Pin conserva o `matchId`. | Aprovado e implementado. Restaurar o Pin aumenta a revisão. |
| D16 | Uma falha persistente de gravação pausa e permite retry. | Aprovado. A transacção falhada não avança a revisão. A pausa visível fica para F3.3. |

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

O meta-registo `writer` tem `writerId`, `epoch` e `heartbeatAt`. O `epoch` é o token de fence: cada escrita tem de o apresentar, e a comparação não depende do relógio. Um segundo escritor fica em leitura enquanto o pulso tiver menos de 15 segundos. Depois disso pode assumir o controlo, com um `epoch` novo. O escritor anterior deixa de poder gravar, mesmo que a revisão que apresenta seja a actual. Um controlo expirado também não grava até voltar a adquirir o fence. Cada escrita aceite renova o pulso. O pulso só decide quando o controlo pode mudar de mãos.

## Pins legados

A sessão antiga e o Pin antigo partilham `matchId` só quando o estado guardado é o mesmo. O instante, o nome dos jogadores e a pontuação, por si, não chegam. Se os dois existem e o estado difere, a associação é ambígua: as duas origens ficam guardadas, com `matchId` distintos, e o relatório marca `pin-association-ambiguous`. Esse Pin não entra nas estatísticas. Concluir ou abandonar essa partida é recusado enquanto a ambiguidade se mantiver. Restaurá-lo com confirmação abandona a outra sessão activa, sem a contar como derrota, e passa a ser a partida que pode ser concluída uma vez.

## Falhas de armazenamento

Uma transacção abortada, uma quota excedida, uma abertura rejeitada ou uma base bloqueada não avançam a revisão. A última revisão confirmada mantém-se. Uma partida real não passa para o arquivo em memória. Esse arquivo fica para testes e para fixtures DEV.

## Isolamento

`devFixtureBlocksUserDataWrites` continua a ser a autoridade. Com fixture, a abertura da base devolve um arquivo em memória e não chama `indexedDB.open`. Não migra, não grava sessões, não cria Pins, não regista conclusões e não altera estatísticas nem Card Intelligence no armazenamento real.

## O que esta versão não faz

O `GameBoard` continua a gravar em `sueca-saved-sessions-v1`. Não há gravação automática, nem pausa forçada na retoma, nem conclusão do gameplay nesta base. F3.3, F3.4 e F3.5 tratam disso. F3.6 valida no browser e no Android. F3.7 é a auditoria independente.
