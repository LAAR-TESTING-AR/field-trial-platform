/* FTP Field Monitoring V1: capa independiente de seguimiento de Trials.
   Cargar despues de app.js, drop-trial-addon.js, field-photo-history.js,
   field-photo-history-ui.js y field-photo-timeline-icons.js.
*/
(function () {
  "use strict";
  if (typeof L === "undefined" || typeof mapa === "undefined" ||
      typeof capaMarcadores === "undefined" || typeof sitios === "undefined") {
    console.error("Field Monitoring: mapa o datos del Locator no disponibles.");
    return;
  }

  const capaMonitoring = L.layerGroup();
  let activo = false;
  let datosVisitas = new Map();
  let cargaInicial = false;
  let generacion = 0;
  let boton, estado;
  const texto = valor => String(valor ?? "").trim();
  const normalizar = valor => texto(valor).toLowerCase();
  const escapar = valor => texto(valor).replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
  const fecha = valor => {
    const d = new Date(valor);
    return Number.isNaN(d.getTime()) ? "Fecha no disponible" :
      new Intl.DateTimeFormat("es-AR", {day:"2-digit", month:"2-digit", year:"numeric"}).format(d);
  };
  const etiquetas = {9:"Excelente",8:"Muy bueno",7:"Bueno",6:"Aceptable",
    5:"Cuestionable",4:"Cuestionable",3:"Descartable",2:"Descartable",1:"Descartable"};

  function prepararDatos(registros) {
    const agrupados = new Map();
    for (const foto of registros || []) {
      if (normalizar(foto.photoType) !== "trial" || !foto.aoiId) continue;
      const clave = normalizar(foto.aoiId);
      const t = Date.parse(foto.captureDate);
      const previo = agrupados.get(clave);
      if (!previo || (Number.isFinite(t) && t > previo.t)) {
        agrupados.set(clave, { foto, t: Number.isFinite(t) ? t : -Infinity });
      }
    }
    datosVisitas = new Map([...agrupados].map(([id, item]) => [id, item.foto]));
  }

  async function cargarDatos(forzar = false) {
    if (!window.FieldPhotoHistory?.cargarHistorial) throw new Error("Historial no disponible");
    const registros = await window.FieldPhotoHistory.cargarHistorial(forzar);
    prepararDatos(registros);
    cargaInicial = true;
  }

  function obtenerSitiosFiltrados() {
    const tipo = typeof window.obtenerBusquedaEspecial === "function"
      ? normalizar(window.obtenerBusquedaEspecial()) : "";
    if (tipo === "access") return [];
    return sitios.filter(sitio => {
      if (!Number.isFinite(sitio.latitudeTrial) || !Number.isFinite(sitio.longitudeTrial)) return false;
      if (tipo === "drop" && normalizar(sitio.harvestStatus) !== "drop") return false;
      return typeof coincideConFiltros !== "function" || coincideConFiltros(sitio);
    });
  }

  function crearIcono(cultivo, color) {
    const svg = window.FieldPhotoTimelineIcons?.obtenerIcono
      ? window.FieldPhotoTimelineIcons.obtenerIcono(cultivo, {color, titulo:"Ultimo estado del Trial"})
      : `<span style="color:${color};font-size:26px">&#127807;</span>`;
    const svgAjustado = svg.replace("<svg", '<svg width="30" height="30"');
    return L.divIcon({
      className: "ftp-monitoring-icon",
      html: `<span style="display:flex;align-items:center;justify-content:center;width:42px;height:42px;background:white;border:2px solid ${color};border-radius:50%;box-shadow:0 3px 12px #0005;overflow:hidden"><span style="width:30px;height:30px;display:flex;align-items:center;justify-content:center">${svgAjustado}</span></span>`,
      iconSize:[42,42], iconAnchor:[21,21], popupAnchor:[0,-22]
    });
  }

  function popup(sitio, visita, score) {
    const drop = normalizar(sitio.harvestStatus) === "drop";
    const evaluacion = score ? `SC ${score} · ${etiquetas[score]}` : "Sin evaluar";
    return `<div style="min-width:215px;font-family:Arial,sans-serif;line-height:1.5;color:#234334">
      <strong style="font-size:16px">${escapar(sitio.location)}</strong><br>
      <span>${escapar(sitio.crop)} · ${escapar(sitio.aoiId)}</span><br>
      <strong>${escapar(evaluacion)}</strong><br>
      <span>${visita ? `Última visita: ${escapar(fecha(visita.captureDate))}` : "Sin visitas registradas"}</span>
      ${visita?.cropStage ? `<br><span>Estadio: ${escapar(visita.cropStage)}</span>` : ""}
      ${drop ? '<p style="color:#b42318;font-weight:800">DROP - NO VISITAR</p>' : ""}
      <div style="margin-top:10px"><button type="button" data-field-history-open="true"
        data-aoi-id="${escapar(sitio.aoiId)}" data-location="${escapar(sitio.location)}"
        data-crop="${escapar(sitio.crop)}" data-photo-type="Trial"
        style="background:#0b6b3a;color:#fff;border:0;border-radius:8px;padding:9px 12px;font-weight:700;cursor:pointer">Historial de visitas</button></div>
    </div>`;
  }

  function dibujar() {
    if (!activo) return;
    capaMonitoring.clearLayers();
    const filtrados = obtenerSitiosFiltrados();
    let evaluados = 0;
    for (const sitio of filtrados) {
      const visita = datosVisitas.get(normalizar(sitio.aoiId));
      const numero = Number(visita?.visitScore);
      const score = Number.isInteger(numero) && numero >= 1 && numero <= 9 ? numero : null;
      const color = score && window.FieldPhotoHistory?.colorScore
        ? window.FieldPhotoHistory.colorScore(score) : "#9aa39e";
      if (score) evaluados++;
      L.marker([sitio.latitudeTrial, sitio.longitudeTrial], {
        icon: crearIcono(sitio.crop, color), bubblingMouseEvents:false
      }).bindPopup(popup(sitio, visita, score), {maxWidth:340, minWidth:235})
        .addTo(capaMonitoring);
    }
    if (estado) estado.textContent = `${evaluados} evaluados · ${filtrados.length - evaluados} sin score`;
  }

  async function activar() {
    if (activo) return;
    activo = true;
    generacion++;
    const actual = generacion;
    if (typeof contraerMarcadoresMasterList === "function") contraerMarcadoresMasterList();
    mapa.closePopup();
    mapa.removeLayer(capaMarcadores);
    capaMonitoring.addTo(mapa);
    boton.textContent = "📍 Volver a Locator";
    boton.setAttribute("aria-pressed", "true");
    estado.textContent = "Cargando evaluaciones...";
    try {
      if (!cargaInicial) await cargarDatos();
      if (activo && actual === generacion) dibujar();
    } catch (error) {
      console.warn("Field Monitoring:", error);
      if (activo) estado.textContent = "No se pudo cargar el historial";
    }
  }

  function desactivar() {
    activo = false;
    generacion++;
    mapa.closePopup();
    mapa.removeLayer(capaMonitoring);
    capaMonitoring.clearLayers();
    capaMarcadores.addTo(mapa);
    boton.textContent = "🍃 Field Monitoring";
    boton.setAttribute("aria-pressed", "false");
    estado.textContent = "";
  }

  const control = L.control({position:"topright"});
  control.onAdd = function () {
    const contenedor = L.DomUtil.create("div", "ftp-monitoring-control");
    contenedor.style.cssText = "display:flex;flex-direction:column;align-items:flex-end;gap:4px";
    boton = document.createElement("button");
    boton.type = "button";
    boton.textContent = "🍃 Field Monitoring";
    boton.setAttribute("aria-pressed", "false");
    boton.style.cssText = "background:#0b6b3a;color:white;border:2px solid white;border-radius:12px;padding:11px 14px;box-shadow:0 3px 12px #0004;font-weight:800;cursor:pointer;font-size:13px";
    estado = document.createElement("span");
    estado.setAttribute("aria-live", "polite");
    estado.style.cssText = "background:#fff;color:#234334;border-radius:7px;padding:3px 7px;font-size:11px;max-width:180px;text-align:right";
    estado.textContent = "";
    boton.addEventListener("click", () => activo ? desactivar() : activar());
    contenedor.append(boton, estado);
    L.DomEvent.disableClickPropagation(contenedor);
    L.DomEvent.disableScrollPropagation(contenedor);
    return contenedor;
  };
  control.addTo(mapa);

  // Los filtros ya disparan el mapa original; actualizar nuestra capa despues.
  for (const id of ["busqueda","filtroCultivo","filtroSeason","filtroOperations",
    "filtroStation","filtroLocalidad","filtroFTS","limpiarFiltros"]) {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener("input", () => { if (activo) setTimeout(dibujar, 0); });
      el.addEventListener("change", () => { if (activo) setTimeout(dibujar, 0); });
      if (id === "limpiarFiltros") el.addEventListener("click", () => { if (activo) setTimeout(dibujar, 0); });
    }
  }
  window.addEventListener("fieldphotos:history-updated", () => {
    // Reutilizar el historial ya cargado, sin provocar una nueva lectura.
    if (activo) {
      window.FieldPhotoHistory.cargarHistorial().then(registros => {
        prepararDatos(registros);
        dibujar();
      }).catch(error => console.warn("Monitoring refresh:", error));
    } else {
      cargaInicial = false;
    }
  });
  window.FieldMonitoringMap = {activar, desactivar, actualizar:dibujar};
})();
