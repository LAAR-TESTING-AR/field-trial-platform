(function () {
  "use strict";

  let historialAbierto = null;
  let renderEnCurso = false;
  let renderPendiente = false;

  function texto(valor) {
    return String(valor ?? "").trim();
  }

  function escaparHTML(valor) {
    return texto(valor)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function formatearFecha(valor) {
    const fecha = new Date(valor);
    if (Number.isNaN(fecha.getTime())) return "Fecha no disponible";
    return new Intl.DateTimeFormat("es-AR", {
      day: "2-digit", month: "2-digit", year: "numeric",
      hour: "2-digit", minute: "2-digit"
    }).format(fecha);
  }

  function formatearFechaBreve(valor) {
    const fecha = new Date(valor);
    if (Number.isNaN(fecha.getTime())) return "Sin fecha";
    return new Intl.DateTimeFormat("es-AR", {
      day: "2-digit", month: "2-digit"
    }).format(fecha);
  }

  function fechaVisible(visita) {
    if (String(visita?.photoType || "").toLowerCase() === "trial") {
      const ts = window.FieldPhotoHistory?.fechaVisitaUTC?.(visita);
      if (ts) return new Date(ts).toISOString();
    }
    return visita?.captureDate;
  }
  function etiquetaScore(score) {
    const valor = Number(score);
    if (valor === 9) return "Excelente";
    if (valor === 8) return "Muy bueno";
    if (valor === 7) return "Bueno";
    if (valor === 6) return "Aceptable";
    if (valor === 5 || valor === 4) return "Cuestionable";
    if (valor >= 1 && valor <= 3) return "Descartable";
    return "Sin evaluar";
  }

  function abrirFoto(url) {
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function crearTarjetaVisita(visita, indice) {
    const tarjeta = document.createElement("article");
    tarjeta.id = `fieldHistoryVisit-${indice}`;
    tarjeta.className = "field-history-visita";

    const esAccess = texto(visita.photoType).toLowerCase() === "access";
    const claseTipo = esAccess
      ? "field-history-tipo field-history-tipo-access"
      : "field-history-tipo";
    const score = Number(visita.visitScore);
    const scoreValido = Number.isInteger(score) && score >= 1 && score <= 9;

    const fotosHTML = visita.photos
      .filter(foto => texto(foto.publicPhotoUrl))
      .map((foto, fotoIndice) => `
        <button class="field-history-foto" type="button"
          data-photo-url="${escaparHTML(foto.publicPhotoUrl)}"
          aria-label="Ver fotografía ${fotoIndice + 1}">
          <img src="${escaparHTML(foto.publicPhotoUrl)}"
            alt="Fotografía ${fotoIndice + 1} de ${escaparHTML(visita.location)}"
            loading="lazy">
          <span>${foto.photoOrder || fotoIndice + 1}</span>
        </button>
      `).join("");

    tarjeta.innerHTML = `
      <div class="field-history-visita-cabecera">
        <span class="${claseTipo}">${escaparHTML(visita.photoType || "Foto")}</span>
        <span class="field-history-fecha">${escaparHTML(formatearFecha(fechaVisible(visita)))}</span>
      </div>
      ${!esAccess
        ? (scoreValido
          ? `<p class="field-history-estadio">Score: ${score} · ${escaparHTML(etiquetaScore(score))}</p>`
          : `<p class="field-history-estadio">Score: Sin evaluar</p>`)
        : ""}
      ${!esAccess && visita.cropStage
        ? `<p class="field-history-estadio">Estadio: ${escaparHTML(visita.cropStage)}</p>`
        : ""}
      ${esAccess
        ? `<div class="field-history-comentario-bloque" style="margin:10px 0 8px;padding:9px 10px;border:1px solid #d9e3dd;border-radius:9px;background:#f8fbf9">
            <div style="font-size:11px;font-weight:900;color:#536159;margin-bottom:4px">COMENTARIO</div>
            <div class="field-history-comentario" style="font-size:12px;line-height:1.4;color:${visita.comments ? "#34473c" : "#7a847e"};font-style:${visita.comments ? "normal" : "italic"}">${visita.comments ? escaparHTML(visita.comments) : "Sin comentario"}</div>
          </div>`
        : (visita.comments
            ? `<p class="field-history-comentario">${escaparHTML(visita.comments)}</p>`
            : "")}
      <div class="field-history-galeria">${fotosHTML}</div>
      ${esAccess
        ? `<div style="display:flex;justify-content:flex-end;margin-top:10px">
            <button class="field-history-editar-comentario" type="button" style="padding:8px 11px;border:1px solid #167b43;border-radius:8px;background:#fff;color:#146b3c;font-weight:800;cursor:pointer">✏️ ${visita.comments ? "Editar comentario" : "Agregar comentario"}</button>
          </div>`
        : ""}
    `;

      if (!esAccess && String(localStorage.getItem("userRole") || "").trim().toLowerCase() === "editor" && !window.FieldTrialAppMode?.isViewer) {
        const eliminar = document.createElement("button");
        eliminar.type = "button";
        eliminar.textContent = "🗑️ Eliminar visita";
        eliminar.style.cssText = "display:block;margin:12px 0 0 auto;padding:9px 12px;background:#fff0ef;border:1px solid #c94b45;color:#9d2d28;border-radius:9px;font-weight:800;cursor:pointer";
        eliminar.onclick = async () => {
          if (!window.confirm(`Eliminar visita de ${visita.location} (${visita.aoiId}), ${formatearFecha(fechaVisible(visita))}? Se eliminarán ${visita.photos.length} registros de fotografías de SharePoint.`)) return;
          eliminar.disabled = true; eliminar.textContent = "Eliminando...";
          try {
            await window.FieldPhotoHistory.eliminarVisita(visita);
            await renderizarHistorialAbierto();
          } catch (error) {
            alert("No se pudo eliminar la visita: " + error.message);
            eliminar.disabled = false; eliminar.textContent = "🗑️ Eliminar visita";
          }
        };
        tarjeta.appendChild(eliminar);
      }
    tarjeta.querySelectorAll(".field-history-foto").forEach(boton => {
      boton.addEventListener("click", () => abrirFoto(boton.dataset.photoUrl));
    });

    const botonComentario = tarjeta.querySelector(".field-history-editar-comentario");
    if (botonComentario) {
      botonComentario.addEventListener("click", () => {
        if (!window.FieldPhotoHistory || typeof window.FieldPhotoHistory.abrirEditorComentario !== "function") {
          window.alert("La edición de comentarios todavía no está disponible.");
          return;
        }
        window.FieldPhotoHistory.abrirEditorComentario(visita, async () => {
          await renderizarHistorialAbierto();
        });
      });
    }
    return tarjeta;
  }

  function crearLineaTiempo(visitas, crop) {
    const contenedor = document.createElement("section");
    contenedor.className = "field-timeline-section";
    contenedor.setAttribute("aria-label", "Línea de tiempo del Trial");

    const titulo = document.createElement("h3");
    titulo.className = "field-timeline-title";
    titulo.textContent = "Línea de tiempo del Trial";
    contenedor.appendChild(titulo);

    const desplazable = document.createElement("div");
    desplazable.className = "field-timeline-scroll";
    const linea = document.createElement("div");
    linea.className = "field-timeline-line";

    [...visitas].reverse().forEach(visita => {
      const indiceOriginal = visitas.indexOf(visita);
      const score = Number(visita.visitScore);
      const scoreValido = Number.isInteger(score) && score >= 1 && score <= 9;
      const color = window.FieldPhotoHistory.colorScore(scoreValido ? score : null);
      const hito = document.createElement("button");
      hito.className = "field-timeline-milestone";
      hito.type = "button";
      hito.setAttribute("aria-label",
        `${formatearFecha(fechaVisible(visita))}, ${visita.cropStage || "sin estadio"}, ${scoreValido ? `score ${score}` : "sin evaluar"}`);
      hito.innerHTML = `
        <span class="field-timeline-date">${escaparHTML(formatearFechaBreve(fechaVisible(visita)))}</span>
        <span class="field-timeline-icon-wrap" style="--timeline-color: ${escaparHTML(color)};">
          ${window.FieldPhotoTimelineIcons.obtenerIcono(crop, {
            color,
            titulo: `${crop || "Cultivo"}, score ${scoreValido ? score : "sin evaluar"}`
          })}
        </span>
        <span class="field-timeline-score" data-score="${scoreValido ? score : "–"}">SC ${scoreValido ? score : "–"}</span>
        <span class="field-timeline-score-label">${escaparHTML(scoreValido ? etiquetaScore(score) : "Sin evaluar")}</span>
        <span class="field-timeline-stage" data-stage="${escaparHTML(visita.cropStage || "Sin estadio")}">
          Estadio ${escaparHTML(visita.cropStage || "Sin estadio")}
        </span>`;

      hito.addEventListener("click", () => {
        const tarjeta = document.getElementById(`fieldHistoryVisit-${indiceOriginal}`);
        if (!tarjeta) return;
        document.querySelectorAll(".field-history-visita-destacada").forEach(elemento => {
          elemento.classList.remove("field-history-visita-destacada");
        });
        tarjeta.classList.add("field-history-visita-destacada");
        tarjeta.scrollIntoView({ behavior: "smooth", block: "center" });
        window.setTimeout(() => tarjeta.classList.remove("field-history-visita-destacada"), 2200);
      });
      linea.appendChild(hito);
    });

    desplazable.appendChild(linea);
    contenedor.appendChild(desplazable);
    return contenedor;
  }

  // Grafico opcional del score, sin modificar la linea de tiempo existente.
  function crearGraficoEvolucion(visitas) {
    const seccion = document.createElement("section");
    seccion.className = "field-score-evolution";
    seccion.style.cssText = "margin:12px 0 20px;padding:12px;border:1px solid #d6e4db;border-radius:12px;background:#f8fbf9";
    const boton = document.createElement("button");
    boton.type = "button";
    boton.textContent = "📈 Evolución del score";
    boton.setAttribute("aria-expanded", "false");
    boton.style.cssText = "width:100%;padding:11px 13px;background:#0b6b3a;color:white;border:0;border-radius:9px;font-weight:800;cursor:pointer;text-align:left";
    const panel = document.createElement("div");
    panel.hidden = true;
    panel.style.cssText = "padding-top:12px;overflow-x:auto";
    const puntos = visitas.map((visita, indice) => ({
      visita, indice, score: Number(visita.visitScore),
      fecha: window.FieldPhotoHistory?.fechaVisitaUTC?.(visita) ?? new Date(visita.captureDate).getTime()
    })).filter(p => Number.isInteger(p.score) && p.score >= 1 && p.score <= 9 && Number.isFinite(p.fecha))
      .sort((a,b) => a.fecha - b.fecha || b.indice - a.indice);

    function destacarVisita(indice) {
      const tarjeta = document.getElementById(`fieldHistoryVisit-${indice}`);
      if (!tarjeta) return;
      document.querySelectorAll(".field-history-visita-destacada").forEach(el =>
        el.classList.remove("field-history-visita-destacada"));
      tarjeta.classList.add("field-history-visita-destacada");
      tarjeta.scrollIntoView({behavior:"smooth", block:"center"});
      window.setTimeout(() => tarjeta.classList.remove("field-history-visita-destacada"), 2200);
    }

    if (!puntos.length) {
      panel.textContent = "Todavía no hay evaluaciones con score para graficar.";
    } else {
      const ancho = Math.max(340, puntos.length * 76 + 90);
      const alto = 260, izq = 43, der = 22, arriba = 20, abajo = 48;
      const x = i => puntos.length === 1 ? (izq + ancho - der) / 2 :
        izq + i * (ancho - izq - der) / (puntos.length - 1);
      const y = valor => arriba + (9 - valor) * (alto - arriba - abajo) / 8;
      const NS = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(NS, "svg");
      svg.setAttribute("viewBox", `0 0 ${ancho} ${alto}`);
      svg.setAttribute("width", String(ancho));
      svg.setAttribute("height", String(alto));
      svg.setAttribute("role", "img");
      svg.setAttribute("aria-label", "Gráfico de evolución del score entre 1 y 9");
      svg.style.display = "block";
      function nodo(nombre, atributos, contenido) {
        const el = document.createElementNS(NS, nombre);
        Object.entries(atributos).forEach(([k,v]) => el.setAttribute(k, String(v)));
        if (contenido !== undefined) el.textContent = contenido;
        svg.appendChild(el);
        return el;
      }
      for (let score = 1; score <= 9; score++) {
        const yy = y(score);
        nodo("line", {x1:izq,y1:yy,x2:ancho-der,y2:yy,stroke:"#dce6df","stroke-width":1});
        nodo("text", {x:izq-13,y:yy+4,"text-anchor":"end",fill:"#506358","font-size":12},score);
      }
      const coordenadas = puntos.map((p,i) => `${x(i)},${y(p.score)}`).join(" ");
      if (puntos.length > 1) nodo("polyline", {points:coordenadas,fill:"none",stroke:"#57786a","stroke-width":2.5,"stroke-linejoin":"round"});
      puntos.forEach((p,i) => {
        const color = window.FieldPhotoHistory.colorScore(p.score);
        const circulo = nodo("circle", {cx:x(i),cy:y(p.score),r:8,fill:color,stroke:"white","stroke-width":2,tabindex:0,role:"button","aria-label":`${formatearFecha(fechaVisible(p.visita))}, score ${p.score}, ${etiquetaScore(p.score)}. Ir a visita.`,style:"cursor:pointer"});
        circulo.addEventListener("click", () => destacarVisita(p.indice));
        circulo.addEventListener("keydown", e => {if(e.key === "Enter" || e.key === " "){e.preventDefault();destacarVisita(p.indice);}});
        nodo("text", {x:x(i),y:alto-20,"text-anchor":"middle",fill:"#44584d","font-size":11},formatearFechaBreve(fechaVisible(p.visita)));
      });
      panel.appendChild(svg);
      const nota = document.createElement("p");
      nota.textContent = puntos.length === 1 ? "Una evaluación registrada. Todavía no hay tendencia." :
        "Cada punto representa una visita, ordenada por fecha. Tocá un punto para consultar sus fotos y comentarios.";
      nota.style.cssText = "font-size:12px;color:#52665b;margin:7px 0 0";
      panel.appendChild(nota);
    }
    boton.addEventListener("click", () => {
      panel.hidden = !panel.hidden;
      boton.setAttribute("aria-expanded", String(!panel.hidden));
      boton.textContent = panel.hidden ? "📈 Evolución del score" : "📉 Ocultar evolución del score";
    });
    seccion.append(boton, panel);
    return seccion;
  }

  async function renderizarHistorialAbierto() {
    if (!historialAbierto || renderEnCurso) {
      if (renderEnCurso) renderPendiente = true;
      return;
    }

    const fondo = document.getElementById("fieldHistoryModal");
    const lista = fondo?.querySelector("#fieldHistoryLista");
    if (!fondo || !lista) {
      historialAbierto = null;
      return;
    }

    renderEnCurso = true;
    const { aoiId, photoType, crop } = historialAbierto;

    try {
      const visitas = await window.FieldPhotoHistory.obtenerVisitas(aoiId, photoType);
      if (!document.body.contains(fondo)) return;
      lista.replaceChildren();

      if (!visitas.length) {
        const vacio = document.createElement("div");
        vacio.className = "field-history-vacio";
        vacio.textContent = photoType.toLowerCase() === "trial"
          ? "Todavía no hay visitas sincronizadas para este Trial."
          : "Todavía no hay fotografías sincronizadas para este Access.";
        lista.appendChild(vacio);
        return;
      }

      if (
        photoType.toLowerCase() === "trial" &&
        window.FieldPhotoTimelineIcons &&
        typeof window.FieldPhotoTimelineIcons.obtenerIcono === "function"
      ) {
        lista.appendChild(crearLineaTiempo(visitas, crop));
        lista.appendChild(crearGraficoEvolucion(visitas));
      }

      visitas.forEach((visita, indice) => {
        lista.appendChild(crearTarjetaVisita(visita, indice));
      });
    } catch (error) {
      console.error("No fue posible actualizar el historial:", error);
      lista.innerHTML = `<div class="field-history-error">No fue posible actualizar el historial. Volvé a intentarlo con conexión.</div>`;
    } finally {
      renderEnCurso = false;
      if (renderPendiente) {
        renderPendiente = false;
        renderizarHistorialAbierto();
      }
    }
  }

  async function abrirHistorial(configuracion = {}) {
    const aoiId = texto(configuracion.aoiId);
    const location = texto(configuracion.location);
    const crop = texto(configuracion.crop);
    const photoType = texto(configuracion.photoType || "Trial");

    if (!aoiId) {
      window.alert("No se encontró el AOI ID del sitio.");
      return;
    }
    if (!window.FieldPhotoHistory || typeof window.FieldPhotoHistory.obtenerVisitas !== "function") {
      window.alert("El historial de fotografías no está disponible.");
      return;
    }

    document.getElementById("fieldHistoryModal")?.remove();
    historialAbierto = { aoiId, location, crop, photoType };

    const fondo = document.createElement("div");
    fondo.id = "fieldHistoryModal";
    fondo.className = "field-history-modal-fondo";
    fondo.innerHTML = `
      <section class="field-history-modal" role="dialog" aria-modal="true" aria-labelledby="fieldHistoryTitulo">
        <button class="field-history-cerrar" type="button" aria-label="Cerrar historial">×</button>
        <h2 id="fieldHistoryTitulo">${photoType.toLowerCase() === "trial" ? "Historial de visitas" : "Historial de fotografías del Access"}</h2>
        <p class="field-history-contexto">
          <strong>${escaparHTML(location || "Localidad")}</strong>
          · AOI ID: ${escaparHTML(aoiId)}
          ${crop ? ` · ${escaparHTML(crop)}` : ""}
        </p>
        <div id="fieldHistoryLista" class="field-history-lista">
          <div class="field-history-cargando">Cargando historial...</div>
        </div>
        <div class="field-history-pie">
          <button type="button" class="field-history-cerrar-pie">Cerrar</button>
        </div>
      </section>`;

    document.body.appendChild(fondo);
    document.body.style.overflow = "hidden";

    const cerrar = () => {
      historialAbierto = null;
      fondo.remove();
      document.body.style.overflow = "";
    };
    fondo.querySelector(".field-history-cerrar").addEventListener("click", cerrar);
    fondo.querySelector(".field-history-cerrar-pie").addEventListener("click", cerrar);
    fondo.addEventListener("click", evento => {
      if (evento.target === fondo) cerrar();
    });

    await renderizarHistorialAbierto();
  }

  window.addEventListener("fieldphotos:history-updated", () => {
    if (historialAbierto) {
      renderizarHistorialAbierto();
    }
  });

  window.addEventListener("fieldphotos:comment-updated", () => {
    if (historialAbierto) {
      renderizarHistorialAbierto();
    }
  });

  window.FieldPhotoHistoryUI = {
    abrirHistorial,
    actualizarHistorialAbierto: renderizarHistorialAbierto
  };

  console.log("Interfaz del historial con actualización automática preparada.");
})();
