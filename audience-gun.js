import { gunAim } from './audience-aim.js?v=eecc35c6f1';
// Lightweight renderer of the project's own glTF pistol, without a CDN/runtime dependency.
const identity = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const mul = (a, b) => Array.from({ length: 16 }, (_, i) => { const row = i % 4, col = Math.floor(i / 4); return a[row] * b[col * 4] + a[row + 4] * b[col * 4 + 1] + a[row + 8] * b[col * 4 + 2] + a[row + 12] * b[col * 4 + 3]; });
function transform(node) {
  if (node.matrix) return node.matrix;
  const [x, y, z, w] = node.rotation || [0, 0, 0, 1], [sx, sy, sz] = node.scale || [1, 1, 1], [tx, ty, tz] = node.translation || [0, 0, 0];
  return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1];
}
const point = (m, p, direction = false) => [0, 1, 2].map(i => m[i] * p[0] + m[i + 4] * p[1] + m[i + 8] * p[2] + (direction ? 0 : m[i + 12]));
export class AudienceGun {
  constructor(url) {
    this.root = document.createElement('div'); this.root.className = 'aud-gun'; this.root.setAttribute('aria-hidden', 'true');
    this.canvas = document.createElement('canvas'); this.canvas.width = 440; this.canvas.height = 300;
    this.rotator = document.createElement('div'); this.rotator.className = 'aud-gun-rotator'; this.rotator.append(this.canvas);
    this.flash = document.createElement('i'); this.flash.className = 'aud-muzzle-flash'; this.rotator.append(this.flash);
    this.root.append(this.rotator); document.body.append(this.root);
    this.laser = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); this.laser.classList.add('aud-laser'); this.laser.setAttribute('aria-hidden', 'true');
    this.beam = document.createElementNS(this.laser.namespaceURI, 'line'); this.laser.append(this.beam); document.body.append(this.laser);
    this.sight = document.createElement('div'); this.sight.className = 'aud-sight'; this.sight.setAttribute('aria-hidden', 'true'); this.sight.innerHTML = '<i></i><b></b>'; document.body.append(this.sight);
    this.target = { x: innerWidth / 2, y: innerHeight / 2 }; this.aim(this.target.x, this.target.y);
    this.root.dataset.source = url;
    this.load(url).catch(error => { this.root.classList.add('unavailable'); this.root.title = error.message; });
  }
  async load(url) {
    const response = await fetch(url); if (!response.ok) throw new Error('Не удалось загрузить модель пистолета');
    const gltf = await response.json();
    const buffers = await Promise.all(gltf.buffers.map(async b => (await fetch(new URL(b.uri, new URL(url, location.href)))).arrayBuffer()));
    const read = id => {
      const a = gltf.accessors[id], v = gltf.bufferViews[a.bufferView], size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
      const bytes = { 5126: 4, 5125: 4, 5123: 2, 5121: 1 }[a.componentType];
      const d = new DataView(buffers[v.buffer]), start = (v.byteOffset || 0) + (a.byteOffset || 0), stride = v.byteStride || bytes * size;
      const getter = { 5126: 'getFloat32', 5125: 'getUint32', 5123: 'getUint16', 5121: 'getUint8' }[a.componentType];
      return Array.from({ length: a.count }, (_, i) => Array.from({ length: size }, (_, j) => d[getter](start + i * stride + j * bytes, true)));
    };
    const vertices = [];
    const walk = (id, parent) => {
      const node = gltf.nodes[id], world = mul(parent, transform(node));
      if (node.mesh != null) for (const primitive of gltf.meshes[node.mesh].primitives) {
        const positions = read(primitive.attributes.POSITION), normals = read(primitive.attributes.NORMAL), uvs = read(primitive.attributes.TEXCOORD_0);
        const indices = primitive.indices != null ? read(primitive.indices).map(i => i[0]) : positions.map((_, i) => i);
        for (const i of indices) vertices.push({ p: point(world, positions[i]), n: point(world, normals[i], true), uv: uvs[i], mesh: node.mesh });
      }
      for (const child of node.children || []) walk(child, world);
    };
    for (const node of gltf.scenes[gltf.scene || 0].nodes) walk(node, identity());
    const min = [0, 1, 2].map(i => Math.min(...vertices.map(v => v.p[i]))), max = [0, 1, 2].map(i => Math.max(...vertices.map(v => v.p[i])));
    const extent = Math.max(...max.map((v, i) => v - min[i]));
    const slideMesh = gltf.meshes.findIndex(m => m.name === 'slide');
    const slide = vertices.filter(v => v.mesh === slideMesh), front = Math.max(...slide.map(v => v.p[2]));
    const face = slide.filter(v => Math.abs(v.p[2] - front) < extent * .001);
    const muzzle = [0, 1, 2].map(i => face.reduce((n, v) => n + v.p[i], 0) / face.length);
    const project = p => {
      const n = p.map((v, i) => (v - (min[i] + max[i]) / 2) / extent * 1.6);
      return { x: ((n[0] * .38 - n[2] * .925) * .85 + 1) / 2, y: (1 - (-n[0] * .14 + n[1] * .985 - n[2] * .058) * 1.17) / 2 };
    };
    this.muzzleUV = project(muzzle); this.pivotUV = project([muzzle[0], muzzle[1], muzzle[2] - extent * .4]);
    this.rotator.style.transformOrigin = `${this.pivotUV.x * 100}% ${this.pivotUV.y * 100}%`;
    this.flash.style.left = `${this.muzzleUV.x * 100}%`; this.flash.style.top = `${this.muzzleUV.y * 100}%`;
    const data = new Float32Array(vertices.flatMap(v => [...v.p.map((x, i) => (x - (min[i] + max[i]) / 2) / extent * 1.6), ...v.n, ...v.uv]));
    const image = new Image(); image.src = new URL(gltf.images[0].uri, new URL(url, location.href)).href; await image.decode();
    const gl = this.canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false });
    if (!gl) throw new Error('Для модели пистолета нужен WebGL');
    const shader = (type, source) => { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER, `attribute vec3 p; attribute vec3 n; attribute vec2 uv; varying vec2 vuv; varying vec3 vn;
      void main(){ vec3 right=vec3(.38,0.,-.925); vec3 up=vec3(-.14,.985,-.058); vec3 front=vec3(.91,.15,.38);
      gl_Position=vec4(dot(p,right)*.85,dot(p,up)*1.17,dot(p,front)*.6,1.); vuv=uv; vn=normalize(n); }`));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, `precision mediump float; varying vec2 vuv; varying vec3 vn; uniform sampler2D tex;
      void main(){ vec4 c=texture2D(tex,vuv); float l=.52+.48*abs(dot(normalize(vn),normalize(vec3(.4,.8,.6)))); gl_FragColor=vec4(c.rgb*l,c.a); }`));
    gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program); const buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    for (const [name, size, offset] of [['p', 3, 0], ['n', 3, 12], ['uv', 2, 24]]) { const at = gl.getAttribLocation(program, name); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, 32, offset); }
    const texture = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texture); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0); gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, vertices.length);
    this.root.classList.add('ready'); this.aim(this.target.x, this.target.y);
  }
  aim(x, y) {
    this.target = { x, y };
    const r = this.root.getBoundingClientRect();
    const pivot = this.pivotUV || { x: .5, y: .5 }, muzzle = this.muzzleUV || { x: .27, y: .18 };
    const pose = gunAim(this.target, { x: r.left + r.width * pivot.x, y: r.top + r.height * pivot.y }, { x: r.width * (muzzle.x - pivot.x), y: r.height * (muzzle.y - pivot.y) });
    this.rotator.style.transform = `rotate(${pose.angle}deg)`;
    for (const [k, v] of Object.entries({ x1: pose.muzzle.x, y1: pose.muzzle.y, x2: x, y2: y })) this.beam.setAttribute(k, v);
    this.sight.style.left = `${x}px`; this.sight.style.top = `${y}px`;
  }
  fire() { this.root.classList.remove('firing'); void this.root.offsetWidth; this.root.classList.add('firing'); }
  mode(active) { this.root.classList.toggle('active', active); }
  targeting(active) { this.laser.classList.toggle('active', active); this.sight.classList.toggle('active', active); }
  layer(workshop) { this.root.classList.toggle('workshop', workshop); this.laser.classList.toggle('workshop', workshop); }
  dispose() { this.root.remove(); this.laser.remove(); this.sight.remove(); }
}
