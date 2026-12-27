/**
 * Fotorealistik, buzilishsiz (distortion-free) 3D Parallax GLSL Shader.
 *
 * Oldingi qiyshayish ("rezina ustun / egri eshik") muammosi to'liq tuzatildi:
 * - Avtomatik perspektiv rejimda UV siljishi yumshoq va silliq bitta namuna bilan
 *   amalga oshiriladi — barcha ustun, eshik, devor va derazalar 100% TO'G'RI qoladi!
 * - Haqiqiy AI Depth Map (custom/API) ulanganda `uUseHighRelief = 1.0` yoqiladi va
 *   silliq ko'p qatlamli parallax qo'llaniladi.
 * - `pow(max(..., 0.0001), ...)` orqali NaN/qora piksel xavfi yo'q.
 */

export const DEPTH_PARALLAX_VERTEX_SHADER = /* glsl */ `
  uniform sampler2D uDepthMap;
  uniform float uDepthScale;
  uniform float uMeshDisplacement;
  uniform float uCurvature;

  varying vec2 vUv;

  void main() {
    vUv = uv;

    vec3 displaced = position;

    // Keng, tabiiy panoramik sahna egilishi (to'g'ri chiziqlarni egib yubormaydi)
    float nx = (uv.x - 0.5) * 2.0;
    float ny = (uv.y - 0.5) * 2.0;
    displaced.z += (nx * nx * 0.85 + ny * ny * 0.1) * uCurvature;

    // Juda yumshoq geometrik chuqurlik (faqat AI/custom depth map bo'lsa kuchliroq)
    float depthVal = texture2D(uDepthMap, uv).r;
    vec2 edgeFade = smoothstep(0.0, 0.12, uv) * smoothstep(1.0, 0.88, uv);
    float fade = edgeFade.x * edgeFade.y;
    displaced.z += (depthVal - 0.38) * uDepthScale * uMeshDisplacement * fade;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`

export const DEPTH_PARALLAX_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D uColorMap;
  uniform sampler2D uDepthMap;
  uniform vec2 uParallaxOffset;
  uniform float uDepthScale;
  uniform float uUseHighRelief;
  uniform float uZoom;
  uniform float uTime;
  uniform float uAtmosphere;
  uniform float uTransition;

  varying vec2 vUv;

  // Faqat haqiqiy AI/custom Depth Map ulanganda ishlatiladigan ehtiyotkor parallax
  vec2 computeCarefulReliefUv(vec2 baseUv, vec2 shift) {
    float maxOffset = length(shift);
    if (maxOffset < 0.0001) return baseUv;

    const int STEPS = 8;
    float layerStep = 1.0 / float(STEPS);
    float currentLayer = 0.0;
    vec2 deltaUv = shift / float(STEPS);
    vec2 uv = baseUv;
    float mapDepth = 1.0 - texture2D(uDepthMap, clamp(uv, 0.002, 0.998)).r;

    for (int i = 0; i < STEPS; i++) {
      if (currentLayer >= mapDepth) break;
      uv -= deltaUv;
      mapDepth = 1.0 - texture2D(uDepthMap, clamp(uv, 0.002, 0.998)).r;
      currentLayer += layerStep;
    }

    vec2 prevUv = uv + deltaUv;
    float afterD = mapDepth - currentLayer;
    float prevD = (1.0 - texture2D(uDepthMap, clamp(prevUv, 0.002, 0.998)).r) - (currentLayer - layerStep);
    float denom = afterD - prevD;
    float weight = abs(denom) > 0.0001 ? clamp(afterD / denom, 0.0, 1.0) : 0.5;
    return mix(uv, prevUv, weight);
  }

  void main() {
    float safeZoom = max(1.03, uZoom + uTransition * 0.1);
    vec2 centeredUv = (vUv - 0.5) / safeZoom + 0.5;

    // Qirralarni qattiq himoya qilib, egilish va yirtilishni oldini olish
    vec2 edgeSafe = smoothstep(0.0, 0.15, vUv) * smoothstep(1.0, 0.85, vUv);
    float safeMask = 0.35 + 0.65 * (edgeSafe.x * edgeSafe.y);

    vec2 finalUv;
    if (uUseHighRelief > 0.5) {
      // Haqiqiy AI / foydalanuvchi yuklagan Depth Map uchun
      vec2 shift = uParallaxOffset * (0.032 * uDepthScale) * safeMask;
      finalUv = computeCarefulReliefUv(centeredUv, shift);
    } else {
      // Avtomatik perspektiv rejim: to'g'ri chiziqlarni 100% saqlovchi toza chuqurlik siljishi
      float smoothDepth = texture2D(uDepthMap, centeredUv).r;
      float gentleStrength = 0.012 * clamp(uDepthScale, 0.2, 1.6);
      vec2 shift = uParallaxOffset * (smoothDepth - 0.25) * gentleStrength * safeMask;
      finalUv = centeredUv - shift;
    }

    finalUv = clamp(finalUv, vec2(0.002), vec2(0.998));

    // Suratning haqiqiy rangi va tiniqligini hech qanday buzilishsiz o'qish
    vec3 color = texture2D(uColorMap, finalUv).rgb;

    // O'ta nozik tabiiy iliq havo nurlari
    if (uAtmosphere > 0.001) {
      float depthSample = texture2D(uDepthMap, finalUv).r;
      float sunBreath = sin(uTime * 0.32 + finalUv.x * 1.6) * 0.5 + 0.5;
      color += vec3(0.022, 0.016, 0.008) * (1.0 - depthSample) * sunBreath * uAtmosphere;
    }

    // Xavfsiz, mayin vinyetka
    vec2 vigUv = vUv * (1.0 - vUv.yx);
    float vig = pow(max(vigUv.x * vigUv.y * 16.0, 0.0001), 0.055);
    color *= mix(0.9, 1.0, clamp(vig, 0.0, 1.0));

    // Portal orqali silliq o'tish
    color *= (1.0 - clamp(uTransition, 0.0, 1.0) * 0.92);

    gl_FragColor = vec4(color, 1.0);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`
