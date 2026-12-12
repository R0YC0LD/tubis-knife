import '@fontsource/ultra/400.css';
import '@fontsource/chivo/400.css';
import '@fontsource/chivo/700.css';
import '@fontsource/chivo/900.css';
import './style.css';
import Phaser from 'phaser';
import { VIEW_H, VIEW_W } from './config/constants';
import { applyFrameAspect, viewExtra } from './config/viewport';
import { applySettings, installAudioUnlock, saves } from './core/app';
import { t } from './localization/i18n';
import { PlayScene } from './scenes/PlayScene';
import { toast } from './ui/dom';
import { UI } from './ui/screens';
import { registerServiceWorker } from './pwa';

async function boot(): Promise<void> {
  applySettings();
  installAudioUnlock();
  // Text is drawn into canvases, so the fonts must be ready before the first frame.
  try {
    await Promise.race([
      Promise.all([document.fonts.load('40px Ultra'), document.fonts.load('700 20px Chivo'), document.fonts.load('900 20px Chivo')]),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
  } catch {
    /* fall back to system fonts */
  }

  const stage = document.getElementById('stage')!;
  applyFrameAspect(viewExtra());
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: VIEW_W,
    height: VIEW_H,
    backgroundColor: '#101923',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    fps: { smoothStep: false, min: 20 },
    render: { antialias: true, powerPreference: 'high-performance', roundPixels: false },
    input: { activePointers: 2 },
    disableContextMenu: true,
    banner: false,
    scene: [PlayScene],
  });
  (window as unknown as { __tk: unknown }).__tk = { game, saves };

  const ui = new UI(document.getElementById('ui')!);
  game.events.once('ready', () => {
    document.getElementById('loading')?.classList.add('done');
    ui.menu();
    if (saves.source === 'backup') toast(t('restoredBackup'), 4000);
  });
  stage.addEventListener('contextmenu', (e) => e.preventDefault());
  registerServiceWorker();
}

void boot();
