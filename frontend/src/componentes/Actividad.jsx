// Detalle de una actividad: nada se guarda hasta tocar "Aceptar cambios"
import { confirmar } from "../dialogos";
import Tutorial from "./Tutorial";
import Ayuda from "./Ayuda";
import { useState } from "react";
import Barra from "./Barra";
import PuntosMax from "./PuntosMax";
import CamposExtra, { datosExtra, destino } from "./Extra";
import Cats from "./OpcionesCategoria";
import { api } from "../api";
import { activa, color, corta, dia, num } from "../util";

export default function Actividad({ m, t, hacer, volver }) {
  const inicial = { titulo: t.titulo, calificacion: t.calificacion, esperada: t.esperada, puntos_max: t.puntos_max,
    categoria_id: t.categoria_id, fecha: dia(t.fecha) || null, entregada: !!t.entregada, ignorada: !!t.ignorada, estado: t.estado, peso: t.peso, minimo: t.minimo, recuperacion: t.recuperacion, sustituye: !!t.sustituye,
    extra_puntos: t.extra_puntos, extra_tarea_id: t.extra_tarea_id, extra_categoria_id: t.extra_categoria_id };
  const [d, setD] = useState(inicial);
  const [vuelta, setVuelta] = useState({}); // reinicia una barra
  const cambios = Object.fromEntries(Object.entries(d).filter(([k, v]) => v !== inicial[k]));
  const hay = Object.keys(cambios).length > 0;
  const poner = (k, v) => setD((a) => ({ ...a, [k]: v }));
  const vaciar = (k) => { poner(k, null); setVuelta((a) => ({ ...a, [k]: (a[k] ?? 0) + 1 })); };
  const barra = (k, texto, fijo) => {
    const max = Math.round(d.puntos_max * tope * 100) / 100;
    return <Barra key={`${k}${vuelta[k] ?? 0}`} value={d[k]} max={max} step={max <= 20 ? 0.1 : 1} label={texto} fijo={fijo}
      onChange={(v) => poner(k, v)} />;
  };
  const [convertir, setConvertir] = useState(null); // {puntos, sobre} mientras se elige
  const especial = t.extra_puntos !== null;
  const tope = activa("tope") ? (m.tope || 100) / 100 : 1;
  const patch = (datos) => hacer(() => api(`/tareas/${t.id}`, datos, "PATCH"), "Guardado");
  const aNormal = async () => (await confirmar(`¿Convertir "${t.titulo}" en actividad normal?`)) && patch(datosExtra(null, "materia"));
  const aEspecial = async () => {
    const { puntos, sobre } = convertir;
    if ((await confirmar(`"${t.titulo}" dará ${puntos} puntos extra y ya no contará como actividad normal. ¿Confirmar?`))) patch(datosExtra(puntos, sobre));
  };
  const numero = (k, texto) => <label>{texto} <input type="number" min="0" step="any" value={d[k] ?? ""} onChange={(e) => poner(k, e.target.value === "" ? null : Number(e.target.value))} /></label>;
  const guardar = () => hacer(() => api(`/tareas/${t.id}`, cambios, "PATCH"), "Guardado");
  const guardarYSalir = async () => (await guardar()) && volver(); // si falla, te quedas y no pierdes nada
  const casilla = (k, texto) => <label><input type="checkbox" checked={d[k]} onChange={(e) => poner(k, e.target.checked)} /> {texto}</label>;

  return (
    <article>
      <button className="suave" onClick={async () => (!hay || (await confirmar("¿Salir sin guardar los cambios?"))) && volver()}>‹ {m.nombre}</button>
      <header className="banner ficha" style={{ background: color(m) }}>
        <h2>{d.titulo}</h2>
        <strong>{d.calificacion ?? "–"} <small>/ {d.puntos_max}</small></strong>
        <p>{corta(d.fecha)}{t.tarde ? ", entregada tarde" : ""}</p>
      </header>
      {t.enlace && <a className="boton ver-classroom" href={t.enlace} target="_blank" rel="noreferrer" onClick={() => hay && d.titulo.trim() && guardar()}>Ver en Classroom</a>}
      <p className="pista">Nada se guarda hasta tocar “Aceptar cambios”. <Ayuda titulo="Calificación y esperada" ritmo="de-cabeza">
        <p><b>Calificación</b>: la que ya te dieron.</p><p><b>Creo que sacaré</b>: solo sirve para el promedio esperado.</p><p>Consejo: si aún no te califican, déjala vacía; no cuenta como cero.</p></Ayuda></p>
      <Tutorial id="actividad" />
      <div className="detalle">
        {especial && <div className="panel ancho">
          <h3>Actividad especial: punto extra</h3>
          <CamposExtra m={m} propia={t.id} puntos={d.extra_puntos} sobre={destino(d)} onChange={(p, s) => setD((a) => ({ ...a, ...datosExtra(p, s) }))} />
        </div>}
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
        <div className="panel"><PuntosMax key={vuelta.puntos_max ?? 0} value={d.puntos_max} fijo={!!t.externo_id} onChange={(v) => poner("puntos_max", v)} /></div>
        <div className="panel">
          <label>Fecha <input type="date" value={d.fecha ?? ""} onChange={(e) => poner("fecha", e.target.value || null)} /></label>
          {casilla("entregada", "Entregada")}
          {casilla("ignorada", "Ignorar pendiente")}
        </div>
      </div>
      {["estados", "pesos", "requisitos", "recuperacion", "final"].some(activa) && <details className="panel"><summary>Opciones avanzadas</summary>
        {activa("estados") && <label>Estado <select value={d.estado ?? ""} onChange={(e) => poner("estado", e.target.value || null)}>
          <option value="">Normal</option>{["pendiente", "ausente", "incompleta", "exenta"].map((x) => <option key={x}>{x}</option>)}</select></label>}
        {activa("pesos") && numero("peso", "Peso (las demás valen 1)")}
        {activa("requisitos") && numero("minimo", "Mínimo obligatorio (%)")}
        {activa("recuperacion") && numero("recuperacion", "Nota de recuperación (puntos)")}
        {activa("final") && casilla("sustituye", "Es examen final sustituto")}
      </details>}
      {convertir ? <div className="panel">
        <CamposExtra m={m} propia={t.id} puntos={convertir.puntos} sobre={convertir.sobre} onChange={(puntos, sobre) => setConvertir({ puntos, sobre })} />
        <button className="suave" onClick={() => setConvertir(null)}>Cancelar</button>
        <button disabled={!convertir.puntos} onClick={aEspecial}>Continuar</button>
      </div> : (especial || activa("extra")) && <button className="suave" disabled={hay} onClick={() => (especial ? aNormal() : setConvertir({ puntos: 1, sobre: "materia" }))}>
        {especial ? "Convertir en actividad normal" : "Convertir en actividad especial"}</button>}
      <div className="guardar">
        <button className="suave" disabled={!hay} onClick={async () => { if (!(await confirmar("¿Descartar los cambios?"))) return; setD(inicial); setVuelta((a) => Object.fromEntries(Object.keys(inicial).map((k) => [k, (a[k] ?? 0) + 1]))); }}>Descartar</button>
        <button disabled={!hay || !d.titulo.trim()} onClick={guardarYSalir}>Aceptar cambios</button>
      </div>
    </article>
  );
}
