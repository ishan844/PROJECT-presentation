document.addEventListener("DOMContentLoaded", () => {
  const slides = [...document.querySelectorAll(".slide")];
  const dotsEl = document.getElementById("dots");
  const prevBtn = document.getElementById("prevSlide");
  const nextBtn = document.getElementById("nextSlide");
  const slideCountEl = document.getElementById("slideCount");
  let cur = 0;
  const timers = [];

  slides.forEach((_, i) => {
    const b = document.createElement("button");
    b.setAttribute("aria-label", `Slide ${i + 1}`);
    b.addEventListener("click", () => go(i));
    dotsEl.appendChild(b);
  });

  function go(i) {
    if (i < 0 || i >= slides.length || i === cur) return;
    slides[cur].classList.remove("active");
    onLeave(cur);
    cur = i;
    slides[cur].classList.add("active");
    onEnter(cur);
    sync();
  }
  const sync = () => {
    [...dotsEl.children].forEach((d, i) => d.classList.toggle("on", i === cur));
    prevBtn.disabled = cur === 0;
    nextBtn.disabled = cur === slides.length - 1;
    slideCountEl.textContent = `${String(cur + 1).padStart(2, "0")} / ${String(slides.length).padStart(2, "0")}`;
  };
  prevBtn.addEventListener("click", () => go(cur - 1));
  nextBtn.addEventListener("click", () => go(cur + 1));

  document.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT" && (e.key === "ArrowLeft" || e.key === "ArrowRight")) return;
    if (["ArrowRight", "PageDown", " "].includes(e.key)) { e.preventDefault(); go(cur + 1); }
    if (["ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); go(cur - 1); }
  });

  /* ---------- 02 apple reveal ---------- */
  const range = document.getElementById("range");
  const topImg = document.getElementById("topImg");
  const divider = document.getElementById("divider");
  const reveal = () => {
    const v = Number(range.value);
    topImg.style.clipPath = `inset(0 ${100 - v}% 0 0)`;
    divider.style.left = v + "%";
  };
  range.addEventListener("input", reveal);
  reveal();

  /* ---------- 03 guava field: 3 of 20 guavas lost (15%) ---------- */
  const guavaField = document.getElementById("guavaField");
  const LOST = [6, 12, 17];
  if (guavaField) {
    for (let i = 0; i < 20; i++) {
      const slot = document.createElement("div");
      slot.className = "guava-slot";
      slot.innerHTML = `<img src="assets/guava_fresh.png" alt="Fresh guava" class="g-fresh"><img src="assets/guava_rotten.png" alt="Rotten guava" class="g-rotten">`;
      guavaField.appendChild(slot);
    }
  }
  function playGrid() {
    if (!guavaField) return;
    LOST.forEach((idx, n) => {
      timers.push(setTimeout(() => guavaField.children[idx].classList.add("lost"), 550 + n * 240));
    });
  }
  function resetGrid() {
    if (!guavaField) return;
    [...guavaField.children].forEach((s) => s.classList.remove("lost"));
  }

  /* ---------- 05 circuit ---------- */
  const CELLS = [[230, 380], [425, 575], [620, 770]];
  const Y = 230;
  const $ = (id) => document.getElementById(id);
  const platesG = $("plates");
  const plateEls = [];
  CELLS.forEach(([a, b]) => [a - 6, a + 6, b - 6, b + 6].forEach((x) => {
    const l = document.createElementNS("http://www.w3.org/2000/svg", "line");
    l.setAttribute("class", "plate");
    l.setAttribute("x1", x); l.setAttribute("x2", x);
    platesG.appendChild(l);
    plateEls.push(l);
  }));

  const zig = (x1, x2, y, amp) => {
    const n = 6, w = x2 - x1, lead = w * 0.14, seg = (w - 2 * lead) / n;
    let d = ` L${(x1 + lead).toFixed(1)} ${y}`;
    for (let i = 0; i < n; i++) d += ` L${(x1 + lead + seg * (i + 0.5)).toFixed(1)} ${y + (i % 2 ? amp : -amp)}`;
    return d + ` L${(x2 - lead).toFixed(1)} ${y} L${x2} ${y}`;
  };

  const state = { high: false, age: 0, view: "tissue" };

  function renderScience() {
    const a = state.age;
    const amp = 11 + a * 10;
    const len = 48 - a * 26;

    // 1. Tissue View update (staggered parenchyma cells)
    const intactOp = Math.max(0, 1 - a * 2);
    const degOp = a <= 0.5 ? a * 2 : Math.max(0.25, 1 - (a - 0.5) * 1.5);
    $("tCellsIntact").style.opacity = intactOp.toFixed(2);
    $("tCellsDegraded").style.opacity = degOp.toFixed(2);

    if (state.high) {
      $("tPathHigh").style.opacity = "1";
      $("tPathLowIntact").style.opacity = "0";
      $("tPathLowDegraded").style.opacity = "0";
    } else {
      $("tPathHigh").style.opacity = "0";
      $("tPathLowIntact").style.opacity = Math.max(0.12, 1 - a * 1.25).toFixed(2);
      $("tPathLowDegraded").style.opacity = (a > 0.35 ? (a - 0.35) / 0.65 : 0).toFixed(2);
    }

    // 2. Circuit Model update (parallel RC network)
    let main = `M80 ${Y}`;
    CELLS.forEach(([l, r]) => { main += ` L${l - 6} ${Y} L${l + 6} ${Y}` + zig(l + 6, r - 6, Y, amp) + ` L${r + 6} ${Y}`; });
    main += ` L920 ${Y}`;

    const YT = 84, YB = 376;
    const top = `M80 ${Y} H140 Q160 ${Y} 160 ${Y - 20} V${YT + 20} Q160 ${YT} 180 ${YT} L440 ${YT}` + zig(440, 560, YT, amp) + ` L820 ${YT} Q840 ${YT} 840 ${YT + 20} V${Y - 20} Q840 ${Y} 860 ${Y} H920`;
    const bot = `M80 ${Y} H140 Q160 ${Y} 160 ${Y + 20} V${YB - 20} Q160 ${YB} 180 ${YB} L440 ${YB}` + zig(440, 560, YB, amp) + ` L820 ${YB} Q840 ${YB} 840 ${YB - 20} V${Y + 20} Q840 ${Y} 860 ${Y} H920`;

    ["trMain", "flMain"].forEach((id) => $(id).setAttribute("d", main));
    ["trTop", "flTop"].forEach((id) => $(id).setAttribute("d", top));
    ["trBot", "flBot"].forEach((id) => $(id).setAttribute("d", bot));
    $("flStub").setAttribute("d", `M80 ${Y} L224 ${Y}`);

    plateEls.forEach((p) => {
      p.setAttribute("y1", Y - len / 2);
      p.setAttribute("y2", Y + len / 2);
      p.classList.toggle("hot", state.high);
    });

    document.querySelectorAll(".wall").forEach((w) => {
      w.style.strokeDasharray = a > 0.4 ? "10 7" : "none";
      w.style.strokeOpacity = (1 - a * 0.5).toFixed(2);
    });

    $("flMain").style.opacity = state.high ? 1 : 0;
    $("flTop").style.opacity = state.high ? 0.35 : 1;
    $("flBot").style.opacity = state.high ? 0.35 : 1;
    $("flStub").style.opacity = state.high ? 0 : 1;

    // 3. View & frequency button states
    const isTissue = state.view === "tissue";
    $("viewTissueBtn").classList.toggle("on", isTissue);
    $("viewCircuitBtn").classList.toggle("on", !isTissue);
    $("tissueSvg").classList.toggle("on", isTissue);
    $("circuitSvg").classList.toggle("on", !isTissue);
    $("keyTissue").style.display = isTissue ? "flex" : "none";
    $("keyCircuit").style.display = isTissue ? "none" : "flex";

    $("lowBtn").classList.toggle("on", !state.high);
    $("highBtn").classList.toggle("on", state.high);

    const day = 1 + Math.round(a * 10);
    $("day").textContent = `Day ${day}`;

    let cap = state.high
      ? "At 100 kHz the membrane is bypassed. Current flows straight through."
      : "At 1 kHz the membrane blocks the current. It flows around the cell.";
    if (a > 0.5) cap += " Aged tissue: less capacitance, more resistance.";
    $("cap").textContent = cap;
  }

  $("viewTissueBtn").addEventListener("click", () => { state.view = "tissue"; renderScience(); });
  $("viewCircuitBtn").addEventListener("click", () => { state.view = "circuit"; renderScience(); });
  $("lowBtn").addEventListener("click", () => { state.high = false; renderScience(); });
  $("highBtn").addEventListener("click", () => { state.high = true; renderScience(); });
  $("age").addEventListener("input", (e) => { state.age = Number(e.target.value) / 100; renderScience(); });
  renderScience();

  /* ---------- 07 literature switcher ---------- */
  const LIT_DATA = {
    p1: {
      venue: "[1] Tapadar & Adhikary · IEEE I2MTC (2023)",
      title: "Inductor-less Fractional-Order Low-Pass Notch Filter",
      metric: "105.8 dB",
      takeaway: "Combines an RC-ladder fractor with a grounded GIC (D-element) to reject 50/60 Hz interference and muscle noise in ECG signal conditioning.",
      s1: "Experimental: 75 dB @ 50 Hz",
      s2: "Tunable 35 Hz – 20 kHz · Q up to 127",
    },
    p2: {
      venue: "[2] Tapadar, Roy & Adhikary · IEEE TIM (2024)",
      title: "Modified Colpitts Oscillator with Lossy Fractor",
      metric: "r = 0.96",
      takeaway: "Replaces the ideal fractor with a lossy Cole [5] element so a disposable paper–urease biosensor shifts oscillation frequency linearly with concentration.",
      s1: "Range: 1 mg/dL – 1 g/dL",
      s2: "Sensitivity: −58 kHz / decade",
    },
    p3: {
      venue: "[4] Tapadar, Roy & Adhikary · IEEE Sensors Lett. (2024)",
      title: "FOCO for Chausa & Banganapalle Mango Classification",
      metric: "0.85 P/R",
      takeaway: "Models intact mango as an R–CPE Cole element inside the oscillator loop, separating both ripe stage and species via distinct frequency bands.",
      s1: "Precision/Recall: 0.83 (Chausa) · 0.85 (Banganapalle)",
      s2: "Ripening-hour correlation: r = −0.94",
    },
    p4: {
      venue: "[3] Tapadar, Roy & Adhikary · IEEE TIM (2025)",
      title: "Modified FOCO for Banana Ripe-Stage Detection",
      metric: "94.4% F1",
      takeaway: "Connects an intact banana directly as a lossy fractor; oscillation drops from ~111 kHz (Green) to ~30 kHz (Decay) across four ripening stages.",
      s1: "Stage classification: 94.4% F1",
      s2: "Optimal ripe-hours: 82.5% F1",
    },
    ours: {
      venue: "Our Foundational Step · 7th Semester (2026)",
      title: "Full 10-Point Cp–Rp Spectrum Before Oscillator Design",
      metric: "160 Sweeps",
      takeaway: "Before building a custom oscillator or ML model, we establish the verified multi-frequency impedance baseline directly on a calibrated SM6026 LCR meter.",
      s1: "Tomato: 100 readings (5 days)",
      s2: "Grape: 60 readings (11 days)",
    },
  };

  const litRows = [...document.querySelectorAll(".lit-row")];
  litRows.forEach((btn) => {
    btn.addEventListener("click", () => {
      const k = btn.dataset.lit;
      const d = LIT_DATA[k];
      if (!d) return;
      litRows.forEach((r) => r.classList.toggle("on", r === btn));
      Object.keys(LIT_DATA).forEach((key) => {
        const svg = $(`litViz-${key}`);
        if (svg) svg.classList.toggle("on", key === k);
      });
      $("litVenue").textContent = d.venue;
      $("litTitle").textContent = d.title;
      $("litMetric").textContent = d.metric;
      $("litTakeaway").textContent = d.takeaway;
      $("litStat1").textContent = d.s1;
      $("litStat2").textContent = d.s2;
    });
  });

  /* ---------- 09 specimen rig switcher (Tomato vs Grape) ---------- */
  function setRigSpecimen(mode) {
    const isTom = mode === "tomato";
    $("rigBtnTomato").classList.toggle("on", isTom);
    $("rigBtnGrape").classList.toggle("on", !isTom);
    $("cadTomato").classList.toggle("on", isTom);
    $("cadGrape").classList.toggle("on", !isTom);
    $("rigPhotosTomato").classList.toggle("on", isTom);
    $("rigPhotosGrape").classList.toggle("on", !isTom);
    $("cadFigLabel").textContent = isTom
      ? "FIG 09-A · EQUATORIAL SURFACE TOPOLOGY (TOMATO)"
      : "FIG 09-B · TAPE-STABILIZED CUTICLE TOPOLOGY (GRAPE)";
  }
  $("rigBtnTomato").addEventListener("click", () => setRigSpecimen("tomato"));
  $("rigBtnGrape").addEventListener("click", () => setRigSpecimen("grape"));

  /* ---------- 10 complex impedance phasor ---------- */
  const PHASOR_DATA = {
    1:   { cp: "2.350 nF",  rp: "18.13 kΩ", z: 17.513, zLbl: "17.51 kΩ", theta: -14.98, zp: 16.918, zpp: -4.528, d: "3.74" },
    3:   { cp: "1.638 nF",  rp: "15.51 kΩ", z: 13.986, zLbl: "13.99 kΩ", theta: -25.58, zp: 12.615, zpp: -6.040, d: "2.09" },
    5:   { cp: "1.374 nF",  rp: "13.96 kΩ", z: 11.955, zLbl: "11.96 kΩ", theta: -31.06, zp: 10.240, zpp: -6.169, d: "1.66" },
    100: { cp: "585.1 pF",  rp: "4.554 kΩ", z: 2.335,  zLbl: "2.34 kΩ",  theta: -59.15, zp: 1.197,  zpp: -2.005, d: "0.60" }
  };
  const phBtns = { 1: $("phF1"), 3: $("phF3"), 5: $("phF5"), 100: $("phF100") };

  function setPhasorFreq(freq) {
    const pt = PHASOR_DATA[freq];
    if (!pt) return;
    Object.entries(phBtns).forEach(([k, btn]) => btn.classList.toggle("on", Number(k) === freq));

    const ox = 205, oy = 58, scale = 15.0;
    const px = +(ox + pt.zp * scale).toFixed(1);
    const py = +(oy + Math.abs(pt.zpp) * scale).toFixed(1);

    $("phVec").setAttribute("x2", px);
    $("phVec").setAttribute("y2", py);
    $("phDot").setAttribute("cx", px);
    $("phDot").setAttribute("cy", py);

    $("phProjX").setAttribute("x2", px);
    $("phProjY").setAttribute("x1", px);
    $("phProjY").setAttribute("x2", px);
    $("phProjY").setAttribute("y2", py);

    const r = Math.min(46, Math.max(22, Math.hypot(px - ox, py - oy) * 0.45));
    const rad = Math.abs(pt.theta) * Math.PI / 180;
    const ax = +(ox + r * Math.cos(rad)).toFixed(1);
    const ay = +(oy + r * Math.sin(rad)).toFixed(1);
    $("phArc").setAttribute("d", `M ${+(ox + r).toFixed(1)} ${oy} A ${r} ${r} 0 0 1 ${ax} ${ay}`);

    const midX = (ox + px) / 2;
    const midY = (oy + py) / 2;
    if (freq === 100) {
      $("phLblTheta").setAttribute("x", 244);
      $("phLblTheta").setAttribute("y", 75);
      $("phLblZ").setAttribute("x", 244);
      $("phLblZ").setAttribute("y", 95);
      $("phLblZp").setAttribute("x", 226);
      $("phLblZp").setAttribute("y", 49);
      $("phLblZpp").setAttribute("x", 244);
      $("phLblZpp").setAttribute("y", 113);
    } else {
      $("phLblTheta").setAttribute("x", +(ox + r + 10).toFixed(1));
      $("phLblTheta").setAttribute("y", +(oy + Math.max(15, r * 0.48)).toFixed(1));
      $("phLblZ").setAttribute("x", +(midX - 18).toFixed(1));
      $("phLblZ").setAttribute("y", +(midY + 22).toFixed(1));
      $("phLblZp").setAttribute("x", +midX.toFixed(1));
      $("phLblZp").setAttribute("y", 49);
      $("phLblZpp").setAttribute("x", +(px + 9).toFixed(1));
      $("phLblZpp").setAttribute("y", +midY.toFixed(1));
    }
    $("phLblTheta").textContent = `θ = −${Math.abs(pt.theta).toFixed(2)}°`;
    $("phLblZ").textContent = `|Z| = ${pt.zLbl}`;
    $("phLblZp").textContent = `Z′ = ${pt.zp.toFixed(2)} kΩ`;
    $("phLblZpp").textContent = `Z″ = ${pt.zpp.toFixed(2)} kΩ`;

    $("phCp").textContent = pt.cp;
    $("phRp").textContent = pt.rp;
    $("phZmag").textContent = pt.zLbl;
  }

  Object.entries(phBtns).forEach(([k, btn]) => {
    btn.addEventListener("click", () => setPhasorFreq(Number(k)));
  });

  /* ---------- 11 tomato Cp & Rp infographic ---------- */
  const TOMATO_DATA = {
    t1: {
      name: "TOMATO 1",
      cp: [1313.80, 300.32, 218.39, 184.87, 141.51],
      rp: [30.54, 113.29, 121.95, 210.16, 289.29],
      cpMaxLabel: "1314 pF",
      rpMaxLabel: "289 kΩ",
      cpPct: "−89.2%",
      cpSub: "100 kHz: −96.9%",
      rpMult: "~9.5×",
      rpSub: "100 kHz: ~20× (+847%)",
      plateau: false,
      call: { x1: 184, y1: 106, x2: 225, y2: 82, tx: 232, t1: "OVERNIGHT −77.1% DROP", t2: "1313.8 → 300.3 pF (Day 1 → 2)" }
    },
    t2: {
      name: "TOMATO 2",
      cp: [241.60, 170.07, 167.84, 165.41, 92.81],
      rp: [201.63, 457.10, 471.84, 487.35, 911.17],
      cpMaxLabel: "242 pF",
      rpMaxLabel: "911 kΩ",
      cpPct: "−61.6%",
      cpSub: "100 kHz: −63.2%",
      rpMult: "~4.5×",
      rpSub: "100 kHz: ~3.4× (+352%)",
      plateau: true,
      call: { x1: 698, y1: 118, x2: 654, y2: 82, tx: 468, t1: "DAY 5 CELL BREAKDOWN", t2: "165.4 → 92.8 pF · Rₚ hits 911 kΩ" }
    }
  };
  const T11_XS = [94, 267, 440, 613, 786];
  const T11_BASE_Y = 204, T11_H = 158;
  let t11Key = "t1", t11Day = 1;
  let t11Key = "t1", t11Day = null;

  function renderT11Tip() {
    if (t11Day === null) {
      $("t11Tip").style.opacity = "0";
      $("t11ActiveGuide").style.opacity = "0";
      document.querySelectorAll(".t11-cday").forEach((el) => el.classList.remove("on"));
      return;
    }
    const d = TOMATO_DATA[t11Key];
    const x = T11_XS[t11Day];
    $("t11ActiveGuide").setAttribute("x1", x);
    $("t11ActiveGuide").setAttribute("x2", x);
    $("t11ActiveGuide").style.opacity = "0.45";
    $("t11TipTitle").textContent = `DAY ${t11Day + 1} · ${d.name}`;
    $("t11TipVals").textContent = `Cₚ ${d.cp[t11Day].toFixed(1)} pF · Rₚ ${d.rp[t11Day].toFixed(1)} kΩ`;
    const tipX = t11Day >= 3 ? x - 192 : x + 14;
    const tipY = t11Day === 0 ? 118 : (t11Day === 4 ? 122 : 138);
    $("t11Tip").setAttribute("transform", `translate(${tipX}, ${tipY})`);
    $("t11Tip").style.opacity = "1";
    document.querySelectorAll(".t11-cday").forEach((el, idx) => el.classList.toggle("on", idx === t11Day));
  }

  function renderTomato11(key) {
    t11Key = key;
    const d = TOMATO_DATA[key];
    $("t11Btn1").classList.toggle("on", key === "t1");
    $("t11Btn2").classList.toggle("on", key === "t2");

    const maxCp = Math.max(...d.cp), maxRp = Math.max(...d.rp);
    const cpPts = d.cp.map((v, i) => [T11_XS[i], +(T11_BASE_Y - (v / maxCp) * T11_H).toFixed(1)]);
    const rpPts = d.rp.map((v, i) => [T11_XS[i], +(T11_BASE_Y - (v / maxRp) * T11_H).toFixed(1)]);

    const polyCp = cpPts.map((p, i) => `${i === 0 ? "M" : "L"} ${p[0]} ${p[1]}`).join(" ");
    $("t11CpLine").setAttribute("d", polyCp);
    $("t11CpArea").setAttribute("d", `${polyCp} L ${T11_XS[4]} ${T11_BASE_Y} L ${T11_XS[0]} ${T11_BASE_Y} Z`);

    let rpPath = `M ${rpPts[0][0]} ${rpPts[0][1]}`;
    for (let i = 0; i < rpPts.length - 1; i++) {
      const mx = (rpPts[i][0] + rpPts[i + 1][0]) / 2;
      rpPath += ` C ${mx} ${rpPts[i][1]}, ${mx} ${rpPts[i + 1][1]}, ${rpPts[i + 1][0]} ${rpPts[i + 1][1]}`;
    }
    $("t11RpLine").setAttribute("d", rpPath);

    $("t11AxisCp").textContent = d.cpMaxLabel;
    $("t11AxisRp").textContent = d.rpMaxLabel;
    $("t11Band").setAttribute("opacity", d.plateau ? "1" : "0");
    $("t11BandLbl").setAttribute("opacity", d.plateau ? "1" : "0");

    $("t11CallLine").setAttribute("x1", d.call.x1);
    $("t11CallLine").setAttribute("y1", d.call.y1);
    $("t11CallLine").setAttribute("x2", d.call.x2);
    $("t11CallLine").setAttribute("y2", d.call.y2);
    $("t11CallT1").setAttribute("x", d.call.tx);
    $("t11CallT1").textContent = d.call.t1;
    $("t11CallT2").setAttribute("x", d.call.tx);
    $("t11CallT2").textContent = d.call.t2;

    $("t11CpDots").innerHTML = cpPts.map((p, i) =>
      `<circle cx="${p[0]}" cy="${p[1]}" r="4.6" fill="#B94A2C" stroke="#FBF7F0" stroke-width="1.8" data-day="${i}"/>`
    ).join("");
    $("t11RpDots").innerHTML = rpPts.map((p, i) =>
      `<circle cx="${p[0]}" cy="${p[1]}" r="4.6" fill="#3E5C47" stroke="#FBF7F0" stroke-width="1.8" data-day="${i}"/>`
    ).join("");

    const cWrap = $("t11Circles");
    cWrap.innerHTML = d.cp.map((v, i) => {
      const dia = +(Math.max(15, 48 * Math.sqrt(v / maxCp))).toFixed(1);
      return `<div class="t11-cday" data-day="${i}">
        <div class="t11-stem"><span class="t11-dot" style="width:${dia}px;height:${dia}px;"></span></div>
        <span class="t11-cval">${v.toFixed(0)} pF</span>
        <span class="t11-clbl">Day ${i + 1}</span>
      </div>`;
    }).join("");
    cWrap.querySelectorAll(".t11-cday").forEach((el) => {
      el.addEventListener("mouseenter", () => { t11Day = Number(el.dataset.day); renderT11Tip(); });
      el.addEventListener("click", () => { t11Day = Number(el.dataset.day); renderT11Tip(); });
    });

    $("t11KpiCp").textContent = d.cpPct;
    $("t11KpiCpSub").textContent = d.cpSub;
    $("t11KpiRp").textContent = d.rpMult;
    $("t11KpiRpSub").textContent = d.rpSub;
    renderT11Tip();
  }

  document.querySelectorAll(".t11-hit").forEach((r) => {
    r.addEventListener("mouseenter", () => { t11Day = Number(r.dataset.day); renderT11Tip(); });
    r.addEventListener("click", () => { t11Day = Number(r.dataset.day); renderT11Tip(); });
  });
  $("t11Svg").addEventListener("mouseleave", () => { t11Day = null; renderT11Tip(); });
  $("t11Circles").addEventListener("mouseleave", () => { t11Day = null; renderT11Tip(); });
  $("t11Btn1").addEventListener("click", () => renderTomato11("t1"));
  $("t11Btn2").addEventListener("click", () => renderTomato11("t2"));
  $("t11RawBtn").addEventListener("click", () => {
    const showRaw = !$("t11RawView").classList.contains("on");
    $("t11RawView").classList.toggle("on", showRaw);
    $("t11InfoView").classList.toggle("on", !showRaw);
    $("t11RawBtn").classList.toggle("on", showRaw);
    $("t11RawBtn").setAttribute("aria-pressed", showRaw ? "true" : "false");
  });
  renderTomato11("t1");

  /* ---------- 12 tomato |Z| unit-dot matrix & phase dial ---------- */
  const T12_Z1 = [29.61, 110.8, 120.3, 204.2, 280.2];
  const T12_Z2 = [192.8, 410.7, 422.4, 434.8, 804.6];
  const T12_THETA_100 = [-59.62, -75.54, -81.94, -75.54, -46.21];
  const T12_THETA_1K  = [-14.15, -12.07, -9.50, -13.72, -14.42];
  let t12ActiveDay = 4;

  function renderT12Dots() {
    const svg = $("t12DotsSvg");
    const centers = [68, 166, 264, 362, 460];
    const baseY = 248, unit = 40, pitch = 10.2, r = 4.1;
    let out = `
      <rect x="214" y="18" width="204" height="232" rx="6" fill="#3E5C47" fill-opacity="0.055"/>
      <text x="316" y="32" text-anchor="middle" font-size="8.5" font-weight="700" letter-spacing="0.1em" fill="#3E5C47">DAYS 2–4 · T2 PLATEAU (411–435 kΩ)</text>
      <line x1="28" y1="${baseY + 8}" x2="512" y2="${baseY + 8}" stroke="#CBBFA9" stroke-width="1.2"/>
    `;

    centers.forEach((cx, day) => {
      const isOn = day === t12ActiveDay;
      const n1 = Math.max(1, Math.round(T12_Z1[day] / unit));
      const n2 = Math.max(1, Math.round(T12_Z2[day] / unit));
      const x1 = cx - 12, x2 = cx + 12;

      out += `<rect x="${cx - 34}" y="38" width="68" height="218" rx="7" fill="${isOn ? "rgba(35,26,20,0.055)" : "transparent"}"/>`;

      for (let i = 0; i < n1; i++) {
        const cy = +(baseY - i * pitch).toFixed(1);
        const alpha = +(0.52 + 0.48 * ((i + 1) / n1)).toFixed(2);
        out += `<circle cx="${x1}" cy="${cy}" r="${r}" fill="#B94A2C" fill-opacity="${alpha}"/>`;
      }
      for (let i = 0; i < n2; i++) {
        const cy = +(baseY - i * pitch).toFixed(1);
        const alpha = +(0.48 + 0.52 * ((i + 1) / n2)).toFixed(2);
        out += `<circle cx="${x2}" cy="${cy}" r="${r}" fill="#3E5C47" fill-opacity="${alpha}"/>`;
      }

      const topY1 = +(baseY - (n1 - 1) * pitch - 11).toFixed(1);
      const topY2 = +(baseY - (n2 - 1) * pitch - 11).toFixed(1);
      out += `<text x="${x1}" y="${topY1}" text-anchor="middle" font-size="8.5" font-weight="700" fill="#B94A2C">${T12_Z1[day].toFixed(0)}</text>`;
      out += `<text x="${x2}" y="${topY2}" text-anchor="middle" font-size="8.5" font-weight="700" fill="#3E5C47">${T12_Z2[day].toFixed(0)}</text>`;
      out += `<text x="${cx}" y="274" text-anchor="middle" font-size="9.5" font-weight="${isOn ? "700" : "600"}" letter-spacing="0.06em" fill="${isOn ? "#231A14" : "#6B5E54"}">DAY ${day + 1}</text>`;
      out += `<rect class="t12-hit" data-day="${day}" x="${cx - 38}" y="24" width="76" height="256" fill="transparent" style="cursor:pointer;"/>`;
    });

    svg.innerHTML = out;
    svg.querySelectorAll(".t12-hit").forEach((el) => {
      el.addEventListener("mouseenter", () => { t12ActiveDay = Number(el.dataset.day); updateT12State(); });
      el.addEventListener("click", () => { t12ActiveDay = Number(el.dataset.day); updateT12State(); });
    });
  }

  function renderT12Phase() {
    const svg = $("t12PhaseSvg");
    const ox = 54, oy = 34, R = 148;
    const rad = (deg) => Math.abs(deg) * Math.PI / 180;
    let out = `
      <line x1="${ox}" y1="${oy}" x2="${ox + 266}" y2="${oy}" stroke="#9A8E83" stroke-width="1.2"/>
      <line x1="${ox}" y1="${oy}" x2="${ox}" y2="${oy + R + 24}" stroke="#9A8E83" stroke-width="1.2"/>
      <path d="M ${ox + R} ${oy} A ${R} ${R} 0 0 1 ${ox} ${oy + R}" fill="none" stroke="#E3DACB" stroke-width="1.5" stroke-dasharray="4 3"/>
      <path d="M ${ox + 88} ${oy} A 88 88 0 0 1 ${ox} ${oy + 88}" fill="none" stroke="#EFE8DA" stroke-width="1"/>
      <text x="${ox + 268}" y="${oy - 7}" text-anchor="end" font-size="8.5" font-weight="600" fill="#6B5E54">0° · RESISTIVE</text>
      <text x="${ox + 8}" y="${oy + R + 22}" font-size="8.5" font-weight="600" fill="#6B5E54">−90° · CAPACITIVE</text>
    `;

    // 1 kHz cluster wedge (-9.5° to -14.4°)
    const a1Start = rad(-9.5), a1End = rad(-14.42), r1 = 88;
    out += `<path d="M ${ox} ${oy} L ${(ox + r1 * Math.cos(a1Start)).toFixed(1)} ${(oy + r1 * Math.sin(a1Start)).toFixed(1)} A ${r1} ${r1} 0 0 1 ${(ox + r1 * Math.cos(a1End)).toFixed(1)} ${(oy + r1 * Math.sin(a1End)).toFixed(1)} Z" fill="#3E5C47" fill-opacity="0.18"/>`;
    out += `<text x="${ox + 96}" y="${oy + 22}" font-size="8.5" font-weight="600" fill="#3E5C47">1 kHz: −9.5° to −14.4°</text>`;

    // 100 kHz rays across Days 1-5
    T12_THETA_100.forEach((deg, day) => {
      const a = rad(deg);
      const px = +(ox + R * Math.cos(a)).toFixed(1);
      const py = +(oy + R * Math.sin(a)).toFixed(1);
      const isOn = day === t12ActiveDay;
      const isPeak = day === 2;
      const color = isOn ? "#B94A2C" : (isPeak ? "#3E5C47" : "#CBBFA9");
      out += `<line x1="${ox}" y1="${oy}" x2="${px}" y2="${py}" stroke="${color}" stroke-width="${isOn ? 2.4 : 1.3}" stroke-dasharray="${isOn ? "" : "3 3"}"/>`;
      out += `<circle cx="${px}" cy="${py}" r="${isOn ? 5.2 : 3.6}" fill="${color}" stroke="#FBF7F0" stroke-width="1.6"/>`;
    });

    // Fixed milestone tags for clarity + live active readout
    const curDeg = T12_THETA_100[t12ActiveDay];
    const ca = rad(curDeg);
    const cpx = +(ox + (R + 12) * Math.cos(ca)).toFixed(1);
    const cpy = +(oy + (R + 12) * Math.sin(ca)).toFixed(1);
    out += `<text x="${Math.min(220, cpx + 5)}" y="${Math.min(204, cpy + 4)}" font-size="10" font-weight="700" fill="#B94A2C">D${t12ActiveDay + 1}: ${curDeg.toFixed(1)}°</text>`;
    out += `<text x="234" y="102" font-size="8.5" font-weight="600" fill="#3E5C47">Day 3 peak: −81.9°</text>`;
    out += `<text x="234" y="117" font-size="8.5" font-weight="600" fill="#6B5E54">Day 5 drops: −46.2°</text>`;

    svg.innerHTML = out;
  }

  function updateT12State() {
    renderT12Dots();
    renderT12Phase();
    const m1 = (T12_Z1[t12ActiveDay] / T12_Z1[0]).toFixed(2);
    const m2 = (T12_Z2[t12ActiveDay] / T12_Z2[0]).toFixed(2);
    $("t12RDay").textContent = `DAY ${t12ActiveDay + 1}`;
    $("t12RVals").innerHTML = `T1: <b>${T12_Z1[t12ActiveDay].toFixed(1)} kΩ</b> (${m1}×) · T2: <b>${T12_Z2[t12ActiveDay].toFixed(1)} kΩ</b> (${m2}×) · θ<sub>100k</sub>: <b>${T12_THETA_100[t12ActiveDay].toFixed(1)}°</b>`;
  }

  $("t12RawBtn").addEventListener("click", () => {
    const showRaw = !$("t12RawView").classList.contains("on");
    $("t12RawView").classList.toggle("on", showRaw);
    $("t12InfoView").classList.toggle("on", !showRaw);
    $("t12RawBtn").classList.toggle("on", showRaw);
    $("t12RawBtn").setAttribute("aria-pressed", showRaw ? "true" : "false");
  });
  updateT12State();

  /* ---------- 13 grape 11-day two-regime infographic ---------- */
  const GRAPE_DATES = [
    { lbl: "19 NOV", day: 0,  cp: 1562.06, rp: 38.58,  z: 36.08 },
    { lbl: "20 NOV", day: 1,  cp: 2349.52, rp: 18.13,  z: 17.51 },
    { lbl: "23 NOV", day: 4,  cp: 1326.60, rp: 44.80,  z: 41.97 },
    { lbl: "25 NOV", day: 6,  cp: 1007.02, rp: 75.88,  z: 68.40 },
    { lbl: "26 NOV", day: 7,  cp: 857.75,  rp: 90.09,  z: 81.04 },
    { lbl: "30 NOV", day: 11, cp: 606.15,  rp: 146.25, z: 127.76 }
  ];
  const G13_X0 = 92, G13_SPAN = 696, G13_BASE = 202, G13_H = 156;
  let g13Idx = 2;
  let g13Idx = null;

  function renderGrape13() {
    const dyn = $("g13Dynamic");
    const maxCp = 2349.52, maxRp = 146.25;
    const pts = GRAPE_DATES.map((d) => {
      const x = +(G13_X0 + (d.day / 11) * G13_SPAN).toFixed(1);
      const yCp = +(G13_BASE - (d.cp / maxCp) * G13_H).toFixed(1);
      const yRp = +(G13_BASE - (d.rp / maxRp) * G13_H).toFixed(1);
      return { ...d, x, yCp, yRp };
    });

    const cpPoly = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.yCp}`).join(" ");
    const rpPoly = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.yRp}`).join(" ");

    let out = "";
    pts.forEach((p, i) => {
      const isOn = i === g13Idx;
      const isOn = g13Idx !== null && i === g13Idx;
      out += `<line x1="${p.x}" y1="30" x2="${p.x}" y2="${G13_BASE}" stroke="${isOn ? "#231A14" : "#E6DEC8"}" stroke-width="${isOn ? 1.3 : 1}" stroke-dasharray="${isOn ? "3 3" : "2 3"}" opacity="${isOn ? 0.55 : 1}"/>`;
      const xOff = i === 0 ? -12 : (i === 1 ? 10 : 0);
      out += `<text x="${p.x + xOff}" y="220" text-anchor="middle" font-size="9.2" font-weight="${isOn ? "700" : "600"}" fill="${isOn ? "#231A14" : "#6B5E54"}">${p.lbl}</text>`;
      out += `<text x="${p.x + xOff}" y="233" text-anchor="middle" font-size="8" fill="#9A8E83">D${p.day}</text>`;
    });

    out += `<path d="${cpPoly} L ${pts[5].x} ${G13_BASE} L ${pts[0].x} ${G13_BASE} Z" fill="url(#g13Hatch)"/>`;
    out += `<path d="${cpPoly}" fill="none" stroke="#B94A2C" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
    out += `<path d="${rpPoly}" fill="none" stroke="#3E5C47" stroke-width="2.7" stroke-linejoin="round" stroke-linecap="round"/>`;

    pts.forEach((p, i) => {
      const r = i === g13Idx ? 5.6 : 4.2;
      const isOn = g13Idx !== null && i === g13Idx;
      const r = isOn ? 5.6 : 4.2;
      out += `<circle cx="${p.x}" cy="${p.yCp}" r="${r}" fill="#B94A2C" stroke="#FBF7F0" stroke-width="1.8"/>`;
      out += `<circle cx="${p.x}" cy="${p.yRp}" r="${r}" fill="#3E5C47" stroke="#FBF7F0" stroke-width="1.8"/>`;
      out += `<rect class="g13-hit" data-i="${i}" x="${p.x - 28}" y="20" width="56" height="218" fill="transparent" style="cursor:pointer;"/>`;
    });

    dyn.innerHTML = out;
    const cur = pts[g13Idx];
    $("g13TipTitle").textContent = `${cur.lbl} · DAY ${cur.day}`;
    $("g13TipVals").textContent = `Cₚ ${cur.cp.toFixed(1)} pF · Rₚ ${cur.rp.toFixed(1)} kΩ · |Z| ${cur.z.toFixed(1)} kΩ`;
    const tipX = g13Idx >= 4 ? cur.x - 248 : Math.min(568, cur.x + 14);
    const tipY = g13Idx <= 1 ? 142 : (g13Idx === 5 ? 142 : 144);
    $("g13Tip").setAttribute("transform", `translate(${tipX}, ${tipY})`);
    if (g13Idx === null) {
      $("g13Tip").style.opacity = "0";
    } else {
      const cur = pts[g13Idx];
      $("g13TipTitle").textContent = `${cur.lbl} · DAY ${cur.day}`;
      $("g13TipVals").textContent = `Cₚ ${cur.cp.toFixed(1)} pF · Rₚ ${cur.rp.toFixed(1)} kΩ · |Z| ${cur.z.toFixed(1)} kΩ`;
      const tipX = g13Idx >= 4 ? cur.x - 248 : Math.min(568, cur.x + 14);
      const tipY = g13Idx <= 1 ? 142 : (g13Idx === 5 ? 142 : 144);
      $("g13Tip").setAttribute("transform", `translate(${tipX}, ${tipY})`);
      $("g13Tip").style.opacity = "1";
    }

    dyn.querySelectorAll(".g13-hit").forEach((el) => {
      el.addEventListener("mouseenter", () => { g13Idx = Number(el.dataset.i); renderGrape13(); });
      el.addEventListener("click", () => { g13Idx = Number(el.dataset.i); renderGrape13(); });
    });
  }
  $("g13Svg").addEventListener("mouseleave", () => { g13Idx = null; renderGrape13(); });

  $("g13RawBtn").addEventListener("click", () => {
    const showRaw = !$("g13RawView").classList.contains("on");
    $("g13RawView").classList.toggle("on", showRaw);
    $("g13InfoView").classList.toggle("on", !showRaw);
    $("g13RawBtn").classList.toggle("on", showRaw);
    $("g13RawBtn").setAttribute("aria-pressed", showRaw ? "true" : "false");
  });
  renderGrape13();

  /* ---------- 14 frequency dispersion slopegraph ---------- */
  const DISP_DATA = {
    grape: {
      sub: "Grape · 20 Nov vs. 30 Nov",
      freshLbl: "20 Nov",
      agedLbl: "30 Nov",
      f1: 17.51, f100: 2.34,
      a1: 127.76, a100: 6.20,
      summary: "Fresh drops <b>−86.6%</b> (17.5 → 2.34 kΩ) · Aged drops <b>−95.1%</b> (127.8 → 6.20 kΩ)"
    },
    t1: {
      sub: "Tomato 1 (Big) · Day 1 vs. Day 5",
      freshLbl: "Day 1",
      agedLbl: "Day 5",
      f1: 29.61, f100: 3.83,
      a1: 280.2, a100: 104.7,
      summary: "Day 1 drops <b>−87.1%</b> (29.6 → 3.83 kΩ) · Day 5 drops <b>−62.6%</b> (280.2 → 104.7 kΩ)"
    },
    t2: {
      sub: "Tomato 2 (Hard) · Day 1 vs. Day 5",
      freshLbl: "Day 1",
      agedLbl: "Day 5",
      f1: 192.8, f100: 12.79,
      a1: 804.6, a100: 35.15,
      summary: "Day 1 drops <b>−93.4%</b> (192.8 → 12.8 kΩ) · Day 5 drops <b>−95.6%</b> (804.6 → 35.2 kΩ)"
    }
  };
  const d14Btns = { grape: $("d14BtnGrape"), t1: $("d14BtnT1"), t2: $("d14BtnT2") };

  function renderDispersion14(key) {
    const d = DISP_DATA[key];
    if (!d) return;
    Object.entries(d14Btns).forEach(([k, btn]) => btn.classList.toggle("on", k === key));
    $("d14Sub").textContent = d.sub;
    $("d14RVals").innerHTML = d.summary;

    const xL = 142, xR = 442, yTop = 44, yBot = 268;
    const yLog = (val) => +(yBot - (Math.log10(val) / 3) * (yBot - yTop)).toFixed(1);
    const fyL = yLog(d.f1), fyR = yLog(d.f100);
    const ayL = yLog(d.a1), ayR = yLog(d.a100);

    const svg = $("d14Svg");
    let out = `
      <rect x="238" y="24" width="110" height="252" rx="5" fill="#9A8E83" fill-opacity="0.09" stroke="#CBBFA9" stroke-dasharray="3 3"/>
      <text x="293" y="41" text-anchor="middle" font-size="8.6" font-weight="700" letter-spacing="0.08em" fill="#6B5E54">5–100 kHz</text>
      <text x="293" y="53" text-anchor="middle" font-size="8" fill="#9A8E83">UNMEASURED</text>
    `;

    [1, 10, 100, 1000].forEach((tick) => {
      const y = yLog(tick);
      out += `<line x1="62" y1="${y}" x2="504" y2="${y}" stroke="${tick === 1 ? "#CBBFA9" : "#EFE8DA"}" stroke-width="${tick === 1 ? 1.2 : 1}"/>`;
      out += `<text x="54" y="${y + 3}" text-anchor="end" font-size="9" fill="#9A8E83">${tick >= 1000 ? "1 MΩ" : tick + " kΩ"}</text>`;
    });

    out += `<line x1="${xL}" y1="32" x2="${xL}" y2="274" stroke="#D8CEBE" stroke-width="1.1"/>`;
    out += `<line x1="${xR}" y1="32" x2="${xR}" y2="274" stroke="#D8CEBE" stroke-width="1.1"/>`;
    out += `<text x="${xL}" y="296" text-anchor="middle" font-size="10" font-weight="700" letter-spacing="0.06em" fill="#231A14">1.0 kHz</text>`;
    out += `<text x="${xR}" y="296" text-anchor="middle" font-size="10" font-weight="700" letter-spacing="0.06em" fill="#231A14">100.0 kHz</text>`;

    // Slopes (Fresh green, Aged terracotta)
    out += `<line x1="${xL}" y1="${fyL}" x2="${xR}" y2="${fyR}" stroke="#3E5C47" stroke-width="2.6" stroke-linecap="round"/>`;
    out += `<line x1="${xL}" y1="${ayL}" x2="${xR}" y2="${ayR}" stroke="#B94A2C" stroke-width="2.8" stroke-linecap="round"/>`;

    out += `<circle cx="${xL}" cy="${fyL}" r="5" fill="#3E5C47" stroke="#FBF7F0" stroke-width="2"/>`;
    out += `<circle cx="${xR}" cy="${fyR}" r="5" fill="#3E5C47" stroke="#FBF7F0" stroke-width="2"/>`;
    out += `<circle cx="${xL}" cy="${ayL}" r="5" fill="#B94A2C" stroke="#FBF7F0" stroke-width="2"/>`;
    out += `<circle cx="${xR}" cy="${ayR}" r="5" fill="#B94A2C" stroke="#FBF7F0" stroke-width="2"/>`;

    // End labels
    out += `<text x="${xL - 10}" y="${ayL + 4}" text-anchor="end" font-size="9.5" font-weight="700" fill="#B94A2C">${d.agedLbl}: ${d.a1.toFixed(1)}</text>`;
    out += `<text x="${xL - 10}" y="${fyL + 4}" text-anchor="end" font-size="9.5" font-weight="700" fill="#3E5C47">${d.freshLbl}: ${d.f1.toFixed(1)}</text>`;
    out += `<text x="${xR + 10}" y="${ayR + 4}" text-anchor="start" font-size="9.5" font-weight="700" fill="#B94A2C">${d.a100.toFixed(1)} kΩ</text>`;
    out += `<text x="${xR + 10}" y="${fyR + 4}" text-anchor="start" font-size="9.5" font-weight="700" fill="#3E5C47">${d.f100.toFixed(2)} kΩ</text>`;

    svg.innerHTML = out;
  }

  Object.entries(d14Btns).forEach(([k, btn]) => {
    btn.addEventListener("click", () => renderDispersion14(k));
  });
  $("d14RawBtn").addEventListener("click", () => {
    const showRaw = !$("d14RawView").classList.contains("on");
    $("d14RawView").classList.toggle("on", showRaw);
    $("d14InfoView").classList.toggle("on", !showRaw);
    $("d14RawBtn").classList.toggle("on", showRaw);
    $("d14RawBtn").setAttribute("aria-pressed", showRaw ? "true" : "false");
  });
  renderDispersion14("grape");

  /* ---------- 15 cross-produce row spotlight ---------- */
  document.querySelectorAll(".s-synth .syn-row").forEach((row) => {
    row.addEventListener("click", () => {
      row.classList.toggle("pinned");
    });
  });

  /* ---------- 17 limitations -> roadmap spotlight rows ---------- */
  document.querySelectorAll(".s-road19 .road-row").forEach((row) => {
    row.addEventListener("click", () => {
      row.classList.toggle("pinned");
    });
  });

  /* ---------- slide hooks ---------- */
  function onEnter(i) { if (slides[i].id === "problem") playGrid(); }
  function onLeave(i) {
    if (slides[i].id === "problem") {
      timers.splice(0).forEach(clearTimeout);
      setTimeout(resetGrid, 300);
    }
  }

  sync();
});
