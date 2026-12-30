// Rumbo (guía) y Ritmo (compañero). Se usan poco, para que no saturen.
export default function Personaje({ n, tam = 120 }) {
  return <img className="personaje" src={`/marca/${n}.png`} width={tam} alt="" />;
}
