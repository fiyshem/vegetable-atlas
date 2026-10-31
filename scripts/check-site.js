'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.join(__dirname, '..');
const readData = name => JSON.parse(fs.readFileSync(path.join(root, 'data', name), 'utf8'));
const errors = [];
const assert = (condition, message) => { if (!condition) errors.push(message); };
const records = readData('vegetables.json');
const cropProfiles = readData('crop-profiles.json');
const cultivars = readData('named-cultivars.json');
const cropForms = readData('crop-form-guides.json');
const groups = readData('groups.json');
const guides = readData('guides.json');
const imageManifest = readData('guide-images.json');
const glossary = readData('glossary.json');
const stats = readData('catalogue-stats.json');
const recordSlugs = new Set(records.map(item => item.slug));
const groupSlugs = new Set(groups.map(item => item.slug));
const guideSlugs = new Set(guides.map(item => item.slug));
const glossarySlugs = new Set(glossary.map(item => item.slug));

assert(records.length > 1000, `Catalogue should exceed 1,000 entries; found ${records.length}`);
assert(recordSlugs.size === records.length, 'Catalogue has duplicate slugs');
assert(records.length === cropProfiles.length + cultivars.length + cropForms.length, 'Source catalogue files do not sum to the full catalogue');
assert(cropProfiles.every(item => item.recordType === 'Crop profile'), 'Core crop file contains an incorrect record type');
assert(cultivars.every(item => item.recordType === 'Named cultivar'), 'Cultivar file contains an incorrect record type');
assert(cropForms.every(item => item.recordType === 'Crop-form guide'), 'Crop-form file contains an incorrect record type');
assert(stats.catalogueRecords === records.length, 'Catalogue record count does not match stats');
assert(stats.speciesProfiles === cropProfiles.length, 'Core crop count does not match stats');
assert(stats.namedCultivars === cultivars.length, 'Cultivar count does not match stats');
assert((stats.cropFormGuides ?? stats.fruitFormGuides) === cropForms.length, 'Crop-form guide count does not match stats');
assert(groups.length >= 8, 'Catalogue needs several vegetable groups');
assert(new Set(groups.map(item => item.name)).size === groups.length, 'Vegetable group names are not unique');
assert(guides.length >= 60, `Educational library seems too small (${guides.length} guides)`);
assert(guideSlugs.size === guides.length, 'Educational library has duplicate slugs');
assert(glossary.length >= 15 && glossarySlugs.size === glossary.length, 'Glossary is missing entries or has duplicate slugs');

for (const record of records) {
  for (const field of ['slug','name','scientificName','family','group','recordType','summary','nutrition','uses','storage','growing','wikiTitle','image']) {
    if (!record[field]) errors.push(`${record.slug || '(unknown record)'} is missing ${field}`);
  }
  if (record.parentSlug && !recordSlugs.has(record.parentSlug)) errors.push(`${record.slug}: missing parent ${record.parentSlug}`);
  if (!groups.some(group => group.name === record.group)) errors.push(`${record.slug}: unknown crop group ${record.group}`);
  if (!Array.isArray(record.related) || !Array.isArray(record.benefits)) errors.push(`${record.slug}: related and benefits must be arrays`);
}
for (const guide of guides) {
  for (const field of ['slug','title','category','readTime','intro']) if (!guide[field]) errors.push(`Guide ${guide.slug || '(unknown)'} is missing ${field}`);
  if (!Array.isArray(guide.sections) || guide.sections.length < 3) errors.push(`Guide ${guide.slug}: expected at least three sections`);
  for (const section of guide.sections || []) {
    if (!section.heading || !section.body || section.body.trim().length < 80) errors.push(`Guide ${guide.slug}: incomplete or short section`);
  }
  const photo = imageManifest[guide.slug];
  if (!photo || !photo.url || !photo.photoId || !photo.alt || !photo.caption) errors.push(`Guide ${guide.slug}: missing dedicated photo details`);
  if (photo && !photo.url.includes(photo.photoId)) errors.push(`Guide ${guide.slug}: photo URL and photo ID do not match`);
}
assert(Object.keys(imageManifest).length === guides.length, 'Every guide must have exactly one explicit image assignment');
const imageIds = Object.values(imageManifest).map(photo => photo.photoId);
assert(imageIds.every(Boolean) && new Set(imageIds).size === imageIds.length, 'Guide image assignments must have unique photo IDs');

// Check JavaScript syntax with the installed Node executable.
for (const file of ['server.js','public/js/site.js']) {
  const result = spawnSync(process.execPath, ['--check', path.join(root, file)], { encoding: 'utf8' });
  if (result.status !== 0) errors.push(`${file} syntax error: ${result.stderr || result.stdout}`);
}

// Lightweight EJS syntax compilation without requiring installed dependencies.
function compileEjsForSyntaxCheck(source, filename) {
  const tokenPattern = /<%([=#-]?)([\s\S]*?)%>/g;
  let cursor = 0;
  let code = "let __out = '';\nwith (locals) {\n";
  let match;
  while ((match = tokenPattern.exec(source)) !== null) {
    const literal = source.slice(cursor, match.index);
    if (literal) code += `__out += ${JSON.stringify(literal)};\n`;
    const marker = match[1], body = match[2];
    if (marker === '=') code += `__out += escapeHtml(${body});\n`;
    else if (marker === '-') code += `__out += (${body});\n`;
    else if (marker !== '#') code += `${body}\n`;
    cursor = tokenPattern.lastIndex;
  }
  const trailing = source.slice(cursor);
  if (trailing) code += `__out += ${JSON.stringify(trailing)};\n`;
  code += '\n}\nreturn __out;';
  try { new Function('locals', 'escapeHtml', 'include', code); }
  catch (error) { errors.push(`${filename}: EJS syntax error: ${error.message}`); }
}

const viewsRoot = path.join(root, 'views');
const templateFiles = [];
function collectTemplates(folder) {
  for (const item of fs.readdirSync(folder, { withFileTypes: true })) {
    const full = path.join(folder, item.name);
    if (item.isDirectory()) collectTemplates(full);
    else if (item.name.endsWith('.ejs')) templateFiles.push(full);
  }
}
collectTemplates(viewsRoot);
for (const fullPath of templateFiles) {
  const relative = path.relative(viewsRoot, fullPath);
  const source = fs.readFileSync(fullPath, 'utf8');
  if (!relative.startsWith(`partials${path.sep}`)) {
    if (!source.includes("include('partials/head')")) errors.push(`${relative}: missing shared header`);
    if (!source.includes("include('partials/end')")) errors.push(`${relative}: missing shared footer`);
  }
  compileEjsForSyntaxCheck(source, relative);
}

const serverSource = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
for (const route of ["app.get('/vegetables'", "app.get('/vegetable/:slug'", "app.get('/groups'", "app.get('/group/:slug'", "app.get('/vegetable-science'", "app.get('/api/vegetables'", "app.get('/sitemap.xml'"]) {
  assert(serverSource.includes(route), `Missing required route ${route}`);
}
assert(serverSource.includes("item.recordType === 'Crop profile'"), 'Featured crop selection must use Crop profile records');
assert(serverSource.includes("`${guide.title} | Vegetable Atlas`"), 'Learning detail page title is not branded Vegetable Atlas');
assert(!serverSource.includes("['','fruits','families'"), 'Sitemap contains legacy fruit routes');
assert(serverSource.includes('learningCategoryOrder.filter'), 'Hamburger menu is not generated from subject categories');
const head = fs.readFileSync(path.join(viewsRoot, 'partials', 'head.ejs'), 'utf8');
const footer = fs.readFileSync(path.join(viewsRoot, 'partials', 'end.ejs'), 'utf8');
assert(head.includes('Vegetable Atlas'), 'Shared header must be branded Vegetable Atlas');
assert(head.includes('href="/vegetables"'), 'Shared header is missing the vegetable catalogue route');
assert(head.includes('<details class="sidebar-group"'), 'Sidebar subject groups must be collapsible');
assert(footer.indexOf('</main>') < footer.indexOf('<footer'), 'Footer must follow the main landmark');
assert(!footer.includes('Explore the whole atlas'), 'Legacy expandable atlas drawer should not be present');

// Verify local page links in templates to avoid links back to the original Fruit Atlas.
const localRoutes = new Set(['','vegetables','vegetable/:slug','groups','group/:slug','search','regions','benefits','seasonal-calendar','storage','growing','about','guides','guide/:slug','vegetable-science','glossary','glossary/:slug','compare','api/vegetables']);
const oldRoutePattern = /(?:href|action)="\/(fruits|families|fruit-science|fruit\/)(?:["/?#])/;
for (const fullPath of templateFiles) {
  const source = fs.readFileSync(fullPath, 'utf8');
  if (oldRoutePattern.test(source)) errors.push(`${path.relative(viewsRoot, fullPath)}: legacy fruit route remains`);
}
for (const slug of ['vegetable-crop-classification','vegetable-pigments','plan-a-vegetable-garden','soil-texture-structure-drainage','vegetable-harvest-stage','curing-onions-garlic','vegetable-cooling-humidity','ethylene-produce-storage','washing-safe-preparation']) {
  assert(guideSlugs.has(slug), `Missing expected educational guide ${slug}`);
}

// Check all CSS delimiter balances to catch the missing-brace/parenthesis class of UI bug.
const cssRoot = path.join(root, 'public', 'css');
for (const name of fs.readdirSync(cssRoot).filter(name => name.endsWith('.css'))) {
  const css = fs.readFileSync(path.join(cssRoot, name), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const stack = []; let quote = ''; let escaped = false;
  const pairs = { ')': '(', ']': '[', '}': '{' };
  for (let i = 0; i < css.length; i++) {
    const ch = css[i];
    if (quote) { if (escaped) escaped = false; else if (ch === '\\') escaped = true; else if (ch === quote) quote = ''; continue; }
    if (ch === '"' || ch === "'") { quote = ch; continue; }
    if (ch === '(' || ch === '[' || ch === '{') stack.push({ ch, i });
    else if (ch in pairs) { const top = stack.pop(); if (!top || top.ch !== pairs[ch]) { errors.push(`${name}: unbalanced ${ch} at ${i + 1}`); break; } }
  }
  if (quote) errors.push(`${name}: unterminated quote`);
  if (stack.length) errors.push(`${name}: unclosed ${stack[stack.length - 1].ch} at ${stack[stack.length - 1].i + 1}`);
}
const themeCss = fs.readFileSync(path.join(cssRoot, 'vegetable-theme.css'), 'utf8');
assert(themeCss.includes('--veg-') || themeCss.includes('--vegetable-') || themeCss.includes('#'), 'Vegetable theme stylesheet is empty');

if (errors.length) {
  console.error(`Vegetable Atlas checks failed (${errors.length} issue(s)):`);
  for (const error of errors) console.error(` - ${error}`);
  process.exitCode = 1;
} else {
  console.log('Vegetable Atlas checks passed.');
  console.log(`  ${records.length.toLocaleString()} catalogue entries (${cropProfiles.length} crop profiles, ${cultivars.length} named cultivar entries, ${cropForms.length} crop-form guides)`);
  console.log(`  ${groups.length} crop groups · ${guides.length} learning guides across ${new Set(guides.map(guide => guide.category)).size} subject areas · ${glossary.length} glossary terms`);
  console.log(`  ${templateFiles.length} EJS templates · ${fs.readdirSync(cssRoot).filter(name => name.endsWith('.css')).length} stylesheets checked`);
}
