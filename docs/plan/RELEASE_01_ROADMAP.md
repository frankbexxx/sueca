# SUECÃO — Roadmap da Release 01

**Data:** 2026-12-07. **Estado:** estrutura aprovada pelo autor.

Este ficheiro regista as fases. Não é calendário, não tem estimativas e não acrescenta tarefas ou critérios que o autor ainda não aprovou. O detalhe de cada fase será definido pelo autor e pelo ChatGPT.

Os roadmaps anteriores permanecem no repositório como referência histórica. Ver [../INDEX.md](../INDEX.md).

## Fases

| Fase | Nome | Estado |
|------|------|--------|
| F0 | Preservação e baseline | Em curso, até F0.5 |
| F1 | Validação funcional dos quatro jogos | Planeada |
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
| F0.5 | PENDING | Ainda não definida |

F0 preserva trabalho e fixa a baseline. Não valida os jogos nem a aplicação Android.

## Decisões já aprovadas

O detalhe interno de F1–F7 continua por aprovar. Estas decisões já têm fase:

- F2 retira o bloqueio artificial de landscape no smartphone. O código não muda em F0.
- F3 garante IA exclusivamente local na Release 01 e preserva o serviço remoto existente.
- A entrada multiplayer da Release 01 fica visível, indisponível e com a indicação «Brevemente», sem autenticação nem ligações. A investigação de «Session is full» fica para a fase multiplayer futura.
- PostgreSQL permanece. Não se elimina nem se classifica como obsoleto sem evidência.

## Dependência externa

A investigação dos requisitos actuais da Google Play é uma dependência externa antecipada da publicação. Não foi feita. Documentos Play já existentes no repositório não substituem essa investigação.

## Direitos de distribuição

Antes da publicação é obrigatório verificar os direitos de distribuição de código de terceiros, fontes, imagens, baralhos, música, efeitos sonoros e restantes assets. `LICENSE` e `NOTICE` permanecem intactos. Esta verificação não está feita. Sem evidência, os direitos de distribuição não ficam declarados como validados.
