import { registerSW } from 'virtual:pwa-register';
import { t } from './localization/i18n';
import { h, btn, toast } from './ui/dom';

/**
 * The service worker waits instead of taking over, so a run in progress is never served a mix of old and new files.
 * The player chooses when to reload.
 */
export function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
  const update = registerSW({
    immediate: true,
    onNeedRefresh() {
      const host = document.getElementById('toasts');
      if (!host) return;
      const el = h('div', { class: 'toast in action', role: 'status' }, h('span', {}, t('updateReady')), btn(t('reload'), () => void update(true), { class: 'btn-small' }));
      host.append(el);
    },
    onOfflineReady() {
      toast(t('offlineReady'));
    },
  });
}
