/* draw.js: how the crows look. WebGL2, no libraries.
 * Three layers: the winter sky, the flock while it is still weather, the birds.
 * URL: ?t=30 starts at 30 s, &hold freezes there, &n=4000 sets the count.
 */
(() => {
  'use strict';
  const { Flock, T, smooth } = window.Murder, q = new URLSearchParams(location.search);
  const scene = null;
  const cv = document.getElementById('sky'), gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  const say = document.getElementById('say');
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) { say.textContent = 'This piece needs WebGL 2 with float buffers.'; say.style.opacity = 1; return; }

  const NOISE = `
  float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
  vec3 clear_(vec3 d){float e=max(d.y,0.);
    vec3 c=mix(vec3(.86,.70,.56),vec3(.66,.67,.70),smoothstep(0.,.16,e));
    return mix(c,vec3(.36,.42,.51),smoothstep(.10,.8,e));}
  `;
  const compile = (vs, fs) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;\n' + s); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o);
    }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
    return { p, u };
  };
  const FULL = `out vec2 uv;void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0.,1.);}`;

  // Sky, field and treeline, with the flock's own cloud composited among the real ones.
  const sky = compile(FULL, NOISE + `
  in vec2 uv;out vec4 o;uniform vec3 R,U,F;uniform vec2 fov;uniform float t;uniform sampler2D den;uniform vec2 px;uniform vec3 cloudAt;
  void main(){
    vec2 s=uv*2.-1.;vec3 d=normalize(F+R*s.x*fov.x+U*s.y*fov.y);
    vec3 c=clear_(d);float az=atan(d.x,-d.z);
    if(d.y>0.){                                   // ordinary winter cloud, the flock's alibi
      vec2 g=d.xz/(d.y+.13);float n=fbm(g*.75+vec2(t*.004,1.7)),m=fbm(g*2.1+vec2(9.+t*.006,4.));
      float a=smoothstep(.43,.70,n*.8+m*.26);
      vec3 body=mix(vec3(.60,.60,.63),vec3(.30,.33,.39),smoothstep(.5,.95,n*.75+m*.4));
      c=mix(c,body,a*smoothstep(.0,.12,d.y)*.86);
      vec2 b=vec2(az*2.2,d.y*9.);float low=fbm(b*1.3+vec2(t*.005,20.));   // a long bank near the horizon
      c=mix(c,vec3(.47,.47,.51),smoothstep(.46,.70,low)*smoothstep(.02,.07,d.y)*(1.-smoothstep(.16,.30,d.y))*.7);
    }
    // the flock as weather
    vec3 ca=normalize(cloudAt);float caz=atan(ca.x,-ca.z);vec2 w=vec2(az-caz,d.y-ca.y);
    vec2 e=w*vec2(5.,11.);float n=fbm(e+vec2(3.+t*.006,1.)),m=fbm(e*2.7+vec2(t*.012,8.)),h=fbm(e*7.+vec2(5.,t*.02));
    vec2 q=uv+(vec2(n,fbm(e+7.))-.5)*px*vec2(90.,46.);
    float D=1.-exp(-texture(den,q).r*1.5);              // thickness, saturating the way fog does
    float body=D*1.25+(n-.5)*.95+(m-.5)*.45+(h-.5)*.18;
    float a=smoothstep(.30,1.05,body)*smoothstep(.02,.30,D);
    float below=1.-exp(-texture(den,q+vec2(0.,px.y*26.)).r*1.5);   // more cloud overhead means less light here
    float dark=smoothstep(.15,1.15,D*.35+below*.45+(m-.5)*1.1+(h-.5)*.4);
    vec3 cc=mix(vec3(.545,.550,.585),vec3(.265,.288,.342),dark);
    c=mix(c,cc,a*mix(.72,.94,dark));
    if(d.y<.034){                                 // snow, and a shelterbelt a long way off
      float tr=.007+.013*fbm(vec2(az*26.,3.))+.010*pow(vn(vec2(az*170.,1.)),2.)*step(.45,vn(vec2(az*5.,9.)));
      vec3 wood=vec3(.27,.27,.31);c=mix(c,wood,(1.-smoothstep(tr-.0012,tr+.0012,d.y))*.92);
      if(d.y<0.){float k=1.7/-d.y;vec2 g=d.xz*k;float f=exp(-k/260.);
        float dr=fbm(g*vec2(.10,.28))+.35*fbm(g*vec2(.9,1.6));
        float st=smoothstep(.74,.95,vn(g*vec2(38.,9.)))*step(.62,vn(g*.9))*exp(-k/14.);
        vec3 sn=mix(vec3(.55,.59,.67),vec3(.80,.79,.80),smoothstep(.35,.9,dr));sn=mix(sn,vec3(.42,.37,.31),st*.6);
        c=mix(vec3(.69,.66,.65),sn,.25+.75*f);}
    }
    c*=1.-.22*dot(s*vec2(.75,.6),s*vec2(.75,.6));c+=(h21(gl_FragCoord.xy+fract(t))-.5)/200.;
    o=vec4(c,1.);}`);

  const puff = compile(`
  layout(location=1)in vec3 ip;layout(location=4)in vec3 ia;uniform mat4 VP;uniform float asp,fy;out vec2 q;flat out float w;
  void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec4 c=VP*vec4(ip,1.);float r=17./max(c.w,1.)/fy;
    w=(1.-ia.z)*smoothstep(60.,200.,c.w);c.xy+=q*vec2(r/asp,r)*c.w;gl_Position=w<.01?vec4(2.,2.,2.,1.):c;}`,
    `in vec2 q;flat in float w;out vec4 o;uniform float k;void main(){float d=1.-dot(q,q);if(d<0.)discard;o=vec4(d*d*w*k);}`);

  const bird = compile(`
  layout(location=0)in vec4 v;layout(location=1)in vec3 ip;layout(location=2)in vec3 f_;layout(location=3)in vec3 u_;layout(location=4)in vec3 ia;
  layout(location=5)in vec4 lb;                 // wings shut, body tipped up, legs down, head turned
  uniform mat4 VP;uniform vec3 eye;out vec3 wp;out float dist;flat out float cr;out float tip;
  void main(){
    vec3 f=normalize(f_),r=normalize(cross(f,u_)),u=cross(r,f);vec3 p=v.xyz;float s=sign(v.x),l=abs(v.x),ph=ia.x,am=ia.y;tip=l;
    if(v.w==1.){                                  // shoulder leads, wrist follows, the wing folds on the way up
      float a=.13+am*.62*sin(ph)+.03*(1.-am),b=-.07+am*.70*sin(ph-1.05);
      float up=max(0.,cos(ph))*am,i=min(l,.21)-.035,e=max(0.,l-.21)*(1.-.30*up);
      p.x=.035+i*cos(a)+e*cos(a+b);p.y=v.y+i*sin(a)+e*sin(a+b);p.x*=s;
      p.z=v.z-up*.16*smoothstep(.18,.46,l)+am*.05*smoothstep(.1,.4,l)*max(0.,-cos(ph));
      float k=clamp((l-.035)/.427,0.,1.);         // shut: a blade laid along the flank, tips over the tail
      p=mix(p,vec3(s*(.054-k*.040),.006+v.z*.36*(1.-k*.7)*mix(.45,1.,smoothstep(0.,.35,k))+.018*k,.105-k*.415),smoothstep(0.,1.,lb.x));
    }
    if(v.w==3.){float a=lb.w,z=p.z-.10;p.z=.10+z*cos(a)-p.x*sin(a);p.x=p.x*cos(a)+z*sin(a);}
    if(v.w==2.){p.y=mix(-.03,p.y,lb.z);p.xz*=lb.z;}
    else{float a=lb.y;p.yz=vec2(p.y*cos(a)+p.z*sin(a),p.z*cos(a)-p.y*sin(a));}
    wp=ip+r*p.x+u*p.y+f*p.z;dist=length(wp-eye);cr=ia.z;gl_Position=cr<.02?vec4(2.,2.,2.,1.):VP*vec4(wp,1.);}`,
    NOISE + `in vec3 wp;in float dist;flat in float cr;in float tip;out vec4 o;uniform vec3 eye;
  void main(){vec3 n=normalize(cross(dFdx(wp),dFdy(wp))),d=normalize(wp-eye);if(dot(n,d)>0.)n=-n;
    float sky_=.5+.5*n.y,rim=pow(1.-abs(dot(n,d)),3.),sh=pow(max(0.,dot(reflect(d,n),normalize(vec3(.35,.8,-.45)))),14.);
    vec3 c=vec3(.016,.018,.026)+vec3(.030,.034,.048)*sky_+vec3(.05,.06,.09)*rim+vec3(.10,.12,.19)*sh;
    c=mix(c,clear_(vec3(d.x,max(d.y,.05),d.z))*.80,1.-exp(-dist/620.));
    o=vec4(c,smoothstep(.02,.55,cr));}`);

  // One crow, about 0.92 m across, nose along +z. Flat facets on purpose.
  const mesh = (() => {
    const v = []; let part = 0; const tri = (...p) => p.forEach(a => v.push(...a, part));      // part: 0 body, 1 wing, 2 leg, 3 head
    const ring = (z, w, h, y) => [0, 1, 2, 3, 4, 5].map(i => { const a = i / 6 * Math.PI * 2 + Math.PI / 6; return [Math.cos(a) * w, y + Math.sin(a) * h, z]; });
    const rs = [ring(-0.17, 0.016, 0.014, 0.004), ring(-0.07, 0.040, 0.038, 0), ring(0.04, 0.050, 0.050, -0.004), ring(0.125, 0.036, 0.038, 0.002), ring(0.165, 0.031, 0.032, 0.010), ring(0.205, 0.019, 0.020, 0.008)];
    for (let k = 0; k + 1 < rs.length; k++) for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; part = k > 2 ? 3 : 0; tri(rs[k][i], rs[k + 1][i], rs[k + 1][j]); tri(rs[k][i], rs[k + 1][j], rs[k][j]); }
    part = 3; const beak = [0, 0.000, 0.268]; for (let i = 0; i < 6; i++) tri(rs[5][i], beak, rs[5][(i + 1) % 6]);
    part = 0; const tail = [[-0.066, -0.315], [-0.040, -0.338], [0, -0.346], [0.040, -0.338], [0.066, -0.315]];   // squared-off fan
    for (let i = 0; i < 4; i++) tri([0, 0.004, -0.13], [tail[i][0] * 0.5, 0.003, tail[i][1]], [tail[i + 1][0] * 0.5, 0.003, tail[i + 1][1]]);
    part = 2; for (const s of [-1, 1]) {                                       // legs, knees back, three toes forward and one behind
      const h = [0.020 * s, -0.030, -0.012], a = [0.026 * s, -0.105, -0.028], f = [0.028 * s, -0.168, 0.004];
      const bar = (p, q, w) => { tri([p[0] - w, p[1], p[2]], [p[0] + w, p[1], p[2]], [q[0], q[1], q[2]]); tri([p[0], p[1], p[2] - w], [p[0], p[1], p[2] + w], [q[0], q[1], q[2]]); };
      bar(h, a, 0.015); bar(f, a, 0.005); bar(a, f, 0.005);
      for (const [x, z] of [[-0.020, 0.044], [0, 0.056], [0.020, 0.044], [0, -0.034]]) tri([f[0] - 0.005, f[1], f[2]], [f[0] + 0.005, f[1], f[2]], [f[0] + x, f[1], f[2] + z]);
    }
    part = 1; for (const s of [-1, 1]) {
      const lead = [[0.03, 0.095], [0.12, 0.128], [0.21, 0.140], [0.285, 0.122]], trail = [[0.03, -0.085], [0.12, -0.098], [0.21, -0.088], [0.285, -0.050]];
      const P = a => [a[0] * s, 0.012, a[1]];
      for (let i = 0; i < 3; i++) { tri(P(lead[i]), P(lead[i + 1]), P(trail[i])); tri(P(lead[i + 1]), P(trail[i + 1]), P(trail[i])); }
      const tips = [[0.425, 0.066], [0.462, 0.022], [0.455, -0.026], [0.420, -0.068], [0.366, -0.092], [0.318, -0.092]];  // the fingers
      for (let i = 0; i < 6; i++) {
        const a = i / 6, b = (i + 1) / 6, at = t => [0.285, 0.122 - 0.172 * t], A = at(a), B = at(b), t = tips[i], m = 0.62;
        const A2 = [A[0] + (t[0] - A[0]) * m, A[1] + (t[1] - A[1]) * m + 0.012], B2 = [B[0] + (t[0] - B[0]) * m, B[1] + (t[1] - B[1]) * m - 0.010];
        tri(P(A), P(A2), P(B)); tri(P(A2), P(B2), P(B)); tri(P(A2), P(t), P(B2));
      }
    }
    return new Float32Array(v);
  })();

  const n = +(q.get('n') || (scene ? 170 : 7000)), flock = new Flock(scene ? { n, world: scene.world, goal: scene.goal, camera: scene.eye } : { n }), F = 16, inst = new Float32Array(n * F);
  const vao = (withMesh) => {
    const a = gl.createVertexArray(); gl.bindVertexArray(a);
    if (withMesh) { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); }
    gl.bindBuffer(gl.ARRAY_BUFFER, ib);
    for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, 3, gl.FLOAT, false, F * 4, i * 12); gl.vertexAttribDivisor(i + 1, 1); }
    gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, F * 4, 48); gl.vertexAttribDivisor(5, 1);
    return a;
  };
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW);
  const birdVAO = vao(true), puffVAO = vao(false), noVAO = gl.createVertexArray();
  // Things that aren't birds: poles, wires, a fence, and the odd peanut.
  const solid = compile(`layout(location=0)in vec4 v;uniform mat4 VP;uniform vec3 at,eye;out vec3 wp;out float sh;void main(){wp=v.xyz+at;sh=v.w;gl_Position=VP*vec4(wp,1.);}`,
    NOISE + `in vec3 wp;in float sh;out vec4 o;uniform vec3 eye,tint;void main(){vec3 n=normalize(cross(dFdx(wp),dFdy(wp))),d=wp-eye;float l=length(d);d/=l;if(dot(n,d)>0.)n=-n;
    vec3 c=sh*tint*(.55+.45*n.y+.25*max(0.,dot(n,normalize(vec3(.35,.8,-.45)))));c*=.86+.28*vn(vec2(atan(n.x,n.z)*9.,wp.y*1.3));
    o=vec4(mix(c,clear_(vec3(d.x,max(d.y,.05),d.z))*.80,1.-exp(-l/420.)),1.);}`);
  const still = data => { const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); return a; };
  const nutMesh = (() => {                                                    // two bulges and a waist, a bit generous so you can see it
    const v = [], ring = k => { const z = k / 8 * 2 - 1, r = 0.021 * Math.sqrt(Math.max(0, 1 - z ** 4)) * (0.80 + 0.32 * Math.cos(z * 5.2) * -1 + 0.1); return [0, 1, 2, 3, 4, 5, 6].map(i => [Math.cos(i / 6 * 6.2832) * r, 0.012 + Math.sin(i / 6 * 6.2832) * r, z * 0.052, 1]); };
    for (let k = 0; k < 8; k++) { const a = ring(k), b = ring(k + 1); for (let i = 0; i < 6; i++) v.push(...a[i], ...b[i], ...b[i + 1], ...a[i], ...b[i + 1], ...a[i + 1]); } return new Float32Array(v);
  })();
  const sceneVAO = scene && still(scene.mesh), nutVAO = still(nutMesh);
  const den = gl.createTexture(), fb = gl.createFramebuffer(); let W = 0, H = 0, dw, dh;
  function size() {
    const r = Math.min(devicePixelRatio || 1, 2), w = Math.round(cv.clientWidth * r), h = Math.round(cv.clientHeight * r);
    if (w === W && h === H) return; W = cv.width = w; H = cv.height = h; dh = 360; dw = Math.max(2, Math.round(360 * w / h));
    gl.bindTexture(gl.TEXTURE_2D, den); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, dw, dh, 0, gl.RGBA, gl.HALF_FLOAT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, den, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  // You stand still and turn your head. Drag to look somewhere else; let go and your eye drifts back.
  const eye = [0, 1.7, 0]; let yaw = 0, pitch = 0.2, dy = 0, dp = 0, drag = null, moved = 0, view = null;
  cv.onpointerdown = e => { moved = 0; drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => { if (!drag) return; moved += Math.abs(e.clientX - drag[0]) + Math.abs(e.clientY - drag[1]); dy -= (e.clientX - drag[0]) * 0.003; dp += (e.clientY - drag[1]) * 0.003; drag = [e.clientX, e.clientY]; };
  cv.onpointercancel = () => { drag = null; };
  cv.onpointerup = e => {
    drag = null; if (!scene || moved > 6 || !view) return;
    const x = (e.clientX / cv.clientWidth * 2 - 1) * view.w, y = (1 - e.clientY / cv.clientHeight * 2) * view.h, d = [0, 1, 2].map(c => view.F[c] + view.R[c] * x + view.U[c] * y);
    if (d[1] < -0.02) { const k = Math.min(45, eye[1] / -d[1]); flock.drop(eye[0] + d[0] * k, eye[2] + d[2] * k); } else flock.startle(...eye);
  };
  function look(dt) {
    if (scene) { yaw = scene.yaw; pitch = scene.pitch; return; }                // here your eye stays where you put it
    const c = flock.t % T.cycle, w1 = smooth(T.breakAt + 4, T.breakAt + 16, c) * (1 - smooth(52, 64, c)), at = flock.cloudCentre(flock.t, [0, 0, 0]);
    const el = Math.atan2(at[1] - 1.7, -at[2]);
    const wheel = smooth(56, 68, c) * (1 - smooth(T.wheelEnd, T.wheelEnd + 14, c));
    const p = el * 0.86 * (1 - w1) * (1 - wheel) + 0.17 * w1 + 0.44 * wheel, k = Math.min(1, dt * 1.2);
    pitch += (p - pitch) * k; yaw += (0.05 * Math.sin(flock.t * 0.08) - yaw) * k;
    if (!drag) { dy *= 1 - Math.min(1, dt * 0.5); dp *= 1 - Math.min(1, dt * 0.5); }
  }
  const cloudAt = [0, 0, 0];
  function draw() {
    size(); const y = yaw + dy, p = Math.max(-1.2, Math.min(1.45, pitch + dp)), asp = W / H, fy = Math.tan((asp < 1 ? 66 : 52) * Math.PI / 360), near = 0.12, far = 1500;
    const Fw = [Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)], R = [Math.cos(y), 0, Math.sin(y)];
    const U = [R[1] * Fw[2] - R[2] * Fw[1], R[2] * Fw[0] - R[0] * Fw[2], R[0] * Fw[1] - R[1] * Fw[0]], dot = a => a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2];
    const a = (far + near) / (far - near), b = -2 * far * near / (far - near), sx = 1 / (fy * asp), sy = 1 / fy;
    const VP = new Float32Array([R[0] * sx, U[0] * sy, Fw[0] * a, Fw[0], R[1] * sx, U[1] * sy, Fw[1] * a, Fw[1], R[2] * sx, U[2] * sy, Fw[2] * a, Fw[2], -dot(R) * sx, -dot(U) * sy, -dot(Fw) * a + b, -dot(Fw)]);
    view = { F: Fw, R, U, w: fy * asp, h: fy }; const PP = flock.P, VV = flock.F, UU = flock.U;
    for (let i = 0, o = 0; i < n; i++, o += F) {
      for (let c = 0, j = 3 * i; c < 3; c++, j++) { inst[o + c] = PP[j]; inst[o + 3 + c] = VV[j]; inst[o + 6 + c] = UU[j]; }
      inst[o + 9] = flock.phase[i] % 6.2831853; inst[o + 10] = flock.amp[i]; inst[o + 11] = flock.crisp[i];
      inst[o + 12] = flock.fold[i]; inst[o + 13] = flock.rear[i]; inst[o + 14] = flock.gear[i]; inst[o + 15] = flock.look[i];
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, dw, dh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(puff.p); gl.uniformMatrix4fv(puff.u.VP, false, VP); gl.uniform1f(puff.u.asp, asp); gl.uniform1f(puff.u.fy, fy); gl.uniform1f(puff.u.k, 0.030 * 7000 / n);
    gl.bindVertexArray(puffVAO); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(sky.p); gl.uniform3fv(sky.u.R, R); gl.uniform3fv(sky.u.U, U); gl.uniform3fv(sky.u.F, Fw); gl.uniform2f(sky.u.fov, fy * asp, fy); gl.uniform1f(sky.u.t, flock.t);
    flock.cloudCentre(flock.t, cloudAt); gl.uniform3fv(sky.u.cloudAt, cloudAt); gl.uniform2f(sky.u.px, 1 / dw, 1 / dh); gl.bindTexture(gl.TEXTURE_2D, den); gl.bindVertexArray(noVAO); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
    if (scene) {
      gl.useProgram(solid.p); gl.uniformMatrix4fv(solid.u.VP, false, VP); gl.uniform3fv(solid.u.eye, eye); gl.uniform3f(solid.u.at, 0, 0, 0); gl.uniform3f(solid.u.tint, 0.98, 0.93, 0.90);
      gl.bindVertexArray(sceneVAO); gl.drawArrays(gl.TRIANGLES, 0, scene.mesh.length / 4);
      gl.bindVertexArray(nutVAO); gl.uniform3f(solid.u.tint, 0.80, 0.56, 0.30);
      for (const u of flock.nuts) if (!u.gone) { gl.uniform3f(solid.u.at, u.x, u.y, u.z); gl.drawArrays(gl.TRIANGLES, 0, nutMesh.length / 4); }
    }
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(bird.p); gl.uniformMatrix4fv(bird.u.VP, false, VP); gl.uniform3fv(bird.u.eye, eye); gl.bindVertexArray(birdVAO); gl.drawArraysInstanced(gl.TRIANGLES, 0, mesh.length / 4, n);
  }

  const DT = 1 / 60, one = () => { flock.step(DT); look(DT); if (scene) scene.play(flock); }, advance = s => { for (let k = Math.round(s / DT); k > 0; k--) one(); };
  look(0);
  if (q.get('t')) advance(+q.get('t'));
  let last = 0, debt = 0, paused = q.has('hold');
  addEventListener('keydown', e => { if (e.code === 'Space') { paused = !paused; e.preventDefault(); } });
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    if (!paused) { debt = Math.min(debt + dt, 3 * DT); while (debt >= DT) { one(); debt -= DT; } }
    draw(); requestAnimationFrame(tick);
  }
  draw(); requestAnimationFrame(tick);
  window.murderation = { flock, scene, eye, draw, advance, get time() { return flock.t; }, set paused(v) { paused = v; } };   // for looking at one moment
})();
