// Variables globales del juego
let model = null;
let video = null;
let canvas = null;
let ctx = null;
let isModelLoaded = false;
let isVideoReady = false;

// Variables del carro
let carPosition = 50;
let carSpeed = 0;
let maxSpeed = 15;
let acceleration = 1;
let deceleration = 2;
let distance = 0;
let isMoving = false;
let isJumping = false;
let gameRunning = true;

// Variables de obstáculos
let obstacles = [];
let obstacleSpawnTimer = 0;
let obstacleSpawnInterval = 2000; // 2 segundos
let obstacleSpeed = 3;

// Variables de juego
let score = 0;
let obstaclesPassed = 0;
let gameStartTime = Date.now();

// Variables de detección
let eyeState = 'unknown';
let lastPrediction = null;
let predictionCount = 0;
let lastEyeState = 'unknown';
let jumpCooldown = 0;

// Elementos DOM
const carElement = document.getElementById('car');
const eyeStatusElement = document.getElementById('eye-status');
const speedElement = document.getElementById('speed');
const distanceElement = document.getElementById('distance');
const scoreElement = document.getElementById('score');
const obstaclesCountElement = document.getElementById('obstacles-count');
const gameOverElement = document.getElementById('game-over');
const finalScoreElement = document.getElementById('final-score');
const finalDistanceElement = document.getElementById('final-distance');
const obstaclesContainer = document.getElementById('obstacles-container');

// Inicialización
document.addEventListener('DOMContentLoaded', async () => {
    await initializeCamera();
    await loadModel();
    startGameLoop();
});

// Inicializar cámara
async function initializeCamera() {
    try {
        video = document.getElementById('video');
        canvas = document.getElementById('canvas');
        ctx = canvas.getContext('2d');

        const stream = await navigator.mediaDevices.getUserMedia({
            video: {
                width: 640,
                height: 480,
                facingMode: 'user'
            }
        });

        video.srcObject = stream;
        
        video.addEventListener('loadeddata', () => {
            isVideoReady = true;
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            console.log('Cámara inicializada correctamente');
        });

    } catch (error) {
        console.error('Error al acceder a la cámara:', error);
        alert('No se pudo acceder a la cámara. Por favor, permite el acceso a la cámara.');
    }
}

// Cargar modelo de Teachable Machine
async function loadModel() {
    try {
        // URL del modelo de Teachable Machine
        const modelUrl = 'https://teachablemachine.withgoogle.com/models/Pnyk-Jxs7/';
        
        // Cargar el modelo
        model = await tf.loadLayersModel(modelUrl + 'model.json');
        isModelLoaded = true;
        console.log('Modelo cargado correctamente');
        
        // Actualizar estado
        eyeStatusElement.textContent = 'Modelo cargado - Detectando...';
        
    } catch (error) {
        console.error('Error al cargar el modelo:', error);
        
        // Fallback: usar detección simple basada en brillo
        console.log('Usando detección de brillo como fallback');
        eyeStatusElement.textContent = 'Usando detección alternativa';
        isModelLoaded = true;
    }
}

// Detectar estado de los ojos
async function detectEyeState() {
    if (!isVideoReady || !video.videoWidth) return;

    try {
        // Dibujar frame actual en canvas
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        if (model) {
            // Usar modelo de Teachable Machine
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const tensor = tf.browser.fromPixels(imageData)
                .resizeNearestNeighbor([224, 224])
                .expandDims(0)
                .div(255.0);

            const predictions = await model.predict(tensor).data();
            
            // Interpretar predicciones (ajustar según tu modelo)
            // Asumiendo que el modelo tiene 2 clases: "ojos_abiertos" y "ojos_cerrados"
            const eyesOpen = predictions[0];
            const eyesClosed = predictions[1];
            
            if (eyesOpen > eyesClosed) {
                eyeState = 'open';
            } else {
                eyeState = 'closed';
            }
            
            tensor.dispose();
        } else {
            // Fallback: detección simple basada en brillo
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const data = imageData.data;
            let brightness = 0;
            
            for (let i = 0; i < data.length; i += 4) {
                brightness += (data[i] + data[i + 1] + data[i + 2]) / 3;
            }
            
            brightness /= (data.length / 4);
            
            // Lógica simple: si el brillo es bajo, asumir ojos cerrados
            eyeState = brightness > 100 ? 'open' : 'closed';
        }
        
    } catch (error) {
        console.error('Error en detección:', error);
        eyeState = 'unknown';
    }
}

// Actualizar estado del carro
function updateCar() {
    if (!gameRunning) return;
    
    // Lógica de salto basada en el estado de los ojos
    if (eyeState === 'open' && lastEyeState === 'closed' && jumpCooldown <= 0) {
        jump();
    }
    
    // El carro siempre se mueve hacia la derecha
    carSpeed = maxSpeed;
    isMoving = true;
    carPosition += carSpeed;
    distance += carSpeed * 0.1;
    
    // Actualizar posición del carro
    carElement.style.left = carPosition + 'px';
    
    // Actualizar clases CSS
    carElement.classList.add('moving');
    
    // Cooldown del salto
    if (jumpCooldown > 0) {
        jumpCooldown -= 16; // ~60fps
    }
    
    // Actualizar último estado de ojos
    lastEyeState = eyeState;
    
    // Añadir efecto de velocidad
    if (!document.querySelector('.speed-effect')) {
        const speedEffect = document.createElement('div');
        speedEffect.className = 'speed-effect';
        document.querySelector('.road').appendChild(speedEffect);
    }
}

// Función de salto
function jump() {
    if (isJumping || jumpCooldown > 0) return;
    
    isJumping = true;
    jumpCooldown = 1000; // 1 segundo de cooldown
    
    carElement.classList.add('jumping');
    
    // Remover clase de salto después de la animación
    setTimeout(() => {
        carElement.classList.remove('jumping');
        isJumping = false;
    }, 600);
    
    // Efectos de partículas
    createJumpParticles();
}

// Crear partículas de salto
function createJumpParticles() {
    for (let i = 0; i < 8; i++) {
        setTimeout(() => {
            const particle = document.createElement('div');
            particle.className = 'particle';
            particle.style.left = (carPosition + 30) + 'px';
            particle.style.bottom = '60px';
            particle.style.background = `hsl(${Math.random() * 60 + 30}, 70%, 60%)`;
            
            document.querySelector('.road').appendChild(particle);
            
            setTimeout(() => {
                particle.remove();
            }, 1000);
        }, i * 50);
    }
}

// Actualizar interfaz
function updateUI() {
    if (!gameRunning) return;
    
    // Actualizar estado de ojos
    const statusText = {
        'open': isJumping ? '🦘 Saltando!' : '👁️ Ojos Abiertos',
        'closed': '😴 Ojos Cerrados',
        'unknown': '❓ Detectando...'
    };
    
    eyeStatusElement.textContent = statusText[eyeState] || '❓ Detectando...';
    
    // Actualizar velocidad
    speedElement.textContent = Math.round(carSpeed * 10) + ' km/h';
    
    // Actualizar distancia
    distanceElement.textContent = Math.round(distance) + ' m';
    
    // Actualizar puntuación
    scoreElement.textContent = score;
    
    // Actualizar contador de obstáculos
    obstaclesCountElement.textContent = obstaclesPassed;
    
    // Cambiar color según estado
    if (eyeState === 'open') {
        eyeStatusElement.style.color = '#2ecc71';
    } else if (eyeState === 'closed') {
        eyeStatusElement.style.color = '#e74c3c';
    } else {
        eyeStatusElement.style.color = '#f39c12';
    }
}

// Crear obstáculo
function createObstacle() {
    if (!gameRunning) return;
    
    const obstacle = document.createElement('div');
    obstacle.className = 'obstacle';
    
    // Hacer algunos obstáculos más altos
    if (Math.random() < 0.3) {
        obstacle.classList.add('tall');
    }
    
    obstacle.style.right = '-50px';
    obstacle.style.bottom = '60px';
    
    obstaclesContainer.appendChild(obstacle);
    
    obstacles.push({
        element: obstacle,
        x: window.innerWidth + 50,
        width: 40,
        height: obstacle.classList.contains('tall') ? 80 : 60
    });
    
    // Remover obstáculo después de la animación
    setTimeout(() => {
        if (obstacle.parentNode) {
            obstacle.remove();
        }
    }, 3000);
}

// Actualizar obstáculos
function updateObstacles() {
    if (!gameRunning) return;
    
    // Crear nuevos obstáculos
    obstacleSpawnTimer += 16;
    if (obstacleSpawnTimer >= obstacleSpawnInterval) {
        createObstacle();
        obstacleSpawnTimer = 0;
        
        // Aumentar dificultad
        if (obstacleSpawnInterval > 800) {
            obstacleSpawnInterval -= 10;
        }
    }
    
    // Mover obstáculos existentes
    obstacles = obstacles.filter(obstacle => {
        obstacle.x -= obstacleSpeed;
        
        // Verificar si el obstáculo pasó al carro
        if (obstacle.x < carPosition - 50 && obstacle.x > carPosition - 100) {
            obstaclesPassed++;
            score += 10;
        }
        
        return obstacle.x > -100;
    });
}

// Detectar colisiones
function checkCollisions() {
    if (!gameRunning || isJumping) return;
    
    const carRect = {
        x: carPosition,
        y: 60,
        width: 60,
        height: 60
    };
    
    for (let obstacle of obstacles) {
        const obstacleRect = {
            x: obstacle.x,
            y: 60,
            width: obstacle.width,
            height: obstacle.height
        };
        
        if (carRect.x < obstacleRect.x + obstacleRect.width &&
            carRect.x + carRect.width > obstacleRect.x &&
            carRect.y < obstacleRect.y + obstacleRect.height &&
            carRect.y + carRect.height > obstacleRect.y) {
            
            // Colisión detectada
            crash();
            break;
        }
    }
}

// Función de choque
function crash() {
    gameRunning = false;
    
    // Efectos visuales
    carElement.classList.add('crashed');
    
    // Crear partículas de explosión
    for (let i = 0; i < 20; i++) {
        setTimeout(() => {
            const particle = document.createElement('div');
            particle.className = 'particle';
            particle.style.left = (carPosition + 30) + 'px';
            particle.style.bottom = '90px';
            particle.style.background = `hsl(${Math.random() * 60 + 300}, 70%, 60%)`;
            
            document.querySelector('.road').appendChild(particle);
            
            setTimeout(() => {
                particle.remove();
            }, 1000);
        }, i * 30);
    }
    
    // Mostrar game over
    setTimeout(() => {
        showGameOver();
    }, 1000);
}

// Mostrar pantalla de game over
function showGameOver() {
    finalScoreElement.textContent = score;
    finalDistanceElement.textContent = Math.round(distance);
    gameOverElement.style.display = 'flex';
}

// Bucle principal del juego
function gameLoop() {
    if (isModelLoaded && isVideoReady && gameRunning) {
        detectEyeState();
        updateCar();
        updateObstacles();
        checkCollisions();
        updateUI();
    }
    
    requestAnimationFrame(gameLoop);
}

// Iniciar bucle del juego
function startGameLoop() {
    console.log('Iniciando bucle del juego');
    gameLoop();
}

// Función para reiniciar el juego
function resetGame() {
    // Resetear variables del juego
    carPosition = 50;
    carSpeed = 0;
    distance = 0;
    isMoving = false;
    isJumping = false;
    gameRunning = true;
    
    // Resetear variables de obstáculos
    obstacles = [];
    obstacleSpawnTimer = 0;
    obstacleSpawnInterval = 2000;
    
    // Resetear puntuación
    score = 0;
    obstaclesPassed = 0;
    gameStartTime = Date.now();
    
    // Resetear estado de ojos
    lastEyeState = 'unknown';
    jumpCooldown = 0;
    
    // Limpiar elementos del DOM
    carElement.style.left = carPosition + 'px';
    carElement.classList.remove('moving', 'stopped', 'jumping', 'crashed');
    
    // Limpiar obstáculos
    obstaclesContainer.innerHTML = '';
    
    // Limpiar efectos
    const speedEffect = document.querySelector('.speed-effect');
    if (speedEffect) {
        speedEffect.remove();
    }
    
    // Ocultar game over
    gameOverElement.style.display = 'none';
    
    console.log('Juego reiniciado');
}

// Event listeners
document.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') {
        resetGame();
    }
});

// Manejo de errores
window.addEventListener('error', (e) => {
    console.error('Error en el juego:', e.error);
});

// Función de utilidad para debug
function debugInfo() {
    console.log('Estado del juego:');
    console.log('- Modelo cargado:', isModelLoaded);
    console.log('- Video listo:', isVideoReady);
    console.log('- Estado de ojos:', eyeState);
    console.log('- Velocidad del carro:', carSpeed);
    console.log('- Posición del carro:', carPosition);
}

// Exponer funciones para debug
window.debugInfo = debugInfo;
window.resetGame = resetGame;
