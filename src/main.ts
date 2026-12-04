export const APP_NAME = 'Fe16N2 Literature Map';

if (typeof document !== 'undefined') {
  const title = document.querySelector('#app-title');
  if (title) title.textContent = APP_NAME;
}
