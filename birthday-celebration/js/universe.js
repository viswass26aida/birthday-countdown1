/* ==========================================================================
   SCROLL-REACTIVE THREE.JS 3D UNIVERSE ENGINE
   Synchronized live colors, 3 centerpiece geometries, nebula sprites,
   stardust spiral, depth-scattered metallic gems, shooting stars, and
   graceful Canvas 2D fallback if WebGL is unavailable.
   ========================================================================== */

(function (ns) {
  let canvas = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let clock = null;
  let fallbackMode = false;
  let rafId = null;

  // Live state
  let scrollProgress = 0;
  let smoothScroll = 0;
  let pointerX = 0;
  let pointerY = 0;
  let smoothPX = 0;
  let smoothPY = 0;

  let settings = {
    geometry: "crown",
    density: 100,
    speed: 1.0,
    glow: 100,
    comets: true,
    reducedMotion: false
  };

  // Color targets (interpolated smoothly each frame)
  const targetColors = {};
  const liveColors = {};

  // Scene objects
  let starField = null;
  let dustSpiral = null;
  let dustBaseColors = null;
  let nebulaSprites = [];
  let centerpieceGroup = null;
  let floatingGems = [];
  let lightPrimary = null;
  let lightSecondary = null;
  let lightAmbient = null;
  let comets = [];
  let cometTimer = 0;

  // Scroll camera waypoints (progress 0 -> 1)
  const WAYPOINTS = [
    { t: 0.00, pos: [0, 0.8, 19.5], look: [0, 0, 0] },
    { t: 0.18, pos: [5.5, 1.8, 14.5], look: [-0.8, 0.2, 0] },
    { t: 0.36, pos: [-6.0, 3.2, 13.0], look: [0.5, -0.4, -1.5] },
    { t: 0.56, pos: [2.4, -2.5, 17.5], look: [0, 0.5, -2.5] },
    { t: 0.76, pos: [-4.5, 4.0, 15.8], look: [0.6, 0.8, 0] },
    { t: 1.00, pos: [0.4, 8.2, 22.0], look: [0, 0.2, -1] }
  ];

  function createRadialTexture(innerHex, midAlpha, outerAlpha, size) {
    const c = document.createElement("canvas");
    c.width = c.height = size || 128;
    const g = c.getContext("2d");
    const half = c.width / 2;
    const grad = g.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, innerHex);
    grad.addColorStop(0.28, "rgba(255,255,255," + midAlpha + ")");
    grad.addColorStop(0.62, "rgba(255,255,255," + outerAlpha + ")");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, c.width, c.height);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function createStarSpriteTexture() {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    const half = 32;
    const grad = g.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.22, "rgba(255,255,255,0.85)");
    grad.addColorStop(0.55, "rgba(255,255,255,0.18)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function initColorObject(palette) {
    targetColors.bg = new THREE.Color(palette.bg);
    targetColors.fog = new THREE.Color(palette.fog || palette.bg);
    targetColors.primary = new THREE.Color(palette.primary);
    targetColors.secondary = new THREE.Color(palette.secondary);
    targetColors.tertiary = new THREE.Color(palette.tertiary);
    targetColors.star = new THREE.Color(palette.star || "#fff5e6");

    if (!liveColors.bg) {
      Object.keys(targetColors).forEach((k) => {
        liveColors[k] = targetColors[k].clone();
      });
    }
  }

  function buildStars(densityPct) {
    if (starField) {
      scene.remove(starField);
      starField.geometry.dispose();
      starField.material.dispose();
    }
    const count = Math.round(1600 * (densityPct / 100));
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const sizes = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const r = 24 + Math.random() * 88;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.82;
      pos[i * 3 + 2] = r * Math.cos(phi) - 10;
      sizes[i] = 0.25 + Math.random() * 0.9;
    }

    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));

    const mat = new THREE.PointsMaterial({
      color: liveColors.star.clone(),
      size: 0.34,
      map: createStarSpriteTexture(),
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    starField = new THREE.Points(geo, mat);
    scene.add(starField);
  }

  function buildDustSpiral(densityPct) {
    if (dustSpiral) {
      scene.remove(dustSpiral);
      dustSpiral.geometry.dispose();
      dustSpiral.material.dispose();
    }
    const count = Math.round(920 * (densityPct / 100));
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    dustBaseColors = new Uint8Array(count); // 0=primary, 1=secondary, 2=tertiary

    const branches = 3;
    for (let i = 0; i < count; i++) {
      const radius = 3.6 + Math.pow(Math.random(), 0.82) * 28;
      const branchAngle = ((i % branches) / branches) * Math.PI * 2;
      const spin = radius * 0.22;
      const randSpread = (Math.random() - 0.5) * (0.45 + radius * 0.085);

      pos[i * 3] = Math.cos(branchAngle + spin) * radius + randSpread * 1.4;
      pos[i * 3 + 1] = (Math.random() - 0.5) * (1.2 + radius * 0.16);
      pos[i * 3 + 2] = Math.sin(branchAngle + spin) * radius + randSpread * 1.4 - 2;

      const pick = i % 3;
      dustBaseColors[i] = pick;
      const c = pick === 0 ? liveColors.primary : pick === 1 ? liveColors.secondary : liveColors.tertiary;
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.48,
      map: createStarSpriteTexture(),
      vertexColors: true,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    dustSpiral = new THREE.Points(geo, mat);
    dustSpiral.rotation.x = 0.34;
    dustSpiral.rotation.z = -0.18;
    scene.add(dustSpiral);
  }

  function refreshDustColors() {
    if (!dustSpiral || !dustBaseColors) return;
    const attr = dustSpiral.geometry.attributes.color;
    const arr = attr.array;
    for (let i = 0; i < dustBaseColors.length; i++) {
      const pick = dustBaseColors[i];
      const c = pick === 0 ? liveColors.primary : pick === 1 ? liveColors.secondary : liveColors.tertiary;
      arr[i * 3] = c.r;
      arr[i * 3 + 1] = c.g;
      arr[i * 3 + 2] = c.b;
    }
    attr.needsUpdate = true;
  }

  function buildNebulaClouds() {
    nebulaSprites.forEach((s) => scene.remove(s));
    nebulaSprites = [];

    const tex = createRadialTexture("rgba(255,255,255,0.65)", 0.24, 0.06, 256);
    const placements = [
      [-14, 5, -18, 22, 0],
      [15, -4, -22, 24, 1],
      [0, 9, -28, 28, 2],
      [-8, -7, -14, 16, 1],
      [11, 7, -16, 18, 0],
      [0, -1, -24, 24, 2],
      [-20, -2, -32, 30, 2],
      [20, 4, -30, 28, 0]
    ];

    placements.forEach((p, idx) => {
      const mat = new THREE.SpriteMaterial({
        map: tex,
        color: p[4] === 0 ? liveColors.primary.clone() : p[4] === 1 ? liveColors.secondary.clone() : liveColors.tertiary.clone(),
        transparent: true,
        opacity: 0.14 * (settings.glow / 100),
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.set(p[0], p[1], p[2]);
      sprite.scale.set(p[3], p[3] * 0.78, 1);
      sprite.userData = {
        role: p[4],
        baseX: p[0],
        baseY: p[1],
        phase: idx * 0.9
      };
      nebulaSprites.push(sprite);
      scene.add(sprite);
    });
  }

  function buildCenterpiece(style) {
    if (centerpieceGroup) {
      scene.remove(centerpieceGroup);
      centerpieceGroup.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) obj.material.dispose();
      });
    }

    centerpieceGroup = new THREE.Group();
    centerpieceGroup.position.set(0, 0.35, -7.2);

    const primaryMat = new THREE.MeshStandardMaterial({
      color: liveColors.primary.clone(),
      emissive: liveColors.primary.clone(),
      emissiveIntensity: 0.28,
      metalness: 0.72,
      roughness: 0.26,
      transparent: true,
      opacity: 0.62
    });

    const secondaryMat = new THREE.MeshStandardMaterial({
      color: liveColors.secondary.clone(),
      emissive: liveColors.secondary.clone(),
      emissiveIntensity: 0.26,
      metalness: 0.65,
      roughness: 0.3,
      wireframe: true,
      transparent: true,
      opacity: 0.42
    });

    const tertiaryMat = new THREE.MeshBasicMaterial({
      color: liveColors.tertiary.clone(),
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending
    });

    // Core glow halo sprite
    const haloTex = createRadialTexture("rgba(255,255,255,0.9)", 0.28, 0.06, 256);
    const haloMat = new THREE.SpriteMaterial({
      map: haloTex,
      color: liveColors.primary.clone(),
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const halo = new THREE.Sprite(haloMat);
    halo.scale.set(11, 11, 1);
    halo.userData = { role: "halo" };
    centerpieceGroup.add(halo);

    if (style === "orbital") {
      const core = new THREE.Mesh(new THREE.SphereGeometry(1.75, 42, 42), primaryMat);
      core.userData = { role: "primary" };
      centerpieceGroup.add(core);

      const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(2.6, 1), secondaryMat);
      shell.userData = { role: "secondary", spin: 0.25 };
      centerpieceGroup.add(shell);

      for (let i = 0; i < 3; i++) {
        const ringGeo = new THREE.TorusGeometry(3.8 + i * 1.45, 0.045, 16, 128);
        const rMat = new THREE.MeshBasicMaterial({
          color: i === 0 ? liveColors.primary.clone() : i === 1 ? liveColors.secondary.clone() : liveColors.tertiary.clone(),
          transparent: true,
          opacity: 0.65 - i * 0.1
        });
        const ring = new THREE.Mesh(ringGeo, rMat);
        ring.rotation.x = Math.PI * (0.36 + i * 0.24);
        ring.rotation.y = i * 0.7;
        ring.userData = { role: i === 0 ? "primary" : i === 1 ? "secondary" : "tertiary", spinRing: 0.22 - i * 0.05 };

        // Orbiting planetoid moon on each ring
        const moon = new THREE.Mesh(new THREE.OctahedronGeometry(0.28 + i * 0.06, 1), primaryMat.clone());
        moon.position.set(3.8 + i * 1.45, 0, 0);
        moon.userData = { role: i === 1 ? "secondary" : "primary" };
        ring.add(moon);
        centerpieceGroup.add(ring);
      }
    } else if (style === "crystals") {
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.65, 0), primaryMat);
      core.scale.set(0.8, 1.8, 0.8);
      core.userData = { role: "primary" };
      centerpieceGroup.add(core);

      const cage = new THREE.Mesh(new THREE.OctahedronGeometry(2.9, 1), secondaryMat);
      cage.userData = { role: "secondary", spin: 0.18 };
      centerpieceGroup.add(cage);

      for (let i = 0; i < 10; i++) {
        const angle = (i / 10) * Math.PI * 2;
        const rad = 3.8 + (i % 2) * 1.3;
        const shardMat = primaryMat.clone();
        const role = i % 3 === 0 ? "primary" : i % 3 === 1 ? "secondary" : "tertiary";
        shardMat.color.copy(liveColors[role]);
        shardMat.emissive.copy(liveColors[role]);
        const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), shardMat);
        shard.scale.set(0.6, 2.2 + (i % 3) * 0.5, 0.6);
        shard.position.set(Math.cos(angle) * rad, Math.sin(angle * 2) * 1.8, Math.sin(angle) * rad);
        shard.rotation.set(Math.random(), angle, Math.random() * 0.6);
        shard.userData = { role, floatPhase: i * 0.7 };
        centerpieceGroup.add(shard);
      }
    } else {
      // Default: Celestial Crown & Rings
      const coreGeo = new THREE.IcosahedronGeometry(1.85, 0);
      const core = new THREE.Mesh(coreGeo, primaryMat);
      core.userData = { role: "primary" };
      centerpieceGroup.add(core);

      const wireGeo = new THREE.IcosahedronGeometry(2.55, 1);
      const wire = new THREE.Mesh(wireGeo, secondaryMat);
      wire.userData = { role: "secondary", spin: 0.22 };
      centerpieceGroup.add(wire);

      const ring1 = new THREE.Mesh(
        new THREE.TorusGeometry(4.4, 0.055, 18, 128),
        new THREE.MeshBasicMaterial({ color: liveColors.primary.clone(), transparent: true, opacity: 0.72 })
      );
      ring1.rotation.x = Math.PI * 0.38;
      ring1.rotation.y = 0.25;
      ring1.userData = { role: "primary", spinRing: 0.2 };
      centerpieceGroup.add(ring1);

      const ring2 = new THREE.Mesh(
        new THREE.TorusGeometry(5.6, 0.04, 16, 128),
        new THREE.MeshBasicMaterial({ color: liveColors.secondary.clone(), transparent: true, opacity: 0.55 })
      );
      ring2.rotation.x = Math.PI * 0.58;
      ring2.rotation.y = -0.45;
      ring2.userData = { role: "secondary", spinRing: -0.15 };
      centerpieceGroup.add(ring2);

      const ring3 = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.028, 12, 128), tertiaryMat);
      ring3.rotation.x = Math.PI * 0.22;
      ring3.rotation.z = 0.52;
      ring3.userData = { role: "tertiary", spinRing: 0.1 };
      centerpieceGroup.add(ring3);

      // Crown beacons around ring1
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const bead = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.24, 0),
          new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? liveColors.primary.clone() : liveColors.secondary.clone() })
        );
        bead.position.set(Math.cos(a) * 4.4, Math.sin(a) * 4.4, 0);
        bead.userData = { role: i % 2 === 0 ? "primary" : "secondary" };
        ring1.add(bead);
      }
    }

    scene.add(centerpieceGroup);
  }

  function buildFloatingGems() {
    floatingGems.forEach((m) => {
      scene.remove(m);
      m.geometry.dispose();
      m.material.dispose();
    });
    floatingGems = [];

    const geos = [
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.TetrahedronGeometry(0.35, 0),
      new THREE.IcosahedronGeometry(0.26, 0)
    ];

    for (let i = 0; i < 24; i++) {
      const role = i % 3 === 0 ? "primary" : i % 3 === 1 ? "secondary" : "tertiary";
      const mat = new THREE.MeshStandardMaterial({
        color: liveColors[role].clone(),
        emissive: liveColors[role].clone(),
        emissiveIntensity: 0.35,
        metalness: 0.72,
        roughness: 0.25,
        transparent: true,
        opacity: 0.76
      });
      const mesh = new THREE.Mesh(geos[i % geos.length], mat);
      const radius = 8.5 + Math.random() * 14;
      const angle = Math.random() * Math.PI * 2;
      mesh.position.set(
        Math.cos(angle) * radius,
        (Math.random() - 0.5) * 18,
        Math.sin(angle) * radius - 8
      );
      const s = 0.65 + Math.random() * 1.1;
      mesh.scale.setScalar(s);
      mesh.userData = {
        role,
        baseY: mesh.position.y,
        phase: Math.random() * Math.PI * 2,
        rotX: 0.004 + Math.random() * 0.008,
        rotY: 0.005 + Math.random() * 0.009
      };
      floatingGems.push(mesh);
      scene.add(mesh);
    }
  }

  function spawnComet(bright = false) {
    if (!scene) return;
    const len = bright ? 8.5 : 5.2;
    const geo = new THREE.BufferGeometry();
    const pts = new Float32Array([0, 0, 0, -len, len * 0.45, 0]);
    geo.setAttribute("position", new THREE.BufferAttribute(pts, 3));
    const mat = new THREE.LineBasicMaterial({
      color: bright ? liveColors.primary.clone() : liveColors.star.clone(),
      transparent: true,
      opacity: bright ? 1 : 0.85,
      blending: THREE.AdditiveBlending
    });
    const line = new THREE.Line(geo, mat);
    const startX = -18 + Math.random() * 24;
    const startY = 8 + Math.random() * 9;
    const startZ = -12 + Math.random() * 14;
    line.position.set(startX, startY, startZ);
    line.userData = {
      vx: bright ? 26 : 19 + Math.random() * 8,
      vy: bright ? -11.5 : -8.5 - Math.random() * 3,
      life: 0,
      maxLife: bright ? 1.45 : 1.1
    };
    comets.push(line);
    scene.add(line);
  }

  function lerpWaypoints(t) {
    let a = WAYPOINTS[0];
    let b = WAYPOINTS[WAYPOINTS.length - 1];
    for (let i = 0; i < WAYPOINTS.length - 1; i++) {
      if (t >= WAYPOINTS[i].t && t <= WAYPOINTS[i + 1].t) {
        a = WAYPOINTS[i];
        b = WAYPOINTS[i + 1];
        break;
      }
    }
    const span = Math.max(0.0001, b.t - a.t);
    const f = Math.min(1, Math.max(0, (t - a.t) / span));
    const ease = f * f * (3 - 2 * f);
    return {
      pos: [
        a.pos[0] + (b.pos[0] - a.pos[0]) * ease,
        a.pos[1] + (b.pos[1] - a.pos[1]) * ease,
        a.pos[2] + (b.pos[2] - a.pos[2]) * ease
      ],
      look: [
        a.look[0] + (b.look[0] - a.look[0]) * ease,
        a.look[1] + (b.look[1] - a.look[1]) * ease,
        a.look[2] + (b.look[2] - a.look[2]) * ease
      ]
    };
  }

  function updatePaletteTick() {
    const lerpAmt = 0.06;
    let changed = false;
    Object.keys(targetColors).forEach((k) => {
      if (
        Math.abs(liveColors[k].r - targetColors[k].r) > 0.002 ||
        Math.abs(liveColors[k].g - targetColors[k].g) > 0.002 ||
        Math.abs(liveColors[k].b - targetColors[k].b) > 0.002
      ) {
        liveColors[k].lerp(targetColors[k], lerpAmt);
        changed = true;
      }
    });

    if (!changed) return;

    scene.fog.color.copy(liveColors.fog);
    renderer.setClearColor(liveColors.bg, 0);
    if (starField) starField.material.color.copy(liveColors.star);
    if (lightPrimary) lightPrimary.color.copy(liveColors.primary);
    if (lightSecondary) lightSecondary.color.copy(liveColors.secondary);
    if (lightAmbient) lightAmbient.color.copy(liveColors.tertiary);
    refreshDustColors();

    nebulaSprites.forEach((s) => {
      const r = s.userData.role;
      s.material.color.copy(r === 0 ? liveColors.primary : r === 1 ? liveColors.secondary : liveColors.tertiary);
    });

    if (centerpieceGroup) {
      centerpieceGroup.traverse((obj) => {
        const r = obj.userData && obj.userData.role;
        if (!r || !obj.material) return;
        const c = r === "halo" ? liveColors.primary : liveColors[r];
        if (!c) return;
        if (obj.material.color) obj.material.color.copy(c);
        if (obj.material.emissive) obj.material.emissive.copy(c);
      });
    }

    floatingGems.forEach((g) => {
      const c = liveColors[g.userData.role];
      if (!c) return;
      g.material.color.copy(c);
      g.material.emissive.copy(c);
    });
  }

  function animate() {
    rafId = requestAnimationFrame(animate);
    if (fallbackMode) {
      renderFallback();
      return;
    }

    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const speedMult = settings.reducedMotion ? 0.12 : settings.speed;

    smoothScroll += (scrollProgress - smoothScroll) * 0.065;
    smoothPX += (pointerX - smoothPX) * 0.05;
    smoothPY += (pointerY - smoothPY) * 0.05;

    updatePaletteTick();

    // Camera flight from scroll waypoints + mouse parallax
    const wp = lerpWaypoints(smoothScroll);
    camera.position.set(
      wp.pos[0] + smoothPX * 1.45,
      wp.pos[1] - smoothPY * 0.95,
      wp.pos[2]
    );
    camera.lookAt(wp.look[0], wp.look[1], wp.look[2]);

    if (starField) {
      starField.rotation.y += dt * 0.015 * speedMult;
      starField.rotation.x = smoothScroll * 0.25;
    }

    if (dustSpiral) {
      dustSpiral.rotation.y += dt * 0.045 * speedMult;
    }

    nebulaSprites.forEach((s) => {
      const glowFactor = settings.glow / 100;
      s.material.opacity = (0.125 + Math.sin(t * 0.4 + s.userData.phase) * 0.025) * glowFactor;
      s.position.y = s.userData.baseY + Math.sin(t * 0.25 + s.userData.phase) * 0.7;
    });

    if (centerpieceGroup) {
      centerpieceGroup.rotation.y += dt * 0.14 * speedMult;
      centerpieceGroup.rotation.x = Math.sin(t * 0.35) * 0.08 + smoothScroll * 0.45;
      centerpieceGroup.position.y = 0.25 + Math.sin(t * 0.55) * 0.28;

      centerpieceGroup.traverse((obj) => {
        if (obj.userData && obj.userData.spin) {
          obj.rotation.y -= dt * obj.userData.spin * speedMult;
          obj.rotation.x += dt * obj.userData.spin * 0.6 * speedMult;
        }
        if (obj.userData && obj.userData.spinRing) {
          obj.rotation.z += dt * obj.userData.spinRing * speedMult;
        }
        if (obj.userData && obj.userData.floatPhase !== undefined) {
          obj.position.y += Math.sin(t * 1.2 + obj.userData.floatPhase) * 0.0025 * speedMult;
        }
      });
    }

    floatingGems.forEach((g) => {
      g.rotation.x += g.userData.rotX * speedMult;
      g.rotation.y += g.userData.rotY * speedMult;
      g.position.y = g.userData.baseY + Math.sin(t * 0.7 + g.userData.phase) * 0.65;
    });

    // Comets
    if (settings.comets && !settings.reducedMotion) {
      cometTimer += dt;
      if (cometTimer > 3.6 + Math.random() * 2.5) {
        cometTimer = 0;
        spawnComet(false);
      }
    }

    for (let i = comets.length - 1; i >= 0; i--) {
      const c = comets[i];
      c.userData.life += dt;
      c.position.x += c.userData.vx * dt;
      c.position.y += c.userData.vy * dt;
      const pct = c.userData.life / c.userData.maxLife;
      c.material.opacity = Math.max(0, 1 - pct);
      if (pct >= 1) {
        scene.remove(c);
        c.geometry.dispose();
        c.material.dispose();
        comets.splice(i, 1);
      }
    }

    renderer.render(scene, camera);
  }

  /* Graceful Canvas 2D fallback if WebGL is unavailable */
  let fbCtx = null;
  let fbStars = [];
  function initFallback() {
    fallbackMode = true;
    fbCtx = canvas.getContext("2d");
    fbStars = Array.from({ length: 180 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: 0.8 + Math.random() * 1.8,
      s: 0.15 + Math.random() * 0.4
    }));
    resizeFallback();
  }

  function resizeFallback() {
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  function renderFallback() {
    if (!fbCtx) return;
    const styles = getComputedStyle(document.documentElement);
    const primary = styles.getPropertyValue("--accent-primary").trim() || "#f6c97a";
    const bg = styles.getPropertyValue("--bg-void").trim() || "#07040f";
    fbCtx.fillStyle = bg;
    fbCtx.fillRect(0, 0, canvas.width, canvas.height);
    fbCtx.fillStyle = primary;
    fbStars.forEach((st) => {
      st.y -= st.s * 0.35;
      if (st.y < 0) st.y = canvas.height;
      fbCtx.globalAlpha = 0.35 + Math.sin(Date.now() * 0.002 + st.x) * 0.3;
      fbCtx.beginPath();
      fbCtx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      fbCtx.fill();
    });
    fbCtx.globalAlpha = 1;
  }

  function handleResize() {
    if (fallbackMode) {
      resizeFallback();
      return;
    }
    if (!renderer || !camera) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }

  function updateScrollProgress() {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    scrollProgress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
  }

  ns.Universe = {
    init(initialPalette, initialSettings) {
      canvas = document.getElementById("universe-canvas");
      if (!canvas) return;
      if (initialSettings) settings = { ...settings, ...initialSettings };

      window.addEventListener("scroll", updateScrollProgress, { passive: true });
      window.addEventListener("resize", handleResize);
      window.addEventListener("pointermove", (e) => {
        pointerX = (e.clientX / window.innerWidth - 0.5) * 2;
        pointerY = (e.clientY / window.innerHeight - 0.5) * 2;
      }, { passive: true });
      updateScrollProgress();

      if (!window.THREE) {
        initFallback();
        animate();
        return;
      }

      try {
        renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(window.innerWidth, window.innerHeight, false);

        scene = new THREE.Scene();
        initColorObject(initialPalette);
        scene.fog = new THREE.FogExp2(liveColors.fog.getHex(), 0.014);
        renderer.setClearColor(liveColors.bg, 0);

        camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.1, 220);
        camera.position.set(0, 0.8, 19.5);

        clock = new THREE.Clock();

        lightAmbient = new THREE.AmbientLight(liveColors.tertiary.clone(), 0.7);
        scene.add(lightAmbient);

        lightPrimary = new THREE.PointLight(liveColors.primary.clone(), 2.2, 65);
        lightPrimary.position.set(8, 8, 10);
        scene.add(lightPrimary);

        lightSecondary = new THREE.PointLight(liveColors.secondary.clone(), 2.0, 65);
        lightSecondary.position.set(-10, -6, 8);
        scene.add(lightSecondary);

        buildStars(settings.density);
        buildDustSpiral(settings.density);
        buildNebulaClouds();
        buildCenterpiece(settings.geometry);
        buildFloatingGems();

        animate();
      } catch (err) {
        console.warn("WebGL unavailable, switching to 2D cosmic fallback:", err);
        initFallback();
        animate();
      }
    },

    setPalette(palette) {
      if (fallbackMode || !scene || !palette) return;
      initColorObject(palette);
    },

    updateSettings(partial) {
      const prevDensity = settings.density;
      const prevGeom = settings.geometry;
      settings = { ...settings, ...partial };
      if (fallbackMode || !scene) return;
      if (partial.density !== undefined && partial.density !== prevDensity) {
        buildStars(settings.density);
        buildDustSpiral(settings.density);
      }
      if (partial.geometry !== undefined && partial.geometry !== prevGeom) {
        buildCenterpiece(settings.geometry);
      }
    },

    triggerWishStar() {
      if (fallbackMode || !scene) return;
      spawnComet(true);
      setTimeout(() => spawnComet(true), 220);
    }
  };
})(window.BirthdayApp);
