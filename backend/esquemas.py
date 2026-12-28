"""Datos que puede mandar el frontend (se validan solos)."""
from datetime import date
from typing import Literal
from pydantic import BaseModel, Field

class SemestreIn(BaseModel):
    nombre: str = Field(min_length=1)

class MateriaIn(BaseModel):
    semestre_id: int | None = None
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

class ElegirMaterias(BaseModel):
    semestre_id: int  # donde se crean las materias nuevas
    elecciones: dict[str, int | None] = {}  # curso_id -> materia_id (null = crear nueva)

class ElegirCategorias(BaseModel):
    categorias: dict[str, int | None] = {}  # id de actividad -> categoria_id
