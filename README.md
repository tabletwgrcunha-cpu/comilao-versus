# Comilão Versus

Jogo original inspirado no estilo "1 contra 3" dos clássicos de labirinto:
um jogador é o **Comilão** (vê o mapa inteiro) e três são **fantasmas** (cada um só enxerga ao redor de si).
Quem pegar o Comilão rouba os 1600 pontos dele e vira o novo Comilão. Vence quem chegar à meta.

Cores fixas por jogador: J1 vermelho, J2 azul, J3 rosa, J4 laranja.

## Modos
- **Versus Local**: até 4 pessoas na mesma tela (teclado: Setas, WASD, IJKL, Numpad; ou controles). Vagas vazias viram bots.
  - Todos fantasmas: tela dividida em 4 (3 visões de fantasma + radar/placar).
  - Um humano é o Comilão e há outros humanos: tela dividida — mapa inteiro à esquerda, visões dos fantasmas à direita.
- **Um jogador**: *Clássico* (sempre Comilão, com vidas, níveis e mapa inteiro) ou *Moderno* (versus contra 3 bots).
- **Online**: crie uma sala e passe o código de 4 letras. O Comilão vê o mapa inteiro; fantasma vê só as telinhas dos fantasmas.
- **Modo Celular**: os fantasmas jogam na TV/computador (visão 3D) e o Comilão joga no celular (mapa inteiro com sprites 8-bit, em pé, com cara de portátil).
  Leia o QR Code da TV com a câmera do celular e ele entra sozinho (ou digite o código em "Entrar com código").
  Sempre que alguém vira Comilão, aparece uma animação de troca e a partida só continua quando essa pessoa aperta COMEÇAR no celular.
  Se o celular desconectar, dá para reconectar com o mesmo código ou apertar ENTER na TV para continuar sem ele.
- **Opção "Bots não viram Comilão"** (local, online e modo celular, com 2+ jogadores): o primeiro Comilão é sorteado só entre
  os jogadores; se um bot pegar o Comilão, um jogador fantasma é sorteado, vira o Comilão e recebe os 1600 pontos.
- No celular, se a tela ficar deitada (por exemplo, dentro da página do itch.io), toque em **↻ GIRAR TELA**.

## Online
- **Nome e cor**: escreva seu nome e escolha uma das 12 cores. Se outro jogador já estiver com a cor,
  você fica com a cor padrão do seu número (J1 vermelho, J2 azul, J3 rosa, J4 laranja).
- **Sala privada** (só entra quem tem o código) ou **pública** (aparece em "Salas abertas" para qualquer um).
- **Partida aleatória**: entra numa sala pública aberta; se não houver nenhuma, cria uma sala pública.
- **Completar vagas com bots**: desligado, só jogam pessoas (mínimo 2). Com menos fantasmas,
  eles ficam mais rápidos (2 fantasmas: +10%, 1 fantasma: +20%) para o jogo continuar justo.
- **Chat**: caixinha de mensagens na sala de espera; durante a partida aperte **Enter** (ou **T**, ou o botão 💬 no celular) para escrever.
- As salas públicas usam 12 "mesas" no serviço gratuito do PeerJS (sem servidor próprio): se todas
  estiverem ocupadas, a sala ainda funciona pelo código, só não aparece na lista.

## Ambientações (telas 3D dos fantasmas)
- Cada fase tem um tema: **Jardim** (caminhos de terra, cercas vivas e árvores), **Deserto** (arenito e cactos),
  **Vulcão** (lava brilhando e brasas), **Gelo** (neve e pinheiros) e **Neon**.
- No versus cada partida começa num tema sorteado e troca a cada labirinto limpo; no clássico começa pelo Jardim.

## Gráficos
- Em **⚙️ CONFIGURAÇÕES → GRÁFICOS** dá para escolher a tela do Comilão: **Normal** (desenhos lisos) ou
  **Sprites 8-bit** (pixel art, como no celular do modo TV). Também dá para trocar no menu de pausa (🎨).
- As telas 3D dos fantasmas não mudam, e o celular do modo TV é sempre 8-bit.

## Idioma
- O jogo abre em **inglês** (em inglês o Comilão se chama *Chomper* e o título vira *Chomper Versus*).
- Para jogar em português: **⚙️ SETTINGS → LANGUAGE → Português**. A escolha fica salva no navegador.
- Também dá para trocar no menu de pausa (botão 🌐).

## Música e gráficos
- Músicas chiptune originais, sintetizadas no próprio jogo (sem arquivos de áudio): uma de menu, quatro de fase
  (mudam a cada fase/labirinto) e uma tensa enquanto a superbolinha está ativa. O celular do modo TV não toca música.
  A tecla **M** (ou o menu de pausa) liga/desliga o som.
- Tela do Comilão: mapa inteiro com os desenhos lisos; no celular do modo TV, tudo vira sprite 8-bit (mapa, personagens, telas e botões). Telas dos fantasmas: câmera 3D inclinada, com o Comilão
  e os fantasmas desenhados com volume (frente, lado e costas conforme a direção).

## Publicar no itch.io
1. Envie o arquivo `comilao-versus-itch.zip` em *Upload new project* → *Kind of project: HTML*.
2. Marque **"This file will be played in the browser"**.
3. Tamanho sugerido do embed: **1280 × 720**, marque **Fullscreen button** e **Mobile friendly** (orientação: Default/automática).
   O QR Code abre o jogo direto no endereço do arquivo (html-classic.itch.zone/...), sem a página do itch.io em volta.
4. Na página do projeto, use `icons/capa-itch-630x500.png` como **Cover image** (capa) e, se quiser,
   `icons/icone-512.png` como imagem de destaque/screenshot.
5. Para o online e o modo celular funcionarem, os jogadores precisam de internet: a conexão é direta entre os
   navegadores (WebRTC, biblioteca PeerJS) usando o servidor público gratuito de sinalização do PeerJS.

## Ícone
Os ícones ficam em `icons/` e são gerados por `tools/icon.html` (abra num servidor local e salve os canvas).

## Teste local
Rode `python3 -m http.server` nesta pasta e abra http://localhost:8000.
Adicione `?bc=1` à URL para testar online/modo celular entre abas do mesmo navegador sem internet.

Créditos: código, personagens, labirintos e sons originais. Fonte Press Start 2P (SIL OFL). PeerJS (MIT). qrcode-generator de Kazuhiko Arase (MIT).
