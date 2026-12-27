"""Materias, categorías, tareas, promedios e importación de Classroom."""
import time
from datetime import date
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import ForeignKey, delete, select, update
from sqlalchemy.orm import Mapped, mapped_column
from auth import usuario_actual
from classroom import datos
from db import Base, User, get_db

class Materia(Base):
    __tablename__ = "materias"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    nombre: Mapped[str]
    modo: Mapped[str] = mapped_column(default="puntos")  # "puntos" o "igual"
    classroom_id: Mapped[str | None]

class Categoria(Base):
    __tablename__ = "categorias"
    id: Mapped[int] = mapped_column(primary_key=True)
    materia_id: Mapped[int] = mapped_column(ForeignKey("materias.id"), index=True)
    nombre: Mapped[str]
    porcentaje: Mapped[float]

class Tarea(Base):
    __tablename__ = "tareas"
    id: Mapped[int] = mapped_column(primary_key=True)
    materia_id: Mapped[int] = mapped_column(ForeignKey("materias.id"), index=True)
    categoria_id: Mapped[int | None] = mapped_column(ForeignKey("categorias.id"))
    titulo: Mapped[str]
    puntos_max: Mapped[float]
    calificacion: Mapped[float | None]  # real
    esperada: Mapped[float | None]      # lo que crees sacar
    fecha: Mapped[str | None]
    externo_id: Mapped[str | None]

class MateriaIn(BaseModel):
    nombre: str = Field(min_length=1)
    modo: Literal["puntos", "igual"] = "puntos"

class CategoriaIn(BaseModel):
    nombre: str = Field(min_length=1)
    porcentaje: float = Field(ge=0, le=100)

class TareaIn(BaseModel):
    titulo: str = Field(min_length=1)
    categoria_id: int | None = None
    puntos_max: float = Field(100, ge=0)
    calificacion: float | None = Field(None, ge=0)
    esperada: float | None = Field(None, ge=0)
    fecha: date | None = None

class TareaCambios(TareaIn):
    titulo: str = Field(None, min_length=1)  # manda solo lo que cambie

router = APIRouter(prefix="/api", tags=["academico"])

def fila(o):
    """Convierte un registro de la base en diccionario (JSON)."""
    return {c.name: getattr(o, c.name) for c in o.__table__.columns}

def mia(db, u, materia_id) -> Materia:
    """Seguridad: solo deja tocar materias del usuario que inició sesión."""
    m = db.get(Materia, materia_id)
    if not m or m.user_id != u.id:
        raise HTTPException(404, "Materia no encontrada")
    return m

def hija(db, u, modelo, id):
    o = db.get(modelo, id)
    if not o:
        raise HTTPException(404, "No encontrado")
    mia(db, u, o.materia_id)
    return o

def lista(db, modelo, materia_id):
    return db.scalars(select(modelo).where(modelo.materia_id == materia_id).order_by(modelo.id)).all()

def validar_categoria(db, materia_id, categoria_id):
    if categoria_id is not None:
        c = db.get(Categoria, categoria_id)
        if not c or c.materia_id != materia_id:
            raise HTTPException(400, "Esa categoría no es de esta materia")

def validar_suma(db, materia_id, nuevo, excepto=None):
    total = sum(c.porcentaje for c in lista(db, Categoria, materia_id) if c.id != excepto)
    if total + nuevo > 100.001:
        raise HTTPException(400, f"Los porcentajes pasan de 100 (ya usas {total})")

def promedios(materia, cats, tareas):
    """Escala 0-100.
    real: solo lo calificado. esperado: calificado + lo que crees sacar.
    maximo: sacando 100 en lo pendiente. asegurado: lo pendiente vale 0."""
    grupos = [(c.id, c.porcentaje) for c in cats]
    resto = 100 - sum(p for _, p in grupos)
    if resto > 0.001:
        grupos.append((None, resto))  # tareas sin categoría

    def calcular(nota, normalizar=True):
        suma = pesos = 0
        for cid, peso in grupos:
            pares = [(nota(t), t.puntos_max) for t in tareas
                     if t.categoria_id == cid and t.puntos_max > 0]
            pares = [(n, m) for n, m in pares if n is not None]
            if pares:
                if materia.modo == "igual":
                    valor = sum(n / m for n, m in pares) / len(pares)
                else:
                    valor = sum(n for n, _ in pares) / sum(m for _, m in pares)
                suma += valor * peso
                pesos += peso
        total = pesos if normalizar else sum(p for _, p in grupos)
        return round(100 * suma / total, 2) if pesos else None

    esperada = lambda t: t.calificacion if t.calificacion is not None else t.esperada
    pendiente = lambda v: lambda t: t.calificacion if t.calificacion is not None else v(t)
    return {"real": calcular(lambda t: t.calificacion),
            "esperado": calcular(esperada),
            "maximo": calcular(pendiente(lambda t: t.puntos_max)),
            "asegurado": calcular(pendiente(lambda t: 0), normalizar=False),
            "tareas_que_no_cuentan": sum(t.categoria_id is None for t in tareas) if resto <= 0.001 else 0}

def detalle(db, m):
    cats, tareas = lista(db, Categoria, m.id), lista(db, Tarea, m.id)
    return {**fila(m), "categorias": [fila(c) for c in cats],
            "tareas": [fila(t) for t in tareas], "promedios": promedios(m, cats, tareas)}

def guardar(db, o):
    db.add(o)
    db.commit()
    return fila(o)

@router.get("/materias")
def materias(u: User = Depends(usuario_actual), db=Depends(get_db)):
    return [detalle(db, m) for m in db.scalars(select(Materia).where(Materia.user_id == u.id))]

@router.post("/materias")
def crear_materia(d: MateriaIn, u: User = Depends(usuario_actual), db=Depends(get_db)):
    return guardar(db, Materia(user_id=u.id, **d.model_dump()))

@router.put("/materias/{id}")
def editar_materia(id: int, d: MateriaIn, u: User = Depends(usuario_actual), db=Depends(get_db)):
    m = mia(db, u, id)
    if not m.classroom_id:  # el nombre de una materia de Classroom no se cambia
        m.nombre = d.nombre
    m.modo = d.modo
    return guardar(db, m)

@router.delete("/materias/{id}")
def borrar_materia(id: int, u: User = Depends(usuario_actual), db=Depends(get_db)):
    m = mia(db, u, id)
    db.execute(delete(Tarea).where(Tarea.materia_id == id))
    db.execute(delete(Categoria).where(Categoria.materia_id == id))
    db.delete(m)
    db.commit()
    return {"ok": True}

@router.post("/materias/{id}/categorias")
def crear_categoria(id: int, d: CategoriaIn, u: User = Depends(usuario_actual), db=Depends(get_db)):
    mia(db, u, id)
    validar_suma(db, id, d.porcentaje)
    return guardar(db, Categoria(materia_id=id, **d.model_dump()))

@router.put("/categorias/{id}")
def editar_categoria(id: int, d: CategoriaIn, u: User = Depends(usuario_actual), db=Depends(get_db)):
    c = hija(db, u, Categoria, id)
    validar_suma(db, c.materia_id, d.porcentaje, excepto=id)
    c.nombre, c.porcentaje = d.nombre, d.porcentaje
    return guardar(db, c)

@router.delete("/categorias/{id}")
def borrar_categoria(id: int, u: User = Depends(usuario_actual), db=Depends(get_db)):
    c = hija(db, u, Categoria, id)
    db.execute(update(Tarea).where(Tarea.categoria_id == id).values(categoria_id=None))
    db.delete(c)
    db.commit()
    return {"ok": True}

def valores(d: BaseModel, **kw):
    v = d.model_dump(**kw)
    if v.get("fecha"):
        v["fecha"] = str(v["fecha"])
    return v

@router.post("/materias/{id}/tareas")
def crear_tarea(id: int, d: TareaIn, u: User = Depends(usuario_actual), db=Depends(get_db)):
    mia(db, u, id)
    validar_categoria(db, id, d.categoria_id)
    return guardar(db, Tarea(materia_id=id, **valores(d)))

@router.patch("/tareas/{id}")
def editar_tarea(id: int, d: TareaCambios, u: User = Depends(usuario_actual), db=Depends(get_db)):
    t = hija(db, u, Tarea, id)
    cambios = valores(d, exclude_unset=True)
    validar_categoria(db, t.materia_id, cambios.get("categoria_id"))
    for k, v in cambios.items():
        setattr(t, k, v)
    return guardar(db, t)

@router.delete("/tareas/{id}")
def borrar_tarea(id: int, u: User = Depends(usuario_actual), db=Depends(get_db)):
    db.delete(hija(db, u, Tarea, id))
    db.commit()
    return {"ok": True}

# ---------- IMPORTAR DE CLASSROOM ----------
# 1) /importar/opciones      trae los cursos y dice cuáles ya están ligados
# 2) /importar/materias      liga o crea TODAS las materias y devuelve las actividades nuevas
# 3) /importar/actividades   guarda las actividades con la categoría que elegiste
# Una materia ligada (classroom_id) o una actividad ya guardada (externo_id) no se vuelve a preguntar.

class ElegirMaterias(BaseModel):
    elecciones: dict[str, int | None] = {}  # curso_id -> materia_id (null = crear nueva)

class ElegirCategorias(BaseModel):
    categorias: dict[str, int | None] = {}  # id de actividad -> categoria_id

cache = {}  # user_id -> (hora, cursos): evita pedir todo a Google en cada paso

def traer(u, db, nuevo=False):
    hora, cursos = cache.get(u.id, (0, []))
    if nuevo or time.time() - hora > 600:
        cursos = datos(u, db)["materias"]
        cache[u.id] = (time.time(), cursos)
    return cursos

def igual(a, b):
    return a.strip().casefold() == b.strip().casefold()

def mis_materias(db, u):
    return db.scalars(select(Materia).where(Materia.user_id == u.id)).all()

def ligadas(db, u):
    return {m.classroom_id: m for m in mis_materias(db, u) if m.classroom_id}

def buscar(tareas, a):
    """La tarea que ya representa esta actividad (por id, o manual con el mismo título)."""
    return next((t for t in tareas if t.externo_id == a["id_externo"]), None) \
        or next((t for t in tareas if not t.externo_id and igual(t.titulo, a["titulo"])), None)

def categoria_auto(cats, a):
    return next((c.id for c in cats if a["categoria"] and igual(c.nombre, a["categoria"])), None)

@router.get("/importar/opciones")
def opciones(u: User = Depends(usuario_actual), db=Depends(get_db)):
    mias, ya = mis_materias(db, u), ligadas(db, u)
    libres = [m for m in mias if not m.classroom_id]
    nuevos = [{"id": c["id_externo"], "nombre": c["nombre"],
               "sugerida": next((m.id for m in libres if igual(m.nombre, c["nombre"])), None)}
              for c in traer(u, db, nuevo=True) if c["id_externo"] not in ya]
    return {"cursos_nuevos": nuevos, "materias_libres": [fila(m) for m in libres]}

@router.post("/importar/materias")
def importar_materias(d: ElegirMaterias, u: User = Depends(usuario_actual), db=Depends(get_db)):
    cursos = traer(u, db)
    ya = ligadas(db, u)
    for c in cursos:
        cid = c["id_externo"]
        if cid in ya or cid not in d.elecciones:
            continue
        if d.elecciones[cid]:
            m = mia(db, u, d.elecciones[cid])
            if m.classroom_id:
                raise HTTPException(409, f"Elegiste dos veces la materia {m.nombre}")
        else:
            m = Materia(user_id=u.id)
            db.add(m)
        m.nombre, m.classroom_id = c["nombre"], cid  # el nombre lo manda Classroom
        db.flush()
        # Copia las categorías de Classroom que falten (sin pasar de 100%)
        cats = lista(db, Categoria, m.id)
        total = sum(x.porcentaje for x in cats)
        for p in c["ponderaciones"]:
            if total + p["porcentaje"] <= 100.001 and not any(igual(x.nombre, p["categoria"]) for x in cats):
                db.add(Categoria(materia_id=m.id, nombre=p["categoria"], porcentaje=p["porcentaje"]))
                total += p["porcentaje"]
    db.commit()

    # Actividades que todavía no están guardadas
    ya, pendientes = ligadas(db, u), []
    for c in cursos:
        m = ya.get(c["id_externo"])
        if not m:
            continue
        cats, tareas = lista(db, Categoria, m.id), lista(db, Tarea, m.id)
        nuevas = []
        for a in c["actividades"]:
            if any(t.externo_id == a["id_externo"] for t in tareas):
                continue
            t = buscar(tareas, a)
            nuevas.append({"id": a["id_externo"], "titulo": a["titulo"],
                           "sugerida": t.categoria_id if t else categoria_auto(cats, a)})
        if nuevas:
            pendientes.append({"id": m.id, "materia": m.nombre, "categorias": [fila(x) for x in cats], "actividades": nuevas})
    return pendientes

@router.post("/importar/actividades")
def importar_actividades(d: ElegirCategorias, u: User = Depends(usuario_actual), db=Depends(get_db)):
    """Crea las actividades nuevas y actualiza fechas y calificaciones de las demás."""
    ya = ligadas(db, u)
    for c in traer(u, db):
        m = ya.get(c["id_externo"])
        if not m:
            continue
        m.nombre = c["nombre"]
        cats, tareas = lista(db, Categoria, m.id), list(lista(db, Tarea, m.id))
        for a in c["actividades"]:
            t = buscar(tareas, a)
            if not t:
                t = Tarea(materia_id=m.id, categoria_id=categoria_auto(cats, a))
                db.add(t)
                tareas.append(t)
            if a["id_externo"] in d.categorias:
                validar_categoria(db, m.id, d.categorias[a["id_externo"]])
                t.categoria_id = d.categorias[a["id_externo"]]
            t.externo_id, t.titulo = a["id_externo"], a["titulo"]
            t.puntos_max = a["puntos_maximos"] or 0  # 0 = no cuenta para el promedio
            t.fecha = a["fecha_entrega"]
            if a["calificacion"] is not None:  # nunca borra lo que ya tenías
                t.calificacion = a["calificacion"]
    db.commit()
    return {"ok": True}
