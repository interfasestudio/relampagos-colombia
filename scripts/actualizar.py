"""
Relámpagos de Colombia · Interfase Studio
Baja los últimos 60 minutos del sensor GLM (satélite GOES-19, NOAA) y escribe
un solo archivo, ultima-hora.json, con los destellos sobre Colombia y sus fronteras.

Lo corre GitHub cada pocos minutos (ver .github/workflows/datos.yml).
Para probarlo a mano:  python scripts/actualizar.py salida/ultima-hora.json
"""
import json, math, sys, time, urllib.parse, urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path

import netCDF4
import numpy as np

BUCKET = "https://noaa-goes19.s3.amazonaws.com"
LAT0, LAT1, LON0, LON1 = -5.0, 14.0, -82.0, -66.0
MIN_ARCHIVOS = 120           # de 180: con menos, no se reemplaza lo publicado
RAIZ = Path(__file__).resolve().parent.parent


def pedir(url, intentos=4):
    for i in range(intentos):
        try:
            with urllib.request.urlopen(url, timeout=30) as r:
                return r.read()
        except Exception:
            if i == intentos - 1:
                raise
            time.sleep(1.5 * (i + 1))


def listar(hora):
    pre = f"GLM-L2-LCFA/{hora:%Y/%j/%H}/"
    ns, claves, token = {"s": "http://s3.amazonaws.com/doc/2006-03-01/"}, [], None
    while True:
        url = f"{BUCKET}/?list-type=2&prefix={pre}"
        if token:
            url += "&continuation-token=" + urllib.parse.quote(token, safe="")
        x = ET.fromstring(pedir(url))
        claves += [k.text for k in x.findall("s:Contents/s:Key", ns)]
        t = x.find("s:NextContinuationToken", ns)
        if t is None:
            return claves
        token = t.text


def inicio(clave):
    """Hora de inicio según el nombre: ..._sAAAADDDHHMMSSd_..."""
    s = clave.split("_s")[1][:13]
    return datetime.strptime(s, "%Y%j%H%M%S").replace(tzinfo=timezone.utc)


def epoch_ms(var):
    """Milisegundos UTC. Donde NOAA no trae la hora queda None."""
    x = np.ma.atleast_1d(np.ma.asarray(var[:], dtype=float))
    malo = np.ma.getmaskarray(x) | ~np.isfinite(np.ma.filled(x, np.nan))
    f = netCDF4.num2date(np.where(malo, 0.0, np.ma.filled(x, 0.0)), var.units,
                         only_use_cftime_datetimes=False, only_use_python_datetimes=True)
    return [None if m else int(d.replace(tzinfo=timezone.utc).timestamp() * 1000)
            for d, m in zip(np.atleast_1d(f), malo)]


def leer(datos):
    """Un archivo de 20 s -> [(t_ms, lat, lon, dur_ms, [(lat, lon, fJ), ...]), ...]"""
    with netCDF4.Dataset("glm.nc", memory=datos) as nc:
        v = nc.variables
        if v["flash_lat"].shape[0] == 0:
            return []
        num = lambda k: np.ma.filled(np.ma.asarray(v[k][:], dtype=float), np.nan)
        la, lo = num("flash_lat"), num("flash_lon")
        dentro = (la >= LAT0) & (la <= LAT1) & (lo >= LON0) & (lo <= LON1)
        if not dentro.any():
            return []
        ids = np.asarray(v["flash_id"][:]).astype(int)
        a = epoch_ms(v["flash_time_offset_of_first_event"])
        b = epoch_ms(v["flash_time_offset_of_last_event"])
        padre = dict(zip(np.asarray(v["group_id"][:]).astype(int).tolist(),
                         np.asarray(v["group_parent_flash_id"][:]).astype(int).tolist()))
        quiero = {int(i): {} for i in ids[dentro]}
        for y, x, en, g in zip(num("event_lat"), num("event_lon"), num("event_energy"),
                               np.asarray(v["event_parent_group_id"][:]).astype(int).tolist()):
            h = quiero.get(padre.get(g))
            if h is not None and en == en and y == y and x == x:  # NOAA a veces manda puntos sin coordenadas
                c = (round(float(y), 3), round(float(x), 3))
                h[c] = h.get(c, 0.0) + float(en) * 1e15
        # si falta una de las dos horas se usa la otra; si faltan ambas, se salta solo ese destello
        for i in range(len(a)):
            a[i] = b[i] if a[i] is None else a[i]
            b[i] = a[i] if b[i] is None else b[i]
        return [(a[i], float(la[i]), float(lo[i]), max(0, b[i] - a[i]),
                 [(y, x, e) for (y, x), e in quiero[int(ids[i])].items()]) for i in np.where(dentro)[0] if a[i] is not None]


def extension(ev):
    """Distancia mayor entre dos cuadros del mismo destello, en km."""
    if len(ev) < 2:
        return 0
    p = np.array([(y, x * math.cos(math.radians(y))) for y, x, _ in ev])
    d = p[:, None, :] - p[None, :, :]
    return round(float(np.sqrt((d ** 2).sum(-1).max())) * 111)


def cargar_colombia():
    g = json.loads((RAIZ / "web" / "geo.json").read_text(encoding="utf-8"))
    return next(p["r"] for p in g if p["n"] == "Colombia")


def en_colombia(la, lo, anillos):
    c = False
    for r in anillos:
        for (x1, y1), (x2, y2) in zip(r, r[1:] + r[:1]):
            if (y1 > la) != (y2 > la) and lo < (x2 - x1) * (la - y1) / (y2 - y1) + x1:
                c = not c
    return c


def compactar(destellos, t0, archivos, fallos):
    """Formato del visor. f: [t(décimas s), lat*100, lon*100, dur ms, km, inicio, n, enColombia]; e: [lat*100, lon*100, fJ]..."""
    col, f, e = cargar_colombia(), [], []
    for t, la, lo, dur, ev in sorted(destellos, key=lambda d: d[0]):
        dt = round((t - t0) / 100)
        if not 0 <= dt < 36000 or not ev:
            continue
        y, x = round(la * 100), round(lo * 100)
        f.append([dt, y, x, dur, extension(ev), len(e) // 3, len(ev), int(en_colombia(y / 100, x / 100, col))])
        for a, b, en in ev:
            e += [round(a * 100), round(b * 100), min(999, round(en))]
    return {"t0": t0, "fuente": "NOAA GOES-19 GLM L2 LCFA", "archivos": archivos, "fallos": fallos, "n": len(f), "f": f, "e": e}


def main():
    salida = Path(sys.argv[1] if len(sys.argv) > 1 else "salida/ultima-hora.json")
    ahora = datetime.now(timezone.utc)
    claves = {}
    for h in range(3):
        for k in listar(ahora - timedelta(hours=h)):
            claves[k] = inicio(k)
    if not claves:
        sys.exit("NOAA no devolvió archivos.")
    fin = max(claves.values()) + timedelta(seconds=20)
    ini = fin - timedelta(hours=1)
    usar = sorted(k for k, s in claves.items() if ini - timedelta(seconds=1) <= s < fin)
    destellos, fallos = [], 0

    with ThreadPoolExecutor(12) as pool:
        crudos = list(pool.map(bajar, usar))
    for k, d in zip(usar, crudos):          # netCDF4 no es seguro entre hilos: se lee en serie
        try:
            destellos += leer(d) if d else []
            fallos += d is None
        except Exception as x:
            fallos += 1
            print("aviso:", k.split("/")[-1], repr(x))
    if len(usar) - fallos < MIN_ARCHIVOS:
        sys.exit(f"Solo {len(usar) - fallos} archivos buenos: se conserva la versión anterior.")
    r = compactar(destellos, int(ini.timestamp() * 1000), len(usar), fallos)
    salida.parent.mkdir(parents=True, exist_ok=True)
    salida.write_text(json.dumps(r, separators=(",", ":")), encoding="utf-8")
    print(f"{r['n']} destellos, {sum(x[7] for x in r['f'])} en Colombia. Hasta {fin:%Y-%m-%d %H:%M} UTC. Fallos: {fallos}/{len(usar)}")


def bajar(k):
    try:
        return pedir(f"{BUCKET}/{k}")
    except Exception as x:
        print("aviso:", k.split("/")[-1], repr(x))
        return None


if __name__ == "__main__":
    main()
