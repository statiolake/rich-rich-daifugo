/** 仕上げ。周辺を落とし、衝撃のときだけ色をにじませて白く光らせる */
export const gradingShader = {
  uniforms: {
    tDiffuse: { value: null },
    impact: { value: 0 },
    flash: { value: 0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float impact, flash;
    varying vec2 vUv;
    void main() {
      vec2 fromCenter = vUv - 0.5;
      vec2 shift = fromCenter * impact * 0.018;
      vec3 c = vec3(
        texture2D(tDiffuse, vUv + shift).r,
        texture2D(tDiffuse, vUv).g,
        texture2D(tDiffuse, vUv - shift).b
      );
      c *= mix(1.0, smoothstep(0.95, 0.3, length(fromCenter)), 0.62);
      c = mix(c, vec3(1.0, 0.96, 0.88), flash);
      gl_FragColor = vec4(c, 1.0);
    }`,
};
