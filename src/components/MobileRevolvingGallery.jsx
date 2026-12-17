import React, { useEffect, useRef } from 'react';
import { getPreferredVariantUrl, getBestSupportedFormat } from '../utils/imageHelper';

const RING_RADIUS = 2.42;
const CARD_ARC = 0.60; // ~34.4deg curved cylindrical arc per card
const CARD_HEIGHT = 3.0;
const ARC_SEGMENTS = 24;
const TEX_SIZE = 1024; // Power-of-two for full WebGL mipmapping + razor-sharp clarity
const TILT_X_RAD = 0.16;
const TILT_Z_RAD = 0.25;
const CAM_Y = 0.04;
const CAM_Z = 8.55;
const FOV_DEG = 34;

// Minimal 4x4 column-major matrix helpers (zero external dependency)
function mat4Identity(out) {
  out.fill(0);
  out[0] = out[5] = out[10] = out[15] = 1;
  return out;
}

function mat4Perspective(out, fovRad, aspect, near, far) {
  const f = 1.0 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  out.fill(0);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = 2 * far * near * nf;
  return out;
}

function mat4Multiply(out, a, b) {
  const res = new Float32Array(16);
  for (let col = 0; col < 4; col++) {
    const b0 = b[col * 4];
    const b1 = b[col * 4 + 1];
    const b2 = b[col * 4 + 2];
    const b3 = b[col * 4 + 3];
    res[col * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    res[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    res[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    res[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  out.set(res);
  return out;
}

function mat4RotateX(out, rad) {
  mat4Identity(out);
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  out[5] = c;
  out[6] = s;
  out[9] = -s;
  out[10] = c;
  return out;
}

function mat4RotateY(out, rad) {
  mat4Identity(out);
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  out[0] = c;
  out[2] = -s;
  out[8] = s;
  out[10] = c;
  return out;
}

function mat4RotateZ(out, rad) {
  mat4Identity(out);
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  out[0] = c;
  out[1] = s;
  out[4] = -s;
  out[5] = c;
  return out;
}

function mat4Translate(out, x, y, z) {
  mat4Identity(out);
  out[12] = x;
  out[13] = y;
  out[14] = z;
  return out;
}

function mat4Scale(out, s) {
  mat4Identity(out);
  out[0] = s;
  out[5] = s;
  out[10] = s;
  return out;
}

function rotateVecZ(v, rad) {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]];
}

function rotateVecX(v, rad) {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c];
}

function rotateVecY(v, rad) {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
}

function wrapAnglePi(a) {
  let x = a;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x < -Math.PI) x += Math.PI * 2;
  return x;
}

function findHitCylinderSlot(ndcX, ndcY, aspect, spinY, slotCount, angleStep, scales) {
  const tanHalf = Math.tan(((FOV_DEG / 2) * Math.PI) / 180);
  const dx0 = ndcX * tanHalf * aspect;
  const dy0 = ndcY * tanHalf;
  const dz0 = -1;
  const len = Math.hypot(dx0, dy0, dz0);
  const dirView = [dx0 / len, dy0 / len, dz0 / len];
  const origView = [0, CAM_Y, CAM_Z];

  // Transform ray from world to spinGroup local coordinates: Ry(-spinY) * Rx(-TILT_X) * Rz(-TILT_Z)
  const o1 = rotateVecZ(origView, -TILT_Z_RAD);
  const o2 = rotateVecX(o1, -TILT_X_RAD);
  const origLocal = rotateVecY(o2, -spinY);

  const d1 = rotateVecZ(dirView, -TILT_Z_RAD);
  const d2 = rotateVecX(d1, -TILT_X_RAD);
  const dirLocal = rotateVecY(d2, -spinY);

  const a = dirLocal[0] * dirLocal[0] + dirLocal[2] * dirLocal[2];
  if (a < 1e-6) return -1;
  const b = 2 * (origLocal[0] * dirLocal[0] + origLocal[2] * dirLocal[2]);

  // Check zoomed card first if any slot is scaled up, then standard ring
  const maxScale = Math.max(1.0, ...scales);
  const radiiToCheck = maxScale > 1.02 ? [RING_RADIUS * maxScale, RING_RADIUS] : [RING_RADIUS];

  for (const r of radiiToCheck) {
    const c = origLocal[0] * origLocal[0] + origLocal[2] * origLocal[2] - r * r;
    const disc = b * b - 4 * a * c;
    if (disc < 0) continue;
    const sqrtDisc = Math.sqrt(disc);
    const t = (-b - sqrtDisc) / (2 * a);
    if (t <= 0.1) continue;

    const hx = origLocal[0] + t * dirLocal[0];
    const hy = origLocal[1] + t * dirLocal[1];
    const hz = origLocal[2] + t * dirLocal[2];
    const halfH = (CARD_HEIGHT / 2) * (r / RING_RADIUS);
    if (Math.abs(hy) > halfH) continue;

    const hitAngle = Math.atan2(hx, hz);
    for (let i = 0; i < slotCount; i++) {
      const facing = Math.cos(spinY + i * angleStep);
      if (facing < 0.05) continue;
      if (Math.abs(wrapAnglePi(hitAngle - i * angleStep)) <= CARD_ARC / 2) {
        return i;
      }
    }
  }
  return -1;
}

function buildCylinderArcMesh(radius, height, arcAngle, segments) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let s = 0; s <= segments; s++) {
    const u = s / segments;
    const theta = -arcAngle / 2 + u * arcAngle;
    const x = radius * Math.sin(theta);
    const z = radius * Math.cos(theta);

    positions.push(x, height / 2, z);
    uvs.push(u, 0);

    positions.push(x, -height / 2, z);
    uvs.push(u, 1);
  }

  for (let s = 0; s < segments; s++) {
    const i0 = s * 2;
    const i1 = i0 + 1;
    const i2 = i0 + 2;
    const i3 = i0 + 3;
    indices.push(i0, i1, i2, i2, i1, i3);
  }

  return {
    positions: new Float32Array(positions),
    uvs: new Float32Array(uvs),
    indices: new Uint16Array(indices),
    indexCount: indices.length,
  };
}

function drawRoundedPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function paintCardTextureCanvas(canvas, img) {
  const ctx = canvas.getContext('2d');
  const size = TEX_SIZE;
  ctx.clearRect(0, 0, size, size);

  ctx.save();
  drawRoundedPath(ctx, 8, 8, size - 16, size - 16, 44);
  ctx.clip();

  ctx.fillStyle = '#0e0e0e';
  ctx.fillRect(0, 0, size, size);

  if (img && img.complete && img.naturalWidth > 0) {
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const targetRatio = 0.78;
    let sx = 0;
    let sy = 0;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;

    if (imgRatio > targetRatio) {
      sw = img.naturalHeight * targetRatio;
      sx = (img.naturalWidth - sw) / 2;
    } else if (imgRatio < targetRatio) {
      sh = img.naturalWidth / targetRatio;
      sy = (img.naturalHeight - sh) * 0.14;
    }

    ctx.filter = 'contrast(1.05) saturate(1.06)';
    ctx.drawImage(img, sx, sy, sw, sh, 8, 8, size - 16, size - 16);
    ctx.filter = 'none';
  }

  const grad = ctx.createLinearGradient(0, size * 0.65, 0, size);
  grad.addColorStop(0, 'rgba(5, 5, 5, 0)');
  grad.addColorStop(1, 'rgba(5, 5, 5, 0.45)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, size * 0.65, size, size * 0.35);
  ctx.restore();

  drawRoundedPath(ctx, 10, 10, size - 20, size - 20, 42);
  ctx.strokeStyle = 'rgba(212, 182, 138, 0.55)';
  ctx.lineWidth = 4;
  ctx.stroke();
}

function createShaderProgram(gl, vsSource, fsSource) {
  const compile = (type, src) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  };
  const vs = compile(gl.VERTEX_SHADER, vsSource);
  const fs = compile(gl.FRAGMENT_SHADER, fsSource);
  if (!vs || !fs) return null;

  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

const VS_SRC = `
  attribute vec3 aPos;
  attribute vec2 aUv;
  uniform mat4 uMvp;
  varying vec2 vUv;
  void main() {
    vUv = aUv;
    gl_Position = uMvp * vec4(aPos, 1.0);
  }
`;

const FS_SRC = `
  precision mediump float;
  varying vec2 vUv;
  uniform sampler2D uTex;
  uniform float uAlpha;
  uniform float uIsBack;
  uniform float uHighlight;
  void main() {
    vec4 tex = texture2D(uTex, vUv);
    if (tex.a < 0.05) discard;
    if (uIsBack > 0.5) {
      gl_FragColor = vec4(0.12, 0.13, 0.17, tex.a * 0.65);
    } else {
      vec3 rgb = tex.rgb * (1.0 + uHighlight * 0.08);
      if (uHighlight > 0.02) {
        float edgeDist = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
        float rimGlow = smoothstep(0.045, 0.012, edgeDist) * uHighlight;
        vec3 goldGlow = vec3(0.92, 0.80, 0.58);
        rgb = mix(rgb, goldGlow, rimGlow * 0.85);
      }
      gl_FragColor = vec4(rgb, tex.a * uAlpha);
    }
  }
`;

export const MobileRevolvingGallery = ({ items }) => {
  const hostRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas || !items?.length) return undefined;

    const gl =
      canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance' }) ||
      canvas.getContext('webgl', { alpha: true, antialias: true, powerPreference: 'high-performance' });
    if (!gl) return undefined;

    const program = createShaderProgram(gl, VS_SRC, FS_SRC);
    if (!program) return undefined;

    const slotCount = items.length;
    const angleStep = (Math.PI * 2) / slotCount;
    const mesh = buildCylinderArcMesh(RING_RADIUS, CARD_HEIGHT, CARD_ARC, ARC_SEGMENTS);

    const posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.positions, gl.STATIC_DRAW);

    const uvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.uvs, gl.STATIC_DRAW);

    const idxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);

    const aPosLoc = gl.getAttribLocation(program, 'aPos');
    const aUvLoc = gl.getAttribLocation(program, 'aUv');
    const uMvpLoc = gl.getUniformLocation(program, 'uMvp');
    const uTexLoc = gl.getUniformLocation(program, 'uTex');
    const uAlphaLoc = gl.getUniformLocation(program, 'uAlpha');
    const uIsBackLoc = gl.getUniformLocation(program, 'uIsBack');
    const uHighlightLoc = gl.getUniformLocation(program, 'uHighlight');

    const anisoExt =
      gl.getExtension('EXT_texture_filter_anisotropic') ||
      gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
    const maxAniso = anisoExt
      ? Math.min(gl.getParameter(anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 4, 8)
      : 1;

    const preferredFmt = getBestSupportedFormat();
    let disposed = false;

    const textures = items.map((item) => {
      const texCanvas = document.createElement('canvas');
      texCanvas.width = TEX_SIZE;
      texCanvas.height = TEX_SIZE;
      paintCardTextureCanvas(texCanvas, null);

      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (anisoExt && maxAniso > 1) {
        gl.texParameterf(gl.TEXTURE_2D, anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, maxAniso);
      }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, texCanvas);
      gl.generateMipmap(gl.TEXTURE_2D);

      const img = new window.Image();
      img.decoding = 'async';
      img.onload = () => {
        if (disposed) return;
        paintCardTextureCanvas(texCanvas, img);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, texCanvas);
        gl.generateMipmap(gl.TEXTURE_2D);
      };
      img.src = getPreferredVariantUrl(item.image, 1280, preferredFmt);

      return tex;
    });

    const syncViewport = () => {
      const w = host.clientWidth || 360;
      const h = host.clientHeight || 360;
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    syncViewport();
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncViewport) : null;
    if (resizeObserver) resizeObserver.observe(host);

    const mqMobile = window.matchMedia('(max-width: 768px)');
    const mqReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let isVisible = true;
    const visObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              isVisible = Boolean(entries[0]?.isIntersecting);
            },
            { threshold: 0.05 }
          )
        : null;
    if (visObserver) visObserver.observe(host);

    let spinY = 0.24;
    let velocity = 0;
    let dragActive = false;
    let dragStartX = 0;
    let lastX = 0;
    let didDrag = false;
    let hoveredSlot = -1;
    let selectedSlot = -1;
    const scales = new Float32Array(slotCount).fill(1.0);
    const highlights = new Float32Array(slotCount).fill(0.0);

    const getCanvasNdc = (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      return {
        ndcX: ((clientX - rect.left) / rect.width) * 2 - 1,
        ndcY: -((clientY - rect.top) / rect.height) * 2 + 1,
        aspect: rect.width / Math.max(rect.height, 1),
      };
    };

    const onPointerDown = (e) => {
      dragActive = true;
      dragStartX = e.clientX;
      lastX = e.clientX;
      didDrag = false;
      velocity = 0;
    };

    const onPointerMove = (e) => {
      if (dragActive) {
        const dx = e.clientX - lastX;
        lastX = e.clientX;
        if (Math.abs(e.clientX - dragStartX) > 6) didDrag = true;
        spinY += dx * 0.008;
        velocity = dx * 0.24;
      }

      if (e.pointerType === 'touch') {
        hoveredSlot = -1;
        canvas.dataset.hoveredSlot = '-1';
        return;
      }

      const pt = getCanvasNdc(e.clientX, e.clientY);
      if (pt) {
        hoveredSlot = findHitCylinderSlot(
          pt.ndcX,
          pt.ndcY,
          pt.aspect,
          spinY,
          slotCount,
          angleStep,
          scales
        );
        canvas.style.cursor = hoveredSlot !== -1 ? 'pointer' : dragActive ? 'grabbing' : 'grab';
        canvas.dataset.hoveredSlot = String(hoveredSlot);
      }
    };

    const onPointerLeave = () => {
      hoveredSlot = -1;
      canvas.dataset.hoveredSlot = '-1';
      canvas.style.cursor = 'grab';
    };

    const onPointerUp = () => {
      dragActive = false;
    };

    const onClick = (e) => {
      if (didDrag) return;
      if (e.pointerType === 'touch') {
        hoveredSlot = -1;
        canvas.dataset.hoveredSlot = '-1';
      }
      const pt = getCanvasNdc(e.clientX, e.clientY);
      const hitIdx = pt
        ? findHitCylinderSlot(pt.ndcX, pt.ndcY, pt.aspect, spinY, slotCount, angleStep, scales)
        : -1;

      if (hitIdx === -1 || selectedSlot === hitIdx) {
        selectedSlot = -1;
        hoveredSlot = -1;
        canvas.dataset.hoveredSlot = '-1';
        canvas.dataset.activeSlot = '-1';
      } else {
        selectedSlot = hitIdx;
        canvas.dataset.activeSlot = String(hitIdx);
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('click', onClick);

    const proj = new Float32Array(16);
    const view = new Float32Array(16);
    const tiltX = new Float32Array(16);
    const tiltZ = new Float32Array(16);
    const spinMat = new Float32Array(16);
    const slotMat = new Float32Array(16);
    const scaleMat = new Float32Array(16);
    const modelMat = new Float32Array(16);
    const mvp = new Float32Array(16);

    mat4Translate(view, 0, -CAM_Y, -CAM_Z);
    mat4RotateX(tiltX, TILT_X_RAD);
    mat4RotateZ(tiltZ, TILT_Z_RAD);

    gl.useProgram(program);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.enableVertexAttribArray(aPosLoc);
    gl.vertexAttribPointer(aPosLoc, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.enableVertexAttribArray(aUvLoc);
    gl.vertexAttribPointer(aUvLoc, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    gl.uniform1i(uTexLoc, 0);

    let rafId = 0;
    let lastTime = performance.now();

    const drawFrame = (now) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (mqMobile.matches && isVisible) {
        const focusSlot = hoveredSlot !== -1 ? hoveredSlot : selectedSlot;
        const isInteracting = focusSlot !== -1;

        if (!mqReduced.matches && !dragActive) {
          // Very slow glide when hovering or tapping an image; normal revolution otherwise
          const speed = isInteracting ? 0.045 : 0.26;
          spinY -= speed * dt;
          if (Math.abs(velocity) > 0.01) {
            spinY += velocity * dt;
            velocity *= 0.92;
          }
        }

        // Release click-focus automatically if the focused card rotates around to the rear
        if (selectedSlot !== -1 && Math.cos(spinY + selectedSlot * angleStep) < -0.05) {
          selectedSlot = -1;
          canvas.dataset.activeSlot = '-1';
        }

        for (let i = 0; i < slotCount; i++) {
          const isTarget = i === focusSlot;
          const tScale = isTarget ? 1.18 : 1.0;
          const tHl = isTarget ? 1.0 : 0.0;
          scales[i] += (tScale - scales[i]) * Math.min(1, dt * 11);
          highlights[i] += (tHl - highlights[i]) * Math.min(1, dt * 11);
        }

        canvas.dataset.spinSpeed = isInteracting ? 'slow' : 'normal';

        const aspect = canvas.width / Math.max(canvas.height, 1);
        mat4Perspective(proj, (FOV_DEG * Math.PI) / 180, aspect, 0.1, 40);

        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

        const order = [];
        for (let i = 0; i < slotCount; i++) {
          const totalY = spinY + i * angleStep;
          const facing = Math.cos(totalY);
          order.push({ idx: i, facing, hl: highlights[i] });
        }

        // Draw rear shadow silhouettes first, then normal front cards, and highlighted zoomed card last
        order.sort((a, b) => {
          const aFront = a.facing >= 0.04;
          const bFront = b.facing >= 0.04;
          if (aFront !== bFront) return aFront ? 1 : -1;
          if (aFront && (a.hl > 0.05 || b.hl > 0.05)) return a.hl - b.hl;
          return a.facing - b.facing;
        });

        mat4RotateY(spinMat, spinY);

        for (let k = 0; k < order.length; k++) {
          const { idx, facing } = order[k];
          const isBack = facing < 0.04;
          const alpha = isBack
            ? 0.48
            : Math.min(1, Math.max(0.45, (facing + 0.12) / 0.28));

          mat4RotateY(slotMat, idx * angleStep);
          mat4Scale(scaleMat, isBack ? 1.0 : scales[idx]);
          mat4Multiply(modelMat, slotMat, scaleMat);
          mat4Multiply(mvp, spinMat, modelMat);
          mat4Multiply(modelMat, tiltX, mvp);
          mat4Multiply(mvp, tiltZ, modelMat);
          mat4Multiply(modelMat, view, mvp);
          mat4Multiply(mvp, proj, modelMat);

          gl.depthMask(!isBack);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, textures[idx]);
          gl.uniformMatrix4fv(uMvpLoc, false, mvp);
          gl.uniform1f(uAlphaLoc, alpha);
          gl.uniform1f(uIsBackLoc, isBack ? 1.0 : 0.0);
          gl.uniform1f(uHighlightLoc, isBack ? 0.0 : highlights[idx]);
          gl.drawElements(gl.TRIANGLES, mesh.indexCount, gl.UNSIGNED_SHORT, 0);
        }
        gl.depthMask(true);
      }

      rafId = window.requestAnimationFrame(drawFrame);
    };

    rafId = window.requestAnimationFrame(drawFrame);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      if (resizeObserver) resizeObserver.disconnect();
      if (visObserver) visObserver.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('click', onClick);
      textures.forEach((t) => gl.deleteTexture(t));
      gl.deleteBuffer(posBuf);
      gl.deleteBuffer(uvBuf);
      gl.deleteBuffer(idxBuf);
      gl.deleteProgram(program);
    };
  }, [items]);

  return (
    <div ref={hostRef} className="gallery-revolve-webgl-host">
      <canvas
        ref={canvasRef}
        className="gallery-revolve-canvas"
        aria-label="Revolving 3D Photography Ring — tap or hover a card to zoom"
      />
    </div>
  );
};
