# SUECÃO — Roadmap da Release 01

**Data:** 2026-12-09. **Estado:** F0 e F1 concluídas como fundação e levantamento. Nenhum jogo está aceite para publicação.

Este ficheiro é o roadmap definitivo da Release 01, por decisão R1 do autor em 2026-12-09. Não é calendário e não tem estimativas. Não autoriza, por si, a implementação de F2.

A sequência anterior, em que F2 era geometria, F3 era IA e F4 era persistência, fica substituída. O registo de F0 e de F1.0 mantém-se. Os roadmaps anteriores a 2026-12-08 continuam históricos. Ver [../INDEX.md](../INDEX.md) e [../audits/2026-12-09_F1.5_ANALISE_INTEGRADA.md](../audits/2026-12-09_F1.5_ANALISE_INTEGRADA.md).

## Fases

| Fase | Nome | Estado |
|------|------|--------|
| F0 | Preservação e baseline | Concluída |
| F1 | Levantamento funcional dos quatro jogos | Concluída, com reservas. Não é aceitação de produto. |
| F2 | Fundação funcional | Aprovada. Não iniciada. |
| F3 | Persistência e integridade | Aprovada. Não iniciada. |
| F4 | Geometria, UX e apresentação | Aprovada. Não iniciada. |
| F5 | Inteligência artificial | Aprovada. Não iniciada. |
| F6 | Histórico, estatísticas e acabamento | Aprovada. Não iniciada. |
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
- R4. O empate individual do King corrige-se em F2.
- R5. Os seis originais em `docs/reference/originals/` preservam-se, sem mudança de nome nem de conteúdo.
- D1 e F1 do King, de 2026-12-09, estão aprovadas. O aditamento está na análise do King. O motor ainda não as cumpre. O alinhamento é trabalho de F2, não está feito.
- D2 e D3 do King mantêm-se. O motor já as cumpre, segundo o levantamento.
- A entrada multiplayer fica visível, indisponível e com «Brevemente», sem autenticação nem ligações. «Session is full» fica para a fase multiplayer futura.
- PostgreSQL permanece. Não se elimina nem se classifica como obsoleto sem evidência.
- A IA da Release 01 é local. O serviço remoto existente preserva-se e não se torna obrigatório. A garantia de que o jogo não depende dele avalia-se em F5.
- O bloqueio artificial de landscape sai em F4, na mesa Phaser. Não inclui melhoria visual do renderer DOM.

## F2 — Fundação funcional

Objectivo: jogar sem toque involuntário, com pausa que congela o ritual, e com os motores alinhados às regras já aprovadas.

Requisitos: T09, T10, T14, T15, T17a, T36, K12, K13.

Dependências: nenhuma fase posterior. O gesto de cancelamento espera a decisão do autor e não bloqueia os dois toques.

Exclusões: geometria definitiva, persistência nova, IA, três Nulos, equivalência especial de três Nulos, direito de opção, e a regra do distribuidor do Spades.

Entregáveis: uma política comum de interacção; pausa manual e Pausa auto; Continuar preservado; empate individual do King corrigido; leilão, negociação e transferência do King conforme D1 e F1.

Gates: primeiro toque selecciona e segundo joga, no Phaser; troca de selecção; toques repetidos não jogam duas vezes; a pausa da Sueca não deixa o ritual avançar; uma festa de Nulos escolhida depois de uma oferta positiva transfere só o valor da oferta, uma vez, e a ronda soma +325. Testes automáticos não fecham o gate visual.

Riscos: a política de toque capturar a passagem do Hearts ou os contratos de Spades e King; a pausa prender o Continuar; a correcção do empate alterar a pontuação.

Decisões pendentes: gesto de cancelamento. Não as regras D1 e F1, que já estão aprovadas.

## F3 — Persistência e integridade

Objectivo: interromper e reabrir a mesma partida, sem perder progresso e sem duplicar o fim.

Requisitos: T18, T19, T20, T23.

Dependências: o estado do motor, estável depois de F2 nas regras que F2 alterar. A animação não é a fonte do que se grava.

Exclusões: formato detalhado do histórico, que espera T21; geometria; estratégia.

Entregáveis: gravação ao longo da partida; retoma da fase, das cartas, dos pontos e da vez; quatro partidas activas acessíveis; um fim, um histórico e uma estatística. Sessões antigas compatíveis, ou migração explícita.

Gates: sair da aplicação a meio de uma vaza e reabrir o mesmo estado nos quatro jogos; repetir a conclusão não incrementa estatísticas. O restauro só em memória não chega.

Riscos: conviver dois caminhos de gravação; apagar a ranhura no fim antes de escrever o histórico.

Decisões pendentes: nenhuma de regras. A compatibilidade das sessões já gravadas tem de ser escolhida na implementação, por escrito, antes de migrar.

## F4 — Geometria, UX e apresentação

Objectivo: uma autoridade geométrica comum, depois de comparar as três referências, e a apresentação já aprovada nas análises.

Referências, sem escolha antecipada: `portraitStandard`, `suecaPortraitV3`, pequena mesa da viragem do King.

Requisitos: T04, T05, T06, T07, T08, T11, T12, T13, T16, T37, S01–S07, H01–H06, P01–P06, K01–K10.

Dependências: a política de toque de F2, para a prova visual não misturar causas. A remoção do bloqueio de landscape é desta fase. A avaliação da remoção do fallback DOM também, e só com estabilidade demonstrada.

Exclusões: um quarto layout; copiar coordenadas da V3 para mãos de 13 cartas; evoluir o renderer DOM; escolher a geometria neste roadmap.

Entregáveis: portrait prioritário; landscape funcional; HUD, jogadores, mãos de 10 e 13; animações; configuração; passagem do Hearts; contratos do Spades; Negativos, Festas e folhas do King; resultados intermédios.

Gates: comparação visual das três referências; mesa completa em Phaser; landscape observado sem o bloqueio; decisões A/B/C das quatro análises reconhecíveis no ecrã. A aceitação visual é do autor.

Riscos: regressão da Sueca, que hoje ocupa melhor o portrait; painéis a tapar lugares e contratos.

Decisões pendentes: a geometria definitiva, só depois da comparação.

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
