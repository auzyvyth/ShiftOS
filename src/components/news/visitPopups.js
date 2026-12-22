// PROFILE-ASK (owner, 2026-12-20): "never show two pop-ups in one visit".
// One record per page load (a visit) of which pop-ups have shown, for pop-ups that cannot see each
// other through props:
//   - the seller panels (SalesmanPremium / SalesmanLite) mark 'panel' when any of their news,
//     renewal or welcome pop-ups opens;
//   - the app-wide survey and usage consent hosts (App.jsx) mark 'survey' / 'consent' when they open,
//     and do not open after the missing fields pop-up ('profile_fields') showed;
//   - the missing fields pop-up (ProfileFieldsAsk.jsx) opens only when NOTHING has shown yet.
// A reload or a new app open starts a new visit, which is what "visit" means everywhere else here.
const shown = new Set();
export const markPopupShown = (name = 'panel') => { shown.add(name); };
export const popupShownThisVisit = (name) => (name ? shown.has(name) : shown.size > 0);
