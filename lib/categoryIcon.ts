const ICONS: [RegExp, string][] = [[/mobile|phone|tech|electr/i, '📱'], [/grocer|food|kirana|daily/i, '🧺'], [/home|clean|house/i, '🏠'], [/snack|fast|bakery|sweet/i, '🍔'], [/cloth|garment|fashion/i, '👕'], [/medic|pharma|health/i, '💊'], [/wood|ply|hardware|tool/i, '🔨'], [/beauty|cosmetic|personal/i, '✨'], [/beverage|drink|tea|coffee/i, '🥤'], [/dairy|milk/i, '🥛'], [/station/i, '✏️']];
export const icon = (n: string) => ICONS.find(([r]) => r.test(n))?.[1] ?? '🏷️';
export const TINT = ['#FFF1E0', '#E6F4EA', '#E7F0FD', '#FDECEF', '#F1E8FD'];
