# Evidence

Every outside fact used in this repo, with its source and how much weight it can carry. An AI agent found each one and a second AI agent checked it against the source in December 2026. Mistakes are still possible, so follow the links before you rely on anything.

## For the idea

| What was found | Source | How much weight |
|---|---|---|
| Loading loose cargo cost $5.83 a ton in 1956. The estimated loading cost for the first container ship was $0.158 a ton | [New York Review of Books](https://www.nybooks.com/articles/2006/08/10/shipping-news/) | Strong for the principle. Cranes and labour rules changed too |
| The first factory robot patent records a job and replays it. It checks its own position | [US 2,988,237](https://patents.google.com/patent/US2988237A/en) | Strong |
| Cleaning tools lying flat: 6 of 30 picked up as they were, 30 of 30 with a $10 printed grip | [IEEE Spectrum](https://spectrum.ieee.org/simple-3d-printed-grip-household-robots), [paper](https://hcrlab.cs.washington.edu/assets/pdfs/2014/xu2014iros.pdf) | Good, with limits. Ten tools, three tries each, an expensive robot. The bare tools mostly slipped and twisted, which is not the same as missing them |
| A robot replayed recorded approaches in the original layouts and grasped containers in 75 of 75 trials. With cameras and AI, and containers moved around, it gripped 64 to 73 percent | [FlowVLA paper](https://arxiv.org/html/2610.29692) | Good. A costly lab robot, and not the same task on both sides |
| A cheap SO-101 arm made 100 of 100 scripted pick-ups from one spot | [Tool changer project](https://github.com/chaseab/so101-toolchanger) | Fair. One builder's own test. It needed funnel guides and motor feedback |
| A 45 degree slope 7 mm wide guided a part home from 7 mm off, five times out of five, and failed at 8 mm | [2026 paper](https://arxiv.org/pdf/2603.04760) | Good for the principle. Pushed straight down by hand, not dropped |
| Lab robots use fixed slots and a file that describes every container, and still ask for a position check | [Opentrons](https://docs.opentrons.com/ot-2/calibration/labware-offsets/) | Strong. It also shows that a map alone is not enough |

## Against the idea

| What was found | Source | How much weight |
|---|---|---|
| An AI on an SO-101 arm went from 1 of 40 to 37 of 40 when its examples rose from 12 to 100 | [2026 paper](https://arxiv.org/html/2610.37170) | Good. One simple task, ten fixed spots |
| Across ten chores on an SO-101, the best AI averaged 53 percent | [VLA-Replica](https://arxiv.org/html/2605.20774v1) | Good. It cuts both ways: AI is not there yet, but it is close |
| Machines that needed their own packs closed: Keurig Kold in 2016, Juicero in 2017 | [FoodNavigator](https://www.foodnavigator.com/Article/2016/06/10/Price-size-and-consumer-audience-led-to-failure-of-Keurig-Kold/), [Fortune](https://fortune.com/2017/09/01/juicero-is-shutting-down/) | Fair. Price was the main cause |
| Nestlé Japan has shipped about 6.8 million one-button coffee machines | [Notes in cofbot](https://github.com/arushis1212/cofbot/blob/main/research/13-case-against.md) | Strong. One fixed job does not need a robot |

## Numbers behind the design

| What was found | Source | How much weight |
|---|---|---|
| Median 95th-percentile sideways error across SO-100/101 arms was estimated at 3.6 mm approaching from the same side, 9.2 mm from any side | [Analysis of 280 arms](https://github.com/TheRobotStudio/SO-ARM100/issues/181) | Limited. A servo-only estimate based on recordings, without an independent bench test |
| Pump bottles that give about 4 ml need 21 to 55 newtons of push | [US 11,660,627](https://patents.google.com/patent/US11660627B2/en) | Good. Six pumps, measured with water |
| A robot squeezing bottles missed its target by 6.5 ml on average with force and camera feedback | [2026 paper](https://arxiv.org/html/2611.07235) | Good |
| Only 164 of 834 hospital hand-sanitiser dispensers gave a full dose on the first press | [2024 study](https://link.springer.com/article/10.1186/s13756-024-01470-w) | Good |
| People put things down about 4 mm off by eye | Our estimate, from [a related study](https://arxiv.org/html/2511.11962) that found 2 to 5 mm | Weak. We found no direct measurement. The handle test starts by measuring it |

## Earlier work on the same idea

| Who | What | Source |
|---|---|---|
| Singapore University of Technology and Design, 2013 | Design rules for spaces that suit robots | [Paper](https://designsociety.org/download-publication/34954/Design+principles+for+robot+inclusive+spaces) |
| Japan's robot-friendly programme, from 2019 | Food lines, lifts and doors changed to suit robots | [Publications](https://robot-friendly.org/publication/) |
| UCLA, 2022 | Printed add-ons for 14 everyday objects or tasks | [Paper](https://arxiv.org/pdf/2205.07437) |
| University of Malta, 2026 | A kitchen redesigned around a simple robot | [Paper](https://www.um.edu.mt/library/oar/bitstream/123456789/149435/1/Designing_homes_and_robots_for_co_existence_a_universal_approach_to_assisted_living_for_older_adults_2026.pdf) |

## The sums

The perfect-run checks below use a one-sided 95% bound. Fix the number of tries in advance and assume independent trials with one constant chance of success. Picking out a winning streak afterwards invalidates this calculation.

- **59 of 59 planned wins** clear a 95 percent reliability target. A machine that wins only 95 percent of the time still has about a 5 percent chance of 59 in a row (0.95 multiplied by itself 59 times is 0.0485).
- **299 of 299 planned wins** clear a 99 percent target.
- **10 in a row proves little.** A machine that fails one time in ten still manages it about a third of the time.
- **38 wins out of 40** give a two-sided 95% Wilson interval of 83.5% to 98.6%. The [score page](../score/) rounds outwards to 83% and 99%. Repeated tries on one machine may be correlated.

## The full notes

The 24 research notes behind this page are in [cofbot/research](https://github.com/arushis1212/cofbot/tree/main/research). They cover far more, including pumps, food safety, patents and drinks machines.
