export const APP_RELEASE = Object.freeze({
 id: '2026-12-sharing-install-v1', trainingRevision: 5,
 publishedAt: '2026-12-04T00:00:00Z',
 title: 'App update and new training',
 body: 'Sharing now stays inside 904 Go Discover. Create voting invites for listings, and help friends install the app. Updated training explains how.',
 url: '/training?updates=1'
});
export function releaseEligible(settings, delivered, now = Date.now()) {
 return settings.appUpdates !== false && now >= Date.parse(APP_RELEASE.publishedAt) && now < Date.parse(APP_RELEASE.publishedAt) + 30 * 864e5 && !delivered.has('app-update|' + APP_RELEASE.id);
}
