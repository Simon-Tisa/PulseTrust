# Pip · 啵芽

Pip is an original cloud chinchilla with a sprout, a scarf, and a heart-trace clasp. The artwork is a design reference. The game uses independent meshes, procedural materials, lighting and joints built with Three.js. The on-device state never contains a character copied from another game.

## Design choices

Both [Finch's goal rewards](https://help.finchcare.com/hc/en-us/articles/37779940291213-Creating-and-Completing-Goals) and its [separate shop currency](https://help.finchcare.com/hc/en-us/articles/37780134479757-Energy-vs-Rainbow-Stones) informed the distinction between growth and spending. [Pokémon Sleep’s collection mechanic](https://www.pokemonsleep.net/en/pokemon/) helped inspire the four discoverable looks. [Apple’s pausable activity goals](https://support.apple.com/en-gw/guide/watch/apd29b30023c/watchos) illustrate how rest can coexist with maintaining progress. These references establish features, not evidence for how much this prototype would improve retention or health.

Pip rewards engagement, self-selected goals and recovery without scoring a person's physiological readings. All looks can eventually be unlocked through play and rest without health imports. The reason to import a record is to make it useful locally, including trend comparisons and a recap against a goal the user controls. Users can try the demo before committing a file. No real-money exchanges, random purchases or lost streaks.

## Character sheets

[The character family](../assets/pip-family.png) explores silhouettes, growth and color. [The wardrobe](../assets/pip-outfits.png) tests how each accessory reads at a small size. Both sheets appear in the offline artbook.

### From a pose to a movement

The model has separate shoulders, forearms and wrists. In an early pose, the paw pads faced the viewer even at rest. In [the current rig](../pip-model.js), the paws turn in toward the belly. Only a raised paw rotates outward as Pip waves. The change keeps the same character recognizable in a still thumbnail and in motion.

## Rebuild

The two built-in artboards remain unchanged. Run `node tools/pip-render.cjs` to render the four shapes and six standard outfit thumbnails from the parametric 3D model. Run `node tools/pip-outfits.cjs` for the other 18 combinations used in the playroom. Run `python3 tools/package.py` after all assets are present.
