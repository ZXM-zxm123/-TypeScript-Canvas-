import * as Types from './types.js';
import * as Config from './config.js';

class Game {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private gameState: Types.GameState;
  private penguin: Types.Penguin;
  private platforms: Types.Platform[];
  private enemies: Types.Enemy[];
  private fishes: Types.Fish[];
  private keys: { [key: string]: boolean } = {};
  private lastTime: number = 0;
  private animationId: number | null = null;
  private particles: Particle[] = [];
  private lastPenguinY: number = 0;

  constructor() {
    this.canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas context not available');
    this.ctx = ctx;

    this.gameState = {
      score: 0,
      lives: Config.INITIAL_LIVES,
      level: 1,
      isPaused: false,
      isGameOver: false,
      isPlaying: false
    };

    this.penguin = this.createPenguin();
    this.platforms = [];
    this.enemies = [];
    this.fishes = [];

    this.setupEventListeners();
    this.setupUI();
    this.checkStoredUser();
  }

  private createPenguin(): Types.Penguin {
    return {
      x: Config.CANVAS_WIDTH / 2 - Config.PENGUIN_WIDTH / 2,
      y: Config.PLATFORM_TOP_OFFSET - Config.PENGUIN_HEIGHT,
      width: Config.PENGUIN_WIDTH,
      height: Config.PENGUIN_HEIGHT,
      velocityX: 0,
      velocityY: 0,
      isFalling: false,
      currentPlatform: 0,
      isAttacking: false,
      attackCooldown: 0,
      facingRight: true,
      invincible: false,
      invincibleTime: 0
    };
  }

  private generateId(): string {
    return Math.random().toString(36).substr(2, 9);
  }

  private initializeLevel(): void {
    this.platforms = [];
    this.enemies = [];
    this.fishes = [];
    this.particles = [];

    const platformSpacing = Config.PLATFORM_VERTICAL_GAP;
    const platformY = Config.PLATFORM_TOP_OFFSET;

    for (let i = 0; i < Config.PLATFORM_COUNT; i++) {
      const y = platformY + i * platformSpacing;
      const platform: Types.Platform = {
        index: i,
        y: y,
        iceBlocks: []
      };

      const totalBlocksWidth = Config.ICE_BLOCKS_PER_PLATFORM * Config.ICE_BLOCK_WIDTH;
      const startX = (Config.CANVAS_WIDTH - totalBlocksWidth) / 2;

      for (let j = 0; j < Config.ICE_BLOCKS_PER_PLATFORM; j++) {
        const hasFish = Math.random() < Config.FISH_SPAWN_CHANCE;
        const iceBlock: Types.IceBlock = {
          id: this.generateId(),
          x: startX + j * Config.ICE_BLOCK_WIDTH,
          y: y,
          width: Config.ICE_BLOCK_WIDTH,
          height: Config.ICE_BLOCK_HEIGHT,
          platformIndex: i,
          health: Config.ICE_BLOCK_MAX_HEALTH,
          maxHealth: Config.ICE_BLOCK_MAX_HEALTH,
          cracked: false,
          destroyed: false,
          hasFish: hasFish,
          shakeTime: 0
        };
        platform.iceBlocks.push(iceBlock);

        if (hasFish) {
          this.fishes.push({
            id: this.generateId(),
            x: iceBlock.x + (Config.ICE_BLOCK_WIDTH - Config.FISH_WIDTH) / 2,
            y: y - Config.FISH_HEIGHT - 5,
            width: Config.FISH_WIDTH,
            height: Config.FISH_HEIGHT,
            collected: false,
            platformIndex: i
          });
        }
      }

      this.platforms.push(platform);

      if (i > 0) {
        const enemyCount = Math.min(
          Math.ceil(Config.ENEMIES_PER_PLATFORM * (1 + this.gameState.level * 0.2)),
          3
        );
        for (let e = 0; e < enemyCount; e++) {
          const blockIndex = Math.floor(Math.random() * (Config.ICE_BLOCKS_PER_PLATFORM - 2)) + 1;
          const block = platform.iceBlocks[blockIndex];
          const direction = Math.random() > 0.5 ? 1 : -1;
          
          this.enemies.push({
            id: this.generateId(),
            x: block.x,
            y: y - Config.ENEMY_HEIGHT,
            width: Config.ENEMY_WIDTH,
            height: Config.ENEMY_HEIGHT,
            velocityX: Config.ENEMY_BASE_SPEED * (1 + this.gameState.level * 0.1),
            currentPlatform: i,
            direction: direction
          });
        }
      }
    }

    this.resetPenguinPosition();
  }

  private resetPenguinPosition(): void {
    const topPlatform = this.platforms[0];
    if (topPlatform) {
      const middleBlock = topPlatform.iceBlocks[Math.floor(Config.ICE_BLOCKS_PER_PLATFORM / 2)];
      this.penguin.x = middleBlock.x + (Config.ICE_BLOCK_WIDTH - Config.PENGUIN_WIDTH) / 2;
      this.penguin.y = topPlatform.y - Config.PENGUIN_HEIGHT;
      this.penguin.currentPlatform = 0;
      this.penguin.velocityX = 0;
      this.penguin.velocityY = 0;
      this.penguin.isFalling = false;
    }
  }

  private setupEventListeners(): void {
    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
      if (e.code === 'Space') {
        e.preventDefault();
        if (this.gameState.isPlaying && !this.gameState.isGameOver) {
          this.attack();
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });
  }

  private setupUI(): void {
    const playBtn = document.getElementById('playBtn');
    const loginBtn = document.getElementById('loginBtn');
    const leaderboardBtn = document.getElementById('leaderboardBtn');
    const restartBtn = document.getElementById('restartBtn');
    const menuBtn = document.getElementById('menuBtn');
    const doLoginBtn = document.getElementById('doLoginBtn');
    const doRegisterBtn = document.getElementById('doRegisterBtn');
    const backBtn = document.getElementById('backBtn');
    const logoutBtn = document.getElementById('logoutBtn');

    if (playBtn) playBtn.addEventListener('click', () => this.startGame());
    if (loginBtn) loginBtn.addEventListener('click', () => this.showLoginForm());
    if (leaderboardBtn) leaderboardBtn.addEventListener('click', () => this.showLeaderboard());
    if (restartBtn) restartBtn.addEventListener('click', () => this.startGame());
    if (menuBtn) menuBtn.addEventListener('click', () => this.showMenu());
    if (doLoginBtn) doLoginBtn.addEventListener('click', () => this.handleLogin());
    if (doRegisterBtn) doRegisterBtn.addEventListener('click', () => this.handleRegister());
    if (backBtn) backBtn.addEventListener('click', () => this.showMenu());
    if (logoutBtn) logoutBtn.addEventListener('click', () => this.handleLogout());
  }

  private showMenu(): void {
    document.getElementById('menu')?.classList.remove('hidden');
    document.getElementById('gameOver')?.classList.add('hidden');
    document.getElementById('loginForm')?.classList.add('hidden');
    document.getElementById('ui')?.classList.add('hidden');
    this.gameState.isPlaying = false;
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
  }

  private showLoginForm(): void {
    document.getElementById('menu')?.classList.add('hidden');
    document.getElementById('loginForm')?.classList.remove('hidden');
  }

  private async handleLogin(): Promise<void> {
    const username = (document.getElementById('loginUsername') as HTMLInputElement).value;
    const password = (document.getElementById('loginPassword') as HTMLInputElement).value;

    if (!username || !password) {
      alert('请输入用户名和密码');
      return;
    }

    try {
      const response = await fetch(`${Config.API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });

      const data = await response.json();

      if (data.success) {
        localStorage.setItem(Config.STORAGE_TOKEN_KEY, data.data.token);
        localStorage.setItem(Config.STORAGE_USERNAME_KEY, username);
        this.updateUserInfo(username);
        this.showMenu();
        alert('登录成功！');
      } else {
        alert(data.message || '登录失败');
      }
    } catch (error) {
      alert('服务器连接失败，请稍后重试');
    }
  }

  private async handleRegister(): Promise<void> {
    const username = (document.getElementById('loginUsername') as HTMLInputElement).value;
    const password = (document.getElementById('loginPassword') as HTMLInputElement).value;

    if (!username || !password) {
      alert('请输入用户名和密码');
      return;
    }

    if (password.length < 6) {
      alert('密码至少需要6个字符');
      return;
    }

    try {
      const response = await fetch(`${Config.API_BASE_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });

      const data = await response.json();

      if (data.success) {
        alert('注册成功！请登录');
      } else {
        alert(data.message || '注册失败');
      }
    } catch (error) {
      alert('服务器连接失败，请稍后重试');
    }
  }

  private handleLogout(): void {
    localStorage.removeItem(Config.STORAGE_TOKEN_KEY);
    localStorage.removeItem(Config.STORAGE_USERNAME_KEY);
    document.getElementById('userInfo')?.classList.add('hidden');
  }

  private checkStoredUser(): void {
    const token = localStorage.getItem(Config.STORAGE_TOKEN_KEY);
    const username = localStorage.getItem(Config.STORAGE_USERNAME_KEY);
    if (token && username) {
      this.updateUserInfo(username);
    }
  }

  private updateUserInfo(username: string): void {
    const usernameSpan = document.getElementById('username');
    const userInfo = document.getElementById('userInfo');
    if (usernameSpan) usernameSpan.textContent = username;
    if (userInfo) userInfo.classList.remove('hidden');
  }

  private async showLeaderboard(): Promise<void> {
    const gameOverDiv = document.getElementById('gameOver');
    const leaderboardDiv = document.getElementById('leaderboard');
    
    if (gameOverDiv) gameOverDiv.classList.remove('hidden');
    document.getElementById('menu')?.classList.add('hidden');
    document.getElementById('finalScore')?.classList.add('hidden');
    document.getElementById('highScore')?.classList.add('hidden');

    if (leaderboardDiv) {
      leaderboardDiv.classList.remove('hidden');
      leaderboardDiv.innerHTML = '<h3>加载中...</h3>';

      try {
        const response = await fetch(`${Config.API_BASE_URL}/scores/leaderboard?limit=10`);
        const data = await response.json();

        if (data.success && data.data.length > 0) {
          let html = '<h3>🏆 全球排行榜</h3>';
          data.data.forEach((entry: Types.ScoreEntry, index: number) => {
            const rankClass = index < 3 ? `rank-${index + 1}` : '';
            html += `
              <div class="${rankClass}">
                <span>${index + 1}. ${entry.username}</span>
                <span>分数: ${entry.score} (关卡 ${entry.level})</span>
              </div>
            `;
          });
          leaderboardDiv.innerHTML = html;
        } else {
          leaderboardDiv.innerHTML = '<h3>排行榜</h3><p style="text-align: center; color: #aaa;">暂无数据</p>';
        }
      } catch (error) {
        leaderboardDiv.innerHTML = '<h3>排行榜</h3><p style="text-align: center; color: #ff6b6b;">服务器连接失败</p>';
      }
    }
  }

  private startGame(): void {
    this.gameState = {
      score: 0,
      lives: Config.INITIAL_LIVES,
      level: 1,
      isPaused: false,
      isGameOver: false,
      isPlaying: true
    };

    this.penguin = this.createPenguin();
    this.initializeLevel();

    document.getElementById('menu')?.classList.add('hidden');
    document.getElementById('gameOver')?.classList.add('hidden');
    document.getElementById('ui')?.classList.remove('hidden');

    this.updateUI();
    this.lastTime = performance.now();
    this.gameLoop();
  }

  private gameLoop = (): void => {
    const currentTime = performance.now();
    const deltaTime = currentTime - this.lastTime;
    this.lastTime = currentTime;

    if (this.gameState.isPlaying && !this.gameState.isGameOver && !this.gameState.isPaused) {
      this.update(deltaTime);
      this.render();
    }

    this.animationId = requestAnimationFrame(this.gameLoop);
  };

  private update(deltaTime: number): void {
    this.handleInput();
    this.updatePenguin(deltaTime);
    this.updateEnemies(deltaTime);
    this.updateParticles(deltaTime);
    this.checkCollisions();
    this.checkLevelComplete();
  }

  private handleInput(): void {
    if (this.keys['ArrowLeft'] || this.keys['KeyA']) {
      this.penguin.velocityX = -Config.PENGUIN_SPEED;
      this.penguin.facingRight = false;
    } else if (this.keys['ArrowRight'] || this.keys['KeyD']) {
      this.penguin.velocityX = Config.PENGUIN_SPEED;
      this.penguin.facingRight = true;
    } else {
      this.penguin.velocityX = 0;
    }
  }

  private attack(): void {
    if (this.penguin.attackCooldown > 0) return;

    this.penguin.isAttacking = true;
    this.penguin.attackCooldown = Config.PENGUIN_ATTACK_COOLDOWN;

    const currentPlatform = this.platforms[this.penguin.currentPlatform];
    if (!currentPlatform) return;

    const penguinCenterX = this.penguin.x + this.penguin.width / 2;

    for (const block of currentPlatform.iceBlocks) {
      if (block.destroyed) continue;

      if (penguinCenterX >= block.x && penguinCenterX <= block.x + block.width) {
        this.damageIceBlock(block);
        break;
      }
    }

    setTimeout(() => {
      this.penguin.isAttacking = false;
    }, 100);
  }

  private damageIceBlock(block: Types.IceBlock): void {
    block.health--;
    block.shakeTime = Config.ICE_BLOCK_SHAKE_DURATION;

    if (block.health <= 0) {
      block.destroyed = true;
      this.gameState.score += Config.ICE_BLOCK_DESTROY_POINTS;
      this.createParticles(block.x + block.width / 2, block.y, '#81d4fa');
      
      this.checkPlatformSupport();
    } else if (block.health <= 1) {
      block.cracked = true;
    }

    this.updateUI();
  }

  private createParticles(x: number, y: number, color: string): void {
    for (let i = 0; i < 10; i++) {
      this.particles.push({
        x: x,
        y: y,
        velocityX: (Math.random() - 0.5) * 8,
        velocityY: (Math.random() - 0.5) * 8 - 3,
        size: Math.random() * 6 + 2,
        color: color,
        life: 1
      });
    }
  }

  private updateParticles(deltaTime: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.velocityX;
      p.y += p.velocityY;
      p.velocityY += 0.2;
      p.life -= deltaTime / 1000;

      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  private updatePenguin(deltaTime: number): void {
    if (this.penguin.attackCooldown > 0) {
      this.penguin.attackCooldown -= deltaTime;
    }

    if (this.penguin.invincible) {
      this.penguin.invincibleTime -= deltaTime;
      if (this.penguin.invincibleTime <= 0) {
        this.penguin.invincible = false;
      }
    }

    this.penguin.x += this.penguin.velocityX;

    if (this.penguin.x < 0) this.penguin.x = 0;
    if (this.penguin.x + this.penguin.width > Config.CANVAS_WIDTH) {
      this.penguin.x = Config.CANVAS_WIDTH - this.penguin.width;
    }

    if (this.penguin.isFalling) {
      this.lastPenguinY = this.penguin.y;
      this.penguin.velocityY += 0.5;
      this.penguin.y += this.penguin.velocityY;
      this.checkFallCollision();
    } else {
      this.lastPenguinY = this.penguin.y;
      this.checkPlatformSupport();
    }
  }

  private checkPlatformSupport(): void {
    const currentPlatform = this.platforms[this.penguin.currentPlatform];
    if (!currentPlatform) {
      this.penguin.isFalling = true;
      return;
    }

    const penguinLeft = this.penguin.x;
    const penguinRight = this.penguin.x + this.penguin.width;
    const penguinCenterX = this.penguin.x + this.penguin.width / 2;
    
    let isSupported = false;
    let platformY: number | null = null;

    for (const block of currentPlatform.iceBlocks) {
      if (block.destroyed) continue;

      platformY = block.y;

      const blockLeft = block.x;
      const blockRight = block.x + block.width;

      if (penguinCenterX >= blockLeft && penguinCenterX <= blockRight) {
        isSupported = true;
        break;
      }

      if (!(penguinRight <= blockLeft || penguinLeft >= blockRight)) {
        if (penguinCenterX < blockLeft) {
          const overlap = penguinRight - blockLeft;
          if (overlap > this.penguin.width * 0.3) {
            isSupported = true;
            break;
          }
        } else if (penguinCenterX > blockRight) {
          const overlap = blockRight - penguinLeft;
          if (overlap > this.penguin.width * 0.3) {
            isSupported = true;
            break;
          }
        }
      }
    }

    if (isSupported && platformY !== null) {
      this.penguin.y = platformY - this.penguin.height;
    } else {
      this.penguin.isFalling = true;
      this.penguin.velocityY = 0;
    }
  }

  private checkFallCollision(): void {
    const penguinBottom = this.penguin.y + this.penguin.height;
    const lastPenguinBottom = this.lastPenguinY + this.penguin.height;
    const penguinCenterX = this.penguin.x + this.penguin.width / 2;

    const startPlatform = this.penguin.currentPlatform + 1;

    for (let platformIndex = startPlatform; platformIndex < this.platforms.length; platformIndex++) {
      const platform = this.platforms[platformIndex];
      const platformY = platform.y;

      const crossedThisFrame = lastPenguinBottom <= platformY && penguinBottom >= platformY;
      const isPastPlatform = penguinBottom >= platformY;

      if (crossedThisFrame || isPastPlatform) {
        let targetBlock: Types.IceBlock | null = null;
        let minDistance = Infinity;

        for (const block of platform.iceBlocks) {
          if (block.destroyed) continue;

          const blockCenterX = block.x + block.width / 2;
          const distance = Math.abs(penguinCenterX - blockCenterX);

          if (penguinCenterX >= block.x && penguinCenterX <= block.x + block.width) {
            if (distance < minDistance) {
              minDistance = distance;
              targetBlock = block;
            }
          }
        }

        if (targetBlock) {
          this.penguin.currentPlatform = platformIndex;
          this.penguin.isFalling = false;
          this.penguin.velocityY = 0;
          this.penguin.y = targetBlock.y - this.penguin.height;
          
          this.alignPenguinToBlock(targetBlock);
          return;
        }

        this.penguin.currentPlatform = platformIndex;
      }
    }

    if (this.penguin.y > Config.CANVAS_HEIGHT) {
      this.takeDamage();
    }
  }

  private alignPenguinToBlock(block: Types.IceBlock): void {
    const penguinLeft = this.penguin.x;
    const penguinRight = this.penguin.x + this.penguin.width;
    const blockLeft = block.x;
    const blockRight = block.x + block.width;

    if (penguinLeft < blockLeft) {
      this.penguin.x = blockLeft;
    } else if (penguinRight > blockRight) {
      this.penguin.x = blockRight - this.penguin.width;
    }
  }

  private updateEnemies(deltaTime: number): void {
    for (const enemy of this.enemies) {
      enemy.x += enemy.velocityX * enemy.direction;

      const platform = this.platforms[enemy.currentPlatform];
      if (!platform) continue;

      let leftBlock: Types.IceBlock | null = null;
      let rightBlock: Types.IceBlock | null = null;

      for (const block of platform.iceBlocks) {
        if (block.destroyed) continue;
        if (!leftBlock || block.x < leftBlock.x) leftBlock = block;
        if (!rightBlock || block.x > rightBlock.x) rightBlock = block;
      }

      if (leftBlock && enemy.x <= leftBlock.x) {
        enemy.direction = 1;
        enemy.x = leftBlock.x;
      }
      if (rightBlock && enemy.x + enemy.width >= rightBlock.x + rightBlock.width) {
        enemy.direction = -1;
        enemy.x = rightBlock.x + rightBlock.width - enemy.width;
      }
    }
  }

  private checkCollisions(): void {
    this.checkFishCollection();
    this.checkEnemyCollision();
  }

  private checkFishCollection(): void {
    for (const fish of this.fishes) {
      if (fish.collected) continue;
      if (fish.platformIndex !== this.penguin.currentPlatform) continue;

      if (this.isColliding(this.penguin, fish)) {
        fish.collected = true;
        this.gameState.score += Config.FISH_POINTS;
        this.createParticles(fish.x + fish.width / 2, fish.y, '#ffd700');
        this.updateUI();
      }
    }
  }

  private checkEnemyCollision(): void {
    if (this.penguin.invincible) return;

    for (const enemy of this.enemies) {
      if (enemy.currentPlatform !== this.penguin.currentPlatform) continue;

      if (this.isColliding(this.penguin, enemy)) {
        this.takeDamage();
        break;
      }
    }
  }

  private isColliding(a: Types.GameObject, b: Types.GameObject): boolean {
    return (
      a.x < b.x + b.width &&
      a.x + a.width > b.x &&
      a.y < b.y + b.height &&
      a.y + a.height > b.y
    );
  }

  private takeDamage(): void {
    this.gameState.lives--;
    this.updateUI();

    if (this.gameState.lives <= 0) {
      this.gameOver();
    } else {
      this.penguin.invincible = true;
      this.penguin.invincibleTime = Config.PENGUIN_INVINCIBLE_DURATION;
      this.resetPenguinPosition();
    }
  }

  private checkLevelComplete(): void {
    const bottomPlatform = this.platforms[this.platforms.length - 1];
    if (!bottomPlatform) return;

    if (this.penguin.currentPlatform >= this.platforms.length - 1) {
      for (const block of bottomPlatform.iceBlocks) {
        if (block.destroyed) continue;

        const penguinCenterX = this.penguin.x + this.penguin.width / 2;
        if (penguinCenterX >= block.x && penguinCenterX <= block.x + block.width) {
          this.nextLevel();
          return;
        }
      }
    }
  }

  private nextLevel(): void {
    this.gameState.level++;
    this.gameState.score += Config.LEVEL_COMPLETE_POINTS;
    this.updateUI();

    this.penguin = this.createPenguin();
    this.initializeLevel();
  }

  private async gameOver(): Promise<void> {
    this.gameState.isGameOver = true;
    this.gameState.isPlaying = false;

    const highScore = this.getLocalHighScore();
    if (this.gameState.score > highScore) {
      this.saveLocalHighScore(this.gameState.score);
    }

    document.getElementById('ui')?.classList.add('hidden');
    document.getElementById('gameOver')?.classList.remove('hidden');
    document.getElementById('finalScore')?.classList.remove('hidden');
    document.getElementById('highScore')?.classList.remove('hidden');

    const finalScoreEl = document.getElementById('finalScore');
    const highScoreEl = document.getElementById('highScore');

    if (finalScoreEl) {
      finalScoreEl.textContent = `最终分数: ${this.gameState.score} (关卡 ${this.gameState.level})`;
    }
    if (highScoreEl) {
      highScoreEl.textContent = `最高分: ${Math.max(this.gameState.score, highScore)}`;
    }

    await this.uploadScore();
  }

  private async uploadScore(): Promise<void> {
    const token = localStorage.getItem(Config.STORAGE_TOKEN_KEY);
    if (!token) return;

    try {
      await fetch(`${Config.API_BASE_URL}/scores`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          score: this.gameState.score,
          level: this.gameState.level
        })
      });
    } catch (error) {
      console.log('分数上传失败');
    }
  }

  private getLocalHighScore(): number {
    const saved = localStorage.getItem(Config.STORAGE_HIGH_SCORE_KEY);
    return saved ? parseInt(saved, 10) : 0;
  }

  private saveLocalHighScore(score: number): void {
    localStorage.setItem(Config.STORAGE_HIGH_SCORE_KEY, score.toString());
  }

  private updateUI(): void {
    const scoreEl = document.getElementById('score');
    const livesEl = document.getElementById('lives');
    const levelEl = document.getElementById('level');

    if (scoreEl) scoreEl.textContent = this.gameState.score.toString();
    if (livesEl) {
      let hearts = '';
      for (let i = 0; i < this.gameState.lives; i++) {
        hearts += '❤️';
      }
      for (let i = this.gameState.lives; i < Config.INITIAL_LIVES; i++) {
        hearts += '🖤';
      }
      livesEl.textContent = hearts;
    }
    if (levelEl) levelEl.textContent = this.gameState.level.toString();
  }

  private render(): void {
    this.ctx.clearRect(0, 0, Config.CANVAS_WIDTH, Config.CANVAS_HEIGHT);

    this.drawBackground();
    this.drawPlatforms();
    this.drawFishes();
    this.drawEnemies();
    this.drawPenguin();
    this.drawParticles();
  }

  private drawBackground(): void {
    const gradient = this.ctx.createLinearGradient(0, 0, 0, Config.CANVAS_HEIGHT);
    gradient.addColorStop(0, '#1a1a2e');
    gradient.addColorStop(0.5, '#16213e');
    gradient.addColorStop(1, '#0f3460');
    this.ctx.fillStyle = gradient;
    this.ctx.fillRect(0, 0, Config.CANVAS_WIDTH, Config.CANVAS_HEIGHT);

    this.ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    for (let i = 0; i < 50; i++) {
      const x = (i * 73 + this.lastTime * 0.01) % Config.CANVAS_WIDTH;
      const y = (i * 51) % Config.CANVAS_HEIGHT;
      const size = (i % 3) + 1;
      this.ctx.beginPath();
      this.ctx.arc(x, y, size, 0, Math.PI * 2);
      this.ctx.fill();
    }
  }

  private drawPlatforms(): void {
    for (const platform of this.platforms) {
      for (const block of platform.iceBlocks) {
        if (block.destroyed) continue;

        let offsetX = 0;
        if (block.shakeTime > 0) {
          offsetX = (Math.random() - 0.5) * 4;
          block.shakeTime -= 16;
        }

        const x = block.x + offsetX;
        const y = block.y;

        let color = '#81d4fa';
        if (block.cracked) {
          color = '#ffcc80';
        } else if (block.health < block.maxHealth) {
          color = '#b3e5fc';
        }

        this.ctx.fillStyle = color;
        this.ctx.fillRect(x, y, block.width, block.height);

        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        this.ctx.fillRect(x + 2, y + 2, block.width - 4, 4);

        this.ctx.strokeStyle = 'rgba(129, 212, 250, 0.8)';
        this.ctx.lineWidth = 2;
        this.ctx.strokeRect(x, y, block.width, block.height);

        if (block.cracked) {
          this.ctx.strokeStyle = 'rgba(255, 100, 100, 0.6)';
          this.ctx.lineWidth = 2;
          this.ctx.beginPath();
          this.ctx.moveTo(x + block.width * 0.3, y);
          this.ctx.lineTo(x + block.width * 0.4, y + block.height * 0.5);
          this.ctx.lineTo(x + block.width * 0.6, y + block.height);
          this.ctx.stroke();

          this.ctx.beginPath();
          this.ctx.moveTo(x + block.width * 0.7, y);
          this.ctx.lineTo(x + block.width * 0.5, y + block.height * 0.6);
          this.ctx.stroke();
        }
      }
    }
  }

  private drawPenguin(): void {
    if (this.penguin.invincible && Math.floor(this.lastTime / 100) % 2 === 0) {
      return;
    }

    const x = this.penguin.x;
    const y = this.penguin.y;
    const w = this.penguin.width;
    const h = this.penguin.height;

    this.ctx.save();

    if (!this.penguin.facingRight) {
      this.ctx.translate(x + w / 2, 0);
      this.ctx.scale(-1, 1);
      this.ctx.translate(-(x + w / 2), 0);
    }

    this.ctx.fillStyle = '#1a1a1a';
    this.ctx.beginPath();
    this.ctx.ellipse(x + w / 2, y + h * 0.6, w * 0.4, h * 0.4, 0, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.fillStyle = '#ffffff';
    this.ctx.beginPath();
    this.ctx.ellipse(x + w / 2, y + h * 0.65, w * 0.25, h * 0.25, 0, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.fillStyle = '#1a1a1a';
    this.ctx.beginPath();
    this.ctx.arc(x + w / 2, y + h * 0.25, w * 0.35, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.fillStyle = '#ffffff';
    this.ctx.beginPath();
    this.ctx.ellipse(x + w / 2, y + h * 0.3, w * 0.25, h * 0.15, 0, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.fillStyle = '#ffffff';
    this.ctx.beginPath();
    this.ctx.arc(x + w * 0.4, y + h * 0.22, 4, 0, Math.PI * 2);
    this.ctx.arc(x + w * 0.6, y + h * 0.22, 4, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.fillStyle = '#1a1a1a';
    this.ctx.beginPath();
    this.ctx.arc(x + w * 0.42, y + h * 0.22, 2, 0, Math.PI * 2);
    this.ctx.arc(x + w * 0.62, y + h * 0.22, 2, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.fillStyle = '#ff9800';
    this.ctx.beginPath();
    this.ctx.moveTo(x + w / 2, y + h * 0.28);
    this.ctx.lineTo(x + w * 0.4, y + h * 0.35);
    this.ctx.lineTo(x + w * 0.6, y + h * 0.35);
    this.ctx.closePath();
    this.ctx.fill();

    this.ctx.fillStyle = '#1a1a1a';
    this.ctx.beginPath();
    this.ctx.ellipse(x + w * 0.15, y + h * 0.5, w * 0.1, h * 0.2, -0.3, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.fillStyle = '#ff9800';
    this.ctx.beginPath();
    this.ctx.ellipse(x + w * 0.35, y + h * 0.92, w * 0.12, h * 0.06, 0, 0, Math.PI * 2);
    this.ctx.ellipse(x + w * 0.65, y + h * 0.92, w * 0.12, h * 0.06, 0, 0, Math.PI * 2);
    this.ctx.fill();

    if (this.penguin.isAttacking) {
      this.ctx.strokeStyle = '#ffd700';
      this.ctx.lineWidth = 3;
      this.ctx.beginPath();
      this.ctx.arc(x + w / 2, y + h + 10, 15, 0, Math.PI * 2);
      this.ctx.stroke();
    }

    this.ctx.restore();
  }

  private drawEnemies(): void {
    for (const enemy of this.enemies) {
      const x = enemy.x;
      const y = enemy.y;
      const w = enemy.width;
      const h = enemy.height;

      this.ctx.save();

      if (enemy.direction < 0) {
        this.ctx.translate(x + w / 2, 0);
        this.ctx.scale(-1, 1);
        this.ctx.translate(-(x + w / 2), 0);
      }

      this.ctx.fillStyle = '#8d6e63';
      this.ctx.beginPath();
      this.ctx.ellipse(x + w / 2, y + h * 0.55, w * 0.45, h * 0.4, 0, 0, Math.PI * 2);
      this.ctx.fill();

      this.ctx.fillStyle = '#d7ccc8';
      this.ctx.beginPath();
      this.ctx.ellipse(x + w / 2, y + h * 0.6, w * 0.3, h * 0.25, 0, 0, Math.PI * 2);
      this.ctx.fill();

      this.ctx.fillStyle = '#8d6e63';
      this.ctx.beginPath();
      this.ctx.ellipse(x + w * 0.7, y + h * 0.3, w * 0.25, h * 0.2, 0.2, 0, Math.PI * 2);
      this.ctx.fill();

      this.ctx.fillStyle = '#ffffff';
      this.ctx.beginPath();
      this.ctx.arc(x + w * 0.75, y + h * 0.28, 5, 0, Math.PI * 2);
      this.ctx.fill();

      this.ctx.fillStyle = '#1a1a1a';
      this.ctx.beginPath();
      this.ctx.arc(x + w * 0.77, y + h * 0.28, 3, 0, Math.PI * 2);
      this.ctx.fill();

      this.ctx.fillStyle = '#1a1a1a';
      this.ctx.beginPath();
      this.ctx.arc(x + w * 0.85, y + h * 0.32, 3, 0, Math.PI * 2);
      this.ctx.fill();

      this.ctx.fillStyle = '#8d6e63';
      this.ctx.beginPath();
      this.ctx.ellipse(x + w * 0.85, y + h * 0.55, w * 0.12, h * 0.15, 0.3, 0, Math.PI * 2);
      this.ctx.fill();

      this.ctx.fillStyle = '#5d4037';
      this.ctx.beginPath();
      this.ctx.ellipse(x + w * 0.2, y + h * 0.5, w * 0.08, h * 0.15, -0.5, 0, Math.PI * 2);
      this.ctx.fill();

      this.ctx.fillStyle = '#8d6e63';
      this.ctx.beginPath();
      this.ctx.ellipse(x + w * 0.15, y + h * 0.85, w * 0.15, h * 0.08, 0, 0, Math.PI * 2);
      this.ctx.fill();

      this.ctx.restore();
    }
  }

  private drawFishes(): void {
    for (const fish of this.fishes) {
      if (fish.collected) continue;

      const x = fish.x;
      const y = fish.y + Math.sin(this.lastTime * 0.005 + parseInt(fish.id)) * 3;
      const w = fish.width;
      const h = fish.height;

      this.ctx.fillStyle = '#ffd700';
      this.ctx.beginPath();
      this.ctx.ellipse(x + w / 2, y + h / 2, w * 0.4, h * 0.35, 0, 0, Math.PI * 2);
      this.ctx.fill();

      this.ctx.fillStyle = '#ffc107';
      this.ctx.beginPath();
      this.ctx.moveTo(x + w * 0.15, y + h / 2);
      this.ctx.lineTo(x, y + h * 0.2);
      this.ctx.lineTo(x, y + h * 0.8);
      this.ctx.closePath();
      this.ctx.fill();

      this.ctx.fillStyle = '#1a1a1a';
      this.ctx.beginPath();
      this.ctx.arc(x + w * 0.7, y + h * 0.4, 2, 0, Math.PI * 2);
      this.ctx.fill();

      this.ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
      this.ctx.beginPath();
      this.ctx.ellipse(x + w * 0.55, y + h * 0.35, w * 0.15, h * 0.1, 0, 0, Math.PI * 2);
      this.ctx.fill();
    }
  }

  private drawParticles(): void {
    for (const p of this.particles) {
      this.ctx.globalAlpha = p.life;
      this.ctx.fillStyle = p.color;
      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      this.ctx.fill();
    }
    this.ctx.globalAlpha = 1;
  }
}

interface Particle {
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
  size: number;
  color: string;
  life: number;
}

window.addEventListener('DOMContentLoaded', () => {
  new Game();
});
