// Ajustes: tema, nombre de usuario y borrar cuenta
import { useState } from "react";
import Form from "../componentes/Form";
import { api } from "../api";
import { tema, temaGuardado } from "../util";

export default function Ajustes({ user, setUser, hacer, volver, salir }) {
  const [t, setT] = useState(temaGuardado);
  const borrar = (d) => confirm("¿Borrar tu cuenta y todos tus datos? No se puede deshacer.")
    && hacer(async () => { await api("/auth/borrar", d); await salir(); }, "Cuenta borrada");
  return (
    <article className="pantalla">
      <button className="suave" onClick={volver}>‹ Volver</button>
      <section>
        <h3>Tema</h3>
        <div className="fila">{[["", "Automático"], ["claro", "Claro"], ["oscuro", "Oscuro"]].map(([k, n]) =>
          <button key={k} className={t === k ? "" : "suave"} aria-pressed={t === k} onClick={() => { tema(k); setT(k); }}>{n}</button>)}</div>
      </section>
      <section>
        <h3>Nombre de usuario</h3>
        <form onSubmit={(e) => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.currentTarget)); hacer(async () => setUser(await api("/auth/yo", d, "PUT")), "Nombre guardado"); }}>
          <input name="nombre" defaultValue={user.nombre ?? ""} maxLength="40" required aria-label="Nombre de usuario" /> <button>Guardar</button>
        </form>
      </section>
      <section>
        <h3>Borrar cuenta</h3>
        <Form boton="Borrar mi cuenta" onSend={borrar}>
          <input name="password" type="password" placeholder="Tu contraseña" autoComplete="current-password" required />
        </Form>
      </section>
    </article>
  );
}
