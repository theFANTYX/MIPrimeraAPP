// Ajustes: tema, nombre de usuario y borrar cuenta
import { confirmar, pedirTexto } from "../dialogos";
import { AjustesTutoriales } from "../componentes/Tutorial";
import Ayuda from "../componentes/Ayuda";
import { useEffect, useRef, useState } from "react";
import { Interruptores } from "../componentes/Reglas";
import Form from "../componentes/Form";
import { api } from "../api";
import { animar, sinAnimacion, tema, temaGuardado } from "../util";

export default function Ajustes({ user, setUser, hacer, volver, salir, semestres, materias, alBorrar }) {
  const [pestana, setPestana] = useState("ajustes");
  const ignoradas = materias.flatMap((m) => m.tareas.filter((x) => x.ignorada).map((x) => ({ ...x, materia: m.nombre })));
  // nada se guarda mientras eliges: todo junto al salir de Ajustes
  const [d, setD] = useState({ escala: user.escala ?? 10, funciones: user.funciones, nombre: user.nombre ?? "", recuperar: [] });
  const ultimo = useRef(d);
  const inicio = useRef(d);
  ultimo.current = d;
  const poner = (c) => setD((a) => ({ ...a, ...c }));
  useEffect(() => () => {
    const a = inicio.current, b = ultimo.current;
    if (!b) return;
    const perfil = {};
    if (b.escala !== a.escala) perfil.escala = b.escala;
    if (b.funciones !== a.funciones) perfil.funciones = b.funciones;
    if (b.nombre.trim() && b.nombre !== a.nombre) perfil.nombre = b.nombre;
    if (!Object.keys(perfil).length && !b.recuperar.length) return;
    hacer(async () => {
      for (const id of b.recuperar) await api(`/tareas/${id}`, { ignorada: false }, "PATCH");
      if (Object.keys(perfil).length) setUser(await api("/auth/yo", perfil, "PUT"));
    }, "Guardado");
  }, []);
  const [quieto, setQuieto] = useState(sinAnimacion);
  const [t, setT] = useState(temaGuardado);
  const borrar = async (d) => (await confirmar("¿Borrar tu cuenta y todos tus datos? No se puede deshacer."))
    && hacer(async () => { await api("/auth/borrar", d); ultimo.current = null; await salir(); }, "Cuenta borrada");
  const borrarSemestre = async (s, d) => (await confirmar(d ? `¿Borrar ${s.nombre} con todas sus materias? No se puede deshacer.` : `¿Borrar ${s.nombre}?`))
    && hacer(async () => { await (d ? api(`/semestres/${s.id}/borrar`, d) : api(`/semestres/${s.id}`, null, "DELETE")); alBorrar(); }, "Semestre borrado");
  return (
    <article className="pantalla">
      <button className="suave" onClick={volver}>‹ Volver</button>
      <div className="pestanas">{[["ajustes", "Ajustes"], ["ignorados", `Ignorados (${ignoradas.length})`], ["extra", "Funcionalidades extra"]].map(([k, n]) =>
        <button key={k} aria-pressed={pestana === k} onClick={() => setPestana(k)}>{n}</button>)}</div>
      <p className="pista fija">Los cambios se guardan al salir de Ajustes.</p>
      {pestana === "extra" ? <Interruptores user={{ funciones: d.funciones }} guardar={(funciones) => poner({ funciones })} /> : pestana === "ignorados" ? <section>
        {!ignoradas.length && <p>No has ignorado ningún pendiente.</p>}
        {ignoradas.map((x) => <div key={x.id} className="semestre-fila">
          <span><b>{x.titulo}</b><br /><small>{x.materia}</small></span>
          <button className="suave" onClick={() => poner({ recuperar: d.recuperar.includes(x.id) ? d.recuperar.filter((i) => i !== x.id) : [...d.recuperar, x.id] })}>{d.recuperar.includes(x.id) ? "Deshacer" : "Recuperar"}</button>
        </div>)}
      </section> : <>
      <section>
        <h3>Promedios <Ayuda titulo="Escala"><p>Elige cómo ver tus promedios: sobre 10 (8.5) o sobre 100 (85). Tus calificaciones no cambian.</p></Ayuda></h3>
        <div className="fila">{[10, 100].map((n) => <button key={n} className={d.escala === n ? "" : "suave"} onClick={() => poner({ escala: n })}>Sobre {n}</button>)}</div>
      </section>
      <section>
        <h3>Tema</h3>
        <div className="fila">{[["", "Automático"], ["claro", "Claro"], ["oscuro", "Oscuro"]].map(([k, n]) =>
          <button key={k} className={t === k ? "" : "suave"} aria-pressed={t === k} onClick={() => { tema(k); setT(k); }}>{n}</button>)}</div>
        <label><input type="checkbox" checked={!quieto} onChange={(e) => { animar(e.target.checked); setQuieto(!e.target.checked); }} /> Animaciones</label>
      </section>
      <section>
        <h3>Nombre de usuario</h3>
        <input value={d.nombre} maxLength="40" aria-label="Nombre de usuario" onChange={(e) => poner({ nombre: e.target.value })} />
      </section>
      <section>
        <h3>Semestres</h3>
        {semestres.map((s) => {
          const n = materias.filter((m) => m.semestre_id === s.id).length;
          return <div key={s.id} className="semestre-fila">
            <b>{s.nombre}</b> <button className="suave" onClick={async () => { const n = await pedirTexto("Nombre del semestre", s.nombre); if (n?.trim() && n !== s.nombre) hacer(() => api(`/semestres/${s.id}`, { nombre: n.trim() }, "PUT"), "Guardado"); }}>Cambiar nombre</button> <small>{n ? `${n} materias` : "vacío"}</small>
            {n ? <details><summary>Borrar</summary>
              <Form boton="Borrar semestre" onSend={(d) => borrarSemestre(s, d)}>
                <input name="password" type="password" placeholder="Tu contraseña" autoComplete="current-password" required />
              </Form>
            </details> : <button className="suave" onClick={() => borrarSemestre(s)}>Borrar</button>}
          </div>;
        })}
      </section>
      <section>
        <h3>Código de recuperación</h3>
        <p className="pista">{user.tiene_codigo ? "Si lo perdiste, genera otro; el anterior deja de servir." : "Aún no tienes uno. Genéralo para no perder tu cuenta."}</p>
        <Form boton="Generar código" onSend={(x) => hacer(async () => setUser(await api("/auth/codigo", x)))}>
          <input name="password" type="password" placeholder="Tu contraseña" autoComplete="current-password" required />
        </Form>
      </section>
      <section>
        <h3>Borrar cuenta</h3>
        <Form boton="Borrar mi cuenta" onSend={borrar}>
          <input name="password" type="password" placeholder="Tu contraseña" autoComplete="current-password" required />
        </Form>
      </section>
      <AjustesTutoriales />
      </>}
    </article>
  );
}
