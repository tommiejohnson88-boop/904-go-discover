export const APP_RELEASE = Object.freeze({
 id: '2026-12-neighborhood-coverage-v1', trainingRevision: 6,
 publishedAt: '2026-12-04T08:00:00Z',
 title: 'App update and new training',
 body: 'Explore new neighborhood filters and monitored community calendars. Updated training explains partial coverage and area searches.',
 url: '/training?updates=1'
});
export function releaseEligible(settings, delivered, now = Date.now()) {
 return settings.appUpdates !== false && now >= Date.parse(APP_RELEASE.publishedAt) && now < Date.parse(APP_RELEASE.publishedAt) + 30 * 864e5 && !delivered.has('app-update|' + APP_RELEASE.id);
}
