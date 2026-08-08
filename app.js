document.addEventListener('DOMContentLoaded', () => {
  const dropZone = document.getElementById('dropZone');
  const fileInput = document.getElementById('fileInput');
  const originalCanvas = document.getElementById('originalCanvas');
  const resultCanvas = document.getElementById('resultCanvas');
  const toleranceSlider = document.getElementById('tolerance');
  const toleranceVal = document.getElementById('toleranceVal');
  const edgeBlurSlider = document.getElementById('edgeBlur');
  const edgeBlurVal = document.getElementById('edgeBlurVal');
  const colorPreview = document.getElementById('colorPreview');
  const colorHex = document.getElementById('colorHex');
  const pickColorBtn = document.getElementById('pickColorBtn');
  const removeBtn = document.getElementById('removeBtn');
  const resetBtn = document.getElementById('resetBtn');
  const downloadBtn = document.getElementById('downloadBtn');
  const tabOriginal = document.getElementById('tabOriginal');
  const tabResult = document.getElementById('tabResult');
  const stats = document.getElementById('stats');
  const imgSize = document.getElementById('imgSize');
  const processedInfo = document.getElementById('processedInfo');
  const cursorPos = document.getElementById('cursorPos');
  const colorPickerOverlay = document.getElementById('colorPickerOverlay');
  const themeToggle = document.getElementById('themeToggle');
  const toast = document.getElementById('toast');

  let loadedImage = null;
  let targetColor = { r: 0, g: 0, b: 0 };
  let activeView = 'original';
  let pickingColor = false;
  let toastTimer = null;

  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 1800);
  }

  // ── Theme ──

  themeToggle.addEventListener('click', () => {
    document.documentElement.classList.toggle('dark');
    const isDark = document.documentElement.classList.contains('dark');
    localStorage.setItem('bgremover-theme', isDark ? 'dark' : 'light');
  });

  const savedTheme = localStorage.getItem('bgremover-theme');
  if (savedTheme) {
    document.documentElement.classList.toggle('dark', savedTheme === 'dark');
  }

  // ── Sliders ──

  toleranceSlider.addEventListener('input', () => {
    toleranceVal.textContent = toleranceSlider.value;
  });

  edgeBlurSlider.addEventListener('input', () => {
    edgeBlurVal.textContent = edgeBlurSlider.value;
  });

  // ── File Loading ──

  dropZone.addEventListener('click', () => fileInput.click());

  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('drag-over');
  });

  dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('drag-over');
  });

  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) loadImage(file);
  });

  fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    if (file) loadImage(file);
  });

  function loadImage(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        loadedImage = img;

        originalCanvas.width = img.width;
        originalCanvas.height = img.height;
        const oCtx = originalCanvas.getContext('2d');
        oCtx.drawImage(img, 0, 0);

        resultCanvas.width = img.width;
        resultCanvas.height = img.height;
        const rCtx = resultCanvas.getContext('2d');
        rCtx.drawImage(img, 0, 0);

        dropZone.classList.add('has-image');
        originalCanvas.classList.add('active');
        resultCanvas.classList.remove('active');
        activeView = 'original';

        tabOriginal.classList.add('active');
        tabResult.classList.remove('active');
        originalCanvas.classList.add('checker-bg');

        removeBtn.disabled = false;
        resetBtn.disabled = false;
        downloadBtn.disabled = true;
        stats.classList.remove('visible');
        processedInfo.textContent = '';

        const sizeKB = (file.size / 1024).toFixed(1);
        imgSize.textContent = `${img.width}x${img.height} (${sizeKB}KB)`;

        targetColor = BGRemover.getColorAt(
          oCtx.getImageData(0, 0, img.width, img.height),
          Math.floor(img.width / 2),
          Math.floor(img.height / 2)
        );
        updateColorDisplay();

        showToast('Image loaded');
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  // ── Color Display ──

  function updateColorDisplay() {
    const hex = BGRemover.rgbToHex(targetColor.r, targetColor.g, targetColor.b);
    colorPreview.style.background = hex;
    colorHex.textContent = hex;
  }

  // ── Color Picker ──

  pickColorBtn.addEventListener('click', () => {
    if (!loadedImage) return;
    pickingColor = !pickingColor;
    colorPickerOverlay.classList.toggle('hidden', !pickingColor);
    pickColorBtn.style.borderColor = pickingColor ? 'var(--primary)' : '';
  });

  colorPickerOverlay.addEventListener('click', (e) => {
    if (!pickingColor) return;
    const rect = originalCanvas.getBoundingClientRect();
    const scaleX = originalCanvas.width / rect.width;
    const scaleY = originalCanvas.height / rect.height;
    const x = Math.floor((e.clientX - rect.left) * scaleX);
    const y = Math.floor((e.clientY - rect.top) * scaleY);

    const ctx = originalCanvas.getContext('2d');
    const imageData = ctx.getImageData(0, 0, originalCanvas.width, originalCanvas.height);
    targetColor = BGRemover.getColorAt(imageData, x, y);
    updateColorDisplay();

    pickingColor = false;
    colorPickerOverlay.classList.add('hidden');
    pickColorBtn.style.borderColor = '';
    showToast('Color picked');
  });

  colorPickerOverlay.addEventListener('mousemove', (e) => {
    const rect = originalCanvas.getBoundingClientRect();
    const scaleX = originalCanvas.width / rect.width;
    const scaleY = originalCanvas.height / rect.height;
    const x = Math.floor((e.clientX - rect.left) * scaleX);
    const y = Math.floor((e.clientY - rect.top) * scaleY);
    cursorPos.textContent = `${x}, ${y}`;
  });

  // ── Canvas Click for Color ──

  originalCanvas.addEventListener('click', (e) => {
    if (pickingColor || !loadedImage) return;
    const rect = originalCanvas.getBoundingClientRect();
    const scaleX = originalCanvas.width / rect.width;
    const scaleY = originalCanvas.height / rect.height;
    const x = Math.floor((e.clientX - rect.left) * scaleX);
    const y = Math.floor((e.clientY - rect.top) * scaleY);

    const ctx = originalCanvas.getContext('2d');
    const imageData = ctx.getImageData(0, 0, originalCanvas.width, originalCanvas.height);
    targetColor = BGRemover.getColorAt(imageData, x, y);
    updateColorDisplay();
    showToast('Color selected');
  });

  // ── Remove Background ──

  removeBtn.addEventListener('click', () => {
    if (!loadedImage) return;

    const tolerance = parseInt(toleranceSlider.value);
    const edgeBlur = parseInt(edgeBlurSlider.value);

    const ctx = resultCanvas.getContext('2d');
    ctx.drawImage(loadedImage, 0, 0);

    BGRemover.process(resultCanvas, targetColor, tolerance, edgeBlur, 'global');

    resultCanvas.classList.add('active');
    originalCanvas.classList.remove('active');
    tabResult.classList.add('active');
    tabOriginal.classList.remove('active');
    activeView = 'result';

    downloadBtn.disabled = false;
    stats.classList.add('visible');

    const origSize = new Blob([originalCanvas.toDataURL()]).size;
    const resultSize = new Blob([resultCanvas.toDataURL()]).size;
    const reduction = Math.round((1 - resultSize / origSize) * 100);
    stats.textContent = `-${Math.abs(reduction)}%`;
    processedInfo.textContent = 'Processed';

    resultCanvas.classList.add('checker-bg');
    showToast('Background removed');
  });

  // ── Reset ──

  resetBtn.addEventListener('click', () => {
    if (!loadedImage) return;

    const ctx = resultCanvas.getContext('2d');
    ctx.drawImage(loadedImage, 0, 0);

    originalCanvas.classList.add('active');
    resultCanvas.classList.remove('active');
    tabOriginal.classList.add('active');
    tabResult.classList.remove('active');
    activeView = 'original';

    downloadBtn.disabled = true;
    stats.classList.remove('visible');
    processedInfo.textContent = '';
    showToast('Reset');
  });

  // ── Download ──

  downloadBtn.addEventListener('click', () => {
    if (!loadedImage) return;
    const link = document.createElement('a');
    link.download = 'background-removed.png';
    link.href = resultCanvas.toDataURL('image/png');
    link.click();
    showToast('Downloaded');
  });

  // ── Tabs ──

  tabOriginal.addEventListener('click', () => {
    if (!loadedImage) return;
    originalCanvas.classList.add('active');
    resultCanvas.classList.remove('active');
    tabOriginal.classList.add('active');
    tabResult.classList.remove('active');
    activeView = 'original';
  });

  tabResult.addEventListener('click', () => {
    if (!loadedImage) return;
    resultCanvas.classList.add('active');
    originalCanvas.classList.remove('active');
    tabResult.classList.add('active');
    tabOriginal.classList.remove('active');
    activeView = 'result';
  });
});
