/**
 * Multi-Scene Interactive 3D Architectural Canvas Engine
 * Zero external dependencies — runs 100% locally and offline.
 *
 * Scenes:
 *  - #hero-3d-canvas     : Geodesic lattice sphere + orbital rings + undulating horizon grid + drag-to-orbit + click pulse
 *  - #skills-3d-canvas   : Interactive 3D Torus Knot / neural wireframe sculpture
 *  - #rooh-3d-canvas     : Orbiting 3D ecosystem nodes & ring tracks inside ROOH showcase
 *  - #strengths-3d-canvas: Floating 3D polyhedra constellation (octahedra & tetrahedra)
 *  - #contact-3d-canvas  : Rotating Fibonacci signal sphere reacting to pointer
 *
 * Performance & Accessibility:
 *  - IntersectionObserver pauses offscreen canvases automatically.
 *  - Tab visibility pauses loops in background tabs.
 *  - Caps devicePixelRatio at 2 and scales particle count on mobile.
 *  - Full prefers-reduced-motion support + live On/Off toggle.
 */

(function () {
  "use strict";

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let globalEnabled = !prefersReducedMotion;
  const instances = [];

  /* ---- 3D Vector & Projection Math ---- */
  const rotX = (p, a) => {
    const c = Math.cos(a), s = Math.sin(a);
    return { x: p.x, y: p.y * c - p.z * s, z: p.y * s + p.z * c };
  };
  const rotY = (p, a) => {
    const c = Math.cos(a), s = Math.sin(a);
    return { x: p.x * c + p.z * s, y: p.y, z: -p.x * s + p.z * c };
  };
  const rotZ = (p, a) => {
    const c = Math.cos(a), s = Math.sin(a);
    return { x: p.x * c - p.y * s, y: p.x * s + p.y * c, z: p.z };
  };
  const project = (p, fov, cx, cy, viewerZ) => {
    const denom = viewerZ + p.z;
    if (denom <= 25) return null;
    const scale = fov / denom;
    return { x: cx + p.x * scale, y: cy + p.y * scale, scale, z: p.z };
  };

  /* Helper to attach responsive canvas + visibility pausing */
  function createController(canvas, host, drawCallback, setupCallback, alwaysVisibleStart) {
    const ctx = canvas.getContext("2d");
    if (!ctx || !host) return null;

    let w = 0, h = 0, dpr = 1;
    let visible = Boolean(alwaysVisibleStart);
    let rafId = null;

    function resize() {
      const rect = host.getBoundingClientRect();
      w = Math.max(260, Math.floor(rect.width));
      h = Math.max(220, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (setupCallback) setupCallback(w, h);
    }

    function drawFrame() {
      drawCallback(ctx, w, h);
    }

    function loop() {
      if (!visible || !globalEnabled || document.hidden) {
        rafId = null;
        return;
      }
      drawFrame();
      rafId = window.requestAnimationFrame(loop);
    }

    function start() {
      if (!globalEnabled) {
        drawFrame();
        return;
      }
      if (!rafId && visible && !document.hidden) {
        rafId = window.requestAnimationFrame(loop);
      }
    }

    function stop() {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    resize();
    window.addEventListener("resize", () => {
      resize();
      if (!rafId) drawFrame();
    });

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(
        (entries) => {
          visible = entries[0].isIntersecting;
          if (visible) start();
          else stop();
        },
        { threshold: 0.01 }
      ).observe(host);
    }

    drawFrame();
    if (visible) start();
    return { start, stop, drawFrame };
  }

  /* ---- Build Geodesic Sphere ---- */
  function createGeodesicMesh(radius) {
    const phi = (1 + Math.sqrt(5)) / 2;
    const raw = [
      [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
      [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
      [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1],
    ].map(([x, y, z]) => {
      const len = Math.hypot(x, y, z);
      return { x: (x / len) * radius, y: (y / len) * radius, z: (z / len) * radius };
    });
    const faces = [
      [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
      [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
      [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
      [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
    ];
    const verts = raw.slice();
    const cache = new Map();
    const mid = (a, b) => {
      const k = a < b ? `${a}_${b}` : `${b}_${a}`;
      if (cache.has(k)) return cache.get(k);
      const va = verts[a], vb = verts[b];
      const mx = (va.x + vb.x) / 2, my = (va.y + vb.y) / 2, mz = (va.z + vb.z) / 2;
      const len = Math.hypot(mx, my, mz);
      const idx = verts.length;
      verts.push({ x: (mx / len) * radius, y: (my / len) * radius, z: (mz / len) * radius });
      cache.set(k, idx);
      return idx;
    };
    const edgeSet = new Set();
    const edges = [];
    const addE = (a, b) => {
      const k = a < b ? `${a}_${b}` : `${b}_${a}`;
      if (edgeSet.has(k)) return;
      edgeSet.add(k);
      edges.push([a, b]);
    };
    faces.forEach(([a, b, c]) => {
      const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
      [[a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]].forEach(([p, q, r]) => {
        addE(p, q); addE(q, r); addE(r, p);
      });
    });
    return { verts, edges };
  }

  /* =========================================================================
     SCENE 1: HERO GEODESIC + HORIZON GRID + CONSTELLATION + DRAG & PULSE
     ========================================================================= */
  function initHeroScene(canvas) {
    const host = canvas.closest(".hero") || canvas.parentElement;
    if (!host) return null;

    let mesh = createGeodesicMesh(220);
    let particles = [];
    let angleY = -0.35, angleX = 0.22;
    let targetOX = 0, targetOY = 0;
    let velX = 0.0014, velY = 0.0022;
    let px = -9999, py = -9999, pActive = false;
    let dragging = false, lastX = 0, lastY = 0, time = 0;
    let ripple = { active: false, x: 0, y: 0, r: 0, alpha: 0 };

    function setup(w) {
      const mobile = w < 760;
      mesh = createGeodesicMesh(mobile ? 145 : Math.min(255, Math.max(195, w * 0.18)));
      const count = mobile ? 36 : 82;
      particles = Array.from({ length: count }, (_, i) => ({
        x: (Math.random() - 0.5) * (mobile ? 460 : 1200),
        y: (Math.random() - 0.5) * 480,
        z: (Math.random() - 0.5) * 620,
        vx: (Math.random() - 0.5) * 0.24,
        vy: (Math.random() - 0.5) * 0.16,
        vz: (Math.random() - 0.5) * 0.22,
        size: 1.2 + Math.random() * 2.1,
        em: i % 3 === 0,
      }));
    }

    host.addEventListener("pointermove", (e) => {
      const rect = host.getBoundingClientRect();
      px = e.clientX - rect.left;
      py = e.clientY - rect.top;
      pActive = true;
      targetOX = ((py / rect.height) * 2 - 1) * 0.25;
      targetOY = ((px / rect.width) * 2 - 1) * 0.36;
      if (dragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        angleY += dx * 0.0065;
        angleX += dy * 0.0055;
        velY = dx * 0.00055;
        velX = dy * 0.00045;
        lastX = e.clientX;
        lastY = e.clientY;
      }
    }, { passive: true });

    host.addEventListener("pointerdown", (e) => {
      if (e.target.closest("a, button, input, textarea, select, .portrait-frame")) return;
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      const rect = host.getBoundingClientRect();
      ripple = { active: true, x: e.clientX - rect.left, y: e.clientY - rect.top, r: 0, alpha: 0.62 };
    }, { passive: true });

    window.addEventListener("pointerup", () => { dragging = false; }, { passive: true });
    host.addEventListener("pointerleave", () => {
      dragging = false; pActive = false; targetOX = 0; targetOY = 0;
    }, { passive: true });

    return createController(canvas, host, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const mobile = w < 760;
      time += globalEnabled ? 0.011 : 0;

      const scrollShift = Math.min(1, window.scrollY / Math.max(h, 600));
      const fov = mobile ? 520 : 680;
      const viewerZ = 560 + scrollShift * 145;
      const cx = mobile ? w * 0.5 : w * 0.69;
      const cy = mobile ? h * 0.44 : h * 0.5;

      if (globalEnabled && !dragging) {
        angleY += 0.0022 + velY * 0.14;
        angleX += velX * 0.08;
        velX *= 0.96;
        velY *= 0.96;
      }

      const rx = angleX + targetOX + scrollShift * 0.35 + Math.sin(time * 0.6) * 0.04;
      const ry = angleY + targetOY + scrollShift * 0.55;

      // 1) Undulating 3D horizon wave grid
      const cols = mobile ? 10 : 16, rows = 8, spacing = 80;
      const gridY = mobile ? 195 : 225;
      const g = [];
      for (let r = 0; r < rows; r++) {
        g[r] = [];
        for (let c = 0; c < cols; c++) {
          const gx = (c - (cols - 1) / 2) * spacing;
          const gz = (r - 1) * spacing + 140;
          const wave = Math.sin(c * 0.52 + time * 1.1) * Math.cos(r * 0.5 + time * 0.9) * 15;
          let pt = rotY({ x: gx, y: gridY + wave, z: gz }, targetOY * 0.35);
          pt = rotX(pt, 0.24 + targetOX * 0.18);
          g[r][c] = project(pt, fov, w * 0.5, h * 0.52, viewerZ + 90);
        }
      }
      ctx.lineWidth = 0.8;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const p1 = g[r][c];
          if (!p1) continue;
          const fade = Math.max(0, 1 - r / rows) * 0.15;
          if (c + 1 < cols && g[r][c + 1]) {
            ctx.strokeStyle = `rgba(111, 212, 174, ${fade.toFixed(3)})`;
            ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(g[r][c + 1].x, g[r][c + 1].y); ctx.stroke();
          }
          if (r + 1 < rows && g[r + 1][c]) {
            ctx.strokeStyle = `rgba(0, 168, 107, ${(fade * 0.72).toFixed(3)})`;
            ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(g[r + 1][c].x, g[r + 1][c].y); ctx.stroke();
          }
        }
      }

      // 2) Ambient constellation field + pointer filaments
      const ppList = [];
      for (let i = 0; i < particles.length; i++) {
        const pt = particles[i];
        if (globalEnabled) {
          pt.x += pt.vx; pt.y += pt.vy; pt.z += pt.vz;
          if (Math.abs(pt.x) > 610) pt.vx *= -1;
          if (Math.abs(pt.y) > 280) pt.vy *= -1;
          if (Math.abs(pt.z) > 330) pt.vz *= -1;
        }
        let rp = rotY(pt, ry * 0.32);
        rp = rotX(rp, rx * 0.25);
        const pp = project(rp, fov, w * 0.5, h * 0.5, viewerZ);
        if (pp) ppList.push({ ...pp, size: pt.size, em: pt.em });
      }
      const maxD = mobile ? 95 : 142;
      for (let i = 0; i < ppList.length; i++) {
        const a = ppList[i];
        for (let j = i + 1; j < ppList.length; j++) {
          const b = ppList[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < maxD) {
            const al = Math.min(0.18, (1 - d / maxD) * 0.14 * Math.min(a.scale, b.scale));
            ctx.strokeStyle = `rgba(111, 212, 174, ${al.toFixed(3)})`;
            ctx.lineWidth = 0.7;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
        }
        if (pActive && !mobile) {
          const pd = Math.hypot(a.x - px, a.y - py);
          if (pd < 165) {
            ctx.strokeStyle = `rgba(0, 196, 126, ${((1 - pd / 165) * 0.32).toFixed(3)})`;
            ctx.lineWidth = 0.95;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(px, py); ctx.stroke();
          }
        }
      }
      ppList.forEach((p) => {
        const al = Math.max(0.14, Math.min(0.75, (p.scale - 0.55) * 0.72));
        ctx.fillStyle = p.em ? `rgba(0, 204, 130, ${al.toFixed(3)})` : `rgba(244, 248, 246, ${(al * 0.58).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.9, p.size * p.scale * 0.86), 0, Math.PI * 2); ctx.fill();
      });

      // 3) Twin orbital gyroscope rings
      const baseR = mobile ? 145 : Math.min(255, Math.max(195, w * 0.18));
      [1.24, 1.48].forEach((mult, idx) => {
        const R = baseR * mult;
        ctx.beginPath();
        for (let s = 0; s <= 72; s++) {
          const t = (s / 72) * Math.PI * 2;
          let rp = { x: Math.cos(t) * R, y: Math.sin(t) * R * 0.16, z: Math.sin(t) * R };
          rp = rotZ(rp, idx === 0 ? 0.38 : -0.46);
          rp = rotY(rp, ry * (idx === 0 ? 0.92 : -0.68));
          rp = rotX(rp, rx * 0.75 + 0.26);
          const pp = project(rp, fov, cx, cy, viewerZ);
          if (!pp) continue;
          if (s === 0) ctx.moveTo(pp.x, pp.y); else ctx.lineTo(pp.x, pp.y);
        }
        ctx.strokeStyle = idx === 0 ? "rgba(0, 168, 107, 0.27)" : "rgba(111, 212, 174, 0.14)";
        ctx.lineWidth = idx === 0 ? 1.15 : 0.85;
        ctx.stroke();
      });

      // 4) Geodesic architectural mesh
      const pv = mesh.verts.map((v) => {
        let p = rotX(rotY(v, ry), rx);
        const raw = project(p, fov, cx, cy, viewerZ);
        if (ripple.active && raw) {
          const d = Math.hypot(raw.x - ripple.x, raw.y - ripple.y);
          const band = Math.exp(-Math.pow((d - ripple.r) / 48, 2));
          if (band > 0.05) {
            const push = band * ripple.alpha * 24;
            p = { x: p.x + (p.x / 200) * push, y: p.y + (p.y / 200) * push, z: p.z + (p.z / 200) * push };
          }
        }
        return project(p, fov, cx, cy, viewerZ);
      });

      const edges = mesh.edges
        .map(([a, b]) => (pv[a] && pv[b] ? { pa: pv[a], pb: pv[b], z: (pv[a].z + pv[b].z) / 2 } : null))
        .filter(Boolean)
        .sort((a, b) => b.z - a.z);

      edges.forEach(({ pa, pb, z }) => {
        const n = Math.max(0, Math.min(1, 1 - (z + 250) / 520));
        ctx.strokeStyle = `rgba(111, 212, 174, ${(0.05 + n * 0.28).toFixed(3)})`;
        ctx.lineWidth = 0.65 + n * 0.8;
        ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
      });

      pv.forEach((p, i) => {
        if (!p) return;
        const n = Math.max(0, Math.min(1, 1 - (p.z + 250) / 520));
        if (n < 0.2) return;
        ctx.fillStyle = i % 2 === 0
          ? `rgba(0, 204, 130, ${(n * 0.78).toFixed(3)})`
          : `rgba(248, 249, 250, ${(n * 0.45).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, 1.1 + n * 2.2, 0, Math.PI * 2); ctx.fill();
      });

      // 5) Click impulse ring
      if (ripple.active) {
        ctx.strokeStyle = `rgba(0, 204, 130, ${(ripple.alpha * 0.6).toFixed(3)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(ripple.x, ripple.y, ripple.r, 0, Math.PI * 2); ctx.stroke();
        ripple.r += 10;
        ripple.alpha *= 0.945;
        if (ripple.alpha < 0.02) ripple.active = false;
      }
    }, setup, true);
  }

  /* =========================================================================
     SCENE 2: SKILLS 3D TORUS KNOT (p=2, q=3 Parametric Mathematical Sculpture)
     ========================================================================= */
  function initTorusKnotScene(canvas) {
    const host = canvas.parentElement;
    if (!host) return null;

    let time = 0, mx = 0, my = 0, tmx = 0, tmy = 0;
    const pts = [];
    const steps = 160;
    for (let i = 0; i < steps; i++) {
      const t = (i / steps) * Math.PI * 2;
      const p = 2, q = 3;
      const r = Math.cos(q * t) + 2;
      pts.push({
        x: r * Math.cos(p * t),
        y: r * Math.sin(p * t),
        z: -Math.sin(q * t) * 1.15,
      });
    }

    host.addEventListener("pointermove", (e) => {
      const rect = host.getBoundingClientRect();
      tmx = ((e.clientX - rect.left) / rect.width - 0.5) * 0.6;
      tmy = ((e.clientY - rect.top) / rect.height - 0.5) * 0.5;
    }, { passive: true });
    host.addEventListener("pointerleave", () => { tmx = 0; tmy = 0; }, { passive: true });

    return createController(canvas, host, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      time += globalEnabled ? 0.006 : 0;
      mx += (tmx - mx) * 0.07;
      my += (tmy - my) * 0.07;

      const scale = Math.min(w, h) * 0.145;
      const cx = w < 760 ? w * 0.5 : w * 0.84;
      const cy = h * 0.5;

      const proj = pts.map((pt) => {
        let p = { x: pt.x * scale, y: pt.y * scale, z: pt.z * scale };
        p = rotY(p, time + mx);
        p = rotX(p, 0.55 + my + Math.sin(time * 0.7) * 0.15);
        return project(p, 720, cx, cy, 620);
      });

      // Continuous flowing ribbon strands
      for (let i = 0; i < proj.length; i++) {
        const a = proj[i], b = proj[(i + 1) % proj.length];
        if (!a || !b) continue;
        const n = Math.max(0.08, Math.min(1, 1 - (a.z + scale * 2) / (scale * 5)));
        ctx.strokeStyle = i % 3 === 0
          ? `rgba(0, 186, 118, ${(n * 0.34).toFixed(3)})`
          : `rgba(111, 212, 174, ${(n * 0.22).toFixed(3)})`;
        ctx.lineWidth = 0.8 + n * 1.1;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();

        // Cross-harmonic filament connecting opposing phase points
        if (i % 4 === 0) {
          const c = proj[(i + Math.floor(steps / 3)) % proj.length];
          if (c) {
            ctx.strokeStyle = `rgba(0, 168, 107, ${(n * 0.09).toFixed(3)})`;
            ctx.lineWidth = 0.6;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.stroke();
          }
        }
      }

      // Highlight glowing nodes along the knot
      proj.forEach((p, i) => {
        if (!p || i % 5 !== 0) return;
        const n = Math.max(0.15, Math.min(1, 1 - (p.z + scale * 2) / (scale * 5)));
        ctx.fillStyle = i % 10 === 0
          ? `rgba(0, 212, 134, ${(n * 0.68).toFixed(3)})`
          : `rgba(248, 249, 250, ${(n * 0.42).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, 1.4 + n * 1.8, 0, Math.PI * 2); ctx.fill();
      });
    }, null, false);
  }

  /* =========================================================================
     SCENE 3: ROOH 3D ORBITAL ECOSYSTEM (Inside Flagship Card Visual Panel)
     ========================================================================= */
  function initRoohOrbitScene(canvas) {
    const host = canvas.parentElement;
    if (!host) return null;

    let time = 0, mx = 0, my = 0, tmx = 0, tmy = 0;
    const labels = ["Identity", "Records", "Care", "QR ID", "Market", "Equine", "Vet", "Community"];
    const nodes = labels.map((label, i) => ({
      label,
      angle: (i / labels.length) * Math.PI * 2,
      tilt: (i % 2 === 0 ? 1 : -1) * 0.35 + (i % 3) * 0.12,
      orbit: 1 + (i % 2) * 0.24,
    }));

    host.addEventListener("pointermove", (e) => {
      const rect = host.getBoundingClientRect();
      tmx = ((e.clientX - rect.left) / rect.width - 0.5) * 0.65;
      tmy = ((e.clientY - rect.top) / rect.height - 0.5) * 0.5;
    }, { passive: true });
    host.addEventListener("pointerleave", () => { tmx = 0; tmy = 0; }, { passive: true });

    return createController(canvas, host, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      time += globalEnabled ? 0.0085 : 0;
      mx += (tmx - mx) * 0.08;
      my += (tmy - my) * 0.08;

      const cx = w * 0.5, cy = h * 0.52;
      const baseR = Math.min(w, h) * 0.33;

      // Subtle starfield dust
      for (let i = 0; i < 18; i++) {
        const sx = ((i * 73) % 100) / 100 * w;
        const sy = ((i * 41 + 19) % 100) / 100 * h;
        ctx.fillStyle = "rgba(111, 212, 174, 0.18)";
        ctx.beginPath(); ctx.arc(sx, sy, 1, 0, Math.PI * 2); ctx.fill();
      }

      // Draw 3 tilted 3D orbital rings
      [0.98, 1.24, 1.48].forEach((mult, idx) => {
        ctx.beginPath();
        for (let s = 0; s <= 64; s++) {
          const t = (s / 64) * Math.PI * 2;
          let p = { x: Math.cos(t) * baseR * mult, y: Math.sin(t) * baseR * 0.14 * mult, z: Math.sin(t) * baseR * mult };
          p = rotZ(p, idx === 0 ? 0.35 : idx === 1 ? -0.45 : 0.05);
          p = rotY(p, time * (idx === 1 ? -0.5 : 0.4) + mx);
          p = rotX(p, 0.36 + my);
          const pp = project(p, 520, cx, cy, 480);
          if (!pp) continue;
          if (s === 0) ctx.moveTo(pp.x, pp.y); else ctx.lineTo(pp.x, pp.y);
        }
        ctx.strokeStyle = idx === 0 ? "rgba(0, 186, 118, 0.34)" : "rgba(111, 212, 174, 0.16)";
        ctx.lineWidth = idx === 0 ? 1.1 : 0.8;
        ctx.stroke();
      });

      // Compute orbiting node positions
      const projNodes = nodes.map((n, idx) => {
        const a = n.angle + time * (idx % 2 === 0 ? 0.8 : -0.58);
        let p = { x: Math.cos(a) * baseR * n.orbit, y: Math.sin(a * 2) * 18, z: Math.sin(a) * baseR * n.orbit };
        p = rotZ(p, n.tilt);
        p = rotY(p, mx);
        p = rotX(p, 0.34 + my);
        return { label: n.label, pp: project(p, 520, cx, cy, 480) };
      }).filter((x) => x.pp);

      // Connect nodes to core center
      projNodes.forEach(({ pp }) => {
        const n = Math.max(0.15, Math.min(1, 1 - (pp.z + baseR) / (baseR * 2.5)));
        ctx.strokeStyle = `rgba(0, 168, 107, ${(0.1 + n * 0.25).toFixed(3)})`;
        ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(pp.x, pp.y); ctx.stroke();
      });

      // Central core pulse halo
      const halo = 42 + Math.sin(time * 2.2) * 4;
      const grd = ctx.createRadialGradient(cx, cy, 6, cx, cy, halo * 1.4);
      grd.addColorStop(0, "rgba(0, 168, 107, 0.35)");
      grd.addColorStop(1, "rgba(0, 168, 107, 0)");
      ctx.fillStyle = grd;
      ctx.beginPath(); ctx.arc(cx, cy, halo * 1.4, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = "#0F2920";
      ctx.strokeStyle = "#00A86B";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, 34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#F8F9FA";
      ctx.font = "700 13px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("ROOH", cx, cy - 5);
      ctx.fillStyle = "#6FD4AE";
      ctx.font = "500 8.5px 'JetBrains Mono', monospace";
      ctx.fillText("ECOSYSTEM", cx, cy + 9);

      // Sort & draw node pills back-to-front
      projNodes.sort((a, b) => b.pp.z - a.pp.z).forEach(({ label, pp }) => {
        const n = Math.max(0.32, Math.min(1, 1 - (pp.z + baseR) / (baseR * 2.4)));
        ctx.globalAlpha = n;
        ctx.font = "500 10px 'JetBrains Mono', monospace";
        const tw = ctx.measureText(label).width;
        const pw = tw + 16, ph = 22;
        ctx.fillStyle = "#102B22";
        ctx.strokeStyle = "rgba(111, 212, 174, 0.45)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(pp.x - pw / 2, pp.y - ph / 2, pw, ph, 11);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ECF6F2";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, pp.x, pp.y + 0.5);
        ctx.globalAlpha = 1;
      });
    }, null, false);
  }

  /* =========================================================================
     SCENE 4: STRENGTHS & CAREER DIRECTIONS — FLOATING 3D POLYHEDRA
     ========================================================================= */
  function initPolyhedraScene(canvas) {
    const host = canvas.parentElement;
    if (!host) return null;

    let time = 0, mx = 0, my = 0, tmx = 0, tmy = 0;
    const octVerts = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
    const octEdges = [[0,2],[0,3],[0,4],[0,5],[1,2],[1,3],[1,4],[1,5],[2,4],[4,3],[3,5],[5,2]];

    const shapes = Array.from({ length: 7 }, (_, i) => ({
      bx: (i / 6 - 0.5) * 980,
      by: ((i % 3) - 1) * 145 + (i % 2 ? 30 : -25),
      bz: -40 + (i % 4) * 55,
      r: 36 + (i % 3) * 20,
      sp: 0.4 + (i % 3) * 0.22,
      phase: i * 1.1,
    }));

    host.addEventListener("pointermove", (e) => {
      const rect = host.getBoundingClientRect();
      tmx = ((e.clientX - rect.left) / rect.width - 0.5) * 0.4;
      tmy = ((e.clientY - rect.top) / rect.height - 0.5) * 0.3;
    }, { passive: true });

    return createController(canvas, host, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      time += globalEnabled ? 0.008 : 0;
      mx += (tmx - mx) * 0.06;
      my += (tmy - my) * 0.06;

      shapes.forEach((sh) => {
        const sx = w * 0.5 + (sh.bx / 1000) * w + Math.sin(time * sh.sp + sh.phase) * 16 + mx * 75;
        const sy = h * 0.5 + (sh.by / 420) * h + Math.cos(time * sh.sp * 0.8 + sh.phase) * 14 + my * 55;
        const pv = octVerts.map(([vx, vy, vz]) => {
          let p = { x: vx * sh.r, y: vy * sh.r, z: vz * sh.r };
          p = rotY(p, time * sh.sp + sh.phase);
          p = rotX(p, time * sh.sp * 0.7 + sh.phase);
          return project(p, 520, sx, sy, 360 + sh.bz);
        });
        octEdges.forEach(([a, b]) => {
          if (!pv[a] || !pv[b]) return;
          ctx.strokeStyle = "rgba(111, 212, 174, 0.14)";
          ctx.lineWidth = 0.9;
          ctx.beginPath(); ctx.moveTo(pv[a].x, pv[a].y); ctx.lineTo(pv[b].x, pv[b].y); ctx.stroke();
        });
        pv.forEach((p) => {
          if (!p) return;
          ctx.fillStyle = "rgba(0, 186, 118, 0.35)";
          ctx.beginPath(); ctx.arc(p.x, p.y, 1.6, 0, Math.PI * 2); ctx.fill();
        });
      });
    }, null, false);
  }

  /* =========================================================================
     SCENE 5: CONTACT — ROTATING FIBONACCI SIGNAL SPHERE
     ========================================================================= */
  function initContactSphereScene(canvas) {
    const host = canvas.parentElement;
    if (!host) return null;

    let time = 0, mx = 0, my = 0, tmx = 0, tmy = 0;
    const count = 96;
    const spherePts = Array.from({ length: count }, (_, i) => {
      const y = 1 - (i / (count - 1)) * 2;
      const rad = Math.sqrt(1 - y * y);
      const theta = 2.399963229728653 * i;
      return { x: Math.cos(theta) * rad, y, z: Math.sin(theta) * rad, em: i % 4 === 0 };
    });

    host.addEventListener("pointermove", (e) => {
      const rect = host.getBoundingClientRect();
      tmx = ((e.clientX - rect.left) / rect.width - 0.5) * 0.5;
      tmy = ((e.clientY - rect.top) / rect.height - 0.5) * 0.4;
    }, { passive: true });
    host.addEventListener("pointerleave", () => { tmx = 0; tmy = 0; }, { passive: true });

    return createController(canvas, host, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      time += globalEnabled ? 0.0055 : 0;
      mx += (tmx - mx) * 0.08;
      my += (tmy - my) * 0.08;

      const rad = Math.min(w, h) * 0.56;
      const cx = w < 760 ? w * 0.5 : w * 0.78;
      const cy = h * 0.52;
      const projected = spherePts.map((sp) => {
        let p = rotY({ x: sp.x * rad, y: sp.y * rad, z: sp.z * rad }, time + mx);
        p = rotX(p, 0.35 + my + Math.sin(time * 0.5) * 0.08);
        const pp = project(p, 650, cx, cy, 620);
        return pp ? { ...pp, em: sp.em } : null;
      }).filter(Boolean);

      for (let i = 0; i < projected.length; i++) {
        for (let j = i + 1; j < projected.length; j++) {
          const d = Math.hypot(projected[i].x - projected[j].x, projected[i].y - projected[j].y);
          if (d < 86) {
            ctx.strokeStyle = `rgba(0, 168, 107, ${((1 - d / 86) * 0.14).toFixed(3)})`;
            ctx.lineWidth = 0.7;
            ctx.beginPath(); ctx.moveTo(projected[i].x, projected[i].y); ctx.lineTo(projected[j].x, projected[j].y); ctx.stroke();
          }
        }
      }
      projected.forEach((p) => {
        const depth = Math.max(0.16, Math.min(0.68, (p.scale - 0.6) * 0.85));
        ctx.fillStyle = p.em ? `rgba(0, 204, 130, ${depth.toFixed(3)})` : `rgba(248, 249, 250, ${(depth * 0.42).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, 1.3 + depth * 1.4, 0, Math.PI * 2); ctx.fill();
      });
    }, null, false);
  }

  /* =========================================================================
     INTERACTIVE 3D TILT CARDS (Desktop Fine Pointer)
     ========================================================================= */
  function initTiltCards() {
    if (prefersReducedMotion || !window.matchMedia("(pointer: fine)").matches) return;
    const cards = document.querySelectorAll(
      ".portrait-frame, .flagship-project, .project-card, .pillar-card, .skill-card, .biz-card, .edu-card"
    );
    cards.forEach((card) => {
      const isPortrait = card.classList.contains("portrait-frame");
      const maxDeg = isPortrait ? 6.5 : 3.2;
      card.addEventListener("pointermove", (e) => {
        if (!globalEnabled) return;
        const rect = card.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        card.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
        card.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
        card.style.transform = `perspective(1100px) rotateX(${((0.5 - py) * maxDeg * 2).toFixed(2)}deg) rotateY(${((px - 0.5) * maxDeg * 2).toFixed(2)}deg) translateY(-2px)`;
        card.classList.add("tilt-active");
      });
      card.addEventListener("pointerleave", () => {
        card.style.transform = "";
        card.classList.remove("tilt-active");
      });
    });
  }

  /* Mount all 5 scenes */
  const sceneMap = [
    ["hero-3d-canvas", initHeroScene],
    ["skills-3d-canvas", initTorusKnotScene],
    ["rooh-3d-canvas", initRoohOrbitScene],
    ["strengths-3d-canvas", initPolyhedraScene],
    ["contact-3d-canvas", initContactSphereScene],
  ];
  sceneMap.forEach(([id, fn]) => {
    const el = document.getElementById(id);
    if (!el) return;
    const inst = fn(el);
    if (inst) instances.push(inst);
  });

  initTiltCards();

  document.addEventListener("visibilitychange", () => {
    instances.forEach((inst) => (document.hidden ? inst.stop() : inst.start()));
  });

  /* Public 3D Motion Toggle */
  const toggleBtn = document.getElementById("toggle-3d-btn");
  function syncToggleUI() {
    if (!toggleBtn) return;
    toggleBtn.setAttribute("aria-pressed", String(globalEnabled));
    const label = toggleBtn.querySelector(".toggle-3d-label");
    if (label) label.textContent = globalEnabled ? "3D Interactive: On" : "3D Interactive: Off";
  }
  if (toggleBtn) {
    syncToggleUI();
    toggleBtn.addEventListener("click", () => {
      globalEnabled = !globalEnabled;
      syncToggleUI();
      instances.forEach((inst) => {
        if (globalEnabled) inst.start();
        else { inst.stop(); inst.drawFrame(); }
      });
      if (!globalEnabled) {
        document.querySelectorAll(".tilt-active").forEach((el) => {
          el.style.transform = "";
          el.classList.remove("tilt-active");
        });
      }
    });
  }
})();
