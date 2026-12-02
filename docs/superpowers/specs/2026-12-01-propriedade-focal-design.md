# Propriedade focal interativa

Adicionar um botão “propriedade focal” na linha da própria função/cônica. O mouse pode ficar longe da curva: P acompanha a posição do ponteiro por projeção sobre a parametrização exata. Mostrar segmentos, distâncias e invariantes para parábola, elipse, hipérbole e circunferência, incluindo rotação e translação.

A parábola mostra PF e a perpendicular PD à diretriz, com PF = PD. Elipse mostra PF₁ + PF₂ = 2a; hipérbole mostra |PF₁ − PF₂| = 2a; ambas mostram PFᵢ/PDᵢ = e com as diretrizes correspondentes. Circunferência mostra PC = r, e = 0, sem diretriz finita.

## Abordagem
Reutilizar a classificação por eixos principais existente. Calcular o ponto na parametrização analítica mais próximo do mouse, mantendo P exatamente na curva. Descartadas seleção por proximidade (exigiria acertar a linha) e simples acompanhamento por x (falha em parábolas horizontais e cônicas rotacionadas). Exibir o controle em funções quadráticas, relações implícitas e comandos conica; omitir em curvas não quadráticas e degeneradas. Salvar a opção na sessão, projeto e link compartilhado. Sem dependências novas.
