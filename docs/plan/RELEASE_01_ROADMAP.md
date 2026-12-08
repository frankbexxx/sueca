# SUECÃO — Roadmap da Release 01

**Data:** 2026-12-08. **Estado:** F0 e F1.0 concluídas.

Este ficheiro regista as fases. Não é calendário, não tem estimativas e não acrescenta tarefas ou critérios que o autor ainda não aprovou. O detalhe de cada fase será definido pelo autor e pelo ChatGPT.

Os roadmaps anteriores permanecem no repositório como referência histórica. Ver [../INDEX.md](../INDEX.md).

## Fases

| Fase | Nome | Estado |
|------|------|--------|
| F0 | Preservação e baseline | Concluída |
| F1 | Validação funcional dos quatro jogos | F1.0 concluída; o resto por definir |
| F2 | Geometria e experiência de jogo | Planeada |
| F3 | Inteligência artificial | Planeada |
| F4 | Persistência e dados | Planeada |
| F5 | Acabamento do produto | Planeada |
| F6 | Android Release Candidate | Planeada |
| F7 | Google Play | Planeada |

F1 a F7 estão nomeadas e planeadas. O seu conteúdo ainda não está aprovado.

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

Problemas de geometria DOM foram observados. A origem não ficou demonstrada. Não há tarefa para os corrigir.

Validação visual: identificar URL, renderer, resolução e perfil; comparar antes e depois em condições equivalentes; observar a mesa completa; usar Phaser nos quatro jogos; não confundir testes automáticos com aceitação visual.

## Renderer de gameplay

Phaser é o único renderer de gameplay em desenvolvimento activo. Apresentação, geometria, animações e interacção usam Phaser. O renderer DOM está descontinuado: o código, o fallback e as dependências do multiplayer existente preservam-se e não se evoluem. Não se confunde com React, HUD, menus, modais, overlays ou acessibilidade. A remoção do fallback avalia-se em F2, mediante evidência de estabilidade. Nenhum agente retoma o renderer DOM sem autorização do autor. `PHASER_ANDROID_VALIDATION_2026.md` permanece como relatório histórico de 2026-09-07.

## Decisões já aprovadas

O detalhe interno de F1–F7 continua por aprovar. Estas decisões já têm fase:

- F2 retira o bloqueio artificial de landscape no smartphone, na mesa Phaser. Não inclui melhoria visual do renderer DOM. A remoção do fallback só se avalia com evidência de estabilidade. O código desses pontos não muda em F1.0.
- F3 garante IA exclusivamente local na Release 01 e preserva o serviço remoto existente.
- A entrada multiplayer da Release 01 fica visível, indisponível e com a indicação «Brevemente», sem autenticação nem ligações. A investigação de «Session is full» fica para a fase multiplayer futura.
- PostgreSQL permanece. Não se elimina nem se classifica como obsoleto sem evidência.

## Dependência externa

A investigação dos requisitos actuais da Google Play é uma dependência externa antecipada da publicação. Não foi feita. Documentos Play já existentes no repositório não substituem essa investigação.

## Direitos de distribuição

Antes da publicação é obrigatório verificar os direitos de distribuição de código de terceiros, fontes, imagens, baralhos, música, efeitos sonoros e restantes assets. `LICENSE` e `NOTICE` permanecem intactos. Esta verificação não está feita. Sem evidência, os direitos de distribuição não ficam declarados como validados.
