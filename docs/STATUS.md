# SUECÃO — Estado actual

**Data:** 2026-12-09

## Objectivo actual

Preparar a Release 01: Android, quatro jogos solo, PT e EN, gratuito, sem anúncios, sem contas, IA local. Visão em [product/PRODUCT_VISION.md](product/PRODUCT_VISION.md). Âmbito em [product/RELEASE_01_SCOPE.md](product/RELEASE_01_SCOPE.md).

## Branch activa

`release/01-solo`

Parent de F0.4: `b6ac7fa56d6f9b485b8f189734ed5678127b8f7e`

`v2-main`: `715a57c948534e18939fc7d318b6dfc19f0bbc54`

F1.0D, Continuar de fim de vaza: `7913db27b36fcc1b938a94de4f16fa416e4c0383`. Este alinhamento de renderer segue esse commit.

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
| F0.5 | PASS |

F0 está integralmente concluída. F0.5 inclui o restauro do frontend, a baseline visual e o APK debug. A baseline visual foi aceite com reservas; a reserva do Continuar ficou resolvida em F1.0.

## F1.0 — Continuar de fim de vaza

| Passo | Estado |
|-------|--------|
| F1.0A | PASS |
| F1.0B | IMPLEMENTED / AUTHOR ACCEPTED |
| F1.0C | PASS |
| F1.0D | PASS |
| F1.0E | PASS |
| F1.0F | Consolidação neste commit |

F1.0 está integralmente concluída. O autor aceitou visual e funcionalmente o Continuar nos quatro jogos, no renderer Phaser. A suite frontend reportada em F1.0B foi 2106 testes, PASS. Testes automáticos não substituem essa aceitação.

## F1 — Levantamento e roadmap

F1.1 a F1.4 estão consolidadas. F1.5 fecha o inventário, a arquitectura e o roadmap, em [audits/2026-12-09_F1.5_ANALISE_INTEGRADA.md](audits/2026-12-09_F1.5_ANALISE_INTEGRADA.md). F1 fica concluída como levantamento. Nenhum jogo está aceite para publicação. F2 não está iniciada.

Foram observados problemas de geometria no renderer DOM. A origem não ficou demonstrada. Esse renderer está descontinuado: não se investe na correcção desses defeitos. O código, o fallback e as dependências do multiplayer existente preservam-se. A remoção do fallback avalia-se em F4, com evidência de estabilidade.

## Validação visual

Identificar URL, renderer, resolução e perfil geométrico. Comparar antes e depois em condições equivalentes. Observar a mesa completa, não apenas o componente. Não confundir testes automáticos com aceitação visual.

## Trabalho pendente

F2 a F7 estão aprovadas em [plan/RELEASE_01_ROADMAP.md](plan/RELEASE_01_ROADMAP.md) e não estão iniciadas. A sequência anterior, com geometria em F2 e IA em F3, foi substituída em 2026-12-09.

Implementação futura já decidida: fundação funcional em F2, incluindo o empate individual do King e as regras D1 e F1; persistência em F3; geometria, apresentação e retirada do bloqueio artificial de landscape em F4, no Phaser; IA local e competente em F5, preservando o serviço remoto e sem o tornar obrigatório; acabamento em F6; validação e publicação em F7. O nível Especialista fica para uma release posterior. «Session is full» adia-se para a fase multiplayer futura. PostgreSQL mantém-se, sem classificação de obsoleto. Não há tarefa de melhoria visual do renderer DOM.

D1 e F1 do King estão aprovadas e ainda não estão no motor. Três Nulos, a sua equivalência especial e o direito de opção continuam por decidir. O distribuidor do Spades também.

A investigação dos requisitos actuais da Google Play está por fazer. A verificação dos direitos de distribuição é obrigatória antes da publicação e ainda não tem evidência.

Nota visual ainda sem aceitação de produto: densidade do HUD no canto superior direito.

## Roadmap

[plan/RELEASE_01_ROADMAP.md](plan/RELEASE_01_ROADMAP.md)
