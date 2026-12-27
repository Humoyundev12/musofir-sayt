/**
 * Yaxshilangan Fotorealistik Depth-Based 3D Parallax GLSL Shader.
 *
 * Tuzatishlar:
 * - `pow(max(..., 0.0001), ...)` orqali NaN/qora piksel xavfi yo'qotildi.
 * - Tabiiy kadr: ortiqcha zoom/kesish olib tashlandi (surat to'liq nafas oladi).
 * - Kuchliroq, lekin silliq 18-qatlamli Parallax Occlusion + geometrik chuqurlik.
 * - Portal orqali keyingi orzudagi joyga silliq kino o'tish (uTransition).
 */

export const DEPTH_PARALLAX_VERTEX_SHADER = /* glsl */ `
  uniform sampler2D uDepthMap;
  uniform float uDepthScale;
  uniform float uMeshDisplacement;
  uniform float uCurvature;

  varying vec2 vUv;
  varying float vDepth;

  void main() {
    vUv = uv;

    // Qirralar yirtilmasligi uchun silliq namuna
    float d0 = texture2D(uDepthMap, uv).r;
    float d1 = texture2D(uDepthMap, clamp(uv + vec2(0.012, 0.0), 0.0, 1.0)).r;
    float d2 = texture2D(uDepthMap, clamp(uv - vec2(0.012, 0.0), 0.0, 1.0)).r;
    float d3 = texture2D(uDepthMap, clamp(uv + vec2(0.0, 0.012), 0.0, 1.0)).r;
    float d4 = texture2D(uDepthMap, clamp(uv - vec2(0.0, 0.012), 0.0, 1.0)).r;
    float smoothDepth = d0 * 0.44 + (d1 + d2 + d3 + d4) * 0.14;
    vDepth = smoothDepth;

    vec3 displaced = position;

    // Yengil keng burchakli kino egilishi (ichkarida turgandek)
    float nx = (uv.x - 0.5) * 2.0;
    float ny = (uv.y - 0.5) * 2.0;
    displaced.z += (nx * nx * 0.72 + ny * ny * 0.18) * uCurvature;

    // Chetlarni yumshoq tekislab, haqiqiy 3D chuqurlik berish
    vec2 edgeFade = smoothstep(0.0, 0.07, uv) * smoothstep(1.0, 0.93, uv);
    float fade = edgeFade.x * edgeFade.y;
    displaced.z += (smoothDepth - 0.35) * uDepthScale * uMeshDisplacement * fade;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`

export const DEPTH_PARALLAX_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D uColorMap;
  uniform sampler2D uDepthMap;
  uniform vec2 uParallaxOffset;
  uniform float uDepthScale;
  uniform float uZoom;
  uniform float uTime;
  uniform float uAtmosphere;
  uniform float uTransition;

  varying vec2 vUv;
  varying float vDepth;

  vec2 computeParallaxUv(vec2 baseUv, vec2 shift) {
    float maxOffset = length(shift);
    if (maxOffset < 0.0001) {
      return baseUv;
    }

    const int NUM_LAYERS = 18;
    float layerDepth = 1.0 / float(NUM_LAYERS);
    float currentLayerDepth = 0.0;

    vec2 deltaUv = shift / float(NUM_LAYERS);
    vec2 currentUv = baseUv;
    float currentMapDepth = 1.0 - texture2D(uDepthMap, clamp(currentUv, 0.002, 0.998)).r;

    for (int i = 0; i < NUM_LAYERS; i++) {
      if (currentLayerDepth >= currentMapDepth) {
        break;
      }
      currentUv -= deltaUv;
      currentMapDepth = 1.0 - texture2D(uDepthMap, clamp(currentUv, 0.002, 0.998)).r;
      currentLayerDepth += layerDepth;
    }

    vec2 prevUv = currentUv + deltaUv;
    float afterDepth = currentMapDepth - currentLayerDepth;
    float prevMapDepth = 1.0 - texture2D(uDepthMap, clamp(prevUv, 0.002, 0.998)).r;
    float beforeDepth = prevMapDepth - (currentLayerDepth - layerDepth);
    float denom = afterDepth - beforeDepth;
    float weight = abs(denom) > 0.0001 ? clamp(afterDepth / denom, 0.0, 1.0) : 0.5;

    return mix(currentUv, prevUv, weight);
  }

  void main() {
    // Tabiiy keng framing — ortiqcha kesish yo'q
    float safeZoom = max(1.03, uZoom + uTransition * 0.14);
    vec2 centeredUv = (vUv - 0.5) / safeZoom + 0.5;

    // Kuchliroq, lekin silliq va tabiiy chuqurlik siljishi
    vec2 edgeProtection = smoothstep(0.0, 0.11, vUv) * smoothstep(1.0, 0.89, vUv);
    vec2 shift = uParallaxOffset * (0.068 * uDepthScale) * (0.3 + 0.7 * (edgeProtection.x * edgeProtection.y));

    vec2 finalUv = computeParallaxUv(centeredUv, shift);
    finalUv = clamp(finalUv, vec2(0.002), vec2(0.998));

    vec3 color = texture2D(uColorMap, finalUv).rgb;

    // Nozik oltin havo yorug'ligi va chuqurlik ajratishi
    if (uAtmosphere > 0.001) {
      float depthSample = texture2D(uDepthMap, finalUv).r;
      float gentleSun = sin(uTime * 0.35 + finalUv.x * 2.0) * 0.5 + 0.5;
      float warmLift = (1.0 - depthSample) * 0.028 * gentleSun * uAtmosphere;
      color += vec3(0.04, 0.028, 0.012) * warmLift;
      vec3 aerialTint = vec3(0.92, 0.87, 0.78);
      color = mix(color, aerialTint, (1.0 - depthSample) * 0.03 * uAtmosphere);
    }

    // Xavfsiz vinyetka (pow(0) NaN muammosi butunlay bartaraf etilgan)
    vec2 vigUv = vUv * (1.0 - vUv.yx);
    float vigBase = max(vigUv.x * vigUv.y * 16.0, 0.0001);
    float vig = pow(vigBase, 0.07);
    color *= mix(0.86, 1.0, clamp(vig, 0.0, 1.0));

    // Portal orqali keyingi joyga silliq kino o'tish
    color *= (1.0 - clamp(uTransition, 0.0, 1.0) * 0.92);

    gl_FragColor = vec4(color, 1.0);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`
