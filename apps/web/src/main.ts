import { bootstrapApplication } from '@angular/platform-browser';
import { createLanguagePreference } from './app/core/languages';
import { loadLanguage } from './app/core/load-language';

async function start() {
  await loadLanguage(document, createLanguagePreference(document).value());

  // Imported afterwards, so that no text is evaluated before the translations exist.
  const { appConfig } = await import('./app/app.config');
  const { App } = await import('./app/app');
  await bootstrapApplication(App, appConfig);
}

start().catch((err) => console.error(err));