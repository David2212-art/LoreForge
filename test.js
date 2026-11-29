import { generate, unwrap } from './lore.js';
import assert from 'node:assert';

const brief = 'Create a mysterious 24-year-old female mage for a dark fantasy story. She comes from a fallen noble family, has forbidden magic and secretly seeks revenge against the royal family. Give her a compelling history and motivations.';
const out = generate(brief);
for (const s of ['CHARACTER PROFILE', '[1] ORIGINS', '[3] MOTIVATION', '[5] SECRETS', '[6] DEFINING EVENTS', '[7] RELATIONSHIPS', '[9] CHARACTER ARC', '[10] STORY HOOKS', '[11] ADAPTATION']) {
  assert(out.includes(s), 'missing ' + s);
}
assert(out.includes('Age: 24'), 'age');
assert(out.includes('revenge'), 'motive');
assert(out.includes('fallen') || out.includes('stripped of title'), 'origin');
assert(generate(brief) === out, 'deterministic');
assert(/^[\x09\x0A\x0D\x20-\x7E]*$/.test(out), 'ascii only');
assert(generate(JSON.stringify({ text: brief })) === out, 'wrapped');
assert(generate({ requirement: { text: brief } }) === out, 'nested object');
assert(unwrap('{"text":"{\\"text\\":\\"hi there friend\\"}"}') === 'hi there friend', 'double wrap');
assert(generate('hi').includes('input needed'), 'help');
const sf = generate('Name: Kira Voss\nAge: 31\nGenre: cyberpunk\nRole: hacker\nMotivation: justice\nSecret: she sold out her crew once\nSetting: Neo-Kowloon under Helios-Varga Corporation');
assert(sf.includes('Kira Voss') && sf.includes('Cyberpunk') && sf.includes('Neo'), 'structured');
console.log(out);
console.log('\n\nALL TESTS PASSED');
