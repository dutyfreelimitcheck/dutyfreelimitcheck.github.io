// Runs the 86 checks against the site's own calculation file.
// Use: node tools/run-checks.js
const path = require('path');
const site = require('./folder.js');
const { runAll, count } = require(path.join(site, 'js', 'checks.js'));
const results = runAll(require(path.join(site, 'data', 'test-cases.json')));

const failed = results.filter(r => !r.pass);
failed.forEach(r => console.log(`FAIL ${r.id}, ${r.title}\n  expected ${r.expected}\n  got      ${r.got}`));
for (const group of ['baskets', 'sorting', 'routes']) {
  const those = results.filter(r => r.group === group);
  console.log(`${group}: ${those.filter(r => r.pass).length} of ${those.length} passed`);
}
const n = count(results);
console.log(`${results.length - failed.length} of ${results.length} checks passed. The ${results.length}: ` +
  `${n.official} printed by GOV.UK, ${n['official-service']} from HMRC's published code, ${n.ours} our own.`);
process.exitCode = failed.length ? 1 : 0;
