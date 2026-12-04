# Vazio Estelar

Protótipo de RPG de ação 3D em ambiente espacial, feito em Three.js (r128), sem etapa de build.

- **Jogar:** https://hortaruga.github.io/vazio-estelar/
- **Documento de design:** https://hortaruga.github.io/vazio-estelar/design.html

## O que tem

- 8 espécies de inimigos com modelo e animação próprios (aranha, gorila-besouro, água-viva, sapo saltador, vespa, planta cuspidora, drone e o Leviatã).
- Equipamento visível: cada peça equipada aparece no personagem, com formato por tipo e cor por raridade/conjunto.
- 5 classes base; no nível 5 você funde uma segunda classe (10 híbridos com suprema própria).
- Itens com afinidades elementais que mudam os efeitos de todas as habilidades, reações elementais e sinergias.
- Lobby navegável com o mercador e as portas dos 8 andares; cada andar tem salas que liberam em sequência e termina num baú.
- Loot de Comum a Mítico, conjuntos (bônus com 2/4/6 peças) e bônus únicos.
- Inventário com 9 espaços visuais, prévia 3D, editor de aparência e importação de modelos `.glb`/`.vrm`.
- Controles de teclado/mouse e de toque (joystick, ataque, habilidades, pinça para zoom).

## Rodar localmente

Abra com qualquer servidor estático na pasta do projeto, por exemplo:

```bash
python3 -m http.server 8000
```

e acesse `http://localhost:8000`.

## Estrutura

| Arquivo | Conteúdo |
|---|---|
| `js/data.js` | Todos os dados do jogo: classes, fusões, elementos, itens, conjuntos, inimigos, andares |
| `js/itens.js` | Geração de loot, conjuntos, bônus, preços e baú |
| `js/modelos.js` | Personagens anime procedurais, peças de equipamento visíveis e importação de glTF/VRM |
| `js/aliens.js` | Modelos e animações dos inimigos |
| `js/game.js` | Motor: lobby, masmorra, combate, HUD, controles |
| `js/interface.js` | Painel do personagem, loja e baú |
