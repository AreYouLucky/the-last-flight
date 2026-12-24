import Phaser from 'phaser';
import { COLORS, GAME_TITLE, TUNING, WORLD } from './config.ts';
import { GameScene } from './game/GameScene.ts';

document.title = GAME_TITLE;

const game = new Phaser.Game({
  type: Phaser.AUTO,
  title: GAME_TITLE,
  backgroundColor: COLORS.sky,
  scale: {
    parent: 'game',
    // The page keeps #game at 9:16 or taller, so only the height ever grows.
    mode: Phaser.Scale.EXPAND,
    width: WORLD.width,
    height: WORLD.minHeight,
    expandParent: false,
  },
  input: { activePointers: 2 },
  physics: {
    default: 'arcade',
    // GameScene steps the physics itself, once per frame, so it stays smooth at any refresh rate.
    arcade: { gravity: { x: 0, y: TUNING.gravity }, customUpdate: true, fixedStep: false },
  },
  scene: GameScene,
});

// For poking at the running game from the browser console during development.
if (import.meta.env.DEV) Object.assign(window, { game });
