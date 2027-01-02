import type { OmbraLabels } from "@useombra/web";

export const spanish: Partial<OmbraLabels> = {
  close: "Cerrar",
  previous: "Foto anterior",
  next: "Foto siguiente",
  zoomIn: "Acercar",
  zoomOut: "Alejar",
  zoomReset: "Restablecer el zoom",
  slides: "Fotografías",
  carousel: "carrusel",
  slide: "diapositiva",
  thumbnails: "Miniaturas",
  untitled: "Foto",
  failed: "No se pudo cargar esta foto.",
  position: (position, count) => `${position} de ${count}`,
  announcement: (position, count, video) => `${video ? "Vídeo" : "Imagen"} ${position} de ${count}`,
  video: (alt) => `Vídeo: ${alt}`,
  playVideo: (alt) => `Reproducir vídeo: ${alt}`,
  photos: (count) => `${count} fotos`,
};
