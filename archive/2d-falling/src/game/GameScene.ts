import Phaser from 'phaser';
import { COLORS, GAME_TITLE, TUNING, WORLD } from '../config.ts';
import { loadBest, saveBest } from './bestScore.ts';
import { Course, fallSpeedAt } from './course.ts';

type State = 'ready' | 'falling' | 'over';

const START_X = 270;
const START_Y = 0;
const LEDGE_WIDTH = START_X - WORLD.wallWidth - 6;
/** Longest physics step. A stutter slows the game down instead of skipping him through a branch. */
const MAX_STEP_MS = 34;
const START_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Enter']);

export class GameScene extends Phaser.Scene {
  private state: State = 'ready';
  private best = 0;
  private metres = 0;
  private crashedAt = 0;

  private course!: Course;
  private chick!: Phaser.Physics.Arcade.Image;
  private branches!: Phaser.Physics.Arcade.Group;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;

  private sky!: Phaser.GameObjects.TileSprite;
  private walls: Phaser.GameObjects.TileSprite[] = [];
  private scoreText!: Phaser.GameObjects.Text;
  private bestText!: Phaser.GameObjects.Text;
  private panel!: Phaser.GameObjects.Container;
  private panelTitle!: Phaser.GameObjects.Text;
  private panelBody!: Phaser.GameObjects.Text;

  constructor() {
    super('Game');
  }

  create(data: { startNow?: boolean }): void {
    this.state = 'ready';
    this.metres = 0;
    this.best = loadBest();
    this.course = new Course(START_X, START_Y);

    this.makeTextures();
    this.createScenery();
    this.createChick();
    this.createBranches();
    this.createHud();
    this.createInput();
    this.moveCamera();

    if (data.startNow) this.startRun();
    else this.showPanel(GAME_TITLE, 'Hold the left or right side\nto steer (or use arrow keys)\n\nTap to jump');
  }

  update(time: number, delta: number): void {
    if (this.state === 'falling') {
      this.steer();
      this.chick.setMaxVelocity(TUNING.steering.maxSpeed, fallSpeedAt(this.chick.y - START_Y));
      // A crash is detected in here, and switches the state to 'over'.
      this.physics.world.update(time, Math.min(delta, MAX_STEP_MS));
      this.updateScore();
    }

    this.moveCamera();
    this.recycleBranches();
    this.spawnBranches();
  }

  // --- Run states ---

  private startRun(): void {
    this.state = 'falling';
    this.panel.setVisible(false);
    this.scoreText.setVisible(true);
    this.chickBody.setAllowGravity(true);
    this.chick.setVelocity(TUNING.jump.sideways, -TUNING.jump.up);
  }

  private endRun(): void {
    if (this.state !== 'falling') return;
    this.state = 'over';
    this.crashedAt = this.time.now;
    this.physics.pause();
    this.updateScore();

    const isBest = this.metres > this.best;
    if (isBest) {
      this.best = this.metres;
      saveBest(this.best);
      this.bestText.setText(`Best ${this.best} m`);
    }

    this.scoreText.setVisible(false);
    this.showPanel(`${this.metres} m`, `${isBest ? 'New best!' : `Best ${this.best} m`}\n\nTap to fly again`);
  }

  private onPress(): void {
    if (this.state === 'ready') {
      this.startRun();
    } else if (this.state === 'over' && this.time.now - this.crashedAt >= TUNING.restartDelayMs) {
      this.scene.restart({ startNow: true });
    }
  }

  // --- Each frame ---

  private steer(): void {
    const direction = this.steerDirection();
    this.chick.setAccelerationX(direction * TUNING.steering.acceleration);
    this.chick.setAngle((this.chickBody.velocity.x / TUNING.steering.maxSpeed) * TUNING.steering.maxTilt);
  }

  /** -1 for left, 1 for right, 0 for neither. */
  private steerDirection(): number {
    const keys = Number(this.cursors.right.isDown) - Number(this.cursors.left.isDown);
    if (keys !== 0) return keys;

    // With two thumbs down, the newest press wins.
    let newest: Phaser.Input.Pointer | undefined;
    for (const pointer of this.input.manager.pointers) {
      if (pointer.isDown && (!newest || pointer.downTime > newest.downTime)) newest = pointer;
    }
    if (!newest) return 0;
    return newest.x < this.scale.width / 2 ? -1 : 1;
  }

  private updateScore(): void {
    const metres = Math.max(0, Math.floor((this.chickBody.center.y - START_Y) / TUNING.pixelsPerMetre));
    if (metres === this.metres) return;
    this.metres = metres;
    this.scoreText.setText(`${metres} m`);
  }

  private moveCamera(): void {
    // The body has already moved this frame; the image catches up after update().
    const scrollY = this.chickBody.center.y - this.scale.height * TUNING.chick.screenHeight;
    this.cameras.main.setScroll(0, scrollY);
    this.sky.tilePositionY = scrollY * 0.4;
    for (const wall of this.walls) wall.tilePositionY = scrollY;
  }

  private spawnBranches(): void {
    const bottom = this.cameras.main.scrollY + this.scale.height + TUNING.branches.thickness;
    while (this.course.upcomingY < bottom) {
      const row = this.course.next();
      if (row.left > 0) this.placeBranch(WORLD.wallWidth + row.left / 2, row.y, row.left);
      if (row.right > 0) this.placeBranch(WORLD.width - WORLD.wallWidth - row.right / 2, row.y, row.right);
    }
  }

  private placeBranch(x: number, y: number, length: number): void {
    const branch = this.branches.get(x, y) as Phaser.Physics.Arcade.Image | null;
    if (!branch) return; // Pool is full: a missing branch is safer than an unfair one.
    branch.setDisplaySize(length, TUNING.branches.thickness);
    branch.enableBody(true, x, y, true, true);
  }

  private recycleBranches(): void {
    const top = this.cameras.main.scrollY - TUNING.branches.thickness;
    for (const child of this.branches.getChildren()) {
      const branch = child as Phaser.Physics.Arcade.Image;
      if (branch.active && branch.y < top) branch.disableBody(true, true);
    }
  }

  // --- Setup ---

  private get chickBody(): Phaser.Physics.Arcade.Body {
    return this.chick.body as Phaser.Physics.Arcade.Body;
  }

  private createChick(): void {
    const { radius, hitRadius } = TUNING.chick;
    this.chick = this.physics.add.image(START_X, START_Y, 'chick').setDepth(3);
    this.chick.setCircle(hitRadius, radius - hitRadius, radius - hitRadius);
    this.chick.setDragX(TUNING.steering.drag);
    this.chickBody.setAllowGravity(false);
    // Apply the hit circle's offset now, or the camera twitches on the first physics step.
    this.chickBody.updateFromGameObject();

    // The walls stop him but don't hurt him. There is no floor or ceiling.
    this.physics.world.setBounds(
      WORLD.wallWidth, 0, WORLD.width - WORLD.wallWidth * 2, WORLD.minHeight,
      true, true, false, false,
    );
    this.chick.setCollideWorldBounds(true);
  }

  private createBranches(): void {
    this.branches = this.physics.add.group({
      classType: Phaser.Physics.Arcade.Image,
      defaultKey: 'branch',
      maxSize: 24,
      allowGravity: false,
      immovable: true,
    });
    this.physics.add.overlap(this.chick, this.branches, () => this.endRun());
  }

  private createScenery(): void {
    // Taller than any phone screen, so nothing needs resizing.
    const height = WORLD.minHeight * 2;
    const { width, wallWidth } = WORLD;

    this.sky = this.add.tileSprite(0, 0, width, height, 'sky').setOrigin(0).setScrollFactor(0);
    this.walls = [0, width - wallWidth].map((x) =>
      this.add.tileSprite(x, 0, wallWidth, height, 'wall').setOrigin(0).setScrollFactor(0).setDepth(2),
    );
    this.add
      .rectangle(WORLD.wallWidth, START_Y + TUNING.chick.radius, LEDGE_WIDTH, 60, COLORS.wall)
      .setOrigin(0)
      .setDepth(1);
  }

  private createHud(): void {
    const style = { fontFamily: 'system-ui, sans-serif', color: COLORS.text, align: 'center' };
    const centre = WORLD.width / 2;

    this.scoreText = this.add
      .text(centre, 28, '0 m', { ...style, fontSize: '64px', fontStyle: 'bold' })
      .setOrigin(0.5, 0).setScrollFactor(0).setDepth(10).setVisible(false);
    this.bestText = this.add
      .text(WORLD.width - WORLD.wallWidth - 16, 32, `Best ${this.best} m`, { ...style, fontSize: '26px' })
      .setOrigin(1, 0).setScrollFactor(0).setDepth(10);

    this.panelTitle = this.add.text(0, -110, '', { ...style, fontSize: '68px', fontStyle: 'bold' }).setOrigin(0.5);
    this.panelBody = this.add.text(0, 50, '', { ...style, fontSize: '34px', lineSpacing: 8 }).setOrigin(0.5);
    this.panel = this.add
      .container(centre, 0, [
        this.add.rectangle(0, 0, 580, 400, COLORS.panel, 0.95),
        this.panelTitle,
        this.panelBody,
      ])
      .setScrollFactor(0).setDepth(20).setVisible(false);

    const layout = () => this.panel.setY(this.scale.height * 0.55);
    layout();
    this.scale.on(Phaser.Scale.Events.RESIZE, layout);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, layout));
  }

  private showPanel(title: string, body: string): void {
    this.panelTitle.setText(title);
    this.panelBody.setText(body);
    this.panel.setVisible(true);
  }

  private createInput(): void {
    const keyboard = this.input.keyboard!;
    this.cursors = keyboard.createCursorKeys();
    this.input.on(Phaser.Input.Events.POINTER_DOWN, () => this.onPress());
    keyboard.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, (event: KeyboardEvent) => {
      if (!event.repeat && START_KEYS.has(event.key)) this.onPress();
    });
  }

  /** Draws the placeholder shapes once. Step 4 replaces them with real art. */
  private makeTextures(): void {
    if (this.textures.exists('chick')) return;
    const { radius } = TUNING.chick;
    const draw = (key: string, width: number, height: number, paint: (g: Phaser.GameObjects.Graphics) => void) => {
      const graphics = this.make.graphics({}, false);
      paint(graphics);
      graphics.generateTexture(key, width, height);
      graphics.destroy();
    };

    draw('chick', radius * 2, radius * 2, (g) => {
      g.fillStyle(COLORS.chick).fillCircle(radius, radius, radius);
      g.fillStyle(COLORS.wings).fillRect(2, radius - 6, radius * 2 - 4, 12);
    });
    draw('branch', 16, 16, (g) => g.fillStyle(COLORS.branch).fillRect(0, 0, 16, 16));
    draw('sky', 720, 320, (g) => {
      g.fillStyle(COLORS.sky).fillRect(0, 0, 720, 320);
      g.fillStyle(COLORS.skyMark).fillRect(120, 40, 180, 14).fillRect(430, 200, 220, 14);
    });
    draw('wall', WORLD.wallWidth, 160, (g) => {
      g.fillStyle(COLORS.wall).fillRect(0, 0, WORLD.wallWidth, 160);
      g.fillStyle(COLORS.wallMark).fillRect(0, 0, WORLD.wallWidth, 10);
    });
  }
}
