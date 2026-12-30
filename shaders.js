// Runs my Shadertoy shaders inside the cards, only while they are on screen.
(() => {
  const SHADERS = {
    // https://www.shadertoy.com/view/wffGWM
    flower: `
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = (fragCoord - 0.5 * iResolution.xy) / iResolution.y;
    vec2 st = vec2(atan(uv.x, uv.y) / 6.2831 + 0.5 + iTime * 0.1, length(uv));

    float flow_t = 0.0;

    // Generate petals with different sizes using a loop
    for (float i = 7.0; i <= 21.0; i += 7.0) {
        float x = st.x * i;
        float m = min(fract(x), fract(1.0 - x));
        flow_t += smoothstep(0.0, 0.1, m * (0.25 / i * 7.0) + (0.25 / i * 7.0) - st.y) * (0.45 - (i - 7.0) * 0.15 / 7.0);
    }

    // Add central circle
    flow_t += smoothstep(0.0, 0.1, 0.1 - st.y) * 0.5;

    // Final output
    fragColor = vec4(flow_t, flow_t, 0.0, 0.0) * min(iTime, 1.0);
}`,
    // https://www.shadertoy.com/view/tfX3WM
    cosine: `
#define SCALE 6.0
#define VELOCITY 1.0

vec3 Pixels(vec2 _val)
{
    vec3 col = normalize(0.25 + 0.5 * cos(SCALE * vec3(_val,_val.x) + iTime * VELOCITY + vec3(0,2,4)));

    return col;
}

void mainImage( out vec4 fragColor, in vec2 fragCoord )
{
    vec2 uv = fragCoord/iResolution.xy;

    vec3 col = Pixels(uv);

    fragColor = vec4(col,1.0);
}`,
  };
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function start(canvas) {
    const gl = canvas.getContext("webgl2", { alpha: false });
    if (!gl) return;
    const program = gl.createProgram();
    const add = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, "#version 300 es\nprecision highp float;\n" + source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    };
    // One triangle that covers the canvas.
    add(gl.VERTEX_SHADER, "void main() { gl_Position = vec4(gl_VertexID == 1 ? 3 : -1, gl_VertexID == 2 ? 3 : -1, 0, 1); }");
    add(gl.FRAGMENT_SHADER, `uniform vec3 iResolution; uniform float iTime; out vec4 color;
${SHADERS[canvas.dataset.shader]}
void main() { mainImage(color, gl_FragCoord.xy); color.a = 1.0; }`);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return console.error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const size = gl.getUniformLocation(program, "iResolution"), clock = gl.getUniformLocation(program, "iTime");
    let time = still ? 2 : 0, last = 0, visible = false;

    function frame(now) {
      if (!visible) return;
      if (!still) time += Math.min(0.1, (now - last) / 1000);
      last = now;
      const ratio = Math.min(devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
      gl.uniform3f(size, w, h, 1);
      gl.uniform1f(clock, time);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      requestAnimationFrame(frame);
    }
    new IntersectionObserver(([entry]) => {
      const before = visible;
      visible = entry.isIntersecting;
      if (visible && !before) { last = performance.now(); requestAnimationFrame(frame); }
    }).observe(canvas);
  }

  // Each shader is compiled the first time its card is seen.
  const waiting = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) { waiting.unobserve(entry.target); start(entry.target); }
  });
  for (const canvas of document.querySelectorAll("[data-shader]")) waiting.observe(canvas);
})();
