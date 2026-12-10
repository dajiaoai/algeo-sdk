export function initializePreviewSize() {
  const preview = document.querySelector('.embed-preview');
  const previewFrame = preview.querySelector('.embed-wrap');
  const previewSize = document.getElementById('previewSize');
  const resizeHandle = preview.querySelector('.resize-handle');
  const presetButtons = document.querySelectorAll('.preview-toolbar button');
  let resizeDrag = null;

  function setPreviewSize(width, height) {
    preview.style.setProperty('--preview-width', Math.max(160, width) + 'px');
    preview.style.setProperty('--preview-height', Math.max(180, height) + 'px');
  }

  for (const button of presetButtons) {
    button.addEventListener('click', () => {
      setPreviewSize(
        Number(button.dataset.width),
        Number(button.dataset.height),
      );
      preview.parentElement.scrollLeft = 0;
    });
  }

  new ResizeObserver(([entry]) => {
    const width = Math.round(entry.contentRect.width);
    const height = Math.round(entry.contentRect.height);
    previewSize.textContent = `${width} × ${height} px`;
    for (const button of presetButtons) {
      const matches =
        Number(button.dataset.width) === width &&
        Number(button.dataset.height) === height;
      button.setAttribute('aria-pressed', String(matches));
    }
  }).observe(previewFrame);

  resizeHandle.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || resizeDrag) {
      return;
    }
    resizeHandle.setPointerCapture(event.pointerId);
    resizeDrag = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      width: previewFrame.clientWidth,
      height: previewFrame.clientHeight,
    };
    preview.classList.add('is-resizing');
  });

  window.addEventListener('pointermove', (event) => {
    if (event.pointerId !== resizeDrag?.pointerId) {
      return;
    }
    setPreviewSize(
      resizeDrag.width + event.clientX - resizeDrag.x,
      resizeDrag.height + event.clientY - resizeDrag.y,
    );
  });

  function finishResize(event) {
    if (event.pointerId !== resizeDrag?.pointerId) {
      return;
    }
    resizeDrag = null;
    preview.classList.remove('is-resizing');
  }

  window.addEventListener('pointerup', finishResize);
  window.addEventListener('pointercancel', finishResize);
  resizeHandle.addEventListener('lostpointercapture', finishResize);

  resizeHandle.addEventListener('keydown', (event) => {
    const offsets = {
      ArrowLeft: [-10, 0],
      ArrowRight: [10, 0],
      ArrowUp: [0, -10],
      ArrowDown: [0, 10],
    };
    if (!Object.hasOwn(offsets, event.key)) {
      return;
    }
    event.preventDefault();
    const [widthOffset, heightOffset] = offsets[event.key];
    setPreviewSize(
      previewFrame.clientWidth + widthOffset,
      previewFrame.clientHeight + heightOffset,
    );
  });
}
