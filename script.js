const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const scoreEl = document.getElementById("score");
const bestScoreEl = document.getElementById("best-score");
const overlayEl = document.getElementById("overlay");
const overlayKickerEl = document.getElementById("overlay-kicker");
const overlayTitleEl = document.getElementById("overlay-title");
const overlayTextEl = document.getElementById("overlay-text");
const startButton = document.getElementById("start-button");
const leftButton = document.getElementById("left-button");
const rightButton = document.getElementById("right-button");

const bestScoreKey = "sikk-wave-best-score";
let bestScore = Number(localStorage.getItem(bestScoreKey) || 0);
bestScoreEl.textContent = String(bestScore);

const images = {
  sikk: loadImage("assets/sikk.png"),
  kc3: loadImage("assets/kc3.webp"),
  kflip: loadImage("assets/kflip.webp"),
  pg: loadImage("assets/pg.webp"),
};

const speechLines = [
  "파급효과...? 저 안들어봤어요.",
  "내 팬들은 안해 갈라치기",
  "퍼뜨려 Lov3",
  "카르마 카르마 카르마 컬렉터",
];

const keys = {
  left: false,
  right: false,
};

const state = {
  isRunning: false,
  score: 0,
  lastTime: 0,
  spawnTimer: 0,
  difficultyTimer: 0,
  baseSpawnInterval: 700,
  speedMultiplier: 1,
  player: null,
  objects: [],
  speechTimer: 0,
  speechCooldown: 0,
  currentSpeech: "",
};

function loadImage(src) {
  const image = new Image();
  image.src = src;
  return image;
}

function resetGame() {
  state.isRunning = true;
  state.score = 0;
  state.lastTime = 0;
  state.spawnTimer = 0;
  state.difficultyTimer = 0;
  state.baseSpawnInterval = 560;
  state.speedMultiplier = 1;
  state.objects = [];
  state.speechTimer = 0;
  state.speechCooldown = randomBetween(1800, 3400);
  state.currentSpeech = "";
  state.player = {
    width: 130,
    height: 74,
    x: canvas.width / 2 - 65,
    y: canvas.height - 96,
    speed: 370,
  };
  scoreEl.textContent = "0";
  hideOverlay();
}

function startGame() {
  overlayKickerEl.textContent = "게임 시작";
  overlayTitleEl.textContent = "식케이 얼굴로 파급효과를 피해보세요";
  overlayTextEl.textContent =
    "kc3, kflip을 받으면 점수가 오르고, 파급효과에 맞으면 바로 게임오버입니다. 컴퓨터는 방향키, 모바일은 아래 버튼으로 움직여요.";
  startButton.textContent = "시작하기";
  resetGame();
  window.requestAnimationFrame(gameLoop);
}

function gameOver() {
  state.isRunning = false;
  if (state.score > bestScore) {
    bestScore = state.score;
    localStorage.setItem(bestScoreKey, String(bestScore));
    bestScoreEl.textContent = String(bestScore);
  }

  overlayKickerEl.textContent = "게임 오버";
  overlayTitleEl.textContent = `최종 점수 ${state.score}점`;
  overlayTextEl.textContent =
    "결국 파급효과를 들어버렸네요.";
  startButton.textContent = "다시 하기";
  showOverlay();
}

function spawnObject() {
  const roll = Math.random();
  let type = "pg";
  if (roll < 0.24) type = "kc3";
  else if (roll < 0.44) type = "kflip";

  const size = type === "pg" ? randomBetween(74, 92) : randomBetween(76, 96);
  const x = randomBetween(18, canvas.width - size - 18);
  const y = -size - randomBetween(20, 160);
  const speedBase = type === "pg" ? 285 : 240;

  state.objects.push({
    type,
    image: images[type],
    x,
    y,
    width: size,
    height: size,
    speed: speedBase * state.speedMultiplier + randomBetween(20, 105),
    rotation: randomBetween(-0.18, 0.18),
    rotationSpeed: randomBetween(-0.8, 0.8),
  });
}

function update(delta) {
  const player = state.player;
  if (!player) return;

  if (keys.left) player.x -= player.speed * delta;
  if (keys.right) player.x += player.speed * delta;

  player.x = clamp(player.x, 10, canvas.width - player.width - 10);

  state.spawnTimer += delta * 1000;
  state.difficultyTimer += delta * 1000;
  state.speechCooldown -= delta * 1000;

  if (state.currentSpeech) {
    state.speechTimer -= delta * 1000;
    if (state.speechTimer <= 0) {
      state.currentSpeech = "";
      state.speechCooldown = randomBetween(2600, 5200);
    }
  } else if (state.speechCooldown <= 0) {
    showRandomSpeech();
  }

  const spawnInterval = Math.max(210, state.baseSpawnInterval / state.speedMultiplier);
  while (state.spawnTimer >= spawnInterval) {
    state.spawnTimer -= spawnInterval;
    spawnObject();
  }

  if (state.difficultyTimer >= 3200) {
    state.difficultyTimer = 0;
    state.speedMultiplier = Math.min(2.9, state.speedMultiplier + 0.12);
  }

  for (let i = state.objects.length - 1; i >= 0; i -= 1) {
    const object = state.objects[i];
    object.y += object.speed * delta;
    object.rotation += object.rotationSpeed * delta;

    if (isColliding(player, object)) {
      if (object.type === "pg") {
        gameOver();
        return;
      }

      state.score += object.type === "kc3" ? 12 : 8;
      scoreEl.textContent = String(state.score);
      state.objects.splice(i, 1);
      continue;
    }

    if (object.y > canvas.height + object.height) {
      state.objects.splice(i, 1);
    }
  }
}

function isColliding(player, object) {
  const playerHitbox = {
    x: player.x + 20,
    y: player.y + 8,
    width: player.width - 40,
    height: player.height - 14,
  };

  const objectHitbox = {
    x: object.x + object.width * 0.14,
    y: object.y + object.height * 0.14,
    width: object.width * 0.72,
    height: object.height * 0.72,
  };

  return (
    playerHitbox.x < objectHitbox.x + objectHitbox.width &&
    playerHitbox.x + playerHitbox.width > objectHitbox.x &&
    playerHitbox.y < objectHitbox.y + objectHitbox.height &&
    playerHitbox.y + playerHitbox.height > objectHitbox.y
  );
}

function showRandomSpeech() {
  const line = speechLines[Math.floor(Math.random() * speechLines.length)];
  state.currentSpeech = line;
  state.speechTimer = 1650;
}

function drawBackground() {
  const time = performance.now() / 1000;
  const pulse = 0.12 + Math.max(0, Math.sin(time * 2.2)) * 0.1;
  const strobe = Math.max(0, Math.sin(time * 5.8)) * 0.05;

  const backdrop = ctx.createLinearGradient(0, 0, 0, canvas.height);
  backdrop.addColorStop(0, "#030303");
  backdrop.addColorStop(0.55, "#111111");
  backdrop.addColorStop(1, "#010101");
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.globalCompositeOperation = "screen";
  drawLightBeam(70, -40, 120, canvas.height * 0.9, -0.24, 0.09 + pulse);
  drawLightBeam(210, -20, 150, canvas.height * 0.92, 0.06, 0.07 + strobe);
  drawLightBeam(360, -50, 110, canvas.height * 0.88, 0.22, 0.1 + pulse * 0.8);
  ctx.restore();

  ctx.fillStyle = `rgba(255, 255, 255, ${0.025 + strobe})`;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let i = 0; i < 18; i += 1) {
    const x = (i * 31 + time * 18) % (canvas.width + 40) - 20;
    const y = ((i * 57 + time * 90) % (canvas.height + 120)) - 60;
    const size = 1.5 + (i % 3);
    ctx.fillStyle = `rgba(255, 255, 255, ${0.05 + (i % 4) * 0.015})`;
    ctx.fillRect(x, y, size, size);
  }

  const crowd = ctx.createLinearGradient(0, canvas.height - 180, 0, canvas.height);
  crowd.addColorStop(0, "rgba(28, 28, 28, 0)");
  crowd.addColorStop(1, "rgba(0, 0, 0, 0.96)");
  ctx.fillStyle = crowd;
  ctx.fillRect(0, canvas.height - 180, canvas.width, 180);

  ctx.fillStyle = "#060606";
  ctx.beginPath();
  ctx.moveTo(0, canvas.height - 60);
  for (let x = 0; x <= canvas.width; x += 42) {
    const y = canvas.height - 68 - Math.abs(Math.sin(time * 1.8 + x * 0.04)) * 22;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(canvas.width, canvas.height);
  ctx.lineTo(0, canvas.height);
  ctx.closePath();
  ctx.fill();
}

function drawLightBeam(x, y, width, height, tilt, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  const beam = ctx.createLinearGradient(0, 0, width, 0);
  beam.addColorStop(0, "rgba(255, 255, 255, 0)");
  beam.addColorStop(0.5, `rgba(255, 255, 255, ${alpha})`);
  beam.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(width, 0);
  ctx.lineTo(width * 0.7, height);
  ctx.lineTo(width * 0.3, height);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPlayer() {
  const player = state.player;
  if (!player) return;

  drawShadow(player.x, player.y + player.height - 6, player.width * 0.72, 18, 0.22);
  ctx.drawImage(images.sikk, player.x, player.y, player.width, player.height);
  drawSpeechBubble(player);
}

function drawSpeechBubble(player) {
  if (!state.currentSpeech) return;

  ctx.save();
  ctx.font = "bold 15px Trebuchet MS";
  const text = state.currentSpeech;
  const maxWidth = 210;
  const lines = wrapText(text, maxWidth);
  const lineHeight = 20;
  const bubbleWidth =
    Math.min(
      maxWidth,
      Math.max(...lines.map((line) => ctx.measureText(line).width), 0)
    ) + 28;
  const bubbleHeight = lines.length * lineHeight + 24;
  const bubbleX = clamp(player.x + player.width / 2 - bubbleWidth / 2, 12, canvas.width - bubbleWidth - 12);
  const bubbleY = player.y - bubbleHeight - 18;

  ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
  roundRect(ctx, bubbleX, bubbleY, bubbleWidth, bubbleHeight, 18);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(player.x + player.width / 2 - 10, bubbleY + bubbleHeight - 2);
  ctx.lineTo(player.x + player.width / 2 + 6, bubbleY + bubbleHeight - 2);
  ctx.lineTo(player.x + player.width / 2 - 2, bubbleY + bubbleHeight + 16);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#0e0e0e";
  lines.forEach((line, index) => {
    ctx.fillText(line, bubbleX + 14, bubbleY + 22 + index * lineHeight);
  });
  ctx.restore();
}

function drawObjects() {
  for (const object of state.objects) {
    drawShadow(
      object.x + object.width / 2,
      Math.min(canvas.height - 68, object.y + object.height + 12),
      object.width * 0.56,
      14,
      0.14
    );

    ctx.save();
    ctx.translate(object.x + object.width / 2, object.y + object.height / 2);
    ctx.rotate(object.rotation);
    ctx.drawImage(object.image, -object.width / 2, -object.height / 2, object.width, object.height);
    ctx.restore();
  }
}

function drawShadow(x, y, width, height, alpha) {
  ctx.fillStyle = `rgba(0, 0, 0, ${alpha + 0.12})`;
  ctx.beginPath();
  ctx.ellipse(x, y, width, height, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreHint() {
  ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
  ctx.font = "bold 16px Trebuchet MS";
  ctx.fillText("kc3 +12 / kflip +8 / 파급효과 = 게임오버", 18, 30);
}

function wrapText(text, maxWidth) {
  const words = text.split(" ");
  const lines = [];
  let current = "";

  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth || !current) {
      current = next;
    } else {
      lines.push(current);
      current = word;
    }
  }

  if (current) lines.push(current);
  return lines;
}

function roundRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
}

function render() {
  drawBackground();
  drawObjects();
  drawPlayer();
  drawScoreHint();
}

function gameLoop(timestamp) {
  if (!state.isRunning) return;
  if (!state.lastTime) state.lastTime = timestamp;

  const delta = Math.min(0.033, (timestamp - state.lastTime) / 1000);
  state.lastTime = timestamp;

  update(delta);
  render();

  if (state.isRunning) {
    window.requestAnimationFrame(gameLoop);
  }
}

function showOverlay() {
  overlayEl.classList.remove("hidden");
}

function hideOverlay() {
  overlayEl.classList.add("hidden");
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function randomBetween(min, max) {
  return Math.random() * (max - min) + min;
}

function setMoveState(direction, pressed) {
  keys[direction] = pressed;
  const button = direction === "left" ? leftButton : rightButton;
  button.classList.toggle("is-active", pressed);
}

function bindMoveButton(button, direction) {
  const press = (event) => {
    event.preventDefault();
    setMoveState(direction, true);
  };

  const release = (event) => {
    event.preventDefault();
    setMoveState(direction, false);
  };

  button.addEventListener("pointerdown", press);
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("pointerleave", release);
}

window.addEventListener("keydown", (event) => {
  if (event.key === "ArrowLeft") {
    event.preventDefault();
    setMoveState("left", true);
  }
  if (event.key === "ArrowRight") {
    event.preventDefault();
    setMoveState("right", true);
  }
});

window.addEventListener("keyup", (event) => {
  if (event.key === "ArrowLeft") {
    setMoveState("left", false);
  }
  if (event.key === "ArrowRight") {
    setMoveState("right", false);
  }
});

window.addEventListener("blur", () => {
  setMoveState("left", false);
  setMoveState("right", false);
});

bindMoveButton(leftButton, "left");
bindMoveButton(rightButton, "right");

startButton.addEventListener("click", startGame);

render();
