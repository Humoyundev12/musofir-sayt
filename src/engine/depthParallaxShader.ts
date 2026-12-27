/**
 * Fotorealistik Depth-Based 3D Parallax GLSL Shader.
 *
 * - Asl surat ranglari va aniqligini buzmaydi (HECH QANDAY multfilm/stylize filtri yo'q).
 * - Relief / Parallax Occlusion ray-stepping orqali chuqurlik hissi beradi.
 * - Binari qidiruv (refinement) yordamida qirralar yumshoq va tabiiy ko'rinadi.
 * - Chetki UV siljishlarda ehtiyotkor chegaralash (stretch/artifact oldini oladi).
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

    // Kengroq UV namuna bilan silliq geometrik relyef (sharp edge tearing bo'lmasligi uchun)
    float d0 = texture2D(uDepthMap, uv).r;
    float d1 = texture2D(uDepthMap, clamp(uv + vec2(0.015, 0.0), 0.0, 1.0)).r;
    float d2 = texture2D(uDepthMap, clamp(uv - vec2(0.015, 0.0), 0.0, 1.0)).r;
    float d3 = texture2D(uDepthMap, clamp(uv + vec2(0.0, 0.015), 0.0, 1.0)).r;
    float d4 = texture2D(uDepthMap, clamp(uv - vec2(0.0, 0.015), 0.0, 1.0)).r;
    float smoothDepth = (d0 * 0.4 + (d1 + d2 + d3 + d4) * 0.15);
    vDepth = d0;

    vec3 displaced = position;

    // Yengil panoramik egilish — foydalanuvchi o'zini rasm "ichida" his qilishi uchun
    float nx = (uv.x - 0.5) * 2.0;
    float ny = (uv.y - 0.5) * 2.0;
    displaced.z += (nx * nx * 0.85 + ny * ny * 0.25) * uCurvature;

    // Sokin geometrik chuqurlik (chetlarni yumshoq nolga tushirish — ramkadan chiqmasligi uchun)
    vec2 edgeFade = smoothstep(0.0, 0.06, uv) * smoothstep(1.0, 0.94, uv);
    float fade = edgeFade.x * edgeFade.y;
    displaced.z += (smoothDepth - 0.45) * uDepthScale * uMeshDisplacement * fade;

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

  varying vec2 vUv;
  varying float vDepth;

  // Chuqurlik qatlamlari orasida silliq Parallax Occlusion Mapping
  vec2 computeParallaxUv(vec2 baseUv, vec2 shift) {
    float maxOffset = length(shift);
    if (maxOffset < 0.0001) {
      return baseUv;
    }

    const int NUM_LAYERS = 14;
    float layerDepth = 1.0 / float(NUM_LAYERS);
    float currentLayerDepth = 0.0;

    vec2 deltaUv = shift / float(NUM_LAYERS);
    vec2 currentUv = baseUv;

    // Depth xaritada 1.0 = yaqin, shuning uchun 1.0 - depth = masofa (chuqurlik)
    float currentMapDepth = 1.0 - texture2D(uDepthMap, clamp(currentUv, 0.002, 0.998)).r;

    for (int i = 0; i < NUM_LAYERS; i++) {
      if (currentLayerDepth >= currentMapDepth) {
        break;
      }
      currentUv -= deltaUv;
      currentMapDepth = 1.0 - texture2D(uDepthMap, clamp(currentUv, 0.002, 0.998)).r;
      currentLayerDepth += layerDepth;
    }

    // Ikki qo'shni nuqta orasida chiziqli interpolyatsiya (zinapoyasiz silliqlik)
    vec2 prevUv = currentUv + deltaUv;
    float afterDepth = currentMapDepth - currentLayerDepth;
    float prevMapDepth = 1.0 - texture2D(uDepthMap, clamp(prevUv, 0.002, 0.998)).r;
    float beforeDepth = prevMapDepth - (currentLayerDepth - layerDepth);
    float denom = afterDepth - beforeDepth;
    float weight = abs(denom) > 0.0001 ? clamp(afterDepth / denom, 0.0, 1.0) : 0.5;

    return mix(currentUv, prevUv, weight);
  }

  void main() {
    // Chetlar ko'rinib qolmasligi uchun juda oz xavfsiz yaqinlashtirish (overscan)
    float safeZoom = max(1.045, uZoom);
    vec2 centeredUv = (vUv - 0.5) / safeZoom + 0.5;

    // Kamera burchagidan kelib chiqadigan silliq parallax siljishi
    vec2 edgeProtection = smoothstep(0.0, 0.14, vUv) * smoothstep(1.0, 0.86, vUv);
    vec2 shift = uParallaxOffset * (0.042 * uDepthScale) * (0.35 + 0.65 * (edgeProtection.x * edgeProtection.y));

    vec2 finalUv = computeParallaxUv(centeredUv, shift);
    finalUv = clamp(finalUv, vec2(0.002), vec2(0.998));

    // Haqiqiy surat pikselini buzmasdan o'qish
    vec3 color = texture2D(uColorMap, finalUv).rgb;

    // Juda yengil, deyarli sezilmas tabiiy havo/yorug'lik nafasi (faqat yoqilganda)
    if (uAtmosphere > 0.001) {
      float depthSample = texture2D(uDepthMap, finalUv).r;
      float gentleWave = sin(uTime * 0.45 + finalUv.x * 2.2) * 0.5 + 0.5;
      float warmLift = (1.0 - depthSample) * 0.022 * gentleWave * uAtmosphere;
      color += vec3(0.028, 0.022, 0.012) * warmLift;
      // Uzoqdagi qismga o'ta nozik havo chuqurligi
      vec3 horizonMist = vec3(0.86, 0.83, 0.77);
      float haze = (1.0 - depthSample) * 0.032 * uAtmosphere;
      color = mix(color, horizonMist, haze);
    }

    // Nozik kino vinyetkasi (chuqurlik hissini oshiradi, suratni qoraytirmaydi)
    vec2 vigUv = vUv * (1.0 - vUv.yx);
    float vig = pow(vigUv.x * vigUv.y * 16.0, 0.085);
    color *= mix(0.88, 1.0, clamp(vig, 0.0, 1.0));

    gl_FragColor = vec4(color, 1.0);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`
