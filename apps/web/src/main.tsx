import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/caveat';
import '@fontsource-variable/inter';
import { render } from 'preact';
import { App } from './app';
import './style.css';
import { soignerLesTextes } from './typographie';

const chemin = window.location.pathname;
const racine = document.getElementById('app');

document.documentElement.classList.toggle('dark', chemin === '/tele');
document.documentElement.classList.toggle('tele', chemin === '/tele');

soignerLesTextes();

if (racine) {
    render(<App chemin={chemin} />, racine);
}
