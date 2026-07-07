export function createOverlay(container) {
  const el = document.createElement('div');
  el.className = 'overlay hidden';
  container.appendChild(el);

  function render({ title, score, highScore, showRestart = true, showMenu = true, showResume = false }) {
    el.innerHTML = '';

    const card = document.createElement('div');
    card.className = 'overlay-card';

    const titleEl = document.createElement('h2');
    titleEl.className = 'overlay-title';
    titleEl.textContent = title;
    card.appendChild(titleEl);

    if (typeof score === 'number') {
      const scoreEl = document.createElement('p');
      scoreEl.className = 'overlay-score';
      scoreEl.textContent = `Score: ${score}`;
      card.appendChild(scoreEl);
    }

    if (typeof highScore === 'number') {
      const highEl = document.createElement('p');
      highEl.className = 'overlay-high-score';
      highEl.textContent = `High score: ${highScore}`;
      card.appendChild(highEl);
    }

    const actions = document.createElement('div');
    actions.className = 'overlay-actions';

    if (showResume) {
      const resumeBtn = document.createElement('button');
      resumeBtn.type = 'button';
      resumeBtn.className = 'overlay-btn overlay-btn-primary';
      resumeBtn.textContent = 'Resume (P)';
      resumeBtn.addEventListener('click', () => el.dispatchEvent(new CustomEvent('resume')));
      actions.appendChild(resumeBtn);
    }

    if (showRestart) {
      const restartBtn = document.createElement('button');
      restartBtn.type = 'button';
      restartBtn.className = showResume ? 'overlay-btn' : 'overlay-btn overlay-btn-primary';
      restartBtn.textContent = 'Restart (Enter)';
      restartBtn.addEventListener('click', () => el.dispatchEvent(new CustomEvent('restart')));
      actions.appendChild(restartBtn);
    }

    if (showMenu) {
      const menuBtn = document.createElement('button');
      menuBtn.type = 'button';
      menuBtn.className = 'overlay-btn';
      menuBtn.textContent = 'Menu';
      menuBtn.addEventListener('click', () => el.dispatchEvent(new CustomEvent('menu')));
      actions.appendChild(menuBtn);
    }

    card.appendChild(actions);
    el.appendChild(card);
    el.classList.remove('hidden');
  }

  function hide() {
    el.classList.add('hidden');
    el.innerHTML = '';
  }

  function onRestart(cb) {
    el.addEventListener('restart', cb);
  }

  function onMenu(cb) {
    el.addEventListener('menu', cb);
  }

  function onResume(cb) {
    el.addEventListener('resume', cb);
  }

  function destroy() {
    el.remove();
  }

  return { render, hide, onRestart, onMenu, onResume, destroy };
}
