const canvas = document.getElementById('jogo');
const ctx = canvas.getContext('2d');

// --- 1. CONFIGURAÇÕES E ASSETS ---
const assets = {
    fundo: 'assets/images/fundo.jpg',
    chao: 'assets/images/chao.jpg',
    dino1: 'assets/images/dino1.png',
    dino2: 'assets/images/dino2.png',
    dinoMorto: 'assets/images/dino_morto.png',
    dinoArma1: 'assets/images/dino_arma1.png',
    dinoArma2: 'assets/images/dino_arma2.png',
    cactusP: 'assets/images/cactus_p.png',
    cactusG: 'assets/images/cactus_g.png',
    cactusL: 'assets/images/cactus_l.png',
    boss: 'assets/images/boss_spritesheet.png',
    fireball: 'assets/images/fireball.png',
    bullet: 'assets/images/bullet.png'
};

const images = {};
let loadedCount = 0;
const totalAssets = Object.keys(assets).length;

// Carregar todas as imagens antes de iniciar
for (let key in assets) {
    images[key] = new Image();
    images[key].src = assets[key];
    images[key].onload = () => {
        loadedCount++;
        if (loadedCount === totalAssets) loop(); 
    };
}

// --- 2. ESTADO DO JOGO ---
let score = 0;
let gameSpeed = 6;
let chaoX = 0;
let fundoX = 0;
let cactosPassados = 0;
let bossAtivo = false;
let bossVida = 100;
const bossVidaMax = 100;

let fireballs = [];
let balasDino = [];
let fireballTimer = 0;
const keys = {};

// --- 3. OBJETOS ---
const dino = {
    x: 50, y: 140, w: 40, h: 40,
    hOriginal: 40, hAbaixado: 25,
    yOriginal: 140,
    dy: 0, vx: 5,
    jumpForce: 12, gravity: 0.6, grounded: false,
    vivo: true, temArma: false,
    frame: 0, animTimer: 0
};

const cactus = { x: 800, y: 140, w: 20, h: 40, img: null }; // img será definida no update

const boss = {
    x: 650, y: 50, w: 130, h: 140, dy: 2,
    spriteW: 89, spriteH: 96, frameX: 0, frameY: 0,
    animState: 'aparecendo', animTimer: 0, animSpeed: 8
};

// --- 4. CONTROLES ---
window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (e.code === 'KeyK' && dino.temArma && dino.vivo) {
        balasDino.push({ x: dino.x + dino.w, y: dino.y + 15, w: 15, h: 5, speed: 10 });
    }
});
window.addEventListener('keyup', e => keys[e.code] = false);

// --- 5. LÓGICA ---
function checkColisao(r1, r2) {
    return r1.x < r2.x + r2.w && r1.x + r1.w > r2.x && r1.y < r2.y + r2.h && r1.y + r1.h > r2.y;
}

function update() {
    if (!dino.vivo) return;

    // Cenário Infinito
    fundoX -= 2;
    if (fundoX <= -800) fundoX = 0;
    chaoX -= gameSpeed;
    if (chaoX <= -800) chaoX = 0;

    // Movimentação Dino
    if (keys['KeyS'] || keys['ArrowDown']) {
        dino.h = dino.hAbaixado;
        if (dino.grounded) dino.y = dino.yOriginal + (dino.hOriginal - dino.hAbaixado);
    } else {
        dino.h = dino.hOriginal;
    }

    if ((keys['KeyW'] || keys['Space'] || keys['ArrowUp']) && dino.grounded && dino.h === dino.hOriginal) {
        dino.dy = -dino.jumpForce;
        dino.grounded = false;
    }

    if (keys['KeyD'] || keys['ArrowRight']) dino.x += dino.vx;
    if (keys['KeyA'] || keys['ArrowLeft']) dino.x -= dino.vx;
    dino.x -= (gameSpeed - 4);

    // Física
    dino.dy += dino.gravity;
    dino.y += dino.dy;
    let groundLevel = (dino.h === dino.hAbaixado) ? 140 + 15 : 140;
    if (dino.y > groundLevel) {
        dino.y = groundLevel;
        dino.dy = 0;
        dino.grounded = true;
    }

    if (dino.x < 0 || dino.x + dino.w > 800) dino.vivo = false;

    // Animação Dino
    dino.animTimer++;
    if (dino.animTimer > 10) {
        dino.frame = dino.frame === 0 ? 1 : 0;
        dino.animTimer = 0;
    }

    // Cactos
    cactus.x -= gameSpeed;
    if (cactus.x < -cactus.w) {
        cactus.x = 800;
        score++;
        cactosPassados++;
        if (cactosPassados >= 2) { bossAtivo = true; dino.temArma = true; }
        
        // Sorteio de novo cacto
        let r = Math.random();
        if (r < 0.33) { cactus.w = 20; cactus.h = 40; cactus.y = 140; cactus.img = images.cactusP; }
        else if (r < 0.66) { cactus.w = 20; cactus.h = 60; cactus.y = 120; cactus.img = images.cactusG; }
        else { cactus.w = 50; cactus.h = 40; cactus.y = 140; cactus.img = images.cactusL; }
    } else if (!cactus.img) {
        cactus.img = images.cactusP; // Inicializador
    }

    if (checkColisao(dino, cactus)) dino.vivo = false;

    // Lógica do Boss
    if (bossAtivo) {
        boss.y += boss.dy;
        if (boss.y < 20 || boss.y > 80) boss.dy *= -1;

        boss.animTimer++;
        if (boss.animTimer >= boss.animSpeed) {
            boss.animTimer = 0;
            boss.frameX++;
            if (boss.frameX > 2) { 
                boss.frameX = 0; 
                if (boss.animState === 'aparecendo') {
                    boss.frameY++;
                    if (boss.frameY > 2) { boss.animState = 'luta'; boss.frameY = 2; }
                }
            }
        }

        // Ataques Boss
        fireballTimer++;
        if (fireballTimer > 60) {
            fireballs.push({ x: boss.x, y: 70 + Math.random() * 80, w: 30, h: 20, speed: gameSpeed + 2 });
            fireballTimer = 0;
        }

        // Colisões Balas -> Boss
        balasDino = balasDino.filter(b => {
            b.x += b.speed;
            if (checkColisao(b, boss)) {
                bossVida -= 5;
                return false;
            }
            return b.x < 800;
        });

        if (bossVida <= 0) {
            alert("VOCÊ VENCEU!");
            location.reload();
        }
    }

    // Fireballs
    fireballs = fireballs.filter(f => {
        f.x -= f.speed;
        if (checkColisao(dino, f)) dino.vivo = false;
        return f.x > -50;
    });
}

// --- 6. RENDERIZAÇÃO ---
function draw() {
    ctx.clearRect(0, 0, 800, 200);

    // Desenha Fundo (Duplo para loop)
    ctx.drawImage(images.fundo, fundoX, 0, 800, 200);
    ctx.drawImage(images.fundo, fundoX + 800, 0, 800, 200);

    // Desenha Chão (Duplo para loop)
    ctx.drawImage(images.chao, chaoX, 175, 800, 25);
    ctx.drawImage(images.chao, chaoX + 800, 175, 800, 25);

    // Dino
    let imgD;
    if (!dino.vivo) imgD = images.dinoMorto;
    else if (dino.temArma) imgD = dino.frame === 0 ? images.dinoArma1 : images.dinoArma2;
    else imgD = dino.frame === 0 ? images.dino1 : images.dino2;
    ctx.drawImage(imgD, dino.x, dino.y, dino.w, dino.h);

    // Obstáculo
    if (cactus.img) ctx.drawImage(cactus.img, cactus.x, cactus.y, cactus.w, cactus.h);

    // Boss
    if (bossAtivo) {
        ctx.drawImage(images.boss, boss.frameX * boss.spriteW, boss.frameY * boss.spriteH, boss.spriteW, boss.spriteH, boss.x, boss.y, boss.w, boss.h);
        
        // Barra de Vida
        ctx.fillStyle = "red";
        ctx.fillRect(640, 10, (bossVida/bossVidaMax)*150, 10);
        ctx.strokeStyle = "white";
        ctx.strokeRect(640, 10, 150, 10);
    }

    // Projéteis
    balasDino.forEach(b => ctx.drawImage(images.bullet, b.x, b.y, b.w, b.h));
    fireballs.forEach(f => ctx.drawImage(images.fireball, f.x, f.y, f.w, f.h));

    // UI
    //ctx.fillStyle = "white";
    //ctx.font = "bold 20px Arial";
    //ctx.fillText(`Pontos: ${score}`, 680, 40);
}

function loop() {
    update();
    draw();
    if (dino.vivo) {
        requestAnimationFrame(loop);
    } else {
        setTimeout(() => {
            alert("Game Over! Score: " + score);
            location.reload();
        }, 100);
    }
}