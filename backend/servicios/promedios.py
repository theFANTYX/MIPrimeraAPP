"""Cálculo de calificaciones."""
from modelos.academico import Categoria, Tarea
from servicios.consultas import fila, lista

def promedios(materia, cats, tareas):
    """Escala 0-100.
    real: solo lo calificado. esperado: calificado + lo que crees sacar (si no pones nada, vale 0).
    maximo: sacando 100 en lo pendiente. asegurado: lo pendiente vale 0."""
    grupos = [(c.id, c.porcentaje) for c in cats if c.porcentaje > 0]
    con_peso = {cid for cid, _ in grupos}
    grupo = lambda t: t.categoria_id if t.categoria_id in con_peso else None
    resto = 100 - sum(p for _, p in grupos)
    if resto > 0.001:
        grupos.append((None, resto))  # tareas sin categoría

    def calcular(nota, normalizar=True):
        suma = pesos = 0
        for cid, peso in grupos:
            pares = [(nota(t), t.puntos_max) for t in tareas
                     if grupo(t) == cid and t.puntos_max > 0]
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

    pendiente = lambda v: lambda t: t.calificacion if t.calificacion is not None else v(t)
    return {"real": calcular(lambda t: t.calificacion),
            "esperado": calcular(pendiente(lambda t: t.esperada or 0)),  # sin esperada = 0
            "maximo": calcular(pendiente(lambda t: t.puntos_max)),
            "minimo": calcular(pendiente(lambda t: 0)),  # para calcular tu meta
            "asegurado": calcular(pendiente(lambda t: 0), normalizar=False),
            "tareas_que_no_cuentan": sum(grupo(t) is None for t in tareas) if resto <= 0.001 else 0}

def detalle(db, m):
    cats, tareas = lista(db, Categoria, m.id), lista(db, Tarea, m.id)
    return {**fila(m), "categorias": [fila(c) for c in cats],
            "tareas": [fila(t) for t in tareas], "promedios": promedios(m, cats, tareas)}
