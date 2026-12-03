export const APP_RELEASE = Object.freeze({
 id: '2026-12-bucket-training-v1', trainingRevision: 2,
 publishedAt: '2026-12-03T21:30:00Z',
 title: 'App update and new training',
 body: 'My 904 Bucket Lists is here. Organize saved experiences, mark them completed, and share a shortlist. See the new training.',
 url: '/training?updates=1'
});
export function releaseEligible(settings, delivered, now = Date.now()) {
 return settings.appUpdates !== false && now >= Date.parse(APP_RELEASE.publishedAt) && now < Date.parse(APP_RELEASE.publishedAt) + 30 * 864e5 && !delivered.has('app-update|' + APP_RELEASE.id);
}
