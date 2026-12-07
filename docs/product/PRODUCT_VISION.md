# SUECÃO — Visão de produto

**Data:** 2026-12-07 · **Versão documental:** 1.0 · **Estado:** consolidação das decisões do autor (grupos 1–8), para revisão documental.

## 1. Identidade e âmbito

O SUECÃO pretende ser inicialmente um simulador fiel de Sueca, Hearts, Spades e King, com inteligência artificial competente, experiência visual e sonora polida e funcionamento solo integralmente offline. Numa segunda fase evoluirá para uma plataforma social e competitiva. É um projecto pessoal com potencial de rentabilização e crescimento comercial.

- Google Play é a prioridade. Preservar a possibilidade de iOS, Web e Windows; finalidade comercial da versão web ainda por decidir.
- PT e EN no lançamento; ES posteriormente. Não foi decidida uma restrição territorial nem uma lista definitiva de países.
- Marca definitiva em reflexão; SUECÃO é o nome de trabalho.
- Publicar uma versão funcional e polida, acrescentando funcionalidades à medida que forem validadas.

## 2. Jogos e inteligência artificial

Uma versão de referência fiel às regras de cada jogo; mutators/variantes apenas quando aplicáveis e prontos. Para King, respeitar a variante portuguesa clássica documentada pelo autor. Fácil, Médio e Difícil inicialmente; Especialista numa segunda fase.

Cada IA conhece apenas as suas cartas e a informação pública legitimamente disponível, incluindo histórico público e regras. Pode inferir probabilidades, não consultar mãos privadas adversárias. IA local prioritária; serviço remoto não necessário para a primeira publicação. Preservar a visão de uma camada comum de inteligência de cartas com adapters específicos por jogo, sem impor uma reescrita imediata.

Avaliar competência através de torneios automatizados, análise estatística e partidas humanas, além de testes de regras. Regras consultáveis no lançamento; treino, tutoriais, sugestões e explicações quando prontos. Formatos/duração configuráveis previstos para segundo ou terceiro upgrade, sem compromisso de calendário. Personalidades dos adversários na fase social.

## 3. Experiência

Identidade visual coerente entre jogos, respeitando as particularidades de cada um. Portrait prioritário no smartphone; landscape funcional; tablet e desktop adaptáveis ao espaço disponível. Phaser como renderer único da mesa é o objectivo, salvo alternativa superior demonstrada; React mantém as restantes interfaces.

Primeiro toque selecciona, segundo toque na carta joga; seleccionar outra substitui a selecção. Alternativas só mediante avaliação. Pausa manual desde o início; velocidade configurável mais tarde. Animações de distribuição, baralhamento, corte, jogada e recolha fundamentais, conforme as regras de cada jogo. Legibilidade, contraste, alvos de toque adequados e informação não dependente apenas da cor; acessibilidade avançada a evoluir sem remover a existente.

Apenas temas, baralhos, ambientes, música e efeitos que tenham qualidade visual/sonora validada. Conteúdos iniciais incluídos na instalação; catálogos opcionais descarregáveis no futuro. Retoma exacta de partida após interrupção ou encerramento.

## 4. Multiplayer e social

Primeira publicação exclusivamente solo. Entrada multiplayer visível, inactiva, com indicação de disponibilidade futura, sem estabelecer ligação. Preservar o trabalho existente sem comprometer solo.

Evoluir jogo a jogo, com estimativa individual após o lançamento; um por semana é uma ambição, não prazo assumido. Ordem: salas privadas, públicas, matchmaking, torneios. Permitir combinações de humanos e IA, substituição de humanos ausentes por IA e futuramente entrada de humanos em lugar de IA durante a partida. Arquitectura casual proporcional aos riscos; autoridade de servidor indispensável para competição, rankings e torneios.

Social: amigos, convites, chat e mensagens predefinidas primeiro; rankings e perfis públicos depois; clubes, espectadores e repetições posteriormente.

## 5. Dados e progressão

Sem contas na primeira versão. Estatísticas locais por jogo: partidas, vitórias/derrotas, percentagens, dificuldade, recordes, tempo e métricas específicas. Guardar detalhe de mãos, vazas e cartas jogadas desde o início, ainda que análise avançada seja posterior. Consulta, exportação e eliminação dos dados pelo utilizador. Telemetria transparente e respeitadora da privacidade, para erros, crashes e utilização; mecanismo e dados exactos por definir.

Posteriormente: contas, sincronização entre dispositivos de preferências, histórico, estatísticas, conquistas e partidas; XP, níveis, medalhas, desafios e desbloqueios. Sem moeda virtual prevista nesta fase.

## 6. Modelo comercial

Freemium como direcção futura. Primeira publicação gratuita, sem anúncios. Publicidade só após existir base de utilizadores, em zonas delimitadas, nunca ecrã completo nem interrupção de partidas. Definir dimensões e frequência antes de implementar. Premium por compra única para remover publicidade e possíveis benefícios adicionais. Personalização comercializável; nunca vantagens competitivas nem qualidade de IA condicionada por pagamento. Custos operacionais mínimos, proporcionais à utilização.

## 7. Arquitectura e processo

Manter React, TypeScript, Phaser e Capacitor salvo benefício comprovado de mudança. Separar regras/motores, IA, apresentação, persistência/estatísticas e multiplayer. Preservar infraestrutura e trabalho existentes, avaliar serviços activos individualmente e evitar despesas desnecessárias. Ampla compatibilidade Android sem sacrificar qualidade. Actualizações modulares.

Autor decide; ChatGPT analisa e planeia; Cursor implementa, testa e documenta; Copilot CLI audita independentemente; Perplexity investiga quando necessário. Nenhum agente altera o âmbito autonomamente. Validação técnica, funcional, visual e física proporcional, com aceitação do autor.

## 8. Publicação e evolução

Publicar apenas com os quatro jogos fiéis, IA competente, partidas completas estáveis, interface coerente, offline e retoma correctos, desempenho aceitável. Testar primeiro com o autor, depois grupo seleccionado; equipamentos físicos pequenos/grandes, tablet, equipamento menos potente e emuladores. Testes internos → fechados → publicação pública, sujeitos às regras aplicáveis da Google Play. Incluir reporte de erros, sugestões, novidades e funcionalidades previstas. Actualizações pequenas, frequentes e validadas.

Prioridades pós-lançamento (ordem provisória aprovada):

1. Correcções e melhorias com utilização real.
2. Contas e sincronização.
3. Multiplayer privado, jogo a jogo.
4. Amigos, chat e social.
5. Multiplayer público.
6. Progressão, XP e conquistas.
7. Monetização.
8. Rankings, competição e torneios.

Outras melhorias previstas nos grupos anteriores entram quando prontas; a ordem acima não é calendário nem roadmap técnico.

**Princípio permanente:** nenhuma nova funcionalidade deve comprometer a qualidade, estabilidade ou fidelidade dos jogos existentes.

## Questões em aberto

Marca; países de distribuição; papel comercial web; requisitos Google Play; critérios quantitativos de IA/desempenho; dispositivos mínimos; desenho de telemetria, estatísticas e suporte; estimativas e sequência técnica. Não são decisões delegadas aos agentes.
