# Project Aspera: An Experiment in AI-Assisted Game Development

## The idea

Project Aspera began with an idea I had been exploring since September 2026: a peaceful science-fiction game about exploring a vast universe and leaving something useful behind.

I imagined a world where players could embark on expeditions alone or with others, discover unfamiliar planets and astronomical phenomena, and build infrastructure that would make difficult journeys easier for future explorers. Instead of combat or territorial conquest, progress would come from exploration, cooperation and contribution. An old, abandoned station might even turn out to be the remains of an expedition undertaken by other players long ago.

The atmosphere of *Sky: Children of the Light* and the traversal and shared infrastructure of *Death Stranding* were important inspirations. I wanted a game that could be enjoyed during a quiet evening without demanding constant attention or complex physics calculations, while still leaving room for ambitious journeys.

## From an idea to an experiment

In December, I tried [Slopwater](https://games.tslop.org/slopwater/), an AI-generated browser game. Surfacing from the depths and seeing two stars in an unfamiliar sky was surprisingly memorable. It also ran surprisingly well on my modest laptop.

That prompted a question: how far could an autonomous coding agent take my own game concept?

Rather than attempt the entire universe, I used ChatGPT to discuss design and prepare briefs, and Codex with GPT-6.3 Astra to implement successive prototypes. I played each iteration and used my observations to inform the next. The initial technical target was approximately 30 FPS at 720p on an Intel HD Graphics 520, using an ordinary desktop browser.

## V1: The Hollow Sea

The first brief asked Astra to build an atmospheric planetary expedition with traversal, discovery and a limited infrastructure mechanic.

The result was a journey from a cavern through tidal terrain to a distant summit. Gliding and installable ziplines offered different ways to cross the landscape, with the installed lines persisting between expeditions.

Emerging from the cavern and seeing the star captured some of the wonder I had hoped for. I also tried gliding to an offshore pillar, only to find that I could not land on it. This was revealing: I had found a destination I wanted to reach independently of the intended objectives.

The initial journey was promising, but I had little reason to replay it once I had explored the route and installed both cables.

![V1 · The Hollow Sea](docs/media/hollow-sea.jpg)

## V1.5: Improving traversal

The next iteration focused on addressing playtest feedback rather than immediately adding spaceflight. I asked Astra to improve movement, resolve collision issues, refine the audio and make optional destinations more meaningful.

Faster running, a glide toggle and additional traversal opportunities helped. However, new discoveries largely felt like variations of the same updraft mechanic. Additional content did not address the underlying question of why I would want to keep exploring.

## V2: The Listening Arc

The original vision was cosmic, so the next experiment introduced spaceflight, momentum-based navigation, an orbital mystery and a gateway.

This version was technically functional, but the orbital environment felt more like a small playground than an immense region of space. The spacecraft and the act of flying did not convey the experience I had imagined.

At one point, I watched a pod travel through the gateway and wanted to follow it. There was no playable destination beyond the gate. As with the offshore pillar, the game had encouraged a self-directed adventure that it could not fully deliver.

![V2 · Sailing through the Listening Arc](docs/media/listening-arc.jpg)

## Reconsidering the design

Instead of asking for another expansion, I commissioned a dedicated design investigation. Astra reviewed the previous playtests, ten reference games and two studies, and compared three possible directions: field science, transport engineering and expedition piloting.

The investigation proposed that mastering a difficult journey and then changing what that journey makes possible could form a compelling gameplay loop. One candidate involved sailing on starlight and constructing reflectors to change flight paths.

I wanted to move closer to the expedition-oriented gameplay of *Death Stranding*, while retaining the visual atmosphere of *Sky* and adding more convincing science-fiction environments. Different physical conditions should create different infrastructure needs, but players should not have to calculate trajectories or solve difficult equations to enjoy the game.

## V3: Breakwater

For the third major version, I gave Astra permission to reconsider existing mechanics and substantially redesign the experience.

Astra chose assisted spacecraft flight and environmental wind instead of solar sailing. The new expedition connects equipment selection, planetary departure, spaceflight, landing, exploration and construction. On a wind-swept moon, a player can establish a windbreak, use its protection to land a habitat and create a persistent forward base.

This was a meaningful technical improvement: in a reported controlled comparison, identical descent inputs failed in the exposed environment and succeeded under the windbreak.

However, the resulting experience still fell far below the scale I imagined, and I did not find the gameplay interesting enough to continue expanding it. Surprisingly, V1 remained the strongest version in terms of perceived environmental scale.

![V3 · Approaching Vesper in the Kestrel](docs/media/breakwater.jpg)

## What I learned

The four implementation runs took approximately 96 minutes of agent development time in total, excluding design discussions, research and human playtesting. Codex reported that an earlier integrated V3 build averaged 59.7 FPS in a scripted expedition at 720p on the Intel HD 520. The final V3 build passed 26 automated tests. These are development measurements, not independent benchmarks.

The experiment demonstrated how rapidly an agent could assemble functional 3D environments, movement, physics, procedural audio and persistent gameplay systems. It also exposed a gap between implementing those systems and making an enjoyable game. More environments and mechanics did not necessarily create a greater sense of scale or a stronger reason to play.

For future experiments, I would put more emphasis on learning game design, level design and art direction, using dedicated development tools, and testing individual mechanics through much shorter feedback cycles.

These prototypes are snapshots of that experiment, not a finished game or a definitive limit on what AI-assisted game development can achieve. I am sharing them to let others experience the results and form their own judgments.
