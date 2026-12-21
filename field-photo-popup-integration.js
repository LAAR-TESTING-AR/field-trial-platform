(function () {
  "use strict";

  function texto(valor) {
    return String(valor ?? "").trim();
  }

  function escaparAtributo(valor) {
    return texto(valor)
      .replaceAll("&", "&amp;")
      .replaceAll('"', "&quot;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  }

  function esDrop(sitio) {
    return texto(sitio?.description)
      .toLowerCase()
      .includes("drop");
  }

  function esModoViewer() {
    return Boolean(
      window.FieldTrialAppMode &&
      window.FieldTrialAppMode.isViewer
    );
  }
function visitasHabilitadas() {

  return Boolean(
    window.FIELD_TRIAL_FEATURES?.VISITS
  );

}
  function botonCaptura(sitio, photoType) {
    const esTrial = photoType === "Trial";
    
if (
  esTrial &&
  !visitasHabilitadas()
) {
  return "";
}
    
    return `
      <div class="field-photo-popup-action">
        <button
          class="${
            esTrial
              ? "boton-registrar-visita"
              : "boton-registrar-foto-access"
          }"
          type="button"
          data-field-photo-open="true"
          data-aoi-id="${escaparAtributo(sitio.aoiId)}"
          data-location="${escaparAtributo(sitio.location)}"
          data-crop="${escaparAtributo(sitio.crop)}"
          data-photo-type="${photoType}"
        >
          <span aria-hidden="true">📷</span>
          ${
            esTrial
              ? "Registrar visita"
              : "Registrar foto del Access"
          }
        </button>
      </div>
    `;
  }

  function botonHistorial(sitio, photoType) {
    const esTrial = photoType === "Trial";

    if (
  esTrial &&
  !visitasHabilitadas()
) {
  return "";
}
 
    return `
      <div class="field-photo-popup-action">
        <button
          class="${
            esTrial
              ? "boton-registrar-visita"
              : "boton-registrar-foto-access"
          } boton-ver-historial"
          type="button"
          data-field-history-open="true"
          data-aoi-id="${escaparAtributo(sitio.aoiId)}"
          data-location="${escaparAtributo(sitio.location)}"
          data-crop="${escaparAtributo(sitio.crop)}"
          data-photo-type="${photoType}"
        >
          <span aria-hidden="true">🕘</span>
          ${
            esTrial
              ? "Historial de visitas"
              : "Historial de fotos"
          }
        </button>
      </div>
    `;
  }

  function insertarAntesDeNavegacion(html, contenido) {
    const referencia = '<div class="botones-navegacion">';

    if (html.includes(referencia)) {
      return html.replace(
        referencia,
        `${contenido}${referencia}`
      );
    }

    return html.replace(
      /<\/div>\s*$/,
      `${contenido}</div>`
    );
  }

  // Resumen de la ultima visita, sin alterar los popups de Access.
  function resumenUltimaVisita(sitio) {
    if (!visitasHabilitadas()) return "";
    return `<div class="ftp-trial-last-visit"
      data-trial-last-aoi="${escaparAtributo(sitio.aoiId)}"
      data-trial-last-crop="${escaparAtributo(sitio.crop)}"
      style="margin:10px 0;padding:10px 12px;border:1px solid #d7e5da;border-radius:12px;background:#f7fbf8;color:#244435;font-size:13px;line-height:1.4">
      <strong>Estado de la ultima visita</strong>
      <div class="ftp-trial-last-result" style="margin-top:5px">Consultando historial...</div>
    </div>`;
  }

  function etiquetaScore(valor) {
    return ({9:"Excelente",8:"Muy bueno",7:"Bueno",6:"Aceptable",
      5:"Cuestionable",4:"Cuestionable",3:"Descartable",
      2:"Descartable",1:"Descartable"})[valor] || "Sin evaluar";
  }

  function fechaBreve(valor) {
    const fecha = new Date(valor);
    return Number.isNaN(fecha.getTime()) ? "Fecha no disponible" :
      new Intl.DateTimeFormat("es-AR", {day:"2-digit",month:"2-digit",year:"numeric"}).format(fecha);
  }

  async function completarResumen(elemento) {
    if (!elemento.isConnected || elemento.dataset.lastLoading === "true") return;
    const aoiId = elemento.dataset.trialLastAoi;
    const resultado = elemento.querySelector(".ftp-trial-last-result");
    if (!aoiId || !resultado) return;
    if (!window.FieldPhotoHistory?.obtenerVisitas) {
      resultado.textContent = "Historial no disponible";
      return;
    }
    elemento.dataset.lastLoading = "true";
    try {
      const visitas = await window.FieldPhotoHistory.obtenerVisitas(aoiId, "Trial");
      if (!elemento.isConnected) return;
      resultado.replaceChildren();
      if (!visitas.length) {
        resultado.textContent = "Sin visitas registradas";
        return;
      }
      const ultima = visitas[0];
      const score = Number(ultima.visitScore);
      const valido = Number.isInteger(score) && score >= 1 && score <= 9;
      const color = valido && window.FieldPhotoHistory.colorScore
        ? window.FieldPhotoHistory.colorScore(score) : "#9aa39e";
      const fila = document.createElement("div");
      fila.style.cssText = "display:flex;align-items:center;gap:9px;flex-wrap:wrap";
      const icono = document.createElement("span");
      icono.style.cssText = "display:inline-flex;width:30px;height:30px;color:" + color;
      if (window.FieldPhotoTimelineIcons?.obtenerIcono) {
        icono.innerHTML = window.FieldPhotoTimelineIcons.obtenerIcono(
          elemento.dataset.trialLastCrop || ultima.crop,
          {color, titulo:"Ultima evaluacion"}
        );
        const svg = icono.querySelector("svg");
        if (svg) { svg.style.width = "30px"; svg.style.height = "30px"; }
      }
      const detalle = document.createElement("span");
      detalle.textContent = (valido ? `SC ${score} · ${etiquetaScore(score)}` : "Sin evaluar") +
        ` · ${fechaBreve(ultima.captureDate)}`;
      detalle.style.fontWeight = "700";
      fila.append(icono, detalle);
      resultado.appendChild(fila);
    } catch (error) {
      console.warn("No se pudo consultar el ultimo score del Trial:", error);
      if (elemento.isConnected) resultado.textContent = "No se pudo cargar el estado";
    } finally {
      elemento.dataset.lastLoading = "false";
      elemento.dataset.lastLoaded = "true";
    }
  }

  function buscarResumenes() {
    document.querySelectorAll(".ftp-trial-last-visit").forEach(elemento => {
      if (elemento.dataset.lastLoaded !== "true" && elemento.dataset.lastLoading !== "true") {
        completarResumen(elemento);
      }
    });
  }
  const observadorResumen = new MutationObserver(buscarResumenes);
  function iniciarResumenes() {
    observadorResumen.observe(document.body, {childList:true,subtree:true});
    buscarResumenes();
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciarResumenes);
  } else {
    iniciarResumenes();
  }
  window.addEventListener("fieldphotos:history-updated", () => {
    document.querySelectorAll(".ftp-trial-last-visit").forEach(elemento => {
      elemento.dataset.lastLoaded = "false";
    });
    buscarResumenes();
  });

  const crearPopupTrialAnterior = window.crearPopupTrial;
  const crearPopupAccessAnterior = window.crearPopupAccess;

  if (
    typeof crearPopupTrialAnterior !== "function" ||
    typeof crearPopupAccessAnterior !== "function"
  ) {
    console.error(
      "No fue posible integrar Field Photos: faltan las funciones de popup."
    );
    return;
  }

  window.crearPopupTrial = function (sitio) {
    const html = crearPopupTrialAnterior(sitio);
    const historial = resumenUltimaVisita(sitio) + botonHistorial(sitio, "Trial");

    if (esDrop(sitio) || esModoViewer()) {
      return insertarAntesDeNavegacion(
        html,
        historial
      );
    }

    return insertarAntesDeNavegacion(
      html,
      botonCaptura(sitio, "Trial") + historial
    );
  };

  window.crearPopupAccess = function (sitio) {
    const html = crearPopupAccessAnterior(sitio);
    const historial = botonHistorial(sitio, "Access");

    if (esModoViewer()) {
      return insertarAntesDeNavegacion(
        html,
        historial
      );
    }

    return insertarAntesDeNavegacion(
      html,
      botonCaptura(sitio, "Access") + historial
    );
  };

  document.addEventListener("click", evento => {
    const boton = evento.target.closest(
      '[data-field-photo-open="true"]'
    );

    if (!boton) return;

    evento.preventDefault();
    evento.stopPropagation();

    if (esModoViewer()) return;

    if (
      !window.FieldPhotoCapture ||
      typeof window.FieldPhotoCapture.abrirPanelCaptura !== "function"
    ) {
      window.alert(
        "La captura de fotografías todavía no está disponible."
      );
      return;
    }

    window.FieldPhotoCapture.abrirPanelCaptura({
      aoiId: boton.dataset.aoiId || "",
      location: boton.dataset.location || "",
      crop: boton.dataset.crop || "",
      photoType: boton.dataset.photoType || "Trial"
    });
  });

  document.addEventListener("click", evento => {
    const boton = evento.target.closest(
      '[data-field-history-open="true"]'
    );

    if (!boton) return;

    evento.preventDefault();
    evento.stopPropagation();

    if (
      !window.FieldPhotoHistoryUI ||
      typeof window.FieldPhotoHistoryUI.abrirHistorial !== "function"
    ) {
      window.alert(
        "El historial de visitas todavía no está disponible."
      );
      return;
    }

    window.FieldPhotoHistoryUI.abrirHistorial({
      aoiId: boton.dataset.aoiId || "",
      location: boton.dataset.location || "",
      crop: boton.dataset.crop || "",
      photoType: boton.dataset.photoType || "Trial"
    });
  });

  console.log(
    esModoViewer()
      ? "Modo consulta: historiales integrados en los popups."
      : "Captura e historial Field Photos integrados en los popups."
  );
})();
