// Inline the engine into the game page: node build.js  ->  index.html
const fs = require('fs');
const engine = fs.readFileSync(__dirname + '/fold.js', 'utf8');
const page = fs.readFileSync(__dirname + '/game.html', 'utf8').replace('/*ENGINE*/', () => engine);
fs.writeFileSync(__dirname + '/index.html', page);
console.log('wrote index.html', page.length, 'bytes');
