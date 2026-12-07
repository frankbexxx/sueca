# SUECÃO — Estado actual

**Data:** 2026-12-07

## Objectivo actual

Preparar a Release 01: Android, quatro jogos solo, PT e EN, gratuito, sem anúncios, sem contas, IA local. Visão em [product/PRODUCT_VISION.md](product/PRODUCT_VISION.md). Âmbito em [product/RELEASE_01_SCOPE.md](product/RELEASE_01_SCOPE.md).

## Branch activa

`release/01-solo`

HEAD e `v2-main`: `715a57c948534e18939fc7d318b6dfc19f0bbc54`

## Baseline

O commit `715a57c948534e18939fc7d318b6dfc19f0bbc54` é a baseline solo da Release 01. Existir código nesta baseline não significa que os jogos ou o Android estejam validados.

## Preservação

O multiplayer interrompido está preservado, não validado.

- Branch: `preserve/multiplayer-step1c-20261207`
- Commit: `064aa326f83b01961bfbdc2be8d4299df31b4854`

Preservar o trabalho é distinto de o aceitar como comportamento da Release 01. Essa branch não é a linha de desenvolvimento da Release 01.

## Backups

Os backups de 2026-12-07 foram verificados em `E:\SUECAO_BACKUP\2026-12-07` e `G:\SUECAO_BACKUP\2026-12-07`. Incluem o projecto Android sem a chave em claro, o bundle Git, documentação de produto e auditoria, e o arquivo `suecao-signing-backup.7z`.

O arquivo de assinatura está cifrado. A password não está no backup nem nesta documentação. A recuperação da chave depende dessa password.

Os backups não incluem todos os assets originais não versionados. Também não incluem `node_modules`, `dist`, AVD, SDK nem Gradle global.

## Âmbito da Release 01

Solo dos quatro jogos, com IA exclusivamente local. A entrada multiplayer fica visível e indisponível, com a indicação «Brevemente», sem autenticação nem ligações. Fora do lançamento: multiplayer activo, contas, anúncios e compras.

As dez contradições revistas em F0.4B estão resolvidas em [INDEX.md](INDEX.md). `LICENSE` e `NOTICE` mantêm-se intactos. Os direitos de distribuição ainda não estão validados.

## Progresso da F0

| Passo | Estado |
|-------|--------|
| F0.1 | PASS |
| F0.2 | PASS |
| F0.3 | PASS |
| F0.4 | PASS |
| F0.5 | PENDING |

## Trabalho pendente

F0.5 ainda não começou. F1 a F7 estão planeadas, sem tarefas detalhadas aprovadas.

Implementação futura já decidida: retirar o bloqueio artificial de landscape em F2; garantir IA exclusivamente local em F3, preservando o serviço remoto; adiar «Session is full» para a fase multiplayer futura. PostgreSQL mantém-se, sem classificação de obsoleto.

A investigação dos requisitos actuais da Google Play está por fazer. A verificação dos direitos de distribuição é obrigatória antes da publicação e ainda não tem evidência.

Notas visuais já registadas e ainda sem aceitação de produto: posição do Continuar e densidade do HUD no canto superior direito.

## Roadmap

[plan/RELEASE_01_ROADMAP.md](plan/RELEASE_01_ROADMAP.md)
