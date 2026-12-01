# ideias-youtube

Skill do Claude Code que encontra ideias de vídeo para o canal do DevClub a partir do que mais performou no YouTube.

## O que ela faz

1. Busca os termos do nicho no YouTube de dois jeitos: os mais vistos do período e os mais relevantes.
2. Lê os detalhes de cada vídeo: views, likes, comentários, inscritos, data, capítulos e tags.
3. Calcula a mediana dos últimos 30 vídeos de cada canal e o **outlier**, ou seja, quantas vezes o vídeo superou o normal do canal.
4. Dá um score de 0 a 100 dentro da amostra: 50% outlier, 30% views por dia e 20% engajamento.
5. Lê o autocomplete do YouTube, os comentários dos melhores vídeos (separando pedidos e dúvidas) e o histórico do canal DevClub.
6. Baixa as thumbnails dos melhores e salva tudo em `~/pesquisas-youtube/<data>-<nome>-<período>/data.json`.
7. O Claude lê os dados e escreve o `relatorio.md` com uma pauta de ideias, cada uma com evidência e link.

Tudo grátis: usa só o [yt-dlp](https://github.com/yt-dlp/yt-dlp) e o autocomplete público do YouTube. Não precisa de chave.

## Requisitos

- Node 18+
- yt-dlp no PATH (`python -m pip install -U yt-dlp`)

## Uso

```bash
node scripts/collect.mjs --check
node scripts/collect.mjs                                   # termos padrão do nicho, último ano
node scripts/collect.mjs --queries "deploy vercel;colocar site no ar" --name deploy
node scripts/collect.mjs --lang en --period month          # tendências gringas
node scripts/collect.mjs --format shorts
node scripts/collect.mjs --channel https://www.youtube.com/@canal
```

| Opção | Padrão | |
|---|---|---|
| `--queries` | termos do `config.json` | separados por `;` |
| `--lang` | `pt` | `pt`, `en` ou `any` |
| `--period` | `year` | `week`, `month`, `year` ou `all` |
| `--format` | `long` | `long`, `shorts` ou `all` |
| `--per-search` | 20 | resultados lidos por busca (cada termo faz 2 buscas) |
| `--max-videos` | 80 | vídeos analisados em detalhe |
| `--min-views` | 1000 | |
| `--comment-videos` / `--comments` | 12 / 40 | quantos vídeos têm comentários lidos e quantos comentários por vídeo |
| `--thumbs` | 12 | thumbnails baixadas |
| `--channel` | — | canal extra para acompanhar (pode repetir) |
| `--name` | — | nome da pasta da pesquisa |
| `--no-suggest`, `--no-own`, `--no-history` | — | desligam autocomplete, canal próprio e histórico |

`config.json` guarda o canal próprio, os termos padrão em pt/en e os `watchChannels` (canais acompanhados sempre).

## Detalhes que custaram caro descobrir

- O YouTube traduz títulos para o idioma da interface. A busca roda com a interface no idioma pesquisado, para os títulos virem no original.
- As páginas de canal mostram views arredondadas ("19 mil"), e o yt-dlp só lê isso certo em inglês. Views de canal e inscritos vêm sempre de uma leitura em inglês; os títulos originais vêm de uma segunda leitura em português.
- A mediana dos canais fica em cache por 5 dias em `~/.cache/ideias-youtube/channels.json`.
