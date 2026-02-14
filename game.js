// ============================================================
// BOGENSCHÜTZE - Archery Browser Game
// ============================================================

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Responsive canvas
function resizeCanvas() {
    canvas.width = Math.min(window.innerWidth - 40, 1200);
    canvas.height = Math.min(window.innerHeight - 40, 700);
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// ============================================================
// GAME STATE
// ============================================================
let gameRunning = false;
let score = 0;
let timeLeft = 60;
let combo = 0;
let maxCombo = 0;
let totalShots = 0;
let totalHits = 0;
let arrows = [];
let targets = [];
let particles = [];
let floatingTexts = [];
let mouseX = canvas.width / 2;
let mouseY = canvas.height / 2;
let lastTargetSpawn = 0;
let targetSpawnInterval = 1800;
let difficulty = 1;
let backgroundStars = [];
let clouds = [];
let archerBreathOffset = 0;
let bowDrawAmount = 0;
let isMouseDown = false;

// ============================================================
// AUDIO - Web Audio API synth sounds
// ============================================================
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx;

function initAudio() {
    if (!audioCtx) audioCtx = new AudioCtx();
}

function playSound(type) {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    const now = audioCtx.currentTime;
    switch (type) {
        case 'shoot':
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(200, now);
            osc.frequency.exponentialRampToValueAtTime(80, now + 0.15);
            gain.gain.setValueAtTime(0.15, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
            osc.start(now);
            osc.stop(now + 0.15);
            break;
        case 'hit':
            osc.type = 'sine';
            osc.frequency.setValueAtTime(600, now);
            osc.frequency.exponentialRampToValueAtTime(1200, now + 0.1);
            gain.gain.setValueAtTime(0.2, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
            osc.start(now);
            osc.stop(now + 0.2);
            break;
        case 'bullseye':
            osc.type = 'sine';
            osc.frequency.setValueAtTime(800, now);
            osc.frequency.exponentialRampToValueAtTime(1600, now + 0.08);
            gain.gain.setValueAtTime(0.25, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
            osc.start(now);
            osc.stop(now + 0.35);
            // second tone
            const osc2 = audioCtx.createOscillator();
            const gain2 = audioCtx.createGain();
            osc2.connect(gain2);
            gain2.connect(audioCtx.destination);
            osc2.type = 'sine';
            osc2.frequency.setValueAtTime(1200, now + 0.08);
            osc2.frequency.exponentialRampToValueAtTime(1800, now + 0.2);
            gain2.gain.setValueAtTime(0.2, now + 0.08);
            gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
            osc2.start(now + 0.08);
            osc2.stop(now + 0.35);
            break;
        case 'miss':
            osc.type = 'square';
            osc.frequency.setValueAtTime(150, now);
            osc.frequency.exponentialRampToValueAtTime(50, now + 0.2);
            gain.gain.setValueAtTime(0.08, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
            osc.start(now);
            osc.stop(now + 0.2);
            break;
    }
}

// ============================================================
// BACKGROUND SETUP
// ============================================================
function initBackground() {
    backgroundStars = [];
    for (let i = 0; i < 80; i++) {
        backgroundStars.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height * 0.6,
            size: Math.random() * 2 + 0.5,
            twinkle: Math.random() * Math.PI * 2,
            speed: Math.random() * 0.02 + 0.01
        });
    }
    clouds = [];
    for (let i = 0; i < 5; i++) {
        clouds.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height * 0.35 + 30,
            width: Math.random() * 120 + 80,
            height: Math.random() * 30 + 20,
            speed: Math.random() * 0.3 + 0.1,
            opacity: Math.random() * 0.15 + 0.05
        });
    }
}

// ============================================================
// DRAWING FUNCTIONS
// ============================================================

function drawBackground(time) {
    // Night sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    skyGrad.addColorStop(0, '#0a0a1a');
    skyGrad.addColorStop(0.4, '#1a1a3e');
    skyGrad.addColorStop(0.7, '#2d1b4e');
    skyGrad.addColorStop(1, '#1a3a2a');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Moon
    const moonX = canvas.width * 0.82;
    const moonY = canvas.height * 0.12;
    const moonGlow = ctx.createRadialGradient(moonX, moonY, 15, moonX, moonY, 80);
    moonGlow.addColorStop(0, 'rgba(255,255,220,0.3)');
    moonGlow.addColorStop(1, 'rgba(255,255,220,0)');
    ctx.fillStyle = moonGlow;
    ctx.fillRect(moonX - 80, moonY - 80, 160, 160);
    ctx.beginPath();
    ctx.arc(moonX, moonY, 22, 0, Math.PI * 2);
    ctx.fillStyle = '#ffeedd';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(moonX + 6, moonY - 3, 18, 0, Math.PI * 2);
    ctx.fillStyle = '#0a0a1a';
    ctx.globalAlpha = 0.3;
    ctx.fill();
    ctx.globalAlpha = 1;

    // Stars
    backgroundStars.forEach(star => {
        star.twinkle += star.speed;
        const alpha = 0.4 + Math.sin(star.twinkle) * 0.4;
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,240,${alpha})`;
        ctx.fill();
    });

    // Clouds
    clouds.forEach(cloud => {
        cloud.x += cloud.speed;
        if (cloud.x > canvas.width + cloud.width) cloud.x = -cloud.width;
        ctx.globalAlpha = cloud.opacity;
        ctx.fillStyle = '#8888aa';
        // draw cloud as overlapping circles
        const cx = cloud.x, cy = cloud.y;
        for (let i = 0; i < 4; i++) {
            ctx.beginPath();
            ctx.arc(cx + i * cloud.width * 0.25, cy + Math.sin(i * 1.3) * 5, cloud.height * 0.7, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
    });

    // Mountains (layered)
    drawMountains(canvas.height * 0.55, '#1a1a2e', 0.7, 150);
    drawMountains(canvas.height * 0.62, '#1e2838', 0.8, 120);
    drawMountains(canvas.height * 0.7, '#1a3028', 0.9, 90);

    // Ground
    const groundGrad = ctx.createLinearGradient(0, canvas.height * 0.75, 0, canvas.height);
    groundGrad.addColorStop(0, '#1a3a2a');
    groundGrad.addColorStop(1, '#0d1f15');
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, canvas.height * 0.75, canvas.width, canvas.height * 0.25);

    // Grass tufts
    drawGrass(time);

    // Trees
    drawTrees();
}

function drawMountains(baseY, color, opacity, maxHeight) {
    ctx.globalAlpha = opacity;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, canvas.height);
    ctx.lineTo(0, baseY);
    for (let x = 0; x <= canvas.width; x += 60) {
        const h = Math.sin(x * 0.008) * maxHeight * 0.5 + Math.sin(x * 0.015 + 2) * maxHeight * 0.3 + Math.sin(x * 0.003) * maxHeight * 0.2;
        ctx.lineTo(x, baseY - Math.abs(h));
    }
    ctx.lineTo(canvas.width, canvas.height);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
}

function drawGrass(time) {
    const groundY = canvas.height * 0.78;
    for (let x = 0; x < canvas.width; x += 8) {
        const windOffset = Math.sin(time * 0.002 + x * 0.05) * 3;
        const h = 8 + Math.sin(x * 0.3) * 5;
        ctx.strokeStyle = `hsl(${130 + Math.sin(x * 0.1) * 15}, 40%, ${18 + Math.sin(x * 0.2) * 5}%)`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, groundY);
        ctx.quadraticCurveTo(x + windOffset, groundY - h * 0.6, x + windOffset * 1.5, groundY - h);
        ctx.stroke();
    }
}

function drawTrees() {
    const treePositions = [80, 200, canvas.width - 180, canvas.width - 80];
    treePositions.forEach((tx, i) => {
        const scale = 0.6 + (i % 2) * 0.3;
        const baseY = canvas.height * 0.76;
        // Trunk
        ctx.fillStyle = '#2a1a0a';
        ctx.fillRect(tx - 4 * scale, baseY - 50 * scale, 8 * scale, 50 * scale);
        // Foliage layers
        for (let j = 0; j < 3; j++) {
            ctx.beginPath();
            const layerY = baseY - 40 * scale - j * 22 * scale;
            const layerW = (30 - j * 8) * scale;
            ctx.moveTo(tx - layerW, layerY);
            ctx.lineTo(tx, layerY - 25 * scale);
            ctx.lineTo(tx + layerW, layerY);
            ctx.closePath();
            ctx.fillStyle = `hsl(${140 + j * 10}, 35%, ${12 + j * 3}%)`;
            ctx.fill();
        }
    });
}

// ============================================================
// ARCHER
// ============================================================
function drawArcher(time) {
    const ax = 100;
    const ay = canvas.height * 0.75;
    archerBreathOffset = Math.sin(time * 0.003) * 2;

    const angle = Math.atan2(mouseY - ay + 30, mouseX - ax);

    ctx.save();
    ctx.translate(ax, ay + archerBreathOffset);

    // Legs
    ctx.strokeStyle = '#3a2520';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    // left leg
    ctx.beginPath();
    ctx.moveTo(-5, -5);
    ctx.lineTo(-12, 25);
    ctx.lineTo(-15, 50);
    ctx.stroke();
    // right leg
    ctx.beginPath();
    ctx.moveTo(5, -5);
    ctx.lineTo(10, 25);
    ctx.lineTo(8, 50);
    ctx.stroke();

    // Boots
    ctx.fillStyle = '#2a1a10';
    ctx.beginPath();
    ctx.ellipse(-15, 50, 8, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(8, 50, 8, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Body / Tunic
    ctx.fillStyle = '#4a7a4a';
    ctx.beginPath();
    ctx.moveTo(-15, -10);
    ctx.lineTo(15, -10);
    ctx.lineTo(12, 5);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
    // Belt
    ctx.fillStyle = '#5a3a1a';
    ctx.fillRect(-13, -2, 26, 4);
    ctx.fillStyle = '#c8a830';
    ctx.fillRect(-2, -3, 4, 6); // buckle

    // Cape
    ctx.fillStyle = 'rgba(80, 30, 30, 0.7)';
    ctx.beginPath();
    ctx.moveTo(-10, -10);
    ctx.quadraticCurveTo(-25, 10 + archerBreathOffset, -18, 30);
    ctx.lineTo(-8, 5);
    ctx.closePath();
    ctx.fill();

    // Quiver on back
    ctx.fillStyle = '#5a3a1a';
    ctx.save();
    ctx.translate(-8, -15);
    ctx.rotate(-0.2);
    ctx.fillRect(-3, -15, 8, 28);
    // Arrow tips sticking out
    ctx.fillStyle = '#888';
    for (let i = 0; i < 3; i++) {
        ctx.fillRect(-1 + i * 3, -18 - i * 2, 2, 5);
    }
    ctx.restore();

    // Arm (bow arm) and Bow
    ctx.save();
    ctx.translate(5, -15);
    ctx.rotate(angle);

    // Bow
    ctx.strokeStyle = '#6a3a1a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(20, 0, 25, -1.2, 1.2);
    ctx.stroke();

    // Bow decoration
    ctx.strokeStyle = '#c8a830';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(20, 0, 25, -0.3, 0.3);
    ctx.stroke();

    // Bowstring
    ctx.strokeStyle = '#ccc';
    ctx.lineWidth = 1;
    const drawBack = isMouseDown ? Math.min(bowDrawAmount, 15) : 0;
    ctx.beginPath();
    const topX = 20 + Math.cos(-1.2) * 25;
    const topY = Math.sin(-1.2) * 25;
    const botX = 20 + Math.cos(1.2) * 25;
    const botY = Math.sin(1.2) * 25;
    ctx.moveTo(topX, topY);
    ctx.lineTo(20 - drawBack, 0);
    ctx.lineTo(botX, botY);
    ctx.stroke();

    // Arrow on bow (if drawing)
    if (isMouseDown && bowDrawAmount > 2) {
        ctx.strokeStyle = '#8B7355';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(20 - drawBack, 0);
        ctx.lineTo(45, 0);
        ctx.stroke();
        // Arrowhead
        ctx.fillStyle = '#aaa';
        ctx.beginPath();
        ctx.moveTo(45, 0);
        ctx.lineTo(40, -3);
        ctx.lineTo(40, 3);
        ctx.closePath();
        ctx.fill();
        // Fletching
        ctx.fillStyle = '#cc3333';
        ctx.beginPath();
        ctx.moveTo(20 - drawBack + 2, 0);
        ctx.lineTo(20 - drawBack + 8, -3);
        ctx.lineTo(20 - drawBack + 8, 0);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(20 - drawBack + 2, 0);
        ctx.lineTo(20 - drawBack + 8, 3);
        ctx.lineTo(20 - drawBack + 8, 0);
        ctx.closePath();
        ctx.fill();
    }

    // Hand
    ctx.fillStyle = '#d4a574';
    ctx.beginPath();
    ctx.arc(20 - drawBack, 0, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Head
    ctx.fillStyle = '#d4a574';
    ctx.beginPath();
    ctx.arc(0, -28, 10, 0, Math.PI * 2);
    ctx.fill();

    // Hood / Hat
    ctx.fillStyle = '#4a7a4a';
    ctx.beginPath();
    ctx.arc(0, -30, 11, Math.PI, 2 * Math.PI);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-12, -30);
    ctx.lineTo(13, -30);
    ctx.lineTo(5, -32);
    ctx.closePath();
    ctx.fill();
    // Feather on hat
    ctx.strokeStyle = '#cc3333';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(8, -35);
    ctx.quadraticCurveTo(18, -48, 12, -52);
    ctx.stroke();

    // Eye
    const eyeAngle = Math.atan2(mouseY - (ay - 28), mouseX - ax);
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(4 + Math.cos(eyeAngle) * 2, -28 + Math.sin(eyeAngle) * 1, 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

// ============================================================
// TARGET
// ============================================================
function createTarget() {
    const fromRight = Math.random() > 0.5;
    const speed = (1.5 + Math.random() * 2 + difficulty * 0.3) * (fromRight ? -1 : 1);
    const size = 28 + Math.random() * 18;
    const y = canvas.height * 0.15 + Math.random() * canvas.height * 0.45;

    // Wave movement
    const waveAmp = Math.random() * 30 + 10;
    const waveFreq = Math.random() * 0.03 + 0.01;

    // Some targets spin
    const spinning = Math.random() > 0.6;

    targets.push({
        x: fromRight ? canvas.width + size : -size,
        y: y,
        baseY: y,
        size: size,
        speed: speed,
        waveAmp: waveAmp,
        waveFreq: waveFreq,
        waveOffset: Math.random() * Math.PI * 2,
        rotation: 0,
        spinning: spinning,
        spinSpeed: (Math.random() * 0.04 + 0.02) * (Math.random() > 0.5 ? 1 : -1),
        hit: false,
        opacity: 1,
        golden: Math.random() > 0.88 // rare golden target worth more
    });
}

function drawTarget(target) {
    ctx.save();
    ctx.translate(target.x, target.y);
    ctx.globalAlpha = target.opacity;

    if (target.spinning) {
        ctx.rotate(target.rotation);
    }

    const s = target.size;

    // Glow effect
    if (target.golden) {
        const glow = ctx.createRadialGradient(0, 0, s * 0.5, 0, 0, s * 1.5);
        glow.addColorStop(0, 'rgba(255,215,0,0.3)');
        glow.addColorStop(1, 'rgba(255,215,0,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(-s * 1.5, -s * 1.5, s * 3, s * 3);
    }

    // Target rings
    const colors = target.golden
        ? ['#FFD700', '#FFA500', '#FF8C00', '#FF6347', '#FFD700']
        : ['#fff', '#e94560', '#fff', '#e94560', '#e94560'];

    for (let i = 4; i >= 0; i--) {
        ctx.beginPath();
        ctx.arc(0, 0, s * (i + 1) / 5, 0, Math.PI * 2);
        ctx.fillStyle = colors[i];
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.2)';
        ctx.lineWidth = 1;
        ctx.stroke();
    }

    // Bullseye center dot
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.1, 0, Math.PI * 2);
    ctx.fillStyle = target.golden ? '#fff' : '#ffcc00';
    ctx.fill();

    // Shine effect
    ctx.beginPath();
    ctx.arc(-s * 0.15, -s * 0.15, s * 0.3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();

    // Wings/flags on target (decorative)
    ctx.fillStyle = target.golden ? 'rgba(255,215,0,0.5)' : 'rgba(233,69,96,0.4)';
    ctx.beginPath();
    ctx.moveTo(-s, -3);
    ctx.lineTo(-s - 15, -10);
    ctx.lineTo(-s - 12, 0);
    ctx.lineTo(-s - 15, 10);
    ctx.lineTo(-s, 3);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
}

// ============================================================
// ARROW
// ============================================================
function shootArrow() {
    const ax = 100;
    const ay = canvas.height * 0.75 - 15 + archerBreathOffset;
    const angle = Math.atan2(mouseY - ay, mouseX - ax);
    const power = 12 + bowDrawAmount * 0.5;

    arrows.push({
        x: ax + Math.cos(angle) * 40,
        y: ay + Math.sin(angle) * 40,
        vx: Math.cos(angle) * power,
        vy: Math.sin(angle) * power,
        angle: angle,
        trail: [],
        alive: true,
        life: 120
    });

    totalShots++;
    playSound('shoot');
}

function drawArrow(arrow) {
    ctx.save();

    // Trail
    if (arrow.trail.length > 1) {
        for (let i = 1; i < arrow.trail.length; i++) {
            const alpha = i / arrow.trail.length * 0.4;
            ctx.strokeStyle = `rgba(255,200,100,${alpha})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(arrow.trail[i - 1].x, arrow.trail[i - 1].y);
            ctx.lineTo(arrow.trail[i].x, arrow.trail[i].y);
            ctx.stroke();
        }
    }

    ctx.translate(arrow.x, arrow.y);
    ctx.rotate(arrow.angle);

    // Arrow shaft
    ctx.strokeStyle = '#8B7355';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-20, 0);
    ctx.lineTo(15, 0);
    ctx.stroke();

    // Arrowhead
    ctx.fillStyle = '#c0c0c0';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(12, -3);
    ctx.lineTo(12, 3);
    ctx.closePath();
    ctx.fill();

    // Fletching
    ctx.fillStyle = '#cc3333';
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.lineTo(-22, -4);
    ctx.lineTo(-15, 0);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.lineTo(-22, 4);
    ctx.lineTo(-15, 0);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
}

// ============================================================
// PARTICLES
// ============================================================
function spawnParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 4 + 1;
        particles.push({
            x, y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 1,
            size: Math.random() * 4 + 1,
            color: color,
            life: 1,
            decay: Math.random() * 0.03 + 0.015
        });
    }
}

function spawnFloatingText(x, y, text, color) {
    floatingTexts.push({ x, y, text, color, life: 1, vy: -1.5 });
}

// ============================================================
// COLLISION DETECTION
// ============================================================
function checkCollisions() {
    arrows.forEach(arrow => {
        if (!arrow.alive) return;
        targets.forEach(target => {
            if (target.hit) return;
            const dx = arrow.x - target.x;
            const dy = arrow.y - target.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist < target.size) {
                target.hit = true;
                arrow.alive = false;
                totalHits++;
                combo++;
                if (combo > maxCombo) maxCombo = combo;

                // Calculate points based on accuracy
                const accuracy = 1 - dist / target.size;
                let points;
                let hitText;

                if (accuracy > 0.85) {
                    points = target.golden ? 100 : 50;
                    hitText = 'BULLSEYE!';
                    playSound('bullseye');
                    spawnParticles(target.x, target.y, '#ffdd00', 25);
                    spawnParticles(target.x, target.y, '#ff6600', 15);
                } else if (accuracy > 0.5) {
                    points = target.golden ? 50 : 25;
                    hitText = 'Gut!';
                    playSound('hit');
                    spawnParticles(target.x, target.y, '#e94560', 15);
                } else {
                    points = target.golden ? 25 : 10;
                    hitText = 'Treffer';
                    playSound('hit');
                    spawnParticles(target.x, target.y, '#e94560', 8);
                }

                // Combo bonus
                if (combo >= 3) {
                    const comboBonus = Math.floor(combo * 5);
                    points += comboBonus;
                    hitText += ` x${combo}`;
                    const comboPopup = document.getElementById('comboPopup');
                    comboPopup.textContent = `COMBO x${combo}! +${comboBonus}`;
                    comboPopup.classList.add('active');
                    setTimeout(() => comboPopup.classList.remove('active'), 800);
                }

                score += points;
                spawnFloatingText(target.x, target.y - target.size, `+${points}`, target.golden ? '#FFD700' : '#fff');
                if (hitText.includes('BULLSEYE')) {
                    spawnFloatingText(target.x, target.y - target.size - 25, hitText, '#ffdd00');
                }

                document.getElementById('scoreDisplay').textContent = score;
                document.getElementById('comboDisplay').textContent = totalHits;
            }
        });
    });
}

// ============================================================
// UPDATE
// ============================================================
function update(time) {
    if (!gameRunning) return;

    // Bow draw
    if (isMouseDown) {
        bowDrawAmount = Math.min(bowDrawAmount + 0.5, 15);
    }

    // Difficulty scaling
    difficulty = 1 + (60 - timeLeft) / 20;
    targetSpawnInterval = Math.max(800, 1800 - difficulty * 150);

    // Spawn targets
    if (time - lastTargetSpawn > targetSpawnInterval) {
        createTarget();
        lastTargetSpawn = time;
    }

    // Update targets
    targets.forEach(target => {
        if (!target.hit) {
            target.x += target.speed;
            target.y = target.baseY + Math.sin(time * target.waveFreq + target.waveOffset) * target.waveAmp;
            if (target.spinning) target.rotation += target.spinSpeed;
        } else {
            target.opacity -= 0.04;
            target.y += 2;
        }
    });

    // Remove off-screen / dead targets
    const beforeFilter = targets.length;
    targets = targets.filter(t => {
        if (t.hit) return t.opacity > 0;
        const offScreen = (t.speed > 0 && t.x > canvas.width + t.size * 2) ||
                          (t.speed < 0 && t.x < -t.size * 2);
        if (offScreen && !t.hit) {
            // Missed target - reset combo
            combo = 0;
        }
        return !offScreen;
    });

    // Update arrows
    arrows.forEach(arrow => {
        if (!arrow.alive) return;
        arrow.trail.push({ x: arrow.x, y: arrow.y });
        if (arrow.trail.length > 10) arrow.trail.shift();
        arrow.x += arrow.vx;
        arrow.y += arrow.vy;
        arrow.vy += 0.08; // gravity
        arrow.angle = Math.atan2(arrow.vy, arrow.vx);
        arrow.life--;
        if (arrow.x > canvas.width + 50 || arrow.x < -50 || arrow.y > canvas.height + 50 || arrow.life <= 0) {
            arrow.alive = false;
        }
    });
    arrows = arrows.filter(a => a.alive || a.trail.length > 0);

    // Update particles
    particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.05;
        p.life -= p.decay;
    });
    particles = particles.filter(p => p.life > 0);

    // Update floating texts
    floatingTexts.forEach(ft => {
        ft.y += ft.vy;
        ft.life -= 0.02;
    });
    floatingTexts = floatingTexts.filter(ft => ft.life > 0);

    checkCollisions();
}

// ============================================================
// RENDER
// ============================================================
function render(time) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    drawBackground(time);

    // Draw targets
    targets.forEach(t => drawTarget(t));

    // Draw arrows
    arrows.forEach(a => drawArrow(a));

    // Draw archer
    drawArcher(time);

    // Draw particles
    particles.forEach(p => {
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
    });

    // Draw floating texts
    floatingTexts.forEach(ft => {
        ctx.globalAlpha = ft.life;
        ctx.fillStyle = ft.color;
        ctx.font = 'bold 22px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        ctx.lineWidth = 3;
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.globalAlpha = 1;
    });

    // Crosshair
    if (gameRunning) {
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.lineWidth = 1.5;
        const ch = 12;
        ctx.beginPath();
        ctx.moveTo(mouseX - ch, mouseY);
        ctx.lineTo(mouseX - 4, mouseY);
        ctx.moveTo(mouseX + 4, mouseY);
        ctx.lineTo(mouseX + ch, mouseY);
        ctx.moveTo(mouseX, mouseY - ch);
        ctx.lineTo(mouseX, mouseY - 4);
        ctx.moveTo(mouseX, mouseY + 4);
        ctx.lineTo(mouseX, mouseY + ch);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(mouseX, mouseY, 3, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(233,69,96,0.8)';
        ctx.stroke();
    }
}

// ============================================================
// GAME LOOP
// ============================================================
let timerInterval;

function gameLoop(time) {
    update(time);
    render(time);
    requestAnimationFrame(gameLoop);
}

function startGame() {
    initAudio();
    score = 0;
    timeLeft = 60;
    combo = 0;
    maxCombo = 0;
    totalShots = 0;
    totalHits = 0;
    arrows = [];
    targets = [];
    particles = [];
    floatingTexts = [];
    difficulty = 1;
    bowDrawAmount = 0;
    isMouseDown = false;
    gameRunning = true;

    document.getElementById('scoreDisplay').textContent = '0';
    document.getElementById('comboDisplay').textContent = '0';
    document.getElementById('timeDisplay').textContent = '60';
    document.getElementById('startScreen').style.display = 'none';
    document.getElementById('gameOverScreen').style.display = 'none';

    initBackground();

    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        if (!gameRunning) return;
        timeLeft--;
        document.getElementById('timeDisplay').textContent = timeLeft;
        if (timeLeft <= 0) {
            endGame();
        }
    }, 1000);
}

function endGame() {
    gameRunning = false;
    clearInterval(timerInterval);
    const accuracy = totalShots > 0 ? Math.round(totalHits / totalShots * 100) : 0;
    document.getElementById('finalScore').textContent = score;
    document.getElementById('statsLine').textContent =
        `${totalHits}/${totalShots} Treffer (${accuracy}%) | Max Combo: ${maxCombo}`;
    document.getElementById('gameOverScreen').style.display = 'flex';
}

// ============================================================
// INPUT
// ============================================================
canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = e.clientX - rect.left;
    mouseY = e.clientY - rect.top;
});

canvas.addEventListener('mousedown', (e) => {
    if (!gameRunning) return;
    isMouseDown = true;
    bowDrawAmount = 0;
});

canvas.addEventListener('mouseup', (e) => {
    if (!gameRunning) return;
    if (isMouseDown) {
        shootArrow();
        isMouseDown = false;
        bowDrawAmount = 0;
    }
});

canvas.addEventListener('mouseleave', () => {
    if (isMouseDown) {
        isMouseDown = false;
        bowDrawAmount = 0;
    }
});

// Touch support
canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (!gameRunning) return;
    const rect = canvas.getBoundingClientRect();
    const touch = e.touches[0];
    mouseX = touch.clientX - rect.left;
    mouseY = touch.clientY - rect.top;
    isMouseDown = true;
    bowDrawAmount = 0;
});

canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const touch = e.touches[0];
    mouseX = touch.clientX - rect.left;
    mouseY = touch.clientY - rect.top;
});

canvas.addEventListener('touchend', (e) => {
    e.preventDefault();
    if (!gameRunning) return;
    if (isMouseDown) {
        shootArrow();
        isMouseDown = false;
        bowDrawAmount = 0;
    }
});

// ============================================================
// UI BUTTONS
// ============================================================
document.getElementById('startBtn').addEventListener('click', startGame);
document.getElementById('restartBtn').addEventListener('click', startGame);

// ============================================================
// INIT
// ============================================================
initBackground();
requestAnimationFrame(gameLoop);
