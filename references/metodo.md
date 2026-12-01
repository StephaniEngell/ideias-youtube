# Método de análise

## As métricas do `data.json`

| Campo | O que é | Como ler |
|---|---|---|
| `views` | visualizações totais | Prova alcance, mas favorece canal grande e vídeo antigo. Nunca use sozinho. |
| `metrics.outlier` | views ÷ mediana dos últimos 30 vídeos do mesmo canal (do mesmo formato, sem contar o próprio vídeo) | **A métrica principal.** Mostra quanto o tema e a embalagem superaram o normal do canal. 3x já é bom, 10x é forte e 50x ou mais é estouro. |
| `metrics.channelMedianViews` | a mediana usada no outlier | Abaixo de 1.000, o outlier fica inflado: cite, mas avise. |
| `metrics.viewsPerDay` | views ÷ dias desde a publicação | Demanda atual. Vídeo recente com views/dia alto é tendência subindo. |
| `metrics.engagementRate` | (likes + comentários) ÷ views, em % | No nicho de tutorial, 2–4% é normal e acima de 5% é público muito envolvido. Vídeo com alcance alto e engajamento baixo pode ser clickbait. |
| ⚠️ engajamento abaixo de 0,5% com muitas views | quase sempre view paga (vídeo impulsionado com anúncio) | Não use como evidência de tema. Cite no relatório só pra avisar. |
| `metrics.commentsPer1k` | comentários a cada mil views | Alto = o tema gera dúvida ou debate, ótimo pra parte 2 e pra comunidade. |
| `metrics.viewsPerSubscriber` | views ÷ inscritos | Acima de 1 = o vídeo saiu da bolha dos inscritos (o algoritmo empurrou). Usado no score quando não há mediana do canal. |
| `score` | 0–100, posição relativa **dentro desta amostra**: 50% outlier, 30% views/dia e 20% engajamento | Serve pra ordenar, não pra comparar entre pesquisas diferentes. |
| `foundBy` | termos e rankings que acharam o vídeo | Vídeo achado por vários termos ocupa um tema central do nicho. |
| `isNew` | não apareceu em pesquisas anteriores | Use pra destacar "o que mudou desde a última vez". |

## Do vídeo ao tema

1. Pegue os 25 primeiros por `score` e os de outlier ≥ 5x, mesmo que fiquem mais abaixo no score.
2. Agrupe em temas (ex.: "Claude Code do zero", "site pra vender pra cliente", "ferramenta grátis X", "IA substitui programador?"). Um tema é forte quando tem 2 ou mais outliers de canais diferentes.
3. Pra cada tema, anote: melhor outlier, soma de views, se está subindo (views/dia dos mais recentes) e quantos canais grandes já cobriram (saturação).
4. Classifique:
   - **Comprovado e aberto**: outliers fortes, poucos vídeos bons em PT ou nenhum do DevClub. Prioridade máxima.
   - **Comprovado e saturado**: muitos canais grandes já fizeram. Só entra com ângulo diferente (mais iniciante, projeto real, comparação, a história dela).
   - **Subindo**: recente, views/dia alto, poucos vídeos. Janela curta, então a sugestão é gravar logo.
   - **Gringo sem versão BR**: forte na passada `--lang en` ou nos `discarded` com idioma `en`, sem equivalente em PT.

## Embalagem: título e thumbnail

Pros 10 melhores, registre o padrão do título. Os que mais aparecem nesse nicho:

- **Do zero / pra iniciantes / pra pessoas normais**: promete acessibilidade.
- **Tempo curto**: "em 20 minutos", "em 30 minutos".
- **Curso completo / guia definitivo**: promete tudo num lugar só, e costuma ter muitos capítulos.
- **Número + segredo**: "7 funcionalidades que 99% não conhece".
- **Desafio pessoal**: "só posso sair do quarto quando…".
- **Dinheiro**: "site de R$ 10.000". Performa, mas confira se o vídeo ensina algo de verdade.
- **Alerta / medo**: "TÁ CORRENDO RISCO", "nunca te ensinaram assim".
- **Grátis**: "de graça", "gratuito", "sem pagar".

Abra as thumbnails de `thumbs/` e anote: tem rosto? Expressão? Quantas palavras? Mostra o resultado (o site pronto) ou a ferramenta (logo)? Não generalize a partir de uma ou duas imagens.

Os capítulos (`chapters`) dos vídeos longos mostram a estrutura que segurou o público e servem de esqueleto de roteiro.

## Lacunas: onde as ideias mais valiosas aparecem

- **Autocomplete sem vídeo bom**: uma sugestão de `suggestions` sem nenhum vídeo forte na amostra. Exemplo: "claude code de graça" no autocomplete mostra que muita gente busca isso.
- **Pedidos e dúvidas**: em `audience`, junte pedidos parecidos. Cinco comentários perguntando a mesma coisa formam uma pauta pronta, e o título pode usar as palavras deles.
- **Tema gringo**: veja acima.
- **Ângulo DevClub**: tema comprovado que ninguém fez pro iniciante absoluto, ou com projeto prático do começo ao fim no ar.

## Cruzamento com o DevClub (`ownChannel`)

- Liste os vídeos do DevClub com outlier ≥ 2: eles mostram o que **esse público** já aprovou. É a evidência mais forte de todas.
- Antes de sugerir uma ideia, procure palavras-chave do tema nos títulos do canal. Se já existe, sugira continuação, versão atualizada ou outro ângulo, e diga qual vídeo já existe.
- Compare a mediana do DevClub com a dos canais da amostra pra calibrar a expectativa (um tema que deu 10x num canal pequeno não promete 10x no DevClub).

## O que este método não vê

Retenção, CTR, origem do tráfego e receita ficam no YouTube Studio de cada canal. Busca e recomendação mudam por pessoa e por dia. A amostra é o que o YouTube mostrou pra estes termos hoje, não o nicho inteiro. Diga isso no relatório, em uma linha.
