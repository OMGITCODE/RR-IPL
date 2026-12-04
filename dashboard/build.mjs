import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import data from './src/data.js';
const root=path.dirname(fileURLToPath(import.meta.url));
const files=['index.html','app.js','site.css','research.js','research.css','players.js','players.css','data.js','report.pdf','mark.svg','journey.mp4','journey-poster.jpg','share-preview.png'];
await mkdir(path.join(root,'dist'),{recursive:true});
const versions = new Map();
function versionAssets(text) {
  return text.replace(/\.\/([\w.-]+\.(?:js|css|pdf|svg|mp4|jpg))(?=['"])/g, (reference, file) => {
    const version = versions.get(file);
    if (!version) throw new Error('Unknown asset '+file);
    return reference+'?v='+version;
  });
}
let html;
// The landing page needs summary values and a few fields from the leaders.
const overviewFields = ['name', 'player_id', 'score', 'games', 'positive', 'ipl_n', 'wickets', 'n'];
const overviewPlayer = player => Object.fromEntries(overviewFields.map(key => [key, player[key]]));
const overview = {
  summary: data.summary,
  batters: [overviewPlayer(data.batters[0])],
  bowlers: data.bowlers.slice(0,10).map(overviewPlayer)
};
// Build dependencies first so an old browser tab can fetch every changed file.
for (const name of [...files.filter(f=>f!=='index.html' && f!=='app.js'), 'app.js', 'index.html']) {
  let contents=await readFile(path.join(root, 'src', name));
  if (name==='app.js' || name==='index.html') contents=Buffer.from(versionAssets(contents.toString('utf8')));
  if (name==='index.html') {
    const payload=JSON.stringify(overview).replaceAll('<','\\u003c');
    html=contents.toString('utf8').replace('</head>', '<script type="application/json" id="overview-data">'+payload+'</script>\n</head>');
    contents=Buffer.from(html);
  }
  versions.set(name, createHash('sha256').update(contents).digest('hex').slice(0,12));
  await writeFile(path.join(root, 'dist', name), contents);
}
if(!html.includes('SupeRR Intelligence'))throw new Error('Missing application shell');
// A named address for the Unstop entry. Both pages use the same scripts, data and PDF.
const namedEntry = path.join(root, 'dist', 'Omgupta_rajasthan_royals');
await mkdir(namedEntry, {recursive:true});
const namedHtml = html.replaceAll('href="./', 'href="../').replaceAll('src="./', 'src="../');
await writeFile(path.join(namedEntry, 'index.html'), namedHtml);
console.log('Production build ready in dist/, including the named dashboard link.');
