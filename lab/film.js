'use strict';

const still = 'images/slides-home-still.png';
const animation = 'images/slides-home.webp';
const movie = document.getElementById('movie');
const play = document.getElementById('play');
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
function showMovie(running) {
  movie.src = running ? animation : still;
  play.textContent = running ? 'Stop example' : 'Play example';
}
play.hidden = false;
showMovie(!motion.matches);
play.addEventListener('click', () => showMovie(movie.getAttribute('src') !== animation));
motion.addEventListener('change', () => showMovie(!motion.matches));
