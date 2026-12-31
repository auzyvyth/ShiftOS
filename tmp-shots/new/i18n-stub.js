const t = (k) => String(k).split('.').pop();
const i18n = { t, language: 'ms', on() {}, off() {}, changeLanguage() {}, use() { return i18n; }, init() {} };
export default i18n;
export const useTranslation = () => ({ t, i18n });
export const Trans = ({ children }) => children ?? null;
export const initReactI18next = { type: '3rdParty', init() {} };
