/* The System Wide Map in 3D: the BART network (the five lines on the Bay's shore, every station) with a column at each yard
 * that stacks its cars by status and a label box over it (reference MARIS_NET3D). three.js needs WebGL: where it cannot start
 * (no WebGL) the labels are still listed and a note says so, as the yard maps' 3D view does. */
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { useApp } from "@/shared/lib/app-state";
import { BAY, LINES, STN, YARDS, project, type Group, type YardCount } from "./geography";
import { YardLabel } from "./YardLabel";

const GROUP_COLOUR: Record<Group, number> = { go: 0x2fbf71, hi: 0xf2a93b, usable: 0x5b95ff, nogo: 0xff4d5e };
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const at = (p: [number, number]) => { const [x, z] = project(p); return V3(x, 0, z); };

export function SystemWideMap3D({ yards, onOpen }: { yards: YardCount[]; onOpen: (code: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const labels = useRef(new Map<string, HTMLButtonElement>());
  const [failed, setFailed] = useState(false);
  // the column heights: the reference's .014 per car
  const { theme } = useApp();
  const key = theme + "|" + yards.map(y => `${y.code}:${y.cars}:${y.nogo}`).join();   // rebuilt for new counts and for the other theme's colours

  useEffect(() => {
    const el = host.current; if (!el) return;
    const dark = theme === "dark";   // the app's own theme (the page's data-theme is set after this runs)
    const pal = dark ? { bg: 0x0c131b, land: 0x111b25, water: 0x0d2236 } : { bg: 0xe3e9ef, land: 0xe6ebf0, water: 0xb9d0e6 };
    const scene = new THREE.Scene(); scene.background = new THREE.Color(pal.bg);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.1));
    const sun = new THREE.DirectionalLight(0xffffff, .9); sun.position.set(-10, 30, 20); scene.add(sun);
    const land = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshStandardMaterial({ color: pal.land, roughness: 1 }));
    land.rotation.x = -Math.PI / 2; land.position.y = -.05; scene.add(land);
    const shape = new THREE.Shape(BAY.map(p => { const [x, z] = project(p); return new THREE.Vector2(x, -z); }));
    const water = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ color: pal.water, roughness: .35 }));
    water.rotation.x = -Math.PI / 2; water.position.y = -.02; scene.add(water);
    LINES.forEach((L, li) => {
      const pts = L.stations.map(k => at(STN[k])), off = (li - 2) * .09;
      const op = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = b.clone().sub(a).normalize(); return p.clone().add(V3(-d.z * off, .12, d.x * off)); });
      const curve = new THREE.CatmullRomCurve3(op, false, "centripetal", .2);
      scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, op.length * 10, .1, 8, false), new THREE.MeshStandardMaterial({ color: L.colour, emissive: L.colour, emissiveIntensity: .6, roughness: .5 })));
    });
    const stG = new THREE.CylinderGeometry(.09, .09, .1, 16), stM = new THREE.MeshStandardMaterial({ color: dark ? 0xe8eef5 : 0x141a22, roughness: .5 });
    Object.values(STN).forEach(p => { const m = new THREE.Mesh(stG, stM); const v = at(p); m.position.set(v.x, .27, v.z); scene.add(m); });
    // a column per yard: its cars stacked by status
    const tops: { code: string; pos: THREE.Vector3 }[] = [];
    for (const y of yards) {
      const spot = YARDS.find(s => s.code === y.code); if (!spot) continue;
      const v = at(spot.ll), H = y.cars * .014; let h0 = 0;
      (["go", "hi", "usable", "nogo"] as Group[]).forEach(k => {
        const h = Math.max(.001, H * y.byGroup[k] / Math.max(1, y.cars));
        const m = new THREE.Mesh(new THREE.CylinderGeometry(.26, .26, h, 28), new THREE.MeshStandardMaterial({ color: GROUP_COLOUR[k], emissive: GROUP_COLOUR[k], emissiveIntensity: .35, roughness: .4 }));
        m.position.set(v.x, h0 + h / 2, v.z); scene.add(m); h0 += h;
      });
      tops.push({ code: y.code, pos: V3(v.x, h0 + .6, v.z) });
    }
    const camera = new THREE.PerspectiveCamera(42, 1, .1, 900);
    const centre = V3(-2, 0, 0); camera.position.set(-2, 44, 34); camera.lookAt(centre);
    const place = () => {   // each label sits over its column
      const w = el.clientWidth, h = el.clientHeight; camera.updateMatrixWorld();
      for (const t of tops) { const b = labels.current.get(t.code); if (!b) continue; const p = t.pos.clone().project(camera);
        b.style.left = `${(p.x + 1) / 2 * w}px`; b.style.top = `${(1 - p.y) / 2 * h}px`; b.style.display = p.z < 1 ? "" : "none"; }
    };
    place();
    let renderer: THREE.WebGLRenderer | null = null, controls: OrbitControls | null = null, raf = 0;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
      el.insertBefore(renderer.domElement, el.firstChild); renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
      controls = new OrbitControls(camera, renderer.domElement); controls.target.copy(centre); controls.maxPolarAngle = Math.PI / 2.1; controls.update();
      setFailed(false);
    } catch (err) {
      console.warn("MARIS system map 3D:", err); renderer = null; setFailed(true);
    }
    const size = () => {
      const w = el.clientWidth || 800, h = el.clientHeight || 500;
      camera.aspect = w / h; camera.updateProjectionMatrix(); renderer?.setSize(w, h, false); place();
    };
    size();
    const loop = () => { controls?.update(); place(); renderer?.render(scene, camera); raf = requestAnimationFrame(loop); };
    if (renderer) loop();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(size) : null; ro?.observe(el);
    return () => {
      cancelAnimationFrame(raf); ro?.disconnect(); controls?.dispose();
      if (renderer) { renderer.dispose(); renderer.domElement.remove(); }
      scene.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); const mat = m.material as THREE.Material | undefined; mat?.dispose?.(); });
    };
  }, [key]);   // eslint-disable-line react-hooks/exhaustive-deps -- rebuilt when the yards' counts change

  return (
    <div ref={host} className="absolute inset-0 overflow-hidden" data-testid="system-wide-3d">
      {failed && <p role="status" className="absolute left-1/2 top-3 z-10 -translate-x-1/2 rounded-lg bg-amber-50 px-3 py-1.5 text-[13px] font-semibold text-amber-900">The 3D view cannot start in this browser (no WebGL). Use 2D.</p>}
      {yards.map(y => <YardLabel key={y.code} yard={y} onOpen={onOpen} refEl={e => { if (e) labels.current.set(y.code, e); else labels.current.delete(y.code); }} />)}
    </div>
  );
}
export default SystemWideMap3D;
