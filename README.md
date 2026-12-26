# 🎄 North Pole Arcade

A collection of five festive, self-contained HTML5/WebGL Christmas games that run completely offline in any modern browser — with synthesized Web Audio sound effects and zero external dependencies.

## Games Included

| Game | Genre | Highlights |
| --- | --- | --- |
| **Jingle Snake** (`christmas-snake/`) | Classic | Candy-cane/Santa-hat snake, golden bell bonuses, synthesized sleigh-bell jingles, toggleable *Jingle Bells* tune |
| **Ornament Pop** (`christmas-bubble-shooter/`) | Puzzle | Hex-grid bubble shooter with Bomb, Ice Row & Rainbow power-ups, aim-on-drag / release-to-shoot touch controls, cascading pop sounds |
| **Gingerbread Dash** (`christmas-adventure/`) | Platformer | 3-level side-scroller with roaring yetis, Star Wars blaster-firing lightning robots, 3 classic Christmas songs, optional Auto-Run mode |
| **Snowball Valley 3D** (`snowball-valley-3d/`) | 3D FPS | First-person WebGL snowy mountain valley with textured terrain, cabin, forts, pine forest, elf AI, Valley Radar, Easy Kid Mode & Pro Mode |
| **Build a Snowman!** (`snowman-builder/`) | Ages 3+ | Toddler-friendly touch-screen dress-up game starting with a blank snowman and 40 customizable items across 8 categories |

## Running Locally

Open `index.html` directly in a browser, or serve the folder over HTTP:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

## Deploying to GitHub Pages

1. Create a **public** repository on GitHub (e.g., `north-pole-arcade`).
2. Push this repo:
   ```bash
   git remote add origin https://github.com/<your-username>/north-pole-arcade.git
   git push -u origin main
   ```
3. On GitHub, go to **Settings → Pages → Build and deployment**:
   - Source: **Deploy from a branch**
   - Branch: **`main`** / **`/ (root)`**
4. After ~1 minute, your arcade will be live at `https://<your-username>.github.io/north-pole-arcade/`.
