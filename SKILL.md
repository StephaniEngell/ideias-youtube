---
name: ideias-youtube
description: Descobre ideias de vídeo pro canal do DevClub (frontend e programação com IA, público iniciante) a partir dos vídeos que mais performaram no YouTube. Mede views, views por dia, engajamento e quantas vezes cada vídeo superou a média do próprio canal (outlier), lê o autocomplete do YouTube, os pedidos e dúvidas nos comentários, compara com o que o DevClub já publicou e entrega um relatório com ranking, padrões de título e uma pauta de ideias com evidência e link. Use quando a Stephani digitar /ideias-youtube ou disser que está sem ideia pro próximo vídeo, pedir pauta, perguntar o que está bombando ou em alta no YouTube no nicho, quiser saber quais vídeos de concorrentes estouraram ou pedir pesquisa de temas pro canal, mesmo sem dizer "pesquisa". Não use pra pesquisar o cliente de um produto (isso é a pesquisa-cliente-br).
---

# Ideias de vídeo pelo que performa no YouTube

O objetivo é que a Stephani nunca mais fique sem ideia, e que cada ideia venha com prova: um vídeo real que mostra que o tema atrai gente. Ideia sem evidência é palpite, e a skill existe pra trocar palpite por dado. Escreva tudo em português, com o público dela em mente: gente que está começando, quer usar IA pra construir frontend e muitas vezes nem domina o computador.

## 1. Entenda o pedido (sem interrogatório)

Decida três coisas. Pergunte só se o pedido for ambíguo de verdade.

- **Tema**: sem tema, use os termos padrão do nicho em `config.json` (rode sem `--queries`). Com tema ("quero ideias sobre deploy"), escreva de 3 a 6 termos **como o aluno digita na busca**: `deploy vercel`, `colocar site no ar`, `hospedar site grátis`. Termos curtos e populares rendem mais que frases longas.
- **Período**: `year` é o padrão (temas que provaram demanda). Pra "o que está em alta agora", use `month`. Pra temas perenes ("o que sempre funciona"), use `all`.
- **Formato**: `long` (padrão), `shorts` ou `all`. Os números de Shorts e de vídeo longo não se comparam: nunca misture os dois num mesmo ranking.

## 2. Colete

Os scripts ficam na pasta desta skill (o "Base directory" mostrado ao carregá-la). Na primeira vez da conversa:

```
node "<pasta da skill>/scripts/collect.mjs" --check
```

Se avisar que o yt-dlp está velho, rode `python -m pip install -U yt-dlp` antes (ele foi instalado pelo pip; `yt-dlp -U` não funciona). Depois, a coleta principal (timeout de 10 minutos; leva de 1 a 3):

```
node "<pasta da skill>/scripts/collect.mjs" --period year
node "<pasta da skill>/scripts/collect.mjs" --queries "termo 1;termo 2;termo 3" --name "deploy" --period year
```

**Rode também a passada gringa** quando o pedido for amplo ("sem ideia", "pauta do mês"). Os temas costumam estourar em inglês de 1 a 3 meses antes de chegar ao Brasil, e é aí que mora a vantagem de quem chega primeiro:

```
node "<pasta da skill>/scripts/collect.mjs" --lang en --period month --comment-videos 6
```

Opções úteis: `--format shorts`, `--min-views 5000` (corta ruído), `--max-videos 120` (amostra maior, mais lenta), `--channel <url do canal>` (repetível: inclui os vídeos que estouraram num canal específico), `--no-history` (testes que não devem entrar no histórico). Tudo é grátis: yt-dlp + autocomplete do YouTube, sem chave e sem crédito.

O script imprime o top 15 e, na última linha, o caminho do `data.json`. Leia o `data.json` inteiro antes de concluir qualquer coisa. Ele traz:

- `videos`: ordenados por `score`, com `metrics` (outlier, views/dia, engajamento, views por inscrito), `foundBy` (qual termo achou), `chapters`, `tags`, `topComments` dos melhores e `isNew` (não aparecia em pesquisas anteriores).
- `suggestions`: o autocomplete do YouTube, ou seja, o que as pessoas digitam.
- `audience.pedidos` e `audience.duvidas`: comentários com pedido de vídeo ou dúvida, ordenados por curtidas.
- `recurringChannels`: canais que aparecem mais de uma vez. São as referências do nicho e boas candidatas a `watchChannels` no `config.json`.
- `ownChannel`: os últimos 150 vídeos e 60 Shorts do DevClub, com o outlier de cada um.
- `discarded`: o que saiu e por quê. Vídeo em inglês que aparece numa busca em português é sinal de tema gringo que ainda não tem versão brasileira forte.
- Thumbnails dos melhores em `thumbs/`. Abra as 6 primeiras com a ferramenta de leitura de imagem pra analisar a embalagem.

## 3. Analise

Siga `references/metodo.md`. O resumo:

1. **Outlier primeiro, views depois.** Um vídeo com 30 mil views num canal que costuma fazer 2 mil (15x) prova mais sobre o tema que um vídeo com 500 mil num canal que sempre faz 400 mil. Views altas em canal grande provam o canal, não o tema.
2. **Agrupe por tema**, não por vídeo. Três outliers sobre "Claude Code do zero" valem mais que um viral isolado.
3. **Separe tema de embalagem.** Pra cada tema forte, anote o formato do título e o que a thumbnail promete.
4. **Ache lacunas**: termo com muito autocomplete e poucos vídeos bons em PT; tema gringo sem versão brasileira; pergunta repetida nos comentários sem vídeo que responda.
5. **Cruze com o DevClub**: o canal já fez? Como foi o outlier dele lá? Um tema que já deu certo no canal pode ganhar parte 2; um que já foi feito e flopou precisa de outra embalagem, não de repetição.
6. **Filtre pelo encaixe**: frontend, IA como ferramenta, iniciante, projeto prático, a história da Stephani (Direito → engenheira no iFood). Tema de "ganhar dinheiro com IA" pode performar, mas só entra se der pra ensinar algo de verdade.

## 4. Escreva o relatório

Use o modelo de `references/relatorio.md` e salve como `relatorio.md` na mesma pasta do `data.json`. Regras que tornam o relatório confiável:

- **Todo número vem do `data.json`, com link do vídeo.** Não arredonde pra cima, não invente média, não estime views. O que for leitura sua aparece como leitura sua.
- **Diga o tamanho da amostra e os limites**: quantos vídeos, quais termos, que o YouTube mostra no máximo algumas dezenas de resultados por busca e que engajamento público só tem likes e comentários (retenção e CTR só o dono do canal vê).
- **Outlier com base fraca merece aviso**: canal com mediana abaixo de 1.000 views infla o número. Cite, mas marque.
- **Cite comentários literalmente**, com curtidas, sem corrigir o português.
- **Toda ideia tem evidência**: pelo menos um vídeo (link + outlier) ou um pedido/autocomplete. Ideia sem evidência vai pra "apostas", separada.

Depois, acrescente as ideias novas no fim de `~/pesquisas-youtube/ideias-sugeridas.md` (crie se não existir) com a data, uma linha por ideia e o status `[ ] nova`. Antes de sugerir, leia esse arquivo: não repita ideia já sugerida, a menos que haja evidência nova, e nesse caso diga o que mudou. Se ela disser que gravou ou descartou uma ideia, atualize o status (`[x] gravada`, `[-] descartada`).

## 5. Entregue

No chat: as 5 melhores ideias (título provisório + a evidência em uma linha), o caminho completo do `relatorio.md` e quantos vídeos entraram na amostra. Depois ofereça, em uma linha só: transformar o relatório numa página na estética DevClub, roteirizar a ideia escolhida (no formato de roteiro em página HTML que ela já usa nas gravações) ou salvar no Obsidian. Se a regra do Obsidian estiver na memória, atualize a nota do projeto do canal.

## Se der erro

- `HTTP Error 429` ou "Sign in to confirm you're not a bot": o YouTube limitou o acesso. Espere uns minutos e rode de novo com `--max-videos 40`. Não fique repetindo em sequência.
- Erro de extração ou JSON inválido: atualize o yt-dlp (`python -m pip install -U yt-dlp`) e tente uma vez.
- Autocomplete falhou: siga sem ele e diga no relatório.
- Outliers absurdos em todos os vídeos (milhares de x): a leitura de views do canal quebrou (o YouTube mudou o texto). Apague `~/.cache/ideias-youtube/channels.json`, rode uma vez e, se continuar, avise em vez de publicar os números.
- Poucos vídeos analisados: os termos estão restritos ou o período curto demais. Amplie uma vez.
