# Propriedade focal Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans para implementar nesta sessão.

**Goal:** Botão propriedade focal com ponto e medidas acompanhando o mouse em todas as cônicas reais não degeneradas.

**Architecture:** Módulo puro identifica a cônica, parametriza seus eixos e fornece ponto, segmentos e relações. app.js integra botão, desenho e persistência.

**Tech Stack:** JavaScript ES modules, Node test, Canvas 2D e Playwright já disponível.

**Spec:** docs/superpowers/specs/2026-12-01-propriedade-focal-design.md

## Global Constraints
- Sem dependências novas; preservar os demais controles.
- P deve pertencer à curva mesmo com mouse afastado.
- Distâncias à diretriz são perpendiculares; correspondência correta entre foco e diretriz.

## Review Focus
- Rotação e parábolas abrindo para coordenadas negativas.
- Dois ramos da hipérbole e pontos nos vértices.
- Circunferência sem diretriz finita.
- Alteração de parâmetros e restauração da opção.
- Curvas não quadráticas e degeneradas sem botão.

### Task 1: Matemática e interação integradas
**Files:** Create src/conic-focal.js, test/conic-focal.test.mjs, browser-tests/conic-focal.mjs; modify src/app.js, src/share-scene.js, sw.js, README.md.

**Interfaces:** focalConicForEquation(eq, ctx) retorna modelo ou null; traceConicFocal(model, {x,y}) retorna P, segmentos, projeções e medidas; conicFocalRelations(model) retorna fórmulas explicativas.

- [x] Escrever e executar testes RED de pertencimento, invariantes, projeções perpendiculares, orientação, detecção e rejeição.
- [x] Implementar modelo e projeção analítica; executar testes matemáticos GREEN.
- [x] Integrar botão acessível, segmentos coloridos com medidas, quadro de relações e persistência.
- [x] Executar teste real no navegador de ativação, movimento afastado, desativação, recarga e mudança de parâmetros; verificar imagem.
- [x] Atualizar cache offline e ajuda; executar npm test e git diff --check; revisar diff.

## Revisão final
- Revisão independente encontrou uma função oscilatória que coincidia com as amostras de uma parábola e a perda do botão em f(t)/f(X). Ambas corrigidas com testes de regressão RED→GREEN: validação polinomial da expressão e normalização compartilhada com o parser.
- Conferidos os temas claro/escuro; medidas e perpendiculares renderizadas no Canvas.
