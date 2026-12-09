// Item library: sections → groups → items to tick when building a quotation.

// "Main gate -1 | 4000"  →  { name: 'Main gate -1', amount: 4000 }
export function parseOptions(text) {
  return String(text || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [name, price] = l.split('|').map((x) => x.trim());
      const amount = parseFloat(String(price || '').replace(/,/g, ''));
      return { name, amount: Number.isFinite(amount) ? amount : '' };
    });
}

const L = (...items) => items.join('\n');

// Starter library based on the Elegance quotation. Edit freely in Price list → Item library.
// [section, group, mode, options]
export const SAMPLE_LIBRARY = [
  ['Catering', 'High tea', 'list', L(
    'Tea', 'Coffee', 'Green tea', 'Lemon tea', 'Biscuits', 'Cookies', 'Welcome drink -1', 'Welcome drink -2',
    'Cold coffee', 'Samosa', 'Kachori', 'Dhokla', 'Veg sandwich', 'Bhel', 'Mini vada pav')],
  ['Catering', 'Main Course: Live Counter', 'list', L(
    'Dosa – set dosa , masala dosa', 'Veg Manchurian', 'Pani puri', 'Veg biryani', 'Ghati gravy', 'Raita', 'Paan petha',
    'Pav bhaji', 'Hakka noodles', 'Paneer tikka', 'Hara bhara kabab', 'Chaat counter', 'Pasta (red / white sauce)',
    'Tandoori roti', 'Kulfi', 'Ice cream')],
  ['Catering', 'Breakfast', 'list', L(
    'Idli', 'Wada', 'Sambar', 'Coconut chutney', 'Tea', 'Coffee', 'Poha', 'Upma', 'Sheera', 'Misal pav',
    'Sabudana khichdi', 'Uttapam', 'Bread butter jam', 'Aloo paratha', 'Fruit platter', 'Juice')],
  ['Catering', 'Lunch', 'list', L(
    'Veg maratha', 'Paneer angara', 'Paneer butter masala', 'Mix veg', 'Matki usal', 'Bharli vangi', 'Aloo jeera',
    'Chapati', 'Masala puri', 'Palak puri', 'Butter naan', 'Puran poli',
    'Jeera rice', 'Masale bhaat', 'Veg pulao', 'Dal tadka', 'Varan bhaat', 'Kadhi',
    'Doller Wada', 'Green Chutney', 'Sitahal Rabadi + angoor', 'Doller jalebi', 'Gulab jamun', 'Shrikhand', 'Basundi',
    'Aamras', 'Fried papad', 'Salad', 'Chutney', 'Pickle', 'Buttermilk')],
  ['Catering', 'Dinner', 'list', L(
    'Paneer tikka masala', 'Veg kolhapuri', 'Dal makhani', 'Butter roti', 'Butter naan', 'Veg biryani', 'Jeera rice',
    'Raita', 'Gulab jamun', 'Ice cream', 'Fried papad', 'Salad', 'Paan')],
  ['Catering', 'Sweets', 'list', L(
    'Gulab jamun', 'Jalebi', 'Rasmalai', 'Shrikhand', 'Basundi', 'Kaju katli', 'Moong dal halwa', 'Gajar halwa',
    'Sitahal Rabadi + angoor', 'Ice cream', 'Kulfi')],
  ['Catering', 'Water and extras', 'lines', L('Water jar for entire catering.', 'Mineral water bottles', 'Paan counter')],

  ['Decoration', 'Haldi', 'lines', L(
    '**Haldi decoration -** backdrop decoration in original with banana leaf and shevanti ladi | 15000',
    '2 Tub for couple seating', 'Stage matting', 'Haldi props | 2000')],
  ['Decoration', 'Entrance', 'lines', L(
    'Main gate -1 | 4000', 'Entrance decoration panel – 5 | 12500', 'Mirror welcome board -1 | 3000',
    'Entrance matting | 2000', 'Welcome board -1 | 500')],
  ['Decoration', 'Selfie point', 'lines', L(
    'Selfie point – wooden door selfie point with original banana leaf | 15000', 'Selfie point – floral frame | 8000')],
  ['Decoration', 'Sangeet', 'list', L(
    'Backdrop of black curtain with arches of neon light + center filling with silver coins', 'Couple sofa',
    'Stage matting', 'Dance floor')],
  ['Decoration', 'Wedding', 'lines', L(
    'Chouri decoration in original | 50000', '4 sankhida chairs | 4000',
    'Main stage decoration for wedding in original + banana leaf | 110000', 'Stage matting | 1500', 'Couple sofa',
    'Acrylic Logo | 3000', 'Welcome board -1 | 500')],

  ['Light', 'Lights', 'lines', L(
    '50 LED light | 7500', '2 Stand | 2000', '12 LED lights (Chouri) | 7800', '30 Focus', '10 LED lights for stage',
    '2 T Stand | 2000', 'Par lights', 'Fairy lights')],

  ['Sound', 'Sound set', 'list', L(
    '2 Top', '4 Top', '2 Base', '2 Cordless mikes', '4 Cordless mikes', 'Collar mike', 'Mixer', 'Operator', 'DJ console')],

  ['Banner', 'Banners', 'lines', L('3x6 Surname banner with wooden framing– 4', 'Car stickers 20', 'Welcome standee')],

  ['Couple Entry', 'Entry', 'list', L(
    'Band entry for groom', 'Phoolo ki chaddar for bride entry with thematic song', '6 Cold fire on stage',
    'Smoke entry', 'Confetti blast')],

  ['Garland', 'Garlands', 'lines', L(
    'Haldi ornaments | 5000', 'mix flowers', '50 gajre', '2 haar for devakshada | 3500', '2 haar for main wedding | 3500', '100 gajre')],

  ['Band & Ghoda', 'Band & Ghoda', 'lines', L('8 People band | 12000', '1 Ghoda | 3000', 'Dhol tasha pathak', 'Nashik dhol')],

  ['Akshada Potali', 'Akshada', 'list', L('Akshada Potali will be provided', '2 ladies for distribution')],

  ['Rangoli', 'Rangoli', 'lines', L(
    'Rangoli at entrance for both days | 2000', 'Original flower saptapadi decoration for widhi with Designer supari | 4000')],

  ['Anchor', 'Anchor', 'lines', L('Anchor for sangeet | 8000', 'Anchor for wedding')],

  ['Stages', 'Stages', 'lines', L(
    '5x10 stage for photographer (hall) | 3000', '12x12 stage for chouri | 4000', '10x10 stage for haldi | 3500')],

  ['Widhi Material', 'Widhi material', 'lines', L('Paat', 'Chaurang', 'Haldi tambe', 'Widhi tambe', 'Homekund', 'Aarti taat', 'Kalash', 'Antarpat')],

  ['Fete', 'Fete', 'lines', L('Fete-200 | 14000')],
];
