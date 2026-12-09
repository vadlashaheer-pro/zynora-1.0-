import type * as THREE from 'three';

/**
 * Detects whether the active WebGL context is running on a software rasterizer
 * (such as SwiftShader or llvmpipe) so 3D scenes can adapt shadow/DPR budgets smoothly.
 */
export function detectSoftwareGl(renderer?: THREE.WebGLRenderer): boolean {
  try {
    const gl =
      renderer?.getContext() ??
      document.createElement('canvas').getContext('webgl2') ??
      document.createElement('canvas').getContext('webgl');
    if (!gl) return true;
    const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = debugExt
      ? String(gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) ?? '')
      : String(gl.getParameter(gl.RENDERER) ?? '');
    return /swiftshader|llvmpipe|software|mesa offscreen|angle.*swiftshader/i.test(rendererStr);
  } catch {
    return false;
  }
}
