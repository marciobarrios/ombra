import type { OmbraGalleryItem } from "../../../../registry/ombra/types";

type PhotoSource = {
  id: string;
  file: string;
  format?: "jpg" | "webp";
  alt: string;
  caption: string;
  width: number;
  height: number;
  frame: string;
};

const sources: readonly PhotoSource[] = [
  {
    id: "road",
    file: "01",
    alt: "Desert road through red rock toward a distant peak",
    caption: "Two lanes, red stone, and a long way still to go.",
    width: 1600,
    height: 2400,
    frame: "2 / 3",
  },
  {
    id: "ridge",
    file: "02",
    alt: "Hiker standing on a ridge above a green mountain range",
    caption: "One figure, and a whole weather system of hills.",
    width: 1600,
    height: 1063,
    frame: "1 / 1",
  },
  {
    id: "forest",
    file: "03",
    alt: "Sunlit path through a dense green forest",
    caption: "The path bends where the light gets in.",
    width: 1600,
    height: 1066,
    frame: "3 / 4",
  },
  {
    id: "cliffs",
    file: "04",
    alt: "Green cliffs and a winding road under a breaking sky",
    caption: "Cloud on the cliff, road in the grass.",
    width: 1600,
    height: 953,
    frame: "16 / 9",
  },
  {
    id: "boats",
    file: "05",
    alt: "Rowboats on a turquoise alpine lake",
    caption: "The water is doing most of the talking.",
    width: 1600,
    height: 1067,
    frame: "4 / 5",
  },
  {
    id: "falls",
    file: "06",
    alt: "Tall waterfall with a footbridge across the gorge",
    caption: "A thin bridge in a very tall place.",
    width: 1600,
    height: 2400,
    frame: "3 / 4",
  },
  {
    id: "night",
    file: "07",
    alt: "Snowy peaks under the Milky Way",
    caption: "Night, and the ridge still holding snow.",
    width: 1600,
    height: 1068,
    frame: "16 / 9",
  },
  {
    id: "valley",
    file: "08",
    alt: "Forested valley leading to snow-covered mountains",
    caption: "Spruce in front, weather on the summits.",
    width: 1600,
    height: 1067,
    frame: "1 / 1",
  },
  {
    id: "shore",
    file: "09",
    alt: "Purple dusk over a rocky shoreline",
    caption: "The last warm light stays on the water.",
    width: 1600,
    height: 1067,
    frame: "3 / 2",
  },
  {
    id: "fog",
    file: "10",
    alt: "Pine forest disappearing into fog",
    caption: "The trees keep going after the fog starts.",
    width: 1600,
    height: 1067,
    frame: "4 / 5",
  },
  {
    id: "dock",
    file: "11",
    alt: "Wooden boats tied beside a cabin on a mountain lake",
    caption: "Boats waiting, mountains not.",
    width: 1600,
    height: 1067,
    frame: "5 / 4",
  },
  {
    id: "meadow",
    file: "12",
    alt: "Granite cliff rising over a sunlit meadow",
    caption: "The wall, and the grass in front of it.",
    width: 1600,
    height: 1067,
    frame: "16 / 9",
  },
  {
    id: "alpine-hut",
    file: "13",
    format: "webp",
    alt: "Wooden cabin reflected in a still lake beneath misty mountains",
    caption: "A small cabin beside a quiet mountain lake.",
    width: 1600,
    height: 1067,
    frame: "4 / 5",
  },
  {
    id: "green-hills",
    file: "14",
    format: "webp",
    alt: "Green hills surrounding a stone circle at sunset",
    caption: "The sun drops behind a ring of stones.",
    width: 1600,
    height: 1067,
    frame: "16 / 9",
  },
  {
    id: "forest-bridge",
    file: "15",
    format: "webp",
    alt: "Wooden footbridge leading into a dense green forest",
    caption: "A footbridge disappears into the trees.",
    width: 1600,
    height: 1067,
    frame: "3 / 4",
  },
  {
    id: "misty-dawn",
    file: "16",
    format: "webp",
    alt: "Sunrise over a misty field with scattered trees",
    caption: "Morning light reaches across the mist.",
    width: 1600,
    height: 1067,
    frame: "3 / 2",
  },
  {
    id: "cloud-peaks",
    file: "17",
    format: "webp",
    alt: "Snow-covered mountain peaks rising above a blanket of clouds",
    caption: "Rock and snow above the cloud line.",
    width: 1600,
    height: 1071,
    frame: "16 / 9",
  },
  {
    id: "granite-pines",
    file: "18",
    format: "webp",
    alt: "Pine trees below a sunlit granite dome",
    caption: "The last light catches the granite.",
    width: 1600,
    height: 2641,
    frame: "2 / 3",
  },
  {
    id: "ocean-swell",
    file: "19",
    format: "webp",
    alt: "Blue ocean swell beneath a pale sky",
    caption: "A wave rises toward the horizon.",
    width: 1600,
    height: 1067,
    frame: "1 / 1",
  },
  {
    id: "tropical-beach",
    file: "20",
    format: "webp",
    alt: "Gentle turquoise waves meeting a sandy beach at sunrise",
    caption: "A bright shoreline and a quiet sea.",
    width: 1600,
    height: 1064,
    frame: "4 / 5",
  },
  {
    id: "sunrise-ridges",
    file: "21",
    format: "webp",
    alt: "Sun breaking over layered mountain ridges",
    caption: "The first light crosses the ridges.",
    width: 1600,
    height: 1067,
    frame: "16 / 9",
  },
  {
    id: "glacial-lake",
    file: "22",
    format: "webp",
    alt: "Snowy mountains reflected in a turquoise lake at sunset",
    caption: "The peaks hold the evening color.",
    width: 1600,
    height: 1067,
    frame: "3 / 2",
  },
  {
    id: "boat-bow",
    file: "23",
    format: "webp",
    alt: "Wooden boat pointing across a lake toward rugged mountains",
    caption: "The bow points toward the far shore.",
    width: 1600,
    height: 1067,
    frame: "1 / 1",
  },
  {
    id: "nebula",
    file: "24",
    format: "webp",
    alt: "Blue and orange nebula surrounded by stars in dark space",
    caption: "Clouds of color against the stars.",
    width: 1600,
    height: 1520,
    frame: "4 / 5",
  },
  {
    id: "sunlit-leaves",
    file: "25",
    format: "webp",
    alt: "Sunlight filtering through hanging green leaves",
    caption: "Light falls through a curtain of leaves.",
    width: 1600,
    height: 2400,
    frame: "3 / 4",
  },
  {
    id: "ferns",
    file: "26",
    format: "webp",
    alt: "Overlapping green fern fronds in deep shade",
    caption: "A close look at the forest floor.",
    width: 1600,
    height: 2399,
    frame: "1 / 1",
  },
  {
    id: "hazy-ridges",
    file: "27",
    format: "webp",
    alt: "Layers of mountain ridges fading into a pale sunset",
    caption: "Each ridge fades a little further away.",
    width: 1600,
    height: 2400,
    frame: "2 / 3",
  },
  {
    id: "glass-towers",
    file: "28",
    format: "webp",
    alt: "Glass skyscrapers converging around a patch of blue sky",
    caption: "Looking up between the towers.",
    width: 1600,
    height: 1067,
    frame: "4 / 5",
  },
  {
    id: "angular-towers",
    file: "29",
    format: "webp",
    alt: "Angular glass buildings rising beneath a cloudy sky",
    caption: "Sharp lines under a soft sky.",
    width: 1600,
    height: 1067,
    frame: "16 / 9",
  },
  {
    id: "night-avenue",
    file: "30",
    format: "webp",
    alt: "City avenue lit by headlights between tall buildings at dusk",
    caption: "The city lights take over from the sky.",
    width: 1600,
    height: 2001,
    frame: "3 / 4",
  },
];

/** A spike photo always knows its size, which the benches measure against. */
export type SpikePhoto = OmbraGalleryItem & { width: number; height: number };

export const photos: readonly SpikePhoto[] = sources.map((source) => {
  const format = source.format ?? "jpg";
  const thumbSrc = `/photos/${source.file}-960.${format}`;
  const src = `/photos/${source.file}-1600.${format}`;

  return {
    id: source.id,
    alt: source.alt,
    caption: source.caption,
    width: source.width,
    height: source.height,
    frame: source.frame,
    thumbSrc,
    src,
    srcSet: `${thumbSrc} 960w, ${src} 1600w`,
  };
});

/**
 * `count` photos for the spike's `?photos=` parameter, repeating the set past its end with
 * distinct IDs, so the strip and the mounted window can be tried at 3, 14, 50, 300 and 500 images.
 */
export function spikePhotos(count: number): readonly SpikePhoto[] {
  return Array.from({ length: count }, (_, index) => {
    const photo = photos[index % photos.length];
    const round = Math.floor(index / photos.length);

    if (!photo) throw new Error("The spike needs photos.");

    return round === 0 ? photo : { ...photo, id: `${photo.id}-${round + 1}` };
  });
}
