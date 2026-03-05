/**
 * Neural Network Image Classifier
 * ─────────────────────────────────────────────────────────────────
 * Tecnologías: p5.js · ml5.js · MobileNet
 * Autor: Jorge Yahir González Segura — Algoritmos Inteligentes
 * Flujo:
 *   1. setup()  → inicializa el clasificador + listener del input archivo.
 *   2. El usuario sube una imagen → handleFileUpload() muestra la vista
 *      previa en un <img> HTML y carga la p5.Image para clasificar.
 *   3. gotResult() traduce etiquetas al español y las muestra con barras
 *      de progreso Bootstrap animadas.
 */

// ── Variables globales ────────────────────────────────────────────────────────
let classifier;           // Instancia del clasificador ml5 MobileNet
let isModelReady = false; // true cuando MobileNet terminó de cargarse

// ── setup() de p5.js ─────────────────────────────────────────────────────────
function setup() {
  // No necesitamos canvas de p5; la vista previa es un <img> HTML.
  noCanvas();

  // Inicializar MobileNet; onModelReady se llama cuando el modelo está listo.
  classifier = ml5.imageClassifier('MobileNet', onModelReady);

  // Escuchar cambios en el input de archivo
  document.getElementById('imageUpload').addEventListener('change', handleFileUpload);
}

// ── Callback: modelo listo ────────────────────────────────────────────────────
function onModelReady() {
  isModelReady = true;
  console.log('✅ MobileNet cargado correctamente.');

  // Actualizar badge e instrucción en la interfaz
  const badge      = document.getElementById('status-badge');
  const statusText = document.getElementById('status-text');

  badge.className   = 'badge bg-success';
  badge.innerHTML   = '<i class="bi bi-check-circle me-1"></i>Modelo listo';
  statusText.textContent = 'Sube una imagen para iniciar la clasificación.';
}

// ── Manejador de subida de archivo ───────────────────────────────────────────
function handleFileUpload(event) {
  const file = event.target.files[0];
  if (!file) return;

  // Evitar clasificar si el modelo aún no cargó
  if (!isModelReady) {
    alert('⏳ El modelo aún se está cargando. Por favor espera un momento.');
    return;
  }

  // Crear URL temporal para la vista previa y para p5
  const objectURL = URL.createObjectURL(file);

  // Actualizar estado mientras se procesa
  setStatus('warning', '<i class="bi bi-hourglass-split me-1"></i>Procesando…',
            'Cargando imagen y preparando clasificación…');

  // ── 1. Mostrar vista previa en el <img> HTML (siempre funciona) ────────
  const previewEl = document.getElementById('preview-image');
  previewEl.src = objectURL;
  document.getElementById('canvas-wrapper').classList.remove('d-none');

  // ── 2. Cargar la imagen con p5 para clasificarla con ml5 ──────────────
  loadImage(
    objectURL,
    (loadedImg) => {
      // Mostrar sección de resultados con spinner de carga
      document.getElementById('predictions').innerHTML = `
        <div class="text-center py-3">
          <div class="spinner-border text-info" role="status">
            <span class="visually-hidden">Clasificando…</span>
          </div>
          <p class="text-secondary mt-2 mb-0 small">Analizando con MobileNet…</p>
        </div>`;
      document.getElementById('results-wrapper').classList.remove('d-none');

      // ── 3. Clasificar la imagen con MobileNet ──────────────────────────
      classifier.classify(loadedImg, gotResult);
    },
    (err) => {
      console.error('Error al cargar la imagen:', err);
      setStatus('danger', '<i class="bi bi-x-circle me-1"></i>Error',
                'No se pudo cargar la imagen. Intenta con otro archivo.');
    }
  );
}

// ── Traducción al español vía MyMemory API (gratuita, sin clave) ─────────────
async function traducirAlEspanol(texto) {
  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(texto)}&langpair=en|es`;
    const res  = await fetch(url);
    const data = await res.json();
    // MyMemory devuelve la traducción en responseData.translatedText
    const traduccion = data?.responseData?.translatedText;
    // Si la respuesta es válida y no es un error, usarla; si no, mantener original
    return (traduccion && data.responseStatus === 200) ? traduccion : texto;
  } catch {
    return texto; // fallback: mostrar en inglés si la API falla
  }
}

// ── Callback: resultados de clasificación ────────────────────────────────────
async function gotResult(error, results) {
  if (error) {
    console.error('❌ Error al clasificar:', error);
    document.getElementById('predictions').innerHTML = `
      <div class="alert alert-danger mb-0">
        <i class="bi bi-x-circle me-2"></i>Error al clasificar la imagen.
      </div>`;
    return;
  }

  console.log('🔍 Predicciones:', results);

  // Actualizar estado
  setStatus('success', '<i class="bi bi-check-circle me-1"></i>Clasificación completa',
            `Top ${Math.min(3, results.length)} predicciones mostradas.`);

  // ── Tomar las 3 mejores predicciones ─────────────────────────────────────
  const top3 = results.slice(0, 3);

  // Colores Bootstrap para primer, segundo y tercer lugar
  const barColors = ['bg-info', 'bg-primary', 'bg-secondary'];

  // ── Traducir todas las etiquetas en paralelo ──────────────────────────────
  // MobileNet devuelve etiquetas compuestas (ej: "tabby, tabby cat"); usamos la primera parte
  const labelsEN = top3.map(r => r.label.split(',')[0].trim());
  const labelsES = await Promise.all(labelsEN.map(traducirAlEspanol));

  // ── Construir HTML con etiquetas traducidas y barras de progreso ──────────
  let html = '';
  top3.forEach((result, i) => {
    const pct  = (result.confidence * 100).toFixed(1);
    const icon = i === 0
      ? '<i class="bi bi-trophy-fill text-warning me-2"></i>'
      : `<span class="text-secondary me-2">#${i + 1}</span>`;

    html += `
      <div class="mb-4">
        <div class="d-flex justify-content-between align-items-center mb-1">
          <span class="result-label fw-semibold">${icon}${labelsES[i]}</span>
          <span class="result-confidence">${pct}%</span>
        </div>
        <!-- Barra de Bootstrap: comienza en 0% y anima hasta el valor real -->
        <div class="progress" role="progressbar"
             aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
          <div class="progress-bar ${barColors[i]}"
               style="width: 0%"
               data-target="${pct}">
          </div>
        </div>
      </div>`;
  });

  document.getElementById('predictions').innerHTML = html;

  // Activar animación de las barras en el siguiente frame de pintado
  requestAnimationFrame(() => {
    document.querySelectorAll('.progress-bar[data-target]').forEach(bar => {
      bar.style.width = bar.dataset.target + '%';
    });
  });
}

// ── Utilidad: actualizar badge + texto de estado ─────────────────────────────
function setStatus(type, badgeHTML, message) {
  const badge      = document.getElementById('status-badge');
  const statusText = document.getElementById('status-text');

  // Mapeo de tipo a clase de Bootstrap
  const classMap = {
    success : 'badge bg-success',
    warning : 'badge bg-warning text-dark',
    danger  : 'badge bg-danger',
    info    : 'badge bg-info text-dark',
  };

  badge.className   = classMap[type] || 'badge bg-secondary';
  badge.innerHTML   = badgeHTML;
  statusText.textContent = message;
}
