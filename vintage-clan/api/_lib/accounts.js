const supabase = require('./supabase');
const { rsnKey } = require('./rsn');

// A member's accounts are every RSN Butterbot links to their Discord, plus site alts Staff have approved.
// The main is the Butterbot RSN that isn't on the roster's alt list.
async function linkedAccounts() {
  const [{ data: bot }, { data: site }, { data: hidden }] = await Promise.all([
    supabase.from('member_accounts').select('rsn, discord_user_id').not('discord_user_id', 'is', null),
    supabase.from('member_alts').select('rsn, discord_user_id').eq('status', 'approved'),
    supabase.from('roster_alts').select('rsn'),
  ]);
  const altNames = new Set((hidden || []).map((a) => rsnKey(a.rsn)));
  return [
    ...(bot || []).map((a) => ({ ...a, alt: altNames.has(rsnKey(a.rsn)), added: false })),
    ...(site || []).map((a) => ({ ...a, alt: true, added: true })),
  ];
}

function accountsOf(all, discordId) {
  const mine = all.filter((a) => a.discord_user_id === discordId);
  const main = mine.find((a) => !a.alt) || mine[0];
  return mine.map((a) => ({ rsn: a.rsn, main: a === main, added: a.added }));
}

module.exports = { linkedAccounts, accountsOf };
