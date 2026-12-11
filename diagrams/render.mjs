// Run from any directory: node diagrams/render.mjs <path-to-seecode.mjs>
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = dirname(fileURLToPath(import.meta.url));
const output = join(source, '../assets/diagrams');
const cli = process.argv[2];
if (!cli) throw new Error('Pass the path to the SeeCode CLI.');
const temp = mkdtempSync(join(tmpdir(), 'blog-seecode-'));
const read = path => readFileSync(path, 'utf8');
const inspector = join(source, 'inspector');
const descriptions = JSON.parse(read(join(inspector, 'node-io.json')));
const css = read(join(inspector, 'focus.css'));
const js = read(join(inspector, 'focus.js'));

function run(...args) {
  const result = JSON.parse(execFileSync(process.execPath, [resolve(cli), ...args], { encoding: 'utf8' }));
  if (!result.ok || result.warnings?.length || result.problems?.some(p => /^[EW]_/.test(p.code))) {
    throw new Error(JSON.stringify(result));
  }
}

function ids(root) {
  return [root.id, ...(root.children || []).flatMap(ids)];
}

const sizes = new Map();
for (const file of readdirSync(source).filter(name => name.endsWith('.json')).sort()) {
  const [, name, lang, skin] = file.match(/^(.+)-(en|zh)-(light|dark)\.json$/);
  const spec = JSON.parse(read(join(source, file)));
  const htmlPath = join(temp, basename(file, '.json') + '.html');
  run('render', join(source, file), '--out', htmlPath);
  run('export', htmlPath, '--formats', 'svg', '--crop', 'diagram', '--theme', skin);
  const svgPath = join(temp, basename(file, '.json') + '.svg');
  const svg = read(svgPath);
  const standalone = skin === 'light' ? read(htmlPath) : '';
  unlinkSync(htmlPath);
  unlinkSync(svgPath);
  writeFileSync(join(output, basename(file, '.json') + '.svg'), svg);
  if (skin === 'dark') continue;

  const [, width, height] = svg.match(/<svg width="(\d+)" height="(\d+)"/);
  if (!sizes.has(name)) sizes.set(name, []);
  sizes.get(name).push('  ' + lang + ': [' + width + ', ' + height + ']');

  const io = descriptions[name]?.[lang];
  if (!io) throw new Error(file + ': missing inspector data for ' + name + '/' + lang);

  if (spec.data) {
    for (const [label] of spec.data) {
      if (!io[label]?.before || !io[label]?.after || !io[label]?.delta || !io[label]?.note) {
        throw new Error(file + ': missing dumbbell details for ' + label);
      }
    }
  } else {
    for (const id of spec.nodes?.map(node => node.id) || (spec.root ? ids(spec.root) : [])) {
      if (!io[id]?.input || !io[id]?.output) throw new Error(file + ': missing input/output for ' + id);
    }
  }

  const json = JSON.stringify(io).replace(/</g, '\\u003c');
  const html = standalone
    .replace('</head>', () => '<style>\n' + css + '</style>\n</head>')
    .replace('</body>', () => '<script type="application/json" id="diagram-io">' + json + '</script>\n<script>\n' + js + '</script>\n</body>');
  writeFileSync(join(output, name + '-' + lang + '.html'), html);
}

writeFileSync(
  join(source, '../_data/diagram_sizes.yml'),
  Array.from(sizes, ([name, lines]) => [name + ':', ...lines].join('\n')).join('\n') + '\n'
);
rmdirSync(temp);
console.log('Rendered ' + sizes.size + ' diagrams in both languages and both themes.');
