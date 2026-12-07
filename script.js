
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

// ---------------- UI ----------------
const v0Slider = document.getElementById("v0");
const angleSlider = document.getElementById("angle");
const gSlider = document.getElementById("gSlider");
const massSlider = document.getElementById("massSlider");
const dragSlider = document.getElementById("dragSlider");

const v0Label = document.getElementById("v0Label");
const angleLabel = document.getElementById("angleLabel");
const gLabel = document.getElementById("gLabel");
const massLabel = document.getElementById("massLabel");
const dragLabel = document.getElementById("dragLabel");

const startBtn = document.getElementById("startBtn");
const pauseBtn = document.getElementById("pauseBtn");
const resetBtn = document.getElementById("resetBtn");

const timeEl = document.getElementById("time");
const heightEl = document.getElementById("height");
const rangeEl = document.getElementById("range");

const xPosEl = document.getElementById("xPos");
const yPosEl = document.getElementById("yPos");

// ---------------- ENERGY UI ----------------
const keValue = document.getElementById("keValue");
const peValue = document.getElementById("peValue");
const teValue = document.getElementById("teValue");

const keBar = document.getElementById("keBar");
const peBar = document.getElementById("peBar");
const teBar = document.getElementById("teBar");

// ---------------- INSTRUCTIONS TOGGLE ----------------
const instructions = document.getElementById("instructions");
const instructionsHeader = document.getElementById("instructionsHeader");

instructions.classList.add("collapsed");

instructionsHeader.onclick = () => {
    instructions.classList.toggle("collapsed");
};

// ---------------- PHYSICS ----------------
let v0 = 80;
let angle = 45;
let g = 9.8;
let h = 0;
let mass = 1.0;

// Air resistance parameters
let Cd = 0.0;             // Drag coefficient
const rho = 1.225;        // Air density (kg/m^3)
const area = 0.01;        // Cross-sectional area (m^2)
let flightTime = 0;

let t = 0;
let running = false;
let points = [];

let maxHeight = 0;
let finalRange = 0;

let vx;
let vy;
let theta;

// Current velocity components
let currentVx;
let currentVy;

let maxX = 0;
let maxY = 0;
let scale = 1;

let timeScale = 0.4;

// Numerical integration time step
const dt = 0.05 * timeScale;

let initialTotalEnergy = 1;

let animationId = null;

// ---------------- SETUP PHYSICS ----------------
function setupPhysics() {
    theta = angle * Math.PI / 180;

    vx = v0 * Math.cos(theta);
    vy = v0 * Math.sin(theta);

    currentVx = vx;
    currentVy = vy;

    initialTotalEnergy =
        0.5 * mass * (vx * vx + vy * vy) +
        mass * g * h;
        // Exact flight time for zero-drag projectile motion
        flightTime =
            (vy + Math.sqrt(vy * vy + 2 * g * h)) / g;
}

// ---------------- RESET ----------------
function reset() {
    if (animationId !== null) {
        cancelAnimationFrame(animationId);
        animationId = null;
    }

    t = 0;
    points = [];
    running = false;

    maxHeight = h;
    finalRange = 0;

    maxX = 0;
    maxY = h;

    setupPhysics();

    scale = 1;

    points.push({ x: 0, y: h });

    updateEnergy(0, h);
    draw();
    updateUI(0, h);
}

// ---------------- LOOP ----------------

function step() {
    if (!running) return;

    // Time step
    let dt = 0.05 * timeScale;

    let x;
    let y;

    // ==================================================
    // CASE 1: NO AIR RESISTANCE
    // Use exact analytical equations
    // ==================================================

    if (Cd === 0) {

        let nextT = t + dt;

        // Check whether the projectile reaches the ground
        if (nextT >= flightTime) {
            t = flightTime;

            x = vx * t;
            y = 0;

            currentVx = vx;
            currentVy = vy - g * t;

            running = false;

            finalRange = x;

            // Exact maximum height
            maxHeight = h + (vy * vy) / (2 * g);

            maxX = Math.max(maxX, x);
            maxY = Math.max(maxY, maxHeight);

            points.push({ x, y });

        } else {
            t = nextT;

            // Analytical position equations
            x = vx * t;
            y = h + vy * t - 0.5 * g * t * t;

            // Analytical velocity equations
            currentVx = vx;
            currentVy = vy - g * t;

            maxX = Math.max(maxX, x);
            maxY = Math.max(maxY, y);

            maxHeight = Math.max(maxHeight, y);

            points.push({ x, y });
        }

    }

    // ==================================================
    // CASE 2: AIR RESISTANCE PRESENT
    // Use Euler-Cromer numerical integration
    // ==================================================

    else {

        let previousT = t;
        let previousX = points[points.length - 1].x;
        let previousY = points[points.length - 1].y;

        let previousVx = currentVx;
        let previousVy = currentVy;

        // Calculate instantaneous speed
        let speed = Math.sqrt(
            currentVx * currentVx +
            currentVy * currentVy
        );

        // Drag acceleration coefficient
        let dragFactor =
            (0.5 * rho * Cd * area) / mass;

        // Acceleration from drag and gravity
        let ax = -dragFactor * speed * currentVx;

        let ay = -g - dragFactor * speed * currentVy;

        // Euler-Cromer: update velocity first
        currentVx += ax * dt;
        currentVy += ay * dt;

        // Then update position
        x = previousX + currentVx * dt;
        y = previousY + currentVy * dt;

        t += dt;

        // Check whether projectile hits the ground
        if (y <= 0 && t > 0) {

            // Estimate fraction of time step before landing
            let fraction =
                previousY / (previousY - y);

            fraction = Math.max(0, Math.min(1, fraction));

            // Interpolate landing time and position
            t = previousT + fraction * dt;

            x = previousX + fraction * (x - previousX);

            currentVx =
                previousVx + fraction * (currentVx - previousVx);

            currentVy =
                previousVy + fraction * (currentVy - previousVy);

            y = 0;

            running = false;

            finalRange = x;

            maxX = Math.max(maxX, x);

            points.push({ x, y });

        } else {

            maxX = Math.max(maxX, x);
            maxY = Math.max(maxY, y);

            maxHeight = Math.max(maxHeight, y);

            points.push({ x, y });
        }
    }

    // ==================================================
    // UPDATE CANVAS SCALE
    // ==================================================

    let worldWidth = Math.max(maxX, 1);
    let worldHeight = Math.max(maxY, 1);

    let scaleX = canvas.width / (worldWidth * 1.2);
    let scaleY = canvas.height / (worldHeight * 1.2);

    scale = Math.min(scaleX, scaleY);

    // ==================================================
    // UPDATE UI
    // ==================================================

    updateEnergy(x, y);
    updateUI(x, y);
    draw();

    if (running) {
        animationId = requestAnimationFrame(step);
    }
}


    // ---------------- UPDATE MAXIMUMS ----------------
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
    maxHeight = Math.max(maxHeight, y);

    // ---------------- AUTOMATIC SCALING ----------------
    let worldWidth = Math.max(maxX, 1);
    let worldHeight = Math.max(maxY, 1);

    let scaleX = canvas.width / (worldWidth * 1.2);
    let scaleY = canvas.height / (worldHeight * 1.2);

    scale = Math.min(scaleX, scaleY);

    // ---------------- SAVE POINT ----------------
    points.push({ x, y });

    updateEnergy(x, y);
    updateUI(x, y);
    draw();

    animationId = requestAnimationFrame(step);


// ---------------- ENERGY SYSTEM ----------------
function updateEnergy(x, y) {

    // Kinetic energy
    let speedSquared =
        currentVx * currentVx +
        currentVy * currentVy;

    let KE = 0.5 * mass * speedSquared;

    // Potential energy
    let PE = mass * g * y;

    // Total mechanical energy
    let TE = KE + PE;

    keValue.textContent = KE.toFixed(1);
    peValue.textContent = PE.toFixed(1);
    teValue.textContent = TE.toFixed(1);

    // Calculate energy percentages
    let kePercent = (KE / initialTotalEnergy) * 100;
    let pePercent = (PE / initialTotalEnergy) * 100;
    let tePercent = (TE / initialTotalEnergy) * 100;

    keBar.style.width =
        Math.min(100, Math.max(0, kePercent)) + "%";

    peBar.style.width =
        Math.min(100, Math.max(0, pePercent)) + "%";

    teBar.style.width =
        Math.min(100, Math.max(0, tePercent)) + "%";
}

// ---------------- UI UPDATE ----------------
function updateUI(currentX = 0, currentY = 0) {
    timeEl.textContent = t.toFixed(2);

    heightEl.textContent = maxHeight.toFixed(2);

    rangeEl.textContent = finalRange.toFixed(2);

    xPosEl.textContent = currentX.toFixed(2);

    yPosEl.textContent =
        Math.max(0, currentY).toFixed(2);

    v0Label.textContent = v0;
    angleLabel.textContent = angle;
    gLabel.textContent = g.toFixed(1);
    massLabel.textContent = mass.toFixed(1);
    dragLabel.textContent = Cd.toFixed(2);
}

// ---------------- GRID ----------------
function drawGrid() {
    ctx.strokeStyle = "#e6e6e6";
    ctx.lineWidth = 1;

    for (let x = 0; x < canvas.width; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }

    for (let y = 0; y < canvas.height; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
    }
}

// ---------------- AXES ----------------
function drawAxes() {
    ctx.strokeStyle = "black";
    ctx.lineWidth = 2;
    ctx.fillStyle = "black";
    ctx.font = "12px Arial";

    // X-axis
    ctx.beginPath();
    ctx.moveTo(0, canvas.height);
    ctx.lineTo(canvas.width, canvas.height);
    ctx.stroke();

    // Y-axis
    ctx.beginPath();
    ctx.moveTo(0, canvas.height);
    ctx.lineTo(0, 0);
    ctx.stroke();

    let stepMeters =
        Math.max(5, Math.round((50 / scale) / 5) * 5);

    for (
        let x = stepMeters;
        x < canvas.width / scale;
        x += stepMeters
    ) {
        let px = x * scale;

        ctx.beginPath();
        ctx.moveTo(px, canvas.height);
        ctx.lineTo(px, canvas.height - 5);
        ctx.stroke();

        ctx.fillText(
            x.toFixed(0),
            px - 10,
            canvas.height - 10
        );
    }

    for (
        let y = stepMeters;
        y < canvas.height / scale;
        y += stepMeters
    ) {
        let py = canvas.height - y * scale;

        ctx.beginPath();
        ctx.moveTo(0, py);
        ctx.lineTo(5, py);
        ctx.stroke();

        ctx.fillText(y.toFixed(0), 5, py + 4);
    }

    ctx.fillText("x (m)", canvas.width - 40, canvas.height - 10);
    ctx.fillText("y (m)", 10, 15);
}

// ---------------- VELOCITY VECTOR ----------------
function drawVelocityVector(x, y) {

    let arrowScale = 0.5;

    let dx = currentVx * arrowScale;
    let dy = currentVy * arrowScale;

    let startX = x * scale;
    let startY = canvas.height - y * scale;

    let endX = (x + dx) * scale;
    let endY = canvas.height - (y + dy) * scale;

    ctx.strokeStyle = "green";
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    let arrowAngle =
        Math.atan2(endY - startY, endX - startX);

    ctx.beginPath();

    ctx.moveTo(endX, endY);

    ctx.lineTo(
        endX - 8 * Math.cos(arrowAngle - 0.3),
        endY - 8 * Math.sin(arrowAngle - 0.3)
    );

    ctx.lineTo(
        endX - 8 * Math.cos(arrowAngle + 0.3),
        endY - 8 * Math.sin(arrowAngle + 0.3)
    );

    ctx.closePath();

    ctx.fillStyle = "green";
    ctx.fill();
}

// ---------------- DRAW ----------------
function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    drawGrid();
    drawAxes();

    // Trajectory
    ctx.strokeStyle = "blue";
    ctx.lineWidth = 2;

    ctx.beginPath();

    for (let i = 0; i < points.length; i++) {

        let px = points[i].x * scale;
        let py = canvas.height - points[i].y * scale;

        if (i === 0) {
            ctx.moveTo(px, py);
        } else {
            ctx.lineTo(px, py);
        }
    }

    ctx.stroke();

    // Projectile marker
    if (points.length > 0) {

        let last = points[points.length - 1];

        let px = last.x * scale;
        let py = canvas.height - last.y * scale;

        ctx.fillStyle = "red";

        ctx.beginPath();
        ctx.arc(px, py, 6, 0, Math.PI * 2);
        ctx.fill();

        drawVelocityVector(last.x, last.y);
    }
}

// ---------------- CONTROLS ----------------
v0Slider.addEventListener("input", () => {
    v0 = Number(v0Slider.value);
    reset();
});

angleSlider.addEventListener("input", () => {
    angle = Number(angleSlider.value);
    reset();
});

gSlider.addEventListener("input", () => {
    g = Number(gSlider.value);
    reset();
});

massSlider.addEventListener("input", () => {
    mass = Number(massSlider.value);
    reset();
});

// Air resistance slider
dragSlider.addEventListener("input", () => {
    Cd = Number(dragSlider.value);
    reset();
});

// Gravity presets
window.setGravityPreset = function(value) {
    g = Number(value);
    gSlider.value = value;
    reset();
};

// Start
startBtn.onclick = () => {
    if (!running) {
        running = true;
        animationId = requestAnimationFrame(step);
    }
};

// Pause
pauseBtn.onclick = () => {
    running = false;

    if (animationId !== null) {
        cancelAnimationFrame(animationId);
        animationId = null;
    }
};

// Reset
resetBtn.onclick = () => {
    reset();
};

// ---------------- START ----------------
reset();
