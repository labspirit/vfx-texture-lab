import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
html = html.replace('<link rel="stylesheet" href="style.css">', () => '<style>' + fs.readFileSync(path.join(root, 'style.css'), 'utf8') + '</style>');
for (const file of ['catalog.js', 'parameters.js', 'fields.js', 'shapes.js', 'patterns.js', 'energy-wave.js', 'energy-effects.js', 'flow.js', 'trail-shape.js', 'paths.js', 'aquatic.js', 'model.js', 'generators.js', 'generator-shader.js', 'post-shader.js', 'tiling.js', 'renderer.js', 'gif.js', 'layout.js', 'view.js', 'gizmo.js', 'library.js', 'profile.js', 'vfx.js', 'images.js', 'game-panel.js', 'flipbook.js', 'flipbook-player.js', 'app.js']) {
  html = html.replace('<script src="' + file + '"></script>', () => '<script>' + fs.readFileSync(path.join(root, file), 'utf8') + '</script>');
}
// Keep the old file URL working for bookmarks and browser-local projects.
for(const name of ['VKFX.html','Ember.html'])fs.writeFileSync(path.join(root,name),html);
console.log('Created VKFX.html and the compatible Ember.html');
