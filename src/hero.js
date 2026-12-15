/* SPDX-FileCopyrightText: Copyright Logically Magic Inc. <hello@logicallymagic.com>
 * SPDX-FileCopyrightText: Copyright Hamid Jahanzad <Hamid@Jahanzad.com>
 * SPDX-FileCopyrightText: Copyright Contributors to the Loon8
 * SPDX-License-Identifier: Apache-2.0
 *
 * The hero's live background.
 *
 * A field of gold points drifting through a slow current, brighter where
 * they are nearer the viewer, dimmer into the dark. It is written against
 * raw WebGL: no 3D library, no framework, one canvas, no dependency to
 * audit.
 *
 * It is a decoration, and it behaves like one:
 *   - it never runs under a reduced-motion preference (the static glow in
 *     the CSS is the whole background then),
 *   - it pauses whenever the hero is off screen or the tab is hidden,
 *   - it caps its own frame rate, so it cannot spin a laptop fan,
 *   - if WebGL is missing it simply never appears, and the CSS glow is what
 *     the visitor sees. The page content is never inside the canvas.
 *
 * The page is complete without this file. Removing the script leaves a
 * readable, attractive hero.
 */

(() => {
  'use strict';

  const canvas = document.getElementById('hero-canvas');
  if (!canvas) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const gl =
    canvas.getContext('webgl', {
      alpha: true,
      antialias: false,
      depth: false,
      powerPreference: 'low-power',
      premultipliedAlpha: false,
    }) || canvas.getContext('experimental-webgl');

  // No WebGL: nothing to do. The CSS glow carries the hero.
  if (!gl) return;

  // ── The points ─────────────────────────────────────────────────────────
  // Each point is (x, y) in a unit square, a depth in 0..1, and a phase so
  // the drift does not pulse in unison.

  const COUNT = 900;
  const points = new Float32Array(COUNT * 4);
  for (let i = 0; i < COUNT; i++) {
    points[i * 4 + 0] = Math.random();
    points[i * 4 + 1] = Math.random();
    points[i * 4 + 2] = Math.random(); // depth
    points[i * 4 + 3] = Math.random() * Math.PI * 2; // phase
  }

  // ── Shaders ────────────────────────────────────────────────────────────

  const VERT = `
    attribute vec4 a_point;      // x, y, depth, phase
    uniform float u_time;
    uniform vec2 u_resolution;
    uniform vec2 u_pointer;      // -1..1, damped by the host
    varying float v_depth;
    varying float v_twinkle;

    void main() {
      v_depth = a_point.z;

      // A slow current: each point drifts on its own phase, and the whole
      // field leans a little towards the pointer, more so the nearer it is.
      float t = u_time * 0.06;
      float dx = sin(t + a_point.w) * 0.012 + sin(t * 0.7 + a_point.x * 6.0) * 0.008;
      float dy = cos(t * 0.8 + a_point.w * 1.3) * 0.012;
      float parallax = 0.02 + v_depth * 0.05;

      vec2 p = a_point.xy + vec2(dx, dy) + u_pointer * parallax;

      // Convert the unit square to clip space, keeping the aspect so the
      // field is not stretched on a wide screen.
      vec2 clip = p * 2.0 - 1.0;
      clip.y = -clip.y;
      clip.x *= u_resolution.x / u_resolution.y;
      gl_Position = vec4(clip, 0.0, 1.0);

      // Nearer points are larger. In clip space, size is in 1/1000 of the
      // viewport height, which keeps a point the same visual size at any
      // resolution.
      gl_PointSize = (1.2 + v_depth * 2.6) * (u_resolution.y / 900.0);

      v_twinkle = 0.6 + 0.4 * sin(u_time * 0.9 + a_point.w * 3.0);
    }
  `;

  const FRAG = `
    precision mediump float;
    varying float v_depth;
    varying float v_twinkle;
    uniform vec3 u_gold;
    uniform vec3 u_gold_bright;

    void main() {
      // A round, soft point: fade from the centre out, so no square edges
      // show as the points grow.
      vec2 c = gl_PointCoord - vec2(0.5);
      float d = length(c);
      if (d > 0.5) discard;
      float soft = smoothstep(0.5, 0.05, d);

      // Depth reads as light: the far field is barely there.
      float light = mix(0.12, 1.0, v_depth);
      vec3 colour = mix(u_gold, u_gold_bright, v_depth);
      float alpha = soft * light * v_twinkle * 0.75;

      gl_FragColor = vec4(colour * alpha, alpha);
    }
  `;

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      // A failed shader is a silent no-op, not a broken page.
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  const vs = compile(gl.VERTEX_SHADER, VERT);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return;

  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);

  const aPoint = gl.getAttribLocation(program, 'a_point');
  gl.enableVertexAttribArray(aPoint);
  gl.vertexAttribPointer(aPoint, 4, gl.FLOAT, false, 0, 0);

  const uTime = gl.getUniformLocation(program, 'u_time');
  const uResolution = gl.getUniformLocation(program, 'u_resolution');
  const uPointer = gl.getUniformLocation(program, 'u_pointer');
  const uGold = gl.getUniformLocation(program, 'u_gold');
  const uGoldBright = gl.getUniformLocation(program, 'u_gold_bright');

  // The brand gold, linearised only in the sense of matching the CSS;
  // both are given in 0..1 sRGB and blended additively over the dark.
  gl.uniform3fv(uGold, [0.831, 0.651, 0.227]); //  #d4a63a
  gl.uniform3fv(uGoldBright, [0.949, 0.82, 0.42]); // #f2d16b

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  // ── Sizing ─────────────────────────────────────────────────────────────
  // The backing store is the CSS size times the device pixel ratio, capped
  // at 2 so a 3x phone screen does not quadruple the work for no visible
  // gain.

  let width = 0;
  let height = 0;

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(canvas.clientWidth * ratio);
    const h = Math.floor(canvas.clientHeight * ratio);
    if (w === width && h === height) return;
    width = w;
    height = h;
    canvas.width = w;
    canvas.height = h;
    gl.viewport(0, 0, w, h);
    gl.uniform2f(uResolution, w, h);
  }

  // ── Pointer, damped ────────────────────────────────────────────────────
  // The lean follows the pointer with a lag, so it reads as a slow tide
  // rather than a jitter.

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

  window.addEventListener(
    'pointermove',
    (event) => {
      pointer.tx = (event.clientX / window.innerWidth) * 2 - 1;
      pointer.ty = (event.clientY / window.innerHeight) * 2 - 1;
    },
    { passive: true },
  );

  // ── The loop ───────────────────────────────────────────────────────────
  // Capped at ~45 frames a second: the motion is slow enough that the cap
  // is invisible, and it keeps a static scene from burning a battery.

  let running = false;
  let rafId = 0;
  let last = 0;
  const FRAME_MS = 1000 / 45;
  const start = performance.now();

  function frame(now) {
    // A paused loop must stop asking for frames, not merely stop drawing:
    // a callback that wakes every refresh to return immediately still keeps
    // the main thread and the GPU warm.
    if (!running) {
      rafId = 0;
      return;
    }
    rafId = requestAnimationFrame(frame);
    if (now - last < FRAME_MS) return;
    last = now;

    resize();

    pointer.x += (pointer.tx - pointer.x) * 0.045;
    pointer.y += (pointer.ty - pointer.y) * 0.045;

    gl.uniform1f(uTime, (now - start) / 1000);
    gl.uniform2f(uPointer, pointer.x, pointer.y);

    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, COUNT);

    // The first painted frame is when the canvas becomes visible: it fades
    // in over the CSS glow rather than popping.
    if (canvas.dataset.live !== 'true') canvas.dataset.live = 'true';
  }

  function startLoop() {
    if (running) return;
    running = true;
    if (!rafId) rafId = requestAnimationFrame(frame);
  }

  function stopLoop() {
    running = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  // Stop when the hero is off screen, and when the tab is hidden: a live
  // background that keeps drawing where nobody can see it is just heat.
  const hero = canvas.closest('.hero') || canvas;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) startLoop();
          else stopLoop();
        }
      },
      { threshold: 0.01 },
    ).observe(hero);
  } else {
    startLoop();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopLoop();
    else startLoop();
  });

  // Respect a preference changed mid-visit.
  window
    .matchMedia('(prefers-reduced-motion: reduce)')
    .addEventListener('change', (event) => {
      if (event.matches) {
        stopLoop();
        gl.clear(gl.COLOR_BUFFER_BIT);
        canvas.dataset.live = 'false';
      }
    });

  window.addEventListener('resize', resize, { passive: true });

  resize();
})();
