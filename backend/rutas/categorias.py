"""Categorías y sus porcentajes."""
from fastapi import APIRouter, Depends
from modelos.usuario import User
from nucleo.db import get_db
from servicios.sesion import usuario_actual
from sqlalchemy import select, update
from esquemas import CategoriaIn
from modelos.academico import Categoria, Tarea
from servicios.consultas import guardar, hija, mia, validar_suma

router = APIRouter(prefix="/api")

@router.post("/materias/{id}/categorias")
def crear_categoria(id: int, d: CategoriaIn, u: User = Depends(usuario_actual), db=Depends(get_db)):
    mia(db, u, id)
    validar_suma(db, id, d.porcentaje, padre_id=d.padre_id)
    return guardar(db, Categoria(materia_id=id, **d.model_dump()))

@router.put("/categorias/{id}")
def editar_categoria(id: int, d: CategoriaIn, u: User = Depends(usuario_actual), db=Depends(get_db)):
    c = hija(db, u, Categoria, id)
    validar_suma(db, c.materia_id, d.porcentaje, excepto=id, padre_id=c.padre_id)
    c.nombre, c.porcentaje = d.nombre, d.porcentaje
    for k in ("quitar", "mejores", "minimo", "tiempo", "opcional"):
        if k in d.model_fields_set:
            setattr(c, k, getattr(d, k))
    return guardar(db, c)

@router.delete("/categorias/{id}")
def borrar_categoria(id: int, u: User = Depends(usuario_actual), db=Depends(get_db)):
    c = hija(db, u, Categoria, id)
    if db.scalar(select(Categoria.id).where(Categoria.padre_id == id)):
        raise HTTPException(409, "Primero borra sus subcategorías")
    db.execute(update(Tarea).where(Tarea.categoria_id == id).values(categoria_id=None))
    db.delete(c)
    db.commit()
    return {"ok": True}
