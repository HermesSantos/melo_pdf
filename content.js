(() => {
  const jsPDF = window.jspdf ? window.jspdf.jsPDF : null;

  function buildFilenameFromImg(imgEl) {
    const ts = new Date().toISOString().replace(/[:.]/g, "-");
    let base = "whatsapp-image";
    try {
      const chatTitle = document.querySelector("header ._am8 ._amk, header [data-testid='conversation-info-header-chat-title']");
      if (chatTitle && chatTitle.textContent) base = chatTitle.textContent.trim();
    } catch (e) {}
    return `${base}-${ts}.pdf`;
  }

  function blobToImage(blob) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = reject;
      img.src = url;
    });
  }

  async function fetchBlobSameContext(url) {
    if (url.startsWith("data:")) {
      const res = await fetch(url);
      return await res.blob();
    }
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Falha ao baixar imagem: ${res.status}`);
    return await res.blob();
  }

  function imageToA4PdfDataUrl(img, opts = {}) {
    if (!jsPDF) throw new Error("jsPDF não carregado");

    const {
      orientation = "portrait", // ou "landscape"
      unit = "pt",
      format = "a4",
      margin = 24 // 24pt ~ 8,5mm
    } = opts;

    const doc = new jsPDF({ orientation, unit, format });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    const maxW = pageWidth - margin * 2;
    const maxH = pageHeight - margin * 2;

    const imgW = img.naturalWidth || img.width;
    const imgH = img.naturalHeight || img.height;
    const ratio = Math.min(maxW / imgW, maxH / imgH);
    const drawW = imgW * ratio;
    const drawH = imgH * ratio;

    const x = (pageWidth - drawW) / 2;
    const y = (pageHeight - drawH) / 2;

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.floor(drawW));
    canvas.height = Math.max(1, Math.floor(drawH));

    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
    doc.addImage(dataUrl, "JPEG", x, y, drawW, drawH);

    return doc.output("dataurlstring");
  }

  async function handleSave(srcUrl, clickedEl) {
    try {
      let url = srcUrl;
      if (!url && clickedEl) {
        const imgEl = clickedEl.closest("img, picture img, figure img");
        if (imgEl && imgEl.src) url = imgEl.src;
      }
      if (!url) throw new Error("Não foi possível identificar a imagem.");

      const blob = await fetchBlobSameContext(url);
      const img = await blobToImage(blob);
      const pdfDataUrl = imageToA4PdfDataUrl(img);
      const filename = buildFilenameFromImg(img);

      chrome.runtime.sendMessage({
        type: "WA_DOWNLOAD_PDF",
        dataUrl: pdfDataUrl,
        filename
      });
    } catch (e) {
      console.error("[WA img→pdf] erro:", e);
      alert("Falhou ao gerar PDF da imagem. Veja o console para detalhes.");
    }
  }

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.type === "WA_SAVE_IMG_AS_PDF") {
      handleSave(msg.srcUrl || null, lastRightClickedEl);
      sendResponse({ ok: true });
    }
  });

  let lastRightClickedEl = null;
  document.addEventListener("contextmenu", (e) => {
    lastRightClickedEl = e.target;
  }, true);

  const OBS_CFG = { childList: true, subtree: true };
  const observer = new MutationObserver(() => {
    document.querySelectorAll("[data-testid='media-viewer-image']").forEach(container => {
      if (container.querySelector(".wa-save-pdf-btn")) return;

      const img = container.querySelector("img");
      if (!img) return;

      const btn = document.createElement("button");
      btn.textContent = "Salvar como PDF";
      btn.className = "wa-save-pdf-btn";
      Object.assign(btn.style, {
        position: "absolute",
        top: "16px",
        right: "16px",
        zIndex: 9999,
        padding: "8px 12px",
        borderRadius: "12px",
        border: "none",
        boxShadow: "0 2px 8px rgba(0,0,0,.2)",
        background: "#25D366",
        color: "#111",
        fontWeight: 600,
        cursor: "pointer"
      });
      btn.addEventListener("click", () => handleSave(img.src, img));
      container.style.position = "relative";
      container.appendChild(btn);
    });
  });
  observer.observe(document.documentElement, OBS_CFG);
})();
