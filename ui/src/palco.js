// Luci e riflessi del banco su cui si guarda un ologramma.
import * as T from 'three'; import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
export function palco(tela, { ombre = false, trasparente = false, qualita = 2 } = {}) {
  const r = new T.WebGLRenderer({ canvas: tela, antialias: true, alpha: trasparente, powerPreference: 'low-power' }); r.toneMapping = T.ACESFilmicToneMapping; r.setPixelRatio(Math.min(devicePixelRatio || 1, qualita)); if (ombre) { r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; }
  const s = new T.Scene(), p = new T.PMREMGenerator(r); s.environment = p.fromScene(new RoomEnvironment(), 0.03).texture; s.environmentIntensity = 0.55; p.dispose();
  const chiave = new T.DirectionalLight('#ffffff', 2.6); chiave.position.set(1.5, 3, 2.5); const taglio = new T.DirectionalLight('#9dbdff', 2.2); taglio.position.set(-2, 2, -2.5); s.add(chiave, taglio); if (ombre) { chiave.castShadow = true; chiave.shadow.mapSize.set(1024, 1024); chiave.shadow.bias = -0.0006; chiave.shadow.normalBias = 0.02; }
  return { r, s, chiave, taglio, butta() { s.environment.dispose(); r.dispose(); } };
}
