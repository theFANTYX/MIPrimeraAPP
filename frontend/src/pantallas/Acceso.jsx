// Inicio de sesión y creación de cuenta, en dos pestañas
import { Marca } from "../componentes/Icono";
import { useEffect, useState } from "react";

export default function Acceso({ entrar, msg, limpiar }) {
  const [nueva, setNueva] = useState(false);
  const [panel, setPanel] = useState(false); // false = portada con los dos botones
  const [ver, setVer] = useState(false); // mostrar contraseña
  const [aviso, setAviso] = useState("");
  const [olvido, setOlvido] = useState(false);
  const cargando = msg === "Cargando…";
  const cambiar = (v) => { setNueva(v); setOlvido(false); setAviso(""); limpiar(); };
  // el "atrás" del teléfono regresa a la portada
  useEffect(() => {
    const atras = () => setPanel(false);
    addEventListener("popstate", atras);
    return () => removeEventListener("popstate", atras);
  }, []);
  const abrir = (v) => { cambiar(v); if (!panel) history.pushState({ acceso: true }, ""); setPanel(true); };
  const enviar = (e) => {
    e.preventDefault();
    const { repetir, ...d } = Object.fromEntries(new FormData(e.currentTarget));
    if ((nueva || olvido) && repetir !== d.password) return setAviso("Las contraseñas no coinciden.");
    setAviso("");
    entrar(olvido ? "/auth/recuperar" : nueva ? "/auth/registro" : "/auth/login", d);
  };
  const clave = (name, texto, auto) => <label>{texto}<input name={name} type={ver ? "text" : "password"} minLength="8" autoComplete={auto} required /></label>;

  return (
    <div className={`acceso${panel ? " abierto" : ""}`}>
      <h1 className="logo-acceso"><Marca /></h1>
      <div className="entrada">
        <img className="grande solo-pc" src="/marca/rumbo-saludando.svg" alt="Rumbo" />
        <img className="grande solo-movil" src="/marca/rumbo-saludando.svg" alt="Rumbo" />
        {!panel ? <div className="opciones-acceso">
          <p>Tus materias, entregas y promedios, en orden.</p>
          <button onClick={() => abrir(true)}>Empezar</button>
          <button className="suave" onClick={() => abrir(false)}>Ya tengo una cuenta</button>
        </div> : <div className="panel-acceso">
          <button type="button" className="suave" onClick={() => history.back()}>‹ Volver</button>
      <form onSubmit={enviar}>
        <div className="pestanas">{[[false, "Iniciar sesión"], [true, "Crear cuenta"]].map(([v, n]) =>
          <button key={n} type="button" aria-pressed={nueva === v} onClick={() => cambiar(v)}>{n}</button>)}</div>
        {nueva && <label>Nombre de usuario<input name="nombre" maxLength="40" autoComplete="nickname" required /></label>}
        <label>Correo<input name="email" type="email" autoComplete="email" required /></label>
        {olvido && <label>Código de recuperación<input name="codigo" required maxLength="40" autoComplete="off" placeholder="XXXX-XXXX-XXXX-XXXX" /></label>}
        {clave("password", olvido ? "Contraseña nueva" : "Contraseña", nueva || olvido ? "new-password" : "current-password")}
        {(nueva || olvido) && clave("repetir", "Repite la contraseña", "new-password")}
        <label className="ver"><input type="checkbox" checked={ver} onChange={(e) => setVer(e.target.checked)} /> Mostrar contraseña</label>
        {nueva && <small>Usa al menos 8 caracteres.</small>}
        <button disabled={cargando}>{cargando ? "Un momento…" : olvido ? "Cambiar contraseña" : nueva ? "Crear cuenta" : "Entrar"}</button>
        {!nueva && <button type="button" className="suave" onClick={() => { setOlvido(!olvido); setAviso(""); limpiar(); }}>{olvido ? "‹ Volver a iniciar sesión" : "Olvidé mi contraseña"}</button>}
        {!cargando && (aviso || msg) && <img className="personaje" src="/marca/rumbo-confundido.svg" width="72" alt="" />}
        <p role="status">{aviso || (!cargando && msg)}</p>
        {!nueva && msg?.startsWith("No encontramos") && <button type="button" className="suave" onClick={() => cambiar(true)}>Crear cuenta con este correo</button>}
        {nueva && msg?.includes("ya está registrado") && <button type="button" className="suave" onClick={() => cambiar(false)}>Iniciar sesión con este correo</button>}
      </form>
        </div>}
      </div>
    </div>
  );
}
