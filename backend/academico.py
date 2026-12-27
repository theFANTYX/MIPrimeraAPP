"""Materias, categorías, tareas, promedios e importación de Classroom."""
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

class Importar(BaseModel):
    curso_id: str
    materia_id: int | None = None          # null = crear materia nueva
    categorias: dict[str, int | None] = {} # id_externo de actividad -> categoria_id

router = APIRouter(prefix="/api", tags=["academico"])

def fila(o):
    return {c.name: getattr(o, c.name) for c in o.__table__.columns}

def mia(db, u, materia_id) -> Materia:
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
    m.nombre, m.modo = d.nombre, d.modo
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

def igual(a, b):
    return a.strip().casefold() == b.strip().casefold()

@router.get("/importar/opciones")
def opciones(u: User = Depends(usuario_actual), db=Depends(get_db)):
    """Paso 1: cursos de Classroom y la materia tuya que parece ser la misma."""
    mias = db.scalars(select(Materia).where(Materia.user_id == u.id)).all()
    cursos = datos(u, db)["materias"]
    for c in cursos:
        m = next((m for m in mias if m.classroom_id == c["id_externo"]), None) \
            or next((m for m in mias if not m.classroom_id and igual(m.nombre, c["nombre"])), None)
        c["materia_sugerida"] = m.id if m else None
    return {"cursos": cursos, "mis_materias": [
        {"id": m.id, "nombre": m.nombre,
         "categorias": [fila(x) for x in lista(db, Categoria, m.id)]} for m in mias]}

@router.post("/importar")
def importar(d: Importar, u: User = Depends(usuario_actual), db=Depends(get_db)):
    """Paso 2: importa un curso a la materia que elijas (sin duplicar)."""
    curso = next((c for c in datos(u, db)["materias"] if c["id_externo"] == d.curso_id), None)
    if not curso:
        raise HTTPException(404, "Curso no encontrado")
    ligada = db.scalar(select(Materia).where(Materia.user_id == u.id, Materia.classroom_id == d.curso_id))
    if ligada and d.materia_id != ligada.id:
        raise HTTPException(409, f"Ese curso ya está en la materia {ligada.id}")
    if d.materia_id:
        m = mia(db, u, d.materia_id)
        if m.classroom_id not in (None, d.curso_id):
            raise HTTPException(409, "Esa materia ya está ligada a otro curso")
        m.classroom_id = d.curso_id
    else:
        m = Materia(user_id=u.id, nombre=curso["nombre"], classroom_id=d.curso_id)
        db.add(m)
        db.flush()
        db.add_all(Categoria(materia_id=m.id, nombre=p["categoria"], porcentaje=p["porcentaje"])
                   for p in curso["ponderaciones"])
        db.flush()
    cats = lista(db, Categoria, m.id)
    tareas = lista(db, Tarea, m.id)
    for a in curso["actividades"]:
        ext = a["id_externo"]
        t = next((t for t in tareas if t.externo_id == ext), None) \
            or next((t for t in tareas if not t.externo_id and igual(t.titulo, a["titulo"])), None)
        if not t:
            auto = next((c.id for c in cats if a["categoria"] and igual(c.nombre, a["categoria"])), None)
            t = Tarea(materia_id=m.id, categoria_id=auto)
            db.add(t)
            tareas = [*tareas, t]
        if ext in d.categorias:
            validar_categoria(db, m.id, d.categorias[ext])
            t.categoria_id = d.categorias[ext]
        t.externo_id, t.titulo = ext, a["titulo"]
        t.puntos_max = a["puntos_maximos"] or 0  # 0 = no cuenta
        t.fecha = a["fecha_entrega"]
        if a["calificacion"] is not None:
            t.calificacion = a["calificacion"]
    db.commit()
    return detalle(db, m)
