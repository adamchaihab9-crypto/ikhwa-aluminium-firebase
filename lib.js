// Starting data (SAMPLE prices in DH). Used only until your first "Save" in the dashboard.
const item = (id, fr, ar, extra) => ({ id, fr, ar, on: true, ...extra });
const profile = (id, fr, ar, price, types) =>
  item(id, fr, ar, { price, types, glass: types[0] === "kitchen" || types[0] === "screen" ? [] : ["simple", "double"], specFr: "", specAr: "", image: "" });

export const DEFAULTS = {
  brand: { nameFr: "Aluminium Al Ikhwa", nameAr: "ورشة ألومنيوم الإخوة", cityFr: "Aïn Attig, Témara", cityAr: "عين عتيق، تمارة", whatsapp: "212600000000", logo: "" },
  content: { heroFr: "Menuiserie aluminium sur mesure", heroAr: "نجارة الألمنيوم على المقاس", subFr: "Fenêtres, portes, vitrines et cuisines.", subAr: "نوافذ وأبواب وواجهات ومطابخ.", heroImage: "" },
  rules: { basePrice: 600, minArea: 1, waste: 8, installM2: 150, installMin: 200, discount: 0, vat: 0 },
  products: [
    item("sliding", "Coulissant", "منزلق", { factor: 1, hwPiece: 190, hwMetre: 30 }),
    item("casement", "Fenêtre ouvrante", "نافذة بمفصلات", { factor: 1.1, hwPiece: 170, hwMetre: 30 }),
    item("door", "Porte", "باب", { factor: 1.25, hwPiece: 210, hwMetre: 15 }),
    item("shop", "Vitrine", "واجهة محل", { factor: 1.15, hwPiece: 90, hwMetre: 30 }),
    item("kitchen", "Cuisine", "مطبخ", { factor: 1, hwPiece: 800, hwMetre: 0 }),
    item("screen", "Moustiquaire", "شباك الناموس", { factor: 1, hwPiece: 50, hwMetre: 0 }),
  ],
  profiles: [
    profile("eco", "Série économique", "السلسلة الاقتصادية", 100, ["sliding", "casement"]),
    profile("std", "Coulissant standard", "المنزلق العادي", 350, ["sliding"]),
    profile("therm", "Rupture thermique / acoustique", "العازل للحرارة والصوت", 1000, ["sliding", "casement", "door"]),
    profile("heavy", "Série renforcée", "السلسلة المقواة", 1300, ["door", "shop"]),
    profile("cab", "Profilé cuisine", "بروفيلي المطبخ", 800, ["kitchen"]),
    profile("net", "Moustiquaire", "شباك الناموس", -300, ["screen"]),
  ],
  glasses: [item("simple", "Simple vitrage", "زجاج مفرد", { price: 0 }), item("double", "Double vitrage", "زجاج مزدوج", { price: 180 })],
  colors: [
    item("white", "Blanc", "أبيض", { hex: "#f4f4f2", pct: 0 }), item("black", "Noir", "أسود", { hex: "#17191b", pct: 8 }),
    item("grey", "Gris anthracite", "رمادي أنثراسيت", { hex: "#434b53", pct: 10 }), item("wood", "Aspect bois", "خشبي", { hex: "#94612f", pct: 20 }),
  ],
  gallery: [],
};

// Price engine. w and h are in metres.
export function price(r, { product, profile, glass, color, w, h, qty, install }) {
  const area = Math.max(w * h, r.minArea) * qty;
  const perM2 = Math.max(0, r.basePrice + profile.price) * product.factor + (glass?.price || 0);
  const material = area * (1 + r.waste / 100) * perM2 * (1 + color.pct / 100);
  const hardware = qty * (product.hwPiece + product.hwMetre * 2 * (w + h));
  const fitting = install ? Math.max(r.installMin, area * r.installM2) : 0;
  const sub = material + hardware + fitting;
  const discount = (sub * r.discount) / 100;
  const vat = ((sub - discount) * r.vat) / 100;
  return { area, material, hardware, fitting, discount, vat, total: sub - discount + vat };
}
