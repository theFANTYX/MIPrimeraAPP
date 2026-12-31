// Tutoriales interactivos: Ritmo camina al botón y solo ese se puede tocar
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Personaje from "./Personaje";
import { api } from "../api";

// sel: botón a señalar · abre: el paso siguiente depende de tocarlo (no se puede saltar)
// libre: tocarlo no avanza · Los pasos sin botón visible se saltan solos
const TUTORIALES = {
  inicio: ["tu inicio", [
    { sel: ".titulo summary", t: "¡Hola! Soy Ritmo. Con esta flecha cambias de semestre." },
    { sel: ".titulo .redondo", t: "Con + creas un semestre nuevo." },
    { sel: ".vacio .grande", t: "Toca aquí para crear tu primera materia." },
    { sel: ".inicio .hamburguesa summary", abre: true, t: "Toca las tres líneas para ver más opciones." },
    { sel: ".inicio .hamburguesa button, .inicio .derecha button", t: "Aquí calificas y calculas tus promedios." },
    { sel: ".tarjeta .banner", t: "Estas son tus materias. Toca una para entrar." },
  ]],
  materia: ["las materias", [
    { sel: ".acciones .hamburguesa summary", abre: true, t: "Toca las tres líneas." },
    { sel: "[data-t=meta]", t: "Aquí pones tu meta y te digo cuánto necesitas." },
    { sel: ".acciones .final button", t: "Con estos botones calificas y ves cómo vas." },
    { sel: "[data-t=nueva]", t: "Toca aquí para añadir una actividad." },
  ]],
  actividad: ["las actividades", [
    { sel: ".detalle .barra-num", libre: true, t: "Pon tu calificación con la barra o escríbela." },
    { sel: ".guardar button:last-child", t: "No olvides “Aceptar cambios” para guardar." },
  ]],
  calendario: ["el calendario", [
    { sel: "[aria-label='Mes siguiente']", t: "Con las flechas cambias de mes." },
    { sel: ".mes .hoy, .mes .dia", t: "Toca un día para ver lo que hay." },
  ]],
};

// Lo visto se guarda en la cuenta (sin pantalla de carga), así vale en cualquier dispositivo
let usuario = null;
const avance = {}; // paso actual, para seguir al volver de otra pantalla
export const usuarioTutorial = (u) => { usuario = u; };
const vistos = () => usuario?.tutoriales ?? {};
const marcar = (id, visto) => {
  usuario.tutoriales = { ...vistos(), [id]: visto };
  delete avance[`${usuario.id ?? usuario.email}:${id}`];
  api("/auth/yo", { tutoriales: usuario.tutoriales }, "PUT").catch(() => {}); // si falla, volverá a salir
};

const visible = (e) => e.offsetWidth > 0 && (e.checkVisibility?.() ?? true);
const buscar = (sel) => [...document.querySelectorAll(sel)].find(visible);
const limitar = (v, max) => Math.max(8, Math.min(v, max));

export default function Tutorial({ id }) {
  if (vistos()[id] || vistos().tips === false) return null;
  return <Guia id={id} />;
}

function Guia({ id }) {
  const [nombre, pasos] = TUTORIALES[id];
  const llave = `${usuario?.id ?? usuario?.email}:${id}`;
  const [paso, setPaso] = useState(avance[llave] ?? 0);
  const [r, setR] = useState(null); // lugar del botón
  const [anda, setAnda] = useState(null); // ángulo mientras camina
  const [fin, setFin] = useState(false);
  const pos = useRef([window.innerWidth - 80, window.innerHeight - 80]);
  const objetivo = useRef(null);
  const p = pasos[paso];
  const ir = (n) => { avance[llave] = n; setR(null); if (n >= pasos.length) { marcar(id, true); setFin(true); } else setPaso(n); };
  const omitir = () => { marcar(id, true); setFin(true); };

  // sigue al botón (desplazamiento, giro del teléfono, menús)
  useEffect(() => {
    if (fin) return;
    let falta = 0, centrado = false;
    const reloj = setInterval(() => {
      const e = !document.querySelector(".codigo, dialog[open]") && buscar(p.sel);
      objetivo.current = e || null;
      if (!e) {
        setR(null);
        if (!document.querySelector(".codigo, dialog[open]") && ++falta > 6) ir(pasos[paso - 1]?.abre && buscar(pasos[paso - 1].sel) ? paso - 1 : paso + 1);
        return;
      }
      falta = 0;
      if (!centrado) { centrado = true; document.querySelectorAll("details.menu[open]").forEach((d) => { if (!d.contains(e)) d.open = false; }); e.scrollIntoView({ block: "center" }); }
      const c = e.getBoundingClientRect();
      setR((a) => (a && a.x === c.x && a.y === c.y && a.width === c.width && a.height === c.height ? a : c));
    }, 100);
    return () => clearInterval(reloj);
  }, [paso, fin]);

  // solo el botón señalado y las opciones del tutorial responden
  useEffect(() => {
    if (fin) return;
    const clic = (ev) => {
      const e = objetivo.current;
      if (!e || ev.target.closest(".guia, .codigo, dialog")) return;
      if (e.contains(ev.target)) { if (!p.libre) setTimeout(() => ir(paso + 1)); return; }
      ev.preventDefault(); ev.stopPropagation();
    };
    const tecla = (ev) => { if (ev.key === "Escape") omitir(); };
    document.addEventListener("click", clic, true);
    document.addEventListener("keydown", tecla);
    return () => { document.removeEventListener("click", clic, true); document.removeEventListener("keydown", tecla); };
  }, [paso, fin]);

  // Ritmo camina junto al botón y luego se queda quieto
  const abajo = r && r.bottom + 72 < window.innerHeight;
  const x = r && limitar(r.x + r.width / 2 - 32, window.innerWidth - 72);
  const y = r && limitar(abajo ? r.bottom + 4 : r.y - 68, window.innerHeight - 72);
  useEffect(() => {
    if (!r) return;
    const [ax, ay] = pos.current;
    if (Math.hypot(x - ax, y - ay) < 6) return;
    pos.current = [x, y];
    setAnda(Math.atan2(x - ax, ay - y) * 180 / Math.PI);
    const t = setTimeout(() => setAnda(null), 1200);
    return () => clearTimeout(t);
  }, [x, y]);

  if (fin) return null;
  const h = (left, top, width, height) => <div className="guia bloqueo" style={{ left, top, width, height }} />;
  return createPortal(<>
    {r && <>
      {h(0, 0, "100%", Math.max(r.y - 4, 0))}{h(0, r.bottom + 4, "100%", `calc(100% - ${r.bottom + 4}px)`)}
      {h(0, r.y - 4, Math.max(r.x - 4, 0), r.height + 8)}{h(r.right + 4, r.y - 4, `calc(100% - ${r.right + 4}px)`, r.height + 8)}
      <div className="guia aro" style={{ left: r.x - 4, top: r.y - 4, width: r.width + 8, height: r.height + 8 }} />
    </>}
    <img className="guia ritmo" alt="" src={`/marca/ritmo-${anda === null ? "respirando" : "caminando"}.svg`}
      style={{ left: pos.current[0], top: pos.current[1], rotate: `${anda ?? (abajo ? 0 : 180)}deg` }} />
    {r && <div className={`guia globo ${r.y > window.innerHeight / 2 ? "arriba" : ""}`} role="dialog" aria-label={`Tutorial de ${nombre}`}>
      <small>{paso + 1} de {pasos.length}</small>
      <p aria-live="polite">{p.t}</p>
      <button className="suave" onClick={omitir}>Omitir tutorial</button>
      {!p.abre && <button onClick={() => ir(paso + 1)}>{paso + 1 < pasos.length ? "Siguiente" : "Entendido"}</button>}
    </div>}
  </>, document.body);
}

export function AjustesTutoriales() {
  const [v, setV] = useState(vistos);
  return (
    <section>
      <Personaje n={v.tips === false ? "ritmo-durmiendo" : "ritmo-en-diagonal"} tam={72} />
      <h3>Ayudas</h3>
      <label><input type="checkbox" checked={v.tips !== false} onChange={(e) => { marcar("tips", e.target.checked); document.documentElement.dataset.tips = e.target.checked ? "" : "no"; setV({ ...v, tips: e.target.checked }); }} /> Mostrar notas, botones “?” y tutoriales</label>
      <h3>Tutoriales</h3>
      {Object.entries(TUTORIALES).map(([id, [nombre]]) => <label key={id}>
        <input type="checkbox" checked={!v[id]} onChange={(e) => { marcar(id, !e.target.checked); setV({ ...v, [id]: !e.target.checked }); }} /> Activar tutorial de {nombre} nuevamente</label>)}
    </section>
  );
}
