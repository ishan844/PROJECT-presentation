/**
 * Terrasense — Bio-Impedance Produce Inspector
 * 3-Stage Progressive Disclosure Architecture
 * k-NN engine + 3D lattice + ribbon chart + dot matrix
 */

document.addEventListener("DOMContentLoaded", () => {
    const dataset = (typeof GRAPE_DATASET !== "undefined") ? GRAPE_DATASET : null;
    if (!dataset) {
        console.error("GRAPE_DATASET not found. Ensure grape_dataset.js is loaded.");
        return;
    }

    const FREQ_LABELS = dataset.metadata.frequency_labels;
    const ALL_POINTS = dataset.knn_flat;
    const REF_SAMPLE = dataset.samples[0];

    // =========================================================================
    // 1. Z-Score Normalized k-NN Engine
    // =========================================================================
    const NUM_FEATURES = 20;
    const featMean = new Array(NUM_FEATURES).fill(0);
    const featStd = new Array(NUM_FEATURES).fill(1);

    (function computeNormalizationStats() {
        const n = ALL_POINTS.length;
        for (let f = 0; f < NUM_FEATURES; f++) {
            let sum = 0;
            for (let i = 0; i < n; i++) sum += ALL_POINTS[i].features[f];
            featMean[f] = sum / n;
            let sq = 0;
            for (let i = 0; i < n; i++) {
                const d = ALL_POINTS[i].features[f] - featMean[f];
                sq += d * d;
            }
            featStd[f] = Math.sqrt(sq / n) || 1;
        }
    })();

    function normalizeVector(vec) {
        return vec.map((v, i) => (v - featMean[i]) / featStd[i]);
    }

    function euclideanDist(a, b) {
        let sum = 0;
        for (let i = 0; i < a.length; i++) {
            const d = a[i] - b[i];
            sum += d * d;
        }
        return Math.sqrt(sum);
    }

    const NORM_POINTS = ALL_POINTS.map((pt, idx) => ({
        ...pt,
        idx,
        norm: normalizeVector(pt.features),
    }));

    function runKNN(cpArr, rpArr, k = 5, excludeIdx = -1) {
        const queryVec = [...cpArr, ...rpArr];
        const queryNorm = normalizeVector(queryVec);

        const dists = [];
        for (let i = 0; i < NORM_POINTS.length; i++) {
            if (i === excludeIdx) continue;
            dists.push({
                pt: NORM_POINTS[i],
                dist: euclideanDist(queryNorm, NORM_POINTS[i].norm),
            });
        }
        dists.sort((a, b) => a.dist - b.dist);
        const neighbors = dists.slice(0, k);

        const votes = {};
        let estDay = 0, estScore = 0, weightSum = 0;

        neighbors.forEach(({ pt, dist }) => {
            const w = 1 / (dist + 1e-4);
            votes[pt.freshness_class] = (votes[pt.freshness_class] || 0) + w;
            estDay += pt.day * w;
            estScore += pt.freshness_score * w;
            weightSum += w;
        });

        let predictedClass = neighbors[0].pt.freshness_class;
        let bestVote = -1;
        Object.entries(votes).forEach(([cls, w]) => {
            if (w > bestVote) { bestVote = w; predictedClass = cls; }
        });

        const matchCount = neighbors.filter(n => n.pt.freshness_class === predictedClass).length;
        const confidence = Math.min(99.6, Math.max(62, (bestVote / weightSum) * 100));

        return {
            predictedClass, matchCount, k,
            confidence: confidence.toFixed(1),
            estDay: +(estDay / weightSum).toFixed(1),
            estScore: Math.round(estScore / weightSum),
            neighbors,
        };
    }

    function computeLOOCV(k = 5) {
        let correct = 0;
        const perClass = {};
        for (let i = 0; i < NORM_POINTS.length; i++) {
            const pt = NORM_POINTS[i];
            const res = runKNN(pt.features.slice(0, 10), pt.features.slice(10, 20), k, i);
            if (!perClass[pt.freshness_class]) perClass[pt.freshness_class] = { total: 0, ok: 0 };
            perClass[pt.freshness_class].total++;
            if (res.predictedClass === pt.freshness_class) {
                correct++;
                perClass[pt.freshness_class].ok++;
            }
        }
        return {
            accuracy: ((correct / NORM_POINTS.length) * 100).toFixed(1),
            perClass,
        };
    }

    // =========================================================================
    // 2. Lab Presets (Real SM6026 Anchors)
    // =========================================================================
    const LAB_PRESETS = {
        day0: {
            label: "Nov 20 Reading",
            cp: [2.34952, 2.06618, 1.87594, 1.74212, 1.63805, 1.55140, 1.48124, 1.42364, 1.37392, 0.58513],
            rp: [18.1293, 17.3082, 16.6104, 16.0170, 15.5063, 15.0502, 14.6513, 14.2832, 13.9563, 4.55366],
        },
        day3: {
            label: "Nov 23 Reading",
            cp: [1.32660, 1.18648, 1.10309, 1.04161, 0.99540, 0.95873, 0.92867, 0.90314, 0.88144, 0.46506],
            rp: [44.8046, 42.5806, 40.7494, 39.2238, 37.8760, 36.7069, 35.6419, 34.6789, 33.7979, 7.39764],
        },
        day5: {
            label: "Nov 25 Reading",
            cp: [1.00702, 0.89381, 0.82598, 0.77984, 0.74397, 0.71400, 0.68800, 0.67506, 0.65981, 0.34745],
            rp: [75.8781, 71.2279, 67.3406, 64.2584, 61.6864, 59.3148, 57.1000, 55.5171, 53.8001, 10.9670],
        },
        day6: {
            label: "Nov 26 Reading",
            cp: [0.85775, 0.76603, 0.70890, 0.67118, 0.64377, 0.62211, 0.60464, 0.58951, 0.57618, 0.31890],
            rp: [90.0931, 84.5872, 80.5084, 77.0530, 73.9966, 71.3370, 68.9534, 66.7084, 64.9753, 13.2120],
        },
    };

    // =========================================================================
    // 3. App State
    // =========================================================================
    const state = {
        selectedPick: "day0",
        lastPresetPick: "day0",
        isBlind: false,
        k: 5,
        currentScan: null,
        timelineInitialized: false,
    };

    // =========================================================================
    // 4. Stage Navigation
    // =========================================================================
    const stages = document.querySelectorAll(".stage");
    const btnNewScan = document.getElementById("btnNewScan");

    function navigateTo(stageId) {
        if (stageId !== "stage-scan" && sweepTimer) {
            clearInterval(sweepTimer);
            sweepTimer = null;
        }
        stages.forEach(s => s.classList.toggle("active", s.id === stageId));

        if (stageId === "stage-result") {
            btnNewScan.classList.remove("hidden");
            resizeCellularCanvas();
            renderResult();
        } else {
            if (stageId === "stage-intake") {
                btnNewScan.classList.add("hidden");
                document.querySelectorAll(".disclosure-trigger").forEach(t => t.setAttribute("aria-expanded", "false"));
                document.querySelectorAll(".disclosure-panel").forEach(p => p.classList.remove("open"));
            }
        }
        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    document.getElementById("btnHome").addEventListener("click", () => navigateTo("stage-intake"));
    btnNewScan.addEventListener("click", () => navigateTo("stage-intake"));

    // =========================================================================
    // 5. Stage 1: Intake Logic
    // =========================================================================
    // Fruit cards (only grape is active)
    document.querySelectorAll(".choice-card:not(.disabled)").forEach(card => {
        card.addEventListener("click", () => {
            document.querySelectorAll(".choice-card").forEach(c => c.classList.remove("selected"));
            card.classList.add("selected");
        });
    });

    // Sample cards
    const sampleCards = document.querySelectorAll(".sample-card");
    const blindCard = document.getElementById("btnPickBlind");

    function selectSample(pick, isBlind) {
        if (!isBlind) {
            state.lastPresetPick = pick;
        }
        state.selectedPick = isBlind ? "blind" : pick;
        state.isBlind = isBlind;

        sampleCards.forEach(c => c.classList.toggle("selected", !isBlind && c.dataset.pick === state.selectedPick));
        blindCard.classList.toggle("selected", isBlind);
        document.getElementById("blindSelectedTag").textContent = isBlind ? "Selected" : "Select";
    }

    sampleCards.forEach(card => {
        card.addEventListener("click", () => selectSample(card.dataset.pick, false));
    });

    blindCard.addEventListener("click", () => {
        if (state.isBlind) {
            selectSample(state.lastPresetPick, false);
        } else {
            selectSample("blind", true);
        }
    });

    // Run Scan button → Stage 2
    let sweepTimer = null;
    document.getElementById("btnRunScan").addEventListener("click", () => {
        let cp, rp, label;

        if (state.isBlind) {
            // Pick a random sample from the dataset
            const sampleIdx = Math.floor(Math.random() * dataset.samples.length);
            const readingIdx = Math.floor(Math.random() * dataset.samples[sampleIdx].readings.length);
            const reading = dataset.samples[sampleIdx].readings[readingIdx];
            cp = [...reading.cp_nF];
            rp = [...reading.rp_kOhm];
            label = `Blind Sample (S${sampleIdx + 1} · hidden)`;
        } else {
            const preset = LAB_PRESETS[state.selectedPick];
            cp = [...preset.cp];
            rp = [...preset.rp];
            label = preset.label;
        }

        state.currentScan = {
            label,
            cp,
            rp,
            knn: runKNN(cp, rp, state.k),
        };

        runSweepAnimation();
    });

    // =========================================================================
    // 6. Stage 2: Live Sweep Animation
    // =========================================================================
    function runSweepAnimation() {
        navigateTo("stage-scan");

        const scanBars = document.getElementById("scanBars");
        const scanProgress = document.getElementById("scanProgress");
        const scanFreqLive = document.getElementById("scanFreqLive");
        const scanValuesLive = document.getElementById("scanValuesLive");

        // Build 10 bars
        scanBars.innerHTML = FREQ_LABELS.map((_, i) =>
            `<div class="scan-bar" id="bar-${i}" style="height: 15px;"></div>`
        ).join("");
        scanProgress.style.width = "0%";
        scanFreqLive.textContent = "Initializing...";
        scanValuesLive.textContent = "Cp: — · Rp: —";

        let step = 0;
        if (sweepTimer) clearInterval(sweepTimer);

        sweepTimer = setInterval(() => {
            if (step < 10) {
                const bar = document.getElementById(`bar-${step}`);
                if (bar) {
                    // Height proportional to Rp (normalized for visual)
                    const rpNorm = Math.min(1, state.currentScan.rp[step] / 100);
                    bar.style.height = `${20 + rpNorm * 90}px`;
                    bar.classList.add("locked");
                }
                scanFreqLive.textContent = FREQ_LABELS[step];
                scanValuesLive.textContent = `Cp: ${state.currentScan.cp[step].toFixed(2)} nF · Rp: ${state.currentScan.rp[step].toFixed(1)} kΩ`;
                scanProgress.style.width = `${((step + 1) / 12) * 100}%`;
                step++;
            } else if (step === 10) {
                scanFreqLive.textContent = "Classifying...";
                scanValuesLive.textContent = `Normalizing 20-D → querying 232 baselines (k=${state.k})`;
                scanProgress.style.width = "92%";
                step++;
            } else {
                scanProgress.style.width = "100%";
                clearInterval(sweepTimer);
                sweepTimer = null;
                setTimeout(() => navigateTo("stage-result"), 250);
            }
        }, 160);
    }

    // =========================================================================
    // 7. Stage 3: Diagnostic Result
    // =========================================================================

    // --- Verdict Logic ---
    const VERDICT_META_BY_CLASS = {
        "Fresh": {
            color: "var(--accent-green)",
            grade: "Fresh",
            summary: "Cell membranes are intact with strong low-frequency capacitance. Ideal for long-haul transit (~5–7 days shelf life remaining).",
        },
        "Good": {
            color: "var(--accent-green)",
            grade: "Good",
            summary: "Membrane integrity is high with minor Rp elevation at low frequencies. Still suitable for regional distribution (~3–4 days remaining).",
        },
        "Early Decay": {
            color: "var(--accent-amber)",
            grade: "Early Decay",
            summary: "Low-frequency impedance is rising — early membrane micro-leakage detected. Priority routing to local retail recommended.",
        },
        "Moderate Decay": {
            color: "var(--accent-amber)",
            grade: "Moderate Decay",
            summary: "Significant Rp increase across all bands. Cell turgor falling. Immediate local sale or processing required.",
        },
        "Severe Decay": {
            color: "var(--accent-crimson)",
            grade: "Severe Decay",
            summary: "Membrane collapse confirmed at low frequencies. High ethylene emission threat. Quarantine from adjacent produce.",
        },
        "Spoiled": {
            color: "var(--accent-crimson)",
            grade: "Spoiled",
            summary: "Complete membrane rupture. Capacitance near-zero, impedance saturated. Reject immediately.",
        },
    };

    function getVerdictMeta(knn) {
        return VERDICT_META_BY_CLASS[knn.predictedClass] || VERDICT_META_BY_CLASS["Moderate Decay"];
    }

    function renderResult() {
        const scan = state.currentScan;
        if (!scan) return;
        const knn = scan.knn;
        const meta = getVerdictMeta(knn);

        // Verdict Hero
        const heroEl = document.getElementById("verdictHero");
        heroEl.style.setProperty("--accent-current", meta.color);

        document.getElementById("resScore").textContent = knn.estScore;
        const gradeEl = document.getElementById("resGrade");
        gradeEl.textContent = meta.grade;
        gradeEl.style.color = meta.color;
        document.getElementById("resAgePill").textContent = `Est. Day ${knn.estDay}`;
        document.getElementById("resSummary").textContent = meta.summary;
        document.getElementById("resSourceTag").textContent = scan.label;
        document.getElementById("resKnnQuick").textContent = `${knn.matchCount}/${knn.k} k-NN match · ${knn.confidence}% confidence`;

        // Pillar A: Metrics
        document.getElementById("valCp").textContent = `${scan.cp[0].toFixed(2)} nF`;
        document.getElementById("valRp").textContent = `${scan.rp[0].toFixed(1)} kΩ`;
        const turgor = Math.max(8, Math.round(98 - (knn.estDay / 14) * 88));
        const valTurgor = document.getElementById("valTurgor");
        valTurgor.textContent = `${turgor}%`;
        valTurgor.style.color = meta.color;

        // Lattice state chip
        const cellChip = document.getElementById("cellStateChip");
        if (knn.estDay <= 2.0) { cellChip.textContent = "Intact"; cellChip.style.color = "var(--accent-green)"; }
        else if (knn.estDay <= 5.5) { cellChip.textContent = "Micro-Leak"; cellChip.style.color = "var(--accent-amber)"; }
        else { cellChip.textContent = "Ruptured"; cellChip.style.color = "var(--accent-crimson)"; }

        // Pillar B: Ribbon + Ratio
        const ratio = (scan.rp[0] / Math.max(0.1, scan.rp[9])).toFixed(1);
        document.getElementById("valRatio").textContent = `${ratio}×`;
        renderRibbon(scan.rp, scan.cp);

        // Disclosure subtitles & sync
        document.getElementById("discKnnSub").textContent = `Matched against 232 normalized frequency sweeps (k = ${state.k})`;
        if (state.timelineInitialized) {
            highlightMatrixColumn(knn.estDay);
        }
    }

    // --- 3D Cellular Membrane Lattice ---
    const cellCanvas = document.getElementById("cellularCanvas");
    const cellCtx = cellCanvas.getContext("2d");
    let cw = 400, ch = 310;
    let autoRotate = true, sliceMode = false;
    let angleY = 0, angleX = 0.22, isDragging = false, lastMX = 0, lastMY = 0;

    function resizeCellularCanvas() {
        const rect = cellCanvas.parentElement.getBoundingClientRect();
        if (rect.width === 0) return;
        cw = rect.width;
        ch = rect.height;
        cellCanvas.width = cw * window.devicePixelRatio;
        cellCanvas.height = ch * window.devicePixelRatio;
        cellCtx.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
    }

    window.addEventListener("resize", () => {
        if (document.getElementById("stage-result").classList.contains("active")) {
            resizeCellularCanvas();
            renderRibbon(state.currentScan.rp, state.currentScan.cp);
            const knnTrigger = document.querySelector('[data-target="panelKnn"]');
            if (knnTrigger && knnTrigger.getAttribute("aria-expanded") === "true") {
                renderKnnPanel();
            }
        }
    });

    const particles = Array.from({ length: 155 }, () => {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const r = 68 + (Math.random() - 0.5) * 14;
        return {
            baseX: r * Math.sin(phi) * Math.cos(theta),
            baseY: r * Math.sin(phi) * Math.sin(theta),
            baseZ: r * Math.cos(phi),
            driftX: (Math.random() - 0.5) * 2.2,
            driftY: (Math.random() - 0.5) * 2.2,
            driftZ: (Math.random() - 0.5) * 2.2,
        };
    });

    cellCanvas.addEventListener("mousedown", e => { isDragging = true; lastMX = e.clientX; lastMY = e.clientY; });
    window.addEventListener("mouseup", () => isDragging = false);
    window.addEventListener("mousemove", e => {
        if (!isDragging) return;
        angleY += (e.clientX - lastMX) * 0.01;
        angleX += (e.clientY - lastMY) * 0.01;
        lastMX = e.clientX;
        lastMY = e.clientY;
    });

    document.getElementById("btnToggleRotate").addEventListener("click", e => {
        autoRotate = !autoRotate;
        e.currentTarget.classList.toggle("active", autoRotate);
    });
    document.getElementById("btnToggleSlice").addEventListener("click", e => {
        sliceMode = !sliceMode;
        e.currentTarget.classList.toggle("active", sliceMode);
    });

    function animateLattice() {
        const resultStage = document.getElementById("stage-result");
        if (resultStage.classList.contains("active") && cw > 0) {
            cellCtx.clearRect(0, 0, cw, ch);
            if (autoRotate && !isDragging) angleY += 0.004;

            const estDay = state.currentScan ? state.currentScan.knn.estDay : 0;
            const decayProg = Math.min(1, estDay / 14);

            let r, g, b;
            if (decayProg < 0.45) {
                const p = decayProg / 0.45;
                r = Math.round(16 + p * (245 - 16));
                g = Math.round(185 + p * (158 - 185));
                b = Math.round(129 + p * (11 - 129));
            } else {
                const p = (decayProg - 0.45) / 0.55;
                r = Math.round(245 + p * (239 - 245));
                g = Math.round(158 + p * (68 - 158));
                b = Math.round(11 + p * (68 - 11));
            }

            const disp = decayProg * 68;
            const transformed = [];
            for (const p of particles) {
                const bx = p.baseX + p.driftX * disp;
                const by = p.baseY + p.driftY * disp;
                const bz = p.baseZ + p.driftZ * disp;

                const x1 = bx * Math.cos(angleY) + bz * Math.sin(angleY);
                const z1 = -bx * Math.sin(angleY) + bz * Math.cos(angleY);
                const y2 = by * Math.cos(angleX) - z1 * Math.sin(angleX);
                const z2 = by * Math.sin(angleX) + z1 * Math.cos(angleX);

                if (sliceMode && z2 < 0) continue;

                const scale = 300 / (300 + z2);
                transformed.push({
                    x: cw / 2 + x1 * scale,
                    y: ch / 2 + y2 * scale,
                    z: z2,
                    scale: Math.max(0.2, scale),
                    alpha: (z2 + 100) / 200,
                });
            }

            transformed.sort((a, b) => b.z - a.z);

            // Connections (intact cells have more)
            if (decayProg < 0.55) {
                cellCtx.beginPath();
                cellCtx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${0.13 * (1 - decayProg * 1.6)})`;
                cellCtx.lineWidth = 0.8;
                for (let i = 0; i < transformed.length; i += 2) {
                    for (let j = i + 1; j < Math.min(i + 5, transformed.length); j++) {
                        const d = Math.hypot(transformed[i].x - transformed[j].x, transformed[i].y - transformed[j].y);
                        if (d < 38) {
                            cellCtx.moveTo(transformed[i].x, transformed[i].y);
                            cellCtx.lineTo(transformed[j].x, transformed[j].y);
                        }
                    }
                }
                cellCtx.stroke();
            }

            // Dots
            for (const pt of transformed) {
                const rad = (2.2 + Math.sin(pt.z * 0.05)) * pt.scale;
                cellCtx.beginPath();
                cellCtx.arc(pt.x, pt.y, Math.max(1.1, rad), 0, Math.PI * 2);
                cellCtx.fillStyle = `rgba(${r}, ${g}, ${b}, ${Math.max(0.25, pt.alpha)})`;
                cellCtx.fill();
            }
        }
        requestAnimationFrame(animateLattice);
    }
    animateLattice();

    // --- Clarimol-style Ribbon Chart ---
    const ribbonSvg = document.getElementById("ribbonSvg");
    const ribbonTooltip = document.getElementById("ribbonTooltip");

    function renderRibbon(rpArr, cpArr) {
        const svgRect = ribbonSvg.parentElement.getBoundingClientRect();
        const width = svgRect.width || 560;
        const height = 220;
        const padX = 42, padY = 22;

        ribbonSvg.setAttribute("viewBox", `0 0 ${width} ${height}`);

        const minRp = 3, maxRp = Math.max(105, Math.max(...rpArr) + 10);
        const getX = idx => padX + (idx / 9) * (width - padX * 2);
        const getY = val => height - padY - ((val - minRp) / (maxRp - minRp)) * (height - padY * 2);

        const freshMin = [14, 13, 12, 11.5, 11, 10.5, 10, 9.8, 9.5, 3.8];
        const freshMax = [22, 21, 20, 19, 18.5, 18, 17.5, 17, 16.5, 5.5];

        let envPath = `M ${getX(0)} ${getY(freshMin[0])}`;
        for (let i = 1; i < 10; i++) envPath += ` L ${getX(i)} ${getY(freshMin[i])}`;
        for (let i = 9; i >= 0; i--) envPath += ` L ${getX(i)} ${getY(freshMax[i])}`;
        envPath += " Z";

        let samplePath = rpArr.map((rp, i) => `${i === 0 ? "M" : "L"} ${getX(i)} ${getY(rp)}`).join(" ");

        const gridLines = [20, 50, 80].filter(v => v < maxRp).map(v => `
            <line x1="${padX}" y1="${getY(v)}" x2="${width - padX}" y2="${getY(v)}" stroke="#EFECE6" stroke-width="1" />
            <text x="${padX - 8}" y="${getY(v) + 3}" font-family="JetBrains Mono" font-size="9" fill="#9898A4" text-anchor="end">${v}k</text>
        `).join("");

        ribbonSvg.innerHTML = `
            ${gridLines}
            <path d="${envPath}" fill="rgba(16, 185, 129, 0.14)" stroke="rgba(16, 185, 129, 0.35)" stroke-width="1" />
            <path d="${samplePath}" fill="none" stroke="#161618" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
            ${rpArr.map((rp, i) => `
                <circle class="ribbon-pt" data-idx="${i}" cx="${getX(i)}" cy="${getY(rp)}" r="4.5" fill="#161618" stroke="#FAF8F5" stroke-width="1.5" style="cursor:pointer;" />
            `).join("")}
            <text x="${getX(0)}" y="${height - 5}" font-family="JetBrains Mono" font-size="9" fill="#9898A4" text-anchor="middle">1kHz</text>
            <text x="${getX(4)}" y="${height - 5}" font-family="JetBrains Mono" font-size="9" fill="#9898A4" text-anchor="middle">3kHz</text>
            <text x="${getX(8)}" y="${height - 5}" font-family="JetBrains Mono" font-size="9" fill="#9898A4" text-anchor="middle">5kHz</text>
            <text x="${getX(9)}" y="${height - 5}" font-family="JetBrains Mono" font-size="9" fill="#9898A4" text-anchor="middle">100k</text>
        `;

        ribbonSvg.querySelectorAll(".ribbon-pt").forEach(pt => {
            pt.addEventListener("mouseenter", () => {
                const idx = parseInt(pt.dataset.idx);
                ribbonTooltip.style.display = "block";
                ribbonTooltip.textContent = `${FREQ_LABELS[idx]}: Rp ${rpArr[idx].toFixed(1)} kΩ · Cp ${cpArr[idx].toFixed(2)} nF`;
                const box = ribbonSvg.getBoundingClientRect();
                ribbonTooltip.style.left = `${Math.min(box.width - 180, (idx / 9) * (box.width - 60) + 20)}px`;
                ribbonTooltip.style.top = `8px`;
            });
            pt.addEventListener("mouseleave", () => {
                ribbonTooltip.style.display = "none";
            });
        });
    }

    // --- Progressive Disclosure Toggle ---
    document.querySelectorAll(".disclosure-trigger").forEach(trigger => {
        trigger.addEventListener("click", () => {
            const targetId = trigger.dataset.target;
            const panel = document.getElementById(targetId);
            const isOpen = trigger.getAttribute("aria-expanded") === "true";

            trigger.setAttribute("aria-expanded", !isOpen);
            panel.classList.toggle("open", !isOpen);

            // Render content on open
            if (!isOpen) {
                if (targetId === "panelKnn") renderKnnPanel();
                if (targetId === "panelTimeline") {
                    initTimeline();
                    syncTimelineToCurrentScan();
                }
            }
        });
    });

    // --- k-NN Explorer Panel ---
    const knnCanvas = document.getElementById("knnCanvas");
    const knnCtx = knnCanvas.getContext("2d");

    // k selector
    document.querySelectorAll(".k-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            state.k = parseInt(btn.dataset.k);
            document.querySelectorAll(".k-btn").forEach(b => b.classList.toggle("active", b === btn));
            if (state.currentScan) {
                state.currentScan.knn = runKNN(state.currentScan.cp, state.currentScan.rp, state.k);
                renderResult();
                renderKnnPanel();
            }
        });
    });

    function renderKnnPanel() {
        if (!state.currentScan) return;
        const scan = state.currentScan;
        const knn = scan.knn;

        // Scatter plot
        const rect = knnCanvas.parentElement.getBoundingClientRect();
        if (rect.width > 0) {
            const w = rect.width, h = rect.height;
            knnCanvas.width = w * window.devicePixelRatio;
            knnCanvas.height = h * window.devicePixelRatio;
            knnCtx.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
            knnCtx.clearRect(0, 0, w, h);

            const pad = 42;
            const toX = cp => pad + ((2.6 - Math.min(2.6, Math.max(0.25, cp))) / 2.35) * (w - pad * 2);
            const toY = ratio => h - pad - ((Math.min(8.5, Math.max(3.0, ratio)) - 3.0) / 5.5) * (h - pad * 2);

            // Grid
            knnCtx.strokeStyle = "rgba(0,0,0,0.06)";
            knnCtx.lineWidth = 1;
            for (let gx = 0; gx <= 4; gx++) {
                const x = pad + (gx / 4) * (w - pad * 2);
                knnCtx.beginPath(); knnCtx.moveTo(x, pad); knnCtx.lineTo(x, h - pad); knnCtx.stroke();
            }
            for (let gy = 0; gy <= 4; gy++) {
                const y = pad + (gy / 4) * (h - pad * 2);
                knnCtx.beginPath(); knnCtx.moveTo(pad, y); knnCtx.lineTo(w - pad, y); knnCtx.stroke();
            }

            // Axis labels
            knnCtx.fillStyle = "#9898A4";
            knnCtx.font = "10px 'JetBrains Mono'";
            knnCtx.fillText("Cp @ 1kHz (nF) →", w / 2 - 50, h - 12);
            knnCtx.fillText("Rp Ratio ↑", 6, 20);

            // Dataset dots
            NORM_POINTS.forEach(pt => {
                const px = toX(pt.features[0]);
                const py = toY(pt.rp_ratio_low_high);
                let col = "rgba(16, 185, 129, 0.5)";
                if (pt.freshness_class.includes("Early") || pt.freshness_class.includes("Moderate")) col = "rgba(245, 158, 11, 0.5)";
                if (pt.freshness_class.includes("Severe") || pt.freshness_class === "Spoiled") col = "rgba(239, 68, 68, 0.5)";
                knnCtx.beginPath();
                knnCtx.arc(px, py, 3.2, 0, Math.PI * 2);
                knnCtx.fillStyle = col;
                knnCtx.fill();
            });

            // Tether lines to neighbors
            const qRatio = scan.rp[0] / Math.max(0.1, scan.rp[9]);
            const qx = toX(scan.cp[0]);
            const qy = toY(qRatio);

            knn.neighbors.forEach(({ pt }) => {
                const nx = toX(pt.features[0]);
                const ny = toY(pt.rp_ratio_low_high);
                knnCtx.beginPath();
                knnCtx.moveTo(qx, qy);
                knnCtx.lineTo(nx, ny);
                knnCtx.strokeStyle = "#EA580C";
                knnCtx.setLineDash([4, 3]);
                knnCtx.lineWidth = 1.5;
                knnCtx.stroke();
                knnCtx.setLineDash([]);

                knnCtx.beginPath();
                knnCtx.arc(nx, ny, 5, 0, Math.PI * 2);
                knnCtx.strokeStyle = "#161618";
                knnCtx.lineWidth = 1.5;
                knnCtx.stroke();
            });

            // Query point
            knnCtx.beginPath();
            knnCtx.arc(qx, qy, 7, 0, Math.PI * 2);
            knnCtx.fillStyle = "#EA580C";
            knnCtx.fill();
            knnCtx.strokeStyle = "#161618";
            knnCtx.lineWidth = 2.5;
            knnCtx.stroke();
        }

        // Neighbors list
        const neighborsList = document.getElementById("neighborsList");
        neighborsList.innerHTML = knn.neighbors.map((n, i) => `
            <div class="neighbor-row">
                <span class="neighbor-rank">#${i + 1}</span>
                <span class="neighbor-class">${n.pt.freshness_class}</span>
                <span class="neighbor-day">Day ${n.pt.day}</span>
                <span class="neighbor-dist">${n.dist.toFixed(3)}</span>
            </div>
        `).join("");

        // LOO-CV accuracy
        const existingAccuracy = neighborsList.parentElement.querySelector(".knn-accuracy-row");
        if (existingAccuracy) existingAccuracy.remove();

        const loocv = computeLOOCV(state.k);
        const accEl = document.createElement("div");
        accEl.className = "knn-accuracy-row";
        accEl.innerHTML = `<span>LOO-CV Accuracy (k=${state.k})</span><strong>${loocv.accuracy}%</strong>`;
        neighborsList.parentElement.appendChild(accEl);
    }

    // --- Timeline Explorer Panel ---
    const MATRIX_LABELS = ["1.0k", "2.0k", "3.0k", "4.0k", "5.0k", "100k"];
    const MATRIX_IDXS = [0, 2, 4, 6, 8, 9];

    function syncTimelineToCurrentScan() {
        if (!state.timelineInitialized || !state.currentScan) return;
        const estDay = state.currentScan.knn.estDay;
        const nearestDay = Math.round(estDay * 2) / 2;
        const simSlider = document.getElementById("simSlider");
        simSlider.value = nearestDay;
        document.getElementById("simDayLabel").textContent = `Day ${estDay.toFixed(1)}`;
        document.querySelectorAll(".anchor-pill").forEach(p => {
            p.classList.toggle("active", Math.abs(parseFloat(p.dataset.day) - nearestDay) < 0.25);
        });
        highlightMatrixColumn(estDay);
    }

    function initTimeline() {
        if (state.timelineInitialized) return;
        state.timelineInitialized = true;

        const matrixGrid = document.getElementById("matrixGrid");
        const matrixAxis = document.getElementById("matrixAxis");
        const simSlider = document.getElementById("simSlider");

        // Build NYT dot matrix
        matrixGrid.innerHTML = "";
        MATRIX_IDXS.forEach((fIdx, row) => {
            const lane = document.createElement("div");
            lane.className = "matrix-lane";

            const label = document.createElement("div");
            label.className = "matrix-lane-label";
            label.textContent = MATRIX_LABELS[row];
            lane.appendChild(label);

            const track = document.createElement("div");
            track.className = "matrix-dots-track";

            REF_SAMPLE.readings.forEach((r, col) => {
                const dot = document.createElement("div");
                dot.className = "matrix-cell-dot";
                dot.dataset.day = r.day;
                dot.title = `Day ${r.day} @ ${MATRIX_LABELS[row]}: Rp ${r.rp_kOhm[fIdx].toFixed(1)} kΩ`;

                const rp = r.rp_kOhm[fIdx];
                let bg = "#10B981";
                if (rp > 30 && rp <= 55) bg = "#F59E0B";
                else if (rp > 55 && rp <= 75) bg = "#EA580C";
                else if (rp > 75) bg = "#EF4444";

                dot.style.background = bg;
                dot.style.opacity = (col % 2 === 0) ? "0.92" : "0.6";

                dot.addEventListener("click", () => {
                    simSlider.value = r.day;
                    loadSimDay(r.day);
                });
                track.appendChild(dot);
            });
            lane.appendChild(track);
            matrixGrid.appendChild(lane);
        });

        matrixAxis.innerHTML = REF_SAMPLE.readings.map((r, idx) =>
            `<div class="matrix-day-tick">${idx % 4 === 0 ? `D${Math.floor(r.day)}` : "·"}</div>`
        ).join("");

        // Slider
        simSlider.addEventListener("input", e => loadSimDay(parseFloat(e.target.value)));

        // Anchor pills
        document.querySelectorAll(".anchor-pill").forEach(pill => {
            pill.addEventListener("click", () => {
                const day = parseFloat(pill.dataset.day);
                simSlider.value = day;
                loadSimDay(day);
            });
        });

        // Highlight current scan day
        if (state.currentScan) {
            highlightMatrixColumn(state.currentScan.knn.estDay);
        }
    }

    function loadSimDay(day) {
        const d = parseFloat(day);
        document.getElementById("simDayLabel").textContent = `Day ${d.toFixed(1)}`;

        // Find closest reading in REF_SAMPLE
        const r = REF_SAMPLE.readings.reduce((p, c) => Math.abs(c.day - d) < Math.abs(p.day - d) ? c : p);

        state.currentScan = {
            label: `Sim Day ${r.day.toFixed(1)} (${r.freshness_class})`,
            cp: [...r.cp_nF],
            rp: [...r.rp_kOhm],
            knn: runKNN(r.cp_nF, r.rp_kOhm, state.k),
        };

        // Update anchor pill highlights
        document.querySelectorAll(".anchor-pill").forEach(p => {
            p.classList.toggle("active", Math.abs(parseFloat(p.dataset.day) - r.day) < 0.25);
        });

        highlightMatrixColumn(r.day);
        renderResult();

        // Also update k-NN panel if open
        const knnTrigger = document.querySelector('[data-target="panelKnn"]');
        if (knnTrigger && knnTrigger.getAttribute("aria-expanded") === "true") {
            renderKnnPanel();
        }
    }

    function highlightMatrixColumn(estDay) {
        const nearestDay = Math.round(estDay * 2) / 2;
        document.querySelectorAll(".matrix-cell-dot").forEach(dot => {
            dot.classList.toggle("active-col", Math.abs(parseFloat(dot.dataset.day) - nearestDay) < 0.26);
        });
    }
});
