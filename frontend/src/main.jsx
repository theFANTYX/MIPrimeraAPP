import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { api } from "./api";
import "./estilo.css";

// "" del formulario se guarda como null (sin dato)
const num = (v) => (v === "" ? null : Number(v));

// Formulario que se limpia si se guardó bien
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

// Una materia: promedios, categorías y tareas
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

// Asistente de importación: primero pregunta por las materias, luego por las actividades
function Importador({ hacer, cerrar }) {
  const [cursos, setCursos] = useState(null); // paso 1
  const [libres, setLibres] = useState([]);
  const [pendientes, setPendientes] = useState(null); // paso 2
  const [materias, setMaterias] = useState({}); // curso -> materia elegida
  const [cats, setCats] = useState({}); // actividad -> categoría elegida

  const guardar = async (categorias) => {
    await api("/importar/actividades", { categorias });
    cerrar();
  };
  const pasoDos = async (elecciones) => {
    const p = await api("/importar/materias", { elecciones });
    if (!p.length) return guardar({}); // nada nuevo que preguntar
    setCats(Object.fromEntries(p.flatMap((m) => m.actividades.map((a) => [a.id, a.sugerida]))));
    setPendientes(p);
  };
  useEffect(() => {
    hacer(async () => {
      const o = await api("/importar/opciones");
      if (!o.cursos_nuevos.length) return pasoDos({});
      setMaterias(Object.fromEntries(o.cursos_nuevos.map((c) => [c.id, c.sugerida])));
      setLibres(o.materias_libres);
      setCursos(o.cursos_nuevos);
    });
  }, []);

  return (
    <section>
      <button onClick={cerrar}>Cancelar</button>
      {pendientes ? <>
        <h3>Paso 2: organiza tus actividades</h3>
        {pendientes.map((m) => <div key={m.id}>
          <h4>{m.materia}</h4>
          {m.categorias.length === 0 ? <p>Esta materia aún no tiene categorías, así que sus {m.actividades.length} actividades valdrán según sus puntos. Si quieres separarlas (tareas, exámenes…), crea categorías aquí; si no, solo guarda.</p>
            : m.actividades.map((a) => <div key={a.id}>{a.titulo}{" "}
              <select value={cats[a.id] ?? ""} onChange={(e) => setCats({ ...cats, [a.id]: num(e.target.value) })}><Cats cats={m.categorias} /></select>
            </div>)}
          <Form boton="Crear categoría" onSend={(d) => hacer(async () => {
            const c = await api(`/materias/${m.id}/categorias`, { nombre: d.nombre, porcentaje: Number(d.porcentaje) });
            setPendientes((p) => p.map((x) => x.id === m.id ? { ...x, categorias: [...x.categorias, c] } : x));
          })}>
            <input name="nombre" placeholder="Nueva categoría" required /> <input name="porcentaje" type="number" min="0" max="100" step="any" placeholder="%" required style={{ width: 70 }} />
          </Form>
        </div>)}
        <button onClick={() => hacer(() => guardar(cats), "Importado")}>Guardar todo</button>
      </> : cursos && <>
        <h3>Paso 1: ¿ya tenías alguna de estas materias?</h3>
        {cursos.map((c) => <div key={c.id}>{c.nombre}{" "}
          <select value={materias[c.id] ?? ""} onChange={(e) => setMaterias({ ...materias, [c.id]: num(e.target.value) })}>
            <option value="">No, crear nueva</option>
            {libres.map((m) => <option key={m.id} value={m.id}>Sí: {m.nombre}</option>)}
          </select>
        </div>)}
        <button onClick={() => hacer(() => pasoDos(materias))}>Siguiente</button>
      </>}
    </section>
  );
}

function App() {
  const [user, setUser] = useState(null);
  const [materias, setMaterias] = useState([]);
  const [importando, setImportando] = useState(false);
  const [msg, setMsg] = useState("");
  const cargar = async () => setMaterias(await api("/materias"));
  const entrar = async (u) => { setUser(u); await cargar(); };
  useEffect(() => { api("/auth/yo").then(entrar).catch(() => {}); }, []);
  // Ejecuta una acción, muestra mensajes y vuelve a leer las materias
  const hacer = async (fn, listo = "") => {
    setMsg("Cargando…");
    try { await fn(); if (await api("/auth/yo").catch(() => null)) await cargar(); setMsg(listo); return true; }
    catch (e) { setMsg(e.message); return false; }
  };
  return (
    <main>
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
        <p>{user.email} <button onClick={() => hacer(async () => { await api("/auth/logout", null, "POST"); setUser(null); setMaterias([]); setImportando(false); })}>Salir</button></p>
        {user.classroom_activo && <p>
          <a href="/api/google/conectar">{user.classroom ? "Reconectar" : "Conectar"} Classroom</a>{" "}
          {user.classroom && <button onClick={() => setImportando(true)}>Importar de Classroom</button>}
        </p>}
        {importando && <Importador hacer={hacer} cerrar={() => setImportando(false)} />}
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
