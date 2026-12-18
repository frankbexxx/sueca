# SUECÃO — Índice documental

**Data:** 2026-12-09. Mapa de leitura. Não apaga nem move documentos existentes. A sequência F2–F7 foi actualizada nesta data; a resolução de 2026-12-07 mantém-se no fundo e muda de fase onde R1 o exige.

Estado em 2026-12-15: F0 concluída, F1 concluída, F2 concluída com reservas aceites. F3.2 e F3.2A estão implementadas. F3.3 e F3.4, incluindo F3.4A, F3.4B e F3.4C, têm aceitação funcional visual do autor, 10/10, em Chromium a 360×707. Essa prova não certifica as estatísticas. F3.5, F3.5A e F3.5B estão aceites pelo autor na validação funcional do cenário de Sueca. Um resultado antigo ambíguo fica fora dos totais e preservado. A apresentação em três colunas fica para F6. F3.6A fecha a prova Web com reservas. F3.6B gera a APK Experimental 03. F3.6C tem aceitação física do autor no OPPO, PASS WITH RESERVATIONS. A auditoria independente registou P0 0, P1 0, P2 2 e P3 1. F3.7R1 corrige a mesa transitória da retoma. A reauditoria F3.7R2 fica PASS WITH RESERVATIONS, P0 0, P1 0, P2 0, P3 1. A regressão limpa F3.7R3 repete 2410 PASS. A Experimental 04 tem aceitação física do autor. F4-RECOVERY-TRANSIENT fica resolvida e validada. O menu Histórico soma uma ranhura legada que o catálogo esconde. Esse P3 passa para F6 como F6-CATALOG-COUNT-CONSISTENCY e não bloqueia o fecho. A F3 fica encerrada com reservas. A Experimental 04 está aceite para utilização experimental. A distribuição geral não está autorizada. A publicação não está pronta. A F4 não está iniciada. O relatório físico está em [audits/2026-12-15_F3.6C_ANDROID_VALIDATION.md](audits/2026-12-15_F3.6C_ANDROID_VALIDATION.md). A auditoria e a correcção estão em [audits/2026-12-15_F3.7_INDEPENDENT_AUDIT.md](audits/2026-12-15_F3.7_INDEPENDENT_AUDIT.md). O registo está em [STATUS.md](STATUS.md), [plan/RELEASE_01_ROADMAP.md](plan/RELEASE_01_ROADMAP.md) e [plan/F3_PERSISTENCE_ARCHITECTURE.md](plan/F3_PERSISTENCE_ARCHITECTURE.md).

Estado em 2026-12-18: a F4.2E e a F4.2E.1 ficam consolidadas em `release/01-solo`. A aceitação visual do autor é com reservas. A F4.2E fica encerrada com reservas. A F4.2 permanece em curso. A validação Android não começou. O R09 fica parcialmente validado: as damas mostram-se como «Damas»; o agrupamento de várias penalizações na mesma carta fica coberto pelo teste e não foi visto no browser. O Blind Nil mantém os nomes laterais longos a tocar os cantos superiores do painel. O histórico de onze eventos é uma fixture de desenvolvimento. Fica registada, sem implementação, a distinção futura entre o nome completo do jogador e o nome de apresentação do avatar, com limite indicativo de 10 caracteres. Os relatórios estão em `E:\SUECAO_EVIDENCE\2026-12-18\F4.2E\F4.2E_IMPLEMENTATION_REPORT.md` e `E:\SUECAO_EVIDENCE\2026-12-18\F4.2E.1\F4.2E.1_REPORT.md`.

Estado em 2026-12-17: o checkpoint Git junta a F4.2 até à F4.2D.6 em `release/01-solo`. A D19 está validada pelo autor no browser. A D23-R1 está validada. A D33 está aprovada visualmente. A D27 está compactada e a F4.2D.6 está implementada. A validação das restantes modalidades está pendente. A validação física no OPPO está pendente. A F4.2 permanece aberta. A F4.2D.6 compacta o pop-up de penalizações. A F4.2D.5 corrige o véu dos painéis e reorganiza o HUD das Copas. A D23-R1 reorganiza o texto do HUD. A F4.2D.2 corrige a barra inferior. A F4.2D.3 contém o painel da última vaza. Os relatórios estão em `E:\SUECAO_EVIDENCE\2026-12-17\F4.2D\F4.2D_IMPLEMENTATION_REPORT.md`, `E:\SUECAO_EVIDENCE\2026-12-17\F4.2D.1\F4.2D.1_IMPLEMENTATION_REPORT.md`, `E:\SUECAO_EVIDENCE\2026-12-17\F4.2D.2\F4.2D.2_IMPLEMENTATION_REPORT.md` e `E:\SUECAO_EVIDENCE\2026-12-17\F4.2D.3\F4.2D.3_IMPLEMENTATION_REPORT.md`. O relatório da D23-R1 está em `E:\SUECAO_EVIDENCE\2026-12-17\D23-R1\D23-R1_IMPLEMENTATION_REPORT.md`. O relatório da F4.2D.5 está em `E:\SUECAO_EVIDENCE\2026-12-17\F4.2D.5\F4.2D.5_IMPLEMENTATION_REPORT.md`. O relatório da F4.2D.6 está em `E:\SUECAO_EVIDENCE\2026-12-17\F4.2D.6\F4.2D.6_IMPLEMENTATION_REPORT.md`.

Estado em 2026-12-16: a F4.1 fica encerrada com reservas. A F4.2A é um protótipo visual isolado da geometria comum; a integração no gameplay não está iniciada. O registo das decisões está em [plan/F4.2_COMMON_TABLE_GEOMETRY.md](plan/F4.2_COMMON_TABLE_GEOMETRY.md). A Experimental 06, `1.0-exp.6`, build `4d82e2a-dirty`, tem aceitação física do autor no OPPO Reno13 5G para utilização experimental. Alta é 2× e é a omissão. Máxima é 3×. F4-CARD-RENDER-QUALITY fica encerrada como problema de nitidez insuficiente. A distribuição geral não está autorizada. A publicação não está pronta. O relatório está em [audits/2026-12-16_F4.1_GRAPHICAL_QUALITY_CLOSURE.md](audits/2026-12-16_F4.1_GRAPHICAL_QUALITY_CLOSURE.md).

Começar pela documentação estratégica activa. As dez contradições revistas em F0.4B ficam resolvidas abaixo. O que ainda depende de código ou de prova continua marcado como implementação futura ou validação pendente.

## Documentação estratégica activa

| Documento | Função |
|-----------|--------|
| [product/PRODUCT_VISION.md](product/PRODUCT_VISION.md) | Visão aprovada em 2026-12-07 |
| [product/RELEASE_01_SCOPE.md](product/RELEASE_01_SCOPE.md) | Âmbito e requisitos da Release 01 |
| [product/DEVELOPMENT_RULES.md](product/DEVELOPMENT_RULES.md) | Regras de desenvolvimento, RULE 01, RULE AI-01, RULE-AI-02 |
| [../AGENTS.md](../AGENTS.md) | Regras persistentes dos agentes |
| [plan/RELEASE_01_ROADMAP.md](plan/RELEASE_01_ROADMAP.md) | Estrutura de fases da Release 01 |
| [plan/F3_PERSISTENCE_ARCHITECTURE.md](plan/F3_PERSISTENCE_ARCHITECTURE.md) | Arquitectura de persistência F3, decisões D01–D16, esquema 1 |
| [product/FUTURE_PSEUDONYMOUS_IDENTITY.md](product/FUTURE_PSEUDONYMOUS_IDENTITY.md) | Conceito futuro, fora da Release 01 Solo. Não é requisito desta release |
| [STATUS.md](STATUS.md) | Estado actual do projecto |
| [audits/2026-12-09_F1.5_ANALISE_INTEGRADA.md](audits/2026-12-09_F1.5_ANALISE_INTEGRADA.md) | Fecho de F1: inventário, prioridades, arquitectura e decisões R1–R5 |
| [reference/originals/](reference/originals/) | Seis originais preservados, sem alteração de nome nem de conteúdo |

`DEVELOPMENT_RULES.md` não substitui automaticamente regras mais antigas do repositório, de `.github/` ou de `docs/ai/`.

## Requisitos da Release 01

O âmbito e a tabela R01–R19 estão em [product/RELEASE_01_SCOPE.md](product/RELEASE_01_SCOPE.md). A secção 5 desse ficheiro é um instantâneo de auditoria, não o estado Git depois de F0.1–F0.3.

A fase em curso está em [plan/RELEASE_01_ROADMAP.md](plan/RELEASE_01_ROADMAP.md).

Phaser é o único renderer de gameplay em desenvolvimento activo. O renderer DOM está descontinuado: o código preserva-se e não se evolui. React continua a cobrir menus, HUD, modais, overlays e acessibilidade. A validação visual dos quatro jogos usa Phaser. [plan/PHASER_ANDROID_VALIDATION_2026.md](plan/PHASER_ANDROID_VALIDATION_2026.md) é um relatório histórico de 2026-09-07 e não descreve a omissão actual.

## Regras funcionais dos jogos

| Documento | Jogo |
|-----------|------|
| [rules/sueca.md](rules/sueca.md) | Sueca |
| [rules/hearts.md](rules/hearts.md) | Hearts |
| [rules/spades.md](rules/spades.md) | Spades |
| [rules/king.md](rules/king.md) | King |
| [rules/king-scoring-examples.md](rules/king-scoring-examples.md) | Exemplos de pontuação do King |

A variante histórica «King simplificado» está arquivada em [_archives/rules/king-simplified.md](_archives/rules/king-simplified.md).

## Arquitectura e regras da IA

Entrada: [ai/README.md](ai/README.md).

| Documento | Função |
|-----------|--------|
| [ai/active/ROADMAP_AI.md](ai/active/ROADMAP_AI.md) | Fases históricas da camada de inteligência |
| [ai/active/IMPLEMENTATION_PLAN_AI.md](ai/active/IMPLEMENTATION_PLAN_AI.md) | Plano operacional anterior |
| [ai/active/CARD_INTELLIGENCE_STATUS_REPORT.md](ai/active/CARD_INTELLIGENCE_STATUS_REPORT.md) | Estado consolidado anterior |
| [ai/active/design/PHASE0_INVENTORY.md](ai/active/design/PHASE0_INVENTORY.md) | Inventário Fase 0 |
| [ai/active/specs/FASE_1_METRICAS.md](ai/active/specs/FASE_1_METRICAS.md) | Catálogo de métricas |
| [ai/repo-review/rules/README.md](ai/repo-review/rules/README.md) | Regras de revisão do repositório |

A direcção actual é RULE AI-01 e RULE-AI-02 em [product/DEVELOPMENT_RULES.md](product/DEVELOPMENT_RULES.md): camada comum, sem reescrita obrigatória antes da Release 01. O serviço `sueca-ai/` e as instruções em [.github/instructions/python-ai.instructions.md](../.github/instructions/python-ai.instructions.md) descrevem o motor Python antigo.

## Auditorias históricas

| Documento | Função |
|-----------|--------|
| [audits/2026-12-07_COPILOT_RETOMA_01.md](audits/2026-12-07_COPILOT_RETOMA_01.md) | Auditoria Copilot da retoma |
| [audits/2026-12-07_CURSOR_RETOMA_02.md](audits/2026-12-07_CURSOR_RETOMA_02.md) | Auditoria técnica Cursor |
| [audits/2026-12-07_CURSOR_RETOMA_03.md](audits/2026-12-07_CURSOR_RETOMA_03.md) | Alinhamento de produto |
| [audits/TECH_DEBT_AUDIT_REPORT.md](audits/TECH_DEBT_AUDIT_REPORT.md) | Dívida técnica anterior |
| [audits/TECH_DEBT_ATTACK_PLAN.md](audits/TECH_DEBT_ATTACK_PLAN.md) | Plano anterior sobre essa dívida |
| [sueca-table-audit/00_index.md](sueca-table-audit/00_index.md) | Auditoria de geometria da Sueca |
| [audits/2026-12-15_F3.6C_ANDROID_VALIDATION.md](audits/2026-12-15_F3.6C_ANDROID_VALIDATION.md) | Aceitação física da APK 03. Não é a auditoria independente |
| [audits/2026-12-15_F3.7_INDEPENDENT_AUDIT.md](audits/2026-12-15_F3.7_INDEPENDENT_AUDIT.md) | Veredicto original, correcção F3.7R1, reauditoria F3.7R2 e regressão F3.7R3 |
| [audits/2026-12-15_F3.7R5_ANDROID_ACCEPTANCE.md](audits/2026-12-15_F3.7R5_ANDROID_ACCEPTANCE.md) | Aceitação física da APK 04, contagem do Histórico e fecho da F3 com reservas. Sem fotografias |
| [audits/2026-12-16_F4.1_GRAPHICAL_QUALITY_CLOSURE.md](audits/2026-12-16_F4.1_GRAPHICAL_QUALITY_CLOSURE.md) | Fecho da F4.1 com reservas. Aceitação física da Experimental 06. Sem fotografias do OPPO |

Nenhuma destas auditorias valida, por si, partidas completas, competência da IA ou a aplicação Android.

## Roadmaps anteriores

São referência histórica. O roadmap activo da Release 01 é [plan/RELEASE_01_ROADMAP.md](plan/RELEASE_01_ROADMAP.md). A frase de `ROADMAP_TO_RELEASE.md` que se declara canónico descreve o estado de 2026-09-24.

| Documento | Função |
|-----------|--------|
| [plan/ROADMAP_TO_RELEASE.md](plan/ROADMAP_TO_RELEASE.md) | Roadmap de entrega de 2026-09-24 |
| [plan/ROADMAP_REBASE_SEPTEMBER_2026.md](plan/ROADMAP_REBASE_SEPTEMBER_2026.md) | Inventário do rebase de Setembro |
| [plan/roadmap-snapshots/README.md](plan/roadmap-snapshots/README.md) | Instantâneos impressos |
| [plan/PLAN_GLOBAL.md](plan/PLAN_GLOBAL.md) | Plano mestre anterior |
| [plan/PRODUCT_ESSENTIALS.md](plan/PRODUCT_ESSENTIALS.md) | Essenciais de produto anteriores |
| [plan/PRODUCT_BACKLOG.md](plan/PRODUCT_BACKLOG.md) | Backlog anterior |
| [plan/ROADMAP_GAMEPLAY_UX_2026.md](plan/ROADMAP_GAMEPLAY_UX_2026.md) | Gameplay e UX |
| [plan/prompts/implementation-prompts.md](plan/prompts/implementation-prompts.md) | Ordem antiga P0–P8 |

## Documentação técnica e legal

| Documento | Função |
|-----------|--------|
| [../README.md](../README.md) | Entrada do repositório |
| [../CHANGELOG.md](../CHANGELOG.md) | Registo de alterações |
| [README.md](README.md) | Índice documental anterior |
| [SETUP.md](SETUP.md) | Setup |
| [QUICKSTART.md](QUICKSTART.md) | Arranque rápido |
| [TESTING.md](TESTING.md) | Testes |
| [ESTRUTURA_PROJETO.md](ESTRUTURA_PROJETO.md) | Estrutura do código |
| [OFFLINE.md](OFFLINE.md) | Offline e Capacitor |
| [ANDROID_SIGNING.md](ANDROID_SIGNING.md) | Assinatura Android, sem segredos neste índice |
| [FIREBASE_MULTIPLAYER.md](FIREBASE_MULTIPLAYER.md) | Multiplayer Firebase, fora da Release 01 activa |
| [ASSETS.md](ASSETS.md) | Integração de cartas |
| [RELEASE_CHECK.md](RELEASE_CHECK.md) | Checklist antiga de release |
| [legal/README.md](legal/README.md) | Privacidade, termos, postura Play e proveniência |
| [../.github/copilot-instructions.md](../.github/copilot-instructions.md) | Instruções GitHub Copilot |
| [../.github/instructions/typescript-react.instructions.md](../.github/instructions/typescript-react.instructions.md) | Convenções TypeScript e React |
| [../.github/agents/code-checker.agent.md](../.github/agents/code-checker.agent.md) | Agente de revisão |

Arquivo histórico: [_archives/README.md](_archives/README.md).

Os modelos [PRIVACY_POLICY_TEMPLATE.md](PRIVACY_POLICY_TEMPLATE.md) e [TERMS_OF_SERVICE_TEMPLATE.md](TERMS_OF_SERVICE_TEMPLATE.md) estão substituídos pelos textos em `legal/`.

## Resolução dos conflitos de 2026-12-07

| ID | Decisão documental | Implementação futura | Validação pendente |
|----|--------------------|----------------------|--------------------|
| 01 Landscape | Landscape funcional no smartphone. O bloqueio artificial sai durante a fase de geometria. | Sim, em F4, desde 2026-12-09. O código não muda nesta consolidação. | Sim, até o landscape funcional ser observado. |
| 02 Roadmap | `plan/RELEASE_01_ROADMAP.md` é o roadmap activo. Os anteriores são históricos. | Não. | Não. |
| 03 README e prompts | As prioridades actuais estão no README. P5, P6 e a ordem antiga ficam históricos ou adiados, com o conteúdo técnico preservado. | Não, nesta fase. | Não. |
| 04 Multiplayer | Entrada visível e indisponível, com a indicação «Brevemente». Sem autenticação nem ligações na Release 01. | Sim. O soft-hide antigo não é a postura desta release. | Sim, até a entrada ser observada nesses termos. |
| 05 Copilot | `.github/copilot-instructions.md` alinhado com `AGENTS.md`: React, TypeScript, Phaser, Capacitor, npm, quatro jogos solo e IA local. | Não. | Não. |
| 06 Licença | `LICENSE` e `NOTICE` mantêm-se intactos, por decisão do autor. | A verificação dos direitos de distribuição é obrigatória antes da publicação. | Sim. Código de terceiros, fontes, imagens, baralhos, música, efeitos sonoros e restantes assets não estão declarados como validados. |
| 07 Instantâneo Git | A secção 5 de `RELEASE_01_SCOPE.md` permanece como registo histórico. `STATUS.md` é o estado actual. | Não. | Não. |
| 08 PostgreSQL | Preservado. Não se elimina nem se classifica como obsoleto sem evidência. | Não. | Uma classificação futura exige prova. |
| 09 Session is full | Investigação adiada para a futura fase multiplayer. | Sim, fora da Release 01. | Sim, quando essa fase existir. |
| 10 IA remota | A Release 01 usa IA exclusivamente local e competente. O serviço remoto existente mantém-se e não é obrigatório. | Sim, durante F5, desde 2026-12-09. | Sim, até se provar que o jogo não depende do serviço. |
