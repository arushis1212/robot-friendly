# Parts to print

Eleven parts in two kits. Every file is drawn in millimetres, lies the right way up and is designed to print without supports. All of them fit a small printer with a 180 mm bed.

> **Nothing here has been printed yet.** The shapes were checked by computer: closed solids, right sizes, no steep overhangs. Print the first ones marked below, drop things in, and tell us what happens before you print the rest.

## Settings

- PLA or PETG, 0.4 mm nozzle, 0.2 mm layers
- 15 percent infill, no supports, no scaling
- Line the slopes with smooth packing tape. Printed layer lines can catch the foot

The weights below are rough guesses at 15 percent infill. Your slicer will know better.

## Kit A: the towel test

![Six teal printed parts laid out: two dishes, a flat disc, a round foot, a small ring and a round knob on a short neck.](../images/parts-towel-test.png)

| Part | Print | Size | About | What it is for |
|---|---|---|---|---|
| [Foot](towel-test/foot.stl) | 1 | 44 x 44 x 2 mm including raised marks | 3 g | Goes under every object. One is enough if you move it from object to object |
| [Main dish](towel-test/dish.stl) | 1 | 84 x 84 x 22 mm | 17 g | The place for everything on the foot. Also for bare objects that fall outside a 33 mm circle |
| [Small dish](towel-test/small-dish.stl) | 1 | 84 x 84 x 26 mm | 17 g | For bare objects that fit a 33 mm circle |
| [Flat floor](towel-test/flat-floor.stl) | 1 | 84 x 84 x 2 mm | 12 g | Holds things at the same height as the dish floor |
| [Ball ring](towel-test/ball-ring.stl) | 1 | 20 x 20 x 5 mm | 1 g | Sits between the object and the ball |
| [Knob](towel-test/button.stl) | If needed | 28 x 28 x 39 mm | 6 g | Replaces the ball if your claw is too small for it. It prints upside down |

**Start with** the foot and the main dish.

**To make an object robot-friendly:** foot underneath, object, ring, then a 40 mm ping-pong ball on top. Hold each joint with a pea of reusable putty and keep everything over the middle.

## Kit B: the handle test

![Five printed parts laid out: a grey riser tube, a sloping dish, a stand with a stem, a round plate with strap slots, and an L-shaped sloping corner.](../images/parts-handle.png)

| Part | Print | Size | About | What it is for |
|---|---|---|---|---|
| [Stand base](handle/stand-base.stl) | 1 | 70 x 70 x 59 mm | 13 g | The foot and the stem that the robot grips |
| [Stand plate](handle/stand-plate.stl) | 1 | 55 x 55 x 7 mm | 5 g | Holds the object. Presses onto the peg |
| [Handle dish](handle/handle-dish.stl) | 2 | 106 x 106 x 17 mm | 23 g | One for each marked spot on the board |
| [Riser](handle/riser.stl) | 2 | 80 x 80 x 50 mm | 39 g | Lifts each dish so that the robot's wrist clears the board |
| [Sloping corner](handle/corner.stl) | 2 | 61 x 61 x 17 mm | 10 g | A fair self-centring place for ordinary boxy objects |

**Start with** the stand base, stand plate and dish.

**To put it together**

1. Dry-fit the plate on the peg, slots facing up. The 8 mm peg fits an 8.2 mm hole. Do not force it. Glue if loose and check for wobble.
2. Thread a 12 mm hook-and-loop strap before loading the plate. Use opposite slots and loop the ends back over the edges. A wide object may cover all slots. In that case wrap the strap under the plate around the stem, clear of the jaws. Stop if it can slip.
3. Align the lower riser holes with the board marks, 50 mm apart. Fasten it with screws suited to your board thickness. The top holes are a quarter turn from the bottom pair. Rotate the dish to match and use 4 × 10 mm flat-head screws. Check that the heads sit flush or below the floor.

The stand with its strap must weigh 40 g or less.

## Change a part

Every size is a named number at the top of [`source/make_parts.py`](source/make_parts.py). It needs the free program [Blender](https://www.blender.org/), version 5.2:

```bash
blender -b --factory-startup -P parts/source/make_parts.py
```

Then check your parts with plain Python, no extras needed:

```bash
python3 parts/source/test_parts.py
```

[`source/drop_sim.py`](source/drop_sim.py) runs the [simulated drop test](../results/simulated-drop-test.md). [`source/make_pictures.py`](source/make_pictures.py) renders the kit views. [`source/make_animation.py`](source/make_animation.py) uses Blender and img2webp to render the three matched releases.
