/** Lecture des GLB de végétation et matériau de feuillage : vent, occlusion, lumière au travers, cartes de tranche effacées. */
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';

export const vent = { t: 0, force: 1, soleil: [0, 1, 0], teinte: [1, 0.8, 0.6] };
class Vegetal extends MaterialPluginBase {
  constructor(m: PBRMaterial, private feuille: boolean) { super(m, 'Vegetal', 210, { VEGETAL: true, VEG_FEUILLE: feuille }, true, true); }
  override prepareDefines(d: Record<string, unknown>) { d.VEGETAL = true; d.VEG_FEUILLE = this.feuille; }
  override getClassName() { return 'Vegetal'; }
  override getAttributes(a: string[]) { a.push('vent'); }
  override getUniforms() { return { ubo: [{ name: 'vegVent', size: 4, type: 'vec4' }, { name: 'vegSoleil', size: 4, type: 'vec4' }, { name: 'vegTeinte', size: 4, type: 'vec4' }], vertex: 'uniform vec4 vegVent;', fragment: 'uniform vec4 vegSoleil; uniform vec4 vegTeinte;' }; }
  override bindForSubMesh(u: any) { u.updateFloat4('vegVent', vent.t, vent.force, 0, 0); u.updateFloat4('vegSoleil', ...vent.soleil, 0); u.updateFloat4('vegTeinte', ...vent.teinte, 0); }
  override getCustomCode(type: string) {
    if (type === 'vertex') return {
      CUSTOM_VERTEX_DEFINITIONS: 'attribute vec4 vent; varying vec4 vVeg;',
      CUSTOM_VERTEX_UPDATE_WORLDPOS: `
        vec3 pied = finalWorld[3].xyz; float ph = vent.y * 6.283 + dot(pied.xz, vec2(.13, .17));
        float raf = .6 + .4 * sin(vegVent.x * .35 + pied.x * .02 + pied.z * .015);
        float gr = sin(vegVent.x * 1.1 + ph) * .5 + sin(vegVent.x * 2.3 + ph * 1.7) * .25, fr = sin(vegVent.x * 6. + ph * 3. + worldPos.x * 1.5) * .22;
        worldPos.xyz += vec3(.9, -.12, .42) * vent.x * vent.x * raf * vegVent.y * (gr * .22 + fr * .10);
        float te = fract(sin(dot(pied.xz, vec2(12.98, 78.23))) * 43758.5); vVeg = vec4(vent.xyz, te);`,
    };
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: 'varying vec4 vVeg;',
      // une carte vue par la tranche se voit comme une lame : on l'efface
      '!vec4 albedoTexture\\s*=\\s*texture2D\\(albedoSampler,\\s*vAlbedoUV\\s*\\+\\s*uvOffset\\);': `
        #ifdef VEG_FEUILLE
        vec4 albedoTexture=texture2D(albedoSampler,vAlbedoUV+uvOffset,-.8);
albedoTexture.a *= smoothstep(.12, .42, abs(dot(normalize(cross(dFdx(vPositionW), dFdy(vPositionW))), normalize(vEyePosition.xyz - vPositionW))));
        #else
        vec4 albedoTexture=texture2D(albedoSampler,vAlbedoUV+uvOffset);
        #endif`,
      CUSTOM_FRAGMENT_UPDATE_ALBEDO: `
        #ifdef VEG_FEUILLE
        surfaceAlbedo *= mix(vec3(.82, .90, .84), vec3(1.12, 1.06, .94), vVeg.w);
        #endif
        surfaceAlbedo *= .25 + .75 * vVeg.z;`,
      CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: `
        #ifdef VEG_FEUILLE
        { float dos = max(0., dot(-viewDirectionW, vegSoleil.xyz)); float ombre = 1.;
          #if defined(SHADOW0)
          ombre = shadow;
          #endif
          finalDiffuse += surfaceAlbedo * surfaceAlbedo * vec3(1.6, 1.8, .6) * vegTeinte.rgb * ombre * vVeg.z * (.06 + .94 * dos * dos * dos); }
        #endif`,
    };
  }
}
export interface Modele { nom: string; meshes: Mesh[]; tri: number }
export async function chargerGlb(url: string, scene: Scene): Promise<Map<string, Modele>> {
  const buf = await (await fetch(url)).arrayBuffer(), dv = new DataView(buf), n = dv.getUint32(12, true), off = 28 + n;
  const j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, n)));
  const vue = (i: number) => { const v = j.bufferViews[i]; return new Uint8Array(buf, off + v.byteOffset, v.byteLength); };
  const lire = (i: number) => { const a = j.accessors[i], v = vue(a.bufferView), k = ({ SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 } as any)[a.type] * a.count, o = v.byteOffset;
    return a.componentType === 5126 ? new Float32Array(buf.slice(o, o + k * 4)) : a.componentType === 5125 ? new Uint32Array(buf.slice(o, o + k * 4)) : a.componentType === 5123 ? new Uint16Array(buf.slice(o, o + k * 2)) : new Uint8Array(buf.slice(o, o + k)); };
  const tex = (i: number) => { const im = j.images[j.textures[i].extensions.EXT_texture_webp.source]; const t = new Texture(URL.createObjectURL(new Blob([vue(im.bufferView)], { type: im.mimeType })), scene, false, false); t.anisotropicFilteringLevel = 4; return t; };
  const mats = j.materials.map((m: any) => {
    const p = new PBRMaterial(m.name, scene), pb = m.pbrMetallicRoughness; p.metallic = 0; p.roughness = pb.roughnessFactor; p.albedoTexture = tex(pb.baseColorTexture.index); p.specularIntensity = m.alphaMode === 'MASK' ? 0.25 : 0.5;
    if (m.normalTexture) p.bumpTexture = tex(m.normalTexture.index);
    if (m.alphaMode === 'MASK') { p.albedoTexture.hasAlpha = true; p.useAlphaFromAlbedoTexture = false; p.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHATEST; p.alphaCutOff = m.alphaCutoff; p.backFaceCulling = false; p.twoSidedLighting = false; }
    p.ambientColor = Color3.Black(); new Vegetal(p, m.alphaMode === 'MASK'); return p;
  });
  const out = new Map<string, Modele>();
  for (const nd of j.nodes) {
    let tri = 0;
    const meshes = j.meshes[nd.mesh].primitives.map((pr: any) => {
      const m = new Mesh(nd.name, scene), v = new VertexData(), P = lire(pr.attributes.POSITION) as Float32Array, N = lire(pr.attributes.NORMAL) as Float32Array, I = lire(pr.indices);
      // glTF (main droite) vers Babylon (main gauche) : z inversé, sens des triangles inversé
      for (let i = 2; i < P.length; i += 3) { P[i] = -P[i]!; N[i] = -N[i]!; }
      v.positions = P; v.normals = N; v.uvs = lire(pr.attributes.TEXCOORD_0) as Float32Array; v.indices = I as any; v.applyToMesh(m);
      const c = lire(pr.attributes.COLOR_0) as Uint8Array;
      m.setVerticesBuffer(new VertexBuffer(scene.getEngine(), c, 'vent', { updatable: false, stride: 4, size: 4, type: VertexBuffer.UNSIGNED_BYTE, normalized: true, useBytes: true } as any));
      m.material = mats[pr.material]; m.alwaysSelectAsActiveMesh = true; m.setEnabled(false); m.isPickable = false; tri += I.length / 3; return m;
    });
    out.set(nd.name, { nom: nd.name, meshes, tri });
  }
  return out;
}
