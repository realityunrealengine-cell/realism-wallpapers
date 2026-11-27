// Built-in wallpaper catalogue (metadata only; image files live in /library).
import type { Category, WallpaperItem } from './types';

export const CATEGORIES: { id: Category; label: string }[] = [
  { id: 'nature', label: 'Природа' },
  { id: 'space', label: 'Космос' },
  { id: 'anime', label: 'Аниме' },
  { id: 'games', label: 'Игры' },
  { id: 'cars', label: 'Автомобили' },
  { id: 'abstract', label: 'Абстракция' },
  { id: 'minimal', label: 'Минимализм' },
];

type S = [id: string, title: string, category: Category, tags: string];

const STATIC: S[] = [
  ['st-alpine-lake', 'Альпийское озеро', 'nature', 'горы озеро рассвет отражение снег'],
  ['st-aurora', 'Северное сияние', 'nature', 'аврора ночь звёзды горы север'],
  ['st-ocean-sunset', 'Закат над океаном', 'nature', 'море солнце облака вода'],
  ['st-misty-pines', 'Туманный бор', 'nature', 'лес сосны туман утро'],
  ['st-desert-dunes', 'Песчаные дюны', 'nature', 'пустыня песок луна'],
  ['st-nebula', 'Туманность', 'space', 'галактика звёзды космос цвет'],
  ['st-ringed-planet', 'Планета с кольцами', 'space', 'сатурн кольца газовый гигант'],
  ['st-planet-rise', 'Восход над планетой', 'space', 'земля орбита атмосфера солнце'],
  ['st-milkyway', 'Млечный Путь', 'space', 'ночь звёзды дерево горы'],
  ['st-eclipse', 'Солнечное затмение', 'space', 'корона солнце луна'],
  ['st-anime-sky', 'Летнее небо', 'anime', 'облака провода лето трава'],
  ['st-sakura-sunset', 'Сакура на закате', 'anime', 'вишня цветы япония закат'],
  ['st-anime-city', 'Вечерний город', 'anime', 'город закат луна огни'],
  ['st-comet-hill', 'Комета над холмом', 'anime', 'ночь звёзды комета дерево'],
  ['st-torii-lake', 'Тории на озере', 'anime', 'япония фудзи врата закат'],
  ['st-pixel-sunset', 'Пиксельный закат', 'games', 'пиксель арт ретро пальмы'],
  ['st-lowpoly-peaks', 'Low-poly вершины', 'games', 'низкополигональный горы'],
  ['st-retro-arcade', 'Ретро-аркада', 'games', 'синтвейв неон сетка 80е'],
  ['st-castle-moon', 'Замок под луной', 'games', 'фэнтези замок ночь rpg'],
  ['st-hex-map', 'Тактическая карта', 'games', 'стратегия гексы карта'],
  ['st-neon-car', 'Неоновый спорткар', 'cars', 'синтвейв дорога машина неон'],
  ['st-light-trails', 'Ночная трасса', 'cars', 'световые следы шоссе выдержка'],
  ['st-studio-car', 'Купе в студии', 'cars', 'автомобиль купе студия свет'],
  ['st-race-sunset', 'Гоночная трасса', 'cars', 'гонки трек закат поребрики'],
  ['st-speed-tunnel', 'Скоростной тоннель', 'cars', 'скорость тоннель огни'],
  ['st-liquid-marble', 'Жидкий мрамор', 'abstract', 'мрамор золото фиолетовый'],
  ['st-glass-ribbons', 'Стеклянные ленты', 'abstract', 'ленты голография радуга'],
  ['st-holo-gradient', 'Голографический градиент', 'abstract', 'градиент пастель'],
  ['st-voronoi-crystal', 'Кристаллы', 'abstract', 'вороной мозаика витраж'],
  ['st-silk', 'Шёлк', 'abstract', 'ткань складки фиолетовый'],
  ['st-pastel-mountains', 'Пастельные холмы', 'minimal', 'горы пастель птицы'],
  ['st-lone-moon', 'Одинокая луна', 'minimal', 'луна море ночь'],
  ['st-bauhaus', 'Баухаус', 'minimal', 'геометрия круги дизайн'],
  ['st-topo-lines', 'Топография', 'minimal', 'линии рельеф карта'],
  ['st-soft-sphere', 'Мягкая сфера', 'minimal', 'сфера 3d пастель'],
];

type L = [id: string, title: string, category: Category, tags: string, description: string];

const LIVE: L[] = [
  ['lv-starfield', 'Звёздный полёт', 'space', 'звёзды космос полёт туманность', 'Полёт сквозь звёздное поле на фоне медленно дрейфующей туманности.'],
  ['lv-blackhole', 'Чёрная дыра', 'space', 'гравитационная линза аккреционный диск', 'Чёрная дыра с вращающимся аккреционным диском и гравитационным линзированием.'],
  ['lv-cyberpunk', 'Неоновый город', 'games', 'киберпанк дождь неон ночь', 'Киберпанк-город в дождь: мерцающие окна, неон, летающий транспорт и мокрый асфальт.'],
  ['lv-forest', 'Ночной лес', 'nature', 'туман луна светлячки сосны', 'Ночной лес под луной с движущимся туманом и светлячками.'],
  ['lv-waves', 'Фиолетовые волны', 'abstract', 'волны градиент абстракция', 'Плавные многослойные волны в фиолетово-розовых тонах.'],
  ['lv-rainglass', 'Дождь на стекле', 'nature', 'дождь капли боке город', 'Капли стекают по стеклу, за ним — размытые огни ночного города.'],
  ['lv-ocean', 'Океан', 'nature', 'море волны закат солнце', 'Открытый океан на закате с бегущими волнами и солнечными бликами.'],
  ['lv-sakura', 'Улица сакуры', 'anime', 'япония фонари лепестки улица', 'Японская улица в сумерках: фонари, деревянные дома и падающие лепестки сакуры.'],
  ['lv-embers', 'Огненные искры', 'abstract', 'огонь частицы искры', 'Тлеющие искры поднимаются в темноте над жаром костра.'],
  ['lv-galaxy', 'Спиральная галактика', 'space', 'галактика вращение звёзды', 'Спиральная галактика: вращающиеся рукава и звёзды с дифференциальным вращением.'],
];

export const BUILTIN_STATIC: WallpaperItem[] = STATIC.map(([id, title, category, tags]) => ({
  id, title, category, tags: tags.split(' '), kind: 'image', builtin: true,
  width: 3840, height: 2160,
  file: `static/${id}.jpg`, thumb: `thumbs/${id}.jpg`,
}));

export const BUILTIN_LIVE: WallpaperItem[] = LIVE.map(([id, title, category, tags, description]) => ({
  id, title, category, tags: tags.split(' '), kind: 'scene', builtin: true, description,
  thumb: `thumbs/${id}.jpg`, poster: `posters/${id}.jpg`,
}));

export const FEATURED_IDS = ['lv-blackhole', 'lv-cyberpunk', 'lv-sakura', 'lv-ocean', 'st-ringed-planet', 'st-torii-lake', 'st-neon-car'];

export const COLLECTIONS: { id: string; title: string; subtitle: string; ids: string[] }[] = [
  { id: 'cosmos', title: 'Глубокий космос', subtitle: 'Галактики, туманности и чёрные дыры', ids: ['lv-galaxy', 'lv-blackhole', 'st-nebula', 'st-ringed-planet', 'st-eclipse', 'lv-starfield', 'st-planet-rise', 'st-milkyway'] },
  { id: 'neon', title: 'Неоновые ночи', subtitle: 'Синтвейв, киберпанк и огни города', ids: ['lv-cyberpunk', 'st-neon-car', 'st-retro-arcade', 'st-light-trails', 'st-speed-tunnel', 'lv-rainglass'] },
  { id: 'calm', title: 'Спокойствие', subtitle: 'Для сосредоточенной работы', ids: ['lv-forest', 'st-misty-pines', 'st-lone-moon', 'st-pastel-mountains', 'lv-ocean', 'st-alpine-lake', 'st-soft-sphere'] },
  { id: 'japan', title: 'Японское настроение', subtitle: 'Сакура, тории и вечерние улицы', ids: ['lv-sakura', 'st-torii-lake', 'st-sakura-sunset', 'st-anime-city', 'st-comet-hill', 'st-anime-sky'] },
];
