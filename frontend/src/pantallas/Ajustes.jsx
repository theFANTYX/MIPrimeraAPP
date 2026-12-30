// Ajustes: tema, nombre de usuario y borrar cuenta
import { useState } from "react";
import { Interruptores } from "../componentes/Reglas";
import Form from "../componentes/Form";
import { api } from "../api";
import { tema, temaGuardado } from "../util";

export default function Ajustes({ user, setUser, hacer, volver, salir, semestres, materias, alBorrar }) {
  const [pestana, setPestana] = useState("ajustes");
  const ignoradas = materias.flatMap((m) => m.tareas.filter((x) => x.ignorada).map((x) => ({ ...x, materia: m.nombre })));
  const perfil = (d, listo) => hacer(async () => setUser(await api("/auth/yo", d, "PUT")), listo);
  const [t, setT] = useState(temaGuardado);
  const borrar = (d) => confirm("¿Borrar tu cuenta y todos tus datos? No se puede deshacer.")
    && hacer(async () => { await api("/auth/borrar", d); await salir(); }, "Cuenta borrada");
  const borrarSemestre = (s, d) => confirm(d ? `¿Borrar ${s.nombre} con todas sus materias? No se puede deshacer.` : `¿Borrar ${s.nombre}?`)
    && hacer(async () => { await (d ? api(`/semestres/${s.id}/borrar`, d) : api(`/semestres/${s.id}`, null, "DELETE")); alBorrar(); }, "Semestre borrado");
  return (
    <article className="pantalla">
      <button className="suave" onClick={volver}>‹ Volver</button>
      <div className="pestanas">{[["ajustes", "Ajustes"], ["ignorados", `Ignorados (${ignoradas.length})`], ["extra", "Funcionalidades extra"]].map(([k, n]) =>
        <button key={k} aria-pressed={pestana === k} onClick={() => setPestana(k)}>{n}</button>)}</div>
      {pestana === "extra" ? <Interruptores user={user} guardar={(funciones) => perfil({ funciones }, "Guardado")} /> : pestana === "ignorados" ? <section>
        {!ignoradas.length && <p>No has ignorado ningún pendiente.</p>}
        {ignoradas.map((x) => <div key={x.id} className="semestre-fila">
          <span><b>{x.titulo}</b><br /><small>{x.materia}</small></span>
          <button className="suave" onClick={() => hacer(() => api(`/tareas/${x.id}`, { ignorada: false }, "PATCH"), "Recuperado")}>Recuperar</button>
        </div>)}
      </section> : <>
      <section>
        <h3>Promedios</h3>
        <div className="fila">{[10, 100].map((n) => <button key={n} className={(user.escala ?? 10) === n ? "" : "suave"} onClick={() => perfil({ escala: n }, "Guardado")}>Sobre {n}</button>)}</div>
      </section>
      <section>
        <h3>Tema</h3>
        <div className="fila">{[["", "Automático"], ["claro", "Claro"], ["oscuro", "Oscuro"]].map(([k, n]) =>
          <button key={k} className={t === k ? "" : "suave"} aria-pressed={t === k} onClick={() => { tema(k); setT(k); }}>{n}</button>)}</div>
      </section>
      <section>
        <h3>Nombre de usuario</h3>
        <form onSubmit={(e) => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.currentTarget)); perfil(d, "Nombre guardado"); }}>
          <input name="nombre" defaultValue={user.nombre ?? ""} maxLength="40" required aria-label="Nombre de usuario" /> <button>Guardar</button>
        </form>
      </section>
      <section>
        <h3>Semestres</h3>
        {semestres.map((s) => {
          const n = materias.filter((m) => m.semestre_id === s.id).length;
          return <div key={s.id} className="semestre-fila">
            <b>{s.nombre}</b> <small>{n ? `${n} materias` : "vacío"}</small>
            {n ? <details><summary>Borrar</summary>
              <Form boton="Borrar semestre" onSend={(d) => borrarSemestre(s, d)}>
                <input name="password" type="password" placeholder="Tu contraseña" autoComplete="current-password" required />
              </Form>
            </details> : <button className="suave" onClick={() => borrarSemestre(s)}>Borrar</button>}
          </div>;
        })}
      </section>
      <section>
        <h3>Borrar cuenta</h3>
        <Form boton="Borrar mi cuenta" onSend={borrar}>
          <input name="password" type="password" placeholder="Tu contraseña" autoComplete="current-password" required />
        </Form>
      </section>
      </>}
    </article>
  );
}
