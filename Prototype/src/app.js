import { init, S } from './state.js?v=3';
import { initToday } from './today.js?v=24';

const shell = document.getElementById('study-shell');
const map = (async () => {
  const response = await fetch('data/map.json');
  if (!response.ok) throw new Error('Could not open the reserve map');
  return response.json();
})();

try {
  const data = await map;
  await init(data);
  const query = new URLSearchParams(location.search);
  if (query.has('demo') && query.get('avatar')) {
    S.avatar = query.get('avatar');
    S.name = query.get('name') || 'Kesi';
  }
  initToday(data, query);
} catch (error) {
  const heading = document.createElement('h1');
  heading.textContent = 'Could not open Serengeti';
  const message = document.createElement('p');
  message.textContent = error.message;
  const retry = document.createElement('button');
  retry.textContent = 'Try again';
  retry.onclick = () => location.reload();
  shell.replaceChildren(heading, message, retry);
}
