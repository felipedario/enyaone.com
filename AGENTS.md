# Enya One: instruções para agentes

Fã-site da Enya em Astro 4, estático, publicado na Cloudflare (Workers). O merge na `main` publica o site.

## Comandos

| Comando | O que faz |
|---|---|
| `npm run build` | monta `dist/` e confere os links oficiais (só avisa) |
| `npm test` | testa `dist/`; rode o build antes |
| `npm run check` | build e testes |
| `npm run links` | confere vídeos e links oficiais e compara o enya.com; `-- --save` guarda a versão nova |
| `npm run compare` | compara com os sites de `scripts/references.json`; `-- --seen` marca como visto |
| `npm run video -- <antigo> <novo>` | troca um vídeo do YouTube em todo o site |
| `node scripts/enya-watch.js install` | instala o vigia diário no Mac; repita depois de mudar os scripts dele ou o `references.json` |
| `node scripts/gsc.js`, `ga.js`, `adsense.js` | leem os dados do Google; o uso está no começo de cada arquivo |

## Antes de mudar

- Trabalhe em um branch e abra um pull request. O merge é decisão do dono do site.
- O build e todos os testes têm de passar.
- Nunca grave no repositório, que é público, senhas, tokens, dados de receita ou e-mails.

## Textos do site

- Em inglês britânico. Comentários do código, commits e pull requests, em português.
- Só fatos com fonte. As fontes e a data de cada página ficam em `src/data/pages.ts`: mude a data quando mudar o conteúdo.
- Letra ou frase em outra língua leva `lang` (`<div lang="ga">`), para o leitor de tela pronunciar certo. Loxiano fica sem.
- Nada de citações, usuários, votos ou avaliações inventados.
- Títulos com até 70 caracteres; descrições, de 50 a 165.
- Página nova de música sem clipe: entra em `songPages` (`src/data/navigation.ts`) e o áudio oficial, em `video-meta.json`. Sucesso de outro artista com sample da Enya: `samplePages`, no mesmo arquivo. Edições em CD e vinil: `src/data/editions.ts`, com o formato de cada código da Amazon conferido.
- Página nova precisa de nome e lugar no caminho do alto da página ("Home › ..."), em `src/lib/crumbs.ts`; sem isso, o build falha. Álbuns, vídeos e músicas de `navigation.ts` entram sozinhos.
- No celular, link ou botão fora de uma frase tem pelo menos 44 px de toque. Os estilos comuns já cuidam disso; link sozinho novo recebe a classe `tap`, e lista só de links, `link-list`.
- Dois links da mesma página com o mesmo texto e destinos diferentes precisam de nomes diferentes. `src/lib/link-names.ts` resolve os casos comuns (letra, vídeo, álbum, Amazon); nos outros, use `aria-label` começando pelo texto visível.
- O menu (`MainMenu.astro`) e o rodapé (`SiteNav.astro`) usam as mesmas listas de `navigation.ts`, para os nomes não divergirem; as músicas mais procuradas ficam em `popularSongs`. Quando a ordem na tela muda entre celular e computador, o HTML muda junto por script (`MainMenu.astro`, `SeasonalAd.astro`, `Sidebar.astro`): nunca só com `order` no CSS, para o teclado seguir a tela.
- Os cliques em links do site são contados por área (`nav_click`, em `src/lib/analytics.ts`). Área nova entra em `AREAS`.
- Sigla pouco conhecida entra em `src/lib/abbreviations.ts`, que mostra o nome por extenso na primeira vez em cada página.
- Link só abre em outra aba quando vai para a Amazon ou para o formulário de contato. O ícone e o aviso para leitores de tela entram sozinhos.
- Mudou o endereço de uma página? Crie o redirecionamento em `public/_redirects`. Nunca apague uma página sem isso.

## Links da Amazon e anúncios

- O objetivo é o clique de quem quer comprar, nunca o clique sem querer. Todo link para a Amazon diz "Amazon".
- A capa no alto de cada página de álbum (`AlbumCover.astro`) sempre leva à Amazon, em todos os modos, com o botão "Buy on Amazon" visível. É a única foto que leva até lá.
- `src/components/AmazonStore.astro` troca a loja nos países que o OneLink não redireciona (Brasil, Irlanda e Austrália): abre a busca da loja local pelo nome do disco, que vem de `data-song`. Todo link novo para a Amazon precisa de `data-song`.
- Anúncio do Google no meio da página: `AdSlot.astro`, que reserva o espaço. `/all-enya-songs/` está nas páginas excluídas dos anúncios automáticos do AdSense, porque eles empurravam a lista.
- `src/components/VisitorIntent.astro` decide quem vê Amazon e quem vê AdSense, pelo país (fuso horário) e pela página. A lista segue os países ativos no OneLink, mais Brasil, Irlanda, Portugal, Austrália e Nova Zelândia. Em `localhost`, `?visitor=buy`, `browse` ou `read` força um modo.

## Atualizar o conteúdo

- Compare com os sites de `scripts/references.json`: oficiais, Wikipedia, MusicBrainz e fã-sites. Os marcados "manual" só abrem no navegador; respeite o bloqueio a robôs.
- A Wikipedia também erra. Se duas páginas discordam, procure a fonte original antes de mudar o site.
- Depois de `npm run video`, releia as frases que o comando mostra: elas podem falar do vídeo antigo.

## Código

- Estilo novo usa classe ou elemento, não id. Os ids ficam para scripts, âncoras e `aria-*` (os do menu e dos botões do cabeçalho ainda têm estilo); `id="main"` é o destino do "Jump to content".
- Cores: sempre pelas variáveis de `style-enya-lyrics.css`. Cor nova entra também no modo escuro (`src/components/Theme.astro`).
- Tabs, sem dependências novas quando o Node ou o Astro já resolvem.
- Comentários só para o que o código não mostra.
