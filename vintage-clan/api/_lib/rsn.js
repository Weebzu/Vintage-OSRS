// RSNs are letters, numbers, spaces, hyphens and underscores, up to 12 characters
const cleanRsn = (name) => String(name || '').replace(/[^A-Za-z0-9 _-]/g, '').trim().slice(0, 12);
const rsnKey = (name) => name.toLowerCase().replace(/[\s_-]+/g, ' ').trim();
const rsnList = (param) => String(param || '').split(',').map(cleanRsn).filter(Boolean).slice(0, 10);

module.exports = { cleanRsn, rsnKey, rsnList };
