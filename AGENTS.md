# SUECÃO — Regras dos agentes

**Data:** 2026-12-09. Texto curto de governo. O conteúdo completo está nos documentos de origem. Não cria regras funcionais dos jogos. A sequência de fases é a de `docs/plan/RELEASE_01_ROADMAP.md`.

Antes de alterar o projecto, ler [docs/INDEX.md](docs/INDEX.md) e a documentação aplicável: visão, âmbito da Release 01, regras de desenvolvimento, regras do jogo em causa e, quando a tarefa for de IA, `docs/ai/`.

A Release 01 são quatro jogos solo em React, TypeScript, Phaser e Capacitor, com npm. A IA dessa release é local e competente, não apenas legal. Não se inventam limiares. O nível Especialista fica para uma release posterior. O serviço `sueca-ai` existe e não é obrigatório. A entrada multiplayer fica visível, indisponível e com o texto «Brevemente», sem autenticação nem ligações. O bloqueio artificial de landscape sai em F4. A IA exclusivamente local e competente trata-se em F5. `LICENSE` e `NOTICE` não se alteram. Direitos de distribuição não estão validados.

## Autoridade

O autor decide âmbito, prioridades, aceitação e alterações materiais. Nenhum agente alarga o âmbito por iniciativa própria. Em conflito entre documentos, parar e assinalar. Não resolver sozinho.

Origem: [docs/product/DEVELOPMENT_RULES.md](docs/product/DEVELOPMENT_RULES.md).

## RULE 01

Responder curto. Responder ao pedido. Expandir só quando o autor o pedir. Se o autor escrever «Rule 01», parar a expansão e voltar ao pedido.

Origem: [docs/product/DEVELOPMENT_RULES.md](docs/product/DEVELOPMENT_RULES.md), secção 2.

## RULE AI-01

A IA é um motor genérico de decisão para jogos de cartas. Cada jogo fornece regras, objectivos, pontuação e restrições por adapters. Não duplicar lógica específica por jogo, excepto estratégia própria inevitável.

Origem: [docs/product/DEVELOPMENT_RULES.md](docs/product/DEVELOPMENT_RULES.md), secção 4.

## RULE AI-02

A IA do SUECÃO é uma camada comum de inteligência de cartas. Os bots existentes podem continuar como fallback ou executores. Para a Release 01, esta regra é direcção: não obriga a substituir os bots. A competência exigida não se satisfaz com jogadas apenas legais.

Origem: [docs/product/DEVELOPMENT_RULES.md](docs/product/DEVELOPMENT_RULES.md), secção 5, onde o nome original é RULE-AI-02.

## Separação de responsabilidades

Separar motor e regras, IA, apresentação, persistência e estatísticas, e multiplayer. Uma autoridade de regras por jogo. A UI não duplica essas regras. Phaser é o único renderer de gameplay em desenvolvimento activo. React cobre menus, HUD, modais, overlays e acessibilidade. O renderer DOM de gameplay está descontinuado: o código, o fallback e as dependências do multiplayer existente preservam-se e não se evoluem. Preservar não é manter nem evoluir. Não investir em defeitos visuais desse renderer. Não o confundir com React. A remoção do fallback avalia-se em F4, com evidência de estabilidade da mesa Phaser. Nenhum agente retoma esse renderer sem autorização do autor. A apresentação, a geometria, as animações e a interacção de gameplay usam Phaser. A validação visual dos quatro jogos usa Phaser.

## Desenvolvimento incremental

Mudanças delimitadas. Não destabilizar os outros jogos numa alteração. Preservar compatibilidade futura de iOS, Web e Windows sem desviar a prioridade Android da Release 01.

## Preservação do trabalho existente

Não apagar, reverter, limpar ou misturar trabalho local sem autorização. O multiplayer interrompido está em `preserve/multiplayer-step1c-20261207`, commit `064aa326f83b01961bfbdc2be8d4299df31b4854`. A Release 01 parte de `release/01-solo`, commit `715a57c948534e18939fc7d318b6dfc19f0bbc54`. Preservar não é o mesmo que validar.

## Regressões silenciosas

Nenhuma alteração pode comprometer a qualidade, a estabilidade ou a fidelidade dos jogos existentes sem o dizer. Assinalar o risco antes de o introduzir. Não declarar um jogo, a IA ou o Android como validados só porque o código existe.

## Validação

Distinguir implementado, validado e aceite. Testes automatizados não substituem partidas reais. Interface exige evidência visual das condições testadas. Emuladores não substituem dispositivos físicos. Cada relatório indica o que foi feito, o que foi testado, o que não foi testado e o estado Git.

## Aceitação humana

A aceitação pertence ao autor. Um agente não fecha um requisito da Release 01.

## Segredos

Não ler para o chat, imprimir ou copiar em claro passwords, keystores, `keystore.properties` ou credenciais. Não os colocar em documentação, commits ou serviços remotos.

## Git

Sem autorização explícita da tarefa: não fazer commit, push, pull, fetch, merge, PR, reset, clean, stash, nem apagar branches. Confirmar branch e HEAD no início e no fim.

Não há regras em `.cursor/rules/`. Não as criar enquanto o autor não o pedir.
