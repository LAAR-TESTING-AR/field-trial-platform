/* FTP - Reactivacion controlada de visitas Trial.
   Reemplaza exclusivamente platform-features.js.
   No modifica fotos Access, coordenadas ni sincronizacion.
   Los permisos de captura/consulta siguen aplicandose en
   field-photo-popup-integration.js y en los servicios correspondientes.
*/
(function () {
  "use strict";

  const features = window.FIELD_TRIAL_FEATURES || {};
  features.VISITS = true;
  features.ACCESS_PHOTOS = true;
  features.ACCESS_HISTORY = true;
  features.COORDINATE_UPDATE = true;
  window.FIELD_TRIAL_FEATURES = features;

  // La pantalla de captura existente lee estas opciones de localStorage.
  // Habilitamos los campos originales de las visitas Trial.
  const trialOptions = [
    "trialVisits",
    "trialPhotos",
    "visitComments",
    "visitScore",
    "cropStage",
    "timeline"
  ];
  function habilitarVisitas() {
    trialOptions.forEach(key => window.localStorage.setItem(key, "true"));
    features.VISITS = true;
    window.dispatchEvent(new CustomEvent("fieldtrial:features-updated", {
      detail: { ...features }
    }));
  }

  habilitarVisitas();

  // Si el antiguo flujo de Settings responde con valores desactivados,
  // conservar la reactivacion temporal aprobada por el usuario.
  window.addEventListener("fieldtrial:settings-loaded", habilitarVisitas);
})();
