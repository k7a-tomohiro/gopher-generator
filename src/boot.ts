// Entry point. Loads translations before building the UI (so t() calls made at load time in app/ can use them)
import { initAnalytics } from './analytics';
import { initI18n } from './i18n';

initAnalytics();
initI18n().finally(() => import('./app/main'));
