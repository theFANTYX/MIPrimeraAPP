import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { api } from "./api";

const num = (v) => (v === "" ? null : Number(v));

function Form({ onSend, boton, children }) {
  return (
    <form onSubmit={async (e) => {
      e.preventDefault();
      const f = e.currentTarget;
      if (await onSend(Object.fromEntries(new FormData(f)))) f.reset();
    }}>{children} <button>{boton}</button></form>
  );
}

const Cats = ({ cats }) => <>
  <option value="">Sin categoría</option>
  {cats.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
</>;

function Materia({ m, hacer }) {
  const p = m.promedios;
  const cambiar = (t, cambios) => hacer(() => api(`/tareas/${t.id}`, cambios, "PATCH"));
  const borrar = (ruta, nombre) => confirm(`¿Borrar ${nombre}?`) && hacer(() => api(ruta, null, "DELETE"));
  const nota = (t, campo) => (
    <input key={`${campo}${t[campo]}`} type="number" min="0" step="any" style={{ width: 70 }}
      defaultValue={t[campo] ?? ""} placeholder={campo === "esperada" ? "creo" : "real"}
      onBlur={(e) => num(e.target.value) !== t[campo] && cambiar(t, { [campo]: num(e.target.value) })} />
  );
  return (
    <details>
      <summary><b>{m.nombre}</b>: {p.real ?? "-"}</summary>
      <p>Real {p.real ?? "-"} · Esperado {p.esperado ?? "-"} · Máximo {p.maximo ?? "-"} · Asegurado {p.asegurado ?? "-"}</p>
      {p.tareas_que_no_cuentan > 0 && <p>{p.tareas_que_no_cuentan} tareas sin categoría no cuentan (ya usas 100%).</p>}
      <label>Cálculo: <select value={m.modo} onChange={(e) => hacer(() => api(`/materias/${m.id}`, { nombre: m.nombre, modo: e.target.value }, "PUT"))}>
        <option value="puntos">por puntos</option><option value="igual">todas valen igual</option>
      </select></label>
      <h4>Categorías</h4>
      {m.categorias.map((c) => <div key={c.id}>{c.nombre}: {c.porcentaje}% <button onClick={() => borrar(`/categorias/${c.id}`, c.nombre)}>x</button></div>)}
      <Form boton="Agregar" onSend={(d) => hacer(() => api(`/materias/${m.id}/categorias`, { nombre: d.nombre, porcentaje: Number(d.porcentaje) }))}>
        <input name="nombre" placeholder="Categoría" required /> <input name="porcentaje" type="number" min="0" max="100" step="any" placeholder="%" required style={{ width: 60 }} />
      </Form>
      <h4>Tareas (real / lo que creo sacar / de cuánto)</h4>
      {m.tareas.map((t) => <div key={t.id} style={{ marginBottom: 6 }}>
        {t.titulo} {nota(t, "calificacion")} {nota(t, "esperada")} / {t.puntos_max}{" "}
        <select value={t.categoria_id ?? ""} onChange={(e) => cambiar(t, { categoria_id: num(e.target.value) })}><Cats cats={m.categorias} /></select>{" "}
        <button onClick={() => borrar(`/tareas/${t.id}`, t.titulo)}>x</button>
      </div>)}
      <Form boton="Agregar" onSend={(d) => hacer(() => api(`/materias/${m.id}/tareas`, { titulo: d.titulo, puntos_max: Number(d.max), categoria_id: num(d.cat) }))}>
        <input name="titulo" placeholder="Tarea" required /> <input name="max" type="number" min="0" step="any" defaultValue="100" required style={{ width: 70 }} /> <select name="cat"><Cats cats={m.categorias} /></select>
      </Form>
      <p><button onClick={() => borrar(`/materias/${m.id}`, m.nombre)}>Borrar materia</button></p>
    </details>
  );
}

function Curso({ c, mias, hacer }) {
  const [destino, setDestino] = useState(c.materia_sugerida ?? "");
  const [elegidas, setElegidas] = useState({});
  const materia = mias.find((m) => m.id === Number(destino));
  return (
    <details>
      <summary>{c.nombre}</summary>
      <label>¿Es una materia que ya tienes? <select value={destino} onChange={(e) => { setDestino(e.target.value); setElegidas({}); }}>
        <option value="">No, crear nueva</option>
        {mias.map((m) => <option key={m.id} value={m.id}>Sí: {m.nombre}</option>)}
      </select></label>
      {materia && c.actividades.map((a) => <div key={a.id_externo}>
        {a.titulo}{" "}
        <select value={elegidas[a.id_externo] ?? "auto"} onChange={(e) => {
          const v = { ...elegidas };
          if (e.target.value === "auto") delete v[a.id_externo]; else v[a.id_externo] = e.target.value;
          setElegidas(v);
        }}><option value="auto">Automática / como estaba</option><Cats cats={materia.categorias} /></select>
      </div>)}
      <button onClick={() => hacer(() => api("/importar", {
        curso_id: c.id_externo, materia_id: num(destino),
        categorias: Object.fromEntries(Object.entries(elegidas).map(([k, v]) => [k, num(v)])),
      }), "Importado")}>Importar</button>
    </details>
  );
}

function App() {
  const [user, setUser] = useState(null);
  const [materias, setMaterias] = useState([]);
  const [opciones, setOpciones] = useState(null);
  const [msg, setMsg] = useState("");
  const cargar = async () => setMaterias(await api("/materias"));
  const entrar = async (u) => { setUser(u); await cargar(); };
  useEffect(() => { api("/auth/yo").then(entrar).catch(() => {}); }, []);
  const hacer = async (fn, listo = "") => {
    setMsg("Cargando…");
    try { await fn(); if (await api("/auth/yo").catch(() => null)) await cargar(); setMsg(listo); return true; }
    catch (e) { setMsg(e.message); return false; }
  };
  return (
    <main style={{ fontFamily: "system-ui", maxWidth: 640, margin: "1rem auto", padding: 16 }}>
      <h1>Mis calificaciones</h1>
      <p role="status" style={{ position: "sticky", top: 0, background: "Canvas" }}>{msg}</p>
      {!user ? (
        <form onSubmit={(e) => {
          e.preventDefault();
          const d = Object.fromEntries(new FormData(e.currentTarget));
          const ruta = e.nativeEvent.submitter.value;
          hacer(async () => entrar(await api(ruta, d)));
        }}>
          <input name="email" type="email" placeholder="correo" required /> <input name="password" type="password" placeholder="contraseña" required />{" "}
          <button value="/auth/login">Entrar</button> <button value="/auth/registro">Crear cuenta</button>
        </form>
      ) : <>
        <p>{user.email} <button onClick={() => hacer(async () => { await api("/auth/logout", null, "POST"); setUser(null); setMaterias([]); setOpciones(null); })}>Salir</button></p>
        {user.classroom_activo && <p>
          <a href="/api/google/conectar">{user.classroom ? "Reconectar" : "Conectar"} Classroom</a>{" "}
          {user.classroom && <button onClick={() => hacer(async () => setOpciones(await api("/importar/opciones")))}>Importar de Classroom</button>}
        </p>}
        {opciones && <section>
          <h3>Cursos de Classroom</h3>
          {opciones.cursos.length === 0 && <p>No encontré cursos activos.</p>}
          {opciones.cursos.map((c) => <Curso key={c.id_externo} c={c} mias={opciones.mis_materias} hacer={async (fn, ok) => {
            if (await hacer(fn, ok)) setOpciones(null);
          }} />)}
        </section>}
        <h3>Materias</h3>
        {materias.map((m) => <Materia key={m.id} m={m} hacer={hacer} />)}
        <Form boton="Crear materia" onSend={(d) => hacer(() => api("/materias", d))}>
          <input name="nombre" placeholder="Nueva materia" required />
        </Form>
      </>}
    </main>
  );
}
createRoot(document.getElementById("root")).render(<App />);
