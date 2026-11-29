// Constante editable para el enlace de pago PRO (Stripe Payment Link, Gumroad, LemonSqueezy, etc.)
const PRO_CHECKOUT_URL = "#proximamente";
const PRO_ACTIVATION_CODE = "PDF2026";
const FREE_MAX_FILES = 3;
const FREE_MAX_PAGES = 10;

// Configurar worker de pdf.js
if (window.pdfjsLib) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
}

const TOOLS = {
  "pdf-to-word": {
    title: "PDF a Word (.docx)",
    hint: "Extrae el texto por páginas del PDF y genera un .docx descargable al instante.",
    accept: ".pdf,application/pdf",
    formats: "Formatos aceptados: .pdf",
    multiple: true,
    btnText: "Convertir a Word (.docx)"
  },
  "word-to-pdf": {
    title: "Word (.docx) a PDF",
    hint: "Convierte documentos .docx a un PDF limpio descargable.",
    accept: ".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    formats: "Formatos aceptados: .docx",
    multiple: true,
    btnText: "Convertir a PDF"
  },
  "merge-pdf": {
    title: "Unir PDFs",
    hint: "Arrastra varios PDFs, reordénalos con ↑ ↓ y fusiónalos en uno solo.",
    accept: ".pdf,application/pdf",
    formats: "Formatos aceptados: .pdf (múltiples)",
    multiple: true,
    btnText: "Unir y descargar PDF"
  },
  "img-to-pdf": {
    title: "Imágenes (JPG/PNG) a PDF",
    hint: "Convierte varias fotos en un único documento PDF tamaño A4.",
    accept: "image/jpeg,image/png,.jpg,.jpeg,.png",
    formats: "Formatos aceptados: .jpg, .jpeg, .png",
    multiple: true,
    btnText: "Crear PDF A4"
  }
};

let currentTool = "pdf-to-word";
let filesQueue = [];
let isPro = localStorage.getItem("pdfrapido_pro") === "1";

// DOM
const toolCards = document.querySelectorAll(".tool-card");
const activeToolTitle = document.getElementById("activeToolTitle");
const activeToolHint = document.getElementById("activeToolHint");
const dropZone = document.getElementById("dropZone");
const fileInput = document.getElementById("fileInput");
const dropFormats = document.getElementById("dropFormats");
const fileList = document.getElementById("fileList");
const btnClearFiles = document.getElementById("btnClearFiles");
const btnProcess = document.getElementById("btnProcess");
const statusBox = document.getElementById("statusBox");

const planStatusBadge = document.getElementById("planStatusBadge");
const planStatusDesc = document.getElementById("planStatusDesc");
const proModal = document.getElementById("proModal");
const proCheckoutLink = document.getElementById("proCheckoutLink");
const proCodeForm = document.getElementById("proCodeForm");
const proCodeInput = document.getElementById("proCodeInput");
const proCodeMsg = document.getElementById("proCodeMsg");

proCheckoutLink.href = PRO_CHECKOUT_URL;

function updateProUI() {
  if (isPro) {
    planStatusBadge.textContent = "Plan PRO Activo";
    planStatusBadge.classList.add("is-pro");
    planStatusDesc.textContent = "Procesamiento por lotes ilimitado y sin límite de páginas.";
    document.getElementById("btnOpenProTop").textContent = "✓ PRO Activo";
    document.getElementById("btnOpenProBanner").classList.add("hidden");
  } else {
    planStatusBadge.textContent = "Plan Gratuito";
    planStatusBadge.classList.remove("is-pro");
    planStatusDesc.textContent = `Hasta ${FREE_MAX_FILES} archivos por operación y máx. ${FREE_MAX_PAGES} páginas por archivo.`;
  }
}

function setStatus(msg, type = "info") {
  statusBox.textContent = msg;
  statusBox.className = "status-box";
  if (type === "error") statusBox.classList.add("is-error");
  if (type === "success") statusBox.classList.add("is-success");
  statusBox.classList.remove("hidden");
}

function clearStatus() {
  statusBox.classList.add("hidden");
}

function selectTool(toolKey) {
  currentTool = toolKey;
  filesQueue = [];
  clearStatus();
  toolCards.forEach((c) => c.classList.toggle("active", c.dataset.tool === toolKey));
  const cfg = TOOLS[toolKey];
  activeToolTitle.textContent = cfg.title;
  activeToolHint.textContent = cfg.hint;
  fileInput.accept = cfg.accept;
  fileInput.multiple = cfg.multiple;
  dropFormats.textContent = cfg.formats;
  btnProcess.textContent = cfg.btnText;
  renderFileList();
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(2)} MB`;
}

function addFiles(newFiles) {
  clearStatus();
  const incoming = Array.from(newFiles);
  if (!isPro && filesQueue.length + incoming.length > FREE_MAX_FILES) {
    setStatus(
      `El plan gratuito permite hasta ${FREE_MAX_FILES} archivos por operación. Desbloquea PRO por 1,99 € para lotes ilimitados.`,
      "error"
    );
    openProModal();
    return;
  }
  filesQueue.push(...incoming);
  renderFileList();
}

function renderFileList() {
  fileList.innerHTML = "";
  btnClearFiles.classList.toggle("hidden", filesQueue.length === 0);
  btnProcess.disabled = filesQueue.length === 0;

  filesQueue.forEach((file, idx) => {
    const li = document.createElement("li");
    li.className = "file-item";

    const info = document.createElement("div");
    info.className = "file-info";
    info.innerHTML = `<span class="file-name">${file.name}</span><span class="file-size">${formatBytes(file.size)}</span>`;

    const actions = document.createElement("div");
    actions.className = "file-actions";

    if (currentTool === "merge-pdf" || currentTool === "img-to-pdf") {
      const up = document.createElement("button");
      up.className = "icon-btn";
      up.type = "button";
      up.textContent = "↑";
      up.title = "Subir";
      up.disabled = idx === 0;
      up.onclick = () => {
        [filesQueue[idx - 1], filesQueue[idx]] = [filesQueue[idx], filesQueue[idx - 1]];
        renderFileList();
      };

      const down = document.createElement("button");
      down.className = "icon-btn";
      down.type = "button";
      down.textContent = "↓";
      down.title = "Bajar";
      down.disabled = idx === filesQueue.length - 1;
      down.onclick = () => {
        [filesQueue[idx + 1], filesQueue[idx]] = [filesQueue[idx], filesQueue[idx + 1]];
        renderFileList();
      };
      actions.append(up, down);
    }

    const del = document.createElement("button");
    del.className = "icon-btn";
    del.type = "button";
    del.textContent = "✕";
    del.title = "Quitar";
    del.onclick = () => {
      filesQueue.splice(idx, 1);
      renderFileList();
    };
    actions.appendChild(del);

    li.append(info, actions);
    fileList.appendChild(li);
  });
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function checkPageLimit(pageCount, filename) {
  if (!isPro && pageCount > FREE_MAX_PAGES) {
    openProModal();
    throw new Error(
      `"${filename}" tiene ${pageCount} páginas. El plan gratuito permite máx. ${FREE_MAX_PAGES} páginas por archivo.`
    );
  }
}

async function processPdfToWord() {
  const { Document, Packer, Paragraph, HeadingLevel } = window.docx;

  for (const file of filesQueue) {
    const buf = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
    checkPageLimit(pdf.numPages, file.name);

    const children = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const content = await page.getTextContent();
      const pageText = content.items.map((item) => item.str).join(" ").trim();

      children.push(
        new Paragraph({
          text: `Página ${p}`,
          heading: HeadingLevel.HEADING_2
        }),
        new Paragraph({
          text: pageText || "(Página sin texto seleccionable)"
        })
      );
    }

    const doc = new Document({
      sections: [{ properties: {}, children }]
    });
    const blob = await Packer.toBlob(doc);
    const outName = file.name.replace(/\.pdf$/i, "") + ".docx";
    downloadBlob(blob, outName);
  }
}

async function processWordToPdf() {
  for (const file of filesQueue) {
    const buf = await file.arrayBuffer();
    const result = await mammoth.convertToHtml({ arrayBuffer: buf });

    const container = document.createElement("div");
    container.style.cssText =
      "font-family: Arial, sans-serif; color: #111; padding: 24px; line-height: 1.5; max-width: 760px;";
    container.innerHTML = result.value || "<p>(Documento vacío)</p>";

    const outName = file.name.replace(/\.docx$/i, "") + ".pdf";
    await html2pdf()
      .set({
        margin: 12,
        filename: outName,
        image: { type: "jpeg", quality: 0.96 },
        html2canvas: { scale: 2 },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" }
      })
      .from(container)
      .save();
  }
}

async function processMergePdf() {
  if (filesQueue.length < 2) {
    throw new Error("Añade al menos 2 archivos PDF para poder unirlos.");
  }
  const { PDFDocument } = window.PDFLib;
  const merged = await PDFDocument.create();

  for (const file of filesQueue) {
    const buf = await file.arrayBuffer();
    const src = await PDFDocument.load(buf);
    checkPageLimit(src.getPageCount(), file.name);
    const pages = await merged.copyPages(src, src.getPageIndices());
    pages.forEach((page) => merged.addPage(page));
  }

  const bytes = await merged.save();
  downloadBlob(new Blob([bytes], { type: "application/pdf" }), "PDFRapido_Unido.pdf");
}

async function processImgToPdf() {
  const { PDFDocument } = window.PDFLib;
  const pdfDoc = await PDFDocument.create();
  const A4_W = 595.28;
  const A4_H = 841.89;
  const MARGIN = 24;

  for (const file of filesQueue) {
    const buf = await file.arrayBuffer();
    let img;
    if (file.type === "image/png" || /\.png$/i.test(file.name)) {
      img = await pdfDoc.embedPng(buf);
    } else {
      img = await pdfDoc.embedJpg(buf);
    }

    const page = pdfDoc.addPage([A4_W, A4_H]);
    const maxW = A4_W - MARGIN * 2;
    const maxH = A4_H - MARGIN * 2;
    const scale = Math.min(maxW / img.width, maxH / img.height);
    const w = img.width * scale;
    const h = img.height * scale;

    page.drawImage(img, {
      x: (A4_W - w) / 2,
      y: (A4_H - h) / 2,
      width: w,
      height: h
    });
  }

  const bytes = await pdfDoc.save();
  downloadBlob(new Blob([bytes], { type: "application/pdf" }), "PDFRapido_Imagenes_A4.pdf");
}

async function handleProcess() {
  if (filesQueue.length === 0) return;
  btnProcess.disabled = true;
  setStatus("Procesando localmente en tu navegador...", "info");

  try {
    if (currentTool === "pdf-to-word") await processPdfToWord();
    else if (currentTool === "word-to-pdf") await processWordToPdf();
    else if (currentTool === "merge-pdf") await processMergePdf();
    else if (currentTool === "img-to-pdf") await processImgToPdf();

    setStatus("¡Listo! Tu descarga se ha iniciado al instante.", "success");
  } catch (err) {
    setStatus(err?.message || "Ocurrió un error al procesar el archivo.", "error");
  } finally {
    btnProcess.disabled = filesQueue.length === 0;
  }
}

// Modal PRO
function openProModal() {
  proCodeMsg.textContent = "";
  proModal.classList.remove("hidden");
}

function closeProModal() {
  proModal.classList.add("hidden");
}

document.getElementById("btnOpenProTop").addEventListener("click", openProModal);
document.getElementById("btnOpenProBanner").addEventListener("click", openProModal);
document.getElementById("btnOpenProFooter").addEventListener("click", openProModal);
document.getElementById("btnCloseModal").addEventListener("click", closeProModal);
proModal.addEventListener("click", (e) => {
  if (e.target === proModal) closeProModal();
});

proCodeForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const code = proCodeInput.value.trim().toUpperCase();
  if (code === PRO_ACTIVATION_CODE) {
    isPro = true;
    localStorage.setItem("pdfrapido_pro", "1");
    updateProUI();
    proCodeMsg.style.color = "#6ee7b7";
    proCodeMsg.textContent = "¡Licencia PRO activada! Ya tienes procesamiento ilimitado.";
    setTimeout(closeProModal, 900);
  } else {
    proCodeMsg.style.color = "#fca5a5";
    proCodeMsg.textContent = "Código no válido. Verifica tu código de activación.";
  }
});

// Eventos UI
toolCards.forEach((card) => {
  card.addEventListener("click", () => selectTool(card.dataset.tool));
});

dropZone.addEventListener("click", () => fileInput.click());
dropZone.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    fileInput.click();
  }
});

dropZone.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropZone.classList.add("drag-over");
});

dropZone.addEventListener("dragleave", () => {
  dropZone.classList.remove("drag-over");
});

dropZone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropZone.classList.remove("drag-over");
  if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
});

fileInput.addEventListener("change", (e) => {
  if (e.target.files?.length) addFiles(e.target.files);
  fileInput.value = "";
});

btnClearFiles.addEventListener("click", () => {
  filesQueue = [];
  clearStatus();
  renderFileList();
});

btnProcess.addEventListener("click", handleProcess);

// Init
updateProUI();
selectTool("pdf-to-word");
