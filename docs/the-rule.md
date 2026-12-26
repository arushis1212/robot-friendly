# The robot-friendly rule

**Draft 0.1. Untested. Every number here is a starting guess that a real test may change.**

We want a machine that cannot see to pick up a thing, move it and put it back reliably. These are proposed targets.

## Six parts

| | Rule | Small kit (toy claw) | Larger kit (hobby arm) |
|---|---|---|---|
| **1. It finds its place** | Put it down a little wrong and it ends up right | Let go up to 12 mm off, it settles within 2 mm | Let go up to 10 mm off, it settles within 2 mm |
| **2. It is the same underneath** | One foot shape, one dish, whatever is on top | 44 mm round foot, 46 mm dish floor | 70 mm round foot, 72 mm dish floor |
| **3. It is the same to hold** | One grip from any side, always within reach | 40 mm ball on top. The height still varies by up to 15 mm | 14 mm round stem, always at the same height |
| **4. It stays inside the limits** | Light and small enough for the weakest machine | Bare object up to 20 g or the measured limit if lower. Fits a 40 mm circle, 10 to 25 mm tall, height at most its narrowest width | Bare object up to 60 g and 60 x 60 x 80 mm |
| **5. Check the result** | Verify grip and delivery separately | A person checks the prize opening and attachments | Jaw position can flag a miss. A person confirms delivery |
| **6. Its score is public** | How many tries, how many wins, how much sloppiness it forgives | None yet | None yet |

## Check your own object

Bring the kit, [placement target](../sheets/placement-target.pdf), ruler and scale.

1. Centre the object on the foot with a ball on top, or strap it to the stand.
2. Release it just above the dish from 12 mm off centre for the claw or 10 mm for the arm. Repeat ten times from different sides.
3. Measure the final distance between the centres. Each try should end flat and within 2 mm. This target is stricter than the 5 mm cutoff used to screen the small kit in simulation.
4. Hold it by the ball or stem and shake it gently. Does anything slip? If so, it fails part 3.
5. Weigh the bare object first. The complete claw load must also stay within two thirds of its reliable lift. For the arm, weigh the stand and strap separately. They must total 40 g or less.

If it passes, [tell us](https://github.com/arushis1212/robot-friendly/issues). If it fails, that is more useful.

## Why a rule at all?

A robot-friendly spice jar is only useful if the salt works too. Shipping containers, lab plates and coffee pods all took off once the shape was agreed. This page is a proposal for small household things, and it stays a proposal until other people use it.

## Open questions

- Should the ball sit at a fixed height, so that part 3 holds for the small kit too?
- Could the foot be built into a product's base, so that nothing has to be stuck on?
- Can two objects with feet stack in a cupboard?
- What happens with things that are heavy, soft or wet?
