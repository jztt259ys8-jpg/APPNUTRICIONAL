export const STORES = ['Mercadona', 'Lidl', 'Ahorramás', 'Carrefour', 'Alcampo', 'Otro'];

export const CATEGORIES = [
  'Carnes y pescados', 'Huevos y lácteos', 'Frutas y verduras',
  'Cereales y legumbres', 'Aceites y frutos secos', 'Otros',
];

export const PLAN_MEALS = ['desayuno', 'comida', 'cena'];
export const MEALS = {
  desayuno: 'Desayuno', media: 'Media mañana', comida: 'Comida',
  merienda: 'Merienda', cena: 'Cena', snacks: 'Snacks',
};

const product = (id, name, brand, store, category, pack, price, nutrition, portion, unit = 'g') => ({
  id, name, brand, store: STORES[store], category: CATEGORIES[category],
  pack, price, unit, portion,
  nutrition: { kcal: nutrition[0], protein: nutrition[1], carbs: nutrition[2], fat: nutrition[3] },
});

export const SEED_PRODUCTS = [
  product('avena', 'Copos de avena integrales', 'Crownfield', 1, 3, 500, 119, [372, 13, 59, 7], 50),
  product('yogur', 'Yogur griego natural', 'Milbona', 1, 1, 500, 159, [99, 5.5, 4, 6.7], 150),
  product('platano', 'Plátano de Canarias', '', 0, 2, 1000, 185, [89, 1.1, 20.2, 0.3], 120),
  product('cacao', 'Cacao puro en polvo', 'Hacendado', 0, 5, 250, 330, [365, 24, 14, 21], 5),
  product('pan', 'Pan de molde 100 % integral', 'Hacendado', 0, 3, 450, 149, [240, 9.3, 40, 3.6], 70),
  product('huevo', 'Huevos camperos L', 'Pitas', 2, 1, 680, 319, [143, 12.6, 0.7, 9.5], 110),
  product('aguacate', 'Aguacate', '', 2, 2, 500, 279, [160, 2, 1.8, 14.7], 60),
  product('tomate', 'Tomate de ensalada', '', 2, 2, 1000, 229, [18, 0.9, 2.7, 0.2], 100),
  product('queso', 'Queso fresco batido 0 %', 'Hacendado', 0, 1, 500, 152, [46, 8, 3.5, 0.1], 160),
  product('frutos', 'Frutos rojos congelados', 'Freshona', 1, 2, 300, 249, [46, 0.8, 7, 0.5], 100),
  product('nuez', 'Nueces peladas naturales', 'Alesto', 1, 4, 200, 259, [674, 15, 7, 64], 25),
  product('pollo', 'Pechuga de pollo', '', 0, 0, 600, 429, [113, 23.2, 0, 2.1], 150),
  product('arroz', 'Arroz basmati', 'Hacendado', 0, 3, 1000, 212, [351, 8.5, 77, 0.7], 75),
  product('brocoli', 'Brócoli congelado', 'Freshona', 1, 2, 750, 189, [29, 3.1, 2.3, 0.5], 150),
  product('aceite', 'Aceite de oliva virgen extra', 'Alipende', 2, 4, 1000, 649, [824, 0, 0, 91.6], 10, 'ml'),
  product('lenteja', 'Lentejas cocidas', 'Alipende', 2, 3, 400, 104, [92, 6.5, 13.3, 0.7], 180),
  product('espinaca', 'Espinacas baby', 'Carrefour', 3, 2, 175, 175, [23, 2.9, 1.4, 0.4], 65),
  product('feta', 'Queso feta', 'Milbona', 1, 1, 200, 219, [265, 15, 1.1, 22], 40),
  product('salmon', 'Lomos de salmón', 'Carrefour', 3, 0, 250, 549, [199, 20, 0, 13], 125),
  product('patata', 'Patata para cocer', 'Auchan', 4, 2, 1500, 239, [78, 2, 16.5, 0.1], 220),
  product('calabacin', 'Calabacín', '', 0, 2, 1000, 179, [17, 1.2, 2.1, 0.3], 150),
  product('garbanzo', 'Garbanzos cocidos', 'Hacendado', 0, 3, 400, 99, [119, 6.5, 15.6, 2.7], 150),
  product('pasta', 'Pasta integral', 'Combino', 1, 3, 500, 115, [348, 12, 66, 2.5], 80),
  product('atun', 'Atún al natural', 'Auchan', 4, 0, 168, 269, [108, 24, 0, 1.3], 75),
  product('leche', 'Leche semidesnatada', 'Milbona', 1, 1, 1000, 98, [46, 3.2, 4.8, 1.6], 200, 'ml'),
];

const recipe = (id, name, meal, minutes, ingredients, steps) => ({
  id, name, meal, minutes, servings: 1,
  ingredients: ingredients.map(([productId, amount]) => ({ productId, amount })),
  steps,
});

export const SEED_RECIPES = [
  recipe('porridge', 'Avena con plátano y cacao', 'desayuno', 10,
    [['avena', 55], ['leche', 180], ['platano', 100], ['cacao', 5], ['nuez', 15]], [
      'Cuece la avena con la leche a fuego suave de 5 a 7 minutos, removiendo.',
      'Añade el cacao y sirve con el plátano en rodajas y las nueces.',
    ]),
  recipe('tostadas', 'Tostadas de aguacate y huevo', 'desayuno', 15,
    [['pan', 75], ['huevo', 110], ['aguacate', 65], ['tomate', 80]], [
      'Tuesta el pan y aplasta el aguacate con un tenedor.',
      'Cocina los huevos hasta que la clara esté cuajada y sírvelos en el pan con el tomate.',
    ]),
  recipe('bol-frutos', 'Bol de yogur y frutos rojos', 'desayuno', 5,
    [['yogur', 140], ['queso', 120], ['frutos', 100], ['avena', 40], ['nuez', 20]], [
      'Mezcla el yogur y el queso batido en un bol.',
      'Añade los frutos rojos descongelados, los copos de avena y las nueces.',
    ]),
  recipe('arroz-pollo', 'Arroz basmati con pollo y brócoli', 'comida', 25,
    [['pollo', 150], ['arroz', 85], ['brocoli', 160], ['aceite', 12]], [
      'Cuece el arroz siguiendo las indicaciones del envase y cocina el brócoli al vapor.',
      'Dora el pollo troceado con el aceite hasta que esté completamente cocinado. Sirve junto al arroz y el brócoli.',
    ]),
  recipe('lentejas-feta', 'Ensalada templada de lentejas y feta', 'comida', 15,
    [['lenteja', 230], ['tomate', 120], ['espinaca', 70], ['feta', 60], ['aceite', 15], ['pan', 60]], [
      'Enjuaga las lentejas cocidas y saltéalas con un poco de aceite.',
      'Mezcla con las espinacas, el tomate y el feta desmigado. Aliña con el aceite restante y acompaña con pan.',
    ]),
  recipe('pasta-atun', 'Pasta integral con atún y tomate', 'comida', 25,
    [['pasta', 95], ['atun', 100], ['tomate', 150], ['espinaca', 65], ['aceite', 15]], [
      'Cuece la pasta al dente y reserva un poco del agua de cocción.',
      'Saltea el tomate y las espinacas. Añade el atún y mezcla con la pasta y un chorrito del agua reservada.',
    ]),
  recipe('salmon-horno', 'Salmón al horno con patata', 'cena', 35,
    [['salmon', 150], ['patata', 240], ['calabacin', 150], ['aceite', 12]], [
      'Corta la patata en rodajas finas y ásala a 200 °C con un poco de aceite durante 15 minutos.',
      'Añade el salmón y el calabacín. Hornea de 12 a 15 minutos más, hasta que el salmón esté hecho.',
    ]),
  recipe('salteado', 'Garbanzos salteados con espinacas', 'cena', 20,
    [['garbanzo', 220], ['espinaca', 85], ['tomate', 150], ['feta', 45], ['aceite', 10]], [
      'Saltea el tomate cortado con aceite y añade los garbanzos escurridos.',
      'Incorpora las espinacas y cocina hasta que se ablanden. Sirve con el feta desmigado.',
    ]),
  recipe('tortilla', 'Tortilla de calabacín y patata', 'cena', 25,
    [['huevo', 165], ['calabacin', 170], ['patata', 220], ['aceite', 12], ['tomate', 100]], [
      'Cocina la patata en trozos pequeños y saltea el calabacín.',
      'Mezcla las verduras con los huevos batidos y cuaja la tortilla en una sartén. Sirve con tomate.',
    ]),
];
