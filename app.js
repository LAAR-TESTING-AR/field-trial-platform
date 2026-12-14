console.log("app.js v10 - modelo unificado Trial + Access");

const capaMapaActual = L.tileLayer(
  "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
  {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap contributors"
  }
);
const capaSatelital = L.tileLayer(
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  {
    maxZoom: 19,
    attribution: "Esri World Imagery"
  }
);
const capaInicial = localStorage.getItem("masterListMapLayer") || "map";

const mapa = L.map("mapa", {
  center: [-34.5, -63.0],
  zoom: 5,
  layers: [
    capaInicial === "satellite"
      ? capaSatelital
      : capaMapaActual
  ]
});

const capaMarcadores = L.layerGroup().addTo(mapa);
let marcadoresMasterList = [];
let lineasMarcadoresDesplegados = [];
let marcadoresDesplegados = [];
let ignorarSiguienteClickMapa = false;

function normalizarGrupoMarcador(valor) {
  return String(valor || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function contraerMarcadoresMasterList() {
  lineasMarcadoresDesplegados.forEach(linea => {
    if (capaMarcadores.hasLayer(linea)) {
      capaMarcadores.removeLayer(linea);
    }
  });
  lineasMarcadoresDesplegados = [];

  marcadoresDesplegados.forEach(marcador => {
    if (marcador._posicionReal) {
      marcador.setLatLng(marcador._posicionReal);
    }
    marcador._estaDesplegado = false;
  });
  marcadoresDesplegados = [];
}

function obtenerMarcadoresCercanosMasterList(marcador) {
  const puntoBase = mapa.latLngToContainerPoint(
    marcador._posicionReal || marcador.getLatLng()
  );
  const grupoBase = marcador._grupoLocalidad;

  return marcadoresMasterList.filter(candidato => {
    if (!capaMarcadores.hasLayer(candidato)) return false;

    const mismoGrupo = Boolean(
      grupoBase &&
      candidato._grupoLocalidad === grupoBase
    );

    const puntoCandidato = mapa.latLngToContainerPoint(
      candidato._posicionReal || candidato.getLatLng()
    );

    const muyCercano = puntoBase.distanceTo(puntoCandidato) <= 90;

    return mismoGrupo || muyCercano;
  });
}

function desplegarMarcadoresMasterList(marcadores) {
  contraerMarcadoresMasterList();
  if (marcadores.length < 2) return false;

  const posiciones = marcadores.map(
    marcador => marcador._posicionReal || marcador.getLatLng()
  );

  const centroLat = posiciones.reduce((suma, pos) => suma + pos.lat, 0) / posiciones.length;
  const centroLng = posiciones.reduce((suma, pos) => suma + pos.lng, 0) / posiciones.length;
  const centroReal = L.latLng(centroLat, centroLng);
  const centroPunto = mapa.latLngToLayerPoint(centroReal);
  const cantidad = marcadores.length;
  const radio = Math.max(56, Math.min(92, 42 + cantidad * 8));

  marcadores.forEach((marcador, indice) => {
    const angulo = (-Math.PI / 2) + ((Math.PI * 2 * indice) / cantidad);
    const destinoPunto = L.point(
      centroPunto.x + Math.cos(angulo) * radio,
      centroPunto.y + Math.sin(angulo) * radio
    );
    const destinoLatLng = mapa.layerPointToLatLng(destinoPunto);
    const origenReal = marcador._posicionReal || marcador.getLatLng();

    const linea = L.polyline(
      [origenReal, destinoLatLng],
      {
        color: "#526158",
        weight: 1.6,
        opacity: 0.8,
        interactive: false,
        dashArray: "4 3"
      }
    ).addTo(capaMarcadores);

    lineasMarcadoresDesplegados.push(linea);
    marcador.setLatLng(destinoLatLng);
    marcador._estaDesplegado = true;
    marcador.setZIndexOffset(4000 + indice);
  });

  marcadoresDesplegados = marcadores;
  mapa.closePopup();
  ignorarSiguienteClickMapa = true;
  return true;
}

function registrarMarcadorMasterList(marcador, sitio) {
  marcador._posicionReal = L.latLng(marcador.getLatLng());
  marcador._grupoLocalidad = normalizarGrupoMarcador(sitio.location);
  marcador._estaDesplegado = false;

  marcador.off("click");
  marcador.on("click", evento => {
    if (evento.originalEvent) {
      L.DomEvent.stopPropagation(evento.originalEvent);
      L.DomEvent.preventDefault(evento.originalEvent);
    }

    if (marcador._estaDesplegado) {
      marcador.openPopup();
      return;
    }

    const cercanos = obtenerMarcadoresCercanosMasterList(marcador);

    if (!desplegarMarcadoresMasterList(cercanos)) {
      marcador.openPopup();
    }
  });

  marcadoresMasterList.push(marcador);
}

mapa.on("click", () => {
  if (ignorarSiguienteClickMapa) {
    ignorarSiguienteClickMapa = false;
    return;
  }
  contraerMarcadoresMasterList();
});

mapa.on("zoomstart movestart", () => {
  contraerMarcadoresMasterList();
});

L.control.layers(
  {
    "Map": capaMapaActual,
    "Satellite": capaSatelital
  },
  {},
  {
    position: "topleft"
  }
).addTo(mapa);
mapa.on("baselayerchange", function (evento) {

  if (evento.name === "Satellite") {

    localStorage.setItem(
      "masterListMapLayer",
      "satellite"
    );

  } else {

    localStorage.setItem(
      "masterListMapLayer",
      "map"
    );

  }

});
const busqueda = document.getElementById("busqueda");
const filtroCultivo = document.getElementById("filtroCultivo");
const filtroStation = document.getElementById("filtroStation");
const filtroLocalidad = document.getElementById("filtroLocalidad");
const filtroFTS = document.getElementById("filtroFTS");
const limpiarFiltros = document.getElementById("limpiarFiltros");
const contadorSitios = document.getElementById("contadorSitios");

let sitios = [];
let contenidoLeyenda = null;
let panelLeyenda = null;
let botonLeyenda = null;

const limpiarTexto = valor => String(valor ?? "").trim();

function normalizarTexto(valor) {
  return limpiarTexto(valor)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function escaparHTML(valor) {
  return limpiarTexto(valor)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function convertirNumero(valor) {
  let texto = limpiarTexto(valor).replace(/\s/g, "");
  if (!texto) return NaN;
  if (texto.includes(",") && !texto.includes(".")) texto = texto.replace(",", ".");
  return Number(texto);
}

function esVisible(sitio) {
  return true;
}

function tieneTrial(sitio) {
  return Number.isFinite(sitio.latitudeTrial) && Number.isFinite(sitio.longitudeTrial);
}

function tieneAccess(sitio) {
  return Number.isFinite(sitio.latitudeAccess) && Number.isFinite(sitio.longitudeAccess);
}

function transformarFila(fila) {
  return {
    aoiId: limpiarTexto(fila["AOI ID"]),
    location: limpiarTexto(fila["Location"]),
    operations: limpiarTexto(fila["Operations"]),
    crop: limpiarTexto(fila["Crop"]),
    laarStatus: limpiarTexto(fila["LAAR Status 2026-2027"]),
    season: limpiarTexto(fila["Season"]),
    station: limpiarTexto(fila["Station"]),
    province: limpiarTexto(fila["Province"]),
    region: limpiarTexto(fila["Region"]),
    latitudeTrial: convertirNumero(fila["Latitude Trial"]),
    longitudeTrial: convertirNumero(fila["Longitude Trial"]),
    trialCoordinateStatus:
  limpiarTexto(
    fila["Trial Coordinate Status"]
  ),

trialCoordinateUpdateDate:
  limpiarTexto(
    fila["Trial Coordinate Update Date"]
  ),
    latitudeAccess: convertirNumero(fila["Latitude Access"]),
    longitudeAccess: convertirNumero(fila["Longitude Access"]),
    accessCoordinateStatus:
  limpiarTexto(
    fila["Access Coordinate Status"]
  ),

accessCoordinateUpdateDate:
  limpiarTexto(
    fila["Access Coordinate Update Date"]
  ),
    plantingDate: limpiarTexto(fila["Planting Date (MM/DD/YYYY)"]),
    harvestDate: limpiarTexto(fila["Harvest Date (MM/DD/YYYY)"]),
    plantingStatus: limpiarTexto(fila["Planting status"]),
    harvestStatus: limpiarTexto(fila["Harvest status"]),
    dropReason: limpiarTexto(fila["Drop reason"]),
    yldlim: limpiarTexto(fila["YLDLIM"]),
    plantDensity: limpiarTexto(fila["Plant Density (plants/ha)"]),
    fertilization: limpiarTexto(fila["Fertilization"]),
    area: limpiarTexto(fila["Area ( Ha)"]),
    fts: limpiarTexto(fila["Field Testing Specialist"]),
    spa: limpiarTexto(fila["Seed Product Agronomist"]),
    visible: limpiarTexto(fila["Visible"]),
    description: limpiarTexto(fila["Description"])
  };
}

function valoresUnicos(campo) {
  return [...new Set(
    sitios.filter(esVisible).map(s => limpiarTexto(s[campo])).filter(Boolean)
  )].sort((a, b) => a.localeCompare(b, "es", { sensitivity: "base" }));
}

function completarFiltro(elemento, valores) {
  while (elemento.options.length > 1) elemento.remove(1);
  valores.forEach(valor => {
    const opcion = document.createElement("option");
    opcion.value = valor;
    opcion.textContent = valor;
    elemento.appendChild(opcion);
  });
}

function actualizarVocabularioBusquedaVoz() {
  const campos = [
    "aoiId", "location", "operations", "crop", "laarStatus", "season",
    "station", "province", "region", "fts", "spa", "plantingStatus",
    "harvestStatus", "trialCoordinateStatus", "accessCoordinateStatus", "yldlim"
  ];
  const vocabulario = new Map();
  const agregar = valor => {
    const original = limpiarTexto(valor);
    const clave = normalizarTexto(original)
      .replace(/[^a-z0-9\s-]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (clave && !vocabulario.has(clave)) vocabulario.set(clave, original);
  };
  sitios.forEach(sitio => campos.forEach(campo => agregar(sitio[campo])));
  ["planted", "not planted", "harvested", "not harvested", "in process", "drop", "verified", "reference", "trial", "access"].forEach(agregar);
  window.MasterListSearchVocabulary = [...vocabulario.entries()].map(([normalizado, original]) => ({ normalizado, original }));
}

function completarFiltros() {
  completarFiltro(
    filtroCultivo,
    valoresUnicos("crop")
  );

  completarFiltro(
    filtroStation,
    valoresUnicos("station")
  );

  completarFiltro(
    filtroLocalidad,
    valoresUnicos("location")
  );

  completarFiltro(
    filtroFTS,
    valoresUnicos("fts")
  );
}

function coincideConFiltros(sitio) {
  const consultaCompleta = normalizarTexto(busqueda.value);

  const equivalenciasEstado = {
    planted: sitio =>
      normalizarTexto(sitio.plantingStatus) === "planted" ||
      Boolean(limpiarTexto(sitio.plantingDate)),

    "not planted": sitio =>
      normalizarTexto(sitio.plantingStatus) === "not planted" &&
      !limpiarTexto(sitio.plantingDate),

    harvested: sitio =>
      normalizarTexto(sitio.harvestStatus) === "harvested" ||
      Boolean(limpiarTexto(sitio.harvestDate)),

    "not harvested": sitio =>
      normalizarTexto(sitio.harvestStatus) === "not harvested" &&
      !limpiarTexto(sitio.harvestDate),

    "in process": sitio =>
      normalizarTexto(sitio.plantingStatus) === "in process" ||
      normalizarTexto(sitio.harvestStatus) === "in process",

    drop: sitio =>
      normalizarTexto(sitio.harvestStatus) === "drop",

    verified: sitio =>
      normalizarTexto(sitio.trialCoordinateStatus) === "verified" ||
      normalizarTexto(sitio.accessCoordinateStatus) === "verified",

    reference: sitio =>
      normalizarTexto(sitio.trialCoordinateStatus) === "reference" ||
      normalizarTexto(sitio.accessCoordinateStatus) === "reference"
  };

  let estadoBuscado = "";

  const estadosCompuestos = [
    "not planted",
    "not harvested",
    "in process"
  ];

  estadosCompuestos.some(estado => {
    if (consultaCompleta.includes(estado)) {
      estadoBuscado = estado;
      return true;
    }

    return false;
  });

  if (!estadoBuscado) {
    const estadosSimples = [
      "planted",
      "harvested",
      "drop",
      "verified",
      "reference"
    ];

    estadoBuscado =
      estadosSimples.find(estado =>
        consultaCompleta
          .split(/\s+/)
          .includes(estado)
      ) || "";
  }

  let consultaTexto = consultaCompleta;

  if (estadoBuscado) {
    consultaTexto = consultaTexto
      .replace(estadoBuscado, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  const palabras =
    consultaTexto
      .split(/\s+/)
      .filter(Boolean);

  if (!esVisible(sitio)) {
    return false;
  }

  const contenidoCompleto =
    Object.values(sitio)
      .map(normalizarTexto)
      .join(" ");

  const coincideBusqueda =
    palabras.length === 0 ||
    palabras.every(palabra =>
      contenidoCompleto.includes(palabra)
    );

  const coincideEstado =
    !estadoBuscado ||
    equivalenciasEstado[estadoBuscado](sitio);

  return (
    coincideBusqueda &&
    coincideEstado &&
    (!filtroCultivo.value ||
      sitio.crop === filtroCultivo.value) &&
    (!filtroStation.value ||
      sitio.station === filtroStation.value) &&
    (!filtroLocalidad.value ||
      sitio.location === filtroLocalidad.value) &&
    (!filtroFTS.value ||
      sitio.fts === filtroFTS.value)
  );
}

function configuracionCultivo(cultivo) {
  const nombre = limpiarTexto(cultivo).toLowerCase();
  const parent = nombre.includes("parent chr");
  const stewarded = nombre.includes("stewarded");
  const regulated = nombre.includes("regulated");
  let tipo = "otro";
  let icono = "📍";

  if (nombre.startsWith("canola")) { tipo = "canola"; icono = "🌼"; }
  else if (nombre.startsWith("corn")) { tipo = "corn"; icono = "🌽"; }
  else if (nombre.startsWith("mustard")) { tipo = "mustard"; icono = "🌿"; }
  else if (nombre.startsWith("soybean")) { tipo = "soybean"; icono = "🌱"; }
  else if (nombre.startsWith("sunflower")) { tipo = "sunflower"; icono = "🌻"; }

  let claseEstado = "estado-estandar";
  if (stewarded) claseEstado = "estado-stewarded";
  if (regulated) claseEstado = "estado-regulated";
  return { tipo, icono, parent, claseEstado };
}

function contenidoMarcador(cultivo,modoLeyenda = false,sitio = null) {
  const cfg = configuracionCultivo(cultivo);
const trialStatus =
  (sitio?.trialCoordinateStatus || "").trim();

const claseReferencia =
  trialStatus === "REFERENCE"
    ? "coordenada-reference"
    : "";
  const pc = cfg.parent
    ? `<span class="insignia-pc${modoLeyenda ? " leyenda-pc" : ""}">PC</span>`
    : "";
  return `<span class="${
  modoLeyenda ? "muestra-leyenda" : "marcador-cultivo"
} cultivo-${cfg.tipo} ${cfg.claseEstado} ${claseReferencia}">
<span class="icono-cultivo">${cfg.icono}</span>${pc}</span>`;
}

function contenidoIconoAccess(
  modoLeyenda = false,
  sitio = null
) {
  const accessStatus =
    (sitio?.accessCoordinateStatus || "")
      .trim()
      .toUpperCase();

  const claseReferencia =
    accessStatus === "REFERENCE"
      ? "coordenada-access-reference"
      : "";

  return `
    <span class="${
      modoLeyenda
        ? "muestra-access-leyenda"
        : "marcador-access"
    } ${claseReferencia}" aria-hidden="true">
      <span class="pin-access-cabeza"></span>
      <span class="pin-access-punta"></span>
    </span>
  `;
}

function crearIconoTrial(cultivo, sitio) {
  return L.divIcon({
    className: "marcador-cultivo-contenedor",
    html: contenidoMarcador(cultivo, false, sitio),
    iconSize: [38, 46],
    iconAnchor: [19, 46],
    popupAnchor: [0, -43]
  });
}

function crearIconoAccess(sitio = null) {
  return L.divIcon({
    className: "marcador-access-contenedor",
    html: contenidoIconoAccess(false, sitio),
    iconSize: [34, 46],
    iconAnchor: [17, 46],
    popupAnchor: [0, -43]
  });
}

function linea(etiqueta, valor, sufijo = "") {
  const contenido = limpiarTexto(valor);
  return contenido
    ? `<p><strong>${escaparHTML(etiqueta)}:</strong> ${escaparHTML(contenido)}${escaparHTML(sufijo)}</p>`
    : "";
}

function enlacesNavegacion(latitude, longitude) {
  return {
    googleMaps: `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`,
    waze: `https://waze.com/ul?ll=${latitude},${longitude}&navigate=yes`
  };
}

function crearPopupTrial(sitio) {
  const lat = sitio.latitudeTrial;
  const lon = sitio.longitudeTrial;
  const { googleMaps, waze } = enlacesNavegacion(lat, lon);

  return `<div class="popup-sitio popup-trial">
    <h2>${escaparHTML(sitio.location)}</h2>
    <div class="popup-detalles">
      ${linea("AOI ID", sitio.aoiId)}
      ${linea("Operación", sitio.operations)}
      ${linea("Cultivo", sitio.crop)}
      ${linea("Estado LAAR 2026-2027", sitio.laarStatus)}
      ${linea("Provincia", sitio.province)}
      ${linea("Región", sitio.region)}
      ${linea("FTS", sitio.fts)}
      ${linea("SPA", sitio.spa)}
      ${linea("Fecha de siembra", sitio.plantingDate)}
        ${linea("Fecha de cosecha", sitio.harvestDate)}
        ${linea("Planting status", sitio.plantingStatus)}
        ${linea("Harvest status", sitio.harvestStatus)}
        ${normalizarTexto(sitio.harvestStatus) === "drop"
          ? linea("Drop reason", sitio.dropReason)
          : linea("YLDLIM", sitio.yldlim)}
      ${linea("Densidad de plantas", sitio.plantDensity ? sitio.plantDensity + " plantas/ha" : "", "")}
      ${linea("Fertilización", sitio.fertilization)}
      ${linea("Área", sitio.area, sitio.area ? " ha" : "")}
      ${linea("Latitud", lat)}
      ${linea("Longitud", lon)}
    </div>

<div class="botones-navegacion">
      <a class="boton-mapa" href="${googleMaps}" target="_blank" rel="noopener noreferrer">Google Maps</a>
      <a class="boton-waze" href="${waze}" target="_blank" rel="noopener noreferrer">Waze</a>
    </div>
          ${String(localStorage.getItem("userRole") || "").trim().toLowerCase() === "editor" && new URLSearchParams(location.search).get("mode") !== "viewer" ? `<div style="width:100%;margin-top:12px"><button type="button" class="kmz-popup-upload" data-aoi-id="${escaparHTML(sitio.aoiId)}" style="display:block;width:100%;white-space:nowrap;border:0;background:#16754b;color:#fff;border-radius:8px;padding:10px 13px;cursor:pointer;font-weight:700">📂 Cargar perímetro (KML/KMZ)</button></div>` : ""}
  </div>`;
}

function crearPopupAccess(sitioAccess) {
  const lat = sitioAccess.latitudeAccess;
  const lon = sitioAccess.longitudeAccess;
  const { googleMaps, waze } = enlacesNavegacion(lat, lon);

  return `<div class="popup-sitio popup-access">
    <h2>${escaparHTML(sitioAccess.location)}</h2>
    <div class="popup-detalles">
      ${linea("Tipo", "Bajada de ruta")}
      ${linea("Descripción", sitioAccess.description)}
      ${linea("Provincia", sitioAccess.province)}
      ${linea("Región", sitioAccess.region)}
      ${linea("Latitud", lat)}
      ${linea("Longitud", lon)}
    </div>
    <div class="botones-navegacion">
      <a class="boton-mapa" href="${googleMaps}" target="_blank" rel="noopener noreferrer">Google Maps</a>
      <a class="boton-waze" href="${waze}" target="_blank" rel="noopener noreferrer">Waze</a>
    </div>
  </div>`;
}

function ocultarLeyenda() {
  if (!panelLeyenda || !botonLeyenda) return;
  panelLeyenda.classList.remove("visible");
  botonLeyenda.classList.remove("activo");
  botonLeyenda.setAttribute("aria-expanded", "false");
  botonLeyenda.setAttribute("aria-label", "Mostrar leyenda");
  botonLeyenda.title = "Mostrar leyenda";
}

function alternarLeyenda() {
  if (!panelLeyenda || !botonLeyenda) return;
  const mostrar = !panelLeyenda.classList.contains("visible");
  panelLeyenda.classList.toggle("visible", mostrar);
  botonLeyenda.classList.toggle("activo", mostrar);
  botonLeyenda.setAttribute("aria-expanded", String(mostrar));
  botonLeyenda.setAttribute("aria-label", mostrar ? "Ocultar leyenda" : "Mostrar leyenda");
  botonLeyenda.title = mostrar ? "Ocultar leyenda" : "Mostrar leyenda";
}

function actualizarLeyenda(sitiosFiltrados) {
  if (!contenidoLeyenda) return;
  const cultivos = [...new Set(
    sitiosFiltrados.filter(tieneTrial).map(s => limpiarTexto(s.crop)).filter(Boolean)
  )].sort((a, b) => a.localeCompare(b, "es", { sensitivity: "base" }));
  const hayAccess = sitiosFiltrados.some(tieneAccess);

  let html = cultivos.map(cultivo =>
    `<div class="item-leyenda">${contenidoMarcador(cultivo, true)}<span>${escaparHTML(cultivo)}</span></div>`
  ).join("");

  if (hayAccess) {
    html += `<div class="item-leyenda item-leyenda-access">${contenidoIconoAccess(true)}<span>Bajada de ruta / Access</span></div>`;
  }

  contenidoLeyenda.innerHTML = html || '<p class="leyenda-vacia">No hay elementos para los filtros seleccionados.</p>';
}

function actualizarMapa() {
  contraerMarcadoresMasterList();
  marcadoresMasterList = [];
  capaMarcadores.clearLayers();
  const sitiosFiltrados = sitios.filter(coincideConFiltros);
  const coordenadas = [];
  let cantidadTrials = 0;
  let cantidadAccess = 0;

  sitiosFiltrados.forEach(sitio => {
    if (tieneTrial(sitio)) {
      const marcadorTrial = L.marker(
        [sitio.latitudeTrial, sitio.longitudeTrial],
        {
          icon: crearIconoTrial(sitio.crop, sitio),
          bubblingMouseEvents: false
        }
      )
        .bindPopup(
          crearPopupTrial(sitio),
          { maxWidth: 390, minWidth: 285, maxHeight: 700 }
        )
        .addTo(capaMarcadores);

      registrarMarcadorMasterList(marcadorTrial, sitio);
      coordenadas.push([sitio.latitudeTrial, sitio.longitudeTrial]);
      cantidadTrials += 1;
    }

    if (tieneAccess(sitio)) {
      const sitioAccess = { ...sitio, latitude: sitio.latitudeAccess, longitude: sitio.longitudeAccess };
      const marcadorAccess = L.marker(
        [sitio.latitudeAccess, sitio.longitudeAccess],
        {
          icon: crearIconoAccess(sitio),
          zIndexOffset: 1000,
          bubblingMouseEvents: false
        }
      )
        .bindPopup(
          crearPopupAccess(sitioAccess),
          {
            maxWidth: 390,
            minWidth: 285,
            maxHeight: 700,
            sitioAccess
          }
        )
        .addTo(capaMarcadores);

      registrarMarcadorMasterList(marcadorAccess, sitio);
      coordenadas.push([sitio.latitudeAccess, sitio.longitudeAccess]);
      cantidadAccess += 1;
    }
  });

const trialsVerificados =
  sitiosFiltrados.filter(
    sitio =>
      String(
        sitio["Trial Coordinate Status"] || ""
      )
        .trim()
        .toUpperCase() ===
      "VERIFIED"
  ).length;

const accessVerificados =
  sitiosFiltrados.filter(
    sitio =>
      String(
        sitio["Access Coordinate Status"] || ""
      )
        .trim()
        .toUpperCase() ===
      "VERIFIED"
  ).length;

const porcentajeTrials =
  cantidadTrials > 0
    ? Math.round(
        (trialsVerificados /
          cantidadTrials) *
          100
      )
    : 0;

const porcentajeAccess =
  cantidadAccess > 0
    ? Math.round(
        (accessVerificados /
          cantidadAccess) *
          100
      )
    : 0;
  
const cantidadDrop =
  sitiosFiltrados.filter(
    sitio => normalizarTexto(sitio.harvestStatus) === "drop"
  ).length;

const porcentajeDrop =
  sitiosFiltrados.length > 0
    ? ((cantidadDrop / sitiosFiltrados.length) * 100).toFixed(1)
    : "0.0";

  console.log({
  AOI: sitiosFiltrados.length,
  Trials: cantidadTrials,
  Access: cantidadAccess
});

  console.log(
  "Trial Status ejemplo:",
  sitiosFiltrados[0]?.["Trial Coordinate Status"]
);

console.log(
  "Access Status ejemplo:",
  sitiosFiltrados[0]?.["Access Coordinate Status"]
);
  const total = sitiosFiltrados.length;
  contadorSitios.innerHTML = `
  <div class="kpi-item">
    <span class="kpi-valor">${total}</span>
    <span class="kpi-label">AOI</span>
  </div>

  <div class="kpi-item">
    <span class="kpi-valor">${cantidadTrials}</span>
    <span class="kpi-label">Trials</span>
  </div>

  <div class="kpi-item">
    <span class="kpi-valor">${cantidadAccess}</span>
    <span class="kpi-label">Access</span>
  </div>

  <div class="kpi-item">
    <span class="kpi-valor">${cantidadDrop} - (${porcentajeDrop}%)</span>
    <span class="kpi-label">Drop</span>
  </div>
  <div class="kpi-item">
  <span class="kpi-valor">
    ${porcentajeTrials}%
  </span>
  <span class="kpi-label">
    Trial Coord
  </span>
</div>

<div class="kpi-item">
  <span class="kpi-valor">
    ${porcentajeAccess}%
  </span>
  <span class="kpi-label">
    Access Coord
  </span>
</div>
`;

  if (coordenadas.length) mapa.fitBounds(coordenadas, { padding: [30, 30], maxZoom: 10 });
}

function agregarLeyendaPremium() {
  const control = L.control({ position: "bottomright" });
  control.onAdd = function () {
    const contenedor = L.DomUtil.create("div", "control-leyenda-premium");
    contenedor.innerHTML = `<button class="boton-leyenda-flotante" type="button" aria-label="Mostrar leyenda" aria-expanded="false" title="Mostrar leyenda"><span class="icono-leyenda" aria-hidden="true">i</span></button><section class="panel-leyenda-premium" aria-label="Leyenda del mapa"><div class="cabecera-leyenda-premium"><h4>Leyenda</h4><button class="cerrar-leyenda" type="button" aria-label="Cerrar leyenda">×</button></div><div class="contenido-leyenda"></div></section>`;
    L.DomEvent.disableClickPropagation(contenedor);
    L.DomEvent.disableScrollPropagation(contenedor);
    botonLeyenda = contenedor.querySelector(".boton-leyenda-flotante");
    panelLeyenda = contenedor.querySelector(".panel-leyenda-premium");
    contenidoLeyenda = contenedor.querySelector(".contenido-leyenda");
    botonLeyenda.addEventListener("click", alternarLeyenda);
    contenedor.querySelector(".cerrar-leyenda").addEventListener("click", ocultarLeyenda);
    return contenedor;
  };
  control.addTo(mapa);
}

function cargarSitios() {
  Papa.parse("Sitios_test.csv", {
    download: true,
    header: true,
    skipEmptyLines: true,

    transformHeader: encabezado =>
      encabezado
        .replace(/^\uFEFF/, "")
        .trim(),

    complete: resultado => {
      sitios = resultado.data
        .map(transformarFila)
        .filter(
          sitio =>
            sitio.aoiId &&
            sitio.location
        );

      actualizarVocabularioBusquedaVoz();
      completarFiltros();
      actualizarMapa();
setTimeout(() => {
  actualizarMapa();
}, 1000);
      if (resultado.errors.length) {
        console.warn(
          "Advertencias CSV:",
          resultado.errors
        );
      }

      console.log(
        `${sitios.length} sitios cargados desde Sitios_test.csv.`
      );
    },

    error: error => {
      console.error(
        "Error al cargar Sitios_test.csv:",
        error
      );

      contadorSitios.textContent =
        navigator.onLine
          ? "No fue posible cargar los sitios."
          : "No hay una copia offline de los sitios disponible.";
    }
  });
}

[
  filtroCultivo,
  filtroStation,
  filtroLocalidad,
  filtroFTS
].forEach(control => {

  control.addEventListener(
    "change",
    actualizarMapa
  );

});
busqueda.addEventListener("input", actualizarMapa);
limpiarFiltros.addEventListener(
  "click",
  () => {

    busqueda.value = "";

    filtroCultivo.value = "";
    filtroStation.value = "";
    filtroLocalidad.value = "";
    filtroFTS.value = "";

    actualizarMapa();

  }
);

mapa.on("popupopen", ocultarLeyenda);
mapa.on("click", ocultarLeyenda);
agregarLeyendaPremium();
cargarSitios();
const syncBtn =
  document.getElementById(
    "syncMasterList"
  );

if (syncBtn) {

  syncBtn.addEventListener(
    "click",
    () => {

      syncBtn.disabled = true;
      syncBtn.textContent =
        "⏳ Syncing...";

      cargarSitios();

      setTimeout(() => {

        syncBtn.disabled = false;
        syncBtn.textContent =
          "🔄";

      }, 3000);

    }
  );

}
