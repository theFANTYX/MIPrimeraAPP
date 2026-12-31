import Personaje from "./componentes/Personaje";
import MenuTel from "./componentes/MenuTel";
import Icono, { Marca } from "./componentes/Icono";
import { confirmar } from "./dialogos";
import Codigo from "./componentes/Codigo";
import Tutorial, { usuarioTutorial } from "./componentes/Tutorial";
import Ayuda from "./componentes/Ayuda";
import { useEffect, useRef, useState } from "react";
import { api } from "./api";
import { color, corta, pendiente, ponerEscala, ponerFunciones, urgencia } from "./util";
import Form from "./componentes/Form";
import Importador from "./pantallas/Importador";
import Acceso from "./pantallas/Acceso";
import Llenar, { BotonCalificar } from "./componentes/Esperado";
import Ajustes from "./pantallas/Ajustes";
import Cambios from "./pantallas/Cambios";
import Promedios from "./pantallas/Promedios";
import MenuMateria from "./componentes/MenuMateria";
import NuevaMateria from "./pantallas/NuevaMateria";
import Cargando from "./componentes/Cargando";
import { diez } from "./pantallas/Resultado";
import Pendientes, { BotonPendientes } from "./pantallas/Agenda";
import Calendario from "./pantallas/Calendario";
import Materia from "./pantallas/Materia";

// Pantalla principal: sesión y lista de materias
export default function App() {
  const [user, setUser] = useState(null);
  const [revisando, setRevisando] = useState(true); // ¿ya hay sesión?
  ponerEscala(user?.escala);
  usuarioTutorial(user);
  document.documentElement.dataset.tips = user?.tutoriales?.tips === false ? "no" : "";
  ponerFunciones(user?.funciones);
  const [materias, setMaterias] = useState([]);
  const [importando, setImportando] = useState(false);
  const [msg, setMsg] = useState("");
  const [fallo, setFallo] = useState(""); // último mensaje de error
  const [pestana, setPestana] = useState("materias");
  const [abierta, setAbierta] = useState(null); // materia abierta
  const [semestres, setSemestres] = useState([]);
  const [elegido, setElegido] = useState(null);
  const cargar = async () => {
    const s = await api("/semestres"); // primero: acomoda materias antiguas
    const m = await api("/materias");
    setSemestres(s);
    setMaterias(m);
    setCambios(await api("/cambios"));
  };
  // semestre que se está viendo (por defecto, el más nuevo)
  const actual = semestres.find((s) => s.id === elegido) ?? semestres[semestres.length - 1];
  const delSemestre = materias.filter((m) => m.semestre_id === actual?.id);
  const [nuevoSem, setNuevoSem] = useState(false);
  const [cambios, setCambios] = useState([]);
  const [verPromedios, setVerPromedios] = useState(false);
  const [creando, setCreando] = useState(false);
  const [tarea, setTarea] = useState(null); // actividad abierta desde una tarjeta
  const abrir = (m, t = null) => { setTarea(t); setAbierta(m); };
  const [pantalla, setPantalla] = useState(null); // "pendientes", "calificar", "cambios" o "ajustes"
  const cerrar = () => setPantalla(null);
  const porRevisar = cambios.filter((c) => c.semestre_id === actual?.id);
  const materia = delSemestre.find((m) => m.id === abierta);
  const entrar = async (u) => { setUser(u); await cargar(); };
  useEffect(() => { api("/auth/yo").then(entrar).catch(() => {}).finally(() => setRevisando(false)); }, []);
  // Classroom se sincroniza solo: al abrir y al volver a la app (máximo cada 15 min).
  // Las materias nuevas no se crean solas: se eligen en el menú de la cuenta (evita duplicados).
  const [nuevas, setNuevas] = useState(0);
  const ultima = useRef(0);
  const semestreNuevo = semestres[semestres.length - 1]?.id;
  useEffect(() => {
    if (!user?.classroom_activo || !user.classroom || !semestreNuevo || importando) return;
    const sincronizar = async () => {
      // no interrumpe si estás editando algo
      if (document.hidden || Date.now() - ultima.current < 15 * 60000 || document.querySelector("main form, main .guardar")) return;
      ultima.current = Date.now();
      try {
        const o = await api(`/importar/opciones?semestre_id=${semestreNuevo}`);
        setNuevas(o.cursos_nuevos.filter((c) => !c.borrada).length);
        await api("/importar/actividades", { categorias: {} });
        await cargar();
      } catch { /* sin conexión o permiso vencido: queda la importación manual */ }
    };
    sincronizar();
    document.addEventListener("visibilitychange", sincronizar);
    return () => document.removeEventListener("visibilitychange", sincronizar);
  }, [user?.email, user?.classroom, semestreNuevo, importando]);
  // Ejecuta una acción, muestra mensajes y vuelve a leer las materias
  const hacer = async (fn, listo = "") => {
    setMsg("Cargando…");
    setFallo("");
    try { const texto = await fn(); if (await api("/auth/yo").catch(() => null)) await cargar(); setMsg(typeof texto === "string" ? texto : listo); return true; }
    catch (e) { setFallo(e.message); setMsg(e.message); return false; }
  };
  useEffect(() => {
    if (!user || !msg || msg === "Cargando…") return;
    const t = setTimeout(() => setMsg(""), 4000);
    return () => clearTimeout(t);
  }, [msg, user]);
  if (revisando) return <Cargando />;
  if (!user) return <Acceso msg={msg} limpiar={() => setMsg("")} entrar={(ruta, d) => hacer(async () => entrar(await api(ruta, d)))} />;
  const salir = () => hacer(async () => { setPantalla(null); await api("/auth/logout", null, "POST"); setUser(null); setMaterias([]); setSemestres([]); setElegido(null); setImportando(false); setAbierta(null); setPestana("materias"); setPantalla(null); });
  return (
    <main className={msg === "Cargando…" ? "ocupado" : ""}>
      {user.codigo && <Codigo codigo={user.codigo} cerrar={() => setUser({ ...user, codigo: null })} />}
      <header className="barra">
        <Marca />
        <div className="titulo">
          <h1>{actual?.nombre}</h1>
          <details className="menu" name="menu">
            <summary aria-label="Cambiar de semestre"><Icono n="flecha" /></summary>
            <div>
              {semestres.map((x) => <button key={x.id} className={x.id === actual?.id ? "" : "suave"} onClick={(e) => { setElegido(x.id); setImportando(false); setAbierta(null); setVerPromedios(false); setCreando(false); setPantalla(null); e.currentTarget.closest("details").open = false; }}>{x.nombre}</button>)}
              {actual && delSemestre.length === 0 && semestres.length > 1 && <button className="suave" onClick={() => hacer(async () => { await api(`/semestres/${actual.id}`, null, "DELETE"); setElegido(null); })}>Borrar semestre vacío</button>}
            </div>
          </details>
          <button className="suave redondo" aria-label="Nuevo semestre" onClick={() => setNuevoSem(!nuevoSem)}><Icono n="mas" /></button>
        </div>
        {user.classroom_activo && !user.classroom && <a className="boton" href="/api/google/conectar">Conectar Google</a>}
        <details className="menu perfil">
          <summary aria-label="Mi cuenta">{(user.nombre || user.email)[0].toUpperCase()}</summary>
          <div>
            {user.nombre && <b>{user.nombre}</b>}
            <small>{user.email}</small>
            <button className="suave" onClick={(e) => { setImportando(false); setPantalla("ajustes"); e.currentTarget.closest("details").open = false; }}>Ajustes</button>
            {user.classroom_activo && user.classroom && <button className="suave" onClick={(e) => { setPantalla(null); setImportando(true); e.currentTarget.closest("details").open = false; }}>Importar de Classroom{nuevas > 0 && ` (${nuevas} materias nuevas)`}</button>}
            {user.classroom_activo && <a className="boton suave" href="/api/google/conectar">{user.classroom ? "Reconectar" : "Conectar"} Google</a>}
            <button className="suave" onClick={async () => (await confirmar("¿Seguro que quieres cerrar sesión?")) && salir()}>Salir</button>
          </div>
        </details>
      </header>
      <p role="status" className="aviso">{msg && msg === fallo && <img src={`/marca/rumbo-${msg.startsWith("Sin conexión") ? "sorprendido" : "confundido"}.svg`} alt="" />}{msg !== "Cargando…" && msg}</p>
      {msg === "Cargando…" && <div className="guardando" role="status"><i />Guardando…</div>}
      <>
        {nuevoSem && <Form boton="Crear semestre" onSend={(d) => hacer(async () => { setElegido((await api("/semestres", d)).id); setNuevoSem(false); })}>
          <input name="nombre" placeholder="Nombre del semestre" required autoFocus />
        </Form>}
        {importando ? <Importador key={actual?.id} semestre={actual?.id} hacer={hacer} cerrar={() => setImportando(false)} />
          : pantalla === "ajustes" ? <Ajustes semestres={semestres} materias={materias} alBorrar={() => { setElegido(null); setAbierta(null); }} user={user} setUser={setUser} hacer={hacer} volver={cerrar} salir={salir} />
          : pantalla === "pendientes" ? <Pendientes materias={delSemestre} hacer={hacer} volver={cerrar} />
          : pantalla === "calificar" ? <Llenar materias={delSemestre} campo="calificacion" hacer={hacer} volver={cerrar} />
          : pantalla === "cambios" ? <Cambios lista={porRevisar} hacer={hacer} volver={cerrar} />
          : <>
        {pestana === "materias" && !materia && <Tutorial id="inicio" />}
        <nav>{[["materias", "Materias"], ["calendario", "Calendario"]].map(([k, n]) =>
          <button key={k} aria-current={pestana === k} className={pestana === k ? "activa" : "suave"} onClick={() => { setPestana(k); setAbierta(null); setVerPromedios(false); setCreando(false); }}><Icono n={k} />{n}</button>)}</nav>
        {pestana === "calendario" ? <><Tutorial id="calendario" /><Calendario todas={materias} semestres={semestres} semestre={actual?.id} materias={delSemestre} conectado={user.classroom} hacer={hacer} api={api} /></>
          : verPromedios ? <Promedios nombre={actual?.nombre} materias={delSemestre} hacer={hacer} volver={() => setVerPromedios(false)} />
          : creando ? <NuevaMateria semestre={actual?.id} hacer={hacer} api={api} volver={() => setCreando(false)} />
          : materia ? <Materia key={materia.id} inicial={tarea} m={materia} hacer={hacer} semestres={semestres} volver={() => setAbierta(null)} />
          : actual && !delSemestre.length ? <div className="vacio">
              <Personaje n="rumbo-lista" tam={140} />
              <p><b>Empecemos tu semestre.</b></p>
              <button className="grande" onClick={() => setCreando(true)}>+ Crear materia</button>
              {user.classroom_activo && (user.classroom
                ? <button className="suave" onClick={() => setImportando(true)}>Importar materias de Classroom</button>
                : <a className="boton suave" href="/api/google/conectar">Conectar Google para importar de Classroom</a>)}
            </div> : <>
            <div className="inicio">
              <div className="acciones">
                {porRevisar.length > 0 && <button className="suave" onClick={() => setPantalla("cambios")}>Revisar cambios ({porRevisar.length})</button>}
                <BotonPendientes materias={delSemestre} abrir={() => setPantalla("pendientes")} />
                <span className="solo-compu"><BotonCalificar materias={delSemestre} abrir={() => setPantalla("calificar")} /></span>
                <MenuTel>
                  <BotonCalificar materias={delSemestre} abrir={() => setPantalla("calificar")} />
                  <button onClick={() => setVerPromedios(true)}>Calcular promedios generales</button>
                  <button className="suave" onClick={() => setCreando(true)}>+ Crear materia</button>
                </MenuTel>
              </div>
              <div className="derecha solo-compu">
                <button onClick={() => setVerPromedios(true)}>Calcular promedios generales</button>
                <button className="suave" onClick={() => setCreando(true)}>+ Crear materia</button>
              </div>
            </div>
            {!delSemestre.some((m) => m.tareas.some(pendiente)) && <div className="al-dia"><Personaje n="rumbo-tomando-te" tam={84} /><b>No tienes pendientes.</b></div>}
            <p className="pista">Toca una materia para ver sus actividades, o un pendiente para abrirlo. <Ayuda titulo="Tu inicio" ritmo="trepando">
              <p><b>Pendientes</b>: revisas una por una lo que no has entregado.</p><p><b>Calificar</b>: pones las notas que te faltan.</p><p><b>⋮</b> en cada materia: color, semestre o borrar.</p><p>Consejo: rojo es vencido; amarillo, para hoy o mañana.</p></Ayuda></p>
            <div className="rejilla">{delSemestre.map((m) => <div key={m.id} className="tarjeta">
              <button onClick={() => abrir(m.id)}><span className="banner" style={{ background: color(m) }}>{m.nombre}</span></button>
              <div className="cuerpo">
                <ul>
                  {m.tareas.filter(pendiente).map((t) => <li key={t.id}><button onClick={() => abrir(m.id, t.id)}>{t.titulo}</button>{t.fecha && <small className={urgencia(t.fecha)}>{corta(t.fecha)}</small>}</li>)}
                  {!m.tareas.some(pendiente) && <li><small>Sin pendientes</small></li>}
                </ul>
                <strong>{diez(m.promedios.real) ?? <small>Sin calificar</small>}</strong>
              </div>
              <MenuMateria m={m} semestres={semestres} hacer={hacer} />
            </div>)}</div>
          </>}
          </>}
      </>
    </main>
  );
}
