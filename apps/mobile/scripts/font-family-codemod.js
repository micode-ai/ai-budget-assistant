#!/usr/bin/env node
/**
 * ABA-894 codemod: give every text style that sets a literal font size a
 * Montserrat family, so Android/web stop drawing those runs in the system font.
 *
 *   node scripts/font-family-codemod.js            # dry run, prints a report
 *   node scripts/font-family-codemod.js --write    # applies the edits
 *
 * Rule per object literal that has `fontSize` and no `fontFamily`:
 *   - fontWeight 100-400/normal -> regular, 500 -> medium, 600 -> semiBold,
 *     700/800/900/bold -> bold; the fontWeight property is REMOVED (each
 *     Montserrat weight is its own family; a weight on top of it makes web
 *     synthesize a faux bold and lets Android fall back to the system face).
 *   - a ternary of two literal weights becomes a ternary of two families.
 *   - no fontWeight -> regular, BUT only when the style is not used as an
 *     override after another style (`[styles.title, styles.small]`): there a
 *     size-only object inherits the base's family and adding Regular would
 *     thin a bold title. Those are skipped and listed for review.
 * Skipped and listed: objects with a spread (family may come from it), string
 * font sizes (DOM styles), non-literal weights.
 *
 * Shares `analyse()` with src/__tests__/fontFamilyGuard.test.ts.
 */
const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const ROOT = path.resolve(__dirname, '..');
const DIRS = ['app', 'src'];

const WEIGHT_TO_FAMILY = {
  100: 'regular', 200: 'regular', 300: 'regular', 400: 'regular', normal: 'regular',
  500: 'medium', 600: 'semiBold',
  700: 'bold', 800: 'bold', 900: 'bold', bold: 'bold',
};

function listFiles() {
  const out = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name === '__tests__') continue;
        // Android home-screen widgets render through react-native-android-widget,
        // which resolves a family from native assets only; Montserrat is loaded
        // by expo-font and would not be found there.
        if (path.relative(ROOT, full).split(path.sep).join('/') === 'src/widgets') continue;
        walk(full);
      } else if (/\.tsx?$/.test(entry.name) && !/\.(test|spec)\.tsx?$/.test(entry.name) && !entry.name.endsWith('.d.ts')) {
        out.push(full);
      }
    }
  };
  for (const d of DIRS) walk(path.join(ROOT, d));
  return out;
}

function propName(p) {
  if (!p.name) return null;
  if (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) return p.name.text;
  return null;
}

function unwrap(expr) {
  while (expr && (ts.isAsExpression(expr) || ts.isParenthesizedExpression(expr) || ts.isTypeAssertionExpression?.(expr) || ts.isSatisfiesExpression?.(expr))) {
    expr = expr.expression;
  }
  return expr;
}

function literalWeight(expr) {
  const e = unwrap(expr);
  if (!e) return null;
  if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) return WEIGHT_TO_FAMILY[e.text] ?? null;
  if (ts.isNumericLiteral(e)) return WEIGHT_TO_FAMILY[e.text] ?? null;
  return null;
}

/** The key a style object is stored under, when it sits in a styles map. */
function styleKeyOf(obj) {
  const parent = obj.parent;
  if (parent && ts.isPropertyAssignment(parent) && parent.initializer === obj) {
    const container = parent.parent;
    if (container && ts.isObjectLiteralExpression(container)) return propName(parent);
  }
  return null;
}

/** True when `<something>.key` is ever used after another style in the file. */
function usedAsOverride(text, key) {
  const re = new RegExp(`[A-Za-z_$][\\w$]*\\.${key}\\b`, 'g');
  let m;
  while ((m = re.exec(text))) {
    let i = m.index - 1;
    while (i >= 0 && /\s/.test(text[i])) i--;
    const prev = text[i];
    // `style={styles.x}` or `[styles.x` (first in an array) are standalone.
    if (prev === '{' || prev === '[' || prev === '=' || prev === '(') continue;
    if (prev === ',' || prev === '&' || prev === '?' || prev === ':' || prev === '|') return true;
  }
  return false;
}

function isOverrideInline(obj) {
  // An inline object that is not the first element of a style array.
  let node = obj;
  let parent = node.parent;
  while (parent && (ts.isParenthesizedExpression(parent) || ts.isConditionalExpression(parent) || (ts.isBinaryExpression(parent) && parent.right === node))) {
    node = parent;
    parent = parent.parent;
  }
  if (parent && ts.isArrayLiteralExpression(parent)) return parent.elements.indexOf(node) > 0;
  return false;
}

function analyse(file, text) {
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const edits = [];
  const skipped = [];
  const visit = (node) => {
    if (ts.isObjectLiteralExpression(node)) {
      const props = node.properties;
      // Rule 2: `...theme.textStyles.x, fontWeight: '600'` - the spread brings a
      // single-weight family and the weight is synthesized on top of it (faux
      // bold on web). Swap the weight for the matching family, but only when
      // the weight comes AFTER the spread, so the swap still wins over it.
      const spreads = props.filter((p) => ts.isSpreadAssignment(p));
      const weightProp = props.find((p) => ts.isPropertyAssignment(p) && propName(p) === 'fontWeight');
      const familyProp = props.some((p) => (ts.isPropertyAssignment(p) || ts.isShorthandPropertyAssignment(p)) && propName(p) === 'fontFamily');
      if (spreads.length && weightProp && !familyProp && spreads.every((p) => /textStyles/.test(p.expression.getText(sf)))) {
        const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
        const where = `${path.relative(ROOT, file).replace(/\\/g, '/')}:${line}`;
        const fam = literalWeight(weightProp.initializer);
        if (fam && props.indexOf(weightProp) > props.indexOf(spreads[spreads.length - 1])) {
          edits.push({ start: weightProp.getStart(sf), end: weightProp.getEnd(), text: `fontFamily: fontFamilies.${fam}`, where });
        } else {
          skipped.push({ where, reason: fam ? 'fontWeight before textStyles spread' : 'non-literal fontWeight on textStyles spread' });
        }
        ts.forEachChild(node, visit);
        return;
      }
      const fontSize = props.find((p) => ts.isPropertyAssignment(p) && propName(p) === 'fontSize');
      const hasFamily = props.some((p) => (ts.isPropertyAssignment(p) || ts.isShorthandPropertyAssignment(p)) && propName(p) === 'fontFamily');
      if (fontSize && !hasFamily) {
        const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
        const where = `${path.relative(ROOT, file).replace(/\\/g, '/')}:${line}`;
        const sizeInit = unwrap(fontSize.initializer);
        const hasSpread = props.some((p) => ts.isSpreadAssignment(p));
        const weight = props.find((p) => ts.isPropertyAssignment(p) && propName(p) === 'fontWeight');
        if (ts.isStringLiteral(sizeInit) || ts.isTemplateExpression(sizeInit) || ts.isNoSubstitutionTemplateLiteral(sizeInit)) {
          skipped.push({ where, reason: 'string fontSize (DOM style)' });
        } else if (hasSpread) {
          skipped.push({ where, reason: 'spread (family may come from it)' });
        } else if (weight) {
          const w = unwrap(weight.initializer);
          let family = null;
          const single = literalWeight(w);
          if (single) family = `fontFamilies.${single}`;
          else if (ts.isConditionalExpression(w) && literalWeight(w.whenTrue) && literalWeight(w.whenFalse)) {
            family = `${w.condition.getText(sf)} ? fontFamilies.${literalWeight(w.whenTrue)} : fontFamilies.${literalWeight(w.whenFalse)}`;
          }
          if (family) edits.push({ start: weight.getStart(sf), end: weight.getEnd(), text: `fontFamily: ${family}`, where });
          else skipped.push({ where, reason: `non-literal fontWeight: ${w.getText(sf)}` });
        } else {
          const key = styleKeyOf(node);
          if ((key && usedAsOverride(text, key)) || isOverrideInline(node)) {
            skipped.push({ where, reason: `size-only override${key ? ` (${key})` : ''}` });
          } else {
            const at = fontSize.getStart(sf);
            const lineStart = text.lastIndexOf('\n', at - 1) + 1;
            const lead = text.slice(lineStart, at);
            // Own line -> own line with the same indent; inline -> inline.
            const insert = /^\s*$/.test(lead) ? `fontFamily: fontFamilies.regular,\n${lead}` : 'fontFamily: fontFamilies.regular, ';
            edits.push({ start: at, end: at, text: insert, where });
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return { sf, edits, skipped };
}

function ensureImport(text, file) {
  if (/\bfontFamilies\b/.test(text.replace(/fontFamilies\.\w+/g, ''))) {
    // Already declared/imported somewhere (an import or a destructure).
    if (/import[^;]*\bfontFamilies\b[^;]*from/.test(text)) return text;
  }
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  const spec = rel.startsWith('src/theme/') ? './typography' : '@/theme/typography';
  const imports = [...text.matchAll(/^import[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm)];
  const line = `import { fontFamilies } from '${spec}';\n`;
  if (!imports.length) return line + text;
  const last = imports[imports.length - 1];
  const at = last.index + last[0].trimEnd().length;
  return text.slice(0, at) + '\n' + line.trimEnd() + text.slice(at);
}

function main() {
  const write = process.argv.includes('--write');
  let editCount = 0;
  let fileCount = 0;
  const skippedAll = [];
  for (const file of listFiles()) {
    const text = fs.readFileSync(file, 'utf8');
    const { edits, skipped } = analyse(file, text);
    skippedAll.push(...skipped);
    if (!edits.length) continue;
    editCount += edits.length;
    fileCount++;
    if (write) {
      let out = text;
      for (const e of edits.sort((a, b) => b.start - a.start)) out = out.slice(0, e.start) + e.text + out.slice(e.end);
      out = ensureImport(out, file);
      fs.writeFileSync(file, out);
    }
  }
  console.log(`${write ? 'applied' : 'would apply'} ${editCount} edits in ${fileCount} files; skipped ${skippedAll.length}`);
  const byReason = {};
  for (const s of skippedAll) byReason[s.reason.split(':')[0].replace(/ \(.*/, '')] = (byReason[s.reason.split(':')[0].replace(/ \(.*/, '')] || 0) + 1;
  console.log(byReason);
  if (process.argv.includes('--list')) for (const s of skippedAll) console.log(`  ${s.where}  ${s.reason}`);
}

module.exports = { analyse, listFiles, ROOT };
if (require.main === module) main();
