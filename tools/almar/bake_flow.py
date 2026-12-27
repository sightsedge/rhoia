"""Bake Almar's Flow motion study at 60 Hz using the packaged bind skeleton.

Run with Python, numpy and scipy. The game reads only the generated JS asset.
The game supplies actual foot contacts, aim, ground correction and cloth.
"""

import json
import struct
from base64 import b64encode
from math import cos, radians, sin, sqrt
from pathlib import Path

import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.spatial.transform import Rotation

ROOT = Path(__file__).resolve().parents[2]
b = (ROOT / "assets/characters/Almar.glb").read_bytes()
l = struct.unpack_from("<I", b, 12)[0]
g = json.loads(b[20 : 20 + l])
buf = b[20 + l + 8 :]


def acc(i):
    a = g["accessors"][i]
    bv = g["bufferViews"][a["bufferView"]]
    dt = {5126: "<f4", 5123: "<u2", 5121: "u1", 5125: "<u4"}[a["componentType"]]
    width = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}[a["type"]]
    return np.ndarray(
        (a["count"], width),
        dtype=dt,
        buffer=buf,
        offset=bv.get("byteOffset", 0) + a.get("byteOffset", 0),
        strides=(
            bv.get("byteStride", width * np.dtype(dt).itemsize),
            np.dtype(dt).itemsize,
        ),
    )


skin = g["skins"][0]
js = skin["joints"]
inv = (
    acc(skin["inverseBindMatrices"]).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float)
)
rest = np.linalg.inv(inv)
names = [g["nodes"][j]["name"] for j in js]


def curve(*rows):
    a = np.asarray(rows, float)
    fn = PchipInterpolator(a[:, 0], a[:, 1:], axis=0)
    return lambda t: fn(min(a[-1, 0], max(t, a[0, 0])))


def V(x, y, z):
    return np.array([x, y, z], float)


def norm(v):
    return sqrt(v @ v)


def unit(v):
    return v / max(norm(v), 1.0e-9)


def cross(a, b):
    return V(
        a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]
    )


def frame(a, b):
    u = unit(a)
    w = unit(cross(u, b))
    return np.stack([u, cross(w, u), w], axis=1)


def Rx(a):
    a = radians(a)
    c = cos(a)
    s = sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def Ry(a):
    a = radians(a)
    c = cos(a)
    s = sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def Rz(a):
    a = radians(a)
    c = cos(a)
    s = sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def eul(yaw, pitch, lean):
    return Rz(-lean) @ Rx(pitch) @ Ry(yaw)


def mix(a, b, u):
    return a + (b - a) * u


def sat(x):
    return min(1.0, max(0.0, x))


def sm(a, b, x):
    u = sat((x - a) / (b - a))
    return u * u * (3.0 - 2.0 * u)


def pulse(a, b, c, d, t):
    return sm(a, b, t) * sm(d, c, t)


X, Y, Z = np.eye(3)
P = rest[:, :3, 3]
par = np.zeros(len(P), int)
for i, j in enumerate(js):
    for ch in g["nodes"][j].get("children", []):
        if ch in js:
            par[js.index(ch)] = i
local = P - P[par]
# whole-body rhythm in frames at 60 Hz; world-space turns, offsets from the pelvis.
# Lead the action with the pelvis, carry rotation through the spine and let the free arm trail.
#  frame      pelvis rotation           sternum rotation          gaze rotation
body = curve(
    (-42, 26, 5, 0, 32, 8, 0, 5, 6, -4),
    (-18, 28, 4, 2, 36, 5, 0, 4, 5, -4),
    (0, 26, 5, 0, 32, 9, 2, 2, 8, -4),
    (6, 30, 8, 1, 29, 11, 1, 0, 9, -3),
    (17, 41, 11, 4, 59, 16, 9, 9, 13, 6),
    (22, 38, 10, 4, 66, 18, 10, 13, 12, 7),
    (25, 23, 11, 2, 60, 18, 8, 10, 11, 3),
    (29, -19, 14, -4, 15, 23, 1, 0, 8, -5),
    (33, -43, 20, -1, -55, 34, -3, -9, 9, -9),
    (36, -46, 22, 0, -71, 43, -4, -12, 11, -9),
    (41, -45, 20, -1, -68, 40, -5, -10, 7, -7),
    (46, -39, 16, -1, -60, 29, -2, -5, 5, -3),
    (54, -20, 7, 1, -31, 13, 7, 0, 0, 3),
    (61, 6, 1, 2, 14, -5, 9, 4, -3, 8),
    (68, 18, 6, 4, 55, -10, 3, 10, 1, 6),
    (72, 20, 7, 0, 59, -6, -3, 10, 6, 0),
    (76, 11, 10, -7, 41, 5, -11, 2, 9, -8),
    (81, -15, 14, -10, -19, 20, -16, -8, 12, -14),
    (86, -30, 21, -8, -79, 29, -14, -25, 17, -11),
    (91, -34, 24, -7, -101, 32, -9, -37, 18, -4),
    (96, -29, 22, -5, -96, 30, -4, -30, 14, 4),
    (101, -15, 17, -1, -74, 21, 4, -14, 6, 7),
    (108, 12, 4, 6, -19, 1, 11, 3, 1, 8),
    (116, 38, -4, 2, 51, -17, 5, 12, -3, -6),
    (122, 40, 0, -1, 69, -21, -5, 15, 0, -13),
    (125, 22, 4, -4, 59, -17, -7, 9, 3, -13),
    (128, -5, 13, -5, 18, 0, -13, -1, 9, -10),
    (132, -36, 21, -3, -44, 31, -12, -9, 13, -6),
    (136, -45, 29, 3, -74, 51, 0, -16, 21, 2),
    (141, -46, 28, 6, -81, 52, 7, -17, 19, 8),
    (146, -44, 24, 4, -73, 46, 6, -15, 14, 5),
    (156, -37, 13, 0, -48, 26, 1, -6, 6, 1),
    (168, -21, 6, -1, -22, 10, -6, 1, 3, -3),
    (184, -12, 5, 0, -16, 7, -4, 0, 6, 0),
    (206, -15, 5, 1, -19, 9, -3, -2, 7, 1),
)
# wrist goals defined against pelvis, elbow directions and grip pronation
left = curve(
    (-42, 0.32, -0.03, 0.18, 1, -1, -0.8, 14, 0.20),
    (-18, 0.33, -0.02, 0.16, 1, -1, -1, 15, 0.25),
    (0, 0.32, -0.04, 0.20, 1, -1, -1, 15, 0.20),
    (7, 0.37, 0.04, 0.27, 1, -1, -1, 22, 0.28),
    (17, 0.35, 0.27, -0.26, 1, -0.4, -1, 55, 0.82),
    (22, 0.29, 0.23, -0.38, 1, -0.2, -1, 80, 0.98),
    (26, 0.32, 0.22, -0.32, 1, -0.3, -1, 75, 1.0),
    (29, 0.37, 0.24, 0.01, 1, -0.6, -1, 60, 1.0),
    (32, 0.25, 0.25, 0.58, 1, -1, -1, 42, 0.95),
    (34, 0.06, 0.27, 0.88, 1, -1, -0.8, 18, 0.95),
    (37, 0.015, 0.28, 0.91, 1, -1, -0.5, 12, 0.9),
    (43, 0.035, 0.26, 0.84, 1, -1, -0.5, 12, 0.8),
    (49, 0.13, 0.22, 0.70, 1, -1, -0.4, 22, 0.33),
    (55, 0.32, 0.29, 0.43, 1, -1, -0.9, 36, 0.12),
    (62, 0.43, 0.56, 0.11, 1, -1, -1, 64, 0.58),
    (68, 0.32, 0.70, -0.14, 1, -0.3, -0.6, 87, 0.95),
    (72, 0.32, 0.65, -0.19, 1, -0.2, -1, 84, 1.0),
    (76, 0.51, 0.49, -0.07, 1, -0.35, -1, 61, 1.0),
    (79, 0.57, 0.41, 0.31, 1, -0.3, -1, 46, 1.0),
    (82, 0.10, 0.32, 0.75, 1, -0.7, -0.6, 24, 0.98),
    (85, -0.47, 0.19, 0.63, 0.8, -1, 0.3, -13, 0.95),
    (89, -0.76, 0.08, 0.24, 0.3, -1, 0.9, -40, 0.9),
    (93, -0.69, -0.02, 0.12, 0.4, -1, 0.9, -53, 0.65),
    (98, -0.48, -0.03, 0.13, 1, -1, 1, -48, 0.25),
    (103, -0.15, 0.09, 0.30, 1, -1, 1, -15, 0.10),
    (108, 0.22, 0.34, 0.38, 1, -1, -0.3, 22, 0.17),
    (115, 0.51, 0.53, 0.04, 1, -1, -0.9, 48, 0.15),
    (121, 0.42, 0.64, -0.32, 1, -0.6, -0.8, 75, 0.08),
    (125, 0.41, 0.65, -0.38, 1, -0.6, -1, 67, 0.32),
    (128, 0.37, 0.73, -0.18, 1, -0.5, -1, 44, 0.58),
    (130, 0.30, 0.67, 0.26, 1, -0.4, -1, 35, 0.42),
    (132, 0.13, 0.48, 0.73, 1, -0.6, -0.6, 22, 0),
    (134, -0.01, 0.23, 0.94, 0.8, -1, 0.15, 4, 0),
    (137, -0.19, -0.03, 0.89, 0.3, -1, 0.85, -6, 0),
    (141, -0.25, -0.13, 0.74, 0.4, -1, 1, -13, 0.04),
    (146, -0.22, -0.14, 0.63, 0.5, -1, 1, -10, 0.16),
    (156, 0.03, -0.12, 0.48, 1, -1, 0.4, 4, 0.31),
    (168, 0.23, 0.16, 0.43, 1, -1, -0.7, 25, 0.34),
    (182, 0.23, 0.18, 0.46, 1, -1, -1, 32, 0.23),
    (206, 0.22, 0.13, 0.44, 1, -1, -1, 31, 0.27),
)
right = curve(
    (-42, -0.19, 0.25, 0.49, -1, -1, -1, -14, 0.24),
    (-18, -0.17, 0.26, 0.45, -1, -1, -1, -19, 0.31),
    (0, -0.19, 0.25, 0.48, -1, -1, -1, -14, 0.21),
    (9, -0.24, 0.34, 0.43, -1, -1, -1, -22, 0.05),
    (20, -0.13, 0.36, 0.71, -1, -1, -1, -8, 0.03),
    (25, -0.10, 0.37, 0.69, -1, -1, -1, -13, 0.05),
    (29, -0.24, 0.26, 0.52, -1, -1, -1, -21, 0.33),
    (33, -0.36, 0.14, 0.00, -1, -1, -1, -28, 0.58),
    (37, -0.35, 0.17, -0.39, -1, -0.5, -1, -24, 0.33),
    (42, -0.27, 0.22, -0.44, -1, -0.3, -1, -9, 0.09),
    (49, -0.38, 0.13, -0.24, -1, -0.5, -1, -12, 0.18),
    (55, -0.43, 0.14, 0.12, -1, -1, -1, -32, 0.33),
    (61, -0.33, 0.30, 0.37, -1, -1, -1, -46, 0.21),
    (69, -0.08, 0.36, 0.59, -1, -1, -1, -19, 0.01),
    (74, -0.12, 0.32, 0.65, -1, -1, -1, -12, 0.07),
    (78, -0.28, 0.21, 0.39, -1, -1, -1, -16, 0.32),
    (83, -0.33, 0.12, -0.08, -1, -1, -1, -34, 0.76),
    (89, 0.07, 0.31, -0.41, -0.2, -1, -1, -29, 0.46),
    (94, 0.27, 0.42, -0.35, 1, -1, -1, -6, 0.16),
    (101, 0.14, 0.35, -0.22, 0.1, -1, -1, -14, 0.25),
    (107, -0.27, 0.19, 0.09, -1, -1, -1, -34, 0.44),
    (113, -0.23, 0.28, 0.44, -1, -1, -1, -38, 0.27),
    (121, -0.07, 0.41, 0.53, -1, -1, -1, -27, 0.04),
    (126, -0.08, 0.41, 0.58, -1, -1, -1, -22, 0.07),
    (130, -0.28, 0.19, 0.28, -1, -1, -1, -23, 0.37),
    (134, -0.31, 0.14, -0.19, -1, -1, -1, -26, 0.67),
    (139, -0.08, 0.40, -0.43, -1, -0.2, -1, -12, 0.20),
    (143, 0.05, 0.43, -0.39, -1, -0.3, -1, 0, 0.12),
    (149, -0.01, 0.30, -0.32, -1, -1, -1, -8, 0.28),
    (157, -0.32, 0.08, -0.09, -1, -1, -1, -18, 0.42),
    (170, -0.28, 0.10, 0.21, -1, -1, -1, -23, 0.37),
    (182, -0.26, 0.05, 0.23, -1, -1, -1, -17, 0.26),
    (206, -0.25, 0.07, 0.20, -1, -1, -1, -16, 0.31),
)
# centre of gravity, lateral, height and depth
gait = curve(
    (-42, 0.03, 0.898, 0.00),
    (-18, 0.04, 0.914, -0.03),
    (0, 0.03, 0.887, 0),
    (6, 0.03, 0.85, -0.02),
    (17, 0.108, 0.756, -0.13),
    (22, 0.09, 0.698, -0.105),
    (24, 0.071, 0.725, -0.08),
    (28, -0.055, 0.765, 0.19),
    (32, -0.026, 0.736, 0.59),
    (36, 0.068, 0.63, 0.901),
    (40, 0.079, 0.641, 0.899),
    (47, 0.045, 0.721, 0.783),
    (57, 0.074, 0.840, 0.76),
    (64, 0.092, 0.872, 0.78),
    (70, 0.116, 0.828, 0.83),
    (76, 0.115, 0.798, 1.035),
    (81, 0.005, 0.752, 1.276),
    (87, -0.109, 0.675, 1.40),
    (93, -0.126, 0.644, 1.417),
    (99, -0.101, 0.698, 1.395),
    (107, -0.062, 0.825, 1.33),
    (116, -0.052, 0.911, 1.275),
    (123, -0.061, 0.870, 1.312),
    (127, -0.13, 0.864, 1.51),
    (131, -0.057, 0.77, 1.789),
    (136, 0.077, 0.642, 2.018),
    (140, 0.111, 0.571, 2.095),
    (146, 0.107, 0.616, 2.106),
    (156, 0.074, 0.761, 2.106),
    (168, 0.003, 0.891, 2.146),
    (184, 0, 0.915, 2.128),
    (206, -0.01, 0.901, 2.133),
)
# forefoot plants and toe-off, yaw and heel roll
feetL = curve(
    (-50, 0.203, -0.29, 0, 24, 0),
    (15, 0.203, -0.29, 0, 24, 0),
    (24, 0.203, -0.29, 0, 24, 12),
    (27, 0.18, -0.06, 0.103, 17, 22),
    (30, 0.16, 0.615, 0.157, 9, 1),
    (33, 0.155, 1.137, 0.063, -3, -14),
    (34.7, 0.165, 1.197, 0, -3, 0),
    (57, 0.165, 1.197, 0, -3, 0),
    (70, 0.165, 1.197, 0, 13, 0),
    (78, 0.165, 1.197, 0, 13, 4),
    (86, 0.165, 1.197, 0, 0, 13),
    (99, 0.165, 1.197, 0, 0, 9),
    (113, 0.165, 1.197, 0, 16, 0),
    (124, 0.165, 1.197, 0, 16, 12),
    (128, 0.211, 1.528, 0.17, 14, 17),
    (132, 0.19, 2.297, 0.086, 0, -12),
    (134, 0.162, 2.403, 0, -5, 0),
    (151, 0.162, 2.403, 0, -5, 0),
    (175, 0.162, 2.403, 0, 3, 0),
)
feetR = curve(
    (-50, -0.176, 0.081, 0, -6, 0),
    (24, -0.176, 0.081, 0, -6, 0),
    (31, -0.176, 0.081, 0, -6, 6),
    (35, -0.176, 0.081, 0, -6, 18),
    (39, -0.166, 0.195, 0.042, -9, 23),
    (43, -0.17, 0.365, 0, -13, 13),
    (59, -0.17, 0.365, 0, -13, 8),
    (70, -0.17, 0.365, 0, -13, 20),
    (74, -0.245, 0.598, 0.113, -14, 23),
    (78, -0.296, 1.134, 0.176, -32, 2),
    (81, -0.28, 1.532, 0.087, -26, -11),
    (83.5, -0.245, 1.592, 0, -19, 0),
    (98, -0.245, 1.592, 0, -19, 0),
    (115, -0.245, 1.592, 0, 0, 0),
    (125, -0.245, 1.592, 0, 0, 0),
    (136, -0.245, 1.592, 0, -11, 12),
    (150, -0.245, 1.592, 0, -15, 15),
    (156, -0.235, 1.715, 0.066, -23, 21),
    (163, -0.199, 1.898, 0, -22, 0),
)
plant = curve(
    (-45, 0),
    (5, 0),
    (22, -0.175),
    (27, -0.108),
    (34, 0.175),
    (39, 0.19),
    (51, 0.138),
    (68, -0.065),
    (73, -0.08),
    (82, 0.098),
    (92, 0.14),
    (107, 0.016),
    (121, -0.141),
    (126, -0.087),
    (137, 0.175),
    (145, 0.172),
    (165, 0.021),
    (192, 0),
)


def toes(x, z, y, yaw, lift):
    v = Ry(yaw)
    r = v @ Rx(lift)
    heel = V(0, -0.133, 0.117 if lift > 0 else -0.052)
    return V(x, y + 0.135, z) + v @ heel - r @ heel, r


def keys(t, loop=0):
    b, l, r = body(t), left(t), right(t)
    root = gait(t)
    root[2] = plant(t)[0]
    root[1] += 0.046
    fl = np.array(
        [
            0.29,
            0.23,
            0,
            13.0
            - 11 * pulse(20, 35, 44, 59, t)
            - 16 * pulse(72, 88, 97, 110, t)
            - 14 * pulse(121, 136, 150, 176, t),
            9 * pulse(11, 21, 25, 31, t) + 14 * pulse(103, 121, 126, 134, t),
        ]
    )
    fr = np.array(
        [
            -0.29,
            -0.225,
            0,
            -25 + 16 * pulse(1, 16, 24, 39, t) + 12 * pulse(101, 116, 123, 140, t),
            18 * pulse(25, 34, 48, 64, t) + 23 * pulse(126, 136, 145, 166, t),
        ]
    )
    if loop > 0 and t <= 21:
        prev = keys(146)
        # carry through the low finish into the coming draw, pelvis turning first
        for a, h, k in zip([b, l, r, root, fl, fr], prev, [19, 18, 17, 19, 20, 20]):
            a[:] = mix(h, a, sm(0, k, t))
    return b, l, r, root, fl, fr


# Articulated rig from bind geometry. Solve each arm from its wrist goal and elbow plane.
def limb(i, start, goal, pole):
    a, b = local[i + 1], local[i + 2]
    d = goal - start
    ll = norm(d)
    u = unit(d)
    side = unit(pole - u * (u @ pole))
    limit = norm(a) + norm(b) - 0.0028
    reach = max(0.065, min(ll, limit))
    reach -= max(0.0, 0.048 - abs(ll - limit)) ** 2 / 0.192
    k = (a @ a - b @ b + reach * reach) / (2 * reach)
    mid = start + u * k + sqrt(max(0.0, a @ a - k * k)) * side
    end = start + u * reach
    axis = -Z
    return (
        frame(mid - start, side) @ frame(a, axis).T,
        frame(end - mid, side) @ frame(b, axis).T,
        mid,
        end,
    )


def curl(D, i, s, fist):
    for j in range(i + 3, i + 18):
        idx = (j - i - 3) // 3
        part = (j - i - 3) % 3
        if idx < 4:
            bend = ([58, 70, 51][part] + idx * 3) * fist
            D[j] = (
                D[par[j]]
                @ Rz(-s * bend)
                @ Ry(-s * ((1.45 - idx) * 8 * (1 - fist) if part == 0 else 0))
            )
        else:
            D[j] = D[par[j]] @ Rz(-s * (14 + 18 * fist)) @ Ry(s * 16 * fist)


def rig(t, loop, pose):
    b, l, r, root, fl, fr = pose
    world = np.empty((len(P), 3))
    D = np.tile(np.eye(3), (len(P), 1, 1))
    feet = toes(*fl), toes(*fr)
    D[0] = eul(*b[:3])
    for (p, _), i in zip(feet, (63, 73)):
        hip = D[0] @ local[i]
        diff = root + hip - p
        maxy = sqrt(max(0.08, 0.817**2 - diff[0] ** 2 - diff[2] ** 2)) + p[1] - hip[1]
        dh = maxy - root[1]
        if dh < 0.034:
            root[1] += min(0, dh) - max(0, 0.034 - abs(dh)) ** 2 / 0.136
    world[0] = root

    def place(i):
        world[i] = world[par[i]] + D[par[i]] @ local[i]

    for i, v in enumerate([0, 0.34, 0.71, 1]):
        if i:
            place(i)
            D[i] = eul(*mix(b[:3], b[3:6], v))
    for i, v in ((4, 0.63), (5, 1)):
        place(i)
        D[i] = eul(*mix(b[3:6], b[6:9], v))
    for i, q, s in ((18, l, 1), (37, r, -1)):
        place(i - 1)
        goal = root + q[:3]
        if s < 0:
            if loop and t < 18:
                goal += D[3] @ V(-0.11, -0.165, 0.205) * pulse(0, 7, 11, 18, t)
            k = pulse(88, 101, 104, 112, t)
            goal += D[3] @ V(-0.105, -0.104, 0.243) * k
        if s < 0:
            prime = pulse(0, 17, 23, 31, t)
            goal = mix(
                goal, world[i - 1] + D[3] @ V(-0.167, 0.145, 0.285), prime * 0.83
            )
            retrieve = pulse(51, 63, 69, 81, t)
            goal = mix(
                goal, world[i - 1] + D[3] @ V(0.076, -0.127, 0.265), retrieve * 0.98
            )
            # brake the cross-cut and catch the trio at the sternum
            goal = mix(
                goal,
                world[i - 1] + D[3] @ V(-0.21, -0.086, 0.225),
                pulse(100, 108, 111, 121, t) * 0.76,
            )
            goal += V(0.09, 0.05, -0.021) * pulse(109, 118, 124, 130, t)
        else:
            goal += V(0.012, 0.003, 0.112) * pulse(9, 19, 23, 29, t)
            goal += V(0.045, -0.015, 0.012) * pulse(57, 66, 71, 77, t)
        delta = goal - world[i - 1]
        base = D[3] @ local[i]
        k = 0.12 + 0.38 * sm(0.42, 0.69, norm(delta))
        shoulder = unit(mix(unit(base), unit(delta), k)) * norm(base)
        D[i - 1] = frame(shoulder, D[3] @ Z) @ frame(local[i], Z).T
        place(i)
        D[i], D[i + 1], world[i + 1], world[i + 2] = limb(
            i, world[i], goal, D[3] @ V(s * 0.85, -1.17, -1.85) + 0.22 * q[3:6]
        )
        twist = q[6]
        bend = -s * 6
        if s < 0:
            twist -= 49 * pulse(0, 16, 24, 32, t) + 26 * pulse(52, 62, 70, 81, t)
            bend -= 24 * pulse(0, 16, 24, 31, t)
        else:
            bend += 14 * pulse(23, 33, 41, 50, t) + 25 * pulse(126, 132, 137, 147, t)
            if loop:
                bend += 25 * pulse(126, 132, 137, 147, t + 146)
            twist -= 24 * pulse(105, 116, 124, 134, t)
        D[i + 2] = D[i + 1] @ Rx(twist) @ Rz(bend) @ Ry(s * 4)
        fist = q[7]
        curl(D, i, s, fist)
    return world[0], D


# Local XYZW channels relative to the actual glTF joint axes.
def rotations(D):
    global_r = D @ rest[:, :3, :3]
    parent = global_r[par].copy()
    parent[0] = np.eye(3)
    return Rotation.from_matrix(parent.transpose(0, 2, 1) @ global_r).as_quat()


def bake():
    core = list(range(6)) + list(range(17, 21)) + list(range(36, 40))
    fingers = list(range(21, 36)) + list(range(40, 55))
    boots = [65, 66, 75, 76]
    frames = []
    for loop, length in [(0, 185), (1, 22)]:
        for tick in range(length):
            pose = keys(tick, loop)
            b, l, r, _, fl, fr = pose
            center, D = rig(tick, loop, pose)
            # The moving study's travel belongs to the simulation. Preserve
            # just its loading and weight transfer, independent of wall hits.
            moving_angles = np.r_[feetL(tick)[3:], feetR(tick)[3:]]
            if loop:
                moving_angles = mix(
                    np.r_[feetL(146)[3:], feetR(146)[3:]],
                    moving_angles,
                    sm(0, 20, tick),
                )
            angles = [b[0], fl[3], fl[4], fr[3], fr[4], *moving_angles]
            row = np.r_[
                rotations(D)[core].ravel(), l[7], r[7], center, np.radians(angles) / 2
            ]
            frames.append(row)
    # Finger rotations depend only on grip pressure. Sample a common palette
    # rather than storing thirty redundant quaternion channels on every frame.
    palette = []
    for pressure in np.linspace(0, 1, 17):
        D = np.tile(np.eye(3), (len(P), 1, 1))
        for i, s in ((18, 1), (37, -1)):
            curl(D, i, s, pressure)
        palette.append(rotations(D)[fingers].ravel())

    def packed(values):
        vals = np.asarray(values)
        assert np.isfinite(vals).all() and abs(vals).max() <= 1.00001
        data = b64encode(np.rint(vals * 32767).astype("<i2").tobytes()).decode()
        return "' +\n  '".join(data[n : n + 112] for n in range(0, len(data), 112))

    def labels(indices):
        return json.dumps([names[j].split(":")[-1] for j in indices])

    bind = Rotation.from_matrix(rest[boots, :3, :3]).as_quat().round(8)
    dest = ROOT / "src/flow-track.js"
    dest.write_text(f"""// Generated by tools/almar/bake_flow.py. Signed normalized int16, little endian.
// Frames 0..184 are the performance. Frames 185..206 turn Impale into Pierce.
export const bodyNames = {labels(core)};
export const fingerNames = {labels(fingers)};
export const bootBind = {json.dumps(bind.tolist())};
export const performanceKeys =
  '{packed(frames)}';
export const gripKeys =
  '{packed(palette)}';
""")


if __name__ == "__main__":
    bake()
