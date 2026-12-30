"""Tareas de cada materia."""
from fastapi import APIRouter, Depends
from modelos.usuario import User
from nucleo.db import get_db
from servicios.sesion import usuario_actual
from esquemas import TareaCambios, TareaIn
from modelos.academico import Tarea
from servicios.consultas import guardar, hija, mia, validar_categoria, validar_extra, valores

router = APIRouter(prefix="/api")

@router.post("/materias/{id}/tareas")
def crear_tarea(id: int, d: TareaIn, u: User = Depends(usuario_actual), db=Depends(get_db)):
    mia(db, u, id)
    validar_categoria(db, id, d.categoria_id)
    validar_extra(db, id, valores(d))
    return guardar(db, Tarea(materia_id=id, **valores(d)))

@router.patch("/tareas/{id}")
def editar_tarea(id: int, d: TareaCambios, u: User = Depends(usuario_actual), db=Depends(get_db)):
    t = hija(db, u, Tarea, id)
    cambios = valores(d, exclude_unset=True)
    validar_categoria(db, t.materia_id, cambios.get("categoria_id"))
    validar_extra(db, t.materia_id, cambios, id)
    for k, v in cambios.items():
        setattr(t, k, v)
    return guardar(db, t)

@router.delete("/tareas/{id}")
def borrar_tarea(id: int, u: User = Depends(usuario_actual), db=Depends(get_db)):
    db.delete(hija(db, u, Tarea, id))
    db.commit()
    return {"ok": True}
