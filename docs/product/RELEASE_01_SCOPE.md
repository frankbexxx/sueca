# SUECÃO — Âmbito da primeira publicação

**Data:** 2026-12-07 · **Versão documental:** 1.0 · **Estado:** âmbito aprovado em discussão, critérios de aceitação operacionais propostos para revisão. Não é declaração de implementação nem de prontidão.

## 1. Produto a publicar

Android / Google Play; quatro jogos solo (Sueca, Hearts, Spades, King); PT e EN; gratuito, sem anúncios, sem contas. Simulador fiel com IA local. A designação Release 01 não determina versionName/versionCode.

## 2. Requisitos e evidências de aceitação

| ID | Requisito | Evidência proposta de aceitação |
|---|---|---|
| R01 | Quatro jogos, regras de referência, pontuação e fim de partida correctos | Contratos de regras e partidas completas observadas para cada jogo; King conforme regras do autor. |
| R02 | Fácil, Médio, Difícil; IA local, competente e sem informação privada alheia. O nível Especialista fica fora desta release. | Auditoria das entradas de decisão, testes de isolamento, torneios automatizados, estatística e avaliação humana; limiares por definir com o autor, sem número inventado. Uma jogada apenas legal não satisfaz o requisito. |
| R03 | Offline integral, sem conta | Instalação com assets locais; arranque, jogos completos, persistência e retoma com rede desactivada. |
| R04 | Interface coerente; portrait prioritário, landscape funcional; adaptação a tablet/desktop | Capturas e observação real de estados, orientações e tamanhos; sem bloqueio arbitrário de acesso. |
| R05 | Primeiro toque selecciona, segundo joga; pausa manual | Testes de selecção, mudança de selecção, jogada legal/ilegal, pausa e retoma; sem jogadas involuntárias. |
| R06 | Animações fundamentais | Distribuição, baralhamento, corte, jogada e recolha observados nos rituais aplicáveis; sem dessincronização com o motor. |
| R07 | Temas, baralhos e áudio de qualidade | Catálogo de release explicitamente validado pelo autor; assets incompletos não expostos. |
| R08 | Legibilidade e acessibilidade de base | Verificação de contraste, alvos de toque, cartas e indicadores, informação não dependente só da cor. Preservar acessibilidade existente. |
| R09 | Retoma exacta de partida | Interrupção, background, encerramento e reabertura; mesmas cartas, pontuação, fase e vez, sem duplicação de eventos. |
| R10 | Regras consultáveis, navegação e PT/EN | Percursos reais nos dois idiomas; regras coerentes com motor e textos legíveis. |
| R11 | Estatísticas locais por jogo | Contagens, vitórias/derrotas, percentagens, dificuldade, recordes, tempo, métricas por jogo; validar contra partidas de referência e respeitar empates/equipas/contratos. |
| R12 | Histórico detalhado desde início | Persistência do resultado e detalhe de mãos, vazas e jogadas; consistência com motor. Formato e retenção por definir. |
| R13 | Controlo dos dados | Consulta, exportação e eliminação local pelo utilizador; verificar efeitos sobre histórico e estatísticas. |
| R14 | Telemetria respeitadora da privacidade | Definir dados, transparência, mecanismo e controlos; provar que não condiciona o jogo offline nem implica conta. |
| R15 | Multiplayer anunciado, indisponível | Entrada visível com indicação futura; sem iniciar Auth, RTDB, sessões ou conexões multiplayer. |
| R16 | Comunicação com utilizadores | Reporte de erros, sugestões, novidades e funcionalidades previstas; desenho por definir, sem obrigar ligação para jogar. |
| R17 | Aplicação gratuita, sem publicidade e sem contas | Confirmar ausência de fluxos activos de anúncios, pagamentos e autenticação no produto inicial. |
| R18 | Estabilidade e desempenho | Testes automatizados, partidas humanas e dispositivos físicos; ausência de defeitos bloqueantes; limites mensuráveis por acordar. |
| R19 | Distribuição Android | Build de release reproduzível, assinatura protegida, testes internos/fechados e requisitos Google Play verificados antes de publicação. |

## 3. Explicitamente fora do lançamento

Multiplayer activo, salas, matchmaking, torneios e social; contas e sincronização cloud; anúncios, Premium e compras; moeda virtual; XP e progressão; desbloqueios; Especialista; personalidades IA; mutators; formatos/duração configuráveis; tutoriais interactivos, sugestões, explicações e treino; ES; conteúdos de personalização ainda não validados; IA remota como dependência do jogo; publicação iOS/Windows. A análise avançada do histórico pode chegar depois, não a recolha de dados aprovada. Não apagar trabalho existente só por estar fora do âmbito.

## 4. Condições de publicação

Todos os requisitos de lançamento têm de ser aceites pelo autor, com evidência adequada. Testar primeiro com o autor, depois grupo seleccionado; smartphone pequeno, grande, tablet, dispositivo menos potente, complementados por emuladores. Testes internos, fechados e públicos conforme requisitos da conta Google Play. Sem data artificial de lançamento.

## 5. Baseline e riscos conhecidos (auditorias de 2026-12-07)

- `E:\SUECAO`, `v2-main`, HEAD `715a57c948534e18939fc7d318b6dfc19f0bbc54`; 34 modificados, 7 untracked técnicos e um relatório adicional observado pelo Cursor. Estado histórico, não nova verificação Git.
- Alterações multiplayer não commitadas e UI partilhada: risco para solo; preservar e isolar antes da release, abordagem ainda por decidir.
- V3 apenas Sueca solo Phaser portrait; DEFAULT nos restantes casos; Continuar/HUD e gate landscape conhecidos, sem prova de correcção.
- Quatro motores presentes; nenhuma das auditorias estáticas prova execução, qualidade visual ou competência da IA.
- Android: `com.suecao.cardgames`, min/compile/target 22/34/34, AGP 8.2.1, versão 1.0 (1); dependências e dist removidos na limpeza anterior; assinatura local presente segundo Cursor. Requisitos Play actuais ainda não verificados. Proteger fonte Android ignorada, assinatura e AVD.
- Firebase: lacunas de autoridade seat/playerIndex e escrita de slots; regras remotas actuais desconhecidas. Não são requisito funcional solo, mas conexões/serviços expostos têm de ser avaliados para não comprometer produto ou dados.

## 6. Questões de aceitação por fechar

Marca, territórios, limites de desempenho e compatibilidade, métricas e limiares de IA, catálogo de assets, requisitos legais/licenças/Play, política de dados e retenção, telemetria, suporte e método de isolamento do trabalho local. Não constituem autorização para implementar escolhas técnicas. Roadmap separado após revisão documental e cruzamento das auditorias.
