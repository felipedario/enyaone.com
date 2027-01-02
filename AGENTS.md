# Enya One: instruções para agentes

Fã-site da Enya em Astro 4, estático, publicado na Cloudflare (Workers). O merge na `main` publica o site.

## Como trabalhar

1. Crie um branch. O merge é decisão do dono do site.
2. Enquanto edita: `npm run build && npm run test:fast` (menos de 10 segundos).
3. Antes do commit: `npm test`, com o Chrome (cerca de 30 segundos). O build e todos os testes têm de passar.
4. Abra o pull request. O GitHub repete os testes e confere os links oficiais. A Cloudflare cria uma prévia, com o endereço em um comentário: `npm run live -- <endereço>` a confere, se mudaram redirecionamentos ou cabeçalhos.
5. Depois do merge: `git switch main && git pull && npm run build && npm run live`. Ele espera a publicação e compara cada arquivo com `dist/`; não precisa conferir página por página.

Nunca grave no repositório, que é público, senhas, tokens, dados de receita, e-mails ou cópias de outros sites.

## Comandos

| Comando | O que faz |
|---|---|
| `npm run build` | monta `dist/` |
| `npm run test:fast` | testes sem navegador; a Cloudflare também os roda e não publica se falharem (`wrangler.jsonc`) |
| `npm test` | todos os testes; rode o build antes |
| `npm run live` | confere o site publicado, ou uma prévia |
| `npm run facts` | confere datas e números do site com a cópia local das fontes; `-- --update` atualiza a cópia, `-- --seen` marca o resto como visto |
| `npm run links` | confere vídeos e links oficiais e compara o enya.com; `-- --save` guarda a versão nova |
| `npm run compare` | compara com os sites de `scripts/references.json`; `-- --seen` marca como visto |
| `npm run video -- <antigo> <novo>` | troca um vídeo do YouTube em todo o site |
| `node scripts/enya-watch.js install` | instala o vigia diário no Mac; repita depois de mudar os scripts dele ou o `references.json` |
| `node scripts/gsc.js`, `ga.js`, `adsense.js` | leem os dados do Google; o uso está no começo de cada arquivo |

## Testes

- `site.test.js`: o HTML pronto. `pages.test.js`: todas as páginas no Chrome. `browser`, `accessibility` e `theme`: comportamento.
- Abrir as páginas é o mais demorado. Conferência nova que vale para todas entra em uma das três passadas de `pages.test.js`, sem abrir tudo de novo.
- Os testes do mesmo arquivo rodam juntos: cada um usa a própria aba, e o país vem do endereço (`site.urls.BR`).
- Conferência nova: estrague uma cópia de `dist/` e veja se ela acusa.

## Textos do site

- Em inglês britânico. Comentários do código, commits e pull requests, em português.
- O site fala na primeira pessoa do plural: "We have a video of…", não "Enya One has…". A frase "As an Amazon Associate I earn…" é exigida pela Amazon e fica assim.
- Só fatos com fonte. As fontes e a data de cada página ficam em `src/data/pages.ts`: mude a data quando mudar o conteúdo.
- Para pesquisar, comece pela cópia local, em `~/Library/Application Support/enyaone-library`: um arquivo de texto por artigo da Wikipedia, página do enya.sk, post do Sail Away e edição do MusicBrainz, com o endereço na primeira linha.
- Mudou texto com data ou número? Rode o build e `npm run facts`. O que ele mostra não tem confirmação na cópia: procure a fonte original. Ele não entende frases, só vê se o dado existe na fonte.
- A Wikipedia também erra. Se duas páginas discordam, procure a fonte original antes de mudar o site.
- Nada de citações, usuários, votos ou avaliações inventados.
- A língua se chama "Irish", não "Gaelic", fora de citações.
- Letra ou frase em outra língua leva `lang` (`<div lang="ga">`), para o leitor de tela pronunciar certo. Loxiano fica sem.
- Títulos com até 70 caracteres; descrições, de 50 a 165.
- Sigla pouco conhecida entra em `src/lib/abbreviations.ts`, que mostra o nome por extenso na primeira vez em cada página.
- Depois de `npm run video`, releia as frases que o comando mostra: elas podem falar do vídeo antigo.
- Dos sites de `scripts/references.json`, os marcados "manual" só abrem no navegador: respeite o bloqueio a robôs.

## Páginas e links

- Página nova precisa de nome e lugar no caminho do alto da página ("Home › ..."), em `src/lib/crumbs.ts`; sem isso, o build falha. Álbuns, vídeos e músicas de `navigation.ts` entram sozinhos.
- Música sem clipe: a página entra em `songPages` (`src/data/navigation.ts`), e o áudio oficial, em `video-meta.json`. Sucesso de outro artista com sample da Enya: `samplePages`, no mesmo arquivo. Edições em CD e vinil: `src/data/editions.ts`, com o formato de cada código da Amazon conferido.
- Nos álbuns, o botão "Lyrics" da lista e o "Next: ..." no fim de cada letra entram sozinhos (`src/lib/lyrics-links.ts`): basta o link da letra na lista e, depois de cada letra, o `<div class="btt">`.
- Mudou o endereço de uma página? Crie o redirecionamento em `public/_redirects`. Nunca apague uma página sem isso.
- Dois links da mesma página com o mesmo texto e destinos diferentes precisam de nomes diferentes. `src/lib/link-names.ts` resolve os casos comuns (letra, vídeo, álbum, Amazon); nos outros, use `aria-label` começando pelo texto visível.
- Link só abre em outra aba quando vai para a Amazon ou para o formulário de contato. O ícone e o aviso para leitores de tela entram sozinhos.
- No celular, link ou botão fora de uma frase tem pelo menos 44 px de toque. Os estilos comuns já cuidam disso; link sozinho novo recebe a classe `tap`, e lista só de links, `link-list`.
- O menu (`MainMenu.astro`) e o rodapé (`SiteNav.astro`) usam as mesmas listas de `navigation.ts`, para os nomes não divergirem; as músicas mais procuradas ficam em `popularSongs`.
- Quando a ordem na tela muda entre celular e computador, o HTML muda junto por script (`MainMenu.astro`, `SeasonalAd.astro`, `Sidebar.astro`): nunca só com `order` no CSS, para o teclado seguir a tela.
- Os cliques em links do site são contados por área (`nav_click`, em `src/lib/analytics.ts`). Área nova entra em `AREAS`.

## Links da Amazon e anúncios

- O objetivo é o clique de quem quer comprar, nunca o clique sem querer. Todo link para a Amazon diz "Amazon" e tem `data-song`.
- A capa no alto de cada página de álbum (`AlbumCover.astro`) sempre leva à Amazon, em todos os modos, com o botão "Buy on Amazon" visível. É a única foto que leva até lá.
- `AmazonStore.astro` troca a loja nos países que o OneLink não redireciona (Brasil, Irlanda e Austrália): abre a busca da loja local pelo nome do disco, que vem de `data-song`.
- `VisitorIntent.astro` decide quem vê Amazon e quem vê AdSense, pelo país (fuso horário) e pela página. A lista segue os países ativos no OneLink, mais Brasil, Irlanda, Portugal, Austrália e Nova Zelândia. Em `localhost`, `?visitor=buy`, `browse` ou `read` força um modo.
- Anúncio do Google no meio da página: `AdSlot.astro`, que reserva o espaço. `/all-enya-songs/` está nas páginas excluídas dos anúncios automáticos do AdSense, porque eles empurravam a lista.

## Código

- Estilo novo usa classe ou elemento, não id. Os ids ficam para scripts, âncoras e `aria-*` (os do menu e dos botões do cabeçalho ainda têm estilo); `id="main"` é o destino do "Jump to content".
- Cores: sempre pelas variáveis de `style-enya-lyrics.css`. Cor nova entra também no modo escuro (`Theme.astro`).
- Tabs, sem dependências novas quando o Node ou o Astro já resolvem.
- Comentários só para o que o código não mostra.
