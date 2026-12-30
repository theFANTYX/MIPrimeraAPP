"""Semestres: cada materia pertenece a uno."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, update
from esquemas import SemestreIn
from rutas.auth import Clave
from servicios.seguridad import exigir_clave
from servicios.cuenta import borrar_semestre
from modelos.academico import Materia, Semestre
from modelos.usuario import User
from nucleo.db import get_db
from servicios.consultas import fila, guardar, mi_semestre
from servicios.sesion import usuario_actual

router = APIRouter(prefix="/api/semestres")

@router.get("")
def semestres(u: User = Depends(usuario_actual), db=Depends(get_db)):
    consulta = select(Semestre).where(Semestre.user_id == u.id).order_by(Semestre.id)
    todos = db.scalars(consulta).all()
    if not todos:  # primera vez: las materias que ya existían van al Semestre 1
        s = Semestre(user_id=u.id, nombre="Semestre 1")
        db.add(s)
        db.flush()
        db.execute(update(Materia).where(Materia.user_id == u.id).values(semestre_id=s.id))
        db.commit()
        todos = [s]
    return [fila(s) for s in todos]

@router.post("")
def crear(d: SemestreIn, u: User = Depends(usuario_actual), db=Depends(get_db)):
    return guardar(db, Semestre(user_id=u.id, nombre=d.nombre))

@router.put("/{id}")
def renombrar(id: int, d: SemestreIn, u: User = Depends(usuario_actual), db=Depends(get_db)):
    s = mi_semestre(db, u, id)
    s.nombre = d.nombre
    db.commit()
    return {"ok": True}

@router.delete("/{id}")
def borrar(id: int, u: User = Depends(usuario_actual), db=Depends(get_db)):
    s = mi_semestre(db, u, id)
    if db.scalar(select(Materia.id).where(Materia.semestre_id == id)):
        raise HTTPException(409, "Primero mueve o borra sus materias")
    db.delete(s)
    db.commit()
    return {"ok": True}

@router.post("/{id}/borrar")
def borrar_con_materias(id: int, d: Clave, u: User = Depends(usuario_actual), db=Depends(get_db)):
    s = mi_semestre(db, u, id)
    exigir_clave(u, d.password)
    borrar_semestre(db, u, s)
    return {"ok": True}
