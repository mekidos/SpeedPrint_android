  const FIRE_GLSL = `
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ v += a * n(p); p = p * 2.03 + 7.1; a *= 0.5; } return v; }
      // one fire: p.x = 0 in its middle, p.y = 0 at its foot; w = half width, hgt = height. returns heat 0..1+
      float flame(vec2 p, float w, float hgt, float t, float seed){
        float y = p.y / hgt;
        if (y < -0.05) return 0.0;
        // the flame sways and gets narrower towards the top
        float sway = (fbm(vec2(p.y * 2.3 + seed, t * 0.9)) - 0.5) * 0.5 * y;
        float x = (p.x + sway * w * 2.0) / w;
        float tongues = fbm(vec2(x * 2.6 + seed * 3.0, p.y * 3.4 / hgt - t * 2.3));
        float fine = fbm(vec2(x * 6.5 + seed, p.y * 7.0 / hgt - t * 3.6));
        float body = 1.0 - abs(x) * (0.75 + 1.3 * y);
        float v = body * 1.25 - y * (0.55 + 0.9 * (1.0 - tongues)) + (tongues - 0.5) * 0.9 + (fine - 0.5) * 0.35;
        return clamp(v * smoothstep(-0.05, 0.08, y), 0.0, 1.6);
      }
      vec3 fireCol(float v, vec3 c1, vec3 c2, vec3 c3){
        vec3 c = mix(vec3(0.0), c1, smoothstep(0.05, 0.4, v));
        c = mix(c, c2, smoothstep(0.35, 0.8, v));
        return mix(c, c3, smoothstep(0.75, 1.25, v));
      }
      // a log lying across: returns shade 0..1 (0 = no log)
      float logAt(vec2 p, vec2 a, vec2 b, float r, out float along){
        vec2 pa = p - a, ba = b - a; float k = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
        along = k; return smoothstep(r, r * 0.82, length(pa - ba * k));
      }
      float sparks(vec2 p, float t, float amount){
        float s = 0.0;
        for (int i = 0; i < 14; i++){
          float fi = float(i), sp = 0.25 + h(vec2(fi, 3.0)) * 0.5, life = fract(t * sp + h(vec2(fi, 7.0)));
          vec2 q = vec2((h(vec2(fi, 1.0)) - 0.5) * 1.6 + sin(t * 2.0 + fi) * 0.05 * life, 0.1 + life * 1.1);
          s += smoothstep(0.012, 0.0, length(p - q)) * (1.0 - life) * step(h(vec2(fi, 9.0)), amount);
        }
        return s;
      }`;
  const fireMat = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, vid: { value: null }, useVid: { value: 0 }, aspect: { value: 1 }, vAspect: { value: 16 / 9 }, kind: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      varying vec2 vUv; uniform float t; uniform sampler2D vid; uniform float useVid; uniform float aspect; uniform float vAspect; uniform float kind;
      ${FIRE_GLSL}
      void main(){
        if (useVid > 0.5) {
          vec2 uv = vUv; float r = aspect / vAspect;
          if (r > 1.0) uv.y = 0.5 + (uv.y - 0.5) / r; else uv.x = 0.5 + (uv.x - 0.5) * r;
          gl_FragColor = vec4(texture2D(vid, uv).rgb, 1.0); return;
        }
        // p: x from -aspect/2 .. aspect/2 (0 = middle), y 0 (bottom) .. 1 (top)
        vec2 p = vec2((vUv.x - 0.5) * aspect, vUv.y);
        vec3 col; float heat = 0.0, al;
        vec3 c1 = vec3(0.75, 0.10, 0.01), c2 = vec3(1.0, 0.48, 0.05), c3 = vec3(1.0, 0.93, 0.62);
        if (kind < 0.5) {
          // 1 fireplace: brick wall behind, two logs, a broad fire
          vec2 b = vec2(p.x * 5.0 + step(1.0, mod(p.y * 9.0, 2.0)) * 0.5, p.y * 9.0);
          float mortar = smoothstep(0.06, 0.02, min(fract(b.x), fract(b.y)));
          col = vec3(0.10, 0.05, 0.035) * (0.6 + 0.6 * n(floor(b) * 3.1)) * (1.0 - 0.6 * mortar);
          heat = flame(p - vec2(-0.25, 0.2), 0.42, 0.85, t, 1.0) + flame(p - vec2(0.3, 0.2), 0.4, 0.75, t * 1.1, 4.0) + flame(p - vec2(0.02, 0.24), 0.5, 1.0, t * 0.95, 8.0) * 0.9;
          col += vec3(0.5, 0.16, 0.03) * (0.35 + 0.15 * sin(t * 9.0)) * (1.0 - p.y);          // the wall glows
          col = mix(col, fireCol(heat, c1, c2, c3), clamp(heat * 1.4, 0.0, 1.0));
          float l1 = logAt(p, vec2(-0.75, 0.13), vec2(0.7, 0.2), 0.085, al), a1 = al;
          float l2 = logAt(p, vec2(-0.55, 0.26), vec2(0.8, 0.1), 0.075, al);
          float lg = max(l1, l2);
          vec3 bark = vec3(0.13, 0.07, 0.04) * (0.5 + n(vec2(p.x * 40.0, p.y * 9.0))) + vec3(1.0, 0.3, 0.03) * pow(n(vec2(p.x * 14.0 + t * 0.3, p.y * 30.0 - t)), 3.0) * 1.6;
          col = mix(col, bark, lg * 0.92);
          col += fireCol(flame(p - vec2(0.0, 0.16), 0.75, 0.42, t * 1.3, 12.0), c1, c2, c3) * 0.55;   // small flames in front of the logs
          col += vec3(1.0, 0.7, 0.3) * sparks(p, t, 0.6);
          col += vec3(1.0, 0.25, 0.02) * smoothstep(0.1, 0.0, p.y) * (0.5 + 0.5 * n(vec2(p.x * 25.0, t)));   // ember bed
          void(a1);
        } else if (kind < 1.5) {
          // 2 camp fire at night: stars, stones, logs leaning together
          col = mix(vec3(0.015, 0.02, 0.05), vec3(0.0, 0.0, 0.015), p.y);
          col += vec3(0.8, 0.85, 1.0) * step(0.997, h(floor(p * 90.0))) * (0.5 + 0.5 * sin(t * 3.0 + p.x * 40.0)) * smoothstep(0.35, 0.8, p.y);
          heat = flame(p - vec2(0.0, 0.17), 0.33, 1.05, t, 2.0) + flame(p - vec2(-0.12, 0.17), 0.22, 0.7, t * 1.2, 6.0) * 0.8 + flame(p - vec2(0.13, 0.17), 0.2, 0.62, t * 1.15, 9.0) * 0.8;
          col += vec3(0.45, 0.17, 0.04) * exp(-length(p - vec2(0.0, 0.3)) * 2.2) * (0.8 + 0.2 * sin(t * 11.0));
          float l1 = logAt(p, vec2(-0.42, 0.05), vec2(0.08, 0.42), 0.055, al), l2 = logAt(p, vec2(0.42, 0.05), vec2(-0.08, 0.42), 0.055, al), l3 = logAt(p, vec2(-0.05, 0.03), vec2(0.03, 0.4), 0.05, al);
          vec3 bark = vec3(0.12, 0.065, 0.035) * (0.5 + n(vec2(p.x * 30.0, p.y * 30.0))) + vec3(1.0, 0.32, 0.03) * pow(n(vec2(p.x * 16.0, p.y * 16.0 - t)), 3.0) * 1.2;
          col = mix(col, bark, max(l1, max(l2, l3)) * 0.95);
          col = mix(col, fireCol(heat, c1, c2, c3), clamp(heat * 1.25, 0.0, 1.0) * 0.92);
          for (int i = 0; i < 9; i++) {      // ring of stones
            float fi = float(i); vec2 c = vec2((fi - 4.0) * 0.17, 0.045 + 0.02 * sin(fi * 2.0));
            float st = smoothstep(0.075, 0.062, length((p - c) * vec2(1.0, 1.5)));
            col = mix(col, vec3(0.2, 0.19, 0.18) * (0.55 + 0.5 * n(p * 30.0 + fi)) + vec3(0.5, 0.2, 0.05) * 0.5 * smoothstep(0.0, 0.1, p.y - c.y + 0.03), st);
          }
          col += vec3(1.0, 0.7, 0.3) * sparks(p, t, 0.9);
        } else if (kind < 2.5) {
          // 3 glowing coals with small flames
          col = vec3(0.03, 0.012, 0.008);
          vec2 g = p * vec2(9.0, 14.0); vec2 gi = floor(g), gf = fract(g);
          float d = 1.0; vec2 id = vec2(0.0);
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = vec2(float(i), float(j)); vec2 r = o + vec2(h(gi + o), h(gi + o + 5.0)) - gf; float dd = dot(r, r); if (dd < d) { d = dd; id = gi + o; } }
          float pulse = 0.5 + 0.5 * sin(t * (0.6 + h(id) * 1.6) + h(id + 2.0) * 6.28);
          float coal = smoothstep(0.55, 0.1, p.y) * (1.0 - smoothstep(0.1, 0.5, d));
          col += mix(vec3(0.6, 0.06, 0.0), vec3(1.0, 0.55, 0.1), pulse * (1.0 - d * 2.0)) * coal * (0.5 + 0.7 * pulse);
          col *= 0.7 + 0.6 * smoothstep(0.25, 0.0, d);
          heat = flame(p - vec2(-0.5, 0.3), 0.3, 0.45, t * 1.3, 3.0) + flame(p - vec2(0.05, 0.33), 0.36, 0.55, t * 1.2, 5.0) + flame(p - vec2(0.55, 0.3), 0.3, 0.42, t * 1.4, 7.0);
          col = mix(col, fireCol(heat, c1, c2, c3), clamp(heat, 0.0, 1.0) * 0.8);
          col += vec3(1.0, 0.6, 0.2) * sparks(p, t, 0.4);
        } else if (kind < 3.5) {
          // 4 magic fire: blue and green, glittering sparks
          col = mix(vec3(0.01, 0.02, 0.05), vec3(0.0, 0.0, 0.02), p.y);
          heat = flame(p - vec2(0.0, 0.1), 0.55, 1.05, t * 0.9, 2.0) + flame(p - vec2(-0.4, 0.1), 0.3, 0.7, t, 6.0) * 0.9 + flame(p - vec2(0.42, 0.1), 0.3, 0.75, t * 1.1, 11.0) * 0.9;
          vec3 m = fireCol(heat, vec3(0.05, 0.12, 0.8), vec3(0.05, 0.85, 0.75), vec3(0.85, 1.0, 0.9));
          m = mix(m, m.brg, 0.5 + 0.5 * sin(t * 0.4 + p.x * 2.0));
          col = mix(col, m, clamp(heat * 1.3, 0.0, 1.0));
          col += vec3(0.6, 1.0, 0.9) * sparks(p, t * 0.7, 1.0) * 1.3;
          col += vec3(0.1, 0.5, 0.6) * smoothstep(0.12, 0.0, p.y) * (0.6 + 0.4 * n(vec2(p.x * 20.0, t)));
        } else {
          // 5 wall of fire across the whole width
          col = vec3(0.05, 0.01, 0.0);
          for (int i = 0; i < 6; i++) { float fi = float(i); heat += flame(p - vec2((fi - 2.5) * 0.28, 0.02), 0.26, 0.75 + 0.3 * h(vec2(fi, 2.0)), t * (0.9 + 0.1 * fi), fi * 3.7) * 0.8; }
          col = mix(col, fireCol(heat, c1, c2, c3), clamp(heat * 1.2, 0.0, 1.0));
          col += vec3(1.0, 0.7, 0.3) * sparks(p, t * 1.3, 1.0);
          col += vec3(1.0, 0.3, 0.02) * smoothstep(0.08, 0.0, p.y);
        }
        col *= 1.0 - 0.35 * smoothstep(0.55, 1.0, abs(vUv.x - 0.5) * 2.0);
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  // small flames standing on the paper (paper catches fire, laser burns a hole)
  const flameMat = () => new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, power: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vUv; uniform float t; uniform float power; ${FIRE_GLSL}
      void main(){ vec2 p = vec2(vUv.x - 0.5, vUv.y); float v = flame(p, 0.3, 0.95, t * 1.4, 3.0) * power;
        vec3 c = fireCol(v, vec3(0.75, 0.10, 0.01), vec3(1.0, 0.48, 0.05), vec3(1.0, 0.93, 0.62)); gl_FragColor = vec4(c, clamp(v, 0.0, 1.0)); }`
  });
  const flames = [];
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), flameMat()); m.visible = false; m.rotation.x = -0.5; scene.add(m); flames.push(m); }
