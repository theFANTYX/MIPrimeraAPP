// Detalle de una actividad: nada se guarda hasta tocar "Aceptar cambios"
import { useState } from "react";
import Barra from "./Barra";
import Cats from "./OpcionesCategoria";
import { api } from "../api";
import { color, corta, dia, num } from "../util";

export default function Actividad({ m, t, hacer, volver }) {
  const inicial = { titulo: t.titulo, calificacion: t.calificacion, esperada: t.esperada, puntos_max: t.puntos_max,
    categoria_id: t.categoria_id, fecha: dia(t.fecha) || null, entregada: !!t.entregada, ignorada: !!t.ignorada };
  const [d, setD] = useState(inicial);
  const [vuelta, setVuelta] = useState({}); // reinicia una barra
  const cambios = Object.fromEntries(Object.entries(d).filter(([k, v]) => v !== inicial[k]));
  const hay = Object.keys(cambios).length > 0;
  const poner = (k, v) => setD((a) => ({ ...a, [k]: v }));
  const vaciar = (k) => { poner(k, null); setVuelta((a) => ({ ...a, [k]: (a[k] ?? 0) + 1 })); };
  const barra = (k, texto, fijo) => {
    const max = k === "puntos_max" ? Math.max(200, t.puntos_max) : d.puntos_max;
    return <Barra key={`${k}${vuelta[k] ?? 0}`} value={d[k]} max={max} step={max <= 10 ? 0.1 : 1} label={texto} fijo={fijo}
      onChange={(v) => poner(k, k === "puntos_max" ? v ?? 0 : v)} />;
  };
  const guardar = () => hacer(() => api(`/tareas/${t.id}`, cambios, "PATCH"), "Guardado");
  const casilla = (k, texto) => <label><input type="checkbox" checked={d[k]} onChange={(e) => poner(k, e.target.checked)} /> {texto}</label>;

  return (
    <article>
      <button className="suave" onClick={() => (!hay || confirm("¿Salir sin guardar los cambios?")) && volver()}>‹ {m.nombre}</button>
      <header className="banner ficha" style={{ background: color(m) }}>
        <h2>{d.titulo}</h2>
        <strong>{d.calificacion ?? "–"} <small>/ {d.puntos_max}</small></strong>
        <p>{corta(d.fecha)}{t.tarde ? ", entregada tarde" : ""}</p>
      </header>
      {t.enlace && <a className="boton ver-classroom" href={t.enlace} target="_blank" rel="noreferrer">Ver en Classroom</a>}
      <div className="detalle">
        <div className="panel ancho">
          {!t.externo_id && <label>Nombre <input value={d.titulo} onChange={(e) => poner("titulo", e.target.value)} /></label>}
          {barra("calificacion", "Calificación")}
          <button className="suave" disabled={d.calificacion === null} onClick={() => vaciar("calificacion")}>Dejar sin calificación</button>
        </div>
        <div className="panel"><label>Categoría <select value={d.categoria_id ?? ""} onChange={(e) => poner("categoria_id", num(e.target.value))}><Cats cats={m.categorias} /></select></label></div>
        <div className="panel">
          {barra("esperada", "Creo que sacaré")}
          <button className="suave" disabled={d.esperada === null} onClick={() => vaciar("esperada")}>Dejar vacío</button>
        </div>
        <div className="panel">{barra("puntos_max", "Puntos", !!t.externo_id)}</div>
        <div className="panel">
          <label>Fecha <input type="date" value={d.fecha ?? ""} onChange={(e) => poner("fecha", e.target.value || null)} /></label>
          {casilla("entregada", "Entregada")}
          {casilla("ignorada", "Ignorar pendiente")}
        </div>
      </div>
      <div className="guardar">
        <button className="suave" disabled={!hay} onClick={() => { setD(inicial); setVuelta((a) => Object.fromEntries(Object.keys(inicial).map((k) => [k, (a[k] ?? 0) + 1]))); }}>Descartar</button>
        <button disabled={!hay || !d.titulo.trim()} onClick={guardar}>Aceptar cambios</button>
      </div>
    </article>
  );
}
