"""Defectos de una pregunta que solo se ven con sus efectos ya codificados.

Determinista: recibe los valores de cada respuesta para cada partido (de -2 a +2) y
devuelve los defectos, en texto para quien tenga que corregirlos.

- **Respuesta nula**: vale 0 para todos los partidos. Elegirla no acerca ni aleja de
  ninguno: no aporta nada al resultado.
- **Respuestas que solo cambian en intensidad**: para cada partido, las dos tienen el
  mismo signo (+, - o 0) y solo cambia la fuerza (+1 frente a +2). Para el resultado son
  la misma postura. Pasar de 0 a +1 en algún partido sí las distingue: eso es una
  postura distinta, no un matiz.

Una respuesta nula no cuenta además en los pares: el defecto ya está dicho.
"""

from __future__ import annotations

from dataclasses import dataclass


def _signo(v: int) -> int:
    return (v > 0) - (v < 0)


@dataclass(frozen=True)
class Defecto:
    tipo: str  # "nula" | "intensidad"
    respuestas: tuple[str, ...]

    def texto(self) -> str:
        if self.tipo == "nula":
            return (f"la respuesta «{self.respuestas[0]}» vale 0 para todos los partidos: "
                    "no aporta nada al resultado")  # fmt: skip
        a, b = self.respuestas
        return (f"las respuestas «{a}» y «{b}» solo se diferencian en intensidad (mismo signo "
                "para cada partido): para el resultado son la misma postura")  # fmt: skip


def buscar(efectos: dict[str, dict[str, int]]) -> list[Defecto]:
    """``efectos``: respuesta -> partido -> valor, con las respuestas en su orden."""
    nulas = [r for r, vs in efectos.items() if not any(vs.values())]
    out = [Defecto("nula", (r,)) for r in nulas]
    resto = [r for r in efectos if r not in nulas]
    for i, a in enumerate(resto):
        for b in resto[i + 1 :]:
            partidos = efectos[a].keys() | efectos[b].keys()
            if all(_signo(efectos[a].get(p, 0)) == _signo(efectos[b].get(p, 0)) for p in partidos):
                out.append(Defecto("intensidad", (a, b)))
    return out
