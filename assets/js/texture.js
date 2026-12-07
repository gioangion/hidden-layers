/*
 * Hidden Layers — living texture.
 * A slow, domain-warped painterly field rendered with WebGL.
 * Falls back to a quiet CSS gradient if WebGL is unavailable.
 * No dependencies.
 */

const VERT = `
attribute vec2 p;
void main(){ gl_Position = vec4(p, 0.0, 1.0); }
`;

const FRAG = `
precision highp float;
uniform vec2  uRes;
uniform float uTime;
uniform vec2  uPointer;
uniform float uChaos;   // 0 calm … 1 turbulent
uniform float uHope;    // 0 … 1 warmth / light rising
uniform float uPulse;   // brief swell when something appears
uniform float uScratch;
uniform vec3  cGround, cShadow, cLight, cA1, cA2, cA3;

float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }

float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), u.x),
             mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y);
}

float fbm(vec2 p){
  float v = 0.0, a = 0.5;
  mat2 r = mat2(0.8, -0.6, 0.6, 0.8);
  for(int i=0;i<5;i++){ v += a*noise(p); p = r*p*2.03 + 7.1; a *= 0.5; }
  return v;
}

void main(){
  vec2 uv = gl_FragCoord.xy / uRes.xy;
  float aspect = uRes.x / uRes.y;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0) * 2.2;

  float t = uTime * 0.018;
  vec2 m = (uPointer - 0.5) * vec2(aspect, 1.0);
  p += m * 0.08;

  // domain warping — the slow drift of buried things
  float warp = mix(0.55, 1.35, uChaos);
  vec2 q = vec2(fbm(p + vec2(0.0, t)), fbm(p + vec2(5.2, -t*0.8)));
  vec2 r = vec2(fbm(p + warp*q + vec2(1.7, 9.2) + t*0.6),
                fbm(p + warp*q + vec2(8.3, 2.8) - t*0.5));
  float n = fbm(p + warp*r);

  // strata: horizontal geography, bent by the warp
  float strata = sin((p.y + r.x*0.9) * 6.0 + n*4.0) * 0.5 + 0.5;

  // base — mauve ground sinking into black
  vec3 col = mix(cShadow, cGround, smoothstep(0.18, 0.78, n));
  col = mix(col, cGround*0.72, strata*0.18);

  // off-white haze: memory rising through layers
  float haze = smoothstep(0.58, 0.95, n + q.y*0.25);
  col = mix(col, cLight, haze * (0.35 + 0.25*uHope));

  // black voids — silence
  float voidm = smoothstep(0.42, 0.18, fbm(p*0.7 - r + t*0.3));
  col = mix(col, cShadow, voidm*0.85);

  // turquoise veins
  float vein = abs(fbm(p*1.6 + r*1.2 + 3.0) - 0.5);
  col = mix(col, cA1, smoothstep(0.026, 0.0, vein) * 0.42);

  // crimson stains
  float stain = fbm(p*1.1 + q*2.0 + vec2(11.0, t));
  col = mix(col, cA3, smoothstep(0.66, 0.8, stain) * (0.55 + 0.2*uChaos));

  // yellow — hope, small and stubborn
  float sun = fbm(p*2.4 - q*1.5 + vec2(-t, 4.0));
  float hopeAmt = mix(0.28, 0.75, uHope);
  col = mix(col, cA2, smoothstep(0.74 - uHope*0.06, 0.86, sun) * hopeAmt);

  // scratches — fine directional marks on the surface
  vec2 sp = mat2(0.94, -0.34, 0.34, 0.94) * p;
  float sc = noise(vec2(sp.x*1.2, sp.y*90.0 + fbm(sp*3.0)*6.0));
  float scratch = smoothstep(0.93, 1.0, sc) * smoothstep(0.35, 0.75, fbm(sp*1.3 + 2.0));
  col = mix(col, cLight, scratch * 0.35 * uScratch);
  float scDark = smoothstep(0.94, 1.0, noise(vec2(sp.x*80.0 + n*8.0, sp.y*1.4)));
  col = mix(col, cShadow, scDark * 0.4 * uScratch);

  // pulse: a breath of light
  col += cLight * uPulse * 0.06 * (1.0 - voidm);

  // grain
  float g = hash(gl_FragCoord.xy + fract(uTime)*100.0) - 0.5;
  col += g * 0.045;

  // vignette
  float v = smoothstep(1.35, 0.25, length((uv-0.5)*vec2(aspect*0.9, 1.0)));
  col *= mix(0.45, 1.0, v);

  gl_FragColor = vec4(col, 1.0);
}
`;

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
}

export function createTexture(canvas, palette, options = {}) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const state = {
    chaos: options.chaos ?? 0.8,
    hope: 0,
    pulse: 0,
    scratch: options.scratches ?? 0.6,
    pointer: [0.5, 0.5],
    target: { chaos: options.chaos ?? 0.8, hope: 0 },
  };

  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' })
          || canvas.getContext('experimental-webgl');

  if (!gl) {
    canvas.classList.add('fallback');
    canvas.style.background =
      `radial-gradient(120% 80% at 30% 40%, ${palette.ground} 0%, ${palette.shadow} 70%),
       radial-gradient(40% 30% at 70% 70%, ${palette.accent3}55, transparent)`;
    return { set() {}, pulse() {}, destroy() {}, webgl: false };
  }

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const U = name => gl.getUniformLocation(prog, name);
  const u = {
    res: U('uRes'), time: U('uTime'), pointer: U('uPointer'), chaos: U('uChaos'),
    hope: U('uHope'), pulse: U('uPulse'), scratch: U('uScratch'),
  };
  const colours = {
    cGround: palette.ground, cShadow: palette.shadow, cLight: palette.light,
    cA1: palette.accent1, cA2: palette.accent2, cA3: palette.accent3,
  };
  for (const [k, v] of Object.entries(colours)) gl.uniform3fv(U(k), hexToRgb(v));

  // Render at a reduced resolution: the field is soft by nature, and phones stay cool.
  function resize() {
    const scale = Math.min(window.devicePixelRatio || 1, 2) * (window.innerWidth < 700 ? 0.42 : 0.5);
    const w = Math.max(2, Math.floor(window.innerWidth * scale));
    const h = Math.max(2, Math.floor(window.innerHeight * scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w; canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    gl.uniform2f(u.res, w, h);
  }
  resize();
  window.addEventListener('resize', resize);

  const onMove = e => {
    const pt = e.touches ? e.touches[0] : e;
    if (!pt) return;
    state.pointer = [pt.clientX / window.innerWidth, 1 - pt.clientY / window.innerHeight];
  };
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('touchmove', onMove, { passive: true });

  let ptr = [0.5, 0.5];
  let raf = 0, last = 0;
  const start = performance.now() - Math.random() * 60000;
  const frameGap = reduced ? 500 : 1000 / 30; // 30fps is plenty for slow motion; reduced motion: still image, gently re-tinted

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - last < frameGap) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;

    const ease = 1 - Math.pow(0.5, dt / 3.5); // half-life ≈ 3.5s
    state.chaos += (state.target.chaos - state.chaos) * ease;
    state.hope += (state.target.hope - state.hope) * ease;
    state.pulse *= Math.pow(0.5, dt / 1.2);
    ptr[0] += (state.pointer[0] - ptr[0]) * dt * 0.6;
    ptr[1] += (state.pointer[1] - ptr[1]) * dt * 0.6;

    const time = reduced ? 30 : (now - start) / 1000;
    gl.uniform1f(u.time, time);
    gl.uniform2f(u.pointer, ptr[0], ptr[1]);
    gl.uniform1f(u.chaos, state.chaos);
    gl.uniform1f(u.hope, state.hope);
    gl.uniform1f(u.pulse, state.pulse);
    gl.uniform1f(u.scratch, state.scratch);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

  }
  raf = requestAnimationFrame(frame);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(raf); }
    else { last = 0; raf = requestAnimationFrame(frame); }
  });

  return {
    webgl: true,
    set(values) { Object.assign(state.target, values); },
    pulse(amount = 1) { state.pulse = Math.min(1.5, state.pulse + amount); },
    destroy() { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); },
  };
}
