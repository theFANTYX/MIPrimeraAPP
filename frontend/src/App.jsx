import { useEffect, useState } from "react";
import { api } from "./api";
import { color } from "./util";
import Form from "./componentes/Form";
import Importador from "./pantallas/Importador";
import Acceso from "./pantallas/Acceso";
import Cambios from "./pantallas/Cambios";
import Promedios from "./pantallas/Promedios";
import MenuMateria from "./componentes/MenuMateria";
import Agenda from "./pantallas/Agenda";
import Calendario from "./pantallas/Calendario";
import Materia from "./pantallas/Materia";

// Pantalla principal: sesión y lista de materias
export default function App() {
  const [user, setUser] = useState(null);
  const [materias, setMaterias] = useState([]);
  const [importando, setImportando] = useState(false);
  const [msg, setMsg] = useState("");
  const [pestana, setPestana] = useState("materias");
  const [abierta, setAbierta] = useState(null); // materia abierta
  const [semestres, setSemestres] = useState([]);
  const [elegido, setElegido] = useState(null);
  const cargar = async () => {
    setSemestres(await api("/semestres")); // primero: acomoda materias antiguas
    setMaterias(await api("/materias"));
    setCambios(await api("/cambios"));
  };
  // semestre que se está viendo (por defecto, el más nuevo)
  const actual = semestres.find((s) => s.id === elegido) ?? semestres[semestres.length - 1];
  const delSemestre = materias.filter((m) => m.semestre_id === actual?.id);
  const [nuevoSem, setNuevoSem] = useState(false);
  const [cambios, setCambios] = useState([]);
  const [verPromedios, setVerPromedios] = useState(false);
  const materia = delSemestre.find((m) => m.id === abierta);
  const entrar = async (u) => { setUser(u); await cargar(); };
  useEffect(() => { api("/auth/yo").then(entrar).catch(() => {}); }, []);
  // Ejecuta una acción, muestra mensajes y vuelve a leer las materias
  const hacer = async (fn, listo = "") => {
    setMsg("Cargando…");
    try { const texto = await fn(); if (await api("/auth/yo").catch(() => null)) await cargar(); setMsg(typeof texto === "string" ? texto : listo); return true; }
    catch (e) { setMsg(e.message); return false; }
  };
  if (!user) return <Acceso msg={msg} entrar={(ruta, d) => hacer(async () => entrar(await api(ruta, d)))} />;
  const salir = () => hacer(async () => { await api("/auth/logout", null, "POST"); setUser(null); setMaterias([]); setSemestres([]); setElegido(null); setImportando(false); setAbierta(null); setPestana("materias"); });
  return (
    <main className={msg === "Cargando…" ? "ocupado" : ""}>
      <header className="barra">
        <div className="titulo">
          <h1>{actual?.nombre}</h1>
          <details className="menu" name="menu">
            <summary aria-label="Cambiar de semestre">▾</summary>
            <div>
              {semestres.map((x) => <button key={x.id} className={x.id === actual?.id ? "" : "suave"} onClick={(e) => { setElegido(x.id); setImportando(false); setAbierta(null); e.currentTarget.closest("details").open = false; }}>{x.nombre}</button>)}
              {actual && delSemestre.length === 0 && semestres.length > 1 && <button className="enlace" onClick={() => hacer(async () => { await api(`/semestres/${actual.id}`, null, "DELETE"); setElegido(null); })}>Borrar semestre vacío</button>}
            </div>
          </details>
          <button className="suave redondo" aria-label="Nuevo semestre" onClick={() => setNuevoSem(!nuevoSem)}>+</button>
        </div>
        {user.classroom_activo && (user.classroom
          ? <button onClick={() => setImportando(true)}>Importar cambios de Classroom</button>
          : <a className="boton" href="/api/google/conectar">Conectar Google</a>)}
        <details className="menu perfil">
          <summary aria-label="Mi cuenta">{user.email[0].toUpperCase()}</summary>
          <div>
            <small>{user.email}</small>
            {user.classroom_activo && <a href="/api/google/conectar">{user.classroom ? "Reconectar" : "Conectar"} Google</a>}
            <button className="suave" onClick={salir}>Salir</button>
          </div>
        </details>
      </header>
      <p role="status" className="aviso">{msg}</p>
      <>
        {nuevoSem && <Form boton="Crear semestre" onSend={(d) => hacer(async () => { setElegido((await api("/semestres", d)).id); setNuevoSem(false); })}>
          <input name="nombre" placeholder="Nombre del semestre" required autoFocus />
        </Form>}
        {importando && <Importador key={actual?.id} semestre={actual?.id} hacer={hacer} cerrar={() => setImportando(false)} />}
        <nav>{[["materias", "Materias"], ["calendario", "Calendario"]].map(([k, n]) =>
          <button key={k} className={pestana === k ? "activa" : "suave"} onClick={() => { setPestana(k); setAbierta(null); }}>{n}</button>)}</nav>
        {pestana === "calendario" ? <Calendario todas={materias} semestres={semestres} semestre={actual?.id} materias={delSemestre} conectado={user.classroom} hacer={hacer} api={api} />
          : materia ? <Materia key={materia.id} m={materia} hacer={hacer} semestres={semestres} volver={() => setAbierta(null)} /> : <>
            <div className="acciones">
              <Cambios lista={cambios.filter((c) => c.semestre_id === actual?.id)} hacer={hacer} api={api} />
              <Agenda materias={delSemestre} hacer={hacer} api={api} />
              <button className={verPromedios ? "" : "suave"} onClick={() => setVerPromedios(!verPromedios)}>Calcular promedios</button>
            </div>
            {verPromedios && <Promedios materias={delSemestre} />}
            <div className="rejilla">{delSemestre.map((m) => <div key={m.id} className="tarjeta">
              <button onClick={() => setAbierta(m.id)}>
                <span className="banner" style={{ background: color(m) }}>{m.nombre}</span>
                <span>{m.promedios.real ?? "Sin calificar"}</span>
                <small>{m.tareas.filter((t) => !t.entregada && t.calificacion === null).length} pendientes</small>
              </button>
              <MenuMateria m={m} semestres={semestres} hacer={hacer} />
            </div>)}</div>
            <Form boton="Crear materia" onSend={(d) => hacer(() => api("/materias", { ...d, semestre_id: actual.id }))}>
              <input name="nombre" placeholder="Nueva materia" required />
            </Form>
          </>}
      </>
    </main>
  );
}
