# SUECÃO — Regras de desenvolvimento

**Data:** 2026-12-07 · **Versão documental:** 1.0 · **Estado:** consolidação proposta das regras existentes e dos princípios aprovados; não substitui automaticamente regras do repositório.

## 1. Autoridade e processo

- O autor decide âmbito, prioridades, aceitação e alterações materiais. ChatGPT: estratégia, arquitectura, prompts e análise. Cursor: implementação, testes e documentação. Copilot CLI: auditoria independente. Perplexity: investigação quando necessária.
- Nenhum agente altera âmbito por iniciativa própria. Distinguir facto, inferência e informação desconhecida; indicar limitações e evidência.
- Respeitar o modo autorizado de cada tarefa. READ-ONLY não permite alterar código, documentação, dependências, Git ou serviços; não executar builds/testes quando expressamente excluídos.
- Não executar commit, push, merge ou PR sem autorização explícita. Não descartar, reverter, limpar ou misturar trabalho local sem autorização. Confirmar branch, HEAD e estado inicial/final em trabalhos sobre o repo.
- Proteger credenciais, keystore, fonte Android local não versionada, AVD e recursos partilhados. Não expor segredos. Validar estratégia de backup da assinatura antes de release.
- Documentos com data explícita; manter rastreabilidade entre decisões, alterações, testes e aceitação. Não declarar concluído por existência de código.

## 2. RULE 01 — NÃO POPULAR O CHAT (preservada)

Responder curto por defeito. Responder apenas ao que foi pedido. Não acrescentar listas, planos, alternativas ou contexto extra sem pedido explícito. Não transformar perguntas simples em relatórios. Só expandir quando o utilizador pedir: «desenvolve», «detalha», «faz extensivo», «go wild», «relatório», «plano completo» ou equivalente.

Se o utilizador escrever «Rule 01», corrigir imediatamente: parar expansão; resumir; voltar ao pedido literal.

## 3. Arquitectura

Manter React, TypeScript, Phaser e Capacitor salvo vantagem concreta demonstrada e decisão do autor. Separar motor/regras, IA, apresentação, persistência/estatísticas e multiplayer. Uma autoridade de regras por jogo; não duplicar regras na UI. Phaser é o único renderer de gameplay em desenvolvimento activo. React cobre menus, HUD, modais, overlays e acessibilidade. O renderer DOM de gameplay está descontinuado como tecnologia activa (2026-12-08). O código, o fallback e as dependências do multiplayer existente preservam-se temporariamente e não se evoluem. Preservar não é manter nem evoluir. Não investir na correcção dos seus defeitos visuais. Não o confundir com React. A remoção do fallback avalia-se em F4, mediante evidência de estabilidade da mesa Phaser. A fase era F2 na sequência anterior a 2026-12-09. Nenhum agente retoma esse renderer sem autorização do autor. A frase anterior, «Não eliminar DOM enquanto a substituição não estiver validada», fica substituída por esta decisão; o código não se apaga nesta fase. Apresentação, geometria, animações e interacção de gameplay usam Phaser. A validação visual dos quatro jogos usa Phaser. Preservar geometria e contratos existentes, corrigindo regressões através de mudanças delimitadas e observáveis.

Actualizações modulares; não destabilizar outros jogos. Preservar compatibilidade futura iOS, Web e Windows sem desviar a prioridade Android. Avaliar custos e utilização efectiva de cada serviço, sem destruir trabalho anterior. Não confundir configuração com serviço operacional.

## 4. RULE AI-01 — IA de cartas, não bot por jogo (preservada)

A IA deve ser desenhada como motor genérico de decisão para jogos de cartas. Cada jogo fornece regras, objectivos, pontuação e restrições através de adapters. A IA não deve duplicar lógica específica por jogo, excepto estratégia própria inevitável.

## 5. RULE-AI-02 — Card Intelligence Layer (preservada)

A IA do Suecão não deve ser tratada apenas como bot de jogo. Deve ser uma camada global de inteligência para jogos de cartas, capaz de raciocinar sobre regras, contexto, risco, memória e aprendizagem. Os bots existentes podem continuar a existir como fallback ou executores, mas a decisão estratégica deve tender para uma camada comum.

### Aplicação à Release 01

IA local, três dificuldades, decisões legais e sem acesso a cartas privadas de adversários. Informação pública e inferência estratégica permitidas. Desde 2026-12-09, a Release 01 exige IA competente, não apenas legal. Essa exigência não inventa limiares, não introduz o nível Especialista e não obriga a substituir os bots. A arquitectura de referência anterior inclui Legal Move Engine, Hand Evaluator, Trick/Round Context Evaluator, Risk/Reward Scorer, Memory of Played Cards, Strategy Profiles e Game Adapters (Sueca, Hearts, Spades, King). É direcção arquitectural, não obrigação de implementar tudo de novo antes de publicar.

Reutilizar inventário Fase 0 e catálogo de métricas Fase 1 (2026-05-31), verificando actualidade contra código. Os seis originais estão em `docs/reference/originals/` e não se alteram. A referência histórica a IA externa Hard não é requisito da Release 01; avaliar a estratégia local. Avaliar decisões por jogo/contrato, torneios automatizados, estatística e partidas humanas. Não inventar limiares de qualidade. King respeita o documento do autor e respostas de validação; não substituir variantes sem decisão.

## 6. Offline, dados e segurança

Solo integralmente offline, assets aprovados locais, sem conta. Telemetria e suporte não podem impedir jogar; transparência, controlo e tratamento proporcional dos dados. Guardar dados necessários às estatísticas e histórico aprovados; definir retenção/exportação/eliminação. Não activar multiplayer na Release 01. Preservar trabalho existente e impedir interferência no solo. Futuro multiplayer: privacidade das mãos, identidade por lugar, validação de acções e autoridade adequada; competição requer autoridade de servidor. Avaliar serviços efectivamente expostos, mesmo quando funcionalidades não fazem parte do lançamento.

## 7. Validação e aceitação

**Nenhuma nova funcionalidade deve comprometer a qualidade, estabilidade ou fidelidade dos jogos existentes.**

- Testes automatizados de regras e regressões são necessários, mas não substituem execução real.
- Para UI, produzir evidência visual real dos estados afectados; distinguir capturas de execução de diagramas e propostas. Confirmar renderer, viewport, orientação e condições testadas. Se o autor não consegue observar, não considerar a validação visual concluída.
- Validar partidas completas, interrupções/retoma, offline, interacções, animações, idiomas e compatibilidade nos dispositivos relevantes. Emuladores complementam, não substituem testes físicos.
- Cada relatório deve indicar alterações, evidência, testes executados/não executados, resultados, limitações, riscos e estado Git. Propor classificação implementado/validado/aceite separadamente. Aceitação pertence ao autor.
- Antes de publicação, confirmar requisitos oficiais Play, licenças e privacidade, assinatura e reprodutibilidade do build. Não assumir conformidade a partir de configurações antigas.

## 8. Fontes e articulação

Regras disponibilizadas ao projecto e consultadas: `Criar Regras Projeto.txt`, `RULE-01.txt`, `arquitecura_1.txt` (AI-01 e arquitectura), `RULE-AI-02-—-Card-Intelligence-Layer.txt`. Consultados os enquadramentos de `Fase-0.txt`, `Fase-1-—-Catálogo-de-Métricas-por-Jogo.txt`, `REGRAS-KING-do-autor.txt` e `RESPOSTAS_KING.txt`; estes mantêm-se referências específicas, sem reescrita ou validação integral nesta tarefa.

Decisões dos grupos 1–8 de 2026-12-07, consolidadas em `PRODUCT_VISION.md` e `RELEASE_01_SCOPE.md`. O inventário completo das rules efectivamente instaladas em Cursor/GitHub e dos documentos do repositório não foi executado aqui. Cursor deverá comparar os documentos, assinalar conflitos e propor integração sem sobrescrever automaticamente qualquer regra. Em caso de conflito, decisão explícita do autor.
