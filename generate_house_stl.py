#!/usr/bin/env python3
"""
Generate 3D-printable watertight binary STL models of the 38'-0" x 59'-10" House Floor Plan.
Outputs:
  - house_structure.stl (architectural walls, openings, stairs, base slab, boundary)
  - house_furnished.stl (full diorama with furniture & parked car)
Scale: 1:100 in millimeters (1 ft = 3.048 mm -> 115.8 mm x 182.4 mm).
"""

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
        (28.5, 33.0, WIN_SILL, WIN_HEAD),   # Kitchen 2 W2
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
        (19.25, 23.75, BASE_H, WALL_H),  # Open right vestibule to Living Hall
        (24.25, 26.75, BASE_H, DOOR_H),  # Bedroom 4 D1
    ])
    # Wardrobe alcove nib wall in center hall (left half only, y = 12.25 .. 14.0)
    b.add_wall_y(14.25, 14.75, 12.25, 14.0)

    # 4. Left Wing: Puja Room & Kitchen 2 (flush against each other)
    # Puja Room (x = 0.75..7.25, y = 12.25..23.0)
    b.add_wall_y(6.75, 7.25, 12.25, 23.0, [(16.0, 22.0, BASE_H, DOOR_H + 0.5)])
    b.add_wall_x(EXT_T, 6.75, 22.5, 23.0)

    # Kitchen 2 (x = 0.75..7.25, y = 23.0..35.58) — shares bottom wall with Bedroom 1, door on right wall to hall
    b.add_wall_y(6.75, 7.25, 23.0, 35.58, [(32.5, 35.0, BASE_H, DOOR_H)])

    # 5. Right Wing: Common Toilet, Utility, Kitchen 1
    # Common Toilet (x = 25.75..30.25, y = 12.25..18.75)
    b.add_wall_y(25.25, 25.75, 12.25, 19.25, [(12.6, 15.1, BASE_H, DOOR_H)])
    b.add_wall_y(30.25, 30.75, 12.25, 18.75)
    b.add_wall_x(25.75, 30.75, 18.75, 19.25)

    # Utility bottom wall (y = 18.25..18.75, x = 30.75..37.25)
    b.add_wall_x(30.75, PLOT_W - EXT_T, 18.25, 18.75, [(31.25, 33.75, BASE_H, DOOR_H)])

    # Kitchen 1 (x = 25.75..37.25, y = 18.75..28.25)
    b.add_wall_y(25.25, 25.75, 19.25, 28.25, [(22.5, 27.5, BASE_H, DOOR_H + 0.5)])
    b.add_wall_x(25.25, PLOT_W - EXT_T, 27.75, 28.25)

    # 6. Front Row: Bedroom 1, Staircase, Entrance Foyer, Bedroom 2
    # Bedroom 1
    b.add_wall_x(EXT_T, 14.25, 35.58, 36.08, [(11.0, 13.6, BASE_H, DOOR_H)])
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

    # Bedroom 2 + Study Nook
    b.add_wall_y(23.75, 24.25, 35.58, HOUSE_D - EXT_T, [(36.5, 39.2, BASE_H, DOOR_H)])
    b.add_wall_y(26.25, 26.75, 28.25, 36.08)
    b.add_wall_x(24.25, 26.25, 35.58, 36.08)

    # 7. Front Parking Boundary Walls & Planters
    WALL_LOW_H = PATIO_H + 2.2
    b.add_box(0.0, HOUSE_D, PATIO_H, 0.6, PLOT_D, WALL_LOW_H)           # Left wall
    b.add_box(PLOT_W - 0.6, HOUSE_D, PATIO_H, PLOT_W, PLOT_D, WALL_LOW_H) # Right wall
    b.add_box(0.0, PLOT_D - 0.6, PATIO_H, 13.5, PLOT_D, WALL_LOW_H)    # Front-left wall
    b.add_box(24.0, PLOT_D - 0.6, PATIO_H, PLOT_W, PLOT_D, WALL_LOW_H) # Front-right wall
    # Left planter curb
    b.add_box(0.6, HOUSE_D, PATIO_H, 2.2, PLOT_D - 0.6, PATIO_H + 0.8)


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

    # Puja Room altar
    b.add_box(1.2, 12.6, BASE_H, 6.2, 15.2, BASE_H + 3.5)

    # Kitchen 2 (left) L-counter & fridge
    b.add_box(0.8, 23.2, BASE_H, 2.55, 35.0, BASE_H + 2.8)
    b.add_box(2.55, 23.2, BASE_H, 5.8, 25.0, BASE_H + 2.8)

    # Common Toilet & Utility
    b.add_box(28.0, 15.8, BASE_H, 30.0, 17.5, BASE_H + 1.5)
    b.add_box(26.0, 17.0, BASE_H, 27.6, 18.5, BASE_H + 2.7)
    b.add_box(31.0, 12.4, BASE_H, 37.0, 14.4, BASE_H + 2.8)  # Utility counter

    # Kitchen 1 (right) U-counter
    b.add_box(34.8, 19.0, BASE_H, 37.1, 27.6, BASE_H + 2.8)
    b.add_box(28.0, 25.4, BASE_H, 34.8, 27.6, BASE_H + 2.8)
    b.add_box(26.0, 19.0, BASE_H, 31.5, 21.2, BASE_H + 2.8)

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
    b.add_box(27.0, 28.5, BASE_H, 35.0, 30.6, BASE_H + 2.5) # Study desk


if __name__ == "__main__":
    out_dir = "/Users/codefrydev/Desktop/SourceCode/House"

    struct_builder = STLBuilder()
    build_structure(struct_builder)
    struct_builder.write_stl(f"{out_dir}/house_structure.stl")

    full_builder = STLBuilder()
    build_structure(full_builder)
    build_furniture(full_builder)
    full_builder.write_stl(f"{out_dir}/house_furnished.stl")
