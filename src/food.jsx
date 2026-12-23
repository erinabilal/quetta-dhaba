// First match wins. Photos live in public/food.
const PHOTOS = [
  [/choco/i, 'choco-paratha'], [/aloo.*paratha/i, 'aloo-paratha'], [/lachha/i, 'lachha'], [/mala[iy]+.*paratha/i, 'paratha-spread'],
  [/aloo.*gosht/i, 'aloo-gosht'], [/brain/i, 'brain-masala'], [/chapli/i, 'chapli'], [/daal|dal /i, 'daal'], [/gulab/i, 'gulab'],
  [/lassi/i, 'lassi'], [/karahi|nihari|paye/i, 'karahi'], [/naan/i, 'naan'], [/tea|chai|qehwa/i, 'chai'], [/chana|chanay/i, 'chana'],
];
export const photo = (name = '') => {
  const f = PHOTOS.find(([re]) => re.test(name))?.[1];
  return f ? `/food/${f}.jpg` : null;
};
export function Dish({ name }) {
  const src = photo(name);
  return src ? <img src={src} alt={name} loading="lazy" /> : <div className="no-photo">{name}</div>;
}
