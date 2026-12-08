from pathlib import Path

ROOT = Path(__file__).resolve().parent
APP_SHADER = ROOT.parent.parent / "src" / "app" / "shader" / "shader-effects.ts"
OUT = ROOT / "app-ink-preview.html"

source = APP_SHADER.read_text()
marker = "export const SHADER_FRAGMENT_SOURCE = `"
start = source.index(marker) + len(marker)
end = source.index("\n`;", start)
shader = source[start:end] + "\n"
(ROOT / "v2" / "app-shader.frag").write_text(shader)

html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Shader Forge app ink preview</title>
  <style>
    html, body {{ margin: 0; min-height: 100%; background: #101114; color: #eee; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }}
    body {{ display: grid; place-items: center; }}
    main {{ display: grid; gap: 10px; padding: 16px; }}
    canvas {{ width: min(70vw, 420px); height: auto; aspect-ratio: 304 / 512; background: #000; }}
    label {{ display: flex; gap: 10px; align-items: center; font-size: 12px; }}
    input[type="range"] {{ width: 260px; }}
    .hint {{ color: #999; font-size: 11px; }}
  </style>
</head>
<body>
<main>
  <canvas id="c" width="304" height="512"></canvas>
  <label>cycle <input id="time" type="range" min="0" max="0.999" step="0.001" value="0.5" /> <span id="tval">0.500</span></label>
  <div class="hint">?t=0.5 可冻结循环相位；这是 app 内嵌 fragment 的 ink 分支。</div>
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
in vec2 a_position;
out vec2 v_uv;
void main() {{
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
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
  const fs = compile(gl.FRAGMENT_SHADER, shaderBody);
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
  const loc = gl.getAttribLocation(program, 'a_position');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = (name) => gl.getUniformLocation(program, name);
  function render(t) {{
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1i(U('u_effect'), 22);
    gl.uniform1f(U('u_hasSource'), 0);
    gl.uniform2f(U('u_resolution'), canvas.width, canvas.height);
    gl.uniform2f(U('u_sourceSize'), 1, 1);
    gl.uniform1f(U('u_amount'), 0.45);
    gl.uniform1f(U('u_scale'), 2.0);
    gl.uniform1f(U('u_phase'), 0.0);
    gl.uniform1f(U('u_time'), t);
    gl.uniform3f(U('u_sourceTransform'), 0, 0, 0);
    gl.uniform1f(U('u_band'), 1.0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    window.__shaderReady = true;
  }}
  const params = new URLSearchParams(location.search);
  const slider = document.getElementById('time');
  const tval = document.getElementById('tval');
  if (params.has('t')) {{
    const t = parseFloat(params.get('t')) || 0;
    slider.value = String(t);
    tval.textContent = t.toFixed(3);
    render(t);
  }} else {{
    const draw = () => {{
      const t = parseFloat(slider.value);
      tval.textContent = t.toFixed(3);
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
OUT.write_text(html)
print(OUT)
