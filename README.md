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
- **Modo Celular**: os fantasmas jogam na TV/computador e o Comilão joga no celular (abra o jogo no celular → "Entrar com código").
  Quando outra pessoa vira Comilão, aparece "PASSE O CELULAR!".

## Publicar no itch.io
1. Envie o arquivo `comilao-versus-itch.zip` em *Upload new project* → *Kind of project: HTML*.
2. Marque **"This file will be played in the browser"**.
3. Tamanho sugerido do embed: **1280 × 720**, marque **Fullscreen button** e **Mobile friendly** (orientação: automática).
4. Para o online e o modo celular funcionarem, os jogadores precisam de internet: a conexão é direta entre os
   navegadores (WebRTC, biblioteca PeerJS) usando o servidor público gratuito de sinalização do PeerJS.

## Teste local
Rode `python3 -m http.server` nesta pasta e abra http://localhost:8000.
Adicione `?bc=1` à URL para testar online/modo celular entre abas do mesmo navegador sem internet.

Créditos: código, personagens, labirintos e sons originais. Fonte Press Start 2P (SIL OFL). PeerJS (MIT).
