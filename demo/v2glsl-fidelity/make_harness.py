import json
from pathlib import Path

root = Path(__file__).resolve().parent
shader_path = root.parent.parent / "public" / "shaders" / "ink-in-water.frag"
out_path = root / "ink-preview.html"
shader = shader_path.read_text()

html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Ink shader preview</title>
  <style>
    html, body {{ margin: 0; min-height: 100%; background: #101114; color: #eee; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }}
    body {{ display: grid; place-items: center; }}
    main {{ display: grid; gap: 10px; padding: 16px; }}
    canvas {{ width: min(70vw, 420px); height: auto; aspect-ratio: 304 / 512; background: #000; image-rendering: auto; }}
    label {{ display: flex; gap: 10px; align-items: center; font-size: 12px; }}
    input[type="range"] {{ width: 260px; }}
    .hint {{ color: #999; font-size: 11px; }}
  </style>
</head>
<body>
<main>
  <canvas id="c" width="304" height="512"></canvas>
  <label>time <input id="time" type="range" min="0" max="15.99" step="0.01" value="0" /> <span id="tval">0.00</span></label>
  <div class="hint">?t=4 可冻结指定秒数；无参数时拖动滑杆预览。</div>
</main>
<script id="shader-source" type="text/plain">{shader}</script>
<script>
const shaderBody = document.getElementById('shader-source').textContent;
const canvas = document.getElementById('c');
const gl = canvas.getContext('webgl2', {{ antialias: false, preserveDrawingBuffer: true }});
window.shaderErrors = [];
function showError(message) {{
  window.shaderErrors.push(message);
  document.body.dataset.shaderError = message;
  console.error(message);
}}
if (!gl) showError('WebGL2 unavailable');
const vertexSource = `#version 300 es
in vec2 aPosition;
void main() {{ gl_Position = vec4(aPosition, 0.0, 1.0); }}
`;
const fragmentSource = `#version 300 es
precision highp float;
uniform vec3 iResolution;
uniform float iTime;
out vec4 outColor;
` + shaderBody + `
void main() {{
  vec4 c = vec4(0.0);
  mainImage(c, gl_FragCoord.xy);
  outColor = c;
}}
`;
function compile(type, source) {{
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {{
    showError(gl.getShaderInfoLog(shader) || 'shader compile failed');
    return null;
  }}
  return shader;
}}
let program = null;
if (gl) {{
  const vs = compile(gl.VERTEX_SHADER, vertexSource);
  const fs = compile(gl.FRAGMENT_SHADER, fragmentSource);
  if (vs && fs) {{
    program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {{
      showError(gl.getProgramInfoLog(program) || 'program link failed');
      program = null;
    }}
  }}
}}
if (gl && program) {{
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
  gl.useProgram(program);
  const loc = gl.getAttribLocation(program, 'aPosition');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const resolutionLoc = gl.getUniformLocation(program, 'iResolution');
  const timeLoc = gl.getUniformLocation(program, 'iTime');
  function render(t) {{
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform3f(resolutionLoc, canvas.width, canvas.height, 1.0);
    gl.uniform1f(timeLoc, t);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    window.__shaderReady = true;
  }}
  const params = new URLSearchParams(location.search);
  const slider = document.getElementById('time');
  const tval = document.getElementById('tval');
  if (params.has('t')) {{
    const t = parseFloat(params.get('t')) || 0;
    slider.value = String(t);
    tval.textContent = t.toFixed(2);
    render(t);
  }} else {{
    const draw = () => {{
      const t = parseFloat(slider.value);
      tval.textContent = t.toFixed(2);
      render(t);
    }};
    slider.addEventListener('input', draw);
    draw();
  }}
}}
</script>
</body>
</html>
"""
out_path.write_text(html)
print(out_path)
