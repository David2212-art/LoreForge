// LoreForge engine. Deterministic: no LLM, no network, no database.
// Same input always gives the same profile. Output is plain ASCII.

function hash(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}
function rng(seed) {
  let a = seed;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- input unwrapping ----------
export function unwrap(raw) {
  let v = raw;
  const keys = ['text', 'requirement', 'requirements', 'requirementText', 'input', 'data', 'content', 'prompt'];
  for (let i = 0; i < 6; i++) {
    if (v && typeof v === 'object') {
      let next;
      for (const k of keys) if (v[k] != null && v[k] !== '') { next = v[k]; break; }
      if (next === undefined) {
        return Object.entries(v)
          .filter(([, x]) => x != null && typeof x !== 'object')
          .map(([k, x]) => `${k}: ${x}`).join('\n');
      }
      v = next; continue;
    }
    if (typeof v === 'string') {
      const s = v.trim();
      if ((s.startsWith('{') && s.endsWith('}')) || (s.startsWith('"') && s.endsWith('"'))) {
        try { v = JSON.parse(s); continue; } catch { /* plain text */ }
      }
      return s;
    }
    break;
  }
  return String(v ?? '').trim();
}

export function ascii(s) {
  return String(s)
    .replace(/[\u2018\u2019\u201B]/g, "'").replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-').replace(/\u2026/g, '...')
    .replace(/[^\x09\x0A\x0D\x20-\x7E]/g, '');
}

// ---------- world data ----------
const NAMESETS = {
  classic: {
    F: ['Seraphine', 'Isolde', 'Maelis', 'Corvina', 'Ysolde', 'Thessaly', 'Lysandra', 'Neriah', 'Vesper', 'Elowen'],
    M: ['Aldric', 'Corwin', 'Thaddeus', 'Evander', 'Garrick', 'Lucan', 'Soren', 'Kaelen', 'Ronan', 'Tobias'],
    L: ['Valcourt', 'Ashmere', 'Blackthorne', 'Dravenmoor', 'Hallowell', 'Ravenscar', 'Thornwick', 'Morvane', 'Eldergrove'],
  },
  future: {
    F: ['Kira', 'Ilya', 'Sable', 'Tamsin', 'Juno', 'Reyna', 'Vera', 'Anika', 'Zara', 'Lenka'],
    M: ['Dax', 'Rook', 'Teo', 'Callum', 'Jaxon', 'Marek', 'Idris', 'Soren', 'Nikos', 'Evander'],
    L: ['Voss', 'Okafor', 'Tanaka', 'Rourke', 'Kessler', 'Moreau', 'Sato', 'Calloway', 'Vance'],
  },
  rugged: {
    F: ['Josie', 'Hattie', 'Marlowe', 'Wren', 'Delia', 'Nell', 'Ruth', 'Tess', 'Callie', 'June'],
    M: ['Jed', 'Silas', 'Hollis', 'Amos', 'Cal', 'Wyatt', 'Ezra', 'Tobias', 'Dutch', 'Rafe'],
    L: ['Marlow', 'Calder', 'Hargrove', 'Pike', 'Boone', 'Garrett', 'Sutter', 'Tolliver', 'Reyes', 'Lowry'],
  },
};

const GENRES = {
  fantasy: { names: 'classic', arcane: 'magic', label: 'Fantasy',
    places: ['the salt-marsh town of Varrow', 'the cliffside city of Hollenmere', 'the border keep of Ashgard', 'the river port of Teln', 'the forest hamlet of Merrowen', 'the high citadel of Caldris'],
    factions: ['the Order of the Pale Lantern', 'the Crown Inquisitors', 'the Guild of Gray Hands', 'the Thornwood Covenant', 'the Iron Synod'],
    tragedies: ['the Winter of Ash', 'the Siege of Caldris', 'the Night of Red Banners', 'the Plague Year'],
    objects: ['a cracked signet ring', 'a hand-bound grimoire', 'a broken sword hilt', 'a child\'s wooden charm', 'a sealed letter never opened'],
    foes: ['the Lord Regent', 'a master inquisitor', 'a former mentor turned zealot', 'a rival heir with a stolen claim'] },
  scifi: { names: 'future', arcane: 'psionic talent', label: 'Science Fiction',
    places: ['Kepler Station', 'the agri-colony of New Haldane', 'the orbital yard at Tessar Ring', 'the mining moon Orsk', 'the capital arcology of Meridian'],
    factions: ['the Concord Navy', 'the Outer Colonies League', 'the Helix Consortium', 'the Free Drifters', 'the Archive Authority'],
    tragedies: ['the Tessar Blackout', 'the Orsk Collapse', 'the Long Quarantine', 'the Fourth Border War'],
    objects: ['a corrupted navigation core', 'a family-issue sidearm', 'a cracked data slate', 'a salvaged ship transponder'],
    foes: ['a fleet admiral with a hidden agenda', 'a Consortium fixer', 'a former crewmate turned informant', 'an AI that never forgot'] },
  cyberpunk: { names: 'future', arcane: 'neural hacking', label: 'Cyberpunk',
    places: ['the lower tiers of the Sprawl', 'Neo-Kowloon Block 9', 'the Eastgate docks', 'the shadow of Spire One'],
    factions: ['Helios-Varga Corporation', 'the Static Collective', 'the Redline Syndicate', 'City Security Division'],
    tragedies: ['the Blackout Riots', 'the Spire One purge', 'the Debt Wars', 'the Black ICE incident'],
    objects: ['a burned-out neural port', 'a stolen corp keycard', 'a cracked cyberdeck', 'a pre-collapse photograph'],
    foes: ['a megacorp executive', 'a rogue AI broker', 'a former partner who sold them out', 'a security chief with a personal grudge'] },
  postapoc: { names: 'rugged', arcane: 'scavenged biotech', label: 'Post-Apocalyptic',
    places: ['the settlement of Dustgate', 'the flooded subway holds', 'the Salt Flats camp', 'the old reservoir town'],
    factions: ['the Rustborn raiders', 'the Seed Keepers', 'the Ash Wardens', 'the Caravan League'],
    tragedies: ['the Dry Winter', 'the burning of Dustgate', 'the Third Sickness', 'the Collapse itself'],
    objects: ['a hand-drawn map to clean water', 'a rusted radio', 'a pre-fall wristwatch', 'a patched gas mask'],
    foes: ['a warlord who hoards water', 'a trusted trader with a double game', 'a prophet of the Seed Keepers', 'a survivor who knows too much'] },
  horror: { names: 'classic', arcane: 'occult practice', label: 'Horror',
    places: ['the fog-bound village of Gallowmere', 'the old Ashby estate', 'the lighthouse town of Crane\'s Rest', 'the sanatorium on Blackwater Hill'],
    factions: ['the Congregation of the Quiet Hour', 'the Ashby family', 'the town council', 'the Society for Unnatural Inquiry'],
    tragedies: ['the winter the lake froze red', 'the fire at the chapel', 'the disappearance of the mill children', 'the Hollow Night'],
    objects: ['a locked music box', 'a stained diary', 'a rosary of black beads', 'a photograph with one face scratched out'],
    foes: ['something that wears a familiar face', 'a charming benefactor with a price', 'the last member of a cult', 'a doctor who does not stop at healing'] },
  steampunk: { names: 'classic', arcane: 'aether engineering', label: 'Steampunk',
    places: ['the airship docks of Brasswick', 'the foundry district of Cinderfall', 'the clocktower city of Gearhaven'],
    factions: ['the Aether Guild', 'the Crown Engineers', 'the Gearwrights\' Union', 'the Smoke Barons'],
    tragedies: ['the Cinderfall boiler explosion', 'the Great Airship Fire', 'the Guild Strike'],
    objects: ['a brass pocket chronometer', 'a half-built automaton', 'a pressure-sealed blueprint tube'],
    foes: ['a Smoke Baron with a monopoly to protect', 'a Crown inspector', 'a former apprentice with better funding', 'a guildmaster who buries accidents'] },
  western: { names: 'rugged', arcane: 'folk charms', label: 'Western',
    places: ['Dry Creek', 'the railroad town of Calder Junction', 'the Red Mesa ranch', 'the silver camp of Hollis Gulch'],
    factions: ['the Calder Railroad Company', 'the Marlow gang', 'the territorial marshals', 'the Mesa settlers'],
    tragedies: ['the Hollis Gulch cave-in', 'the range war', 'the burning of the Red Mesa ranch', 'the drought of \'87'],
    objects: ['a dented pocket watch', 'a wanted poster', 'a father\'s revolver', 'a letter from the territorial office'],
    foes: ['a railroad baron', 'a corrupt marshal', 'a gang leader who once called them family', 'a land agent with forged papers'] },
  historical: { names: 'classic', arcane: 'forbidden learning', label: 'Historical',
    places: ['a river-port town', 'a walled provincial capital', 'a monastery in the hills', 'the merchant quarter of the capital'],
    factions: ['the royal court', 'the merchant guild', 'the local church', 'a rival noble house'],
    tragedies: ['the famine winter', 'the sack of the town', 'the succession dispute', 'the plague year'],
    objects: ['a signet ring', 'a bundle of letters', 'a family sword', 'a pressed flower in a prayer book'],
    foes: ['a court favorite', 'a bishop with long memory', 'a creditor who owns half the town', 'a cousin who wants the inheritance'] },
  modern: { names: 'rugged', arcane: 'uncanny talent', label: 'Contemporary',
    places: ['a mid-sized rust-belt city', 'a coastal tourist town', 'a university suburb', 'a cramped city apartment block'],
    factions: ['a powerful local family', 'a rival firm', 'the police department', 'a tight-knit community'],
    tragedies: ['the factory closure', 'the family\'s financial collapse', 'the accident', 'a scandal that went public'],
    objects: ['a voicemail never deleted', 'a shoebox of old photographs', 'a set of keys to a house no longer theirs', 'a cracked phone'],
    foes: ['a boss with leverage', 'a family member who keeps score', 'an old friend with a different version of the past', 'a reporter who will not let go'] },
};

const GENRE_RX = [
  ['cyberpunk', /cyberpunk|neon|megacorp|netrunner|cyberdeck|implant/],
  ['steampunk', /steampunk|clockwork|airship|brass goggles/],
  ['postapoc', /post-?apocal|wasteland|apocalypse|fallout|after the collapse/],
  ['scifi', /sci-?fi|science fiction|space|starship|galaxy|alien|android|colony|interstellar/],
  ['western', /western|frontier|outlaw|gunslinger|sheriff|saloon/],
  ['horror', /horror|haunted|eldritch|cosmic horror|cult|vampire|werewolf|ghost/],
  ['fantasy', /fantasy|mage|wizard|magic|dragon|\belf\b|\belves\b|kingdom|realm|sorcer|witch|knight|royal|noble|warlock|paladin|necromancer/],
  ['historical', /historical|victorian|medieval|renaissance|ancient|samurai|feudal|regency/],
];

const ROLES = [
  [/mage|wizard|sorcer|witch|warlock|enchant|necromancer|summoner|psychic/, 'arcane'],
  [/knight|warrior|soldier|fighter|mercenary|paladin|guard|gladiator|sniper/, 'martial'],
  [/thief|rogue|assassin|spy|smuggler|con artist|pickpocket|infiltrat/, 'stealth'],
  [/healer|medic|doctor|cleric|priest|alchemist|herbalist|nurse|surgeon/, 'medicine'],
  [/scholar|scientist|researcher|archivist|professor|engineer|inventor|mechanic|student/, 'intellect'],
  [/ranger|hunter|scout|tracker|pilot|explorer|sailor|captain/, 'wilderness'],
  [/king|queen|prince|princess|lord|lady|ruler|heir|commander|general|mayor|chief/, 'command'],
  [/bard|singer|actor|performer|artist|musician|dancer|poet/, 'performance'],
  [/detective|investigator|inspector|journalist|reporter|sleuth/, 'investigation'],
  [/hacker|techie|netrunner|programmer|decker/, 'tech'],
];

const SKILLS = {
  martial: ['disciplined close-quarters combat', 'reading an opponent\'s intent before they move', 'holding a line when others break', 'field tactics and terrain sense', 'endurance well beyond what others expect'],
  stealth: ['moving unseen and unheard', 'reading people and exploiting what they want', 'forgery and false identities', 'locks, traps and quiet entries', 'knowing exactly when to walk away'],
  medicine: ['treating wounds under pressure', 'knowing which remedies and poisons are two sides of one coin', 'staying calm when others panic', 'reading symptoms others miss', 'earning trust from frightened strangers'],
  intellect: ['solving problems from first principles', 'a near-total recall of what ${he} has studied', 'building or repairing almost anything', 'spotting patterns hidden in noise', 'cross-referencing obscure sources'],
  wilderness: ['tracking and navigation in hostile terrain', 'surviving on almost nothing', 'steady nerves under real danger', 'reading weather, wildlife and people', 'making a camp or a vehicle serve as a fortress'],
  command: ['presence that quiets a room', 'a trained eye for politics and leverage', 'delegating and inspiring loyalty', 'public speaking and negotiation', 'knowing the cost of every order given'],
  performance: ['holding a crowd in the palm of ${his} hand', 'mimicry and disguise through performance', 'gathering rumor and secrets in every audience', 'an instinct for the emotional truth of a moment', 'talking ${his} way out of anything'],
  investigation: ['noticing the detail that does not belong', 'patient interrogation', 'following money, paper and gossip', 'reconstructing events from scraps', 'unshakeable persistence'],
  tech: ['breaking systems that were built to be unbreakable', 'building tools out of scrap and stolen code', 'covering ${his} digital tracks', 'social engineering', 'staying three moves ahead of countermeasures'],
  survival: ['improvising with whatever is at hand', 'sensing danger early', 'stubborn resilience', 'bargaining from a position of weakness', 'knowing which fights are not worth having'],
};

const TRAITS = {
  enigmatic: 'reveals little and lets silence do the talking, so others fill the gaps with their own theories',
  guarded: 'keeps people at arm\'s length and tests anyone who gets close',
  brooding: 'carries the past visibly, drifting into long, heavy silences',
  charming: 'disarms people quickly with warmth and wit, and knows exactly how well it works',
  cheerful: 'meets hardship with humor, though the brightness has a breaking point',
  ruthless: 'will do what is necessary and does not pretend otherwise',
  cunning: 'plans several steps ahead and treats every conversation as a chess match',
  gentle: 'quietly kind to the vulnerable, even when it costs something',
  reckless: 'acts before the consequences are weighed and is often right by luck',
  stoic: 'absorbs pain without comment and is slow to show fear or joy',
  sarcastic: 'uses dry humor as armor and as a weapon',
  proud: 'cannot bear to be pitied and will not ask for help until it is almost too late',
  shy: 'hangs back in company, observing, and speaks only when it matters',
  loyal: 'once committed, will follow a person or cause well past good sense',
  paranoid: 'sees patterns of betrayal everywhere, and has been proven right often enough to keep doing it',
  curious: 'cannot leave a locked door or an unanswered question alone',
  rebellious: 'bristles at authority and instinctively tests every rule',
  honorable: 'holds to a personal code even when it is inconvenient or dangerous',
  cynical: 'expects the worst of institutions and is quietly surprised by individual kindness',
  haunted: 'is followed by one memory that returns at the worst moments',
  ambitious: 'measures every opportunity by how far it can climb',
  playful: 'treats tension as an invitation for mischief',
  calm: 'stays level in a crisis, which others find either reassuring or unnerving',
  fierce: 'protective and intense, with a temper that arrives faster than reason',
  patient: 'is willing to wait years for the right moment',
  restless: 'cannot stay in one place or one plan for long',
  idealistic: 'still believes things could be better, and is willing to be hurt for it',
  manipulative: 'steers people with small nudges and selective truths',
  secretive: 'keeps compartments within compartments, even from allies',
  obsessive: 'fixes on a single goal until nothing else registers',
};
const TRAIT_KEYS = Object.keys(TRAITS);
const TONE_RX = {
  enigmatic: /mysterious|enigmatic|elusive|cryptic/, guarded: /guarded|distant|aloof|cold|reserved/, brooding: /brooding|moody|melancholy|somber|tragic/,
  charming: /charming|charismatic|suave|smooth/, cheerful: /cheerful|optimistic|upbeat|bubbly|sunny/, ruthless: /ruthless|merciless|brutal|cruel/,
  cunning: /cunning|clever|scheming|crafty|sly|calculating/, gentle: /gentle|kind|soft|compassionate|caring/, reckless: /reckless|impulsive|daring|wild/,
  stoic: /stoic|stern|unflinching/, sarcastic: /sarcastic|snarky|witty|dry humou?r/, proud: /proud|arrogant|haughty|vain/, shy: /shy|timid|quiet|introverted/,
  loyal: /loyal|devoted|faithful/, paranoid: /paranoid|suspicious|distrustful/, curious: /curious|inquisitive|nosy/, rebellious: /rebellious|defiant|rebel/,
  honorable: /honou?rable|noble-hearted|principled|righteous/, cynical: /cynical|jaded|bitter/, haunted: /haunted|tormented|troubled/, ambitious: /ambitious|driven|determined/,
  playful: /playful|mischievous|goofy/, calm: /calm|composed|serene/, fierce: /fierce|ferocious|protective/, patient: /patient/, restless: /restless|wanderer/,
  idealistic: /idealistic|hopeful|naive/, manipulative: /manipulative/, secretive: /secretive/, obsessive: /obsessive|obsessed/,
};

const MOTIVES = [
  ['revenge', /reveng|vengeance|avenge|make .* pay|retribution/],
  ['redemption', /redempt|atone|atonement|make amends|guilt/],
  ['power', /power|throne|rule|conquer|domina|control/],
  ['freedom', /freedom|escape|break free|liberat|independen/],
  ['protect', /protect|save (?:her|his|their|my)|family|sibling|sister|brother|daughter|son\b|love/],
  ['knowledge', /knowledge|truth|discover|answers|understand|uncover|learn/],
  ['survival', /surviv|stay alive|endure/],
  ['justice', /justice|right the wrong|expose|corrupt|fair/],
  ['legacy', /legacy|prove|worthy|name back|restore|reclaim|honou?r of/],
  ['belonging', /belong|home|acceptance|accepted|find a place/],
];
const MOTIVE_TEXT = {
  revenge: (t) => ({ want: `to make those who destroyed ${t.p} life pay in kind`, need: 'to learn that vengeance cannot return what was taken', cost: `${t.p} chance at a quiet, ordinary life` }),
  redemption: (t) => ({ want: 'to undo, or at least answer for, one terrible mistake', need: `to forgive ${t.r} before anyone else will`, cost: `the comfort of ${t.p} self-image` }),
  power: (t) => ({ want: 'to hold enough power that no one can ever decide ' + t.p + ' fate again', need: 'to see that control and safety are not the same thing', cost: `the trust of everyone ${t.s} would have called a friend` }),
  freedom: (t) => ({ want: `to escape the life and the debts that were assigned to ${t.o}`, need: 'to choose something rather than only flee something', cost: `every bond ${t.s} ${t.has} not yet had the courage to keep` }),
  protect: (t) => ({ want: 'to keep one person (or a few) safe from the world', need: `to accept that ${t.s} cannot shield anyone from every harm`, cost: `${t.p} own safety, and perhaps ${t.p} conscience` }),
  knowledge: (t) => ({ want: 'to uncover a truth that others have buried', need: 'to decide what the truth is for, and who it will hurt', cost: `${t.p} relationships and, eventually, ${t.p} peace of mind` }),
  survival: (t) => ({ want: 'to stay alive and keep ' + t.p + ' people alive', need: 'to find something worth surviving for', cost: `${t.p} willingness to be gentle` }),
  justice: (t) => ({ want: 'to expose a wrong the powerful have rewritten as lawful', need: 'to see where justice ends and anger begins', cost: `${t.p} reputation, ${t.p} allies and possibly ${t.p} life` }),
  legacy: (t) => ({ want: `to restore or prove ${t.p} name and what it should have meant`, need: 'to define worth on ' + t.p + ' own terms', cost: `the years ${t.s} spend chasing a name instead of living` }),
  belonging: (t) => ({ want: 'to find a place and a people that will not ask ' + t.o + ' to be smaller', need: 'to stop auditioning for acceptance', cost: `parts of ${t.o}self ${t.s} hides to fit in` }),
};

const ORIGINS = [
  ['fallen', /fallen noble|disgraced|ruined (?:house|family)|noble family|aristocra|royal|nobility|heir/],
  ['orphan', /orphan|abandoned|foundling|raised by strangers/],
  ['exile', /exile|banish|outcast|cast out|refugee/],
  ['military', /soldier|military|army|war veteran|legion|barracks/],
  ['humble', /poor|street|slum|commoner|peasant|farm|working[- ]class|village/],
  ['cult', /cult|sect|brotherhood|raised by .*order|temple-raised/],
];

const CLAUSE_STOP = /\b(?:and|but|who|while|though)\b.*$/i;

// ---------- analysis ----------
const KEYMAP = {
  name: 'name', character: 'name', age: 'age', gender: 'gender', sex: 'gender', pronouns: 'gender',
  genre: 'genre', setting: 'setting', world: 'setting', lore: 'setting', story: 'setting',
  role: 'role', class: 'role', occupation: 'role', archetype: 'role',
  motivation: 'motivation', goal: 'motivation', ambition: 'motivation',
  secret: 'secret', tone: 'tone', personality: 'tone', traits: 'tone',
  premise: 'premise', concept: 'premise', idea: 'premise', notes: 'notes',
  background: 'origin', origin: 'origin', family: 'origin',
};

function analyze(text) {
  const f = {}; const free = [];
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z ]{3,16})\s*[:=]\s*(.+)$/);
    if (m && KEYMAP[m[1].trim().toLowerCase()]) {
      const k = KEYMAP[m[1].trim().toLowerCase()];
      f[k] = f[k] ? f[k] + '; ' + m[2].trim() : m[2].trim();
    } else if (line.trim()) free.push(line.trim());
  }
  const all = (free.join(' ') + ' ' + Object.values(f).join(' ')).trim();
  const low = all.toLowerCase();
  const p = { all, low, fields: f };

  // genre
  const gsrc = (f.genre || '').toLowerCase() + ' ' + low;
  p.genre = 'fantasy';
  let found = false;
  for (const [g, rx] of GENRE_RX) if (rx.test(gsrc)) { p.genre = g; found = true; break; }
  if (!found) p.genre = /\b(city|office|school|college|apartment|today|modern|contemporary)\b/.test(low) ? 'modern' : 'fantasy';
  p.dark = /dark|grim|gothic|bleak|noir|tragic|horror|brutal/.test(gsrc);

  // gender
  const cnt = (rx) => (low.match(rx) || []).length;
  const fc = cnt(/\b(female|woman|girl|she|her|hers|lady|daughter|princess|queen|mother|sister)\b/g);
  const mc = cnt(/\b(male|man|boy|he|him|his|son|prince|king|father|brother|lord)\b/g);
  const nc = cnt(/\b(nonbinary|non-binary|enby|they\/them|genderless|agender)\b/g);
  p.g = nc > 0 && nc >= Math.max(fc, mc) ? 'n' : fc > mc ? 'f' : mc > fc ? 'm' : null;

  // age
  let age = null;
  if (f.age && /\d+/.test(f.age)) age = parseInt(f.age.match(/\d+/)[0], 10);
  if (age == null) {
    const m = low.match(/(\d{1,3})[\s-]*(?:years?|yrs?)[\s-]*old/) || low.match(/\baged?\s+(\d{1,3})\b/) || low.match(/\b(\d{1,3})[- ]year/);
    if (m) age = parseInt(m[1], 10);
  }
  if (age == null) {
    if (/teen/.test(low)) age = 16; else if (/elderly|old man|old woman|ancient|aged veteran/.test(low)) age = 68;
    else if (/\b(child|kid|boy|girl)\b/.test(low)) age = 11;
  }
  p.age = age != null ? Math.max(5, Math.min(age, 900)) : null;

  // name
  const nm = text.match(/\b(?:named|called|name is)\s+([A-Z][\w'-]+(?:\s+[A-Z][\w'-]+)?)/);
  p.name = f.name ? f.name.split(/[;,]/)[0].trim() : (nm ? nm[1] : null);

  // role
  p.roleLabel = null; p.rolePool = 'survival';
  const rsrc = (f.role || '').toLowerCase() || low;
  for (const [rx, pool] of ROLES) {
    const m = rsrc.match(rx);
    if (m) { p.rolePool = pool; p.roleLabel = f.role ? f.role : m[0]; break; }
  }
  if (!p.roleLabel) p.roleLabel = f.role || 'wanderer';
  p.roleLabel = p.roleLabel.replace(/^\w/, (c) => c.toUpperCase());

  // traits from tone words
  p.tone = [];
  const tsrc = ((f.tone || '') + ' ' + low).toLowerCase();
  for (const [k, rx] of Object.entries(TONE_RX)) if (rx.test(tsrc)) p.tone.push(k);

  // motive
  p.motive = null;
  const msrc = (f.motivation || '') ? f.motivation.toLowerCase() : low;
  for (const [k, rx] of MOTIVES) if (rx.test(msrc)) { p.motive = k; break; }
  if (!p.motive && f.motivation) for (const [k, rx] of MOTIVES) if (rx.test(low)) { p.motive = k; break; }

  // origin
  p.origin = null;
  const osrc = ((f.origin || '') + ' ' + low).toLowerCase();
  for (const [k, rx] of ORIGINS) if (rx.test(osrc)) { p.origin = k; break; }

  // clauses lifted from the brief
  const sec = (f.secret || '') || ((all.match(/secretly\s+([^.;\n]+)/i) || [])[1] || '');
  p.secretClause = sec.replace(CLAUSE_STOP, '').replace(/[.,;\s]+$/, '').trim();
  const forb = all.match(/forbidden\s+[a-z]+/i);
  p.forbidden = forb ? forb[0].toLowerCase() : null;
  const hasM = [...all.matchAll(/\b(?:has|wields|possesses|carries)\s+((?:a|an|the)?\s*[a-z][^.,;\n]{2,40})/gi)].slice(0, 2);
  p.hasPhrases = hasM.map((m) => m[1].replace(CLAUSE_STOP, '').trim()).filter((x) => x && !(p.forbidden && x.toLowerCase().includes(p.forbidden.replace('forbidden ', ''))));
  p.setting = f.setting || '';
  const STOPW = /^(The|She|He|They|It|In|At|A|An|This|That|Her|His|Their|Create|Give|Make|When|After|Before|While|But|And)\b/;
  const ctx = p.setting + ' ' + (f.notes || '');
  p.anchors = [...new Set(ctx.match(/\b[A-Z][\w-]{2,}(?:\s+(?:of\s+)?[A-Z][\w-]+)?/g) || [])].filter((x) => !STOPW.test(x)).slice(0, 5);
  const pm = p.setting.match(/\b(?:in|at|near|from|across|beyond|within|around)\s+(?:the\s+)?([A-Z][\w-]+(?:\s+(?:of\s+)?[A-Z][\w-]+)?)/);
  const ORG = /corporation|order|guild|house|council|church|league|company|empire|clan|syndicate|army|navy|court|crown|collective|consortium|union/i;
  p.placeAnchor = pm && !ORG.test(pm[1]) ? pm[1] : (p.anchors.find((x) => !ORG.test(x)) || null);
  p.factionAnchor = p.anchors.find((x) => /corporation|order|guild|house|council|church|league|company|empire|kingdom|clan|syndicate|army|navy|court|crown|collective|consortium|union/i.test(x)) || null;
  return p;
}

// ---------- generation ----------
export function helpMessage() {
  return ascii([
    'LORE FORGE - input needed',
    '-----',
    'I could not find enough detail to build a character. Send a premise of a sentence or more, for example:',
    '',
    '  Create a mysterious 24-year-old female mage for a dark fantasy story. She comes from a fallen noble family, has forbidden magic and secretly seeks revenge against the royal family.',
    '',
    'Optional labelled lines (all optional): Name, Age, Gender, Genre, Role, Setting / Existing lore, Motivation, Secret, Tone / traits, Notes.',
  ].join('\n'));
}

export function generate(raw) {
  const text = unwrap(raw);
  if (text.replace(/\s+/g, ' ').length < 12) return helpMessage();
  const p = analyze(text);
  const R = rng(hash(p.low.replace(/\s+/g, ' ')));
  const pick = (a) => a[Math.floor(R() * a.length)];
  const take = (a, n) => { const c = a.slice(); const o = []; while (o.length < n && c.length) o.push(c.splice(Math.floor(R() * c.length), 1)[0]); return o; };
  const G = GENRES[p.genre];
  const NS = NAMESETS[G.names];

  const g = p.g || pick(['f', 'm', 'n']);
  const t = g === 'f' ? { S: 'She', s: 'she', o: 'her', p: 'her', is: 'is', has: 'has', v: 's', gl: 'female' }
    : g === 'm' ? { S: 'He', s: 'he', o: 'him', p: 'his', is: 'is', has: 'has', v: 's', gl: 'male' }
    : { S: 'They', s: 'they', o: 'them', p: 'their', is: 'are', has: 'have', v: '', gl: 'non-binary' };
  const fill = (s) => s.replace(/\$\{he\}/g, t.s).replace(/\$\{his\}/g, t.p);

  const usedFirst = new Set();
  const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);
  const fn = () => { const pool = g === 'f' ? NS.F : g === 'm' ? NS.M : NS.F.concat(NS.M); for (let i = 0; i < 12; i++) { const c = pick(pool); if (!usedFirst.has(c)) { usedFirst.add(c); return c; } } return pick(pool); };
  const ln = () => pick(NS.L);
  const name = p.name || `${fn()} ${ln()}`;
  usedFirst.add(name.split(' ')[0]);
  const first = name.split(' ')[0];
  const surname = name.split(' ').slice(1).join(' ') || ln();
  const age = p.age != null ? p.age : 19 + Math.floor(R() * 24);

  const place = p.placeAnchor || pick(G.places);
  const faction = p.factionAnchor || pick(G.factions);
  const tragedy = pick(G.tragedies);
  const object = pick(G.objects);
  const foe = pick(G.foes);
  const origin = p.origin || pick(['humble', 'outcast_fam', 'wealthy', 'wanderer', 'military', 'orphan']);
  const motiveKey = p.motive || pick(Object.keys(MOTIVE_TEXT));
  const M = MOTIVE_TEXT[motiveKey](t);

  // traits
  const traitKeys = p.tone.slice(0, 4);
  for (const k of take(TRAIT_KEYS.filter((x) => !traitKeys.includes(x)), 6)) { if (traitKeys.length >= 5) break; traitKeys.push(k); }
  const SK = { ...SKILLS, arcane: [`${G.arcane} learned in secret`, `reading residue, wards and omens of ${G.arcane}`, `ritual discipline and control of ${G.arcane}`, `improvised ${G.arcane} when cornered`, `deep knowledge of dangerous theory`] };
  const skills = take(SK[p.rolePool].map(fill), 4);
  const extraSkill = (p.hasPhrases[0] ? `${p.hasPhrases[0]} (from the brief)` : null);

  const L = [];
  const H = (s) => { L.push('', `=== ${s} ===`, ''); };
  const B = (s) => L.push('- ' + s);
  const P = (s) => L.push(s);

  // 1 snapshot
  L.push('LORE FORGE - CHARACTER PROFILE', '-----');
  P(`Name: ${name}`);
  P(`Age: ${age}   Gender: ${t.gl}   Role: ${p.roleLabel}`);
  P(`Genre: ${p.dark ? 'Dark ' : ''}${G.label}`);
  P(`Core drive: ${motiveKey}`);
  P(`Defining traits: ${traitKeys.slice(0, 3).join(', ')}`);
  const brief = [];
  if (p.forbidden) brief.push(`forbidden element - ${p.forbidden}`);
  if (p.secretClause) brief.push(`secret - ${p.secretClause}`);
  for (const h of p.hasPhrases) brief.push(`has - ${h}`);
  if (p.setting) brief.push(`setting - ${p.setting.slice(0, 100).replace(/\s+/g, ' ')}`);
  if (brief.length) P(`Brief as understood: ${brief.join('; ')}.`);

  // 2 origins
  H('[1] ORIGINS AND FAMILY');
  const parentLine = pick([
    `${t.p[0].toUpperCase() + t.p.slice(1)} mother kept the household together through silence and routine; ${t.p} father was a man of sudden absences and unfinished promises.`,
    `${t.p[0].toUpperCase() + t.p.slice(1)} father taught ${t.o} everything practical; ${t.p} mother left ${t.o} with the questions that never stopped.`,
    `${t.p[0].toUpperCase() + t.p.slice(1)} grandmother raised ${t.o}, because both parents were taken by ${tragedy} in different ways.`,
    `Both parents were respected and feared in equal measure, and ${first} inherited the fear without the respect.`,
  ]);
  const originText = {
    fallen: `${first} was born into the house of ${surname}, once among the most respected families near ${place}. Then ${tragedy} came, and the family was stripped of title, lands and protection. ${first} grew up watching grandeur turn into debt and quiet humiliation, learning early that a name can be taken away faster than it was given.`,
    orphan: `${first} never knew a full family. ${t.S} was found in ${place} in the aftermath of ${tragedy}, and was raised by whoever would feed ${t.o}: a succession of strangers, a ${pick(['kindly baker', 'tired caretaker', 'wary cousin', 'harsh foster master'])}, and finally ${faction}. Home was always something other people had.`,
    exile: `${first} was born far from the place ${t.s} would later call home. After ${tragedy}, the family was driven out of ${place} and never allowed back. ${first} grew up in borrowed rooms, always aware of the border between where ${t.s} was and where ${t.s} should have been.`,
    military: `${first} grew up in a household bound to ${faction}. ${t.p[0].toUpperCase() + t.p.slice(1)} childhood ran on rank, drills and unspoken rules, and when ${tragedy} struck ${place}, ${t.s} learned that the chain of command does not protect everyone equally.`,
    humble: `${first} was born into an ordinary, hard-working family in ${place}. There was never much money and never much spare time, but there was a stubborn kind of pride. ${cap(tragedy)} took away what little cushion they had, and ${first} learned how thin the line is between making do and going under.`,
    outcast_fam: `${first} grew up in a family nobody in ${place} would sit beside. Whispers followed them for years after ${tragedy}, and ${first} learned to read a room by how quickly it went quiet.`,
    wealthy: `${first} was raised in comfort in ${place}, close to ${faction}, with every door opened in advance. The comfort came with strings, and ${tragedy} showed ${t.o} who was holding them.`,
    wanderer: `${first} had no single home. The family moved from ${place} to wherever work or danger took them, and ${tragedy} turned a habit of moving into a habit of running.`,
    cult: `${first} was raised inside ${faction}, taught that its way was the only way. When ${tragedy} fractured the group, ${t.s} was old enough to see the truth and too young to know what to do about it.`,
  }[origin] || '';
  P(originText);
  P(parentLine);
  P(`Upbringing: ${pick(['strict and watchful', 'neglected but free', 'privileged but lonely', 'cramped, noisy and affectionate', 'quiet, formal and fearful'])}. ${first} ${pick(['learned to listen before speaking', 'learned to hide anything valuable', 'learned to take care of younger children', 'learned that being useful is a form of safety'])}.`);
  if (p.setting) P(`World tie-in: this origin is written to sit inside your setting ("${p.setting.slice(0, 140).replace(/\s+/g, ' ')}"). Swap the invented place and event names for your own (see section [11]).`);

  // 3 personality
  H('[2] PERSONALITY');
  for (const k of traitKeys) B(`${k[0].toUpperCase() + k.slice(1)}: ${first} ${TRAITS[k]}.`);
  P('');
  P(`Mannerisms: ${first} ${pick(['turns an object over in ' + t.p + ' hands when thinking', 'always sits facing the door', 'speaks softly when angry and loudly when afraid', 'touches ' + object.replace(/^an? /, 'the ') + ' when lying', 'answers questions with questions when cornered'])}.`);
  P(`Voice: ${pick(['measured and precise, with the occasional dry aside', 'quick and clipped, as if time were always short', 'warm on the surface, careful underneath', 'formal, even in anger', 'plain-spoken, with sudden bursts of poetry'])}.`);
  P(`Small contradiction: ${first} ${pick(['is generous with strangers but stingy with trust', 'is fearless in a fight but dreads small talk', 'talks about the future constantly but refuses to plan for it', 'despises ceremony yet keeps a private ritual every night'])}.`);

  // 4 motivation
  H('[3] MOTIVATION AND AMBITION');
  P(`What ${first} wants: ${M.want}.`);
  P(`What ${first} needs (and does not yet see): ${M.need}.`);
  P(`What it may cost: ${M.cost}.`);
  P(`Long-term ambition: ${pick(['to be the author of one decisive act that history cannot ignore', 'to build a life that cannot be taken apart', 'to be remembered correctly', 'to leave something standing after ' + t.s + ' ' + t.is + ' gone'])}.`);

  // 5 abilities
  H('[4] ABILITIES, STRENGTHS, WEAKNESSES, FEARS');
  P('Strengths:');
  for (const s of skills.slice(0, 3)) B(s[0].toUpperCase() + s.slice(1));
  if (extraSkill) B(extraSkill[0].toUpperCase() + extraSkill.slice(1));
  B(`Resilience: ${pick(['has survived worse than ' + t.s + ' lets on', 'recovers from setbacks faster than anyone expects', 'has a talent for being underestimated'])}`);
  P('Weaknesses:');
  const weaks = take(['trusts no one fully, which makes ' + t.o + ' hard to help', 'carries grudges long past their usefulness', 'takes on burdens alone and breaks under them in private', 'cannot resist a debt, a dare or a mystery', 'will risk everything for one person, and everyone knows it', 'hides in competence instead of facing feelings', 'is too proud to retreat', 'underestimates how much ' + t.s + ' ' + t.is + ' needed by others'], 3);
  for (const w of weaks) B(`${first} ${w}.`);
  P('Fears:');
  const fears = take(['being powerless to stop something terrible happening again', 'becoming exactly the person who ruined ' + t.p + ' life', 'being known completely and found wanting', 'dying unfinished, with the real task undone', 'a particular place, sound or smell tied to ' + tragedy, 'that the cause ' + t.s + ' gave everything for was never worth it'], 3);
  for (const x of fears) B(`${first} fears ${x}.`);

  // 6 secrets
  H('[5] SECRETS');
  const secrets = [];
  if (p.secretClause) secrets.push(`The known secret (from your brief): ${p.secretClause}. Decide who can discover it, and what ${t.s} would do to stop them.`);
  else secrets.push(`${first} is hiding that ${t.s} ${pick(['already knows who is responsible for ' + tragedy, 'once made a deal that cannot be undone', 'is not who ' + t.s + ' claims to be', 'has kept something stolen that rightfully belongs to someone else'])}.`);
  if (p.forbidden) secrets.push(`The ${p.forbidden.replace('forbidden ', '')} ${t.s} uses is forbidden for a reason: ${pick(['it takes something from ' + t.o + ' each time it is used', 'it is traceable by those who hunt it', 'it answers to someone else', 'it was not learned honestly'])}.`);
  secrets.push(`${first} keeps ${object} close. Only ${t.s} knows what it really means: ${pick(['it is proof of something that would topple a powerful person', 'it belonged to someone ' + t.s + ' failed to save', 'it is a promise ' + t.s + ' has not yet kept', 'it is a key to something not yet found'])}.`);
  secrets.push(`${pick(['An ally', 'A trusted friend', 'A family member'])} has been feeding ${faction} information about ${first}, and ${first} half-knows.`);
  secrets.slice(0, 4).forEach((s, i) => B(s));

  // 7 timeline
  H('[6] DEFINING EVENTS');
  const aa = [0.1, 0.28, 0.5, 0.74, 0.92].map((x) => Math.max(1, Math.round(age * x)));
  for (let i = 1; i < aa.length; i++) if (aa[i] <= aa[i - 1]) aa[i] = aa[i - 1] + 1;
  const mentor = `${fn()} ${ln()}`, rival = `${fn()} ${ln()}`, ally = `${fn()}`, lost = `${fn()}`;
  const betrayer = pick([mentor, ally, 'a trusted friend', 'a family member']);
  const events = [
    `${cap(tragedy)} reaches ${place}. ${first} loses ${pick(['a home', 'a parent', 'a sibling', 'the last sense of safety'])} and learns what silence after a disaster feels like.`,
    `The first sign of ${t.p} gift appears: ${skills[0]}, ${pick(['noticed by a mentor', 'revealed by accident, with costly consequences', 'sharpened through stubborn self-teaching done in secret'])}.`,
    `A betrayal: ${betrayer === 'a trusted friend' || betrayer === 'a family member' ? betrayer : betrayer + ' (once trusted)'} sells out ${first} to ${faction}, and ${t.s} lose${t.v} ${pick(['a place to belong', 'a shot at a normal life', 'an entire year', 'the last of ' + t.p + ' innocence'])}.`,
    `${first} makes a defining choice: ${pick(['to run rather than fight', 'to take the dangerous path rather than the safe one', 'to protect a stranger at great cost', 'to bury the truth for someone else\'s sake'])}. Everything after ${pick(['grows from', 'echoes', 'circles back to'])} that decision.`,
    `${object[0].toUpperCase() + object.slice(1)} comes into ${t.p} hands, and with it a path that leads straight to ${foe}. This is where the present story begins.`,
  ];
  events.forEach((e, i) => B(`Age ${aa[i]}: ${cap(e)}`));

  // 8 relationships
  H('[7] RELATIONSHIPS AND RIVALRIES');
  B(`Mentor - ${mentor}: ${pick(['taught ' + first + ' what others would not, and asked for loyalty in return', 'saw ' + first + ' clearly and never said so out loud', 'vanished the day ' + first + ' needed them most', 'is both a source of wisdom and a source of old wounds'])}.`);
  B(`Ally - ${ally}: ${pick(['the one person ' + first + ' lets see ' + t.p + ' tired face', 'a stubborn optimist who refuses to give up on ' + first, 'a practical partner with a different moral compass, and a useful one', 'bound to ' + first + ' by a debt neither will name'])}.`);
  B(`Rival - ${rival}: ${pick(['equal in skill and opposite in values, always one step behind or ahead', 'was once a friend and now keeps score', 'wants exactly what ' + first + ' wants, by worse methods', 'represents the person ' + first + ' could have become'])}.`);
  B(`The one lost - ${lost}: ${pick(['gone, but still shaping every choice ' + first + ' makes', 'alive, but out of reach, and ' + first + ' does not know how to mend it', 'believed dead; there is evidence otherwise'])}.`);
  B(`Antagonist - ${foe}: ${pick(['is the reason ' + first + ' cannot rest', 'does not know ' + first + ' exists yet, which is the only advantage ' + first + ' has', 'sees ' + first + ' as a loose end', 'once offered ' + first + ' a place, and ' + first + ' refused'])}.`);
  B(`Institutional pressure - ${faction}: ${pick([first + ' is wanted, owned or silenced', 'a file on ' + first + ' is nearly complete', 'protection is on offer, at a price', 'opinion is divided over what to do about ' + first])}.`);

  // 9 internal conflicts
  H('[8] INTERNAL CONFLICTS');
  B(`Want vs need: ${first} pursues the goal (${M.want}), while the harder task waiting ahead is ${M.need}.`);
  B(`Loyalty vs self: protecting the people ${t.s} loves means keeping them in the dark, and ${first} knows the dark has a cost.`);
  B(`Past vs future: every step forward means leaving ${pick(['a grave', 'a promise', 'a name', 'a version of ' + t.o + 'self'])} behind.`);
  B(`Means vs ends: ${first} has crossed a line once already. The question is whether ${t.s} will cross the next.`);

  // 10 arc
  H('[9] CHARACTER ARC');
  P(`Act 1 - The Mask: ${first} ${pick(['keeps moving, keeps quiet', 'plays a part that is convenient and safe', 'refuses every offer of help'])} while working toward one aim: ${M.want}. Early successes feel like proof that ${t.s} can do it alone.`);
  P(`Act 2 - The Cracks: ${first}'s plan collides with people ${t.s} did not expect to care about. A secret surfaces, and ${rival} or ${foe} uses it. ${first} must choose between the goal and a person.`);
  P(`Act 3 - The Choice: at the point of maximum cost, ${first} faces the ${p.forbidden ? 'forbidden ' + p.forbidden.replace('forbidden ', '') : 'last compromise'} that would finish it. What ${t.s} decide${t.v} defines who ${t.s} become${t.v}.`);
  P('Possible endings:');
  B(`Redemptive: ${first} lets go of the original aim, takes on the harder lesson (${M.need}), and builds something new.`);
  B(`Tragic: ${first} gets exactly what ${t.s} wanted and finds that ${M.cost} was the real price.`);
  B(`Ambiguous: ${first} walks away changed, but the story leaves open whether ${t.s} chose rightly.`);
  P(`Growth signposts: ${first} first accepts help; later, ${t.s} tells someone a truth voluntarily; finally, ${t.s} chooses a person over the plan.`);

  // 11 hooks
  H('[10] STORY HOOKS');
  const hooks = [
    `Someone arrives bearing ${object}, claiming it belonged to ${first}'s family, and demands to know what ${first} did with the rest.`,
    `${rival} is spotted in the one place ${first} cannot be seen, and a rumor spreads that ${first} is the cause of what happens next.`,
    `${cap(faction)} makes ${first} an offer: everything ${t.s} ever wanted, in return for one small thing.`,
    `A survivor of ${tragedy} turns up with a version of events that contradicts ${first}'s most basic memory.`,
    `${first}'s secret is discovered by the worst possible person, who chooses not to use it yet.`,
  ];
  hooks.forEach((h, i) => B(h));

  // 12 adaptation
  H('[11] ADAPTATION NOTES');
  P(`Names used (swap any that do not fit your lore): place - ${place}; faction - ${faction}; event - ${tragedy}; object - ${object}; antagonist - ${foe}; mentor - ${mentor}; rival - ${rival}.`);
  if (p.anchors.length) P(`Names found in your setting text: ${p.anchors.join(', ')}. Suggested use: tie the strongest of these to ${first}'s origin event and to the antagonist, so the profile attaches to existing canon.`);
  P('To fit an existing world: replace the invented names above, align the origin event with a real moment in your timeline, and give the antagonist the face of an existing power.');
  P(`To use as a standalone start: ${first} works as a protagonist in a story that opens at the Age ${aa[4]} event.`);
  P('');
  P('-----');
  P('End of profile. Generated deterministically: identical requirements produce an identical profile.');
  return ascii(L.join('\n'));
}
