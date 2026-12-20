#!/usr/bin/env python3
"""
Generate 3D-printable watertight binary STL models of the 38'-0" x 59'-10" House Floor Plan.
Outputs:
  - house_structure.stl (architectural walls, openings, stairs, base slab, boundary)
  - house_furnished.stl (full diorama with furniture & parked car)
Scale: 1:100 in millimeters (1 ft = 3.048 mm -> 115.8 mm x 182.4 mm).
"""

import os
import struct
import numpy as np

FT_TO_MM = 3.048  # 1:100 architectural scale (1 ft = 304.8 mm -> /100 = 3.048 mm)

# House dimensions in feet
PLOT_W = 38.0
PLOT_D = 59.8333
HOUSE_D = 47.8333

BASE_H = 1.0       # Base slab thickness (ft) -> 3.05 mm at 1:100
PATIO_H = 0.85     # Parking slab height (ft)
WALL_H = 10.0      # Top of walls (9 ft above floor)
DOOR_H = 8.0       # Door opening top (7 ft above floor)
WIN_SILL = 3.5     # Window sill (2.5 ft above floor)
WIN_HEAD = 8.0     # Window head (7 ft above floor)
VENT_SILL = 6.0    # Bathroom ventilator sill
VENT_HEAD = 8.0    # Bathroom ventilator head

EXT_T = 0.75       # 9-inch exterior wall
INT_T = 0.50       # 6-inch interior wall


class STLBuilder:
    def __init__(self):
        self.triangles = []

    def add_box(self, x0, y0, z0, x1, y1, z1):
        """Add an axis-aligned watertight box (12 triangles, outward normals)."""
        if x1 <= x0 or y1 <= y0 or z1 <= z0:
            return
        v = [
            (x0, y0, z0),  # 0
            (x1, y0, z0),  # 1
            (x1, y1, z0),  # 2
            (x0, y1, z0),  # 3
            (x0, y0, z1),  # 4
            (x1, y0, z1),  # 5
            (x1, y1, z1),  # 6
            (x0, y1, z1),  # 7
        ]
        # 6 faces, 2 triangles each, CCW outward
        faces = [
            (0, 3, 2), (0, 2, 1),  # bottom (-z)
            (4, 5, 6), (4, 6, 7),  # top (+z)
            (0, 1, 5), (0, 5, 4),  # back (-y)
            (2, 3, 7), (2, 7, 6),  # front (+y)
            (0, 4, 7), (0, 7, 3),  # left (-x)
            (1, 2, 6), (1, 6, 5),  # right (+x)
        ]
        for a, b, c in faces:
            self.triangles.append((v[a], v[b], v[c]))

    def add_wall_x(self, x0, x1, y0, y1, openings=None, z_bot=BASE_H, z_top=WALL_H):
        """
        Horizontal wall running along X from x0 to x1, thickness y0..y1.
        openings: list of (ox0, ox1, oz_bot, oz_top)
        """
        if not openings:
            self.add_box(x0, y0, z_bot, x1, y1, z_top)
            return
        ops = sorted(openings, key=lambda o: o[0])
        cur_x = x0
        for ox0, ox1, oz_bot, oz_top in ops:
            ox0_c = max(cur_x, ox0)
            ox1_c = min(x1, ox1)
            if ox0_c > cur_x:
                self.add_box(cur_x, y0, z_bot, ox0_c, y1, z_top)
            if ox1_c > ox0_c:
                # Sill below opening
                if oz_bot > z_bot:
                    self.add_box(ox0_c, y0, z_bot, ox1_c, y1, oz_bot)
                # Lintel above opening
                if oz_top < z_top:
                    self.add_box(ox0_c, y0, oz_top, ox1_c, y1, z_top)
            cur_x = max(cur_x, ox1_c)
        if cur_x < x1:
            self.add_box(cur_x, y0, z_bot, x1, y1, z_top)

    def add_wall_y(self, x0, x1, y0, y1, openings=None, z_bot=BASE_H, z_top=WALL_H):
        """
        Vertical wall running along Y from y0 to y1, thickness x0..x1.
        openings: list of (oy0, oy1, oz_bot, oz_top)
        """
        if not openings:
            self.add_box(x0, y0, z_bot, x1, y1, z_top)
            return
        ops = sorted(openings, key=lambda o: o[0])
        cur_y = y0
        for oy0, oy1, oz_bot, oz_top in ops:
            oy0_c = max(cur_y, oy0)
            oy1_c = min(y1, oy1)
            if oy0_c > cur_y:
                self.add_box(x0, cur_y, z_bot, x1, oy0_c, z_top)
            if oy1_c > oy0_c:
                if oz_bot > z_bot:
                    self.add_box(x0, oy0_c, z_bot, x1, oy1_c, oz_bot)
                if oz_top < z_top:
                    self.add_box(x0, oy0_c, oz_top, x1, oy1_c, z_top)
            cur_y = max(cur_y, oy1_c)
        if cur_y < y1:
            self.add_box(x0, cur_y, z_bot, x1, y1, z_top)

    def add_window_frame_x(self, x0, x1, y0, y1, z0, z1, frame_t=0.35):
        """Printable window frame with center mullion along X."""
        ym = (y0 + y1) / 2.0
        ft = min(frame_t, (y1 - y0) * 0.6)
        fy0, fy1 = ym - ft / 2.0, ym + ft / 2.0
        # Bottom, top, left, right, center mullion
        self.add_box(x0, fy0, z0, x1, fy1, z0 + 0.25)
        self.add_box(x0, fy0, z1 - 0.25, x1, fy1, z1)
        self.add_box(x0, fy0, z0, x0 + 0.25, fy1, z1)
        self.add_box(x1 - 0.25, fy0, z0, x1, fy1, z1)
        xm = (x0 + x1) / 2.0
        self.add_box(xm - 0.15, fy0, z0, xm + 0.15, fy1, z1)

    def add_window_frame_y(self, x0, x1, y0, y1, z0, z1, frame_t=0.35):
        """Printable window frame with center mullion along Y."""
        xm = (x0 + x1) / 2.0
        ft = min(frame_t, (x1 - x0) * 0.6)
        fx0, fx1 = xm - ft / 2.0, xm + ft / 2.0
        self.add_box(fx0, y0, z0, fx1, y1, z0 + 0.25)
        self.add_box(fx0, y0, z1 - 0.25, fx1, y1, z1)
        self.add_box(fx0, y0, z0, fx1, y0 + 0.25, z1)
        self.add_box(fx0, y1 - 0.25, z0, fx1, y1, z1)
        ym = (y0 + y1) / 2.0
        self.add_box(fx0, ym - 0.15, z0, fx1, ym + 0.15, z1)

    def write_stl(self, filepath, scale=FT_TO_MM):
        """Write binary STL with Y flipped so +Y is north/back in standard 3D slicer view."""
        tris = np.array(self.triangles, dtype=np.float32) * scale
        # Flip Y axis (PLOT_D*scale - y) so plan orientation matches top-down view in slicers
        tris[:, :, 1] = (PLOT_D * scale) - tris[:, :, 1]
        # Flipping Y reverses winding; swap vertex 1 and 2 to restore outward normals
        tris[:, [1, 2], :] = tris[:, [2, 1], :]

        v0 = tris[:, 0, :]
        v1 = tris[:, 1, :]
        v2 = tris[:, 2, :]
        normals = np.cross(v1 - v0, v2 - v0)
        norms = np.linalg.norm(normals, axis=1, keepdims=True)
        norms[norms == 0] = 1.0
        normals = normals / norms

        n_tris = len(tris)
        with open(filepath, "wb") as f:
            header = f"House 38x59-10 3D Model (1:100 mm) - {n_tris} tris".encode("ascii")
            header = header[:80].ljust(80, b"\x00")
            f.write(header)
            f.write(struct.pack("<I", n_tris))
            # Build structured array for fast binary write
            dtype = np.dtype([
                ("normal", np.float32, (3,)),
                ("v0", np.float32, (3,)),
                ("v1", np.float32, (3,)),
                ("v2", np.float32, (3,)),
                ("attr", np.uint16),
            ])
            buf = np.empty(n_tris, dtype=dtype)
            buf["normal"] = normals
            buf["v0"] = v0
            buf["v1"] = v1
            buf["v2"] = v2
            buf["attr"] = 0
            f.write(buf.tobytes())

        mins = tris.reshape(-1, 3).min(axis=0)
        maxs = tris.reshape(-1, 3).max(axis=0)
        dims = maxs - mins
        print(f"Wrote {filepath}: {n_tris} triangles, size = {dims[0]:.1f} x {dims[1]:.1f} x {dims[2]:.1f} mm")


def build_structure(b: STLBuilder):
    # 1. Base slabs
    # Main house slab
    b.add_box(0.0, 0.0, 0.0, PLOT_W, HOUSE_D, BASE_H)
    # Parking / front yard slab
    b.add_box(0.0, HOUSE_D, 0.0, PLOT_W, PLOT_D, PATIO_H)
    # Entrance step
    b.add_box(15.5, HOUSE_D, PATIO_H, 22.5, HOUSE_D + 1.6, BASE_H)

    # 2. Exterior walls
    # Back wall (y = 0 .. 0.75)
    back_ops = [
        (4.5, 9.5, WIN_SILL, WIN_HEAD),     # Bedroom 3 W2
        (15.5, 17.5, VENT_SILL, VENT_HEAD), # Att Toilet 1 V
        (20.5, 22.5, VENT_SILL, VENT_HEAD), # Att Toilet 2 V
        (28.5, 33.5, WIN_SILL, WIN_HEAD),   # Bedroom 4 W2
    ]
    b.add_wall_x(0.0, PLOT_W, 0.0, EXT_T, back_ops)
    for ox0, ox1, oz0, oz1 in back_ops:
        b.add_window_frame_x(ox0, ox1, 0.0, EXT_T, oz0, oz1)

    # Left wall (x = 0 .. 0.75)
    left_ops = [
        (3.75, 8.75, WIN_SILL, WIN_HEAD),   # Bedroom 3 W1
        (14.5, 19.0, WIN_SILL, WIN_HEAD),   # Kitchen 2 W2
        (39.0, 44.0, WIN_SILL, WIN_HEAD),   # Bedroom 1 W1
    ]
    b.add_wall_y(0.0, EXT_T, EXT_T, HOUSE_D - EXT_T, left_ops)
    for oy0, oy1, oz0, oz1 in left_ops:
        b.add_window_frame_y(0.0, EXT_T, oy0, oy1, oz0, oz1)

    # Right wall (x = 37.25 .. 38.0)
    right_ops = [
        (3.75, 8.75, WIN_SILL, WIN_HEAD),   # Bedroom 4 W1
        (14.0, 16.5, VENT_SILL, VENT_HEAD), # Utility V
        (21.5, 25.5, WIN_SILL, WIN_HEAD),   # Kitchen 1 V/Win
        (39.0, 44.0, WIN_SILL, WIN_HEAD),   # Bedroom 2 W1
    ]
    b.add_wall_y(PLOT_W - EXT_T, PLOT_W, EXT_T, HOUSE_D - EXT_T, right_ops)
    for oy0, oy1, oz0, oz1 in right_ops:
        b.add_window_frame_y(PLOT_W - EXT_T, PLOT_W, oy0, oy1, oz0, oz1)

    # Front wall (y = 47.0833 .. 47.8333)
    front_ops = [
        (4.5, 10.0, WIN_SILL, WIN_HEAD),    # Bedroom 1 W1
        (16.5, 21.5, BASE_H, DOOR_H),       # Main Double Door
        (28.0, 33.5, WIN_SILL, WIN_HEAD),   # Bedroom 2 W1
    ]
    b.add_wall_x(0.0, PLOT_W, HOUSE_D - EXT_T, HOUSE_D, front_ops)
    b.add_window_frame_x(4.5, 10.0, HOUSE_D - EXT_T, HOUSE_D, WIN_SILL, WIN_HEAD)
    b.add_window_frame_x(28.0, 33.5, HOUSE_D - EXT_T, HOUSE_D, WIN_SILL, WIN_HEAD)

    # 3. Back Row Interior Walls (Bed 3, Att Toilets, Bed 4)
    b.add_wall_y(13.75, 14.25, EXT_T, 8.33)    # Bed 3 / Att Toilet 1 (open vestibule y=8.33..11.75)
    b.add_wall_y(18.75, 19.25, EXT_T, 11.75)   # Center divider between Att Toilets
    b.add_wall_y(23.75, 24.25, EXT_T, 8.33)    # Att Toilet 2 / Bed 4 (open vestibule y=8.33..11.75)

    # Attached Toilets bottom wall (y = 7.83 .. 8.33)
    b.add_wall_x(14.25, 18.75, 7.83, 8.33, [(14.75, 17.25, BASE_H, DOOR_H)])
    b.add_wall_x(19.25, 23.75, 7.83, 8.33, [(20.75, 23.25, BASE_H, DOOR_H)])

    # Back Row bottom wall (y = 11.75 .. 12.25)
    b.add_wall_x(EXT_T, PLOT_W - EXT_T, 11.75, 12.25, [
        (11.25, 13.75, BASE_H, DOOR_H),  # Bedroom 3 D2
        (21.0, 23.5, BASE_H, DOOR_H),    # Bedroom 4 D1 (in vestibule)
    ])
    # Wardrobe alcove nib wall in center hall (left half only, y = 12.25 .. 14.0)
    b.add_wall_y(14.25, 14.75, 12.25, 14.0)

    # 4. Left Wing: Kitchen 2 (6'-6" x 9'-0" at top) & Puja Room (4'-6" x 5'-0" at bottom)
    # Kitchen 2 (x = 0.75..7.25, y = 12.25..21.25)
    b.add_wall_y(7.25, 7.75, 12.25, 21.75, [(18.2, 20.7, BASE_H, DOOR_H)])
    b.add_wall_x(EXT_T, 7.25, 21.25, 21.75)

    # Puja Room (x = 0.75..5.25, y = 30.58..35.58) — shares bottom wall with Bed 1
    b.add_wall_x(EXT_T, 5.25, 30.08, 30.58)
    b.add_wall_y(5.25, 5.75, 30.08, 35.58, [(31.0, 34.8, BASE_H, DOOR_H + 0.5)])

    # 4b. Fireplace, Hearth & Vertical Chimney Breast (between Kitchen 2 & Puja Room, y=23.5..28.5)
    b.add_box(0.75, 23.2, BASE_H, 3.75, 28.8, BASE_H + 0.35)                # Raised hearth
    b.add_box(0.75, 23.5, BASE_H + 0.35, 2.75, 24.6, BASE_H + 3.5)         # Left pier
    b.add_box(0.75, 27.4, BASE_H + 0.35, 2.75, 28.5, BASE_H + 3.5)         # Right pier
    b.add_box(0.75, 24.6, BASE_H + 0.35, 1.25, 27.4, BASE_H + 3.5)         # Firebrick back
    b.add_box(0.75, 23.3, BASE_H + 3.5, 3.0, 28.7, BASE_H + 3.9)           # Mantel shelf
    b.add_box(0.75, 24.25, BASE_H + 3.9, 2.45, 27.75, WALL_H)              # Chimney chase to roof

    # 5. Right Wing: Common Toilet (4'-6" x 6'-6"), Utility (6'-0" x 6'-0"), Kitchen 1 (11'-0" x 9'-0")
    # Common Toilet (x = 26.25..30.75, y = 12.25..18.75)
    b.add_wall_y(25.75, 26.25, 12.25, 19.25, [(12.6, 15.1, BASE_H, DOOR_H)])
    b.add_wall_y(30.75, 31.25, 12.25, 18.75)
    b.add_wall_x(26.25, 31.25, 18.75, 19.25)

    # Utility bottom wall (y = 18.25..18.75, x = 31.25..37.25)
    b.add_wall_x(31.25, PLOT_W - EXT_T, 18.25, 18.75, [(31.75, 34.25, BASE_H, DOOR_H)])

    # Kitchen 1 (x = 26.25..37.25, y = 19.25..28.25)
    b.add_wall_y(25.75, 26.25, 19.25, 28.75, [(22.5, 27.5, BASE_H, DOOR_H + 0.5)])
    b.add_wall_x(26.25, PLOT_W - EXT_T, 28.25, 28.75)

    # 6. Front Row: Bedroom 1, Staircase, Entrance Foyer, Bedroom 2
    # Bedroom 1 (13'-0" x 11'-0")
    b.add_wall_x(EXT_T, 13.75, 35.58, 36.08, [(11.0, 13.6, BASE_H, DOOR_H)])
    b.add_wall_y(13.75, 14.25, 30.08, HOUSE_D - EXT_T)  # Staircase + Bed 1/Foyer divider

    # Staircase bottom wall (between stairs & entrance foyer)
    b.add_wall_x(14.25, 20.25, 40.58, 41.08)
    # Staircase steps (solid underneath for clean 3D printing!)
    # Flight 1 (going up towards back, x = 17.25..20.25, y = 40.58 -> 33.58)
    n_steps = 8
    for i in range(n_steps):
        sy1 = 40.58 - i * (7.0 / n_steps)
        sy0 = sy1 - (7.0 / n_steps)
        sz1 = BASE_H + (i + 1) * (4.5 / n_steps)
        b.add_box(17.25, sy0, BASE_H, 20.25, sy1, sz1)
    # Mid landing (y = 30.08..33.58, x = 14.25..20.25)
    b.add_box(14.25, 30.08, BASE_H, 20.25, 33.58, BASE_H + 4.5)
    # Flight 2 (coming down/up towards front on left side, x = 14.25..17.25, y = 33.58 -> 40.58)
    for i in range(n_steps):
        sy0 = 33.58 + i * (7.0 / n_steps)
        sy1 = sy0 + (7.0 / n_steps)
        sz1 = BASE_H + 4.5 + (i + 1) * (4.5 / n_steps)
        b.add_box(14.25, sy0, BASE_H, 17.25, sy1, sz1)

    # Bedroom 2 + Study Nook (D1 door is horizontal at y=35.58..36.08, x=24.25..26.75)
    b.add_wall_y(23.75, 24.25, 35.58, HOUSE_D - EXT_T)  # Solid left wall of Bed 2
    b.add_wall_y(26.75, 27.25, 28.75, 36.08)            # Study Nook left wall
    b.add_wall_x(24.25, 26.75, 35.58, 36.08, [(24.25, 26.75, BASE_H, DOOR_H)])  # Horizontal D1 doorway

    # 7. Front Parking Boundary Walls & Planters
    WALL_LOW_H = PATIO_H + 2.2
    b.add_box(0.0, HOUSE_D, PATIO_H, 0.6, PLOT_D, WALL_LOW_H)           # Left wall
    b.add_box(PLOT_W - 0.6, HOUSE_D, PATIO_H, PLOT_W, PLOT_D, WALL_LOW_H) # Right wall
    b.add_box(0.0, PLOT_D - 0.6, PATIO_H, 13.5, PLOT_D, WALL_LOW_H)    # Front-left wall
    b.add_box(24.0, PLOT_D - 0.6, PATIO_H, PLOT_W, PLOT_D, WALL_LOW_H) # Front-right wall
    # Left planter curb
    b.add_box(0.6, HOUSE_D, PATIO_H, 2.2, PLOT_D - 0.6, PATIO_H + 0.8)


def build_roof(b: STLBuilder):
    """
    Removable architectural roof slab with eave overhang, underside alignment rim,
    stairwell opening, and rooftop stair room (mumty) with terrace door.
    """
    eave = 0.6
    slab_t = 0.9
    lip_h = 0.55
    lip_t = 0.45
    clearance = 0.15  # ~0.46 mm print clearance inside exterior walls

    # Stairwell opening bounds (matches STAIRCASE 6'-0" x 11'-0")
    sx0, sy0, sx1, sy1 = 14.25, 30.08, 20.25, 41.08
    z_top = lip_h + slab_t

    # Main roof slab split around the stairwell opening (with eave overhang)
    b.add_box(-eave, -eave, lip_h, PLOT_W + eave, sy0, z_top)               # Back section
    b.add_box(-eave, sy1, lip_h, PLOT_W + eave, HOUSE_D + eave, z_top)      # Front section
    b.add_box(-eave, sy0, lip_h, sx0, sy1, z_top)                           # Left of stairwell
    b.add_box(sx1, sy0, lip_h, PLOT_W + eave, sy1, z_top)                   # Right of stairwell

    # Chimney stack rising above roof slab (x=0.75..2.45, y=24.25..27.75)
    b.add_box(0.75, 24.25, z_top, 2.45, 27.75, z_top + 3.5)
    b.add_box(0.55, 24.05, z_top + 3.5, 2.65, 27.95, z_top + 3.85)         # Chimney cap

    # 4 corner L-shaped alignment lugs on underside (avoids all interior T-junction walls,
    # and allows stacking a future 2nd floor with the exact same corner lugs)
    ix0 = EXT_T + clearance
    iy0 = EXT_T + clearance
    ix1 = PLOT_W - EXT_T - clearance
    iy1 = HOUSE_D - EXT_T - clearance
    lug_len = 2.5
    # Back-left corner
    b.add_box(ix0, iy0, 0.0, ix0 + lug_len, iy0 + lip_t, lip_h)
    b.add_box(ix0, iy0 + lip_t, 0.0, ix0 + lip_t, iy0 + lug_len, lip_h)
    # Back-right corner
    b.add_box(ix1 - lug_len, iy0, 0.0, ix1, iy0 + lip_t, lip_h)
    b.add_box(ix1 - lip_t, iy0 + lip_t, 0.0, ix1, iy0 + lug_len, lip_h)
    # Front-left corner
    b.add_box(ix0, iy1 - lip_t, 0.0, ix0 + lug_len, iy1, lip_h)
    b.add_box(ix0, iy1 - lug_len, 0.0, ix0 + lip_t, iy1 - lip_t, lip_h)
    # Front-right corner
    b.add_box(ix1 - lug_len, iy1 - lip_t, 0.0, ix1, iy1, lip_h)
    b.add_box(ix1 - lip_t, iy1 - lug_len, 0.0, ix1, iy1 - lip_t, lip_h)


def build_stair_house(b: STLBuilder):
    """
    Separate, reusable Stair House (Mumty) module.
    Snaps onto the 6'-0" x 11'-0" stairwell opening on Floor 1's roof today,
    and lifts off to snap onto Floor 2's roof when you construct the Second Floor.
    """
    sx0, sy0, sx1, sy1 = 14.25, 30.08, 20.25, 41.08
    lip_h = 0.50
    lip_t = 0.35
    clr = 0.15  # ~0.46 mm print clearance inside stairwell opening

    mx0, my0, mx1, my1 = sx0 - 0.5, sy0 - 0.5, sx1 + 0.5, sy1 + 0.5
    mumty_h = lip_h + 7.5
    mumty_door_h = lip_h + 6.5

    # Underside 4-corner alignment lugs (fit inside stairwell opening 14.25..20.25 x 30.08..41.08)
    ux0, uy0, ux1, uy1 = sx0 + clr, sy0 + clr, sx1 - clr, sy1 - clr
    lug = 1.4
    b.add_box(ux0, uy0, 0.0, ux0 + lug, uy0 + lip_t, lip_h)
    b.add_box(ux0, uy0 + lip_t, 0.0, ux0 + lip_t, uy0 + lug, lip_h)
    b.add_box(ux1 - lug, uy0, 0.0, ux1, uy0 + lip_t, lip_h)
    b.add_box(ux1 - lip_t, uy0 + lip_t, 0.0, ux1, uy0 + lug, lip_h)
    b.add_box(ux0, uy1 - lip_t, 0.0, ux0 + lug, uy1, lip_h)
    b.add_box(ux0, uy1 - lug, 0.0, ux0 + lip_t, uy1 - lip_t, lip_h)
    b.add_box(ux1 - lug, uy1 - lip_t, 0.0, ux1, uy1, lip_h)
    b.add_box(ux1 - lip_t, uy1 - lug, 0.0, ux1, uy1 - lip_t, lip_h)

    # Mumty walls + front terrace door
    b.add_wall_x(mx0, mx1, my0, my0 + 0.5, z_bot=lip_h, z_top=mumty_h)
    b.add_wall_y(mx0, mx0 + 0.5, my0 + 0.5, my1 - 0.5, z_bot=lip_h, z_top=mumty_h)
    b.add_wall_y(mx1 - 0.5, mx1, my0 + 0.5, my1 - 0.5, z_bot=lip_h, z_top=mumty_h)
    b.add_wall_x(mx0, mx1, my1 - 0.5, my1, [(14.5, 17.5, lip_h, mumty_door_h)], z_bot=lip_h, z_top=mumty_h)
    # Mumty roof cap
    b.add_box(mx0 - 0.4, my0 - 0.4, mumty_h, mx1 + 0.4, my1 + 0.4, mumty_h + 0.6)


def build_floor2(b: STLBuilder):
    """
    Stackable Second Floor module (sits on Ground Floor walls, accepts house_roof.stl on top).
    Includes underside 4-corner alignment lugs, stairwell opening, upper bedrooms, lounge,
    staircase continuing to roof, and recessed front balcony over the entrance foyer.
    """
    slab_t = 0.9
    lip_h = 0.55
    lip_t = 0.45
    clearance = 0.15
    f2_wall_h = slab_t + 9.0  # 9.9 ft total module height above ground floor walls
    f2_door_h = slab_t + 7.0
    f2_win_sill = slab_t + 2.5
    f2_win_head = slab_t + 7.0
    f2_vent_sill = slab_t + 5.0
    f2_vent_head = slab_t + 7.0

    sx0, sy0, sx1, sy1 = 14.25, 30.08, 20.25, 41.08

    # Floor 2 slab split around stairwell opening (flush 38'-0" x 47'-10" footprint, zero overhang)
    b.add_box(0.0, 0.0, 0.0, PLOT_W, sy0, slab_t)
    b.add_box(0.0, sy1, 0.0, PLOT_W, HOUSE_D, slab_t)
    b.add_box(0.0, sy0, 0.0, sx0, sy1, slab_t)
    b.add_box(sx1, sy0, 0.0, PLOT_W, sy1, slab_t)

    # 4 corner L-shaped alignment lugs on underside (-lip_h .. 0.0)
    ix0, iy0 = EXT_T + clearance, EXT_T + clearance
    ix1, iy1 = PLOT_W - EXT_T - clearance, HOUSE_D - EXT_T - clearance
    lug_len = 2.5
    b.add_box(ix0, iy0, -lip_h, ix0 + lug_len, iy0 + lip_t, 0.0)
    b.add_box(ix0, iy0 + lip_t, -lip_h, ix0 + lip_t, iy0 + lug_len, 0.0)
    b.add_box(ix1 - lug_len, iy0, -lip_h, ix1, iy0 + lip_t, 0.0)
    b.add_box(ix1 - lip_t, iy0 + lip_t, -lip_h, ix1, iy0 + lug_len, 0.0)
    b.add_box(ix0, iy1 - lip_t, -lip_h, ix0 + lug_len, iy1, 0.0)
    b.add_box(ix0, iy1 - lug_len, -lip_h, ix0 + lip_t, iy1 - lip_t, 0.0)
    b.add_box(ix1 - lug_len, iy1 - lip_t, -lip_h, ix1, iy1, 0.0)
    b.add_box(ix1 - lip_t, iy1 - lug_len, -lip_h, ix1, iy1 - lip_t, 0.0)

    # Exterior walls
    back_ops = [
        (4.5, 9.5, f2_win_sill, f2_win_head),
        (15.5, 17.5, f2_vent_sill, f2_vent_head),
        (20.5, 22.5, f2_vent_sill, f2_vent_head),
        (28.5, 33.5, f2_win_sill, f2_win_head),
    ]
    b.add_wall_x(0.0, PLOT_W, 0.0, EXT_T, back_ops, z_bot=slab_t, z_top=f2_wall_h)
    for ox0, ox1, oz0, oz1 in back_ops:
        b.add_window_frame_x(ox0, ox1, 0.0, EXT_T, oz0, oz1)

    left_ops = [
        (3.75, 8.75, f2_win_sill, f2_win_head),
        (17.5, 22.5, f2_win_sill, f2_win_head),
        (39.0, 44.0, f2_win_sill, f2_win_head),
    ]
    b.add_wall_y(0.0, EXT_T, EXT_T, HOUSE_D - EXT_T, left_ops, z_bot=slab_t, z_top=f2_wall_h)
    for oy0, oy1, oz0, oz1 in left_ops:
        b.add_window_frame_y(0.0, EXT_T, oy0, oy1, oz0, oz1)

    # Chimney chase continuing straight up through Floor 2
    b.add_box(0.75, 24.25, slab_t, 2.45, 27.75, f2_wall_h)

    right_ops = [
        (3.75, 8.75, f2_win_sill, f2_win_head),
        (18.0, 24.0, f2_win_sill, f2_win_head),
        (39.0, 44.0, f2_win_sill, f2_win_head),
    ]
    b.add_wall_y(PLOT_W - EXT_T, PLOT_W, EXT_T, HOUSE_D - EXT_T, right_ops, z_bot=slab_t, z_top=f2_wall_h)
    for oy0, oy1, oz0, oz1 in right_ops:
        b.add_window_frame_y(PLOT_W - EXT_T, PLOT_W, oy0, oy1, oz0, oz1)

    # Front wall (with open recessed balcony parapet at x = 14.25..23.75)
    b.add_wall_x(0.0, 14.25, HOUSE_D - EXT_T, HOUSE_D, [(4.5, 10.0, f2_win_sill, f2_win_head)], z_bot=slab_t, z_top=f2_wall_h)
    b.add_window_frame_x(4.5, 10.0, HOUSE_D - EXT_T, HOUSE_D, f2_win_sill, f2_win_head)
    b.add_wall_x(14.25, 23.75, HOUSE_D - EXT_T, HOUSE_D, z_bot=slab_t, z_top=slab_t + 3.2)  # Balcony parapet
    b.add_wall_x(23.75, PLOT_W, HOUSE_D - EXT_T, HOUSE_D, [(28.0, 33.5, f2_win_sill, f2_win_head)], z_bot=slab_t, z_top=f2_wall_h)
    b.add_window_frame_x(28.0, 33.5, HOUSE_D - EXT_T, HOUSE_D, f2_win_sill, f2_win_head)

    # Back Row Interior Walls (Bed 5, Att Toilets, Bed 6)
    b.add_wall_y(13.75, 14.25, EXT_T, 8.33, z_bot=slab_t, z_top=f2_wall_h)
    b.add_wall_y(18.75, 19.25, EXT_T, 11.75, z_bot=slab_t, z_top=f2_wall_h)
    b.add_wall_y(23.75, 24.25, EXT_T, 8.33, z_bot=slab_t, z_top=f2_wall_h)
    b.add_wall_x(14.25, 18.75, 7.83, 8.33, [(14.75, 17.25, slab_t, f2_door_h)], z_bot=slab_t, z_top=f2_wall_h)
    b.add_wall_x(19.25, 23.75, 7.83, 8.33, [(20.75, 23.25, slab_t, f2_door_h)], z_bot=slab_t, z_top=f2_wall_h)
    b.add_wall_x(EXT_T, PLOT_W - EXT_T, 11.75, 12.25, [
        (11.25, 13.75, slab_t, f2_door_h),
        (21.0, 23.5, slab_t, f2_door_h),
    ], z_bot=slab_t, z_top=f2_wall_h)

    # Front Row Interior Walls (Bed 7, Balcony, Study/Guest)
    b.add_wall_x(EXT_T, 13.75, 35.58, 36.08, [(11.0, 13.6, slab_t, f2_door_h)], z_bot=slab_t, z_top=f2_wall_h)
    b.add_wall_y(13.75, 14.25, 30.08, HOUSE_D - EXT_T, z_bot=slab_t, z_top=f2_wall_h)
    b.add_wall_x(14.25, 20.25, 40.58, 41.08, [(14.5, 17.5, slab_t, f2_door_h)], z_bot=slab_t, z_top=f2_wall_h)  # Balcony door
    b.add_wall_y(23.75, 24.25, 35.58, HOUSE_D - EXT_T, z_bot=slab_t, z_top=f2_wall_h)
    b.add_wall_y(26.75, 27.25, 28.75, 36.08, z_bot=slab_t, z_top=f2_wall_h)
    b.add_wall_x(24.25, 26.75, 35.58, 36.08, [(24.25, 26.75, slab_t, f2_door_h)], z_bot=slab_t, z_top=f2_wall_h)

    # Staircase continuing up to Roof
    n_steps = 8
    for i in range(n_steps):
        sy1 = 40.58 - i * (7.0 / n_steps)
        sy0 = sy1 - (7.0 / n_steps)
        sz1 = slab_t + (i + 1) * (4.5 / n_steps)
        b.add_box(17.25, sy0, slab_t, 20.25, sy1, sz1)
    b.add_box(14.25, 30.08, slab_t, 20.25, 33.58, slab_t + 4.5)
    for i in range(n_steps):
        sy0 = 33.58 + i * (7.0 / n_steps)
        sy1 = sy0 + (7.0 / n_steps)
        sz1 = slab_t + 4.5 + (i + 1) * (4.5 / n_steps)
        b.add_box(14.25, sy0, slab_t, 17.25, sy1, sz1)


def add_bed(b: STLBuilder, x0, y0, x1, y1, head_dir="left"):
    """Add a printable bed with headboard, mattress, and pillows."""
    b.add_box(x0, y0, BASE_H, x1, y1, BASE_H + 1.5)
    if head_dir == "left":
        b.add_box(x0, y0, BASE_H + 1.5, x0 + 0.4, y1, BASE_H + 3.2)
    elif head_dir == "right":
        b.add_box(x1 - 0.4, y0, BASE_H + 1.5, x1, y1, BASE_H + 3.2)


def build_furniture(b: STLBuilder):
    # Bedroom 3: Bed on left wall, wardrobe/desk on right
    add_bed(b, 1.0, 3.0, 7.2, 8.5, "left")
    b.add_box(11.6, 1.2, BASE_H, 13.5, 5.2, BASE_H + 2.5)  # Study desk

    # Bedroom 4: Bed on right wall, wardrobe on top-left
    add_bed(b, 30.8, 3.0, 37.0, 8.5, "right")
    b.add_box(24.5, 1.0, BASE_H, 26.5, 6.0, BASE_H + 6.5)  # Wardrobe

    # Attached Toilets (toilets & sinks)
    b.add_box(16.8, 4.2, BASE_H, 18.6, 5.8, BASE_H + 1.5)  # Toilet 1
    b.add_box(16.8, 6.2, BASE_H, 18.6, 7.5, BASE_H + 2.7)  # Sink 1
    b.add_box(19.4, 4.2, BASE_H, 21.2, 5.8, BASE_H + 1.5)  # Toilet 2
    b.add_box(19.4, 6.2, BASE_H, 21.2, 7.5, BASE_H + 2.7)  # Sink 2

    # Center hall wardrobe (left half only)
    b.add_box(14.8, 12.3, BASE_H, 18.7, 13.8, BASE_H + 6.5)

    # Kitchen 2 (top-left) L-counter & fridge
    b.add_box(0.8, 12.4, BASE_H, 2.55, 21.0, BASE_H + 2.8)
    b.add_box(2.55, 12.4, BASE_H, 6.2, 14.2, BASE_H + 2.8)

    # Puja Room altar (bottom-left above Bed 1)
    b.add_box(1.0, 33.2, BASE_H, 4.9, 35.4, BASE_H + 3.5)

    # Common Toilet & Utility
    b.add_box(28.5, 15.8, BASE_H, 30.5, 17.5, BASE_H + 1.5)
    b.add_box(26.5, 17.0, BASE_H, 28.1, 18.5, BASE_H + 2.7)
    b.add_box(31.5, 12.4, BASE_H, 37.0, 14.4, BASE_H + 2.8)  # Utility counter

    # Kitchen 1 (right) U-counter
    b.add_box(35.0, 19.4, BASE_H, 37.1, 28.0, BASE_H + 2.8)
    b.add_box(28.5, 25.8, BASE_H, 35.0, 28.0, BASE_H + 2.8)
    b.add_box(26.5, 19.4, BASE_H, 31.8, 21.6, BASE_H + 2.8)

    # Living / Dining Hall
    # Sofa group (left side of hall)
    b.add_box(10.5, 19.0, BASE_H, 15.0, 21.4, BASE_H + 2.3)  # Top sofa
    b.add_box(14.5, 21.6, BASE_H, 17.0, 26.8, BASE_H + 2.3)  # Right sofa
    b.add_box(10.5, 27.0, BASE_H, 15.0, 29.4, BASE_H + 2.3)  # Bottom sofa
    b.add_box(11.6, 22.8, BASE_H, 13.6, 25.6, BASE_H + 1.3)  # Coffee table

    # Dining Table + 6 chairs (right side of hall)
    b.add_box(19.8, 21.0, BASE_H, 23.2, 27.4, BASE_H + 2.5)
    for cy in [22.0, 24.2, 26.4]:
        b.add_box(18.6, cy - 0.6, BASE_H, 19.6, cy + 0.6, BASE_H + 1.8)
        b.add_box(23.4, cy - 0.6, BASE_H, 24.4, cy + 0.6, BASE_H + 1.8)

    # Bedroom 1 (front-left)
    add_bed(b, 1.0, 39.0, 7.2, 44.5, "left")
    b.add_box(1.0, 36.2, BASE_H, 9.5, 38.2, BASE_H + 6.5)  # Wardrobe
    b.add_box(11.5, 42.5, BASE_H, 13.5, 46.8, BASE_H + 2.5) # Desk

    # Bedroom 2 (front-right) + Study Nook
    add_bed(b, 30.8, 39.0, 37.0, 44.5, "right")
    b.add_box(24.5, 41.0, BASE_H, 26.5, 46.8, BASE_H + 6.5) # Wardrobe
    b.add_box(27.0, 29.0, BASE_H, 35.0, 31.1, BASE_H + 2.5) # Study desk


if __name__ == "__main__":
    out_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "stl")
    os.makedirs(out_dir, exist_ok=True)

    struct_builder = STLBuilder()
    build_structure(struct_builder)
    struct_builder.write_stl(f"{out_dir}/house_structure.stl")

    full_builder = STLBuilder()
    build_structure(full_builder)
    build_furniture(full_builder)
    full_builder.write_stl(f"{out_dir}/house_furnished.stl")

    roof_builder = STLBuilder()
    build_roof(roof_builder)
    roof_builder.write_stl(f"{out_dir}/house_roof.stl")

    floor2_builder = STLBuilder()
    build_floor2(floor2_builder)
    floor2_builder.write_stl(f"{out_dir}/house_floor2.stl")

    stair_house_builder = STLBuilder()
    build_stair_house(stair_house_builder)
    stair_house_builder.write_stl(f"{out_dir}/house_stair_house.stl")
